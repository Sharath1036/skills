// Regenerates dashboard.html from history.jsonl (one JSON object per seo-audit run).
//
// Usage (run from the project root):
//   node <skill-folder>/generate-dashboard.mjs [dataDir]
// Data folder, in order of precedence:
//   1. the first command-line argument
//   2. the SEO_AUDIT_DIR environment variable
//   3. ./.seo-audit in the current working directory (the default)
// Reads <dataDir>/history.jsonl and writes <dataDir>/dashboard.html.
//
// History entry fields (all optional except date + total + scores):
//   date            "YYYY-MM-DD"
//   site            "https://example.com" (shown in the header)
//   total           number 0–20
//   scores          { mobile, speed, sitemaps, readability, imageNames, altTags,
//                     navigation, urlStructure, metadata, indexable }  each 0|1|2
//   speed           { source: "pagespeed.web.dev"|"lighthouse-local",
//                     mobile:  { score, lcp, cls, inp_or_tbt, cwv },
//                     desktop: { score, lcp, cls, inp_or_tbt, cwv } }
//                   score 0–100, lcp seconds, cls unitless, inp_or_tbt ms,
//                   cwv "passed"|"failed"|"no-data"
//   findings        [{ title, impact: "High"|"Med"|"Low", status: "open"|"fixed"|"pending-deploy" }]
//   nextSteps       [string]
//   geo             [{ query, visible: bool, competitors: string }]
//   geoChecked, geoHits   numbers (GEO / AI-search spot-check)
//   notes           string
import fs from 'fs'
import path from 'path'

const dir = path.resolve(process.argv[2] || process.env.SEO_AUDIT_DIR || path.join(process.cwd(), '.seo-audit'))
const historyPath = path.join(dir, 'history.jsonl')
const outPath = path.join(dir, 'dashboard.html')

const runs = fs.existsSync(historyPath)
  ? fs.readFileSync(historyPath, 'utf8').split(/\r?\n/).filter((l) => l.trim()).map((l, i) => {
      try { return JSON.parse(l) } catch (e) { throw new Error(`history.jsonl line ${i + 1} is not valid JSON: ${e.message}`) }
    })
  : []
if (!fs.existsSync(historyPath)) console.warn(`No history found at ${historyPath}; writing an empty dashboard.`)
fs.mkdirSync(dir, { recursive: true })

const latestSite = [...runs].reverse().find((r) => r.site)?.site ?? ''
// Escape for safe embedding inside a <script> block and HTML text.
const jsonForScript = (v) => JSON.stringify(v).replace(/</g, '\\u003c')
const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const title = latestSite ? `SEO dashboard — ${latestSite.replace(/^https?:\/\//, '').replace(/\/$/, '')}` : 'SEO dashboard'

