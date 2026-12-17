#!/usr/bin/env python3
"""XENOBROOD v4 icon: the Empress in profile, a long crested skull (no crown): a glossy crimson dome flowing
into a dark purple face, jaws open, the inner jaw thrust out dripping acid. A hive world hangs behind.
Painted at N x N art pixels like the HI-BIT sprites: light from the upper left, hue-shifted ramps,
ordered dither between tones, crisp glints, selective outline."""
import sys, math
import numpy as np
from PIL import Image, ImageDraw

N = 128
OUT = sys.argv[1] if len(sys.argv) > 1 else 'icon_art.png'
Y, X = np.mgrid[0:N, 0:N].astype(np.float64)
X += .5; Y += .5

def ramp(hexes):
    return np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in hexes], np.float64)

SPACE = ramp(['#030109', '#060314', '#0a051f', '#10082c', '#170b3a', '#1f0f4a', '#29145c', '#35196e'])
PLUM = ramp(['#06020b', '#100416', '#1a0822', '#260d30', '#341340', '#441a52', '#572366', '#6e2f7c', '#8a4296', '#b066b8', '#e2b4ea'])
CRIM = ramp(['#10010a', '#260312', '#42061e', '#650a2a', '#8c1036', '#b4183e', '#da2446', '#f63e54', '#ff6e7c', '#ffaab0', '#fff0ee'])
ACID = ramp(['#04140a', '#0a2c14', '#124a1e', '#1c6a28', '#2a8e34', '#3eb63e', '#5ede48', '#8cff64', '#c4ff98', '#f0ffe0'])
BONE = ramp(['#2a1a26', '#4e3a40', '#7a6658', '#a89478', '#d2c49e', '#efe4c2', '#fffbec'])
TEAL = ramp(['#04121c', '#082436', '#0e3a52', '#165670', '#22788e', '#3aa0ae', '#64cccc', '#a8f0e4'])
HIVE = ramp(['#0c0410', '#18081e', '#250d2e', '#34143e', '#451c50', '#582562', '#6e3076'])
MAW = ramp(['#0a0108', '#1e0310', '#36081c', '#541028'])

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float64) / 16 + 1 / 32
DITH = BAYER[(Y.astype(int)) % 4, (X.astype(int)) % 4]

def tone(R, t):
    n = len(R) - 1
    f = np.clip(t, 0, 1) * n
    i = np.floor(f)
    fr = f - i
    up = (fr > .72) | ((fr > .28) & (DITH < (fr - .28) / .44))
    i = np.clip(i + up, 0, n).astype(int)
    return R[i]

def grow(m):
    p = np.pad(m, 1)
    return p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]

img = np.zeros((N, N, 3))
cre = np.zeros((N, N), bool)          # creature pixels (for the outline)
L = np.array([-.52, -.64, .56]); L /= np.linalg.norm(L)

def hvec(Lv):
    h = Lv + np.array([0, 0, 1.]); return h / np.linalg.norm(h)
HL = hvec(L)

# ---------------- background ----------------
cx, cy = 56, 62
d = np.hypot(X - cx, Y - cy) / 96
neb = .5 + .5 * np.sin(X * .085 + np.sin(Y * .07) * 2.2) * np.sin(Y * .05 - X * .03)
img[:] = tone(SPACE, np.clip(.8 - d * .85 + neb * .13 - np.exp(-((X - 96) ** 2 + (Y - 84) ** 2) / 500) * .35, 0, 1))
rng = np.random.RandomState(11)
for _ in range(60):
    sx, sy = rng.randint(0, N), rng.randint(0, N)
    b = rng.rand()
    img[sy, sx] = (np.array([255, 250, 255]) if b > .88 else SPACE[7] + 46 if b > .5 else SPACE[6] + 20)
for sx, sy, big in [(8, 52, 1), (120, 62, 0), (44, 6, 1), (74, 14, 0), (14, 104, 0)]:
    img[sy, sx] = [255, 255, 255]
    for ox, oy in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
        img[sy + oy, sx + ox] = [200, 180, 240]
    if big:
        for ox, oy in [(2, 0), (-2, 0), (0, 2), (0, -2)]:
            img[sy + oy, sx + ox] = SPACE[7] + 30

# the hive world, upper right
pcx, pcy, pr = 101, 27, 17
pd = np.hypot(X - pcx, Y - pcy)
pin = pd <= pr
pz = np.sqrt(np.clip(pr * pr - pd * pd, 0, None)) / pr
pnx, pny = (X - pcx) / pr, (Y - pcy) / pr
plit = np.clip(pnx * L[0] + pny * L[1] + pz * L[2], 0, 1)
band = .5 + .5 * np.sin((Y - pcy) * .6 + np.sin((X - pcx) * .3) * 1.4)
vein = (np.abs(np.sin((X - pcx) * .45 + np.sin((Y - pcy) * .35) * 2.1)) < .1) & (plit > .1)
pcol = tone(HIVE, plit * .95 + band * .1)
pcol = np.where(vein[..., None], tone(ACID, .3 + plit * .45), pcol)

