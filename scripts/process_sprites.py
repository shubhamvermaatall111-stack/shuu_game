"""
NISHAANA X Sprite Processing Pipeline
Converts generated raw PNGs into crisp, tightly-cropped, alpha-transparent game sprites
using border-connected flood fill + anti-aliased edge cleanup.
Also supports slicing horizontal/grid sprite sheets and resizing backgrounds.
"""
import sys
import os
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

def remove_background_floodfill(img: Image.Image, tol: int = 38, soft: int = 24, bg_color=None) -> Image.Image:
    """Remove exterior background connected to image borders using BFS flood-fill."""
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.int16)
    h, w, _ = arr.shape

    if bg_color is None:
        # Estimate background color from corner pixels
        corners = np.array([
            arr[0, 0, :3], arr[0, w - 1, :3],
            arr[h - 1, 0, :3], arr[h - 1, w - 1, :3],
            arr[0, w // 2, :3], arr[h - 1, w // 2, :3],
            arr[h // 2, 0, :3], arr[h // 2, w - 1, :3],
        ])
        bg = np.median(corners, axis=0)
    else:
        bg = np.array(bg_color, dtype=np.int16)

    diff = np.sqrt(np.sum((arr[:, :, :3] - bg) ** 2, axis=2))
    is_bg_cand = diff <= tol

    visited = np.zeros((h, w), dtype=bool)
    mask = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if is_bg_cand[0, x] and not visited[0, x]:
            visited[0, x] = True; q.append((0, x))
        if is_bg_cand[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True; q.append((h - 1, x))
    for y in range(h):
        if is_bg_cand[y, 0] and not visited[y, 0]:
            visited[y, 0] = True; q.append((y, 0))
        if is_bg_cand[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True; q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        mask[cy, cx] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                if is_bg_cand[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    out = arr.astype(np.uint8)
    out[mask, 3] = 0

    # Soft feather 1-2px around removed background edge to avoid white fringes
    if soft > 0:
        from PIL import ImageChops
        alpha_img = Image.fromarray(out[:, :, 3], mode="L")
        dilated_bg = Image.fromarray((mask.astype(np.uint8) * 255), mode="L").filter(ImageFilter.MaxFilter(5))
        edge_zone = (np.array(dilated_bg) > 0) & (~mask)
        edge_diff = diff[edge_zone]
        # Pixels in edge zone that are close to bg color get reduced alpha
        factor = np.clip((edge_diff - tol) / float(soft), 0.0, 1.0)
        edge_alpha = (out[:, :, 3][edge_zone].astype(np.float32) * factor).astype(np.uint8)
        out[:, :, 3][edge_zone] = edge_alpha

    return Image.fromarray(out, mode="RGBA")

def trim_and_resize(img: Image.Image, max_size: int = 256, pad: int = 6, force_square: bool = True) -> Image.Image:
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    w, h = img.size
    if force_square:
        side = max(w, h)
        canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        canvas.paste(img, ((side - w) // 2, (side - h) // 2))
        img = canvas
        target = max_size - pad * 2
        img = img.resize((target, target), Image.Resampling.LANCZOS)
        final = Image.new("RGBA", (max_size, max_size), (0, 0, 0, 0))
        final.paste(img, (pad, pad))
        return final
    else:
        scale = min((max_size - pad * 2) / max(w, 1), (max_size - pad * 2) / max(h, 1))
        nw, nh = max(1, int(w * scale)), max(1, int(h * scale))
        resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
        final = Image.new("RGBA", (nw + pad * 2, nh + pad * 2), (0, 0, 0, 0))
        final.paste(resized, (pad, pad))
        return final

def process_sprite(src: str, dst: str, max_size: int = 256, tol: int = 38, force_square: bool = True, chroma: bool = False):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    img = Image.open(src).convert("RGBA")
    if chroma:
        # Remove bright green/magenta chroma pixels everywhere (careful: only use on magenta bg)
        arr = np.array(img, dtype=np.int16)
        r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
        bg_mask = (r > 180) & (b > 180) & (g < 100)
        arr[bg_mask, 3] = 0
        img = Image.fromarray(arr.astype(np.uint8), mode="RGBA")
    else:
        img = remove_background_floodfill(img, tol=tol, soft=26)
    img = trim_and_resize(img, max_size=max_size, pad=4, force_square=force_square)
    img.save(dst, "PNG", optimize=True)
    print(f"Saved sprite {dst} ({img.size})")

def process_background(src: str, dst: str, width: int = 1600, height: int = 900):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    img = Image.open(src).convert("RGB")
    # Center-crop to target aspect ratio then resize
    sw, sh = img.size
    target_ar = width / height
    cur_ar = sw / sh
    if cur_ar > target_ar:
        nw = int(sh * target_ar)
        x0 = (sw - nw) // 2
        img = img.crop((x0, 0, x0 + nw, sh))
    else:
        nh = int(sw / target_ar)
        y0 = (sh - nh) // 2
        img = img.crop((0, y0, sw, y0 + nh))
    img = img.resize((width, height), Image.Resampling.LANCZOS)
    img.save(dst, "PNG", optimize=True)
    print(f"Saved background {dst} ({img.size})")

def process_block_tile(src: str, dst: str, size: int = 256, tol: int = 34):
    """Process a material block image by removing white exterior & cropping tight rectangle."""
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    img = Image.open(src).convert("RGBA")
    img = remove_background_floodfill(img, tol=tol, soft=16)
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    img = img.resize((size, size), Image.Resampling.LANCZOS)
    img.save(dst, "PNG", optimize=True)
    print(f"Saved block {dst} ({img.size})")

def process_beam_crop(src: str, dst: str, width: int = 320, height: int = 80, tol: int = 34):
    """Process a horizontal beam image into crisp rectangular tile."""
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    img = Image.open(src).convert("RGBA")
    img = remove_background_floodfill(img, tol=tol, soft=16)
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    img = img.resize((width, height), Image.Resampling.LANCZOS)
    img.save(dst, "PNG", optimize=True)
    print(f"Saved beam {dst} ({img.size})")

if __name__ == "__main__":
    mode = sys.argv[1]
    src = sys.argv[2]
    dst = sys.argv[3]
    if mode == "sprite":
        sz = int(sys.argv[4]) if len(sys.argv) > 4 else 256
        tol = int(sys.argv[5]) if len(sys.argv) > 5 else 38
        process_sprite(src, dst, max_size=sz, tol=tol, force_square=True)
    elif mode == "sprite_rect":
        sz = int(sys.argv[4]) if len(sys.argv) > 4 else 320
        tol = int(sys.argv[5]) if len(sys.argv) > 5 else 38
        process_sprite(src, dst, max_size=sz, tol=tol, force_square=False)
    elif mode == "bg":
        w = int(sys.argv[4]) if len(sys.argv) > 4 else 1600
        h = int(sys.argv[5]) if len(sys.argv) > 5 else 900
        process_background(src, dst, width=w, height=h)
    elif mode == "block":
        sz = int(sys.argv[4]) if len(sys.argv) > 4 else 192
        process_block_tile(src, dst, size=sz)
    elif mode == "beam":
        process_beam_crop(src, dst)
    else:
        raise ValueError(f"Unknown mode: {mode}")