const CATS = [
  ['mobile', 'Mobile-friendliness'], ['speed', 'Website speed'], ['sitemaps', 'Sitemaps'],
  ['readability', 'Readability'], ['imageNames', 'Image file names'], ['altTags', 'Alt text'],
  ['navigation', 'Navigation'], ['urlStructure', 'URL structure'], ['metadata', 'Metadata'],
  ['indexable', 'Indexable content'],
]

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(title)}</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4"></script>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, system-ui, sans-serif; margin: 0; background: #fafafa; color: #0C0C0D; }
  header { padding: 22px 32px 0; background: linear-gradient(90deg, #1d4ed8, #0f766e); color: #fff; }
  header h1 { margin: 0; font-size: 20px; }
  header p { margin: 4px 0 14px; opacity: .9; font-size: 13px; }
  nav { display: flex; gap: 4px; flex-wrap: wrap; }
  nav button { border: 0; background: rgba(255,255,255,.18); color: #fff; padding: 9px 16px; font-size: 13px;
    font-weight: 600; border-radius: 10px 10px 0 0; cursor: pointer; }
  nav button.active { background: #fafafa; color: #1d4ed8; }
  main { max-width: 1100px; margin: 0 auto; padding: 24px 32px 60px; }
  .tab { display: none; } .tab.active { display: block; }
  .toolbar { font-size: 12px; color: #888; margin-bottom: 16px; }
  .next { background: #eff6ff; border: 1px solid #dbeafe; border-radius: 12px; padding: 13px 16px; font-size: 13px; margin-bottom: 18px; }
  .next b { color: #1d4ed8; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; margin-bottom: 22px; }
  .card { background: #fff; border: 1px solid #eee; border-radius: 12px; padding: 15px 17px; }
  .card .label { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #888; }
  .card .value { font-size: 26px; font-weight: 700; margin-top: 4px; }
  .card .delta { font-size: 12px; margin-top: 2px; }
  .up { color: #0a7d33; } .down { color: #c0392b; } .flat { color: #888; }
  .chart-box, .panel { background: #fff; border: 1px solid #eee; border-radius: 12px; padding: 18px; margin-bottom: 18px; }
  h2 { font-size: 15px; margin: 0 0 12px; }
  .scoregrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }
  .scoreitem { display: flex; align-items: center; justify-content: space-between; gap: 10px; border: 1px solid #f0f0f0;
    border-radius: 10px; padding: 10px 13px; font-size: 13px; }
  .pip { display: inline-flex; align-items: center; justify-content: center; min-width: 30px; height: 24px; border-radius: 999px;
    font-size: 12px; font-weight: 700; color: #fff; }
  .s2 { background: #0a7d33; } .s1 { background: #e67e22; } .s0 { background: #c0392b; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #f0f0f0; vertical-align: top; }
  th { color: #888; font-weight: 600; }
  .badge { display: inline-block; border-radius: 999px; padding: 2px 9px; font-size: 11px; font-weight: 600; white-space: nowrap; }
  .b-high { background: #fdecec; color: #c0392b; } .b-med { background: #fff3e6; color: #b35a00; } .b-low { background: #eef4ff; color: #2456c4; }
  .b-fixed { background: #e9f9ee; color: #0a7d33; } .b-open { background: #f0f0f0; color: #555; } .b-pending { background: #fff7e0; color: #946200; }
  .ok { color: #0a7d33; } .no { color: #c0392b; } .warn { color: #b35a00; }
  ul.steps { margin: 0; padding-left: 20px; font-size: 13px; line-height: 1.9; }
  .empty { text-align: center; padding: 60px 20px; color: #888; }
  .muted { color: #888; font-size: 12px; }
</style>
</head>
<body>
<header>
  <h1>${escHtml(title)}</h1>
  <p>${latestSite ? escHtml(latestSite) + ' · ' : ''}fed by the seo-audit skill · ${runs.length} audit${runs.length === 1 ? '' : 's'} logged</p>
  <nav id="nav"></nav>
</header>
<main id="main"></main>
<script>
const runs = ${jsonForScript(runs)}
const CATS = ${jsonForScript(CATS)}
const hasSpeed = runs.some((r) => r.speed && (r.speed.mobile || r.speed.desktop))
const TABS = ['Scorecard'].concat(hasSpeed ? ['Speed'] : [], ['Findings', 'Action Plan', 'AI-Search', 'Report'])
const nav = document.getElementById('nav')
const main = document.getElementById('main')
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')

if (!runs.length) {
  main.innerHTML = '<div class="empty">No audits logged yet. Run the <b>seo-audit</b> skill to populate this dashboard.</div>'
} else {
  const latest = runs[runs.length - 1]
  const prev = runs.length > 1 ? runs[runs.length - 2] : null
  const geoScore = (r) => r.geoChecked ? Math.round((r.geoHits / r.geoChecked) * 100) : null
  const toolbar = '<div class="toolbar">Data as of <b>' + latest.date + '</b>' + (latest.notes ? ' — ' + esc(latest.notes) : '') + '</div>'
  const nextBox = (t) => '<div class="next"><b>Next step &rarr;</b> ' + esc(t) + '</div>'

  const delta = (k, getter) => {
    const get = getter ?? ((r) => r[k])
    if (!prev || get(prev) == null || get(latest) == null) return ''
    const d = Math.round((get(latest) - get(prev)) * 100) / 100
    if (!d) return '<div class="delta flat">no change</div>'
    const goodWhenUp = k !== 'avgPosition'
    const cls = (d > 0) === goodWhenUp ? 'up' : 'down'
    return '<div class="delta ' + cls + '">' + (d > 0 ? '+' : '') + d + ' vs prior audit</div>'
  }

  // ---------- Tab 1: Scorecard ----------
  const sc = latest.scores || {}
  const scoreItems = CATS.map(([k, label]) => {
    const v = sc[k]
    return '<div class="scoreitem"><span>' + label + '</span><span class="pip s' + (v ?? 0) + '">' + (v ?? '—') + '/2</span></div>'
  }).join('')
  const scorecard = toolbar +
    nextBox((latest.nextSteps ?? [])[0] ?? 'Run the seo-audit skill for fresh recommendations.') + \`
    <div class="cards">
      <div class="card"><div class="label">Total score</div><div class="value">\${latest.total ?? '—'}/20</div>\${delta('total')}</div>
      <div class="card"><div class="label">Passing (2/2)</div><div class="value">\${CATS.filter(([k]) => sc[k] === 2).length}/10</div></div>
      <div class="card"><div class="label">Needs work (1/2)</div><div class="value">\${CATS.filter(([k]) => sc[k] === 1).length}</div></div>
      <div class="card"><div class="label">Failing (0/2)</div><div class="value">\${CATS.filter(([k]) => sc[k] === 0).length}</div></div>
    </div>
    <div class="chart-box"><h2>Total score over time (out of 20)</h2><canvas id="scoreChart" height="90"></canvas></div>
    <div class="panel"><h2>Category breakdown — \${latest.date}</h2><div class="scoregrid">\${scoreItems}</div></div>\`

  // ---------- Tab 2: Findings ----------
  const impactBadge = { High: 'b-high', Med: 'b-med', Low: 'b-low' }
  const statusBadge = { fixed: 'b-fixed', open: 'b-open', 'pending-deploy': 'b-pending' }
  const findings = (latest.findings ?? [])
  const findingsTab = toolbar + \`
    <div class="panel"><h2>Findings — \${latest.date}</h2>
      <table><tr><th>Finding</th><th>Impact</th><th>Status</th></tr>
      \${findings.map((f) => '<tr><td>' + esc(f.title) + '</td><td><span class="badge ' + (impactBadge[f.impact] ?? 'b-low') + '">' + esc(f.impact) + '</span></td><td><span class="badge ' + (statusBadge[f.status] ?? 'b-open') + '">' + esc(f.status) + '</span></td></tr>').join('') || '<tr><td colspan="3">None recorded</td></tr>'}
      </table>
    </div>\`

  // ---------- Tab 3: Action Plan ----------
  const actionPlan = toolbar +
    '<div class="panel"><h2>Action queue from the latest audit</h2>' +
    ((latest.nextSteps ?? []).length ? '<ul class="steps">' + latest.nextSteps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>' : '<span class="muted">No actions recorded.</span>') +
    '</div>'

  // ---------- Tab 4: AI-Search (GEO) ----------
  const aiSearch = toolbar +
    nextBox(geoScore(latest) === 0
      ? 'The site is not showing up in AI / buyer searches. Publish comparison + buyer-intent content targeting the queries below and re-check in ~2 weeks.'
      : 'Hold visibility on winning queries; attack the misses below with dedicated content.') + \`
    <div class="cards">
      <div class="card"><div class="label">GEO score</div><div class="value">\${geoScore(latest) ?? '—'}%</div>\${delta('geoScore', geoScore)}</div>
      <div class="card"><div class="label">Queries visible</div><div class="value">\${latest.geoHits ?? 0}/\${latest.geoChecked ?? 0}</div></div>
    </div>
    <div class="panel"><h2>Buyer-query visibility (latest audit)</h2>
      <table><tr><th>Query</th><th>Site</th><th>Who shows instead</th></tr>
      \${(latest.geo ?? []).map((g) => '<tr><td>' + esc(g.query) + '</td><td class="' + (g.visible ? 'ok' : 'no') + '">' + (g.visible ? 'visible' : 'not found') + '</td><td>' + esc(g.competitors) + '</td></tr>').join('') || '<tr><td colspan="3">No GEO spot-check recorded</td></tr>'}
      </table>
    </div>\`

  // ---------- Tab: Speed (only when any run has a speed object) ----------
  // Thresholds: LCP s, CLS unitless, INP/TBT ms (TBT thresholds used when the value is lab).
  const rate = (metric, v) => {
    if (v == null || v === '') return ''
    const t = { lcp: [2.5, 4], cls: [0.1, 0.25], inp_or_tbt: [200, 500], score: null }[metric]
    if (metric === 'score') return v >= 90 ? 'ok' : v >= 50 ? 'warn' : 'no'
    return v <= t[0] ? 'ok' : v <= t[1] ? 'warn' : 'no'
  }
  const fmt = (metric, v) => v == null || v === '' ? '—' : metric === 'lcp' ? v + ' s' : metric === 'inp_or_tbt' ? v + ' ms' : String(v)
  const lastSpeed = [...runs].reverse().find((r) => r.speed && (r.speed.mobile || r.speed.desktop))
  const speedRow = (label, m) => {
    m = m || {}
    return '<tr><td>' + label + '</td>' + ['score', 'lcp', 'inp_or_tbt', 'cls'].map((k) =>
      '<td class="' + rate(k, m[k]) + '"><b>' + esc(fmt(k, m[k])) + '</b></td>').join('') +
      '<td>' + esc(m.cwv ?? '—') + '</td></tr>'
  }
  const speedTab = !lastSpeed ? '' : toolbar + \`
    <div class="cards">
      <div class="card"><div class="label">Mobile score</div><div class="value \${rate('score', lastSpeed.speed.mobile?.score)}">\${lastSpeed.speed.mobile?.score ?? '—'}</div>\${delta('mobileScore', (r) => r.speed?.mobile?.score)}</div>
      <div class="card"><div class="label">Desktop score</div><div class="value \${rate('score', lastSpeed.speed.desktop?.score)}">\${lastSpeed.speed.desktop?.score ?? '—'}</div>\${delta('desktopScore', (r) => r.speed?.desktop?.score)}</div>
      <div class="card"><div class="label">Mobile LCP</div><div class="value \${rate('lcp', lastSpeed.speed.mobile?.lcp)}">\${fmt('lcp', lastSpeed.speed.mobile?.lcp)}</div></div>
      <div class="card"><div class="label">Mobile CLS</div><div class="value \${rate('cls', lastSpeed.speed.mobile?.cls)}">\${fmt('cls', lastSpeed.speed.mobile?.cls)}</div></div>
    </div>
    <div class="panel"><h2>Speed — \${lastSpeed.date} <span class="muted">(source: \${esc(lastSpeed.speed.source ?? 'unknown')}\${lastSpeed.speed.source === 'lighthouse-local' ? ', lab-only' : ''})</span></h2>
      <table><tr><th></th><th>Score</th><th>LCP</th><th>INP / TBT</th><th>CLS</th><th>CWV assessment</th></tr>
      \${speedRow('Mobile', lastSpeed.speed.mobile)}\${speedRow('Desktop', lastSpeed.speed.desktop)}
      </table>
      <p class="muted">Good: score 90+, LCP ≤ 2.5 s, INP ≤ 200 ms (TBT ≤ 200 ms in lab), CLS ≤ 0.1.</p>
    </div>
    <div class="chart-box"><h2>Performance score over time</h2><canvas id="speedChart" height="90"></canvas></div>\`

  // ---------- Tab: Report ----------
  const trend = (k, getter, unit, goodWhenUp) => {
    const get = getter ?? ((r) => r[k])
    if (!prev || get(prev) == null || get(latest) == null) return '<span class="muted">first audit — trend starts next time</span>'
    const d = Math.round((get(latest) - get(prev)) * 100) / 100
    if (!d) return '<span class="flat">flat</span>'
    const good = (d > 0) === goodWhenUp
    return '<span class="' + (good ? 'up' : 'down') + '">' + (d > 0 ? '+' : '') + d + unit + '</span>'
  }
  const report = toolbar + \`
    <div class="panel"><h2>Where things stand — \${latest.date}</h2>
      <table>
        <tr><td>Total SEO score</td><td><b>\${latest.total ?? '—'}/20</b></td><td>\${trend('total', null, '', true)}</td></tr>
        <tr><td>Categories passing</td><td><b>\${CATS.filter(([k]) => sc[k] === 2).length}/10</b></td><td></td></tr>
        <tr><td>Open findings</td><td><b>\${findings.filter((f) => f.status !== 'fixed').length}</b></td><td></td></tr>
        <tr><td>GEO score (AI/buyer queries)</td><td><b>\${geoScore(latest) ?? '—'}%</b></td><td>\${trend('geoScore', geoScore, 'pt', true)}</td></tr>
        \${latest.speed?.mobile ? '<tr><td>Mobile performance score</td><td><b>' + esc(latest.speed.mobile.score ?? '—') + '</b></td><td>' + trend('mobileScore', (r) => r.speed?.mobile?.score, '', true) + '</td></tr>' : ''}
      </table>
    </div>
    <div class="panel"><h2>Top priorities</h2>
      \${(latest.nextSteps ?? []).slice(0, 3).length ? '<ul class="steps">' + latest.nextSteps.slice(0, 3).map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>' : '<span class="muted">None.</span>'}
    </div>
    <div class="chart-box"><h2>Score trend</h2><canvas id="proofChart" height="90"></canvas></div>\`

  // ---------- render ----------
  const content = { 'Scorecard': scorecard, 'Findings': findingsTab, 'Action Plan': actionPlan, 'AI-Search': aiSearch, 'Report': report, 'Speed': speedTab }
  nav.innerHTML = TABS.map((t, i) => '<button data-tab="' + t + '" class="' + (i === 0 ? 'active' : '') + '">' + t + '</button>').join('')
  main.innerHTML = TABS.map((t, i) => '<div class="tab' + (i === 0 ? ' active' : '') + '" id="tab-' + t + '">' + content[t] + '</div>').join('')
  nav.addEventListener('click', (e) => {
    const t = e.target.dataset.tab
    if (!t) return
    document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('active', b.dataset.tab === t))
    document.querySelectorAll('.tab').forEach((el) => el.classList.toggle('active', el.id === 'tab-' + t))
  })

  // ---------- charts ----------
  const labels = runs.map((r) => r.date)
  if (typeof Chart === 'undefined') {
    document.querySelectorAll('canvas').forEach((c) => { c.outerHTML = '<p class="muted">Charts need internet access to load Chart.js.</p>' })
  } else {
  if (hasSpeed) new Chart(document.getElementById('speedChart'), {
    type: 'line',
    data: { labels, datasets: [
      { label: 'Mobile score', data: runs.map((r) => r.speed?.mobile?.score ?? null), borderColor: '#1d4ed8', tension: .3, spanGaps: true },
      { label: 'Desktop score', data: runs.map((r) => r.speed?.desktop?.score ?? null), borderColor: '#0f766e', tension: .3, spanGaps: true },
    ] },
    options: { scales: { y: { min: 0, max: 100 } } },
  })
  new Chart(document.getElementById('scoreChart'), {
    type: 'line',
    data: { labels, datasets: [{ label: 'Total score /20', data: runs.map((r) => r.total), borderColor: '#1d4ed8', backgroundColor: 'rgba(29,78,216,.12)', fill: true, tension: .3 }] },
    options: { scales: { y: { min: 0, max: 20 } } },
  })
  new Chart(document.getElementById('proofChart'), {
    type: 'line',
    data: { labels, datasets: [
      { label: 'Total score /20', data: runs.map((r) => r.total), borderColor: '#1d4ed8', tension: .3, yAxisID: 'y' },
      { label: 'GEO score %', data: runs.map(geoScore), borderColor: '#0f766e', tension: .3, yAxisID: 'y1' },
    ] },
    options: { scales: { y: { min: 0, max: 20, position: 'left' }, y1: { min: 0, max: 100, position: 'right', grid: { drawOnChartArea: false } } } },
  })
  }
}
</script>
</body>
</html>
`

fs.writeFileSync(outPath, html)
console.log(`Wrote ${outPath} (${runs.length} audits)`)
