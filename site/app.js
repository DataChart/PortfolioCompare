/* Portfolio Compare dashboard. Reads strategies.json and each strategy's collected data; no build step.
   Views: #compare (every strategy side by side) and #<strategy id> (one strategy in full). */
(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const usd = (n, d = 2) =>
    (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (n) => (n > 0 ? "+" : "") + n.toFixed(2) + "%";
  const pts = (n) => (n > 0 ? "+" : "") + n.toFixed(2) + " pts";
  const cls = (n) => (n > 0 ? "up" : n < 0 ? "down" : "");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const shortDate = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : null);
  const link = (u, label) => (safeUrl(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(label || hostname(u))}</a>` : esc(u || "n/a"));
  function hostname(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } }
  const compact = (v) => (Math.abs(v) >= 1000 ? "$" + (v / 1000).toFixed(v >= 100000 ? 0 : 1) + "k" : usd(v, 0));
  const fmtQty = (s) => Number(s).toLocaleString("en-US", { maximumFractionDigits: 4 });
  // The generic field names from SCHEMA.md, falling back to the stock portfolio's names.
  const assetOf = (x) => x.asset ?? x.ticker;
  const qtyOf = (x) => x.quantity ?? x.shares;
  const color = (i) => `var(--s${i + 1})`;

  async function getJSON(path, fallback) {
    try { const r = await fetch(path, { cache: "no-store" }); return r.ok ? await r.json() : fallback; } catch { return fallback; }
  }
  async function getText(path) {
    try { const r = await fetch(path, { cache: "no-store" }); return r.ok ? await r.text() : ""; } catch { return ""; }
  }

  const demo = new URLSearchParams(location.search).has("demo");
  const app = { strategies: [], byId: {}, view: null, sRange: "all", cRange: "all", hidden: new Set() };

  /* ---------- loading ---------- */
  async function init() {
    const [reg, manifest] = await Promise.all([
      getJSON("strategies.json", { strategies: [] }),
      getJSON("data/manifest.json", { strategies: {} }),
    ]);
    app.reg = reg;
    app.manifest = manifest;
    app.strategies = await Promise.all(reg.strategies.map((s, i) => loadStrategy(s, i, manifest.strategies[s.id] || { status: "planned" })));
    app.strategies.forEach((s) => (app.byId[s.id] = s));
    const cb = reg.comparison_benchmark || {};
    const src = app.byId[cb.strategy];
    app.bench = { name: (src && src.benchmark && src.benchmark.index) || cb.name || "S&P 500", closes: (src && src.benchmark && src.benchmark.closes) || [] };

    $("#demo-banner").hidden = !demo;
    if (manifest.collected_at) $("#collected").textContent = `Data collected ${new Date(manifest.collected_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}.`;
    renderTabs();
    wireRange("#view-compare", (r) => { app.cRange = r; renderCompareChart(); });
    wireRange("#view-strategy", (r) => { app.sRange = r; renderChart(app.cur); });
    window.addEventListener("hashchange", route);
    let t;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => (app.view === "compare" ? renderCompareChart() : app.cur && app.cur.ok && renderChart(app.cur)), 120); });
    route();
  }

  async function loadStrategy(meta, index, status) {
    const s = { ...meta, index, state: status.status, problems: status.problems || [], ok: false, sample: false };
    let base = null;
    if (status.status === "ok") base = `data/${meta.id}/`;
    else if (status.status === "planned" && demo) { base = `samples/${meta.id}/`; s.sample = true; }
    if (!base) return s;
    const [cfg, ledger, history, portfolio, guidance, benchmark] = await Promise.all([
      getJSON(base + "settings.json", {}),
      getJSON(base + "ledger.json", { transactions: [] }),
      getJSON(base + "history.json", { snapshots: [] }),
      getJSON(base + "portfolio.json", null),
      getText(base + "strategy.md"),
      getJSON(base + "benchmark.json", null),
    ]);
    if (!portfolio) return s;
    Object.assign(s, { ok: true, cfg, txs: ledger.transactions || [], snaps: history.snapshots || [], p: portfolio, guidance, benchmark });
    s.start = portfolio.starting_cash ?? cfg.starting_cash ?? 10000;
    return s;
  }

  /* ---------- routing and tabs ---------- */
  function route() {
    const id = location.hash.replace(/^#\/?/, "") || "compare";
    const s = app.byId[id];
    app.view = s ? id : "compare";
    $$(".tab").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === app.view)));
    $("#view-compare").hidden = !!s;
    $("#view-strategy").hidden = !s;
    if (s) renderStrategy(s); else renderCompare();
    window.scrollTo({ top: 0 });
  }

  function renderTabs() {
    const tabs = [`<button class="tab" role="tab" data-view="compare">Compare all</button>`].concat(app.strategies.map((s) =>
      `<button class="tab" role="tab" data-view="${esc(s.id)}"><span class="swatch" style="background:${color(s.index)}"></span>${esc(s.short)}${s.ok && !s.sample ? "" : ` <span class="soon">${s.sample ? "sample" : s.state === "error" ? "held back" : "soon"}</span>`}</button>`));
    $("#tabs").innerHTML = tabs.join("");
    $$(".tab").forEach((b) => b.addEventListener("click", () => { location.hash = b.dataset.view === "compare" ? "" : "#" + b.dataset.view; if (b.dataset.view === "compare") route(); }));
  }

  function wireRange(scope, fn) {
    $$(scope + " .range button").forEach((b) =>
      b.addEventListener("click", () => {
        $$(scope + " .range button").forEach((x) => x.classList.toggle("on", x === b));
        fn(b.dataset.range);
      })
    );
  }

  /* ---------- shared helpers ---------- */
  function factStatus(items) {
    const flagged = items.filter((f) => f.status === "flagged").length;
    const sample = items.filter((f) => f.status === "sample").length;
    const pending = items.length - flagged - sample - items.filter((f) => f.status === "cleared").length;
    return { flagged, sample, pending };
  }
  function strategyFacts(s) {
    return s.txs.map((t) => t.fact_check || {}).concat(s.snaps.map((x) => x.fact_check || {}));
  }
  function setPill(fs, count, noun) {
    const pill = $("#audit-pill");
    pill.hidden = false;
    if (fs.sample && fs.sample === count) { pill.className = "pill pend"; pill.textContent = "● Sample data, not fact checked"; }
    else if (fs.sample && !fs.flagged && !fs.pending) { pill.className = "pill ok"; pill.textContent = "✓ Live data fact check cleared · samples unchecked"; }
    else if (fs.flagged) { pill.className = "pill fail"; pill.textContent = `✕ ${fs.flagged} item${fs.flagged > 1 ? "s" : ""} failed fact check`; }
    else if (fs.pending) { pill.className = "pill pend"; pill.textContent = `● ${fs.pending} awaiting fact check`; }
    else { pill.className = "pill ok"; pill.textContent = `✓ All ${noun} fact check cleared`; }
  }
  function badge(fc) {
    const s = (fc || {}).status;
    if (s === "cleared") return '<span class="badge ok">✓ Fact check cleared</span>';
    if (s === "flagged") return '<span class="badge fail">✕ Failed fact check</span>';
    if (s === "sample") return '<span class="badge sample">Sample</span>';
    return '<span class="badge pend">● Pending fact check</span>';
  }
  function feeSummary(cfg) {
    const f = cfg.fees || {};
    if (f.summary) return f.summary;
    const s = f.schedule && f.schedule[f.schedule.length - 1];
    if (!s) return "";
    return `${usd(s.commission_per_trade)} commission per trade` + (s.slippage_pct ? ` plus ${s.slippage_pct}% slippage.` : ", filled at the closing price.");
  }
  /* Benchmark value on or before a date (markets close on weekends and holidays; cases and cards don't). */
  function closeOn(closes, date) {
    let lo = 0, hi = closes.length - 1, best = null;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (closes[m].date <= date) { best = closes[m]; lo = m + 1; } else hi = m - 1; }
    return best;
  }
  function benchReturn(closes, from, to) {
    const a = closeOn(closes, from), b = closeOn(closes, to);
    return a && b ? (b.close / a.close - 1) * 100 : null;
  }
  function maxDrawdown(snaps) {
    let peak = -Infinity, dd = 0;
    for (const s of snaps) { peak = Math.max(peak, s.total_value); dd = Math.min(dd, (s.total_value / peak - 1) * 100); }
    return dd;
  }
  function clip(points, range) {
    if (range === "all" || !points.length) return points;
    const last = points.reduce((m, p) => (p.date > m ? p.date : m), points[0].date);
    const cut = new Date(Date.parse(last) - Number(range) * 864e5).toISOString().slice(0, 10);
    return points.filter((p) => p.date >= cut);
  }
  function niceTicks(lo, hi, n) {
    const span = hi - lo, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => span / s <= n) || 10 * mag;
    const out = [];
    for (let v = Math.floor(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
    return out;
  }
  function dateTicks(dates, n) {
    if (dates.length <= n) return dates;
    const out = [], step = (dates.length - 1) / (n - 1);
    for (let i = 0; i < n; i++) out.push(dates[Math.round(i * step)]);
    return out;
  }
  /* Spread end labels so none overlap; keeps their order. */
  function spread(ys, gap, lo, hi) {
    const idx = ys.map((y, i) => i).sort((a, b) => ys[a] - ys[b]);
    const out = ys.slice();
    for (let k = 1; k < idx.length; k++) out[idx[k]] = Math.max(out[idx[k]], out[idx[k - 1]] + gap);
    const n = idx.length - 1;
    if (n >= 0 && out[idx[n]] > hi) {
      out[idx[n]] = hi;
      for (let k = n - 1; k >= 0; k--) out[idx[k]] = Math.min(out[idx[k]], out[idx[k + 1]] - gap);
    }
    return out;
  }
  function placeTip(tip, svgRect, W, H, bx, by) {
    tip.hidden = false;
    const px = svgRect.left + (bx / W) * svgRect.width, py = svgRect.top + (by / H) * svgRect.height;
    const tw = tip.offsetWidth;
    tip.style.left = (px + 14 + tw > window.innerWidth - 8 ? px - tw - 14 : px + 14) + "px";
    tip.style.top = Math.max(8, py - tip.offsetHeight / 2) + "px";
  }

  /* ---------- comparison view ---------- */
  function renderCompare() {
    const live = app.strategies.filter((s) => s.ok);
    const asOf = live.map((s) => s.p.as_of).sort().pop();
    $("#asof").textContent = asOf ? `latest values ${fmtDate(asOf)}` : "no strategy has published data yet";
    const facts = live.flatMap(strategyFacts);
    setPill(factStatus(facts), facts.length, "published data");
    renderLeaderboard();
    renderChips();
    renderCompareChart();
    renderCompareTable();
  }

  function leaderRow(s) {
    const p = s.p, first = s.snaps[0];
    const bret = first ? benchReturn(app.bench.closes, first.date, p.as_of) : null;
    const ret = p.return_pct ?? 0;
    const fs = factStatus(strategyFacts(s));
    return { s, ret, bret, dd: maxDrawdown(s.snaps), fs };
  }

  function renderLeaderboard() {
    const rows = app.strategies.filter((s) => s.ok).map(leaderRow).sort((a, b) => b.ret - a.ret);
    const planned = app.strategies.filter((s) => !s.ok);
    const bn = esc(app.bench.name);
    const name = (s, sub) => `<a href="#${esc(s.id)}"><span class="swatch" style="background:${color(s.index)}"></span>${esc(s.name)}</a><span class="cost">${esc(sub)}</span>`;
    const body = rows.map((r, i) => {
      const { s } = r, p = s.p;
      const check = r.fs.sample ? '<span class="badge sample">Sample</span>' : r.fs.flagged ? `<span class="badge fail">✕ ${r.fs.flagged} flagged</span>` : r.fs.pending ? `<span class="badge pend">● ${r.fs.pending} pending</span>` : '<span class="badge ok">✓ Cleared</span>';
      return `<tr><td class="n muted">${i + 1}</td><td class="name">${name(s, feeSummary(s.cfg))}</td>
        <td class="n">${usd(p.total_value)}</td><td class="n ${cls(r.ret)}">${pct(r.ret)}</td>
        <td class="n ${r.bret == null ? "muted" : cls(r.ret - r.bret)}" ${r.bret == null ? "" : `title="${bn} ${pct(r.bret)} over the same dates"`}>${r.bret == null ? "n/a" : pts(r.ret - r.bret)}</td>
        <td class="n down">${r.dd.toFixed(1)}%</td><td class="n">${p.trade_count ?? s.txs.length}</td><td class="n">${usd(p.fees_paid || 0)}</td>
        <td>${check}</td><td class="mono muted">${esc(shortDate(p.as_of))}</td></tr>`;
    }).concat(planned.map((s) =>
      `<tr class="planned"><td class="n">–</td><td class="name">${name(s, "")}</td><td colspan="8">${s.state === "error" ? '<span class="badge fail">Data held back</span>' : '<span class="badge muted">Not launched</span>'}</td></tr>`)).join("");
    $("#leaderboard").innerHTML = `<thead><tr><th class="n">#</th><th>Strategy</th><th class="n">Value</th><th class="n">Return</th>
      <th class="n" title="Return minus the ${bn} return from the strategy's first day">vs ${bn}</th><th class="n" title="Largest fall from a previous high">Max drawdown</th>
      <th class="n">Trades</th><th class="n">Fees paid</th><th>Fact check</th><th>As of</th></tr></thead><tbody>${body}</tbody>`;
  }

  function renderChips() {
    $("#series-chips").innerHTML = app.strategies.filter((s) => s.ok).map((s) =>
      `<button class="chip" data-id="${esc(s.id)}" aria-pressed="${!app.hidden.has(s.id)}"><span class="swatch" style="background:${color(s.index)}"></span>${esc(s.short)}</button>`).join("");
    $$("#series-chips .chip").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.id;
      app.hidden.has(id) ? app.hidden.delete(id) : app.hidden.add(id);
      b.setAttribute("aria-pressed", String(!app.hidden.has(id)));
      renderCompareChart();
    }));
  }

  /* Each strategy's value scaled to a $10,000 start, so different starting cash still compares. */
  function compareSeries() {
    const series = app.strategies.filter((s) => s.ok && !app.hidden.has(s.id) && s.snaps.length).map((s) => ({
      s, pts: s.snaps.map((x) => ({ date: x.date, v: (x.total_value / s.start) * 10000 })),
    }));
    const all = series.flatMap((x) => x.pts);
    const first = all.length ? all.reduce((m, p) => (p.date < m ? p.date : m), all[0].date) : null;
    const last = all.length ? all.reduce((m, p) => (p.date > m ? p.date : m), all[0].date) : null;
    let bench = [];
    const base = first && closeOn(app.bench.closes, first);
    if (base) bench = app.bench.closes.filter((c) => c.date >= base.date && c.date <= last).map((c) => ({ date: c.date, v: (c.close / base.close) * 10000 }));
    return { series, bench, first, last };
  }

  function renderCompareChart() {
    const el = $("#cmp-chart");
    const full = compareSeries();
    const series = full.series.map((x) => ({ ...x, pts: x.pts }));
    const lastAll = full.last;
    if (app.cRange !== "all" && lastAll) {
      const cut = new Date(Date.parse(lastAll) - Number(app.cRange) * 864e5).toISOString().slice(0, 10);
      series.forEach((x) => (x.pts = x.pts.filter((p) => p.date >= cut)));
    }
    const shown = series.filter((x) => x.pts.length);
    const dates = Array.from(new Set(shown.flatMap((x) => x.pts.map((p) => p.date)))).sort();
    let bench = full.bench.filter((p) => dates.length && p.date >= dates[0] && p.date <= dates[dates.length - 1]);
    $("#cmp-bench-note").textContent = `${app.bench.name}, scaled to $10,000 on the earliest start`;
    if (dates.length < 2) {
      el.innerHTML = `<div class="empty"><div>${full.series.length ? "Not enough days in this range yet." : "Lines appear once a strategy has published two days of values."}</div></div>`;
      return;
    }
    const W = el.clientWidth, H = el.clientHeight;
    const narrow = W < 560;
    const m = { t: 12, r: narrow ? 60 : 150, b: 26, l: narrow ? 48 : 64 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const t0 = Date.parse(dates[0]), t1 = Date.parse(dates[dates.length - 1]);
    const vals = shown.flatMap((x) => x.pts.map((p) => p.v)).concat(bench.map((p) => p.v), [10000]);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = (hi - lo) * 0.1 || hi * 0.02;
    lo -= pad; hi += pad;
    const ticks = niceTicks(lo, hi, 5);
    lo = Math.min(lo, ticks[0]); hi = Math.max(hi, ticks[ticks.length - 1]);
    const x = (d) => m.l + ((Date.parse(d) - t0) / (t1 - t0 || 1)) * iw;
    const y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * ih;
    const path = (ps) => ps.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
    const grid = ticks.map((t) => `<line class="gridline" x1="${m.l}" x2="${m.l + iw}" y1="${y(t)}" y2="${y(t)}"/>
      <text class="axis-label" x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end">${compact(t)}</text>`).join("");
    const xl = dateTicks(dates, Math.max(2, Math.floor(iw / 110))).map((d) => `<text class="axis-label" x="${x(d)}" y="${H - 6}" text-anchor="middle">${shortDate(d)}</text>`).join("");

    // Direct labels at each line's end (name + value), spread so they never overlap.
    const ends = shown.map((x2) => ({ name: x2.s.short, p: x2.pts[x2.pts.length - 1], c: color(x2.s.index) }));
    if (bench.length > 1) ends.push({ name: narrow ? "S&P" : app.bench.name, p: bench[bench.length - 1], c: "var(--base)", bench: true });
    const ly = spread(ends.map((e) => y(e.p.v) + 4), 15, m.t + 4, m.t + ih + 4);
    const labels = ends.map((e, i) => `<text class="series-label" x="${x(e.p.date) + 10}" y="${ly[i]}">${narrow ? "" : esc(e.name) + " "}<tspan class="v">${compact(e.p.v)}</tspan></text>`).join("");
    const lines = shown.map((x2) => `<path class="sline" style="stroke:${color(x2.s.index)}" d="${path(x2.pts)}"/>`).join("");
    const dots = shown.map((x2) => { const p = x2.pts[x2.pts.length - 1]; return `<circle cx="${x(p.date)}" cy="${y(p.v)}" r="4" style="fill:${color(x2.s.index)};stroke:var(--surface);stroke-width:2"/>`; }).join("");

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      ${grid}${xl}
      <line class="base" x1="${m.l}" x2="${m.l + iw}" y1="${y(10000)}" y2="${y(10000)}"/>
      ${bench.length > 1 ? `<path class="bench-dash" d="${path(bench)}"/>` : ""}
      ${lines}${dots}${labels}
      <line class="cross" id="cmp-cross" x1="0" x2="0" y1="${m.t}" y2="${m.t + ih}" visibility="hidden"/>
      <rect id="cmp-hit" x="${m.l}" y="0" width="${iw}" height="${H}" fill="transparent"/>
    </svg>`;

    const tip = $("#tip"), cross = $("#cmp-cross"), svg = el.querySelector("svg");
    const at = (ps, d) => { let b = null; for (const p of ps) { if (p.date <= d) b = p; else break; } return b; };
    $("#cmp-hit").addEventListener("mousemove", (ev) => {
      const r = svg.getBoundingClientRect();
      const mx = ((ev.clientX - r.left) / r.width) * W;
      let best = dates[0];
      for (const d of dates) if (Math.abs(x(d) - mx) < Math.abs(x(best) - mx)) best = d;
      const bx = x(best);
      cross.setAttribute("x1", bx); cross.setAttribute("x2", bx); cross.setAttribute("visibility", "visible");
      const rows = shown.map((x2) => ({ x2, p: at(x2.pts, best) })).filter((o) => o.p).sort((a, b) => b.p.v - a.p.v)
        .map((o) => `<div class="t-line"><span class="swatch" style="background:${color(o.x2.s.index)}"></span>${esc(o.x2.s.short)}<b class="num">${usd(o.p.v, 0)}</b></div>`).join("");
      const bp = at(bench, best);
      const brow = bp ? `<div class="t-line"><span class="key key-bench-dash"></span>${esc(app.bench.name)}<b class="num">${usd(bp.v, 0)}</b></div>` : "";
      tip.innerHTML = `<div class="t-date">${fmtDate(best)}</div>${rows}${brow}`;
      placeTip(tip, r, W, H, bx, m.t + ih / 3);
    });
    $("#cmp-hit").addEventListener("mouseleave", () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); });
  }

  function renderCompareTable() {
    const { series, bench } = compareSeries();
    const dates = Array.from(new Set(series.flatMap((x) => x.pts.map((p) => p.date)))).sort().reverse();
    const maps = series.map((x) => Object.fromEntries(x.pts.map((p) => [p.date, p.v])));
    const bmap = Object.fromEntries(bench.map((p) => [p.date, p.v]));
    const head = `<tr><th>Date</th>${series.map((x) => `<th class="n">${esc(x.s.short)}</th>`).join("")}<th class="n">${esc(app.bench.name)}</th></tr>`;
    const body = dates.map((d) => `<tr><td>${fmtDate(d)}</td>${maps.map((mp) => `<td class="n">${mp[d] != null ? usd(mp[d]) : '<span class="muted">–</span>'}</td>`).join("")}<td class="n">${bmap[d] != null ? usd(bmap[d]) : '<span class="muted">–</span>'}</td></tr>`).join("");
    $("#cmp-table").innerHTML = `<thead>${head}</thead><tbody>${body}</tbody>`;
  }

  /* ---------- single-strategy view ---------- */
  function renderStrategy(s) {
    app.cur = s;
    $("#s-name").innerHTML = `<span class="swatch" style="background:${color(s.index)};margin-right:8px"></span>${esc(s.name)}`;
    $("#s-pitch").textContent = s.pitch || "";
    $("#s-status").innerHTML = s.sample ? '<span class="badge sample">Sample data</span>' : s.ok ? '<span class="badge ok">Live</span>' : s.state === "error" ? '<span class="badge fail">Data held back</span>' : '<span class="badge muted">Not launched</span>';
    $("#s-planned").hidden = s.ok || s.state === "error";
    $("#s-demo-link").href = `?demo=1#${s.id}`;
    $("#s-error").hidden = s.state !== "error";
    $("#s-problems").innerHTML = s.problems.map((p) => `<li>${esc(p)}</li>`).join("");
    $("#s-body").hidden = !s.ok;
    if (!s.ok) {
      $("#asof").textContent = "not launched";
      $("#audit-pill").hidden = true;
      return;
    }
    s.bench = benchSeries(s);
    s.vsBench = realizedVsBench(s);
    $("#asof").textContent = s.p.as_of ? `${s.short} values as of ${fmtDate(s.p.as_of)}` : "no data yet";
    const facts = strategyFacts(s);
    setPill(factStatus(facts), facts.length, s.txs.length ? `${s.txs.length} trades` : "values");
    renderKpis(s);
    renderChart(s);
    renderHistoryTable(s);
    renderHoldings(s);
    renderTxLog(s);
    $("#strategy").innerHTML = s.guidance ? markdown(s.guidance) : '<p class="muted">No guidance yet. The analyst writes here after the first review.</p>';
    const repo = (s.cfg && s.cfg.repo_url) || (s.repo ? `https://github.com/${s.repo}` : null);
    $("#repo-link").parentElement.hidden = !repo;
    if (repo) $("#repo-link").href = repo;
    $("#fee-note").textContent = `Trading costs: ${feeSummary(s.cfg) || "not stated"} Starting cash ${usd(s.start, 0)}.`;
  }

  /* Benchmark rebased to the strategy's starting cash on its first day. Uses the strategy's own
     benchmark if it publishes one, otherwise the shared comparison benchmark. */
  function benchSeries(s) {
    const own = s.benchmark && s.benchmark.closes && s.benchmark.closes.length;
    const closes = own ? s.benchmark.closes : app.bench.closes;
    s.benchName = own ? s.benchmark.index || "Benchmark" : app.bench.name;
    s.benchCloses = closes;
    const first = s.snaps.length && closeOn(closes, s.snaps[0].date);
    if (!first) return {};
    const out = {};
    for (const x of s.snaps) {
      const c = closeOn(closes, x.date);
      if (c) out[x.date] = { close: c.close, v: s.start * (c.close / first.close), ret: (c.close / first.close - 1) * 100, fc: c.fact_check, since: s.snaps[0].date };
    }
    return out;
  }

  /* Realized P/L over the benchmark: each sale's realized P/L minus what the same cost basis would
     have made in the index over the same holding period (average-cost lots, as in the ledger). */
  function realizedVsBench(s) {
    const pos = {}, perTx = {};
    let excess = 0, benchPl = 0, missing = 0;
    for (const t of s.txs) {
      const a = assetOf(t), q = qtyOf(t);
      const p = pos[a] || (pos[a] = { q: 0, cost: 0, units: 0, ok: true });
      const c = closeOn(s.benchCloses, t.date);
      if (t.action === "BUY") {
        const paid = -t.cash_delta;
        p.q += q; p.cost += paid;
        if (c) p.units += paid / c.close; else p.ok = false;
      } else {
        const f = p.q ? q / p.q : 0;
        const basis = p.cost * f, units = p.units * f;
        if (p.ok && c) {
          const bpl = units * c.close - basis;
          const ex = (t.realized_pl ?? 0) - bpl;
          perTx[t.id] = { benchPl: bpl, excess: ex };
          excess += ex; benchPl += bpl;
        } else missing += 1;
        p.q -= q; p.cost -= basis; p.units -= units;
        if (p.q <= 1e-9) delete pos[a];
      }
    }
    return { excess, benchPl, perTx, missing };
  }

  function renderKpis(s) {
    const p = s.p, start = s.start;
    const total = p.total_value ?? start;
    const ret = p.return_pct ?? 0;
    const unreal = (p.positions || []).reduce((a, x) => a + (x.unrealized_pl || 0), 0);
    const b = s.bench[p.as_of] || Object.values(s.bench).pop();
    const bn = esc(s.benchName);
    const tiles = [
      { label: "Total value", value: usd(total), delta: `<span class="${cls(total - start)}">${usd(total - start)} vs ${usd(start, 0)} start</span>`, hero: true },
      b
        ? { label: `Return over ${bn}`, value: `<span class="${cls(ret - b.ret)}">${pts(ret - b.ret)}</span>`,
            delta: `ROI <span class="${cls(ret)}">${pct(ret)}</span> after fees · ${bn} <span class="${cls(b.ret)}">${pct(b.ret)}</span>`,
            title: `Portfolio return minus the ${s.benchName} return since ${fmtDate(b.since)}` }
        : { label: "Return (ROI)", value: `<span class="${cls(ret)}">${pct(ret)}</span>`, delta: "after all fees" },
      { label: "Cash", value: usd(p.cash ?? start), delta: `${(((p.cash ?? start) / total) * 100).toFixed(0)}% of portfolio` },
      s.vsBench && s.txs.some((t) => t.action === "SELL") && !s.vsBench.missing
        ? { label: `Realized P/L over ${bn}`, value: `<span class="${cls(s.vsBench.excess)}">${usd(s.vsBench.excess)}</span>`,
            delta: `realized <span class="${cls(p.realized_pl || 0)}">${usd(p.realized_pl || 0)}</span> · ${bn} would have made <span class="${cls(s.vsBench.benchPl)}">${usd(s.vsBench.benchPl)}</span>`,
            title: `Realized P/L on every sale minus what the same money would have made in the ${s.benchName} over the same holding periods` }
        : { label: "Realized P/L", value: `<span class="${cls(p.realized_pl || 0)}">${usd(p.realized_pl || 0)}</span>`, delta: `unrealized <span class="${cls(unreal)}">${usd(unreal)}</span>` },
      { label: "Fees paid", value: usd(p.fees_paid || 0), delta: `${p.trade_count ?? s.txs.length} trades` },
    ];
    $("#kpis").innerHTML = tiles.map((t) =>
      `<div class="kpi"${t.title ? ` title="${esc(t.title)}"` : ""}><div class="label">${t.label}</div><div class="value num${t.hero ? " hero" : ""}">${t.value}</div><div class="delta muted">${t.delta}</div></div>`
    ).join("");
    $("#bench-key-text").textContent = `${s.benchName}, scaled to the same ${usd(start, 0)} start`;
    $("#bench-key").hidden = !b;
  }

  function renderChart(s) {
    const el = $("#chart");
    const start = s.start;
    const ptsAll = clip(s.snaps.map((x) => ({ date: x.date, v: x.total_value, s: x })), app.sRange);
    if (ptsAll.length < 2) {
      el.innerHTML = `<div class="empty"><div><div class="num" style="font-size:22px;color:var(--text)">${usd(ptsAll.length ? ptsAll[0].v : start)}</div>
        The line starts once the agents have recorded two daily values.</div></div>`;
      return;
    }
    const pts_ = ptsAll;
    const W = el.clientWidth, H = el.clientHeight;
    const m = { t: 12, r: W < 500 ? 56 : 72, b: 26, l: W < 500 ? 48 : 64 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const t0 = Date.parse(pts_[0].date), t1 = Date.parse(pts_[pts_.length - 1].date);
    const bpts = pts_.filter((p) => s.bench[p.date]).map((p) => ({ date: p.date, v: s.bench[p.date].v }));
    const vals = pts_.map((p) => p.v).concat([start], bpts.map((p) => p.v));
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = (hi - lo) * 0.12 || hi * 0.02;
    lo -= pad; hi += pad;
    const ticks = niceTicks(lo, hi, 5);
    lo = Math.min(lo, ticks[0]); hi = Math.max(hi, ticks[ticks.length - 1]);
    const x = (d) => m.l + ((Date.parse(d) - t0) / (t1 - t0 || 1)) * iw;
    const y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * ih;
    const path = (ps) => ps.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
    const line = path(pts_);
    const bline = bpts.length > 1 ? `<path class="bench" d="${path(bpts)}"/>` : "";
    const area = `${line}L${x(pts_[pts_.length - 1].date).toFixed(1)},${(m.t + ih).toFixed(1)}L${m.l},${(m.t + ih).toFixed(1)}Z`;
    const grid = ticks.map((t) => `<line class="gridline" x1="${m.l}" x2="${m.l + iw}" y1="${y(t)}" y2="${y(t)}"/>
      <text class="axis-label" x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end">${compact(t)}</text>`).join("");
    const xl = dateTicks(pts_.map((p) => p.date), Math.max(2, Math.floor(iw / 110))).map((d) => `<text class="axis-label" x="${x(d)}" y="${H - 6}" text-anchor="middle">${shortDate(d)}</text>`).join("");

    const byDate = {};
    s.txs.forEach((t) => (byDate[t.date] = (byDate[t.date] || []).concat(t)));
    const marks = pts_.flatMap((p) => (byDate[p.date] || []).map((t, k) => {
      const cx = x(p.date), cy = y(p.v) + (t.action === "BUY" ? 14 : -14) + (k > 1 ? 10 : 0);
      return t.action === "BUY"
        ? `<path class="mk-buy" d="M${cx},${cy - 5}L${cx + 5},${cy + 4}L${cx - 5},${cy + 4}Z"/>`
        : `<path class="mk-sell" d="M${cx},${cy + 5}L${cx + 5},${cy - 4}L${cx - 5},${cy - 4}Z"/>`;
    })).join("");

    const last = pts_[pts_.length - 1];
    const blast = bpts.length > 1 ? bpts[bpts.length - 1] : null;
    let ly = y(last.v) + 4, bly = blast ? y(blast.v) + 4 : 0;
    if (blast && Math.abs(ly - bly) < 14) { const mid = (ly + bly) / 2, up = ly <= bly ? -7 : 7; ly = mid + up; bly = mid - up; }
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      ${grid}${xl}
      <line class="base" x1="${m.l}" x2="${m.l + iw}" y1="${y(start)}" y2="${y(start)}"/>
      <path class="area" d="${area}"/>${bline}<path class="line" d="${line}"/>
      ${marks}
      ${blast ? `<circle class="bench-dot" cx="${x(blast.date)}" cy="${y(blast.v)}" r="3.5"/>
      <text class="end-label bench-label" x="${x(blast.date) + 10}" y="${bly}">${compact(blast.v)}</text>` : ""}
      <circle class="dot" cx="${x(last.date)}" cy="${y(last.v)}" r="4.5"/>
      <text class="end-label" x="${x(last.date) + 10}" y="${ly}">${compact(last.v)}</text>
      <line class="cross" id="cross" x1="0" x2="0" y1="${m.t}" y2="${m.t + ih}" visibility="hidden"/>
      <circle class="dot" id="hover-dot" r="5" visibility="hidden"/>
      <rect id="hit" x="${m.l}" y="0" width="${iw}" height="${H}" fill="transparent"/>
    </svg>`;

    const tip = $("#tip"), cross = $("#cross"), hd = $("#hover-dot"), svg = el.querySelector("svg");
    const hide = () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); hd.setAttribute("visibility", "hidden"); };
    $("#hit").addEventListener("mousemove", (ev) => {
      const r = svg.getBoundingClientRect();
      const mx = ((ev.clientX - r.left) / r.width) * W;
      let best = pts_[0];
      for (const p of pts_) if (Math.abs(x(p.date) - mx) < Math.abs(x(best.date) - mx)) best = p;
      const bx = x(best.date), by = y(best.v);
      cross.setAttribute("x1", bx); cross.setAttribute("x2", bx); cross.setAttribute("visibility", "visible");
      hd.setAttribute("cx", bx); hd.setAttribute("cy", by); hd.setAttribute("visibility", "visible");
      const trades = (byDate[best.date] || []).map((t) => `<div class="t-row">${t.action === "BUY" ? "▲ Bought" : "▼ Sold"} ${esc(assetOf(t))}</div>`).join("");
      const bb = s.bench[best.date];
      const brow = bb ? `<div class="t-row"><span class="key key-bench"></span> ${esc(s.benchName)} ${usd(bb.v, 0)} · <span class="${cls(bb.ret)}">${pct(bb.ret)}</span></div>` : "";
      tip.innerHTML = `<div class="t-date">${fmtDate(best.date)}</div><div class="t-val num">${usd(best.v)}</div>
        <div class="t-row"><span class="${cls(best.s.return_pct)}">${pct(best.s.return_pct)}</span> · cash ${usd(best.s.cash, 0)}</div>${brow}${trades}`;
      placeTip(tip, r, W, H, bx, by);
    });
    $("#hit").addEventListener("mouseleave", hide);
  }

  function renderHistoryTable(s) {
    const bn = esc(s.benchName);
    const rows = s.snaps.slice().reverse().map((x) => {
      const b = s.bench[x.date];
      const bcell = b ? `<td class="n">${b.close.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td><td class="n ${cls(b.ret)}">${pct(b.ret)}</td>` : '<td class="n muted">n/a</td><td class="n muted">n/a</td>';
      return `<tr><td>${fmtDate(x.date)}</td><td class="n">${usd(x.total_value)}</td><td class="n ${cls(x.return_pct)}">${pct(x.return_pct)}</td>
       <td class="n">${usd(x.cash)}</td><td class="n">${usd(x.holdings_value)}</td>${bcell}<td>${badge(x.fact_check)}</td></tr>`;
    }).join("");
    $("#history-table").innerHTML = `<thead><tr><th>Date</th><th class="n">Total</th><th class="n">Return</th><th class="n">Cash</th><th class="n">Holdings</th><th class="n">${bn}</th><th class="n">${bn} return</th><th>Valuation check</th></tr></thead><tbody>${rows}</tbody>`;
  }

  function renderHoldings(s) {
    const el = $("#holdings");
    const pos = s.p.positions || [];
    const total = s.p.total_value || 1;
    if (!pos.length) { el.innerHTML = '<tbody><tr><td class="muted">All cash. No open positions.</td></tr></tbody>'; return; }
    const rows = pos.map((h) =>
      `<tr><td><b>${esc(assetOf(h))}</b></td><td class="n">${fmtQty(qtyOf(h))}</td><td class="n">${usd(h.avg_cost)}</td>
       <td class="n">${h.last_price != null ? usd(h.last_price) : "n/a"}</td><td class="n">${usd(h.market_value)}</td>
       <td class="n ${cls(h.unrealized_pl)}">${pct(h.unrealized_pl_pct)}</td><td class="n">${((h.market_value / total) * 100).toFixed(1)}%</td></tr>`).join("");
    el.innerHTML = `<thead><tr><th>${esc(s.asset_label || "Asset")}</th><th class="n">${s.unit === "sh" ? "Shares" : "Qty"}</th><th class="n">Avg cost</th><th class="n">Last</th><th class="n">Value</th><th class="n">P/L</th><th class="n">Weight</th></tr></thead><tbody>${rows}</tbody>`;
  }

  function feeCells(t) {
    if (t.fees && typeof t.fees === "object") {
      const parts = Object.entries(t.fees).filter(([k]) => k !== "total");
      const total = t.fees.total ?? parts.reduce((a, [, v]) => a + v, 0);
      return `<div><span>Fees</span>${usd(total)}${parts.length ? ` (${parts.map(([k, v]) => `${esc(k)} ${usd(v)}`).join(", ")})` : ""}</div>`;
    }
    return t.slippage_cost
      ? `<div><span>Fill after slippage</span>${usd(t.exec_price, 4)}</div><div><span>Commission + slippage</span>${usd(t.commission)} + ${usd(t.slippage_cost)}</div>`
      : `<div><span>Commission</span>${usd(t.commission || 0)}</div>`;
  }

  function renderTxLog(s) {
    const el = $("#txlog");
    if (!s.txs.length) { el.innerHTML = '<p class="muted">No trades yet.</p>'; return; }
    const repo = s.cfg && s.cfg.repo_url;
    const unit = s.unit === "sh" ? " sh" : "";
    el.innerHTML = s.txs.slice().reverse().map((t) => {
      const fc = t.fact_check || {};
      const buy = t.action === "BUY";
      const fcBody = fc.status === "cleared"
        ? `Cleared ${esc((fc.checked_at || "").slice(0, 10))}. Independent price ${usd(fc.verified_price, 2)} from ${link(fc.verified_source)} (${fc.price_diff_pct}% from the quote). Checks: ${esc((fc.checks || []).join(", "))}.${fc.notes ? " " + esc(fc.notes) : ""}`
        : fc.status === "flagged" ? `Flagged: ${esc(fc.reason)}` : fc.status === "sample" ? "Sample trade; never fact checked." : "Not yet reviewed by the fact-check agent.";
      const journal = repo ? ` · <a href="${esc(repo)}/blob/main/data/journal/${esc(t.date)}.md" target="_blank" rel="noopener">day's journal</a>` : "";
      return `<details class="tx">
        <summary>
          <span class="mono muted">${esc(t.date)}</span>
          <span class="act ${buy ? "buy" : "sell"}">${buy ? "BUY" : "SELL"}</span>
          <span class="tkr">${esc(assetOf(t))}</span>
          <span class="amt num">${fmtQty(qtyOf(t))}${unit} @ ${usd(t.exec_price)} = ${usd(Math.abs(t.cash_delta))}${!buy && t.realized_pl != null ? ` · <span class="${cls(t.realized_pl)}">${usd(t.realized_pl)}</span>` : ""}</span>
          ${badge(fc)}
        </summary>
        <div class="tx-body">
          <div><h3>Why</h3><p>${esc(t.rationale)}</p></div>
          <div class="facts num">
            <div><span>Quoted price</span>${usd(t.quote_price)}</div>
            ${feeCells(t)}
            <div><span>Cash ${buy ? "spent" : "received"}</span>${usd(Math.abs(t.cash_delta))}</div>
            <div><span>Cash after</span>${usd(t.cash_after)}</div>
            ${!buy ? `<div><span>Realized P/L</span><b class="${cls(t.realized_pl)}">${usd(t.realized_pl ?? 0)}</b></div>` : ""}
            ${!buy && s.vsBench.perTx[t.id] ? `<div><span>Over ${esc(s.benchName)}</span><b class="${cls(s.vsBench.perTx[t.id].excess)}">${usd(s.vsBench.perTx[t.id].excess)}</b></div>` : ""}
          </div>
          <div><h3>Price source</h3><p>${link(t.price_source)} at ${esc(t.price_timestamp)}${journal}</p></div>
          <div><h3>Fact check</h3><p>${fcBody}</p></div>
          <div class="muted mono" style="font-size:11.5px">${esc(t.id)} · hash ${esc((t.hash || "").slice(0, 16))}…</div>
        </div>
      </details>`;
    }).join("");
  }

  /* Tiny markdown subset for the analyst's guidance: headings, bullets, bold, links, paragraphs. */
  function markdown(md) {
    const inline = (s) => esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    const out = [];
    let list = false;
    for (const raw of md.replace(/^#\s+.*\n/, "").split("\n")) {
      const line = raw.trimEnd();
      const h = line.match(/^(#{1,3})\s+(.*)/);
      const li = line.match(/^\s*[-*]\s+(.*)/);
      if (!li && list) { out.push("</ul>"); list = false; }
      if (h) out.push(`<h3>${inline(h[2])}</h3>`);
      else if (li) { if (!list) { out.push("<ul>"); list = true; } out.push(`<li>${inline(li[1])}</li>`); }
      else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
    }
    if (list) out.push("</ul>");
    return out.join("");
  }

  init();
})();
