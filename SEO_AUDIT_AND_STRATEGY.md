# Project Chaos — SEO Audit, Keyword Strategy & Search Console Playbook

**Website:** https://shuu-game.vercel.app/
**Game:** PROJECT CHAOS (*Aim. Shatter. Chain React.*)
**Developer:** Shubham Verma
**Date:** December 30, 2026

---

## 1. Initial SEO Audit (Before Changes)

| Area | Finding | Severity | Status After Mission |
|------|---------|----------|----------------------|
| HTML Head & Metadata | Missing `meta description`, `canonical`, Open Graph (`og:*`), Twitter Cards, `robots` directive, and favicons. | Critical | Fixed in `index.html` + standalone pages |
| Indexable HTML | `<div id="root"></div>` was completely empty—non-JS crawlers and initial parse saw zero readable content. | Critical | Fixed with visible semantic content inside `#root` + full below-the-fold `GameGuideSection` + 5 static HTML pages |
| Technical SEO Files | Missing `robots.txt`, `sitemap.xml`, `vercel.json` headers/rewrites, and custom `404.html`. | Critical | Fixed |
| Structured Data | Zero JSON-LD schema. | High | Added valid `WebSite`, `Person`, `VideoGame`, `FAQPage`, and `BreadcrumbList` |
| Asset Performance | 10 world background PNGs totaled **13.66 MB** (1.1–2.0 MB each), slowing LCP & Phaser boot on mobile. | Critical | Converted to WebP (**0.39 MB** total, **97.1% smaller**); `public/` dropped from **14.91 MB** to **1.35 MB** |
| Accessibility | `user-scalable=no` / `maximum-scale=1.0` blocked pinch-zoom; several icon buttons lacked `aria-label`. | Medium | Fixed viewport meta and added accessible labels & focus rings |
| Social Sharing | No Open Graph image (`og-image.jpg`) or branded favicons/PWA icons. | High | Generated `og-image.jpg` (1200×630), `favicon.svg`, `favicon-32x32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` |
| Mobile Landscape | Added earlier via `manifest.json`, `LandscapeGuard`, and user-tap orientation lock. | Done | Preserved + updated manifest with icons and `/ ` start_url |
| Verification File | `public/google3aff9cac3dcacda0.html` present for Google Search Console. | Done | Preserved untouched (`cleanUrls` intentionally NOT forced so `.html` is never 308-redirected) |
| Data Consistency Note | Website copy & `achievements.ts` reference **5 Bosses**, while `src/game/levels/levelDesigns.ts` defines a `boss` objective on level 10 of all 10 sectors (+1 secret boss). No existing gameplay/achievements were altered; align copy/badges whenever you choose. | Low (Info) | Flagged honestly |

---

## 2. Keyword Map & Search Intent Strategy

> Targeted strictly at verified features of Project Chaos (browser-based, free, single-player, physics destruction, chain reactions, sci-fi strategy/puzzle, 105 levels).

| Keyword / Phrase | Tier | Search Intent | Target Page | Competition Assessment |
|------------------|------|---------------|-------------|------------------------|
| `project chaos game` | Primary (Branded) | Navigational | `/` | Low — own #1 immediately |
| `chain reaction game online` | Primary | Transactional (Play) | `/` & `/gameplay` | Medium |
| `sci-fi physics destruction game` | Primary | Transactional / Discovery | `/` & `/gameplay` | Low–Medium |
| `free browser physics strategy game` | Secondary | Transactional (Play) | `/` & `/features` | Medium |
| `slingshot physics puzzle game browser` | Secondary | Transactional | `/how-to-play` | Low–Medium |
| `sci-fi puzzle game no download` | Secondary | Transactional | `/` & `/features` | Medium |
| `browser game with boss battles` | Long-tail | Discovery | `/features` | Low |
| `projectile chain reaction game free` | Long-tail | Transactional | `/how-to-play` | Low |
| `play project chaos online free` | Long-tail (Branded) | Navigational / Play | `/` | Low |
| `html5 physics game 100 levels` | Long-tail | Discovery | `/features` | Low |

