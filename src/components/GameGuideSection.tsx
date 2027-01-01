import { ChevronUp, Play, ExternalLink } from 'lucide-react';
import { PROJECTILE_LIST, WORLD_LIST } from '../game/config/constants';
import { GAME_MODES } from '../game/modes/gameModes';

interface GameGuideSectionProps {
  onPlay: () => void;
  onScrollTop: () => void;
}

const FAQS = [
  {
    q: 'How do you play Project Chaos?',
    a: 'Drag back on the launcher to set angle and power, release to fire, and tap or click mid-flight to trigger your active projectile’s special ability. Adjust launcher height with W/S or Arrow Up/Down, and press F (or tap the opposite emitter) to flank from the other side.',
  },
  {
    q: 'How many levels and sectors are in Project Chaos?',
    a: 'Project Chaos includes 105 playable levels across 10 sci-fi sectors—100 main campaign stages plus 5 secret bonus stages—along with boss battles, daily challenges, and arcade modes.',
  },
  {
    q: 'Can I play Project Chaos on mobile?',
    a: 'Yes. Project Chaos supports touch aiming and mid-flight ability activation directly in mobile browsers. Rotate your phone horizontally into landscape mode for the full widescreen arena.',
  },
  {
    q: 'Is Project Chaos free to play?',
    a: 'Yes. Project Chaos runs directly in your web browser with no installation or download required.',
  },
];

const SECTOR_PREVIEWS: Record<number, string> = {
  1: '/images/sector-neon-outpost.webp',
  2: '/images/sector-crystal-valley.webp',
  3: '/images/sector-industrial-ruins.webp',
  4: '/images/sector-frozen-frontier.webp',
  6: '/images/sector-volcanic-core.webp',
  7: '/images/sector-cyber-city.webp',
};

