/**
 * Generates standalone crawlable static HTML pages and a custom 404 page in dist/.
 * Runs right after `vite build` so every SEO route serves instant zero-JS HTML
 * while keeping the live interactive game untouched on `/`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DIST = join(ROOT, 'dist');
const SITE_URL = 'https://shuu-game.vercel.app';
const OG_IMAGE = `${SITE_URL}/og-image.jpg`;

function renderLayout({ slug, title, description, eyebrow, heading, lead, bodyHtml, noindex = false }) {
  const canonical = slug === '404' ? `${SITE_URL}/404.html` : `${SITE_URL}/${slug}`;
  const robots = noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large';
  const breadcrumb =
    slug === '404'
      ? ''
      : `<script type="application/ld+json">${JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Project Chaos', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: heading, item: canonical },
          ],
        })}</script>`;

  const navLinks = [
    { href: '/', label: 'Play Game' },
    { href: '/how-to-play', label: 'How to Play' },
    { href: '/gameplay', label: 'Gameplay' },
    { href: '/features', label: 'Features' },
    { href: '/about', label: 'About' },
    { href: '/privacy-policy', label: 'Privacy' },
  ]
    .map((l) => {
      const active = l.href === `/${slug}` ? ' aria-current="page" class="nav-link active"' : ' class="nav-link"';
      return `<a href="${l.href}"${active}>${l.label}</a>`;
    })
    .join('\n        ');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta name="author" content="Shubham Verma" />
    <meta name="robots" content="${robots}" />
    <meta name="theme-color" content="#070a12" />
    <link rel="canonical" href="${canonical}" />
    <link rel="manifest" href="/manifest.json" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Project Chaos" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${OG_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${OG_IMAGE}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet" />
    ${breadcrumb}
    <style>
      :root { color-scheme: dark; }
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        background: #070a12;
        color: #e2e8f0;
        font-family: 'Inter', system-ui, -apple-system, sans-serif;
        line-height: 1.7;
        min-height: 100vh;
        display: flex;
        flex-direction: column;
      }
      a { color: #7dd3fc; text-decoration: none; }
      a:hover { color: #bae6fd; }
      a:focus-visible { outline: 2px solid #38bdf8; outline-offset: 2px; border-radius: 4px; }
      .site-header {
        border-bottom: 1px solid rgba(255,255,255,0.08);
        background: rgba(7,10,18,0.92);
        position: sticky;
        top: 0;
        backdrop-filter: blur(12px);
        z-index: 10;
      }
      .header-inner {
        max-width: 1040px;
        margin: 0 auto;
        padding: 14px 20px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
      }
      .brand {
        font-family: 'Space Grotesk', system-ui, sans-serif;
        font-weight: 700;
        font-size: 16px;
        letter-spacing: 0.12em;
        color: #f8fafc;
      }
      .nav { display: flex; flex-wrap: wrap; gap: 14px; font-size: 13px; }
      .nav-link { color: #94a3b8; font-weight: 500; }
      .nav-link:hover, .nav-link.active { color: #f8fafc; }
      .btn-play {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 12px 24px;
        border-radius: 10px;
        background: linear-gradient(180deg, #f8fafc 0%, #cbd5e1 100%);
        color: #060911;
        font-family: 'Space Grotesk', system-ui, sans-serif;
        font-weight: 700;
        font-size: 13px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .btn-play:hover { color: #060911; filter: brightness(1.05); }
      main {
        flex: 1;
        width: 100%;
        max-width: 960px;
        margin: 0 auto;
        padding: 48px 20px 64px;
      }
      .eyebrow {
        font-family: 'Space Grotesk', system-ui, sans-serif;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.2em;
        text-transform: uppercase;
        color: #7dd3fc;
        margin-bottom: 10px;
      }
      h1 {
        font-family: 'Space Grotesk', system-ui, sans-serif;
        font-size: clamp(2rem, 5vw, 3rem);
        line-height: 1.1;
        color: #f8fafc;
        margin-bottom: 16px;
      }
      h2 {
        font-family: 'Space Grotesk', system-ui, sans-serif;
        font-size: 1.45rem;
        color: #f1f5f9;
        margin: 36px 0 12px;
      }
      h3 {
        font-family: 'Space Grotesk', system-ui, sans-serif;
        font-size: 1.05rem;
        color: #f8fafc;
        margin-bottom: 6px;
      }
      .lead { font-size: 1.1rem; color: #cbd5e1; max-width: 720px; margin-bottom: 24px; }
      p { color: #94a3b8; margin-bottom: 14px; }
      ul, ol { color: #cbd5e1; padding-left: 22px; margin-bottom: 16px; }
      li { margin-bottom: 8px; }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
        gap: 16px;
        margin: 18px 0 24px;
      }
      .card {
        background: rgba(15, 23, 42, 0.58);
        border: 1px solid rgba(255,255,255,0.09);
        border-radius: 14px;
        padding: 18px;
      }
      .hero-img {
        width: 100%;
        height: auto;
        border-radius: 14px;
        border: 1px solid rgba(255,255,255,0.09);
        margin: 24px 0;
        display: block;
      }
      .cta-box {
        margin-top: 40px;
        padding: 28px;
        border-radius: 16px;
        background: rgba(15, 23, 42, 0.72);
        border: 1px solid rgba(255,255,255,0.1);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
        flex-wrap: wrap;
      }
      footer {
        border-top: 1px solid rgba(255,255,255,0.08);
        padding: 28px 20px;
        color: #64748b;
        font-size: 13px;
      }
      .footer-inner {
        max-width: 1040px;
        margin: 0 auto;
        display: flex;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
      }
    </style>
  </head>
  <body>
    <header class="site-header">
      <div class="header-inner">
        <a href="/" class="brand">PROJECT CHAOS</a>
        <nav class="nav" aria-label="Site navigation">
        ${navLinks}
        </nav>
      </div>
    </header>
    <main>
      <article>
        <p class="eyebrow">${eyebrow}</p>
        <h1>${heading}</h1>
        <p class="lead">${lead}</p>
        ${bodyHtml}
        ${
          slug === '404'
            ? ''
            : `<section class="cta-box">
          <div>
            <h2 style="margin:0 0 4px">Ready to Launch?</h2>
            <p style="margin:0">Play Project Chaos free right in your browser—no download needed.</p>
          </div>
          <a href="/" class="btn-play">Play Now Free</a>
        </section>`
        }
      </article>
    </main>
    <footer>
      <div class="footer-inner">
        <span>PROJECT CHAOS · Developed by Shubham Verma</span>
        <span>
          <a href="/">Home</a> ·
          <a href="/how-to-play">How to Play</a> ·
          <a href="/gameplay">Gameplay</a> ·
          <a href="/features">Features</a> ·
          <a href="/games-like-angry-birds">Games Like Angry Birds</a> ·
          <a href="/about">About</a> ·
          <a href="/privacy-policy">Privacy Policy</a>
        </span>
      </div>
    </footer>
  </body>
</html>
`;
}

const PAGES = [
  {
    slug: 'how-to-play',
    title: 'How to Play Project Chaos | Controls, Aiming & Strategy Guide',
    description:
      'Learn how to play Project Chaos: launcher controls, mid-flight projectile abilities, flanking, hoop boosts, and tips for clearing all 105 levels.',
    eyebrow: 'Player Guide',
    heading: 'How to Play Project Chaos',
    lead: 'Master precision launcher physics, flank fortified shields, and time every mid-flight ability to collapse structures efficiently.',
    bodyHtml: `
      <img class="hero-img" src="/images/gameplay-hologram-court.webp" alt="Project Chaos gameplay showing launcher, trajectory guide, moving ring, and tower structure in Hologram Court" width="770" height="903" />
      <h2>Basic Controls</h2>
      <div class="grid">
        <div class="card"><h3>Aim &amp; Fire</h3><p>Click or touch the loaded projectile on the launcher, drag backward to set angle and power, and release to launch.</p></div>
        <div class="card"><h3>Trigger Special Ability</h3><p>Click or tap anywhere in the arena while your projectile is airborne to activate its unique mid-flight ability. Nothing triggers automatically without your input.</p></div>
        <div class="card"><h3>Adjust Launcher Height</h3><p>Use <strong>W / S</strong> or <strong>Arrow Up / Down</strong> on desktop to glide the hover launcher up and down its rail for cleaner firing lines.</p></div>
        <div class="card"><h3>Flank Between Emitters</h3><p>Press <strong>F</strong> or tap the opposite emitter to switch firing sides between shots and bypass front-facing enemy shields.</p></div>
        <div class="card"><h3>Restart &amp; Pause</h3><p>Press <strong>R</strong> to restart the current stage immediately, or <strong>Space / Esc</strong> to open the pause menu.</p></div>
        <div class="card"><h3>Mobile Landscape Play</h3><p>On phones, rotate to horizontal landscape orientation or tap Switch to Landscape for the full widescreen arena and accurate drag aiming.</p></div>
      </div>
      <h2>Core Strategy Tips</h2>
      <ol>
        <li><strong>Target Load-Bearing Supports:</strong> Collapsing glass, wood, or crystal columns brings upper tiers crashing down on armored units for higher scores and combos.</li>
        <li><strong>Thread Moving Rings:</strong> Passing a shot cleanly through the glowing arena ring supercharges its speed along your chosen trajectory and awards bonus points.</li>
        <li><strong>Match Projectiles to Materials:</strong> Use Drill Projectiles to bore through dense cover, Frost Bombs to make blocks brittle, EMP/Lightning against shielded bots and turrets, and Nuclear Cores or Black Hole Cores for dense structures.</li>
        <li><strong>Watch the Wind &amp; Gravity:</strong> Later sectors introduce crosswind streamlines, low-gravity wells, inverted gravity fields, and phase portals—read the visual cues before releasing your shot.</li>
        <li><strong>Upgrade in the Lab:</strong> Invest progression from cleared stages into the Evolution Lab to improve your projectile capabilities.</li>
      </ol>
    `,
  },
  {
    slug: 'gameplay',
    title: 'Project Chaos Gameplay | Physics, Sectors & Chain Reactions',
    description:
      'Explore Project Chaos gameplay mechanics including reactive materials, 10 sci-fi sectors, boss encounters, crosswinds, gravity zones, and moving hazards.',
    eyebrow: 'Gameplay Overview',
    heading: 'Project Chaos Gameplay',
    lead: 'Every shot plays out in a real-time 2D physics arena where structural materials, environmental anomalies, and timing combine into cascading chain reactions.',
    bodyHtml: `
      <img class="hero-img" src="/images/sector-cyber-city.webp" alt="Cyber City sector environment artwork in Project Chaos" width="800" height="450" />
      <h2>Reactive Structural Physics</h2>
      <p>Structures in Project Chaos are built from distinct physical materials—wood, glass, crystal, stone, metal, alloy, energy beams, and volatile barrels. Weak glass and crystal shatter cleanly on light contact, while heavy alloy girders and armored plating reward high-mass impacts, drill passes, or chain detonations.</p>
      <h2>The 10 Sci-Fi Sectors</h2>
      <div class="grid">
        <div class="card"><h3>1. Neon Outpost</h3><p>Precision aiming fundamentals, structural weak points, and core plasma arsenal.</p></div>
        <div class="card"><h3>2. Crystal Valley</h3><p>Resonant glass spires and cascading crystal collapses.</p></div>
        <div class="card"><h3>3. Industrial Ruins</h3><p>Heavy alloy girders, pistons, moving machinery, and armored patrols.</p></div>
        <div class="card"><h3>4. Frozen Frontier</h3><p>Low-friction icy surfaces that amplify sliding debris and brittle shatters.</p></div>
        <div class="card"><h3>5. Magnetic Storm</h3><p>Electromagnetic attraction zones that pull metal debris and bend trajectories.</p></div>
        <div class="card"><h3>6. Volcanic Core</h3><p>Molten hazards and explosive fuel caches built for chain detonations.</p></div>
        <div class="card"><h3>7. Cyber City</h3><p>Multi-tier vertical towers, drones, moving barricades, and phase portals.</p></div>
        <div class="card"><h3>8. Gravity Lab</h3><p>Low-gravity and inverted-buoyancy test chambers that reshape projectile arcs.</p></div>
        <div class="card"><h3>9. Dark Dimension</h3><p>Phase portals, gravitational wells, and high-tier stealth defenders.</p></div>
        <div class="card"><h3>10. Final Frontier</h3><p>Combined hazards, multi-layer fortifications, and apex command encounters.</p></div>
      </div>
      <h2>Multi-Stage Boss Encounters</h2>
      <p>Boss stages feature destructible armor shells, temporary vulnerability windows once armor breaks, phase transitions, enemy reinforcements, and distinct projectile weaknesses and resistances—rewarding varied loadout choices over brute force.</p>
    `,
  },
  {
    slug: 'features',
    title: 'Project Chaos Features | 105 Levels, 16 Projectiles & Game Modes',
    description:
      'Discover every feature in Project Chaos: 105 levels across 10 sectors, 16 projectiles, Evolution Lab, Daily Challenges, 6 arcade modes, trophies, and achievements.',
    eyebrow: 'Feature Breakdown',
    heading: 'Game Features',
    lead: 'Built for quick browser sessions and long-term mastery, Project Chaos packs campaign progression, unlockable projectiles, daily challenges, and replayable arcade modes.',
    bodyHtml: `
      <img class="hero-img" src="/images/sector-crystal-valley.webp" alt="Crystal Valley sector artwork in Project Chaos" width="800" height="450" />
      <h2>Key Highlights</h2>
      <div class="grid">
        <div class="card"><h3>105 Playable Levels</h3><p>100 main campaign stages spanning 10 themed sectors plus 5 secret bonus stages.</p></div>
        <div class="card"><h3>16 Unique Projectiles</h3><p>8 core arsenal projectiles (Plasma, Nuclear, Lightning, Magnetic, Frost, Sonic, Drill, Black Hole) plus 8 unlockable elite warheads (Phantom, Titan, Nova, Gravity, Chrono, Mirage, EMP, Meteor).</p></div>
        <div class="card"><h3>Evolution Lab</h3><p>Upgrade and evolve your projectile roster across stages as you earn progress in the campaign.</p></div>
        <div class="card"><h3>Daily Challenges</h3><p>A deterministic daily anomaly challenge with streak tracking for players returning every day.</p></div>
        <div class="card"><h3>6 Arcade Modes</h3><p>Boss Rush, Survival, Precision, Destruction Lab (no-fail sandbox), Time Attack, and Endless Chaos.</p></div>
        <div class="card"><h3>Trophies &amp; Achievements</h3><p>Earn stars across levels, collect trophies, and unlock 14 tracked achievements.</p></div>
      </div>
      <h2>Player-First Design</h2>
      <ul>
        <li>No account required and no download needed—play instantly in any modern browser.</li>
        <li>Desktop keyboard/mouse and mobile touch controls with landscape-mode support.</li>
        <li>Local save progress stored safely in your browser.</li>
        <li>Nothing runs automatically before your first shot—every ability and turn respects player control.</li>
      </ul>
    `,
  },
  {
    slug: 'games-like-angry-birds',
    title: 'Games Like Angry Birds — Free Browser Physics Shooting Game | Project Chaos',
    description:
      'Looking for games like Angry Birds? Project Chaos is a free browser physics shooting game with slingshot-style aiming, chain-reaction destruction, 105 levels and boss fights.',
    eyebrow: 'Alternatives & Comparisons',
    heading: 'Games Like Angry Birds',
    lead: 'If you love the slingshot-aiming physics of Angry Birds, Project Chaos delivers the same launch-and-collapse thrill inside a sci-fi chain-reaction arena — free, in your browser, with no download.',
    bodyHtml: `
      <img class="hero-img" src="/images/gameplay-hologram-court.webp" alt="Physics shooting gameplay in Project Chaos, a free browser game like Angry Birds" width="770" height="903" />
      <h2>What Feels Familiar</h2>
      <p>Angry Birds built its fame on one simple loop: set your angle, judge your power, release, and watch physics do the rest. Project Chaos keeps that satisfying slingshot-style aiming and precise structural destruction, then layers a sci-fi 16-projectile arsenal, moving scoring rings, gravity anomalies, and multi-phase boss fights on top.</p>
      <h2>How Project Chaos Is Different</h2>
      <div class="grid">
        <div class="card"><h3>16 Science-Fiction Projectiles</h3><p>Instead of one bird, choose from Plasma Orbs, Nuclear Cores, Lightning Strikers, Frost Bombs, Drill Projectiles, Black Hole Cores, and eight unlockable elite warheads.</p></div>
        <div class="card"><h3>Mid-Flight Abilities</h3><p>Tap or click while your projectile is airborne to trigger its special power exactly when you want it — nothing fires automatically.</p></div>
        <div class="card"><h3>105 Levels, 10 Sectors</h3><p>Ten themed sci-fi sectors built from wood, glass, crystal, metal, and alloy, with crosswinds, low-gravity wells, and phase portals.</p></div>
        <div class="card"><h3>Bosses &amp; Arcade Modes</h3><p>Multi-stage bosses with destructible armor, plus six arcade modes including Boss Rush, Survival, Precision, and Endless Chaos.</p></div>
      </div>
      <h2>Play Free, Straight in Your Browser</h2>
      <p>Project Chaos runs instantly in any modern browser on desktop and mobile — no download, no installation, and no account required. On phones, rotate to landscape for the full widescreen arena.</p>
      <p style="font-size:13px;color:#64748b">Project Chaos is an original, independent game inspired by the slingshot physics-shooting genre. It is not affiliated with, endorsed by, or connected to Angry Birds or Rovio Entertainment.</p>
    `,
  },
  {
    slug: 'about',
    title: 'About Project Chaos | Developer Shubham Verma',
    description:
      'Learn about Project Chaos, a browser-based sci-fi chain reaction strategy game created and developed by Shubham Verma.',
    eyebrow: 'About the Project',
    heading: 'About Project Chaos',
    lead: 'Project Chaos is an independent browser-based physics destruction and sci-fi strategy game designed and developed by Shubham Verma.',
    bodyHtml: `
      <img class="hero-img" src="/images/sector-neon-outpost.webp" alt="Neon Outpost sector backdrop in Project Chaos" width="800" height="450" />
      <h2>Our Philosophy</h2>
      <p>The goal behind Project Chaos is straightforward: deliver a responsive, atmospheric sci-fi physics game directly in the web browser with zero downloads, clean visual readability, and full respect for player agency. Every projectile fires, flanks, and activates strictly on your input.</p>
      <h2>Technology Stack</h2>
      <p>Project Chaos is engineered using React, TypeScript, Phaser 3, Matter.js rigid-body physics, Vite, and Web Audio synthesis, deployed globally via Vercel.</p>
      <h2>Developer</h2>
      <div class="card">
        <h3>Shubham Verma</h3>
        <p style="margin-bottom:0">Creator and developer of Project Chaos. Explore the full game at <a href="/">shuu-game.vercel.app</a> or view the project repository on <a href="https://github.com/shubhamvermaatall111-stack/shuu_game" rel="noopener noreferrer">GitHub</a>.</p>
      </div>
    `,
  },
  {
    slug: 'privacy-policy',
    title: 'Privacy Policy | Project Chaos',
    description:
      'Privacy policy for Project Chaos (shuu-game.vercel.app). Learn how local browser storage works and what data is collected.',
    eyebrow: 'Legal',
    heading: 'Privacy Policy',
    lead: 'Project Chaos is designed to be played privately in your browser without requiring accounts, logins, or personal information.',
    bodyHtml: `
      <p><strong>Last updated:</strong> December 30, 2026</p>
      <h2>Information We Do Not Collect</h2>
      <p>Project Chaos does not require registration and does not collect your name, email address, phone number, payment information, or precise location.</p>
      <h2>Local Browser Storage</h2>
      <p>Game progress—including unlocked levels, star ratings, audio/display settings, trophy progress, and achievements—is stored locally on your device using your browser’s <code>localStorage</code>. You can clear this data at any time through your browser settings.</p>
      <h2>Hosting &amp; Standard Logs</h2>
      <p>This website is hosted on Vercel. Like most web hosts, Vercel may process standard technical request metadata (such as IP address, browser type, and timestamp) strictly to deliver the site reliably and protect against abuse.</p>
      <h2>Third-Party Resources</h2>
      <p>Typography assets are loaded from Google Fonts. No advertising trackers or third-party behavioral profiling scripts are embedded in the game.</p>
      <h2>Contact</h2>
      <p>If you have questions about this privacy policy or Project Chaos, please open an issue on the project’s <a href="https://github.com/shubhamvermaatall111-stack/shuu_game" rel="noopener noreferrer">GitHub repository</a>.</p>
    `,
  },
  {
    slug: '404',
    title: 'Page Not Found | Project Chaos',
    description: 'The requested page could not be found on Project Chaos.',
    eyebrow: '404 Error',
    heading: 'Sector Not Found',
    lead: 'The page you are looking for does not exist or has moved. Return to the main arena to jump back into Project Chaos.',
    noindex: true,
    bodyHtml: `
      <div style="margin-top:24px;display:flex;gap:12px;flex-wrap:wrap">
        <a href="/" class="btn-play">Back to Game</a>
        <a href="/how-to-play" style="padding:12px 20px;border-radius:10px;border:1px solid rgba(255,255,255,0.16);color:#e2e8f0">How to Play</a>
      </div>
    `,
  },
];

for (const page of PAGES) {
  const html = renderLayout(page);
  const outPath = page.slug === '404' ? join(DIST, '404.html') : join(DIST, page.slug, 'index.html');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html, 'utf-8');
  console.log(`Built ${outPath}`);
}
