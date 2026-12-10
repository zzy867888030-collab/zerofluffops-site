// 2026 AI Automation Cost Calculator Engine (v3 — /go/ Redirects + 1-Click VPS Monetization)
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

  let activePreset = "inbox";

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
      return { price: 0, plan: `Free Plan (up to ${m.free_ops.toLocaleString()} ops/mo)`, note: "Great for testing" };
    }
    const packs = Math.ceil(totalOps / m.core_ops_per_pack);
    if (packs === 1) {
      return { price: coreUnit, plan: `Core Plan (${m.core_ops_per_pack.toLocaleString()} ops/mo, ${cycleLabel})`, note: isMonthly ? `$${m.core_annual_usd}/mo billed annually · 1 mo free via partner link` : `$${m.core_monthly_usd}/mo billed monthly · 1 mo free via partner link` };
    }
    if (packs <= 4) {
      return { price: +(packs * coreUnit).toFixed(2), plan: `Core Tier (${(packs * m.core_ops_per_pack).toLocaleString()} ops/mo, ${cycleLabel})`, note: "Visual canvas + BYO AI keys" };
    }
    const price = +(packs * proUnit).toFixed(2);
    return { price, plan: `Pro/Teams Tier (${(packs * m.core_ops_per_pack).toLocaleString()} ops/mo, ${cycleLabel})`, note: "Filter early to save credits" };
  }

  function calcN8nCloud(runs, isMonthly) {
    const n = PRICING.n8n_cloud;
    const cycleLabel = isMonthly ? "monthly" : "annual";
    const starterPrice = isMonthly ? (n.starter_monthly_usd || 26.0) : n.starter_annual_usd;
    const proPrice = isMonthly ? (n.pro_monthly_usd || 64.0) : n.pro_annual_usd;
    if (runs <= n.starter_executions) {
      return { price: starterPrice, plan: `Starter Cloud (${n.starter_executions.toLocaleString()} executions/mo, ${cycleLabel})`, note: "Flat per execution — steps are free!" };
    }
    if (runs <= n.pro_executions) {
      return { price: proPrice, plan: `Pro Cloud (${n.pro_executions.toLocaleString()} executions/mo, ${cycleLabel})`, note: "Unlimited steps per workflow run" };
    }
    const extraBlocks = Math.ceil((runs - n.pro_executions) / 10000);
    return {
      price: proPrice + extraBlocks * n.extra_10k_usd,
      plan: `Scaled Cloud (${runs.toLocaleString()} executions/mo, ${cycleLabel})`,
      note: "Consider 1-click VPS hosting at this volume"
    };
  }

  function calcN8nSelfHost(runs) {
    const s = PRICING.n8n_selfhost;
    const vps = runs <= s.small_vps_max_runs ? s.small_vps_usd : s.medium_vps_usd;
    return {
      price: vps,
      plan: `n8n Community ($0) + ~$${vps}/mo 1-Click Cloud VPS`,
      note: "Unlimited executions & AI loops — deploy in 2 mins"
    };
  }

  function calcZapier(runs, steps, isMonthly) {
    const z = PRICING.zapier;
    const cycleLabel = isMonthly ? "monthly" : "annual";
    const tasks = runs * Math.max(1, steps - 1);
    if (tasks <= z.free_tasks) {
      return { price: 0, plan: `Free Plan (${z.free_tasks} tasks/mo, 2-step limit)`, note: "Multi-step requires paid plan" };
    }
    for (const tier of z.tiers) {
      if (tasks <= tier.max_tasks) {
        const tierPrice = isMonthly ? (tier.monthly ?? tier.price) : (tier.annual ?? tier.price);
        return { price: tierPrice, plan: `${tier.label} · ${cycleLabel}`, note: `${tasks.toLocaleString()} billable tasks/mo` };
      }
    }
    const top = z.tiers[z.tiers.length - 1];
    const topPrice = isMonthly ? (top.monthly ?? top.price) : (top.annual ?? top.price);
    const extraUnit = isMonthly ? (z.extra_50k_monthly_usd || z.extra_50k_usd) : z.extra_50k_usd;
    const extra = Math.ceil((tasks - top.max_tasks) / 50000);
    return {
      price: +(topPrice + extra * extraUnit).toFixed(2),
      plan: `High-Volume Tier (${tasks.toLocaleString()} tasks/mo, ${cycleLabel})`,
      note: "Per-task pricing scales sharply"
    };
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

  function render() {
    const runs = parseInt(runsInput.value, 10);
    const baseSteps = parseInt(stepsInput.value, 10);
    const aiLoop = aiLoopInput.checked;
    const showSelfHost = selfHostInput.checked;
    const isMonthly = billingMonthlyInput ? billingMonthlyInput.checked : false;

    const effectiveSteps = aiLoop ? baseSteps + 10 : baseSteps;
    const totalOps = runs * effectiveSteps;

    document.getElementById("runsVal").textContent = runs.toLocaleString();
    document.getElementById("stepsVal").textContent = `${baseSteps} steps`;
    document.getElementById("effectiveSummary").innerHTML =
      `Monthly load: <strong>${runs.toLocaleString()} runs</strong> × <strong>${effectiveSteps} effective steps</strong> = <strong>${totalOps.toLocaleString()} operations/mo</strong>` +
      (aiLoop ? " (includes +10 AI agent loop steps/run)" : "") +
      ` · Comparing <strong>${isMonthly ? "Monthly" : "Annual"}</strong> rates apples-to-apples`;

    const makeRes = calcMake(totalOps, isMonthly);
    const n8nCloudRes = calcN8nCloud(runs, isMonthly);
    const n8nSelfRes = calcN8nSelfHost(runs);
    const zapierRes = calcZapier(runs, effectiveSteps, isMonthly);

    const items = [
      {
        id: "make",
        name: "Make.com",
        color: "#c084fc",
        res: makeRes,
        ctaText: "Try Make Free (1 Mo Core + 10k Credits) →",
        ctaClass: "cta-make",
        url: withPreset(LINKS.make)
      },
      {
        id: "n8n",
        name: "n8n Cloud",
        color: "#ff6d5a",
        res: n8nCloudRes,
        ctaText: "Explore n8n Cloud →",
        ctaClass: "cta-n8n",
        url: withPreset(LINKS.n8n)
      },
      {
        id: "zapier",
        name: "Zapier",
        color: "#fb923c",
        res: zapierRes,
        ctaText: "See 48h Zapier Exit Plan →",
        ctaClass: "cta-neutral",
        url: "compare/best-zapier-alternatives.html",
        isInternal: true
      }
    ];

    if (showSelfHost) {
      items.push({
        id: "selfhost",
        name: "n8n 1-Click Self-Hosted",
        color: "#34d399",
        res: n8nSelfRes,
        ctaText: "Deploy 1-Click n8n VPS (~$6/mo) →",
        ctaClass: "cta-vps",
        url: withPreset(LINKS.vps || LINKS.n8n)
      });
    }

    const comparable = items.filter((x) => !x.isBonus);
    const cheapest = comparable.reduce((a, b) => (a.res.price <= b.res.price ? a : b));
    const maxPrice = Math.max(...comparable.map((x) => x.res.price), 25);

    const annualSave = Math.max(0, Math.round((zapierRes.price - cheapest.res.price) * 12));
    document.getElementById("winnerHeadline").textContent =
      `Best Value for Your Stack: ${cheapest.name} ($${cheapest.res.price}/mo)`;
    document.getElementById("savingsAmount").textContent =
      annualSave > 0 ? `Save ~$${annualSave.toLocaleString()}/yr vs Zapier` : "Within Free Tier!";

    const winnerCta = document.getElementById("winnerPrimaryCta");
    if (winnerCta) {
      winnerCta.href = cheapest.url;
      winnerCta.textContent = cheapest.id === "selfhost"
        ? `Deploy Winner: 1-Click n8n VPS (~$${cheapest.res.price}/mo) →`
        : cheapest.id === "make"
        ? `Start Winner: Make.com (1 Mo Core Free) →`
        : cheapest.ctaText;
      winnerCta.className = `cta-btn ${cheapest.ctaClass}`;
    }

    const grid = document.getElementById("resultsGrid");
    grid.innerHTML = items
      .map((item) => {
        const isWinner = !item.isBonus && item.id === cheapest.id;
        const pct = item.isBonus ? 18 : Math.max(8, Math.round((item.res.price / maxPrice) * 100));
        const linkAttrs = item.isInternal ? "" : ' target="_blank" rel="noopener sponsored"';
        return `
          <div class="tool-card ${isWinner ? "winner" : ""}">
            <div>
              <div class="tool-top">
                <span class="tool-name" style="color:${item.color}">${item.name}</span>
                <span class="tag ${isWinner ? "tag-win" : "tag-note"}">
                  ${isWinner ? "Lowest Cost" : item.id === "zapier" ? "Baseline" : "Compare"}
                </span>
              </div>
              <div class="price-row">
                <span class="price-num">$${item.res.price}</span>
                <span class="price-unit">/ month</span>
              </div>
              <div class="plan-detail">
                <strong>${item.res.plan}</strong><br/>${item.res.note}
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${pct}%;background:${item.color}"></div>
              </div>
            </div>
            <a class="cta-btn ${item.ctaClass}" href="${item.url}"${linkAttrs}>${item.ctaText}</a>
          </div>
        `;
      })
      .join("");
  }

  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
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
  if (params.get("preset") && PRESETS[params.get("preset")]) {
    activePreset = params.get("preset");
  }
  if (params.get("runs")) runsInput.value = params.get("runs");
  if (params.get("steps")) stepsInput.value = params.get("steps");
  if (params.get("ai") === "1") aiLoopInput.checked = true;
  if (params.get("selfhost") === "1") selfHostInput.checked = true;
  if (billingMonthlyInput && params.get("billing") === "monthly") billingMonthlyInput.checked = true;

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
      shareBtn.textContent = "Copied shareable calculation link!";
      setTimeout(() => {
        shareBtn.textContent = "Copy Shareable Calculation Link";
      }, 2200);
    });
  }

  render();
})();
