/**
 * Zero-Fluff Ops Edge Flywheel Worker
 * - Serves all static assets via env.ASSETS
 * - POST /api/telemetry: Accepts strictly anonymous, privacy-safe calculator & audit summary signals (zero raw JSON/secrets)
 * - GET  /api/benchmarks: Returns aggregated FinOps benchmark metrics (backed by optional FLYWHEEL_KV + structured Worker logs)
 */

const ALLOWED_EVENTS = new Set(["audit", "calc", "share", "download", "cta_click"]);
const ALLOWED_PLATFORMS = new Set([
  "zapier", "clay", "pipedream", "openai", "support", "make", "n8n", "jira", "hubspot", "notion", "clickup", "other"
]);
const ALLOWED_CATS = new Set(["llm", "scraping", "crm", "webhook", "support", "jira", "notion", "slack", "filter", "v3_purged"]);

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "https://zerofluffops.com",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      ...extraHeaders,
    },
  });
}

function clampInt(val, min, max, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizePayload(raw) {
  if (!raw || typeof raw !== "object") return null;
  const event = ALLOWED_EVENTS.has(raw.event) ? raw.event : "audit";
  const platform = ALLOWED_PLATFORMS.has(raw.platform) ? raw.platform : "other";
  const cats = Array.isArray(raw.detected_cats)
    ? [...new Set(raw.detected_cats.filter((c) => ALLOWED_CATS.has(c)))].slice(0, 8)
    : [];
  return {
    event,
    platform,
    bill_usd: clampInt(raw.bill_usd, 0, 50000, 0),
    runs_mo: clampInt(raw.runs_mo, 0, 5000000, 0),
    flows: clampInt(raw.flows, 0, 500, 0),
    save_yr_usd: clampInt(raw.save_yr_usd, 0, 500000, 0),
    has_ai: Boolean(raw.has_ai),
    missing_filter: Boolean(raw.missing_filter),
    has_json: Boolean(raw.has_json),
    detected_cats: cats,
    cta: typeof raw.cta === "string" ? raw.cta.slice(0, 32).replace(/[^a-z0-9_-]/gi, "") : "",
    path: typeof raw.path === "string" ? raw.path.slice(0, 64) : "/",
  };
}

// Lightweight isolate-level counter (persisted to env.FLYWHEEL_KV whenever bound)
const memStats = {
  since: new Date().toISOString(),
  total_events: 0,
  audits: 0,
  shares: 0,
  downloads: 0,
  missing_filter_count: 0,
  bill_sum: 0,
  save_yr_sum: 0,
  platforms: {},
  cats: {},
};

function applyToStats(stats, s) {
  stats.total_events = (stats.total_events || 0) + 1;
  if (s.event === "audit" || s.event === "calc") {
    stats.audits = (stats.audits || 0) + 1;
    stats.bill_sum = (stats.bill_sum || 0) + s.bill_usd;
    stats.save_yr_sum = (stats.save_yr_sum || 0) + s.save_yr_usd;
    if (s.missing_filter) stats.missing_filter_count = (stats.missing_filter_count || 0) + 1;
  } else if (s.event === "share") {
    stats.shares = (stats.shares || 0) + 1;
  } else if (s.event === "download") {
    stats.downloads = (stats.downloads || 0) + 1;
  }
  stats.platforms = stats.platforms || {};
  stats.platforms[s.platform] = (stats.platforms[s.platform] || 0) + 1;
  stats.cats = stats.cats || {};
  for (const c of s.detected_cats) {
    stats.cats[c] = (stats.cats[c] || 0) + 1;
  }
  return stats;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const isLocalHost = url.hostname === "localhost" || url.hostname === "127.0.0.1";

    // 301 redirect preview workers.dev, www subdomain, and plaintext HTTP to canonical https://zerofluffops.com
    if (
      url.hostname.endsWith(".workers.dev") ||
      url.hostname === "www.zerofluffops.com" ||
      (!isLocalHost && url.protocol === "http:")
    ) {
      return Response.redirect(`https://zerofluffops.com${url.pathname}${url.search}`, 301);
    }

    // 301 permanent redirect legacy .html URLs to clean canonical paths (replaces Assets' default 307)
    if (url.pathname === "/index.html") {
      return Response.redirect(`https://zerofluffops.com/${url.search}`, 301);
    }
    if (url.pathname.endsWith("/index.html")) {
      return Response.redirect(`https://zerofluffops.com${url.pathname.slice(0, -10)}${url.search}`, 301);
    }
    if (url.pathname.endsWith(".html")) {
      return Response.redirect(`https://zerofluffops.com${url.pathname.slice(0, -5)}${url.search}`, 301);
    }

    // 301 normalize trailing slashes before env.ASSETS so Cloudflare Assets never emits 307
    if (url.pathname === "/guides" || url.pathname === "/blueprints" || url.pathname === "/github") {
      return Response.redirect(`https://zerofluffops.com${url.pathname}/${url.search}`, 301);
    }
    if (
      url.pathname.length > 1 &&
      url.pathname.endsWith("/") &&
      !["/guides/", "/blueprints/", "/github/", "/api/", "/go/"].includes(url.pathname) &&
      !url.pathname.startsWith("/api/") &&
      !url.pathname.startsWith("/go/")
    ) {
      return Response.redirect(`https://zerofluffops.com${url.pathname.slice(0, -1)}${url.search}`, 301);
    }

    // CORS preflight for /api/*
    if (url.pathname.startsWith("/api/") && request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "https://zerofluffops.com",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    // POST /api/telemetry — anonymous FinOps flywheel signal collector
    if (url.pathname === "/api/telemetry" && request.method === "POST") {
      try {
        const text = await request.text();
        if (text.length > 2048) {
          return jsonResponse({ ok: false, error: "payload_too_large" }, 413);
        }
        const parsed = JSON.parse(text);
        const signal = sanitizePayload(parsed);
        if (!signal) {
          return jsonResponse({ ok: false, error: "invalid_payload" }, 400);
        }

        const country = request.cf?.country || "XX";
        const day = new Date().toISOString().slice(0, 10);

        // Structured JSON log captured automatically by Cloudflare Workers Observability Logs
        console.log(
          JSON.stringify({
            type: "flywheel_telemetry",
            day,
            country,
            ...signal,
          })
        );

        applyToStats(memStats, signal);

        // Optional KV persistence if FLYWHEEL_KV binding is configured
        if (env.FLYWHEEL_KV) {
          ctx.waitUntil(
            (async () => {
              const key = `stats:${day}`;
              const cur = (await env.FLYWHEEL_KV.get(key, { type: "json" })) || {
                day,
                total_events: 0,
                audits: 0,
                shares: 0,
                downloads: 0,
                missing_filter_count: 0,
                bill_sum: 0,
                save_yr_sum: 0,
                platforms: {},
                cats: {},
              };
              applyToStats(cur, signal);
              await env.FLYWHEEL_KV.put(key, JSON.stringify(cur), { expirationTtl: 60 * 60 * 24 * 90 });
            })()
          );
        }

        return jsonResponse({ ok: true, recorded: signal.event }, 200);
      } catch {
        return jsonResponse({ ok: false, error: "bad_json" }, 400);
      }
    }

    // GET /api/benchmarks — live anonymous benchmark summary
    if (url.pathname === "/api/benchmarks" && request.method === "GET") {
      let stats = memStats;
      const day = new Date().toISOString().slice(0, 10);
      if (env.FLYWHEEL_KV) {
        const kvStats = await env.FLYWHEEL_KV.get(`stats:${day}`, { type: "json" });
        if (kvStats) stats = kvStats;
      }
      const audits = stats.audits || 0;
      return jsonResponse(
        {
          ok: true,
          day,
          storage: env.FLYWHEEL_KV ? "kv" : "edge_observability",
          total_events: stats.total_events || 0,
          audits,
          shares: stats.shares || 0,
          downloads: stats.downloads || 0,
          avg_bill_usd: audits ? Math.round((stats.bill_sum || 0) / audits) : 0,
          avg_annual_savings_usd: audits ? Math.round((stats.save_yr_sum || 0) / audits) : 0,
          pct_missing_filter: audits ? Math.round(((stats.missing_filter_count || 0) / audits) * 100) : 0,
          platforms: stats.platforms || {},
          detected_cats: stats.cats || {},
        },
        200,
        { "Cache-Control": "public, max-age=120" }
      );
    }

    // Default: serve static site assets
    return env.ASSETS.fetch(request);
  },
};
