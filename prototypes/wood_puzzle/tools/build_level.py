"""Builds level.js from source/portrait.png.

1. Cuts the picture into pieces along its transparent gaps (outline + shared texture).
2. Searches random piles for one that is proven winnable with both guides
   (ropes / numbers) and has the difficulty asked for below.

Usage: python tools/build_level.py [layouts_to_try | seed=N]      needs: numpy, opencv-python
"""
import base64, json, math, os, random, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# ---------------------------------------------------------------- level design
DOCK_SLOTS = 5
TRAY_W, TRAY_H = 560, 334      # usable tray area, in screen design units
SLOT_W, SLOT_H = 110, 148      # usable area of one dock slot
PICTURE_SCALE = 0.5            # design units per image pixel (same in picture and tray)

# Piece names by a pixel inside each one, then the order each rope opens them.
SEEDS = dict(face=(480, 400), sleeveL=(230, 880), veil=(800, 450), greenOuter=(650, 660),
    hairL=(240, 400), chest=(420, 700), greenInner=(700, 740), sleeveR=(650, 850), neck=(510, 560),
    hairLowR=(660, 480), table=(600, 960), bonnetR=(660, 100), handTop=(420, 840), fringeR=(580, 160),
    hairLowL=(350, 510), bonnetL=(350, 120), hairUpR=(700, 310), greenL=(230, 735), fringeL=(400, 150),
    scarf=(650, 600), mauveL=(280, 650), handLow=(370, 930))
ROPES = [
    ['handLow', 'sleeveL', 'greenL', 'chest', 'mauveL', 'hairL', 'hairLowL', 'neck', 'face', 'fringeL', 'bonnetL'],
    ['table', 'handTop', 'sleeveR', 'greenInner', 'greenOuter', 'scarf', 'veil', 'hairLowR', 'hairUpR', 'fringeR', 'bonnetR'],
]
NAMES = list(SEEDS)
IDX = {n: i for i, n in enumerate(NAMES)}
N = len(NAMES)
ROPE_IDS = [[IDX[n] for n in r] for r in ROPES]
NUMBER_IDS = [p for pair in zip(*ROPE_IDS) for p in pair]
assert sorted(NUMBER_IDS) == list(range(N))


# ---------------------------------------------------------------- 1. pieces
def disk(r):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))


def smooth_closed(p, sigma):
    r = int(sigma * 3)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    q = np.vstack([p[-r:], p, p[:r]])
    return np.stack([np.convolve(q[:, i], k, 'valid') for i in (0, 1)], 1)


