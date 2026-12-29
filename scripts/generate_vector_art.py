"""
NISHAANA X — High-Craft Supersampled 2D Cel-Shaded Asset Generator
Creates crisp anti-aliased RGBA PNG sprites (drawn at 3x supersampling then LANCZOS downsampled)
matching the dark navy-outlined vibrant sci-fi arcade aesthetic of our generated sprites.
"""
import math
import os
import random
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path("public/assets")
NAVY = (12, 18, 36, 255)

def hex_rgba(h: str, a: int = 255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

def new_canvas(size=576):
    return Image.new("RGBA", (size, size), (0, 0, 0, 0))

def finish(img: Image.Image, target=192) -> Image.Image:
    return img.resize((target, target), Image.Resampling.LANCZOS)

def save_sprite(img: Image.Image, rel_path: str, target=192):
    p = OUT / rel_path
    p.parent.mkdir(parents=True, exist_ok=True)
    finish(img, target).save(p, "PNG", optimize=True)
    print("Generated", p)

def add_glow_radial(img: Image.Image, cx, cy, r, color_rgb, max_alpha=180):
    arr = np.array(img, dtype=np.float32)
    h, w, _ = arr.shape
    y, x = np.ogrid[:h, :w]
    d = np.sqrt((x - cx) ** 2 + (y - cy) ** 2)
    mask = np.clip(1.0 - d / r, 0.0, 1.0) ** 2.2
    alpha = mask * (max_alpha / 255.0)
    rgb = np.array(color_rgb, dtype=np.float32)
    src_a = alpha[:, :, None]
    dst_a = arr[:, :, 3:4] / 255.0
    out_a = src_a + dst_a * (1.0 - src_a)
    safe_a = np.where(out_a > 1e-5, out_a, 1.0)
    out_rgb = (rgb * src_a + arr[:, :, :3] * dst_a * (1.0 - src_a)) / safe_a
    out = np.concatenate([np.clip(out_rgb, 0, 255), np.clip(out_a * 255, 0, 255)], axis=2).astype(np.uint8)
    return Image.fromarray(out, "RGBA")

def draw_visor_eyes(d: ImageDraw.ImageDraw, cx, cy, eye_col, pupil_col=(255, 255, 255, 255), angry=True, spread=66, w=58, h=42):
    # Sleek dark visor mask
    d.rounded_rectangle([cx - 128, cy - 52, cx + 128, cy + 54], radius=36, fill=(22, 32, 54, 255), outline=NAVY, width=14)
    d.rounded_rectangle([cx - 110, cy - 38, cx + 110, cy + 28], radius=24, fill=(36, 52, 82, 255))
    # Eyes
    for side in (-1, 1):
        ex = cx + side * spread
        if angry:
            pts = [
                (ex - side * (w * 0.65), cy - h * 0.25),
                (ex + side * (w * 0.72), cy - h * 0.65),
                (ex + side * (w * 0.62), cy + h * 0.5),
                (ex - side * (w * 0.62), cy + h * 0.55),
            ]
        else:
            pts = [
                (ex - w * 0.6, cy - h * 0.5),
                (ex + w * 0.6, cy - h * 0.5),
                (ex + w * 0.6, cy + h * 0.5),
                (ex - w * 0.6, cy + h * 0.5),
            ]
        d.polygon(pts, fill=eye_col, outline=NAVY)
        d.ellipse([ex - w * 0.34, cy - h * 0.28, ex + w * 0.34, cy + h * 0.28], fill=pupil_col)

# ---------- REMAINING 4 PROJECTILES ----------
def make_frost_bomb():
    img = new_canvas(576)
    d = ImageDraw.Draw(img)
    cx, cy = 288, 288
    # Crystalline ice spikes
    for ang_deg in range(0, 360, 45):
        a = math.radians(ang_deg)
        r_in, r_out = 170, 262
        da = 0.2
        pts = [
            (cx + math.cos(a - da) * r_in, cy + math.sin(a - da) * r_in),
            (cx + math.cos(a) * r_out, cy + math.sin(a) * r_out),
            (cx + math.cos(a + da) * r_in, cy + math.sin(a + da) * r_in),
        ]
        d.polygon(pts, fill=hex_rgba("#7dd3fc"), outline=NAVY)
        d.line(pts + [pts[0]], fill=NAVY, width=12)
        d.line([pts[1], (cx + math.cos(a) * r_in, cy + math.sin(a) * r_in)], fill=(255, 255, 255, 210), width=6)

    # Ice core body
    d.ellipse([cx - 188, cy - 188, cx + 188, cy + 188], fill=hex_rgba("#0ea5e9"), outline=NAVY, width=16)
    d.ellipse([cx - 166, cy - 166, cx + 150, cy + 148], fill=hex_rgba("#38bdf8"))
    # Faceted crystal shards inside
    d.polygon([(cx - 120, cy - 120), (cx - 20, cy - 150), (cx + 10, cy - 45), (cx - 95, cy - 20)], fill=hex_rgba("#bae6fd", 210))
    d.polygon([(cx + 30, cy + 40), (cx + 130, cy + 10), (cx + 105, cy + 120), (cx - 10, cy + 145)], fill=hex_rgba("#0284c7", 190))
    # Top/Bottom steel cryo caps
    d.pieslice([cx - 196, cy - 196, cx + 196, cy + 196], 222, 318, fill=hex_rgba("#e2e8f0"), outline=NAVY, width=14)
    d.pieslice([cx - 196, cy - 196, cx + 196, cy + 196], 42, 138, fill=hex_rgba("#94a3b8"), outline=NAVY, width=14)
    # Side cryo vents
    for s in (-1, 1):
        d.rounded_rectangle([cx + s * 174 - 28, cy - 48, cx + s * 174 + 28, cy + 48], radius=16, fill=hex_rgba("#cbd5e1"), outline=NAVY, width=12)
        d.rounded_rectangle([cx + s * 174 - 12, cy - 26, cx + s * 174 + 12, cy + 26], radius=6, fill=hex_rgba("#e0f2fe"))
    draw_visor_eyes(d, cx, cy + 4, hex_rgba("#e0f2fe"), (255, 255, 255, 255), angry=True)
    # Top-left shine
    d.arc([cx - 150, cy - 150, cx + 120, cy + 120], 200, 250, fill=(255, 255, 255, 220), width=14)
    save_sprite(img, "projectiles/frost-bomb.png", 192)

def make_sonic_blaster():
    img = new_canvas(576)
    d = ImageDraw.Draw(img)
    cx, cy = 288, 288
    # Top/Bottom acoustic louver fins
    for s in (-1, 1):
        d.polygon([(cx - 64, cy + s * 155), (cx + 64, cy + s * 155), (cx + 42, cy + s * 238), (cx - 42, cy + s * 238)], fill=hex_rgba("#475569"), outline=NAVY)
        d.line([(cx - 64, cy + s * 155), (cx - 42, cy + s * 238), (cx + 42, cy + s * 238), (cx + 64, cy + s * 155)], fill=NAVY, width=14)
    # Main charcoal chassis
    d.ellipse([cx - 190, cy - 190, cx + 190, cy + 190], fill=hex_rgba("#334155"), outline=NAVY, width=16)
    # Orange inner energy face
    d.ellipse([cx - 152, cy - 152, cx + 152, cy + 152], fill=hex_rgba("#f97316"), outline=NAVY, width=12)
    d.ellipse([cx - 118, cy - 118, cx + 118, cy + 118], fill=hex_rgba("#fb923c"))
    d.ellipse([cx - 86, cy - 86, cx + 86, cy + 86], fill=hex_rgba("#fef08a", 180))
    # Side subwoofer emitters
    for s in (-1, 1):
        ex = cx + s * 172
        d.ellipse([ex - 58, cy - 84, ex + 58, cy + 84], fill=hex_rgba("#1e293b"), outline=NAVY, width=14)
        d.ellipse([ex - 38, cy - 58, ex + 38, cy + 58], fill=hex_rgba("#f59e0b"), outline=NAVY, width=10)
        d.ellipse([ex - 18, cy - 30, ex + 18, cy + 30], fill=hex_rgba("#fef08a"))
    # Soundwave bands
    d.arc([cx - 135, cy - 135, cx + 135, cy + 135], 215, 325, fill=hex_rgba("#fef08a"), width=10)
    draw_visor_eyes(d, cx, cy + 4, hex_rgba("#fef08a"), (255, 255, 255, 255), angry=True)
    save_sprite(img, "projectiles/sonic-blaster.png", 192)

def make_drill_projectile():
    img = new_canvas(576)
    d = ImageDraw.Draw(img)
    cx, cy = 248, 288
    # Back thruster flame cone
    d.polygon([(52, cy - 42), (120, cy - 68), (120, cy + 68), (52, cy + 42), (24, cy)], fill=hex_rgba("#ef4444"), outline=NAVY)
    d.polygon([(70, cy - 26), (120, cy - 44), (120, cy + 44), (70, cy + 26)], fill=hex_rgba("#facc15"))
    # Front conical tungsten drill bit (pointing right)
    d.polygon([(cx + 85, cy - 118), (534, cy), (cx + 85, cy + 118)], fill=hex_rgba("#cbd5e1"), outline=NAVY)
    d.line([(cx + 85, cy - 118), (534, cy), (cx + 85, cy + 118), (cx + 85, cy - 118)], fill=NAVY, width=15)
    # Spiral gold drill grooves
    for gx, gh in [(355, 96), (402, 74), (446, 52), (484, 30)]:
        d.line([(gx - 12, cy - gh), (gx + 16, cy + gh)], fill=hex_rgba("#f59e0b"), width=18)
        d.line([(gx - 18, cy - gh), (gx + 10, cy + gh)], fill=NAVY, width=8)
    # Rugged amber/gunmetal hull
    d.ellipse([cx - 148, cy - 150, cx + 148, cy + 150], fill=hex_rgba("#d97706"), outline=NAVY, width=16)
    d.pieslice([cx - 148, cy - 150, cx + 148, cy + 150], 110, 250, fill=hex_rgba("#475569"), outline=NAVY, width=14)
    # Armor band
    d.rectangle([cx + 62, cy - 134, cx + 106, cy + 134], fill=hex_rgba("#f59e0b"), outline=NAVY, width=12)
    # Rivets
    for ry in (-90, -35, 35, 90):
        d.ellipse([cx + 76, cy + ry - 8, cx + 92, cy + ry + 8], fill=hex_rgba("#fef08a"))
    # Fierce visor eyes
    d.rounded_rectangle([cx - 72, cy - 52, cx + 52, cy + 52], radius=24, fill=(18, 24, 42, 255), outline=NAVY, width=12)
    d.polygon([(cx - 46, cy - 22), (cx + 30, cy - 36), (cx + 26, cy + 20), (cx - 42, cy + 22)], fill=hex_rgba("#facc15"))
    d.ellipse([cx - 16, cy - 16, cx + 18, cy + 14], fill=(255, 255, 255, 255))
    save_sprite(img, "projectiles/drill-projectile.png", 192)

def make_blackhole_core():
    img = new_canvas(576)
    d = ImageDraw.Draw(img)
    cx, cy = 288, 288
    # Accretion disk ring behind
    d.ellipse([cx - 252, cy - 82, cx + 252, cy + 82], fill=None, outline=hex_rgba("#c084fc"), width=28)
    d.ellipse([cx - 252, cy - 82, cx + 252, cy + 82], fill=None, outline=hex_rgba("#f43f5e"), width=12)
    # Dark obsidian void sphere
    d.ellipse([cx - 178, cy - 178, cx + 178, cy + 178], fill=hex_rgba("#0c0318"), outline=NAVY, width=16)
    d.ellipse([cx - 168, cy - 168, cx + 168, cy + 168], fill=None, outline=hex_rgba("#a855f7"), width=18)
    d.ellipse([cx - 134, cy - 134, cx + 134, cy + 134], fill=None, outline=hex_rgba("#f43f5e", 190), width=10)
    # Containment claws
    for a_deg in (40, 140, 220, 320):
        a = math.radians(a_deg)
        px, py = cx + math.cos(a) * 182, cy + math.sin(a) * 182
        d.ellipse([px - 28, py - 28, px + 28, py + 28], fill=hex_rgba("#64748b"), outline=NAVY, width=12)
        d.ellipse([px - 12, py - 12, px + 12, py + 12], fill=hex_rgba("#e879f9"))
    # Front accretion arc
    d.arc([cx - 252, cy - 82, cx + 252, cy + 82], 10, 170, fill=hex_rgba("#e879f9"), width=22)
    d.arc([cx - 252, cy - 82, cx + 252, cy + 82], 15, 165, fill=(255, 255, 255, 220), width=6)
    # Menacing slit eyes
    for s in (-1, 1):
        ex = cx + s * 62
        d.polygon([
            (ex - s * 42, cy - 14),
            (ex + s * 46, cy - 36),
            (ex + s * 36, cy + 20),
            (ex - s * 38, cy + 26),
        ], fill=hex_rgba("#f472b6"))
        d.ellipse([ex - 16, cy - 12, ex + 16, cy + 12], fill=(255, 255, 255, 255))
    save_sprite(img, "projectiles/black-hole-core.png", 192)

# ---------- 10 ENEMY TYPES ----------
def draw_enemy_base(color_main, color_dark, eye_col, shape="bot", extra=None, target=192):
    img = new_canvas(576)
    d = ImageDraw.Draw(img)
    cx, cy = 288, 300

    if shape == "drone":
        # Rotor wings
        for s in (-1, 1):
            d.rounded_rectangle([cx + s * 170 - 80, cy - 92, cx + s * 170 + 80, cy - 58], radius=16, fill=hex_rgba("#cbd5e1"), outline=NAVY, width=12)
            d.ellipse([cx + s * 170 - 52, cy - 122, cx + s * 170 + 52, cy - 92], fill=hex_rgba("#38bdf8", 200))
            d.line([(cx + s * 120, cy - 20), (cx + s * 170, cy - 68)], fill=NAVY, width=16)
        d.ellipse([cx - 156, cy - 110, cx + 156, cy + 126], fill=hex_rgba(color_main), outline=NAVY, width=16)
        d.pieslice([cx - 156, cy - 110, cx + 156, cy + 126], 0, 180, fill=hex_rgba(color_dark))
        d.ellipse([cx - 156, cy - 110, cx + 156, cy + 126], fill=None, outline=NAVY, width=16)
    elif shape == "titan":
        # Massive shoulder pauldrons
        for s in (-1, 1):
            d.rounded_rectangle([cx + s * 182 - 74, cy - 135, cx + s * 182 + 74, cy + 45], radius=34, fill=hex_rgba(color_dark), outline=NAVY, width=16)
            d.rounded_rectangle([cx + s * 182 - 52, cy - 112, cx + s * 182 + 52, cy - 62], radius=14, fill=hex_rgba("#facc15"))
        # Horns
        for s in (-1, 1):
            d.polygon([(cx + s * 78, cy - 155), (cx + s * 128, cy - 245), (cx + s * 145, cy - 135)], fill=hex_rgba("#94a3b8"), outline=NAVY)
            d.line([(cx + s * 78, cy - 155), (cx + s * 128, cy - 245), (cx + s * 145, cy - 135)], fill=NAVY, width=14)
        d.rounded_rectangle([cx - 180, cy - 170, cx + 180, cy + 178], radius=68, fill=hex_rgba(color_main), outline=NAVY, width=18)
        d.rounded_rectangle([cx - 148, cy + 46, cx + 148, cy + 148], radius=24, fill=hex_rgba(color_dark), outline=NAVY, width=12)
        # Grill teeth
        for tx in range(cx - 108, cx + 109, 44):
            d.line([(tx, cy + 56), (tx, cy + 138)], fill=NAVY, width=12)
    elif shape == "boss":
        # Royal cyber crown / horns
        for ox, oy in [(-150, -225), (-72, -195), (0, -256), (72, -195), (150, -225)]:
            d.polygon([(cx + ox - 32, cy - 125), (cx + ox, cy + oy), (cx + ox + 32, cy - 125)], fill=hex_rgba("#facc15"), outline=NAVY)
            d.line([(cx + ox - 32, cy - 125), (cx + ox, cy + oy), (cx + ox + 32, cy - 125)], fill=NAVY, width=14)
        # Armored chassis
        for s in (-1, 1):
            d.rounded_rectangle([cx + s * 192 - 70, cy - 120, cx + s * 192 + 70, cy + 95], radius=32, fill=hex_rgba("#334155"), outline=NAVY, width=16)
            d.ellipse([cx + s * 192 - 28, cy - 42, cx + s * 192 + 28, cy + 14], fill=hex_rgba("#ef4444"))
        d.rounded_rectangle([cx - 186, cy - 160, cx + 186, cy + 180], radius=72, fill=hex_rgba(color_main), outline=NAVY, width=18)
        d.pieslice([cx - 186, cy - 160, cx + 186, cy + 180], 18, 162, fill=hex_rgba(color_dark))
        d.rounded_rectangle([cx - 186, cy - 160, cx + 186, cy + 180], radius=72, fill=None, outline=NAVY, width=18)
        # Glowing core chest emblem
        d.polygon([(cx, cy + 72), (cx + 42, cy + 112), (cx, cy + 152), (cx - 42, cy + 112)], fill=hex_rgba("#facc15"), outline=NAVY)
        d.line([(cx, cy + 72), (cx + 42, cy + 112), (cx, cy + 152), (cx - 42, cy + 112), (cx, cy + 72)], fill=NAVY, width=10)
    elif shape == "ice":
        for a_deg in (200, 240, 270, 300, 340):
            a = math.radians(a_deg)
            pts = [
                (cx + math.cos(a - 0.18) * 145, cy + math.sin(a - 0.18) * 145),
                (cx + math.cos(a) * 245, cy + math.sin(a) * 245),
                (cx + math.cos(a + 0.18) * 145, cy + math.sin(a + 0.18) * 145),
            ]
            d.polygon(pts, fill=hex_rgba("#bae6fd"), outline=NAVY)
            d.line(pts + [pts[0]], fill=NAVY, width=13)
        d.rounded_rectangle([cx - 166, cy - 155, cx + 166, cy + 168], radius=54, fill=hex_rgba(color_main), outline=NAVY, width=16)
        d.polygon([(cx - 120, cy - 110), (cx - 20, cy - 135), (cx + 20, cy - 45), (cx - 95, cy - 20)], fill=hex_rgba("#e0f2fe", 180))
    else:
        # Antenna / ears
        d.line([(cx, cy - 150), (cx, cy - 220)], fill=NAVY, width=16)
        d.ellipse([cx - 28, cy - 252, cx + 28, cy - 196], fill=hex_rgba(eye_col), outline=NAVY, width=12)
        for s in (-1, 1):
            d.rounded_rectangle([cx + s * 172 - 28, cy - 48, cx + s * 172 + 28, cy + 56], radius=18, fill=hex_rgba(color_dark), outline=NAVY, width=14)
        # Main rounded boxy bot head
        d.rounded_rectangle([cx - 170, cy - 156, cx + 170, cy + 168], radius=76, fill=hex_rgba(color_main), outline=NAVY, width=16)
        d.rounded_rectangle([cx - 146, cy + 62, cx + 146, cy + 148], radius=34, fill=hex_rgba(color_dark))
        # Subtle cheek highlight
        d.arc([cx - 135, cy - 135, cx + 80, cy + 60], 195, 255, fill=(255, 255, 255, 190), width=14)

    # Extra props
    if extra == "shield":
        d.rounded_rectangle([cx - 238, cy - 120, cx - 152, cy + 135], radius=34, fill=hex_rgba("#38bdf8", 220), outline=NAVY, width=14)
        d.rounded_rectangle([cx - 218, cy - 92, cx - 172, cy + 95], radius=18, fill=hex_rgba("#bae6fd", 200))
    elif extra == "hazard":
        d.rounded_rectangle([cx - 108, cy + 72, cx + 108, cy + 132], radius=14, fill=hex_rgba("#facc15"), outline=NAVY, width=10)
        for sx in range(cx - 88, cx + 80, 38):
            d.polygon([(sx, cy + 128), (sx + 18, cy + 76), (sx + 34, cy + 76), (sx + 16, cy + 128)], fill=NAVY)
    elif extra == "magnet":
        for s in (-1, 1):
            col = "#ef4444" if s == -1 else "#38bdf8"
            d.rounded_rectangle([cx + s * 176 - 26, cy - 115, cx + s * 176 + 26, cy - 45], radius=10, fill=hex_rgba(col), outline=NAVY, width=10)
    elif extra == "ghost":
        # Wavy ghost bottom
        d.polygon([(cx - 160, cy + 90), (cx - 105, cy + 195), (cx - 35, cy + 130), (cx + 35, cy + 195), (cx + 105, cy + 130), (cx + 160, cy + 195), (cx + 160, cy + 80)], fill=hex_rgba(color_main), outline=NAVY)

    draw_visor_eyes(d, cx, cy - 22, hex_rgba(eye_col), (255, 255, 255, 255), angry=(shape in ("boss", "titan") or extra in ("hazard", "shield")))

    # Mouth smirk / grill for non-titan
    if shape not in ("titan", "boss"):
        d.rounded_rectangle([cx - 62, cy + 68, cx + 62, cy + 106], radius=14, fill=(18, 28, 48, 255), outline=NAVY, width=8)
        for mx in range(cx - 38, cx + 39, 26):
            d.line([(mx, cy + 74), (mx, cy + 100)], fill=hex_rgba(eye_col), width=6)

    save_sprite(img, f"enemies/{extra if extra in ('shield',) else ''}" if False else f"enemies/{shape}.png", target)

def make_all_enemies():
    specs = [
        ("robo-bot.png", "#22c55e", "#15803d", "#fef08a", "bot", None, 192),
        ("iron-guard.png", "#94a3b8", "#475569", "#fb923c", "bot", None, 192),
        ("shield-bot.png", "#0ea5e9", "#0369a1", "#e0f2fe", "bot", "shield", 192),
        ("flying-drone.png", "#ec4899", "#9d174d", "#fef08a", "drone", None, 192),
        ("explosive-bot.png", "#f97316", "#c2410c", "#fef08a", "bot", "hazard", 192),
        ("invisible-bot.png", "#a855f7", "#6b21a8", "#f0abfc", "bot", "ghost", 192),
        ("heavy-titan.png", "#dc2626", "#7f1d1d", "#facc15", "titan", None, 224),
        ("magnetic-bot.png", "#6366f1", "#3730a3", "#34d399", "bot", "magnet", 192),
        ("ice-guardian.png", "#38bdf8", "#0284c7", "#e0f2fe", "ice", None, 192),
        ("boss-commander.png", "#7c3aed", "#3b0764", "#facc15", "boss", None, 256),
    ]
    for fname, cm, cd, ec, shp, ex, sz in specs:
        img = new_canvas(576)
        d = ImageDraw.Draw(img)
        cx, cy = 288, 300
        if shp == "drone":
            for s in (-1, 1):
                d.rounded_rectangle([cx + s * 165 - 78, cy - 92, cx + s * 165 + 78, cy - 58], radius=16, fill=hex_rgba("#cbd5e1"), outline=NAVY, width=12)
                d.ellipse([cx + s * 165 - 52, cy - 122, cx + s * 165 + 52, cy - 92], fill=hex_rgba("#38bdf8", 210))
                d.line([(cx + s * 115, cy - 18), (cx + s * 165, cy - 68)], fill=NAVY, width=16)
            d.ellipse([cx - 154, cy - 108, cx + 154, cy + 124], fill=hex_rgba(cm), outline=NAVY, width=16)
            d.pieslice([cx - 154, cy - 108, cx + 154, cy + 124], 0, 180, fill=hex_rgba(cd))
            d.ellipse([cx - 154, cy - 108, cx + 154, cy + 124], fill=None, outline=NAVY, width=16)
        elif shp == "titan":
            for s in (-1, 1):
                d.rounded_rectangle([cx + s * 182 - 74, cy - 135, cx + s * 182 + 74, cy + 50], radius=34, fill=hex_rgba(cd), outline=NAVY, width=16)
                d.rounded_rectangle([cx + s * 182 - 50, cy - 110, cx + s * 182 + 50, cy - 64], radius=14, fill=hex_rgba("#facc15"))
                d.polygon([(cx + s * 78, cy - 155), (cx + s * 128, cy - 245), (cx + s * 145, cy - 135)], fill=hex_rgba("#94a3b8"), outline=NAVY)
                d.line([(cx + s * 78, cy - 155), (cx + s * 128, cy - 245), (cx + s * 145, cy - 135)], fill=NAVY, width=14)
            d.rounded_rectangle([cx - 178, cy - 168, cx + 178, cy + 178], radius=68, fill=hex_rgba(cm), outline=NAVY, width=18)
            d.rounded_rectangle([cx - 146, cy + 46, cx + 146, cy + 148], radius=24, fill=hex_rgba(cd), outline=NAVY, width=12)
            for tx in range(cx - 108, cx + 109, 44):
                d.line([(tx, cy + 56), (tx, cy + 138)], fill=NAVY, width=12)
        elif shp == "boss":
            for ox, oy in [(-148, -225), (-72, -195), (0, -256), (72, -195), (148, -225)]:
                d.polygon([(cx + ox - 32, cy - 125), (cx + ox, cy + oy), (cx + ox + 32, cy - 125)], fill=hex_rgba("#facc15"), outline=NAVY)
                d.line([(cx + ox - 32, cy - 125), (cx + ox, cy + oy), (cx + ox + 32, cy - 125)], fill=NAVY, width=14)
            for s in (-1, 1):
                d.rounded_rectangle([cx + s * 192 - 70, cy - 120, cx + s * 192 + 70, cy + 95], radius=32, fill=hex_rgba("#334155"), outline=NAVY, width=16)
                d.ellipse([cx + s * 192 - 28, cy - 42, cx + s * 192 + 28, cy + 14], fill=hex_rgba("#ef4444"))
            d.rounded_rectangle([cx - 186, cy - 160, cx + 186, cy + 180], radius=72, fill=hex_rgba(cm), outline=NAVY, width=18)
            d.pieslice([cx - 186, cy - 160, cx + 186, cy + 180], 18, 162, fill=hex_rgba(cd))
            d.rounded_rectangle([cx - 186, cy - 160, cx + 186, cy + 180], radius=72, fill=None, outline=NAVY, width=18)
            d.polygon([(cx, cy + 72), (cx + 42, cy + 112), (cx, cy + 152), (cx - 42, cy + 112)], fill=hex_rgba("#facc15"), outline=NAVY)
            d.line([(cx, cy + 72), (cx + 42, cy + 112), (cx, cy + 152), (cx - 42, cy + 112), (cx, cy + 72)], fill=NAVY, width=10)
        elif shp == "ice":
            for a_deg in (200, 240, 270, 300, 340):
                a = math.radians(a_deg)
                pts = [
                    (cx + math.cos(a - 0.18) * 145, cy + math.sin(a - 0.18) * 145),
                    (cx + math.cos(a) * 245, cy + math.sin(a) * 245),
                    (cx + math.cos(a + 0.18) * 145, cy + math.sin(a + 0.18) * 145),
                ]
                d.polygon(pts, fill=hex_rgba("#bae6fd"), outline=NAVY)
                d.line(pts + [pts[0]], fill=NAVY, width=13)
            d.rounded_rectangle([cx - 166, cy - 155, cx + 166, cy + 168], radius=54, fill=hex_rgba(cm), outline=NAVY, width=16)
            d.polygon([(cx - 120, cy - 110), (cx - 20, cy - 135), (cx + 20, cy - 45), (cx - 95, cy - 20)], fill=hex_rgba("#e0f2fe", 180))
        else:
            d.line([(cx, cy - 150), (cx, cy - 220)], fill=NAVY, width=16)
            d.ellipse([cx - 28, cy - 252, cx + 28, cy - 196], fill=hex_rgba(ec), outline=NAVY, width=12)
            for s in (-1, 1):
                d.rounded_rectangle([cx + s * 172 - 28, cy - 48, cx + s * 172 + 28, cy + 56], radius=18, fill=hex_rgba(cd), outline=NAVY, width=14)
            d.rounded_rectangle([cx - 170, cy - 156, cx + 170, cy + 168], radius=76, fill=hex_rgba(cm), outline=NAVY, width=16)
            d.rounded_rectangle([cx - 146, cy + 62, cx + 146, cy + 148], radius=34, fill=hex_rgba(cd))
            d.arc([cx - 135, cy - 135, cx + 80, cy + 60], 195, 255, fill=(255, 255, 255, 190), width=14)

        if ex == "shield":
            d.rounded_rectangle([cx - 242, cy - 122, cx - 154, cy + 135], radius=34, fill=hex_rgba("#38bdf8", 230), outline=NAVY, width=14)
            d.rounded_rectangle([cx - 222, cy - 92, cx - 174, cy + 95], radius=18, fill=hex_rgba("#bae6fd", 210))
        elif ex == "hazard":
            d.rounded_rectangle([cx - 108, cy + 72, cx + 108, cy + 132], radius=14, fill=hex_rgba("#facc15"), outline=NAVY, width=10)
            for sx in range(cx - 88, cx + 80, 38):
                d.polygon([(sx, cy + 128), (sx + 18, cy + 76), (sx + 34, cy + 76), (sx + 16, cy + 128)], fill=NAVY)
        elif ex == "magnet":
            for s in (-1, 1):
                col = "#ef4444" if s == -1 else "#38bdf8"
                d.rounded_rectangle([cx + s * 176 - 26, cy - 118, cx + s * 176 + 26, cy - 42], radius=10, fill=hex_rgba(col), outline=NAVY, width=10)
        elif ex == "ghost":
            d.polygon([(cx - 165, cy + 95), (cx - 108, cy + 195), (cx - 35, cy + 132), (cx + 35, cy + 195), (cx + 108, cy + 132), (cx + 165, cy + 195), (cx + 165, cy + 80)], fill=hex_rgba(cm), outline=NAVY)

        draw_visor_eyes(d, cx, cy - 22, hex_rgba(ec), (255, 255, 255, 255), angry=(shp in ("boss", "titan") or ex in ("hazard", "shield")))
        if shp not in ("titan", "boss"):
            d.rounded_rectangle([cx - 62, cy + 68, cx + 62, cy + 106], radius=14, fill=(18, 28, 48, 255), outline=NAVY, width=8)
            for mx in range(cx - 38, cx + 39, 26):
                d.line([(mx, cy + 74), (mx, cy + 100)], fill=hex_rgba(ec), width=6)

        save_sprite(img, f"enemies/{fname}", sz)

# ---------- 8 MATERIAL BLOCKS ----------
def make_blocks():
    # Wood
    img = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([6, 6, 378, 378], radius=22, fill=hex_rgba("#b8733e"), outline=NAVY, width=14)
    d.rounded_rectangle([24, 24, 360, 360], radius=12, fill=hex_rgba("#d49257"))
    for y in (84, 156, 228, 300):
        d.line([(24, y), (360, y)], fill=hex_rgba("#7c431f"), width=8)
    d.line([(24, 24), (360, 24)], fill=(255, 238, 210, 140), width=10)
    for rx, ry in [(44, 44), (340, 44), (44, 340), (340, 340)]:
        d.ellipse([rx - 10, ry - 10, rx + 10, ry + 10], fill=hex_rgba("#5b3117"), outline=NAVY, width=4)
    save_sprite(img, "blocks/wood.png", 160)

    # Glass
    img = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([6, 6, 378, 378], radius=20, fill=hex_rgba("#38bdf8", 175), outline=hex_rgba("#0284c7", 240), width=14)
    d.rounded_rectangle([26, 26, 358, 358], radius=10, fill=hex_rgba("#7dd3fc", 150), outline=(255, 255, 255, 200), width=6)
    d.polygon([(52, 320), (310, 52), (345, 52), (88, 320)], fill=(255, 255, 255, 115))
    d.polygon([(140, 320), (345, 120), (345, 155), (175, 320)], fill=(255, 255, 255, 80))
    save_sprite(img, "blocks/glass.png", 160)

    # Metal
    img = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([6, 6, 378, 378], radius=22, fill=hex_rgba("#475569"), outline=NAVY, width=14)
    d.rounded_rectangle([26, 26, 358, 358], radius=12, fill=hex_rgba("#94a3b8"))
    d.rounded_rectangle([54, 54, 330, 330], radius=8, fill=hex_rgba("#64748b"), outline=hex_rgba("#cbd5e1"), width=6)
    d.line([(54, 54), (330, 330)], fill=hex_rgba("#334155"), width=10)
    d.line([(330, 54), (54, 330)], fill=hex_rgba("#334155"), width=10)
    for rx, ry in [(44, 44), (340, 44), (44, 340), (340, 340), (192, 44), (192, 340)]:
        d.ellipse([rx - 12, ry - 12, rx + 12, ry + 12], fill=hex_rgba("#e2e8f0"), outline=NAVY, width=5)
    save_sprite(img, "blocks/metal.png", 160)

    # Stone
    img = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([6, 6, 378, 378], radius=18, fill=hex_rgba("#334155"), outline=NAVY, width=14)
    d.rounded_rectangle([22, 22, 362, 362], radius=10, fill=hex_rgba("#64748b"))
    d.polygon([(38, 38), (190, 38), (155, 165), (38, 195)], fill=hex_rgba("#94a3b8", 160))
    d.polygon([(205, 195), (346, 175), (346, 346), (185, 346)], fill=hex_rgba("#475569", 180))
    d.line([(45, 198), (160, 168), (225, 220), (338, 178)], fill=hex_rgba("#1e293b"), width=8)
    save_sprite(img, "blocks/stone.png", 160)

    # Crystal
    img = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([6, 6, 378, 378], radius=24, fill=hex_rgba("#7e22ce", 220), outline=NAVY, width=14)
    d.polygon([(192, 28), (354, 130), (308, 352), (76, 352), (30, 130)], fill=hex_rgba("#c084fc"))
    d.polygon([(192, 28), (354, 130), (192, 185)], fill=hex_rgba("#e9d5ff", 220))
    d.polygon([(192, 28), (30, 130), (192, 185)], fill=hex_rgba("#a855f7"))
    d.polygon([(192, 185), (308, 352), (76, 352)], fill=hex_rgba("#9333ea"))
    d.line([(192, 28), (192, 185), (308, 352)], fill=(255, 255, 255, 190), width=7)
    save_sprite(img, "blocks/crystal.png", 160)

    # Energy
    img = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([6, 6, 378, 378], radius=22, fill=hex_rgba("#0284c7", 215), outline=hex_rgba("#00f0ff"), width=14)
    d.rounded_rectangle([32, 32, 352, 352], radius=14, fill=hex_rgba("#0ea5e9", 180), outline=(255, 255, 255, 210), width=6)
    for y in range(74, 330, 52):
        d.line([(46, y), (338, y)], fill=hex_rgba("#67e8f9", 210), width=10)
    d.ellipse([136, 136, 248, 248], fill=hex_rgba("#e0f2fe", 210), outline=hex_rgba("#00f0ff"), width=10)
    save_sprite(img, "blocks/energy.png", 160)

    # Reinforced Alloy
    img = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([6, 6, 378, 378], radius=20, fill=hex_rgba("#1e293b"), outline=NAVY, width=14)
    d.rounded_rectangle([28, 28, 356, 356], radius=12, fill=hex_rgba("#334155"))
    # Yellow hazard diagonal trim
    d.rounded_rectangle([28, 28, 356, 84], radius=6, fill=hex_rgba("#f59e0b"))
    for sx in range(28, 360, 44):
        d.polygon([(sx, 84), (sx + 22, 28), (sx + 42, 28), (sx + 20, 84)], fill=hex_rgba("#1e293b"))
    d.rounded_rectangle([68, 118, 316, 316], radius=12, fill=hex_rgba("#475569"), outline=hex_rgba("#94a3b8"), width=8)
    for rx, ry in [(92, 142), (292, 142), (92, 292), (292, 292)]:
        d.ellipse([rx - 14, ry - 14, rx + 14, ry + 14], fill=hex_rgba("#facc15"), outline=NAVY, width=5)
    save_sprite(img, "blocks/alloy.png", 160)

    # Explosive Barrel
    img = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([38, 14, 346, 370], radius=52, fill=hex_rgba("#dc2626"), outline=NAVY, width=16)
    d.rounded_rectangle([54, 72, 330, 122], radius=14, fill=hex_rgba("#facc15"), outline=NAVY, width=10)
    d.rounded_rectangle([54, 262, 330, 312], radius=14, fill=hex_rgba("#facc15"), outline=NAVY, width=10)
    # Central flame/warning diamond
    d.polygon([(192, 134), (254, 192), (192, 250), (130, 192)], fill=hex_rgba("#fef08a"), outline=NAVY)
    d.line([(192, 134), (254, 192), (192, 250), (130, 192), (192, 134)], fill=NAVY, width=10)
    d.ellipse([172, 172, 212, 212], fill=hex_rgba("#ef4444"))
    d.line([(80, 38), (80, 348)], fill=(255, 255, 255, 110), width=14)
    save_sprite(img, "blocks/barrel.png", 160)

# ---------- LAUNCHER SPRITE ----------
def make_launcher():
    img = new_canvas(576)
    d = ImageDraw.Draw(img)
    # Heavy sci-fi pedestal base
    d.polygon([(118, 520), (458, 520), (420, 424), (156, 424)], fill=hex_rgba("#1e293b"), outline=NAVY)
    d.line([(118, 520), (458, 520), (420, 424), (156, 424), (118, 520)], fill=NAVY, width=16)
    d.rounded_rectangle([180, 444, 396, 486], radius=12, fill=hex_rgba("#0ea5e9"), outline=NAVY, width=10)
    # Twin sleek energy launcher prongs
    d.polygon([(205, 434), (158, 128), (222, 128), (272, 434)], fill=hex_rgba("#475569"), outline=NAVY)
    d.line([(205, 434), (158, 128), (222, 128), (272, 434)], fill=NAVY, width=16)
    d.polygon([(371, 434), (418, 128), (354, 128), (304, 434)], fill=hex_rgba("#334155"), outline=NAVY)
    d.line([(371, 434), (418, 128), (354, 128), (304, 434)], fill=NAVY, width=16)
    # Neon conduits
    d.line([(194, 152), (236, 412)], fill=hex_rgba("#00f0ff"), width=14)
    d.line([(382, 152), (340, 412)], fill=hex_rgba("#00f0ff"), width=14)
    # Emitter orbs at tips
    for ex in (190, 386):
        d.ellipse([ex - 42, 92, ex + 42, 176], fill=hex_rgba("#0f172a"), outline=NAVY, width=14)
        d.ellipse([ex - 26, 108, ex + 26, 160], fill=hex_rgba("#00f0ff"))
        d.ellipse([ex - 12, 118, ex + 6, 136], fill=(255, 255, 255, 240))
    save_sprite(img, "launcher/launcher-base.png", 256)

# ---------- BACKGROUNDS FOR WORLDS 3-10 ----------
def make_bg(world_id: int, sky_top: str, sky_bot: str, horizon: str, accent: str, motif: str):
    w, h = 1600, 900
    rand = random.Random(world_id * 997)
    arr = np.zeros((h, w, 3), dtype=np.float32)
    c1 = np.array(hex_rgba(sky_top)[:3], dtype=np.float32)
    c2 = np.array(hex_rgba(sky_bot)[:3], dtype=np.float32)
    for y in range(h):
        t = y / (h - 1)
        arr[y, :, :] = c1 * (1 - t) + c2 * t
    img = Image.fromarray(arr.astype(np.uint8), "RGB")
    d = ImageDraw.Draw(img, "RGBA")

    acc = hex_rgba(accent)
    hor = hex_rgba(horizon)

    # Stars
    for _ in range(110):
        sx, sy = rand.randint(0, w), rand.randint(0, 560)
        sr = rand.randint(1, 3)
        d.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=(255, 255, 255, rand.randint(90, 220)))

    # Giant planet or celestial orb
    px, py, pr = rand.randint(1060, 1340), rand.randint(150, 260), rand.randint(115, 165)
    d.ellipse([px - pr - 35, py - pr - 35, px + pr + 35, py + pr + 35], fill=(acc[0], acc[1], acc[2], 32))
    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(hor[0], hor[1], hor[2], 190))
    d.arc([px - pr * 1.65, py - pr * 0.35, px + pr * 1.65, py + pr * 0.35], 0, 360, fill=(acc[0], acc[1], acc[2], 125), width=12)

    # Far mountain/city silhouette layer
    pts = [(0, h)]
    for x in range(0, w + 80, 80):
        if motif in ("city", "industrial", "final"):
            bh = rand.randint(250, 510)
            pts.extend([(x, bh), (x + 76, bh)])
        else:
            bh = rand.randint(360, 540)
            pts.append((x, bh))
    pts.append((w, h))
    d.polygon(pts, fill=(hor[0] // 2, hor[1] // 2, hor[2] // 2, 185))

    # Glowing architectural accents / motif details
    if motif in ("city", "industrial", "final"):
        for x in range(40, w, 120):
            tw = rand.randint(46, 86)
            th = rand.randint(180, 420)
            ty = 780 - th
            d.rectangle([x, ty, x + tw, 780], fill=(16, 22, 42, 225))
            d.rectangle([x, ty, x + tw, ty + 6], fill=(acc[0], acc[1], acc[2], 200))
            for wy in range(ty + 24, 740, 28):
                for wx in range(x + 10, x + tw - 10, 20):
                    if rand.random() > 0.45:
                        d.rectangle([wx, wy, wx + 8, wy + 12], fill=(acc[0], acc[1], acc[2], rand.randint(80, 190)))
    elif motif == "ice":
        for _ in range(14):
            cx = rand.randint(0, w)
            cw = rand.randint(90, 200)
            ch = rand.randint(220, 460)
            d.polygon([(cx - cw // 2, 780), (cx, 780 - ch), (cx + cw // 2, 780)], fill=(186, 230, 253, 85))
            d.polygon([(cx, 780 - ch), (cx + cw // 4, 780), (cx - cw // 8, 780)], fill=(224, 242, 254, 110))
    elif motif == "lava":
        for _ in range(7):
            cx = rand.randint(80, w - 80)
            cw = rand.randint(180, 320)
            ch = rand.randint(220, 390)
            d.polygon([(cx - cw // 2, 780), (cx - 28, 780 - ch), (cx + 28, 780 - ch), (cx + cw // 2, 780)], fill=(36, 14, 14, 235))
            d.polygon([(cx - 18, 780 - ch), (cx + 18, 780 - ch), (cx + 6, 780 - ch + 85), (cx - 6, 780 - ch + 65)], fill=(255, 115, 24, 200))
    elif motif == "void":
        for r in (220, 330, 440):
            d.ellipse([w // 2 - r, 410 - r // 2, w // 2 + r, 410 + r // 2], outline=(acc[0], acc[1], acc[2], 70), width=4)
    elif motif == "mag":
        for i in range(6):
            lx = 160 + i * 260
            d.polygon([(lx - 18, 780), (lx, 420), (lx + 18, 780)], fill=(22, 28, 60, 235))
            d.ellipse([lx - 26, 405, lx + 26, 455], outline=(acc[0], acc[1], acc[2], 180), width=5)

    # Misty horizon glow band
    for y_off, alpha in [(740, 50), (700, 34), (650, 20)]:
        d.rectangle([0, y_off, w, 785], fill=(acc[0], acc[1], acc[2], alpha))

    # Slight soft blur for parallax background depth
    img = img.filter(ImageFilter.GaussianBlur(radius=0.8))
    p = OUT / f"backgrounds/world-{world_id}.png"
    p.parent.mkdir(parents=True, exist_ok=True)
    img.save(p, "PNG", optimize=True)
    print("Generated", p)

if __name__ == "__main__":
    make_frost_bomb()
    make_sonic_blaster()
    make_drill_projectile()
    make_blackhole_core()
    make_all_enemies()
    make_blocks()
    make_launcher()
    make_bg(3, "#1c120d", "#431f10", "#7c2d12", "#f59e0b", "industrial")
    make_bg(4, "#061b33", "#123f63", "#38bdf8", "#bae6fd", "ice")
    make_bg(5, "#0d1033", "#1e1b4b", "#4f46e5", "#34d399", "mag")
    make_bg(6, "#1f0805", "#4c1208", "#9a3412", "#fb923c", "lava")
    make_bg(7, "#110726", "#2e1065", "#9d174d", "#06b6d4", "city")
    make_bg(8, "#051f1c", "#0f3d38", "#0d9488", "#34d399", "mag")
    make_bg(9, "#0c0318", "#22073c", "#581c87", "#f43f5e", "void")
    make_bg(10, "#10081c", "#2d1236", "#7c2d12", "#facc15", "final")
