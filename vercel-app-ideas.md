# Vercel App Ideas

A running list from brainstorming small, free, serverless Vercel apps —
rated so it's easy to pick the next build. Ratings are 1 (low) – 5 (high).

**Columns:**
- **Effort** — how much code/complexity to build (1 = an evening, 5 = a real project)
- **Usefulness to others** — would a stranger actually use this, unprompted
- **Shareability** — does it spread on its own (screenshot-worthy, sends people to each other)
- **API risk** — dependency on keys/rate limits/paid tiers that could break "stays free"
- **Notes** — anything that affects the call

---

## ✅ Already built

| Idea | Effort | Usefulness | Shareability | API risk | Notes |
|---|---|---|---|---|---|
| **Site Health Report Card** — SSL/headers/speed grade for any URL | 2 | 3 | 2 | None (keyless) | Live in `vercel-apps/site-health-card` |
| **Dependency Vulnerability Check** — npm packages vs OSV.dev | 2 | 3 | 1 | None (keyless) | Live in `vercel-apps/dep-vuln-check` |
| **GitHub Repo Health Snapshot** — maintenance signal check | 2 | 3 | 2 | Low (60 req/hr unauth.) | Live in `vercel-apps/github-repo-health` |

---

## Developer / infra tools

| Idea | Effort | Usefulness | Shareability | API risk | Notes |
|---|---|---|---|---|---|
| **Webhook / Request Bin** — unique URL, logs whatever hits it | 3 | 4 | 2 | None | New concept: catch-all route (`api/[id].js`) + storing arbitrary payloads |
| **Social Share Preview Checker** — OG/Twitter card preview + warnings | 2 | 4 | 2 | None (just fetch + parse) | Big real niche (paid tools exist for exactly this) |
| **Email/Domain Health Checker** — SPF/DKIM/DMARC/MX in plain English | 2 | 4 | 1 | None (DNS-over-HTTPS) | Real recurring pain point for small site owners |
| **URL Shortener w/ click stats** | 3 | 4 | 2 | None | Needs persistent storage (Vercel KV); the "evergreen" pick |
| **Cron-as-a-service pinger** — hosted cron for other people's URLs | 4 | 4 | 1 | None | Heaviest of the batch — real multi-tenant scheduling + storage |
| **Public Status Page (uptime history)** | 3 | 4 | 2 | None | Cron + KV; reusable beyond a toy |
| **Tech Stack Detective** — fingerprint a site's frameworks/CMS/CDN | 3 | 3 | 2 | None | Fun for devs + marketers researching competitors |
| **Pwned Password Checker** — k-anonymity breach check | 2 | 4 | 1 | None (HIBP k-anon API, keyless) | Elegant, well-known security pattern, zero risk to the user's actual password |
| **Phishing / Malicious Link Checker** | 2 | 3 | 1 | Needs a free Safe Browsing key | Most useful for non-technical people in your life |
| **ATS Resume Match Score** | 3 | 4 | 2 | None | Big current audience (job seekers); needs decent text-matching logic |
| **What's My Connection** — ad-free IP/browser/network info page | 1 | 3 | 1 | None | Lowest effort here; "do better than the ad-stuffed sites" pitch |

## Personal monitoring (uses scheduled cron + storage)

| Idea | Effort | Usefulness | Shareability | API risk | Notes |
|---|---|---|---|---|---|
| **CVE Watcher with alerts** | 3 | 3 | 1 | None | Public version of your AWTRIX CVE service |
| **Website Change Watcher** | 3 | 3 | 1 | None | Classic "free Visualping" |
| **GitHub Release Watcher** | 2 | 3 | 1 | Low (rate limit) | Useful for your own dependency list specifically |
| **SSL/Domain Expiry Tracker** | 2 | 3 | 1 | None | Solves "forgot to renew" |
| **Aurora / Space-Weather Alert** | 2 | 2 | 2 | None (NOAA keyless) | More personal/fun than broadly useful |
| **RSS Digest w/ AI Summary** | 3 | 3 | 1 | Needs AI API key (free tier) | Different new skill: calling an LLM from a function |