def build_pieces():
    im = cv2.imdecode(np.fromfile(os.path.join(ROOT, 'source', 'portrait.png'), np.uint8), -1)
    alpha, bgr = im[..., 3].copy(), im[..., :3].copy()
    solid = cv2.erode((alpha > 200).astype(np.uint8), np.ones((3, 3)))
    _, lab = cv2.connectedComponents(solid, connectivity=4)

    # The export carries a pale sparkle over the green sleeve: cover it with the grain just below it.
    inner = lab == lab[SEEDS['greenInner'][1], SEEDS['greenInner'][0]]
    yy, xx = np.mgrid[0:1024, 0:1024]
    spark = (abs(xx - 853) < 40) & (abs(yy - 853) < 40) & (inner | (lab == lab[SEEDS['greenOuter'][1], SEEDS['greenOuter'][0]]))
    src = bgr.copy()
    for y, x in zip(*np.nonzero(spark)):
        bgr[y, x] = src[y + 70, x - 22]
    alpha[spark] = 255

    UP, R = 4, 7                     # R: every corner is rounded to this radius (px) so bevels never fold
    pieces = []
    for name, (sx, sy) in SEEDS.items():
        l = lab[sy, sx]
        assert l > 0, name
        zone = cv2.dilate((lab == l).astype(np.uint8), np.ones((5, 5)))
        x0, y0, w, h = cv2.boundingRect(zone)
        x0, y0, w, h = x0 - 12, y0 - 12, w + 24, h + 24
        crop = (alpha * zone)[y0:y0 + h, x0:x0 + w]
        big = cv2.resize(crop, None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC)
        m = (cv2.GaussianBlur(big, (0, 0), 3) > 128).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, disk(R * UP))
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, disk(R * UP))
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = max(cs, key=cv2.contourArea)[:, 0].astype(float)
        c = smooth_closed(c, 5)
        c = cv2.approxPolyDP(c.astype(np.float32)[:, None], 0.9, True)[:, 0]
        c = (c + 0.5) / UP + [x0, y0]
        dt = cv2.distanceTransform(np.pad(m, 1), cv2.DIST_L2, 5)
        ay, ax = np.unravel_index(dt.argmax(), dt.shape)
        lo, hi = c.min(0), c.max(0)
        ctr = (lo + hi) / 2
        pieces.append(dict(name=name, x=round(float(ctr[0]), 1), y=round(float(ctr[1]), 1),
            anchor=[round(ax / UP + x0, 1), round(ay / UP + y0, 1)],
            pts=[[round(float(a), 2), round(float(b), 2)] for a, b in c - ctr]))

    # Bleed wood colour out past the dark outlines so bevels and sides never show them.
    keep = cv2.erode((lab > 0).astype(np.uint8), np.ones((5, 5)))
    _, near = cv2.distanceTransformWithLabels(1 - keep, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    lut = np.zeros((near.max() + 1, 3), np.uint8)
    ky, kx = np.nonzero(keep)
    lut[near[ky, kx]] = bgr[ky, kx]
    tex = lut[near]
    # Thin lines drawn inside a piece (the fingers) are see-through in the source: draw them back in brown.
    inside = np.zeros((1024, 1024), np.uint8)
    for p in pieces:
        cv2.fillPoly(inside, [np.round((np.array(p['pts']) + [p['x'], p['y']]) * 8).astype(np.int32)], 1, shift=3)
    deep = cv2.GaussianBlur(cv2.erode(inside, disk(5)).astype(np.float32), (0, 0), 1)
    line = (deep * (1 - alpha / 255.0))[..., None]
    tex = (tex * (1 - line) + np.array([28, 52, 96]) * line).astype(np.uint8)
    jpg = cv2.imencode('.jpg', tex, [cv2.IMWRITE_JPEG_QUALITY, 88])[1]
    return pieces, 'data:image/jpeg;base64,' + base64.b64encode(jpg).decode()


def fit_dock(pieces):
    """One shared scale for every docked piece; each may lean to the angle that fits best."""
    best = []
    for p in pieces:
        pts = np.array(p['pts'])
        opts = []
        for deg in range(-90, 91, 3):
            a = math.radians(deg)
            q = pts @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])
            w, h = np.ptp(q, 0)
            opts.append((min(SLOT_W / w, SLOT_H / h), deg))
        best.append(opts)
    scale = min(max(o)[0] for o in best)
    # among the angles that fit at that scale take the one closest to upright
    return round(scale, 4), [min((abs(d), d) for s, d in o if s >= scale * 0.999)[1] for o in best]


# ---------------------------------------------------------------- 2. solver
def open_slots(placed, guide):
    if guide == 'rope':
        return [next(p for p in r if not placed >> p & 1) for r in ROPE_IDS if any(not placed >> p & 1 for p in r)]
    return [p for p in NUMBER_IDS if not placed >> p & 1][:2]


def settle(removed, placed, above, guide):
    """Place everything that can be placed. Never harmful: it only frees slots and uncovers pieces."""
    moved = True
    while moved:
        moved = False
        for p in open_slots(placed, guide):
            if removed >> p & 1 or not above[p] & ~removed:
                removed |= 1 << p
                placed |= 1 << p
                moved = True
    return removed, placed


def exposed(removed, above):
    return [p for p in range(N) if not removed >> p & 1 and not above[p] & ~removed]


def solvable(above, guide, cap):
    full, seen = (1 << N) - 1, set()
    stack = [settle(0, 0, above, guide)]
    while stack:
        rem, pl = stack.pop()
        if pl == full:
            return True
        if rem in seen:
            continue
        seen.add(rem)
        if bin(rem ^ pl).count('1') < cap:
            stack += [settle(rem | 1 << p, pl, above, guide) for p in exposed(rem, above)]
    return False


def play(above, guide, pick):
    rem, pl = settle(0, 0, above, guide)
    while pl != (1 << N) - 1:
        if bin(rem ^ pl).count('1') >= DOCK_SLOTS:
            return False
        rem, pl = settle(rem | 1 << pick(exposed(rem, above), pl), pl, above, guide)
    return True


def rate(above, guide, n, rng):
    return sum(play(above, guide, lambda e, pl: rng.choice(e)) for _ in range(n)) / n


