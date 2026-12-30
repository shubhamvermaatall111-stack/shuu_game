"""
Generate optimized WebP backgrounds, brand icons/favicons, OG preview image,
and compressed gameplay/sector showcase images for Project Chaos SEO.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
BG_DIR = ROOT / "public" / "assets" / "backgrounds"
PROJ_DIR = ROOT / "public" / "assets" / "projectiles"
PUBLIC_DIR = ROOT / "public"
IMG_DIR = PUBLIC_DIR / "images"
IMG_DIR.mkdir(parents=True, exist_ok=True)


def load_font(size: int, bold: bool = True):
    candidates = [
        r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
        r"C:\Windows\Fonts\calibrib.ttf" if bold else r"C:\Windows\Fonts\calibri.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def optimize_backgrounds():
    before_total = 0
    after_total = 0
    for i in range(1, 11):
        png = BG_DIR / f"world-{i}.png"
        webp = BG_DIR / f"world-{i}.webp"
        if not png.exists():
            continue
        before_total += png.stat().st_size
        with Image.open(png) as img:
            img = img.convert("RGB")
            if img.width > 1600 or img.height > 900:
                img.thumbnail((1600, 900), Image.Resampling.LANCZOS)
            img.save(webp, "WEBP", quality=78, method=6)
        after_total += webp.stat().st_size
        print(f"world-{i}: {png.stat().st_size // 1024}KB -> {webp.stat().st_size // 1024}KB")
    print(f"TOTAL BG: {before_total / (1024*1024):.2f}MB -> {after_total / (1024*1024):.2f}MB")


def make_sector_previews():
    picks = {
        1: "sector-neon-outpost.webp",
        2: "sector-crystal-valley.webp",
        3: "sector-industrial-ruins.webp",
        4: "sector-frozen-frontier.webp",
        6: "sector-volcanic-core.webp",
        7: "sector-cyber-city.webp",
    }
    for wid, out_name in picks.items():
        src = BG_DIR / f"world-{wid}.webp"
        if not src.exists():
            continue
        with Image.open(src) as img:
            img = img.convert("RGB")
            img.thumbnail((800, 450), Image.Resampling.LANCZOS)
            img.save(IMG_DIR / out_name, "WEBP", quality=76, method=6)
            print(f"Preview {out_name}: {(IMG_DIR / out_name).stat().st_size // 1024}KB")


def make_icons():
    # SVG favicon (clean geometric orbital crosshair emblem)
    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="14" fill="#070a12"/>
  <rect x="2" y="2" width="60" height="60" rx="12" stroke="#38bdf8" stroke-opacity="0.35" stroke-width="1.5"/>
  <circle cx="32" cy="32" r="18" stroke="#38bdf8" stroke-width="2.5" stroke-opacity="0.85"/>
  <circle cx="32" cy="32" r="8" fill="#f5c451"/>
  <circle cx="32" cy="32" r="12" stroke="#f5c451" stroke-opacity="0.4" stroke-width="1.5"/>
  <path d="M32 8v9M32 47v9M8 32h9M47 32h9" stroke="#f8fafc" stroke-width="2.5" stroke-linecap="round"/>
</svg>
"""
    (PUBLIC_DIR / "favicon.svg").write_text(svg, encoding="utf-8")

    # Raster icons drawn at 512px then downscaled for crisp anti-aliasing
    size = 512
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=112, fill=(7, 10, 18, 255))
    draw.rounded_rectangle([14, 14, size - 15, size - 15], radius=100, outline=(56, 189, 248, 95), width=10)

    # Soft glow behind orb
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow)
    gdraw.ellipse([136, 136, 376, 376], fill=(56, 189, 248, 90))
    glow = glow.filter(ImageFilter.GaussianBlur(34))
    img = Image.alpha_composite(img, glow)

    draw = ImageDraw.Draw(img)
    cx = cy = size // 2
    r_outer = 148
    draw.ellipse([cx - r_outer, cy - r_outer, cx + r_outer, cy + r_outer], outline=(56, 189, 248, 230), width=20)
    r_mid = 94
    draw.ellipse([cx - r_mid, cy - r_mid, cx + r_mid, cy + r_mid], outline=(245, 196, 81, 135), width=10)
    r_core = 60
    draw.ellipse([cx - r_core, cy - r_core, cx + r_core, cy + r_core], fill=(245, 196, 81, 255))
    draw.ellipse([cx - 26, cy - 30, cx + 10, cy + 6], fill=(255, 251, 235, 220))

    # Crosshair ticks
    tick_color = (248, 250, 252, 245)
    draw.rounded_rectangle([cx - 10, 56, cx + 10, 138], radius=10, fill=tick_color)
    draw.rounded_rectangle([cx - 10, size - 138, cx + 10, size - 56], radius=10, fill=tick_color)
    draw.rounded_rectangle([56, cy - 10, 138, cy + 10], radius=10, fill=tick_color)
    draw.rounded_rectangle([size - 138, cy - 10, size - 56, cy + 10], radius=10, fill=tick_color)

    img.save(PUBLIC_DIR / "icon-512.png", "PNG", optimize=True)
    img.resize((192, 192), Image.Resampling.LANCZOS).save(PUBLIC_DIR / "icon-192.png", "PNG", optimize=True)
    img.resize((180, 180), Image.Resampling.LANCZOS).save(PUBLIC_DIR / "apple-touch-icon.png", "PNG", optimize=True)
    img.resize((32, 32), Image.Resampling.LANCZOS).save(PUBLIC_DIR / "favicon-32x32.png", "PNG", optimize=True)
    print("Generated favicon.svg, favicon-32x32.png, apple-touch-icon.png, icon-192.png, icon-512.png")