> Note: all six above were originally framed with email alerts. You said no email — they
> still work fine as **dashboard-style pages you check yourself** instead (skip the
> Brevo/SMTP step, just show latest state on load), at the cost of needing to remember to visit.

## Sports

| Idea | Effort | Usefulness | Shareability | API risk | Notes |
|---|---|---|---|---|---|
| **League Table Tracker w/ movement arrows** | 3 | 3 | 2 | Free tier (football-data.org) | Needs cron snapshot to show movement |
| **Next Match Countdown Widget** | 2 | 3 | 3 | Free tier | Embeddable = shareable infrastructure, not just a page |
| **Rivalry / Head-to-Head Lookup** | 2 | 3 | 2 | Free tier | Fun, settles arguments |
| **Formation Visualizer from live data** | 3 | 3 | 3 | Free tier | Auto-fill version of your existing `formation` app — nice synergy |
| **"What If" League Table** — recompute under custom rules | 2 | 2 | 2 | Free tier | Niche but beloved by stats-minded fans |
| **Transfer Value Tracker** | 3 | 3 | 3 | Needs scraping or paid data | Visually satisfying but data source is the hard part |

## Music

| Idea | Effort | Usefulness | Shareability | API risk | Notes |
|---|---|---|---|---|---|
| **Last.fm Taste Compatibility** | 2 | 3 | 4 | None (Last.fm keyless-ish) | High natural shareability — people send it to friends |
| **Now Trending (global scrobbles)** | 2 | 2 | 1 | None | Low effort, pleasant, low impact |
| **New Release Radar** | 2 | 3 | 1 | None (MusicBrainz) | Originally email-based — works as a checked-manually page instead |
| **Concert Setlist Predictor** | 2 | 3 | 2 | Free tier (setlist.fm) | Genuinely useful right before a show |
| **Album Art Mosaic** | 2 | 3 | 4 | None | Your pick — high charm, zero backend storage needed |
| **Lyrics Mood Map** | 3 | 2 | 2 | Needs care (copyright: never store/display lyrics text) | Analyze server-side only, discard text after scoring |
| **Genre Family Tree Explorer** | 2 | 2 | 2 | None — fully static data | Pure browsing toy, no API at all |

## Image / art generators

| Idea | Effort | Usefulness | Shareability | API risk | Notes |
|---|---|---|---|---|---|
| **Photo Mosaic Generator** | 4 | 3 | 4 | None | Most impressive output of the batch; heavier image processing |
| **Emoji Mosaic** | 2 | 3 | 4 | None | Can run entirely client-side — no function needed at all |
| **Pixel Art / 8-bit Converter** | 2 | 3 | 3 | None | Ties directly to your `iconedit` AWTRIX tool — strong personal synergy |
| **Low-Poly Art Generator** | 3 | 3 | 4 | None | Pure algorithm (Delaunay triangulation), trendy look |
| **Voronoi / Stained-Glass Generator** | 3 | 2 | 3 | None | Same family as low-poly, different cell shape |
| **Halftone Generator** | 2 | 3 | 3 | None | Simple, classic, easy to get right |
| **LEGO Mosaic Generator** | 3 | 2 | 3 | None | Strong niche hobby community |
| **Cross-Stitch Pattern Generator** | 3 | 2 | 2 | None | Same mechanic as LEGO mosaic, different audience |
| **String Art Generator** | 4 | 2 | 3 | None | Mathematically satisfying but the hardest to get looking right |

---

## Top picks by goal

- **Lowest effort, still nice:** What's My Connection, Emoji Mosaic, Genre Family Tree Explorer
- **Best effort-to-impact ratio:** Social Share Preview Checker, Last.fm Taste Compatibility, Pwned Password Checker
- **Highest natural shareability:** Album Art Mosaic, Last.fm Taste Compatibility, Photo Mosaic Generator, Low-Poly Art Generator
- **Best personal synergy with your existing apps:** Pixel Art Converter (→ `iconedit`), Formation Visualizer (→ `formation`), CVE Watcher (→ AWTRIX `cve` service)
- **Most ambitious / real-product-feeling:** Cron-as-a-service pinger, Photo Mosaic Generator, URL Shortener w/ stats