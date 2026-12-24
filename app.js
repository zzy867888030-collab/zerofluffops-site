// 2026 AI Automation Cost Calculator Engine (v4 — Swiss Grid Matrix + /go/ Redirects)
// Reads redirect/affiliate URLs from window.AFF_LINKS (injected by scripts/build_site.py)

(function () {
  const LINKS = window.AFF_LINKS || {
    make: "go/make.html?src=calculator",
    vps: "go/vps.html?src=calculator",
    n8n: "go/n8n.html?src=calculator",
    zapier: "go/zapier.html?src=calculator",
    reclaim: "go/reclaim.html?src=calculator",
    notion: "go/notion.html?src=calculator"
  };

  const PRESETS = {
    inbox: { runs: 1500, steps: 5, aiLoop: false, selfHost: true },
    agency: { runs: 4000, steps: 8, aiLoop: false, selfHost: true },
    agent: { runs: 3000, steps: 6, aiLoop: true, selfHost: true },
    ecom: { runs: 12000, steps: 7, aiLoop: false, selfHost: true }
  };

  let activePreset = "agency";

  const PRICING = window.PRICING_2026 || {
    make: { free_ops: 1000, core_ops_per_pack: 10000, core_annual_usd: 12.0, core_monthly_usd: 16.0, pro_annual_usd_per_10k: 21.0, pro_monthly_usd_per_10k: 29.0 },
    n8n_cloud: { starter_executions: 2500, starter_annual_usd: 22.0, starter_monthly_usd: 26.0, pro_executions: 10000, pro_annual_usd: 54.0, pro_monthly_usd: 64.0, extra_10k_usd: 45.0 },
    n8n_selfhost: { small_vps_max_runs: 15000, small_vps_usd: 6.0, medium_vps_usd: 12.0 },
    zapier: {
      free_tasks: 100,
      tiers: [
        { max_tasks: 750, price: 19.99, annual: 19.99, monthly: 29.99, label: "Professional (750 tasks/mo)" },
        { max_tasks: 2000, price: 49.0, annual: 49.0, monthly: 73.5, label: "Professional (2,000 tasks/mo)" },
        { max_tasks: 5000, price: 89.0, annual: 89.0, monthly: 133.5, label: "Professional (5,000 tasks/mo)" },
        { max_tasks: 10000, price: 129.0, annual: 129.0, monthly: 193.5, label: "Team/Pro (10,000 tasks/mo)" },
        { max_tasks: 20000, price: 189.0, annual: 189.0, monthly: 283.5, label: "Team (20,000 tasks/mo)" },
        { max_tasks: 50000, price: 299.0, annual: 299.0, monthly: 448.5, label: "Team (50,000 tasks/mo)" }
      ],
      extra_50k_usd: 250.0,
      extra_50k_monthly_usd: 300.0
    }
  };

  function calcMake(totalOps, isMonthly) {
    const m = PRICING.make;
    const cycleLabel = isMonthly ? "monthly" : "annual";
    const coreUnit = isMonthly ? m.core_monthly_usd : m.core_annual_usd;
    const proUnit = isMonthly ? (m.pro_monthly_usd_per_10k || 29.0) : m.pro_annual_usd_per_10k;
    if (totalOps <= m.free_ops) {
      return { price: 0, plan: `Free (${m.free_ops.toLocaleString()} ops/mo)`, note: "Testing tier" };
    }
    const packs = Math.ceil(totalOps / m.core_ops_per_pack);
    if (packs <= 4) {
      return {
        price: +(packs * coreUnit).toFixed(2),
        plan: `Core · ${(packs * m.core_ops_per_pack).toLocaleString()} ops (${cycleLabel})`,
        note: "Visual canvas + BYO AI keys"
      };
    }
    const price = +(packs * proUnit).toFixed(2);
    return {
      price,
      plan: `Pro · ${(packs * m.core_ops_per_pack).toLocaleString()} ops (${cycleLabel})`,
      note: "Filter early to cut credits"
    };
  }

  function calcN8nCloud(runs, isMonthly) {
    const n = PRICING.n8n_cloud;
    const cycleLabel = isMonthly ? "monthly" : "annual";
    const starterPrice = isMonthly ? (n.starter_monthly_usd || 26.0) : n.starter_annual_usd;
    const proPrice = isMonthly ? (n.pro_monthly_usd || 64.0) : n.pro_annual_usd;
    if (runs <= n.starter_executions) {
      return { price: starterPrice, plan: `Starter · ${n.starter_executions.toLocaleString()} execs (${cycleLabel})`, note: "Unlimited steps per run" };
    }
    if (runs <= n.pro_executions) {
      return { price: proPrice, plan: `Pro · ${n.pro_executions.toLocaleString()} execs (${cycleLabel})`, note: "Unlimited steps per run" };
    }
    const extraBlocks = Math.ceil((runs - n.pro_executions) / 10000);
    return {
      price: proPrice + extraBlocks * n.extra_10k_usd,
      plan: `Scaled · ${runs.toLocaleString()} execs (${cycleLabel})`,
      note: "Self-host VPS saves more"
    };
  }

  function calcN8nSelfHost(runs) {
    const s = PRICING.n8n_selfhost;
    const vps = runs <= s.small_vps_max_runs ? s.small_vps_usd : s.medium_vps_usd;
    return {
      price: vps,
      plan: `Community ($0) + $${vps}/mo VPS`,
      note: "Unlimited executions & AI loops"
    };
  }

  function calcZapier(runs, steps, isMonthly) {
    const z = PRICING.zapier;
    const cycleLabel = isMonthly ? "monthly" : "annual";
    const tasks = runs * Math.max(1, steps - 1);
    if (tasks <= z.free_tasks) {
      return { price: 0, plan: `Free (${z.free_tasks} tasks, 2-step cap)`, note: "No multi-step flows" };
    }
    for (const tier of z.tiers) {
      if (tasks <= tier.max_tasks) {
        const tierPrice = isMonthly ? (tier.monthly ?? tier.price) : (tier.annual ?? tier.price);
        return { price: tierPrice, plan: `${tier.label} · ${cycleLabel}`, note: `${tasks.toLocaleString()} tasks/mo` };
      }
    }
    const top = z.tiers[z.tiers.length - 1];
    const topPrice = isMonthly ? (top.monthly ?? top.price) : (top.annual ?? top.price);
    const extraUnit = isMonthly ? (z.extra_50k_monthly_usd || z.extra_50k_usd) : z.extra_50k_usd;
    const extra = Math.ceil((tasks - top.max_tasks) / 50000);
    return {
      price: +(topPrice + extra * extraUnit).toFixed(2),
      plan: `High-Vol · ${tasks.toLocaleString()} tasks (${cycleLabel})`,
      note: "Per-task bill scales steeply"
    };
  }

  function fmtCostPerRun(price, runs) {
    if (price <= 0 || runs <= 0) return "$0.0000";
    const v = price / runs;
    return v < 0.1 ? `$${v.toFixed(4)}` : `$${v.toFixed(2)}`;
  }

  const runsInput = document.getElementById("runs");
  const stepsInput = document.getElementById("steps");
  const aiLoopInput = document.getElementById("aiLoop");
  const selfHostInput = document.getElementById("selfHost");
  const billingMonthlyInput = document.getElementById("billingMonthly");

  if (!runsInput) return;

  function withPreset(url) {
    const sep = url.indexOf("?") >= 0 ? "&" : "?";
    return `${url}${sep}preset=${encodeURIComponent(activePreset)}`;
  }

  function syncToggleLabels() {
    [
      [aiLoopInput, "aiLoopPill"],
      [selfHostInput, "selfHostPill"],
      [billingMonthlyInput, "billingMonthlyPill"]
    ].forEach(([el, pillId]) => {
      if (!el) return;
      const pill = document.getElementById(pillId);
      if (pill) pill.textContent = el.checked ? "ON" : "OFF";
    });
  }

  function syncRangeTrack(el) {
    if (!el) return;
    const min = Number(el.min) || 0;
    const max = Number(el.max) || 100;
    const val = Number(el.value) || 0;
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    el.style.background = `linear-gradient(to right, #EA580C 0%, #EA580C ${pct}%, #D4D4CE ${pct}%, #D4D4CE 100%)`;
  }

  function render() {
    const runs = parseInt(runsInput.value, 10);
    const baseSteps = parseInt(stepsInput.value, 10);
    const aiLoop = aiLoopInput.checked;
    const showSelfHost = selfHostInput.checked;
    const isMonthly = billingMonthlyInput ? billingMonthlyInput.checked : false;

    syncToggleLabels();
    syncRangeTrack(runsInput);
    syncRangeTrack(stepsInput);

    const effectiveSteps = aiLoop ? baseSteps + 10 : baseSteps;
    const totalOps = runs * effectiveSteps;

    document.getElementById("runsVal").textContent = runs.toLocaleString();
    document.getElementById("stepsVal").textContent = String(baseSteps).padStart(2, "0");

    const summaryEl = document.getElementById("effectiveSummary");
    if (summaryEl) {
      summaryEl.innerHTML =
        `LOAD: <strong>${runs.toLocaleString()} runs</strong> × <strong>${effectiveSteps} eff. steps</strong> = <strong>${totalOps.toLocaleString()} ops/mo</strong>` +
        (aiLoop ? " (+10 AI loop steps/run)" : "") +
        ` · <strong>${isMonthly ? "MONTHLY" : "ANNUAL"}</strong> RATES`;
    }

    const makeRes = calcMake(totalOps, isMonthly);
    const n8nCloudRes = calcN8nCloud(runs, isMonthly);
    const n8nSelfRes = calcN8nSelfHost(runs);
    const zapierRes = calcZapier(runs, effectiveSteps, isMonthly);

    const items = [];
    if (showSelfHost) {
      items.push({
        id: "selfhost",
        name: "n8n 1-Click VPS",
        res: n8nSelfRes,
        ctaText: "Deploy VPS ↗",
        url: withPreset(LINKS.vps || LINKS.n8n),
        isInternal: false
      });
    }
    items.push(
      {
        id: "make",
        name: "Make.com Core",
        res: makeRes,
        ctaText: "Try Make ↗",
        url: withPreset(LINKS.make),
        isInternal: false
      },
      {
        id: "n8n",
        name: "n8n Cloud Pro",
        res: n8nCloudRes,
        ctaText: "Cloud ↗",
        url: withPreset(LINKS.n8n),
        isInternal: false
      },
      {
        id: "zapier",
        name: "Zapier Team",
        res: zapierRes,
        ctaText: "Audit .JSON →",
        url: "audit.html?p=zapier&b=" + encodeURIComponent(String(Math.round(zapierRes.price))) + "&r=" + encodeURIComponent(String(runs)) + "&ai=" + (aiLoop ? "1" : "0"),
        isInternal: true
      }
    );

    const cheapest = items.reduce((a, b) => (a.res.price <= b.res.price ? a : b));
    const maxPrice = Math.max(...items.map((x) => x.res.price), 25);
    const annualSave = Math.max(0, Math.round((zapierRes.price - cheapest.res.price) * 12));

    document.getElementById("winnerHeadline").textContent =
      `BEST VALUE: ${cheapest.name.toUpperCase()} ($${cheapest.res.price}/MO)`;
    document.getElementById("savingsAmount").textContent =
      annualSave > 0 ? `DELTA: -$${annualSave.toLocaleString()}/YR` : "WITHIN FREE TIER";

    const winnerCta = document.getElementById("winnerPrimaryCta");
    if (winnerCta) {
      winnerCta.href = cheapest.url;
      winnerCta.textContent = cheapest.id === "selfhost"
        ? `Deploy Winner: 1-Click n8n VPS ($${cheapest.res.price}/mo) ↗`
        : cheapest.id === "make"
        ? "Start Winner: Make.com (1 Mo Core Free) ↗"
        : cheapest.ctaText;
    }

    const grid = document.getElementById("resultsGrid");
    if (!grid) return;

    const rowsHtml = items
      .map((item) => {
        const isWinner = item.id === cheapest.id;
        const isZapier = item.id === "zapier";
        const pct = Math.max(5, Math.round((item.res.price / maxPrice) * 100));
        const linkAttrs = item.isInternal ? "" : ' target="_blank" rel="noopener sponsored"';
        const priceCls = isWinner ? "is-win" : isZapier ? "is-high" : "";
        const btnCls = isWinner ? "matrix-btn is-primary" : "matrix-btn";
        const labelExtra = item.id === "make" && item.res.price > 48 ? "Make.com Pro" : item.name;
        const subPlan = isZapier
          ? `${item.res.note} · <a href="compare/best-zapier-alternatives.html" style="color:#52525B;">48h exit plan</a>`
          : item.res.plan;

        return `
          <tr class="${isWinner ? "is-winner" : ""}">
            <td>
              <span class="matrix-platform">${labelExtra}</span>
              <span class="matrix-plan-sub">${subPlan}</span>
            </td>
            <td class="matrix-price ${priceCls}">$${item.res.price}/mo</td>
            <td class="mono">${fmtCostPerRun(item.res.price, runs)}</td>
            <td>
              <div class="gauge-track" aria-hidden="true">
                <div class="gauge-fill ${isWinner ? "is-win" : ""}" style="width:${pct}%"></div>
              </div>
            </td>
            <td class="matrix-action">
              <a class="${btnCls}" href="${item.url}"${linkAttrs}>${item.ctaText}</a>
            </td>
          </tr>`;
      })
      .join("");

    grid.innerHTML = `
      <div class="matrix-wrap">
        <table class="matrix-table">
          <thead>
            <tr>
              <th>Platform</th>
              <th>Monthly</th>
              <th>Cost/Run</th>
              <th>Load</th>
              <th style="text-align:right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>`;
  }

  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-preset]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const key = btn.dataset.preset;
      const p = PRESETS[key];
      if (!p) return;
      activePreset = key;
      runsInput.value = p.runs;
      stepsInput.value = p.steps;
      aiLoopInput.checked = p.aiLoop;
      selfHostInput.checked = p.selfHost;
      try {
        window.history.replaceState(null, "", `?preset=${encodeURIComponent(key)}`);
      } catch (_) {}
      render();
    });
  });

  [runsInput, stepsInput, aiLoopInput, selfHostInput, billingMonthlyInput].filter(Boolean).forEach((el) => {
    el.addEventListener("input", () => {
      activePreset = "custom";
      render();
    });
    el.addEventListener("change", render);
  });

  const params = new URLSearchParams(window.location.search);
  const presetParam = params.get("preset");
  if (presetParam && PRESETS[presetParam]) {
    activePreset = presetParam;
    const p = PRESETS[presetParam];
    runsInput.value = p.runs;
    stepsInput.value = p.steps;
    aiLoopInput.checked = p.aiLoop;
    selfHostInput.checked = p.selfHost;
  } else if (!params.get("runs") && !params.get("steps")) {
    const p = PRESETS.agency;
    runsInput.value = p.runs;
    stepsInput.value = p.steps;
    aiLoopInput.checked = p.aiLoop;
    selfHostInput.checked = p.selfHost;
  }
  if (params.get("runs")) runsInput.value = params.get("runs");
  if (params.get("steps")) stepsInput.value = params.get("steps");
  if (params.get("ai") === "1") aiLoopInput.checked = true;
  if (params.get("ai") === "0") aiLoopInput.checked = false;
  if (params.get("selfhost") === "1") selfHostInput.checked = true;
  if (params.get("selfhost") === "0") selfHostInput.checked = false;
  if (billingMonthlyInput && params.get("billing") === "monthly") billingMonthlyInput.checked = true;

  // Highlight matching preset button on load
  document.querySelectorAll("[data-preset]").forEach((b) => {
    b.classList.toggle("active", b.dataset.preset === activePreset);
  });

  const shareBtn = document.getElementById("shareCalcBtn");
  if (shareBtn) {
    shareBtn.addEventListener("click", () => {
      const q = new URLSearchParams({
        runs: runsInput.value,
        steps: stepsInput.value,
        ai: aiLoopInput.checked ? "1" : "0",
        selfhost: selfHostInput.checked ? "1" : "0",
        billing: billingMonthlyInput && billingMonthlyInput.checked ? "monthly" : "annual"
      });
      const url = `${window.location.origin}${window.location.pathname}?${q.toString()}`;
      navigator.clipboard?.writeText(url);
      try {
        if (navigator.sendBeacon && (location.hostname === "zerofluffops.com" || location.hostname === "www.zerofluffops.com")) {
          navigator.sendBeacon("/api/telemetry", JSON.stringify({
            event: "share",
            platform: "zapier",
            runs_mo: Number(runsInput.value) || 0,
            has_ai: Boolean(aiLoopInput.checked),
            path: location.pathname
          }));
        }
      } catch (e) {}
      shareBtn.textContent = "COPIED SHAREABLE LINK";
      setTimeout(() => {
        shareBtn.textContent = "COPY SHARE LINK";
      }, 2200);
    });
  }

  render();
})();