export function GameGuideSection({ onPlay, onScrollTop }: GameGuideSectionProps) {
  const coreArsenal = PROJECTILE_LIST.filter((p) => p.unlockWorld > 0);
  const eliteArsenal = PROJECTILE_LIST.filter((p) => p.unlockWorld === 0);

  return (
    <article
      id="game-guide"
      aria-label="Project Chaos Game Guide"
      className="seo-guide-shell"
    >
      <div className="seo-guide-inner">
        {/* Intro */}
        <section className="seo-section">
          <div className="seo-grid-2">
            <div>
              <p className="seo-eyebrow">Sci-Fi Physics Destruction</p>
              <h2 className="seo-h2">About Project Chaos</h2>
              <p className="seo-lead">
                Project Chaos is a browser-based sci-fi chain reaction strategy game where precision
                aiming meets reactive structural physics. Launch specialized energy projectiles
                through moving arena rings, fracture weak supports, detonate volatile fuel caches,
                and collapse fortified towers across 10 distinct sectors.
              </p>
              <p className="seo-body">
                Every level challenges you to read gravity, crosswinds, moving barriers, and enemy
                defenses before firing. Because abilities trigger strictly on your command and
                nothing fires automatically before your first shot, every collapse is earned
                through timing and planning. It is a free physics shooting game in the
                slingshot-aiming tradition — if you enjoy{' '}
                <a href="/games-like-angry-birds" className="seo-link">games like Angry Birds</a>,
                you will feel right at home.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 22 }}>
                <button className="btn-primary" style={{ padding: '11px 22px', fontSize: 13 }} onClick={onPlay}>
                  <Play size={14} fill="#060911" />
                  Play Now Free
                </button>
                <a className="btn-secondary" href="/how-to-play" style={{ textDecoration: 'none' }}>
                  Full Controls Guide
                  <ExternalLink size={13} />
                </a>
              </div>
            </div>

            <figure className="seo-media-card" style={{ margin: 0 }}>
              <img
                src="/images/gameplay-hologram-court.webp"
                alt="Project Chaos live gameplay screenshot in Level 7-3 Hologram Court showing the Cyber City arena, moving hoop, energy tower, and enemy units"
                width={770}
                height={903}
                loading="lazy"
                style={{ width: '100%', height: 340, objectFit: 'cover', display: 'block', borderRadius: 12 }}
              />
              <figcaption className="seo-caption">
                Level 7-3 — Hologram Court inside the Cyber City sector.
              </figcaption>
            </figure>
          </div>
        </section>

        {/* How Chain Reactions Work */}
        <section className="seo-section">
          <p className="seo-eyebrow">Core Mechanics</p>
          <h2 className="seo-h2">Aim, Shatter, Chain React</h2>
          <div className="seo-cards-3">
            <div className="seo-card">
              <h3 className="seo-h3">Precision Aiming &amp; Flanking</h3>
              <p className="seo-body">
                Drag from the launcher to dial angle and force, adjust elevation along the hover
                rail, and switch between left and right emitters to bypass front-facing shields.
              </p>
            </div>
            <div className="seo-card">
              <h3 className="seo-h3">Reactive Structures &amp; Hazards</h3>
              <p className="seo-body">
                Wood, glass, crystal, stone, metal, alloy, energy beams, and explosive barrels all
                respond differently to impact—turning well-placed hits into cascading collapses.
              </p>
            </div>
            <div className="seo-card">
              <h3 className="seo-h3">Player-Timed Abilities</h3>
              <p className="seo-body">
                Tap or click mid-flight to activate hyper-dashes, chain lightning, magnetic pull
                fields, cryo shatter waves, seismic slams, and gravity singularities.
              </p>
            </div>
          </div>
        </section>

        {/* 10 Sectors */}
        <section className="seo-section">
          <p className="seo-eyebrow">105-Level Campaign</p>
          <h2 className="seo-h2">10 Sci-Fi Sectors &amp; Boss Encounters</h2>
          <p className="seo-body" style={{ maxWidth: 720, marginBottom: 22 }}>
            Battle through 100 campaign stages organized across 10 themed sectors, plus 5 secret
            bonus challenges. Environmental physics evolve as you advance—from low-friction ice and
            magnetic fields to lava hazards, phase portals, and zero-gravity chambers.
          </p>
          <div className="seo-cards-3">
            {WORLD_LIST.map((world) => (
              <div key={world.id} className="seo-sector-card">
                {SECTOR_PREVIEWS[world.id] && (
                  <img
                    src={SECTOR_PREVIEWS[world.id]}
                    alt={`${world.name} sector environment in Project Chaos`}
                    width={800}
                    height={450}
                    loading="lazy"
                    style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', display: 'block', borderRadius: '10px 10px 0 0' }}
                  />
                )}
                <div style={{ padding: 14 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', color: '#94a3b8', textTransform: 'uppercase' }}>
                    Sector {world.id} · {world.mechanicTag}
                  </div>
                  <h3 className="seo-h3" style={{ marginTop: 4 }}>{world.name}</h3>
                  <p className="seo-body" style={{ fontSize: 13 }}>{world.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Arsenal */}
        <section className="seo-section">
          <p className="seo-eyebrow">Arsenal &amp; Evolution Lab</p>
          <h2 className="seo-h2">16 Specialized Projectiles</h2>
          <p className="seo-body" style={{ maxWidth: 740, marginBottom: 20 }}>
            Deploy {coreArsenal.length} core campaign projectiles and unlock {eliteArsenal.length}{' '}
            elite warheads through progression. Each projectile features its own physical mass,
            speed, impact profile, and mid-flight ability—and grows stronger as you upgrade it in
            the Evolution Lab.
          </p>
          <div className="seo-arsenal-grid">
            {PROJECTILE_LIST.map((spec) => (
              <div key={spec.id} className="seo-arsenal-item">
                <img
                  src={spec.asset.replace('./', '/')}
                  alt={`${spec.name} projectile icon in Project Chaos`}
                  width={40}
                  height={40}
                  loading="lazy"
                  style={{ width: 40, height: 40, objectFit: 'contain', flexShrink: 0 }}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>{spec.name}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>{spec.abilityName}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Modes & Daily Challenges */}
        <section className="seo-section">
          <p className="seo-eyebrow">Beyond the Campaign</p>
          <h2 className="seo-h2">Daily Challenges &amp; Game Modes</h2>
          <div className="seo-cards-3">
            {GAME_MODES.map((mode) => (
              <div key={mode.id} className="seo-card">
                <h3 className="seo-h3">{mode.name}</h3>
                <p style={{ fontSize: 11, fontWeight: 600, color: '#cbd5e1', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>
                  {mode.tagline}
                </p>
                <p className="seo-body" style={{ fontSize: 13 }}>{mode.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Controls */}
        <section className="seo-section">
          <p className="seo-eyebrow">Quick Reference</p>
          <h2 className="seo-h2">Controls &amp; How to Play</h2>
          <div className="seo-controls-list">
            <div><strong>Drag Launcher:</strong> Set shot angle and power, then release to fire.</div>
            <div><strong>Click / Tap Mid-Flight:</strong> Trigger your active projectile’s special ability.</div>
            <div><strong>W / S or ↑ / ↓:</strong> Move the hover launcher vertically along the rail.</div>
            <div><strong>F or Tap Opposite Emitter:</strong> Swap between left and right flank positions.</div>
            <div><strong>R / Space / Esc:</strong> Restart level or open the pause menu.</div>
            <div><strong>Mobile Tip:</strong> Rotate your phone to landscape mode for widescreen aiming.</div>
          </div>
        </section>

        {/* FAQ */}
        <section className="seo-section">
          <p className="seo-eyebrow">Questions</p>
          <h2 className="seo-h2">Frequently Asked Questions</h2>
          <div className="seo-faq-list">
            {FAQS.map((item) => (
              <details key={item.q} className="seo-faq-item">
                <summary className="seo-faq-q">{item.q}</summary>
                <p className="seo-body" style={{ marginTop: 10 }}>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Footer */}
        <footer className="seo-footer">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, letterSpacing: '0.1em', color: '#f8fafc' }}>
                PROJECT CHAOS
              </div>
              <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                Developed by Shubham Verma · Free browser-based sci-fi strategy game.
              </p>
            </div>
            <nav aria-label="Footer navigation" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 13 }}>
              <a href="/how-to-play" className="seo-link">How to Play</a>
              <a href="/gameplay" className="seo-link">Gameplay</a>
              <a href="/features" className="seo-link">Features</a>
              <a href="/games-like-angry-birds" className="seo-link">Games Like Angry Birds</a>
              <a href="/about" className="seo-link">About</a>
              <a href="/privacy-policy" className="seo-link">Privacy Policy</a>
            </nav>
            <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: 11 }} onClick={onScrollTop}>
              <ChevronUp size={14} />
              Back to Game
            </button>
          </div>
        </footer>
      </div>
    </article>
  );
}