def make_og_image():
    W, H = 1200, 630
    bg_path = BG_DIR / "world-1.png"
    if not bg_path.exists():
        bg_path = BG_DIR / "world-1.webp"
    base = Image.open(bg_path).convert("RGBA")
    # Cover-crop to 1200x630
    scale = max(W / base.width, H / base.height)
    nw, nh = int(base.width * scale), int(base.height * scale)
    base = base.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - W) // 2
    top = (nh - H) // 2
    base = base.crop((left, top, left + W, top + H))

    # Smooth mature dark atmospheric gradient (zero hard band)
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    for y in range(H):
        t = y / H
        alpha = int(165 + 50 * (t ** 2) - 25 * (1 - abs(t - 0.42) * 2))
        od.line([(0, y), (W, y)], fill=(6, 9, 17, max(120, min(225, alpha))))
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([280, 95, 920, 495], fill=(56, 189, 248, 34))
    glow = glow.filter(ImageFilter.GaussianBlur(72))
    comp = Image.alpha_composite(base, overlay)
    comp = Image.alpha_composite(comp, glow)

    # Paste 2 subtle iconic orbs cleanly spaced outside the title text
    for fname, pos, sz, glow_col in [
        ("plasma-orb.png", (62, 232), 140, (56, 189, 248, 85)),
        ("nuclear-core.png", (W - 202, 232), 140, (245, 196, 81, 80)),
    ]:
        p = PROJ_DIR / fname
        if p.exists():
            orb = Image.open(p).convert("RGBA")
            orb.thumbnail((sz, sz), Image.Resampling.LANCZOS)
            og = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ogd = ImageDraw.Draw(og)
            ogd.ellipse([pos[0] - 12, pos[1] - 12, pos[0] + orb.width + 12, pos[1] + orb.height + 12], fill=glow_col)
            og = og.filter(ImageFilter.GaussianBlur(26))
            comp = Image.alpha_composite(comp, og)
            comp.alpha_composite(orb, pos)

    # Subtle alpha-blended outer hairline frame
    frame = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fd = ImageDraw.Draw(frame)
    fd.rounded_rectangle([24, 24, W - 24, H - 24], radius=16, outline=(255, 255, 255, 36), width=2)
    comp = Image.alpha_composite(comp, frame)

    draw = ImageDraw.Draw(comp)
    # Typography
    f_eyebrow = load_font(19, bold=True)
    f_title = load_font(74, bold=True)
    f_sub = load_font(26, bold=True)
    f_meta = load_font(20, bold=False)

    def draw_centered(y, text, font, fill, tracking=0):
        if tracking == 0:
            bbox = draw.textbbox((0, 0), text, font=font)
            tw = bbox[2] - bbox[0]
            draw.text(((W - tw) // 2, y), text, font=font, fill=fill)
        else:
            widths = [draw.textbbox((0, 0), ch, font=font)[2] for ch in text]
            total = sum(widths) + tracking * (len(text) - 1)
            x = (W - total) // 2
            for ch, cw in zip(text, widths):
                draw.text((x, y), ch, font=font, fill=fill)
                x += cw + tracking

    draw_centered(158, "10 SECTORS  ·  105 LEVELS  ·  FREE BROWSER GAME", f_eyebrow, (186, 230, 253, 215), tracking=3)
    draw_centered(228, "PROJECT CHAOS", f_title, (248, 250, 252, 255), tracking=6)
    draw_centered(342, "AIM. SHATTER. CHAIN REACT.", f_sub, (245, 196, 81, 245), tracking=4)

    # Clean CTA pill
    pill_w, pill_h = 264, 52
    px0 = (W - pill_w) // 2
    py0 = 426
    draw.rounded_rectangle([px0, py0, px0 + pill_w, py0 + pill_h], radius=12, fill=(248, 250, 252, 245))
    f_btn = load_font(20, bold=True)
    bt = "PLAY NOW FREE"
    bb = draw.textbbox((0, 0), bt, font=f_btn)
    draw.text(((W - (bb[2] - bb[0])) // 2, py0 + 14), bt, font=f_btn, fill=(7, 10, 18, 255))

    draw_centered(536, "shuu-game.vercel.app  ·  Developed by Shubham Verma", f_meta, (148, 163, 184, 210), tracking=1)

    rgb = comp.convert("RGB")
    rgb.save(PUBLIC_DIR / "og-image.jpg", "JPEG", quality=88, optimize=True)
    print(f"Generated og-image.jpg: {(PUBLIC_DIR / 'og-image.jpg').stat().st_size // 1024}KB")


def copy_real_screenshots():
    evidence = Path(r"C:\Users\91738\.gemini\antigravity\brain\f70defd9-333b-44e9-b018-9200429d4de1\browser_evidence\eddfb8f9-9b89-4346-a18f-09e9a9d02459")
    shots = {
        "final_step_24.png": "gameplay-hologram-court.webp",
        "final_step_36.png": "gameplay-arena-live.webp",
    }
    for src_name, dst_name in shots.items():
        src = evidence / src_name
        if src.exists():
            with Image.open(src) as img:
                img = img.convert("RGB")
                img.save(IMG_DIR / dst_name, "WEBP", quality=82, method=6)
                print(f"Screenshot {dst_name}: {(IMG_DIR / dst_name).stat().st_size // 1024}KB ({img.width}x{img.height})")


if __name__ == "__main__":
    optimize_backgrounds()
    make_sector_previews()
    make_icons()
    make_og_image()
    copy_real_screenshots()