# ring as a filled elliptical band: back half first, then the globe, then the front half
def ring(front):
    a = np.arctan2((Y - pcy - 1) - (X - pcx) * .28, (X - pcx))
    u = (X - pcx); v = (Y - pcy - 1) - u * .28
    e = (u / 30.5) ** 2 + (v / 6.2) ** 2
    e2 = (u / 25.5) ** 2 + (v / 4.6) ** 2
    band_ = (e <= 1) & (e2 > 1)
    isfront = v > 0
    m = band_ & (isfront if front else ~isfront)
    lit = .5 + .5 * np.cos(np.arctan2(v, u) + 2.3)
    stripe = (np.abs(np.sqrt(e) - .93) < .03)
    col = tone(TEAL, .3 + lit * .5 - stripe * .2)
    return m, col
m, c = ring(False); img = np.where(m[..., None], c, img)
img = np.where(pin[..., None], pcol, img)
atm = (pd > pr) & (pd <= pr + 1.5)
alit = np.clip(-(pnx * .6 + pny * .8), 0, 1)
img = np.where((atm & (alit > .1))[..., None], tone(TEAL, .3 + alit * .6), img)
img = np.where((pin & (pd > pr - 1.2) & (alit > .4))[..., None], TEAL[6], img)
m, c = ring(True); img = np.where((m & ~(pin & (pz > .99)))[..., None], c, img)

# creep ground along the bottom: a dark hive horizon with glowing veins and pods
gh = 117 + np.sin(X * .11) * 1.8 + np.sin(X * .37 + 1) * .9 - np.clip((X - 70) / 60, 0, 1) * 3
gin = Y >= gh
gt = np.clip((Y - gh) / 18, 0, 1)
gcol = tone(HIVE, .55 - gt * .5 + (np.abs(Y - gh) < 1) * .35)
gv = gin & (np.abs(np.sin(X * .23 + np.sin(Y * .4) * 1.8)) < .07) & (gt > .08)
gcol = np.where(gv[..., None], tone(ACID, .25 + (1 - gt) * .3), gcol)
img = np.where(gin[..., None], gcol, img)
for (px_, py_) in []:
    pod = np.hypot((X - px_) * 1.0, (Y - py_) * 1.3) < 2.6
    img = np.where(pod[..., None], tone(ACID, .55 + np.clip(-(X - px_) * .1 - (Y - py_) * .15, 0, .4)), img)
    img[int(py_) - 1, int(px_) - 1] = ACID[9]

for (sx0, sh, sw) in [(76, 14, 3.2), (90, 9, 2.6), (122, 12, 3.0), (64, 7, 2.2)]:
    base = 117 + math.sin(sx0 * .11) * 1.8 - min(max((sx0 - 70) / 60, 0), 1) * 3
    yy = (base - Y) / sh
    spk = (yy >= 0) & (yy <= 1) & (np.abs(X - sx0 - yy * 1.5) < sw * (1 - yy) + .3)
    lit_ = (X - sx0 - yy * 1.5) < 0
    img = np.where(spk[..., None], np.where(lit_[..., None], HIVE[4], HIVE[2]), img)
    img[int(base - sh), int(sx0 + 1.5)] = ACID[7]