**Competitor Landscape (Browser Physics / Chain Reaction Category):**
- **Itch.io indie browser physics games** — strong community links, often thin marketing copy and missing schema.
- **CrazyGames / Poki physics puzzle portals** — high domain authority for generic head terms (`free online games`); compete instead on specific long-tail intent (`sci-fi chain reaction browser game`, `physics destruction game no download`, branded searches, and shareable GIFs/clips).
- **Classic chain-reaction / demolition web games** — rarely offer modern 16-projectile loadouts, multi-phase bosses, mobile landscape play, or daily anomalies.

**Keywords Intentionally Avoided:** Multiplayer / co-op / FPS / MMO terms that do not match the actual single-player game.

---

## 3. Social Discoverability & Non-Spam Promotion Plan

- **Reddit (genuine dev-log & feedback posts only, follow each subreddit's self-promo rules):**
  - `r/WebGames` (direct playable link, no login/download required!)
  - `r/indiegames` / `r/DestroyMyGame` (share a 15-second chain-reaction collapse GIF & ask for honest balance feedback)
  - `r/phaser` (technical breakdown: optimizing 13.7 MB PNG backgrounds to 390 KB WebP + Matter.js physics)
- **YouTube Shorts / TikTok / X (Twitter):**
  - Record crisp 10–20s clips of a single shot triggering a massive glass-tower chain collapse or breaking a boss armor shell.
  - Link back to `https://shuu-game.vercel.app/` in description/pinned reply.
- **Indie Game Directories (legitimate listings, not spam backlinks):**
  - Submit Project Chaos to **itch.io** (HTML5 browser link or embedded build), **IndieDB**, and **GitHub repository README** linking to `https://shuu-game.vercel.app/`.

---

## 4. Google Search Console Setup Instructions

- **Property URL:** `https://shuu-game.vercel.app/`
- **Sitemap URL:** `https://shuu-game.vercel.app/sitemap.xml`
- **HTML Verification File URL:** `https://shuu-game.vercel.app/google3aff9cac3dcacda0.html`

### Step-by-Step Checklist (Manual Actions Required in Your Google Account)
1. **Deploy the latest `main` commit** on Vercel and confirm these URLs return HTTP `200`:
   - `https://shuu-game.vercel.app/`
   - `https://shuu-game.vercel.app/google3aff9cac3dcacda0.html`
   - `https://shuu-game.vercel.app/robots.txt`
   - `https://shuu-game.vercel.app/sitemap.xml`
   - `https://shuu-game.vercel.app/how-to-play`
   - `https://shuu-game.vercel.app/gameplay`
   - `https://shuu-game.vercel.app/features`
   - `https://shuu-game.vercel.app/about`
   - `https://shuu-game.vercel.app/privacy-policy`
2. **Verify Ownership:** In Google Search Console, select your **URL prefix** property (`https://shuu-game.vercel.app/`), choose **HTML file**, and click **Verify** (`google3aff9cac3dcacda0.html` is already deployed inside `public/`).
3. **Submit Sitemap:** Open **Indexing → Sitemaps**, enter `sitemap.xml`, and click **Submit**. Confirm status shows **Success** with 6 discovered URLs.
4. **Inspect & Request Indexing:** Use the top search bar (**URL Inspection**) to inspect `https://shuu-game.vercel.app/`, confirm Google can fetch and render it, then click **Request Indexing**. Repeat for `/how-to-play`, `/gameplay`, and `/features`.
5. **Validate Rich Results & Social Previews:**
   - Test `https://shuu-game.vercel.app/` in **Google Rich Results Test** (`https://search.google.com/test/rich-results`).
   - Run **PageSpeed Insights** (`https://pagespeed.web.dev/`) on both Mobile and Desktop.
   - Check link previews using **OpenGraph.xyz** or X Card preview when posting.
6. **Monitor Weekly:**
   - **Indexing → Pages:** watch for `Discovered – currently not indexed`, `404`, or redirect errors.
   - **Performance → Search results:** track impressions, clicks, CTR, and top queries. Expand guides/FAQs around real queries that earn impressions on pages 2–3.

> Note: Verification, sitemap submission, and indexing have **not** been claimed as completed here because they require your Google Search Console account after deployment.
