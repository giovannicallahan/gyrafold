"""Point cloud for the home page scroll story (cognition path): brain, neuron, network, signal lines.

Writes viewer/public/assets/story-cog-a.bin (40,000 points, every device) and story-cog-b.bin
(110,000 more, desktop only). Same point i in every shape is the same particle, so the page can
morph from one shape to the next on the GPU.

  brain    points on the site's hero mesh (assets/brain-hero.bin), spread evenly by surface area
  neuron   cell body, branching dendrites, myelinated axon, end branches (drawn, not measured)
  network  4 layers of balls with thin wires between neighbouring layers
  signal   8 wavy wires (the page adds the wave); the bottom two are brighter and cyan

Points are placed by systematic sampling over surface area with a low-discrepancy sequence inside
each part, so spacing is even. They are stored in 15 groups of 10,000; each group is an even sample
of the whole shape, so any run of whole groups is too (the page draws fewer groups on slow devices).

File format, version 1 (the whole file is gzip-compressed):
  "GSCL", u32 version, u32 shapes, u32 points
  per shape: f32 min[3], f32 step[3]               value = min + q * step, q in 0..65535
  per shape: 3 axes x 2 byte planes (low, high) of the uint16 q, delta-coded along the file order
  per shape: 1 byte per point: bit 7 = cyan, bits 0-6 = brightness (0..127)

Run: /opt/anaconda3/bin/python3 scripts/export_story_cloud.py
"""
import gzip, os, struct
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "viewer", "public", "assets")
N, GROUPS, CORE = 150_000, 15, 4          # 15 groups of 10,000; the first 4 go in file a
G1, G2 = 0.7548776662466927, 0.5698402909980532   # R2 sequence (even 2D spacing)


def rng(a):
    """The page's old mulberry32, so the neuron and network keep the same branches as before."""
    st = [a & 0xFFFFFFFF]
    def imul(x, y): return (x * y) & 0xFFFFFFFF
    def r():
        st[0] = (st[0] + 0x6D2B79F5) & 0xFFFFFFFF
        a = st[0]
        t = imul(a ^ (a >> 15), 1 | a)
        t = ((t + imul(t ^ (t >> 7), 61 | t)) & 0xFFFFFFFF) ^ t
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296
    return r


def systematic(weights):
    """Which part each of the N points lands on (in proportion to area) and its index within the part."""
    cum = np.cumsum(weights)
    part = np.searchsorted(cum, (np.arange(N) + 0.5) / N * cum[-1])
    first = np.searchsorted(part, np.arange(len(weights)))
    return part, np.arange(N) - first[part]


def r2(k):
    return np.mod(0.5 + G1 * k, 1.0), np.mod(0.5 + G2 * k, 1.0)


def solids(tubes, balls):
    """tubes: (a, b, radius a, radius b, bright, cyan); balls: (centre, radius, bright, cyan). Even points on their surfaces."""
    w = [np.linalg.norm(np.subtract(t[1], t[0])) * (t[2] + t[3]) * np.pi + 1e-9 for t in tubes] + [4 * np.pi * b[1] ** 2 for b in balls]
    part, loc = systematic(np.array(w))
    pos, br, cy = np.zeros((N, 3)), np.zeros(N), np.zeros(N, bool)
    for p in np.unique(part):
        m = part == p; k = loc[m]
        if p < len(tubes):
            a, b, ra, rb, bri, c = tubes[p]; a, b = np.array(a, float), np.array(b, float)
            d = b - a; L = np.linalg.norm(d) or 1e-9; d /= L
            e1 = np.array([0, d[2], -d[1]]) if abs(d[0]) < 0.9 else np.array([-d[2], 0, d[0]]); e1 /= np.linalg.norm(e1)
            e2 = np.cross(d, e1)
            f, th = r2(k); th = th * 2 * np.pi; rad = ra + (rb - ra) * f
            pos[m] = a + np.outer(f * L, d) + np.outer(np.cos(th) * rad, e1) + np.outer(np.sin(th) * rad, e2)
        else:
            c0, rad, bri, c = balls[p - len(tubes)]
            u, v = r2(k); ph = np.arccos(1 - 2 * u); th = 2 * np.pi * v
            pos[m] = np.array(c0) + rad * np.stack([np.sin(ph) * np.cos(th), np.cos(ph), np.sin(ph) * np.sin(th)], 1)
        br[m], cy[m] = bri, bool(c)
    return pos, br, cy


def brain():
    raw = open(os.path.join(OUT, "brain-hero.bin"), "rb").read()
    assert raw[:4] == b"GFHB"
    nv, ni = struct.unpack("<II", raw[4:12])
    P = np.frombuffer(raw, "<i2", nv * 3, 12).reshape(-1, 3) / 32767.0
    o = 12 + nv * 6 + nv + (4 - nv % 4) % 4
    I = np.frombuffer(raw, "<u2", ni, o).reshape(-1, 3)
    A, B, C = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
    part, loc = systematic(np.linalg.norm(np.cross(B - A, C - A), axis=1) / 2)
    s, t = r2(np.arange(N)); flip = s + t > 1; s[flip], t[flip] = 1 - s[flip], 1 - t[flip]
    p = A[part] + s[:, None] * (B[part] - A[part]) + t[:, None] * (C[part] - A[part])
    pos = np.stack([-p[:, 1], p[:, 2], p[:, 0]], 1) * 0.95          # seen from the left, as on the page
    return pos, np.full(N, 0.85), np.zeros(N, bool)


