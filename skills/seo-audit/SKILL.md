---
name: seo-audit
description: Runs a performance-first SEO web design audit of a website. Scores 10 areas (mobile-friendliness, speed, sitemaps, readability, image file names, alt text, navigation, URL structure, metadata, indexable content) on a 0-20 scorecard, measures Core Web Vitals through the PageSpeed Insights website (or local Lighthouse for non-public sites), spot-checks visibility in AI and buyer searches, and produces prioritised fixes, a performance optimisation plan, and a trend dashboard across runs. Use when the user asks for an SEO audit, SEO review, site speed or Core Web Vitals check, "why isn't my site ranking", or wants to track SEO progress over time.
---

# SEO web design audit (performance-first)

Audit a site across 10 areas, score each 0-2 (total 0-20), measure real speed, then hand back
prioritised fixes. Each run is logged so a dashboard can show progress over time.

## Inputs

Get these from the user or the codebase before starting (ask only for what you cannot find):

- **Target URLs**: the home page plus 3-10 representative templates (e.g. product, category,
  blog post, landing page, search results, pricing).
- **Platform/CMS or framework** (read `package.json` and config files if the code is here).
- **Primary market and language**, and who the buyers are (used for the AI-search check).

If the code is in the current project, inspect both the source (metadata code, sitemap and
robots routes, image usage) and the live pages. Verify with real requests (`curl`, a browser
tool, or `WebFetch`); do not score from assumptions.

## Scoring

- 2 = Pass (meets best practice)
- 1 = Needs work (partly meets it)
- 0 = Fail (missing or harmful)

Total: 0-20.

## The 10 areas

1. Mobile-friendliness
2. Website speed
3. Sitemaps
4. Readability
5. Image file names
6. Alt text
7. Website navigation
8. URL structure
9. Metadata
10. Indexable content

---

# Audit checklist

## 1) Mobile-friendliness
**Check**
- Responsive layout at common widths (about 375px, 768px, 1280px); `<meta name="viewport">` present.
- No horizontal scrolling on mobile.
- Tap targets and spacing are usable.
- Content parity: key content exists on mobile (not hidden or cut so it stops being indexable).

**Evidence**: screenshots or notes per template at mobile width; the PageSpeed Insights mobile run (area 2) also flags tap-target and viewport issues.

**Fix**: prefer responsive CSS (flex/grid) over a separate m-dot site; do not hide primary content behind JS-only interactions on mobile.