def min_dock(above, guide):
    return next((c for c in range(DOCK_SLOTS + 1) if solvable(above, guide, c)), 99)


# ---------------------------------------------------------------- 3. pile
def spin(pts, deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return pts @ np.array([[c, s], [-s, c]])


def make_pile(args):
    seed, shapes = args
    rng = random.Random(seed)
    H, W = TRAY_H // 2, TRAY_W // 2            # masks at half resolution, so one cell = 4 square units
    noise = rng.uniform(3, 9)
    due = {p: i for i, p in enumerate(NUMBER_IDS)}
    order = sorted(range(N), key=lambda p: -(due[p] + rng.gauss(0, noise)))   # bottom first
    masks, pos, vis, above = {}, {}, {}, [0] * N
    load = np.zeros((H, W), np.int16)
    for p in order:
        best = None
        for _ in range(26):
            deg = rng.uniform(-32, 32)
            q = spin(shapes[p], deg)
            lo, hi = q.min(0), q.max(0)
            x, y = rng.uniform(-lo[0], TRAY_W - hi[0]), rng.uniform(-lo[1], TRAY_H - hi[1])
            m = np.zeros((H, W), np.uint8)
            cv2.fillPoly(m, [np.round((q + [x, y]) * 4).astype(np.int32)], 1, shift=3)
            m = m.astype(bool)
            cost, size = load[m].mean() * 1.0 + rng.uniform(0, .35), m.sum()
            for o in masks:
                a = int((masks[o] & m).sum())
                if 0 < a < 40:                  # grazing contact: unclear whether it is covered
                    cost += 1.5
                left = vis[o] & ~m
                if left.sum() < 0.28 * masks[o].sum():   # keep a readable part of every piece in view
                    cost += 4
            if best is None or cost < best[0]:
                best = (cost, x, y, deg, m)
        cost, x, y, deg, m = best
        if cost > 4:
            return None
        for o in masks:
            if (masks[o] & m).any():
                above[o] |= 1 << p
            vis[o] = vis[o] & ~m
        masks[p], vis[p], pos[p] = m, m.copy(), (round(x, 1), round(y, 1), round(deg, 1))
        load += m
    # a perfect player should still need 3 dock slots with ropes; numbers must be winnable too
    if min_dock(above, 'rope') != 3 or min_dock(above, 'number') not in (2, 3):
        return None
    r, n = rate(above, 'rope', 150, rng), rate(above, 'number', 150, rng)
    # wanted: careless play usually loses, thinking wins
    score = abs(r - 0.2) + 0.5 * abs(n - 0.25)
    return score, seed, r, n, above, pos, order


def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else '1500'
    seeds = [int(arg[5:])] if arg.startswith('seed=') else range(int(arg))
    pieces, tex = build_pieces()
    scale, lean = fit_dock(pieces)
    shapes = [np.array(p['pts']) * PICTURE_SCALE for p in pieces]
    print('pieces', len(pieces), 'points', sum(len(p['pts']) for p in pieces), 'dock scale', scale)
    with ProcessPoolExecutor(max(1, min(6, (os.cpu_count() or 2) // 2))) as ex:
        found = [f for f in ex.map(make_pile, ((s, shapes) for s in seeds), chunksize=25) if f]
    found.sort(key=lambda f: f[0])
    print(len(found), 'suitable piles of', len(seeds))
    score, seed, r, n, above, pos, order = found[0]
    rng = random.Random(1)
    print(f'seed {seed}: random play wins rope {rate(above, "rope", 3000, rng):.0%}, number {rate(above, "number", 3000, rng):.0%};',
          'dock slots needed: rope', min_dock(above, 'rope'), 'number', min_dock(above, 'number'))
    print('free at start:', [NAMES[p] for p in exposed(0, above)])
    for i, p in enumerate(pieces):
        p['tray'] = pos[i]
        p['above'] = [o for o in range(N) if above[i] >> o & 1]
        p['dockRot'] = lean[i]
    level = dict(name='Portrait', dockSlots=DOCK_SLOTS, dockScale=scale, pictureScale=PICTURE_SCALE,
                 pile=order, ropes=ROPE_IDS, numbers=NUMBER_IDS, pieces=pieces, texture=tex)
    with open(os.path.join(ROOT, 'level.js'), 'w') as f:
        f.write('// Generated by tools/build_level.py\nwindow.LEVEL = ' + json.dumps(level, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    main()