def neuron():
    r, tubes, balls, soma = rng(23), [], [], [-0.52, 0.04, 0]
    def grow(p, d, rad, depth, steps):
        for k in range(steps):
            turn = (r() - 0.5) * 0.5; c, s = np.cos(turn), np.sin(turn)
            d = [d[0] * c - d[1] * s, d[0] * s + d[1] * c, d[2] + (r() - 0.5) * 0.25]; l = np.linalg.norm(d); d = [x / l for x in d]
            ln = 0.028 + r() * 0.012; q = [p[i] + d[i] * ln for i in range(3)]; r2_ = max(0.0045, rad * 0.9)
            tubes.append((p, q, rad, r2_, 0.85, 0)); p, rad = q, r2_
            if depth < 3 and k > 2 and r() < 0.22:
                a = (-1 if r() < 0.5 else 1) * (0.45 + r() * 0.35); ca, sa = np.cos(a), np.sin(a)
                grow(p, [d[0] * ca - d[1] * sa, d[0] * sa + d[1] * ca, d[2]], rad * 0.75, depth + 1, max(3, steps - k - 1))
    for k in range(7):
        a = np.pi * 0.5 + k / 6 * np.pi + (r() - 0.5) * 0.35; d = [np.cos(a), np.sin(a), (r() - 0.5) * 0.5]
        grow([soma[0] + d[0] * 0.07, soma[1] + d[1] * 0.07, soma[2]], d, 0.024, 0, 11 + int(r() * 6))
    balls.append((soma, 0.085, 0.95, 0))
    x, y = soma[0] + 0.07, soma[1]
    tubes.append(([x, y, 0], [x + 0.07, y, 0], 0.03, 0.011, 0.95, 1)); x += 0.07
    for k in range(9):
        x2 = x + 0.115; y2 = soma[1] + np.sin((x2 + 0.5) * 3.2) * 0.07
        tubes.append(([x, y, 0], [x + 0.008, y + (y2 - y) * 0.07, 0], 0.011, 0.02, 1, 1))
        tubes.append(([x + 0.008, y + (y2 - y) * 0.07, 0], [x2 - 0.012, y2 - (y2 - y) * 0.1, 0], 0.02, 0.02, 1, 1))
        tubes.append(([x2 - 0.012, y2 - (y2 - y) * 0.1, 0], [x2, y2, 0], 0.02, 0.009, 1, 1))
        x, y = x2, y2
    for k in range(5):
        a = -0.8 + k * 0.4; e = [x + np.cos(a) * 0.12, y + np.sin(a) * 0.12, (r() - 0.5) * 0.05]
        tubes.append(([x, y, 0], e, 0.009, 0.006, 1, 1)); balls.append((e, 0.018, 1, 1))
    pos, br, cy = solids(tubes, balls)
    return pos * 1.22, br, cy


def network():
    r, L, nodes, tubes, balls = rng(29), [4, 6, 6, 3], [], [], []
    for li, cnt in enumerate(L):
        for k in range(cnt): nodes.append([-0.85 + li * (1.7 / (len(L) - 1)), (k - (cnt - 1) / 2) * 0.24, (r() - 0.5) * 0.25, li])
    for a in nodes:
        balls.append((a[:3], 0.052, 1, 1))
        for b in nodes:
            if b[3] == a[3] + 1: tubes.append((a[:3], b[:3], 0.01, 0.01, 0.6, 0))
    return solids(tubes, balls)


def lines():
    row = np.arange(N) * 8 // N; k = np.arange(N) - row * (N // 8)
    f, th = r2(k); th *= 2 * np.pi; rad = np.where(row >= 6, 0.012, 0.008)
    pos = np.stack([-1 + 2 * f, 0.72 - row * 0.205 + np.cos(th) * rad, np.sin(th) * rad], 1)
    return pos, np.where(row >= 6, 0.95, 0.7), row >= 6


def main():
    shapes = [brain(), neuron(), network(), lines()]
    order = np.concatenate([np.arange(g, N, GROUPS) for g in range(GROUPS)])   # 15 even groups, each in natural order
    cut = CORE * (N // GROUPS)
    for name, sel in (("a", order[:cut]), ("b", order[cut:])):
        head, body = [b"GSCL", struct.pack("<III", 1, len(shapes), len(sel))], []
        for pos, br, cy in shapes:
            mn, mx = pos.min(0), pos.max(0); st = np.maximum(mx - mn, 1e-9) / 65535
            head.append(struct.pack("<6f", *mn, *st))
            q = np.round((pos[sel] - mn) / st).astype(np.int64)
            for ax in range(3):
                d = (np.diff(q[:, ax], prepend=0) % 65536).astype("<u2")
                body += [(d & 255).astype(np.uint8).tobytes(), (d >> 8).astype(np.uint8).tobytes()]
        for pos, br, cy in shapes:
            body.append((np.round(br[sel] * 127).astype(np.uint8) | (cy[sel].astype(np.uint8) << 7)).tobytes())
        raw = b"".join(head + body)
        path = os.path.join(OUT, "story-cog-%s.bin" % name)
        open(path, "wb").write(gzip.compress(raw, compresslevel=9, mtime=0))
        print(path, len(sel), "points,", len(raw), "bytes raw,", os.path.getsize(path), "gzip")


if __name__ == "__main__":
    main()