## 2) Website speed
Measure every key template on mobile and desktop as described in
[Measuring speed](#measuring-speed) below, then score:

- **2**: field data (CrUX) passes Core Web Vitals on mobile, or, with no field data, lab
  performance score is 90+ on mobile with LCP <= 2.5 s, CLS <= 0.1 and TBT <= 200 ms.
- **1**: Core Web Vitals "needs improvement" or failing on one metric; lab score 50-89.
- **0**: failing on two or more metrics, or lab score below 50.

Also check render-blocking CSS/JS, total JS weight, heavy third-party scripts, and image weight
and formats. Fixes go in the [performance optimisation](#performance-optimisation) section.

## 3) Sitemaps
**Check**
- An XML sitemap exists and loads (`/sitemap.xml`, a sitemap index, or the path given in `robots.txt`).
- Important templates are included (products, categories, posts, as applicable).
- Parameterised, duplicate, redirected, `noindex` and low-value URLs are excluded; only canonical URLs listed.
- `lastmod` is accurate (not every URL set to today on each build).
- Submitted in Google Search Console and Bing Webmaster Tools (ask the user).

**Evidence**: sitemap URL(s), URL count, sample entries, `lastmod` behaviour.

**Fix**: use a sitemap index when URL count is high; list canonical URLs only; reference the sitemap in `robots.txt`.

## 4) Readability
**Check**
- Readable typography (body text about 16px or larger on mobile, comfortable line height, sufficient contrast).
- One `h1` per page and a logical `h2`/`h3` outline.
- Scannable copy: short paragraphs, lists, descriptive headings.

**Evidence**: heading outline per template; contrast checks on main text.

**Fix**: give each page one clear topic with headings that match it; improve clarity before adding keywords.

## 5) Image file names
**Check**
- Image file names are descriptive (not random hashes or `IMG_1234.jpg`) where you control them.
- Names reflect what the image shows.

**Evidence**: sample of image URLs per key page.

**Fix**: a consistent naming convention (e.g. `category-subject-detail.jpg`); descriptive, not keyword-stuffed. Note that CDN or framework image URLs often rewrite names; judge the source file names.

## 6) Alt text
**Check**
- Informative images have accurate `alt` text.
- Decorative images use `alt=""` (or are CSS backgrounds).
- Alt text describes the image plainly, without keyword stuffing.

**Evidence**: sample pages with images and their extracted `alt` attributes (e.g. `curl -s <url> | grep -oiE '<img[^>]*>'`).

**Fix**: write `alt` as a short description of what is visible; this also serves screen-reader users.

## 7) Website navigation
**Check**
- Clear hierarchy (categories and subcategories).
- Important pages are linked internally (navigation and in-content links), and none are orphaned.
- Navigation works on mobile and with a keyboard.
- Users always know where to go next.

**Evidence**: outline of the nav structure; internal-linking examples; pages reachable only via the sitemap.

**Fix**: keep key pages within a few clicks of home; add contextual links from content pages to the pages that convert; add breadcrumbs on deep templates.

## 8) URL structure
**Check**
- Clean, readable slugs; one topic per URL; no unneeded parameters.
- Consistent trailing-slash behaviour and one canonical host (www vs apex, http vs https).
- Duplicates minimised (case, parameters, pagination) and canonical tags on variants.

**Evidence**: sample URLs per template; `curl -sI` on variants to see redirects; canonical tags on parameterised URLs.

**Fix**: use the page topic in the slug; 301-redirect legacy and duplicate URLs; set canonicals.

## 9) Metadata
**Check**
- Unique `<title>` per page (about 50-60 characters, so it is not truncated).
- Unique meta description (about 120-160 characters, written as a snippet worth clicking).
- Title and description match the page's topic and content; canonical, Open Graph and Twitter tags present; structured data (JSON-LD) fits the page type.

**Evidence**: a list of titles and descriptions for the top pages; duplicates and missing tags flagged. Check the **rendered head**, not just the source code: some setups ship the home page's tags on every page.

**Fix**: fix templates first, then top-traffic pages; keep metadata true to on-page content.

## 10) Indexable content
**Check**
- Main content is in the HTML response (server-rendered or pre-rendered), not only built by client JS. Compare `curl -s <url>` with the rendered page.
- Important content is crawlable without clicks, logins or infinite scroll.
- Pages meant to rank are indexable: no stray `noindex` (meta or `X-Robots-Tag` header), not blocked in `robots.txt`, canonical points to itself.
- JS is not so heavy that it hurts rendering or speed.

**Evidence**: view-source vs rendered differences; robots meta, headers and `robots.txt` checks.

**Fix**: server-render or pre-render critical pages; cut JS that blocks rendering.

---

# Measuring speed

Do **not** call the PageSpeed Insights API (`googleapis.com/pagespeedonline`); it needs a key
and the keyless quota runs out. Use the PageSpeed Insights website instead.

## Public sites: pagespeed.web.dev

For each key template, open both:

```
https://pagespeed.web.dev/analysis?url=<URL-encoded page URL>&form_factor=mobile
https://pagespeed.web.dev/analysis?url=<URL-encoded page URL>&form_factor=desktop
```

URL-encode the page URL (e.g. `https%3A%2F%2Fexample.com%2Fpricing`). The analysis takes up to
a minute; wait for the scores to appear.

- **With browser automation** (e.g. a Chrome or Playwright tool): open the URL, wait for the
  report, then read the page text or take a screenshot.
- **Without it**: give the user the links and ask them to paste the numbers or a screenshot of
  each report (mobile first).

Record for each page and form factor:

- **Field data** ("Discover what your real users are experiencing"): the Core Web Vitals
  Assessment (Passed/Failed) and LCP, INP, CLS (plus FCP, TTFB if shown). Many small sites have
  no field data; note "no CrUX data".
- **Lab data** ("Diagnose performance issues"): Performance score, FCP, LCP, TBT, CLS, Speed Index.
- The top **Opportunities / Diagnostics** (e.g. "Reduce unused JavaScript", "Properly size
  images", "Eliminate render-blocking resources", "Largest Contentful Paint element").

Field data reflects real users over 28 days and is what Google uses; lab data is one simulated
load and is for diagnosis. INP is field-only; in lab data use TBT as the stand-in.

## Non-public sites (localhost, previews behind auth, staging): local Lighthouse

If the site is not reachable from the internet, run Lighthouse locally (needs Chrome installed):

```bash
npx lighthouse <url> --form-factor=mobile --output=json --output-path=./.seo-audit/lh-mobile.json --quiet --chrome-flags="--headless"
npx lighthouse <url> --preset=desktop --output=json --output-path=./.seo-audit/lh-desktop.json --quiet --chrome-flags="--headless"
```

Read `categories.performance.score` (x100) and `audits["largest-contentful-paint"]`,
`audits["cumulative-layout-shift"]`, `audits["total-blocking-time"]`,
`audits["first-contentful-paint"]`, `audits["speed-index"]` (`numericValue`, ms) from the JSON.
Say clearly that results are **lab-only**, from this machine, and that a local dev server
(`next dev`, `vite`) is much slower than a production build; test a production build
(`npm run build && npm start` or the framework's preview command) where possible.

Delete the Lighthouse JSON files after reading them unless the user wants to keep them.

## Targets

| Metric | Good | Needs improvement | Poor |
| --- | --- | --- | --- |
| LCP | <= 2.5 s | <= 4 s | > 4 s |
| INP (field) | <= 200 ms | <= 500 ms | > 500 ms |
| CLS | <= 0.1 | <= 0.25 | > 0.25 |
| TBT (lab) | <= 200 ms | <= 600 ms | > 600 ms |
| FCP | <= 1.8 s | <= 3 s | > 3 s |

# Performance optimisation

For every metric that is not "Good", map it to fixes using the report's Opportunities and
Diagnostics, and name the exact element or file (e.g. the LCP element, the script URL).

**LCP (largest contentful paint)**
- Find the LCP element in the report. If it is an image: serve it at the displayed size, in
  WebP/AVIF, compressed; preload it (`<link rel="preload" as="image" fetchpriority="high">` or
  the framework's `priority` prop); never lazy-load it.
- Cut server response time (TTFB): cache HTML at the CDN, static or ISR rendering for public
  pages, fix slow data fetching, host close to users.
- Remove render-blocking resources: inline critical CSS, defer non-critical CSS/JS, avoid
  blocking `@import` of fonts.
- If the LCP element is text, make sure fonts do not block it (`font-display: swap`, preload the
  main font, or use a system font).

**CLS (cumulative layout shift)**
- Set `width`/`height` (or `aspect-ratio`) on images, videos and iframes.
- Reserve space for ads, embeds, banners, cookie bars and content loaded later.
- Use `font-display: optional` or `swap` with a size-matched fallback (`size-adjust`) to stop
  font swaps moving text.
- Do not insert content above existing content after load; animate with `transform`, not layout
  properties.

**INP (field) / TBT (lab)**
- Ship less JS: remove unused libraries, code-split routes and heavy components, load widgets
  on interaction.
- Defer or remove third-party scripts (tag managers, chat, A/B tools, social embeds); load them
  after the page is interactive, or with a facade.
- Break up long tasks (> 50 ms); move heavy work off the main thread; keep event handlers small
  and show feedback immediately.
- Hydrate less: server components or islands for static parts.

**FCP / Speed Index**: same levers as LCP: faster TTFB, fewer render-blocking resources, smaller
critical CSS.

**General**: enable Brotli/Gzip, long-lived cache headers on hashed static assets, HTTP/2 or
HTTP/3 via a CDN.

After fixes are deployed, **re-test the same URLs** the same way and record the new numbers.
Field data takes up to 28 days to reflect changes; lab data changes at once.

---

# AI-search (GEO) spot-check

Pick 3-5 realistic queries a buyer in the site's market would type (mix generic category
queries, problem queries and comparison queries; use the market and language from the inputs;
for a local business include the city). Search each with a web search tool (`WebSearch` or
similar) and, if available, an AI assistant's answer. Record whether the site appears (cited,
linked or named) and who appears instead. This is a rough signal, not a ranking report; say so.

---

# Deliverables

## A) Scorecard (0-20)
- Mobile-friendliness: __/2
- Website speed: __/2
- Sitemaps: __/2
- Readability: __/2
- Image file names: __/2
- Alt text: __/2
- Website navigation: __/2
- URL structure: __/2
- Metadata: __/2
- Indexable content: __/2

## B) Speed results
A table per template: mobile and desktop performance score, LCP, INP or TBT, CLS, field CWV
assessment, and the source (`pagespeed.web.dev` or `lighthouse-local`, lab-only).

## C) Top findings (prioritised, up to 10)
For each: impact (High/Med/Low), affected templates/URLs, what to change (specific), how to
verify (specific).

## D) Performance optimisation plan
Each failing metric mapped to concrete fixes (see above), naming the element or file, plus how to
re-test.

## E) AI-search spot-check
Queries, visible yes/no, who shows instead.

## F) Action plan
1. Do now (1-3 days)
2. Next (1-2 weeks)
3. Later (1-2 months)

---

# History and dashboard (every run)

After the report, log the run and regenerate the trend dashboard.

Data lives in the **project**, not in this skill's folder, so updating or reinstalling the skill
never wipes history. Default location: `.seo-audit/` in the project root (created on first run).
Suggest committing it if the team wants shared history, or adding it to `.gitignore` if not.

1. Append ONE line to `.seo-audit/history.jsonl` (create the folder and file if missing). One
   JSON object per audit:

```json
{"date":"YYYY-MM-DD","site":"https://example.com","total":17,"scores":{"mobile":2,"speed":1,"sitemaps":2,"readability":2,"imageNames":1,"altTags":2,"navigation":2,"urlStructure":2,"metadata":2,"indexable":1},"speed":{"source":"pagespeed.web.dev","mobile":{"score":71,"lcp":3.1,"cls":0.04,"inp_or_tbt":320,"cwv":"failed"},"desktop":{"score":96,"lcp":1.1,"cls":0.01,"inp_or_tbt":40,"cwv":"passed"}},"findings":[{"title":"...","impact":"High|Med|Low","status":"open|fixed|pending-deploy"}],"nextSteps":["ranked action items"],"geoChecked":4,"geoHits":1,"geo":[{"query":"buyer query","visible":false,"competitors":"who shows instead"}],"notes":"one-line context"}
```

- `total` is the 0-20 sum; `scores` holds each of the 10 areas (0|1|2) with exactly these keys.
- `speed` is optional. Use the home page's numbers (or the worst key template, and say which in
  `notes`). `lcp` in seconds, `cls` unitless, `inp_or_tbt` in ms (field INP when available,
  otherwise lab TBT), `cwv` is `"passed"`, `"failed"` or `"no-data"`. `source` is
  `"pagespeed.web.dev"` or `"lighthouse-local"`.
- `findings` carry `impact` and `status` (`fixed` once verified live, `pending-deploy` when
  committed but not deployed).
- `geo`, `geoChecked`, `geoHits` come from the AI-search spot-check.

2. Regenerate the dashboard. `generate-dashboard.mjs` is in this skill's folder (the folder
   containing this SKILL.md). Run it from the project root:

```bash
node <skill-folder>/generate-dashboard.mjs            # uses ./.seo-audit
node <skill-folder>/generate-dashboard.mjs path/to/dir # or a custom data folder
# or set SEO_AUDIT_DIR=path/to/dir
```

It reads `<dir>/history.jsonl` and writes `<dir>/dashboard.html`.

3. Open it:
   - macOS: `open .seo-audit/dashboard.html`
   - Windows: `start .seo-audit/dashboard.html` (cmd) or `Start-Process .seo-audit/dashboard.html` (PowerShell)
   - Linux: `xdg-open .seo-audit/dashboard.html`

The dashboard is one self-contained HTML page with tabs: **Scorecard** (total /20,
per-area grid, score over time), **Speed** (mobile/desktop metrics and trend, when recorded),
**Findings**, **Action Plan**, **AI-Search**, and **Report** (a short summary with trends). It
loads Chart.js from a CDN for the charts. Trends appear from the second run onward.