# ---------------- swept-sphere tubes ----------------
def bez(p0, p1, p2, n):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2 = (np.array(p, float) for p in (p0, p1, p2))
    return (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t * t * p2

def tube(pts, rad):
    best = np.full((N, N), -1.0); bi = np.zeros((N, N), int)
    for i, (p, r) in enumerate(zip(pts, rad)):
        v = r * r - (X - p[0]) ** 2 - (Y - p[1]) ** 2
        m = v > best
        best[m] = v[m]; bi[m] = i
    P = np.array(pts); R = np.array(rad)
    rr = R[bi]
    h = np.sqrt(np.clip(best, 0, None))
    nx, ny, nz = (X - P[bi, 0]) / rr, (Y - P[bi, 1]) / rr, h / rr
    # spine direction at the winning sphere -> side = how far the normal points to the spine's upper side
    D = np.gradient(P, axis=0); D /= np.linalg.norm(D, axis=1)[:, None] + 1e-9
    ux, uy = D[bi, 1], -D[bi, 0]
    side = nx * ux + ny * uy
    return best > 0, nx, ny, nz, bi / max(1, len(pts) - 1), side

def lights(nx, ny, nz):
    dif = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
    spec = np.clip(nx * HL[0] + ny * HL[1] + nz * HL[2], 0, 1)
    bounce = np.clip(nx * .35 + ny * .9 - nz * .1, 0, 1) ** 2          # acid glow from below
    rimt = np.clip(nx * .62 - ny * .78, 0, 1) * (nz < .5)                # teal rim from the planet
    return dif, spec, bounce, rimt

def paint(mask, col):
    global img, cre
    img = np.where(mask[..., None], col, img); cre |= mask

def matte(R, ins, nx, ny, nz, extra=0., spec_k=.0):
    dif, sp, bo, rt = lights(nx, ny, nz)
    col = tone(R, .12 + dif * .7 + extra)
    col = np.where((bo > .25 + DITH * .5)[..., None], col * .55 + tone(ACID, .2 + bo * .35) * .45, col)
    col = np.where((rt > .46)[..., None], col * .35 + TEAL[6] * .65, col)
    if spec_k:
        col = np.where((sp ** 30 > .55)[..., None], R[-2], col)
    return col

# dorsal pipes rising from the back (open ends, the brood's breathing tubes)
for (a, b_, c, r0, r1) in [((36, 116), (26, 104), (13, 95), 5.6, 4.6), ((28, 128), (16, 120), (4, 113), 5.4, 4.4)]:
    pts = bez(a, b_, c, 40)
    ins, nx, ny, nz, t, side = tube(pts, np.linspace(r0, r1, 40))
    rib = np.sin(t * 30) > .5
    col = matte(PLUM, ins, nx, ny, nz, extra=-.12 - rib * .12)
    paint(ins, col)
    e = np.array(c, float)
    hole = (np.hypot(X - e[0], Y - e[1]) < r1 * .62)
    paint(hole & ins, MAW[1])
    lip = ins & (np.hypot(X - e[0], Y - e[1]) < r1 * 1.0) & ~hole & (Y < e[1])
    paint(lip, CRIM[5])

# neck and shoulders, ringed like a spine
pts = bez((44, 140), (48, 108), (70, 78), 50)
ins, nx, ny, nz, t, side = tube(pts, np.interp(np.linspace(0, 1, 50), [0, .5, 1], [27, 18, 12]))
seg = np.sin(t * 26) > .35
col = matte(PLUM, ins, nx, ny, nz, extra=-.1 - seg * .12)
ridge = ins & (np.abs(side - .55) < .08) & seg            # spurs along the neck's back
col = np.where(ridge[..., None], CRIM[4], col)
paint(ins, col)

# head spine: back tip (upper left) curving down to the snout (right)
P0, P1, P2 = (9, 12), (58, 76), (112, 78)
HP = bez(P0, P1, P2, 180)
HT = np.linspace(0, 1, 180)
HR = np.interp(HT, [0, .06, .22, .42, .58, .72, .86, 1], [5.6, 9.4, 13.4, 16.4, 15.8, 13.6, 10.6, 7.4])
def headpt(t):
    i = int(round(t * 179)); return HP[i], HR[i]

# maw: the dark cavity between the head and the dropped lower jaw
mawm = Image.new('L', (N, N), 0)
ImageDraw.Draw(mawm).polygon([(78, 82), (96, 84), (116, 84), (113, 92), (106, 99), (90, 96), (80, 90)], fill=255)
maw = np.array(mawm) > 0
paint(maw, tone(MAW, .55 - (X - 78) / 80))

# inner jaw, thrust out of the maw
pts = bez((92, 88), (106, 88.5), (121, 87), 34)
ins, nx, ny, nz, t, side = tube(pts, np.linspace(2.9, 2.4, 34))
dif, sp, bo, rt = lights(nx, ny, nz)
col = tone(PLUM, .3 + dif * .55)
col = np.where((sp ** 20 > .5)[..., None], PLUM[10], col)
paint(ins, col)
for (x, y, c) in [(123, 85, 6), (124, 86, 4), (123, 87, 6), (124, 88, 4), (123, 89, 5), (122, 85, 3), (122, 89, 3)]:
    img[y, x] = BONE[c]; cre[y, x] = True

# lower jaw, dropped open
pts = bez((74, 86), (90, 98), (108, 101), 40)
ins, nx, ny, nz, t, side = tube(pts, np.linspace(8, 3.6, 40))
col = matte(PLUM, ins, nx, ny, nz, extra=.08 + (np.sin(t * 18) > .7) * -.08)
paint(ins, col)
jaw = ins

# the head itself
ins, nx, ny, nz, t, side = tube(HP, HR)
seam_t = .6 + .13 * side                      # the dome reaches further forward on top
dome = ins & (t < seam_t)
face = ins & ~dome
dif, sp, bo, rt = lights(nx, ny, nz)
# dome: glassy crimson, ribs seen through it, a long sharp reflection along its crown
ribs = (np.sin(t * 46) > .86) & (np.abs(side) < .75)
core = np.clip(-side - .2, 0, 1)
dcol = tone(CRIM, .08 + dif * .7 - ribs * .1 - core * .12)
env = np.clip(-ny * .8 - nx * .2, 0, 1) * (nz < .7)           # sky reflected near the upper edge
dcol = np.where((env > .55 + DITH * .25)[..., None], tone(CRIM, .7 + env * .2), dcol)
streak = (np.abs(side - .46) < .05 + .05 * np.sin(np.clip(t, 0, .55) / .55 * math.pi)) & (t > .06) & (t < seam_t - .06)
dcol = np.where(streak[..., None], CRIM[9], dcol)
dcol = np.where(((sp ** 40) > .6)[..., None], CRIM[10], dcol)
dcol = np.where((rt > .62)[..., None], dcol * .35 + TEAL[6] * .65, dcol)
dcol = np.where((bo > .3 + DITH * .5)[..., None], dcol * .6 + tone(ACID, .25 + bo * .3) * .4, dcol)
# face: dark purple plates, a cheek ridge, nostril-like pits
plates = (np.sin(t * 30 - side * 2.6) > .72)
fcol = matte(PLUM, ins, nx, ny, nz, extra=.13 - plates * .09, spec_k=1)
cheek = face & (np.abs(side + .1) < .07) & (t > .66) & (t < .93)
fcol = np.where(cheek[..., None], PLUM[2], fcol)
col = np.where(dome[..., None], dcol, fcol)
seam = ins & (np.abs(t - seam_t) < .012)
col = np.where(seam[..., None], CRIM[1], col)
lip = dome & (np.abs(t - seam_t) < .03) & ~seam & (nz > .3)
col = np.where(lip[..., None], CRIM[7], col)
paint(ins, col)
head = ins

# teeth: hanging from the head's lower edge over the maw, rising from the jaw's upper edge
for x in range(84, 117, 2):
    col_ = np.nonzero(head[:, x])[0]
    if not len(col_):
        continue
    yb = col_.max()
    if not maw[min(N - 1, yb + 1), x]:
        continue
    ln = 3 if (x // 2) % 2 else 2
    for k in range(1, ln + 1):
        img[yb + k, x] = BONE[6 - k]; cre[yb + k, x] = True
for x in range(83, 108, 2):
    col_ = np.nonzero(jaw[:, x])[0]
    if not len(col_):
        continue
    yt = col_.min()
    if not maw[max(0, yt - 1), x]:
        continue
    ln = 2 if (x // 2) % 2 else 3
    for k in range(1, ln + 1):
        img[yt - k, x] = BONE[6 - k]; cre[yt - k, x] = True

# eye slit beneath the dome edge: a dim acid glint (the brood see by it)
for (x, y, c) in [(86, 72, 5), (87, 72, 8), (88, 73, 7), (89, 73, 4)]:
    img[y, x] = ACID[c]

# acid drool from the inner jaw and the teeth
glow = np.zeros((N, N))
for (x, y, l) in [(112, 91, 4), (112, 96, 1), (119, 90, 3), (119, 94, 1), (119, 97, 1), (103, 100, 2), (103, 104, 1)]:
    for k in range(l):
        img[y + k, x] = ACID[9] if k == l - 1 else ACID[7]
        cre[y + k, x] = True
    glow += np.exp(-((X - x) ** 2 + (Y - y - l / 2) ** 2) / 20)
glow += np.exp(-((X - 118) ** 2 + (Y - 88) ** 2) / 40) * .6
g = np.clip(glow, 0, 1)
halo = ~cre & (g > .4 + DITH * .6)
img = np.where(halo[..., None], img * .7 + tone(ACID, .15 + g * .3) * .3, img)

# ---------------- selective outline ----------------
outl = grow(cre) & ~cre
shadow_side = np.pad(cre, 1)[:-2, 1:-1] | np.pad(cre, 1)[1:-1, :-2]          # creature above or to the left
img = np.where((outl & shadow_side)[..., None], ramp(['#040108'])[0], img)
img = np.where((outl & ~shadow_side)[..., None], img * .4 + ramp(['#2a0a2a'])[0] * .6, img)

# vignette
vd = np.hypot(X - 64, Y - 64) / 90
vig = (vd > .8) & (DITH < (vd - .8) * 3)
img = np.where(vig[..., None], img * .72, img)

Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), 'RGB').save(OUT)
print('painted', OUT)
