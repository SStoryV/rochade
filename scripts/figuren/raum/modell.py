"""Eigene 3D-Modelle der Schachfiguren: Drehkörper aus Profilen, der Springerkopf als geschnitztes Relief. Benutzt von render.py."""
import math
import bpy
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree

# Profile von unten nach oben: (Radius, Höhe, scharfe Kante)
S = 1
def foot(r, k=1.0):
    """Fuß: senkrechter Rand, Wulst, Kehle, Absatz."""
    return [(0, 0, S), (r * .955, 0, S), (r, .012, 0), (r, .05, 0), (r * .965, .066, S), (r * .9, .07, S), (r * .925, .088, 0), (r * .9, .112, 0), (r * .8, .137 * k, 0), (r * .72, .152 * k, 0), (r * .69, .158 * k, S), (r * .705, .17 * k, 0), (r * .69, .182 * k, 0), (r * .645, .188 * k, S)]
def ring(y, r, n, h=1.0):
    """Kragen: Scheibe mit kleinem Ring darüber."""
    return [(n, y - .014, S), (r * .84, y - .008, 0), (r * .985, y + .003 * h, 0), (r, y + .012 * h, 0), (r * .97, y + .021 * h, 0), (r * .8, y + .03 * h, 0), (n * 1.12, y + .035 * h, S), (n * 1.3, y + .044 * h, 0), (n * 1.3, y + .054 * h, 0), (n * 1.06, y + .063 * h, S)]
WIDE = [1, 1, 1]
def ball(y, r, neck):
    a0 = math.asin(min(1, neck / r)); q = r * WIDE[1] / WIDE[2]; mid = y + math.cos(a0) * (q - r); return [(max(0, math.sin(a) * r), mid - math.cos(a) * q, 0) for a in np.linspace(a0, math.pi, 22)]

def catmull(p, n=14):
    p = np.array(p, float)
    if len(p) == 2: return np.linspace(p[0], p[1], 6)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]; t0 = 0; t1 = t0 + math.dist(a, b) ** .5 + 1e-9; t2 = t1 + math.dist(b, c) ** .5 + 1e-9; t3 = t2 + math.dist(c, d) ** .5 + 1e-9
        for t in np.linspace(t1, t2, n, endpoint=i == len(q) - 3):
            A1 = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b; A2 = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c; A3 = (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d
            B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2; B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3; out.append((t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2)
    return np.array(out)

def smooth_profile(p):
    out, run = [], [p[0][:2]]
    for i in range(1, len(p)):
        run.append(p[i][:2])
        if p[i][2] or i == len(p) - 1:
            c = catmull(run); out.append(c if not out else c[1:]); run = [p[i][:2]]
    q = np.vstack(out); q[:, 0] = np.maximum(q[:, 0], 0); return q

def mesh(name, v, f, smooth=True, uv=None):
    m = bpy.data.meshes.new(name); m.from_pydata(v, [], f); m.update()
    if smooth: m.shade_smooth()
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); return o

def lathe(profile, name='drehkoerper', n=240, warp=None, extra=0):
    """extra: Zahl der Zwischenringe für Teile, die warp verformt."""
    q = smooth_profile(profile); foot_w, head_w, tall = WIDE; t = np.clip((q[:, 1] - .13) / .2, 0, 1); q = np.stack([q[:, 0] * (foot_w + (head_w - foot_w) * t * t * (3 - 2 * t)), q[:, 1] * tall], 1)
    a = np.linspace(0, 2 * math.pi, n, endpoint=False); k = len(q); R = np.repeat(q[:, :1], n, 1); Y = np.repeat(q[:, 1:2], n, 1)
    if warp: R, Y = warp(R, Y, a[None], np.arange(k)[:, None])
    v = np.stack([R * np.cos(a), R * np.sin(a), Y], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(k - 1), np.arange(n), indexing='ij'); a0 = i * n + j; a1 = i * n + (j + 1) % n
    o = mesh(name, v.tolist(), np.stack([a0, a1, a1 + n, a0 + n], -1).reshape(-1, 4).tolist())
    e = o.modifiers.new('kanten', 'EDGE_SPLIT'); e.split_angle = math.radians(42); return o

def cut(o, tool):
    m = o.modifiers.new('schnitt', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = tool; m.solver = 'EXACT'; tool.hide_render = True; tool.hide_viewport = True
    # Schnitt vor dem Trennen der Kanten ausführen.
    while o.modifiers[0].name != m.name: o.modifiers.move(len(o.modifiers) - 1, 0)

def prism(pts, depth, name, bevel=.006):
    """Umriss in x und z, nach y ausgezogen und gerundet."""
    n = len(pts); v = [(x, -depth / 2, z) for x, z in pts] + [(x, depth / 2, z) for x, z in pts]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    o = mesh(name, v, f, False); b = o.modifiers.new('rund', 'BEVEL'); b.width = bevel; b.segments = 5; b.limit_method = 'ANGLE'; o.data.shade_smooth(); return o

# ---- Springerkopf -------------------------------------------------------------------------------------------------
# Umriss gegen den Uhrzeigersinn ab Brust unten links, Blick nach links.
HORSE = [(-.168, .04), (-.176, .14), (-.194, .225), (-.202, .3), (-.186, .364), (-.15, .42), (-.114, .468), (-.1, .506), (-.119, .53), (-.158, .522), (-.2, .503), (-.24, .489), (-.273, .498), (-.295, .526), (-.303, .566), (-.292, .607), (-.263, .654), (-.231, .702), (-.204, .752), (-.18, .8), (-.15, .842), (-.112, .874), (-.066, .892), (-.012, .894), (.05, .882), (.11, .848), (.158, .793), (.194, .716), (.213, .625), (.215, .53), (.204, .435), (.191, .345), (.186, .25), (.19, .14), (.194, .04)]
def field(res=1150):
    import os; f = f'/tmp/relief-{res}.npz' if not os.environ.get('RELIEF') else os.environ['RELIEF'] + f'/relief-{res}.npz'
    if os.path.exists(f): d = np.load(f); return d['X'], d['Y'], d['Z'], d['ins'], res
    r = _field(res); np.savez(f, X=r[0], Y=r[1], Z=r[2], ins=r[3]); return r
def _field(res):
    x0, x1, y0, y1 = -.34, .27, .165, .985; W = int((x1 - x0) * res); H = int((y1 - y0) * res)
    X, Y = np.meshgrid(x0 + (np.arange(W) + .5) / res, y0 + (np.arange(H) + .5) / res)
    c = catmull(HORSE + [HORSE[0]], 24)
    from PIL import Image, ImageDraw
    def paint(poly, k=4):
        im = Image.new('L', (W * k, H * k)); ImageDraw.Draw(im).polygon([((x - x0) * res * k, (y - y0) * res * k) for x, y in poly], fill=255); return np.asarray(im.resize((W, H), Image.BOX), float) / 255
    P = np.stack([X.ravel(), Y.ravel()], 1)
    def dist(poly):
        """Abstand zu einem Linienzug, Lage darauf (0 bis 1) und Seite (rechts der Laufrichtung negativ)."""
        p = catmull(poly, 40) if len(poly) > 2 else np.linspace(poly[0], poly[1], 90); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); t = np.linspace(0, L[-1], max(200, int(L[-1] * 3000))); q = np.stack([np.interp(t, L, p[:, 0]), np.interp(t, L, p[:, 1])], 1)
        d, i = cKDTree(q).query(P, workers=-1); T = np.gradient(q, axis=0); sd = np.sign(T[i, 0] * (P[:, 1] - q[i, 1]) - T[i, 1] * (P[:, 0] - q[i, 0])); return d.reshape(X.shape), (t[i] / L[-1]).reshape(X.shape), sd.reshape(X.shape)
    g = lambda d, s: np.exp(-d * d / (2 * s * s)); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); hyp = np.hypot
    inside = paint(c) > .5
    # Mähne: Strähnen vom Kamm zum Rücken, der Rand wird leicht gezackt.
    crest = [(-.045, .893), (.03, .848), (.078, .785), (.108, .71), (.12, .62), (.118, .53), (.112, .44), (.112, .35), (.122, .25), (.138, .15), (.15, .05)]
    back = [(-.066, .892), (-.012, .894), (.05, .882), (.11, .848), (.158, .793), (.194, .716), (.213, .625), (.215, .53), (.204, .435), (.191, .345), (.186, .25), (.19, .14), (.194, .04)]
    dc, tc, sc = dist(crest); db, tb, _ = dist(back); u = np.clip(dc / (dc + db + 1e-6), 0, 1); mane = (sc > 0) & (tc > .004)
    locks = 11.5; phase = tc * locks - u ** 1.35 * .95; fr = phase - np.floor(phase)
    lock = np.clip(np.where(fr < .8, fr / .8, (1 - fr) / .2), 0, 1); lock = np.sin(lock * math.pi / 2)
    notch = .011 * (1 - np.sin(np.clip(((tb * locks - .95) % 1), 0, 1) * math.pi)) ** 2 * sm(.05, .12, tb) * sm(1, .93, tb)
    D = dist(HORSE + [HORSE[0]])[0]; D = np.where(inside, np.maximum(0, D - np.where(mane & (db < .05), notch, 0)), 0); inside = D > 0
    # Grundkörper: rundlich aufgeblasen, je nach Gegend unterschiedlich dick.
    T = .128 - .05 * sm(-.14, -.27, X) * sm(.44, .52, Y) - .028 * sm(.62, .84, Y) + .04 * sm(.42, .22, Y); R = .115 - .035 * sm(-.12, -.24, X) * sm(.46, .54, Y)
    z = T * np.sqrt(np.clip(1 - (1 - np.minimum(D / R, 1)) ** 2, 0, 1))
    # Hals: Mulde hinter der Backe, Muskel zur Brust.
    z -= .012 * g(dist([(-.055, .5), (-.015, .56), (.02, .64), (.02, .73)])[0], .03); z += .012 * g(dist([(.02, .6), (-.02, .46), (-.08, .33), (-.11, .23)])[0], .045)
    # Mähne
    m = np.where(mane, sm(0, .02, dc), 0); z -= .017 * g(dc, .0075) * (tc > .004) * (tc < .999); z += m * (.004 + .015 * lock - .006) * sm(0, .012, D)
    z -= m * .012 * g(np.minimum(fr, 1 - fr), .05) * sm(0, .016, db)
    # Backe mit klarer Unterkante
    jaw = [(-.02, .8), (.004, .745), (.004, .685), (-.02, .625), (-.06, .583), (-.11, .565), (-.16, .56)]; dj, tj, sj = dist(jaw)
    z += .016 * g(hyp((X + .068) / 1.05, Y - .675), .062) ; z += .0075 * np.where(sj < 0, 0, sm(.0, .012, dj) * g(dj, .045)); z -= .0175 * g(dj, .0075) * sm(0, .08, tj) * sm(1, .8, tj)
    # Nasenrücken und Jochbein
    z += .0085 * g(dist([(-.15, .755), (-.19, .69), (-.222, .63), (-.245, .59)])[0], .0135); z -= .007 * g(dist([(-.135, .715), (-.165, .65), (-.195, .6)])[0], .014)
    # Maul, Lippen, Nüster
    dm, tm, _ = dist([(-.302, .541), (-.27, .546), (-.236, .551), (-.206, .546), (-.188, .534)]); z -= .021 * g(dm, .0048) * sm(1, .75, tm); z += .006 * g(np.abs(dm - .014), .007) * sm(1, .6, tm)
    nx, ny = X + .264, Y - .598; un, vn = nx * .55 + ny * .835, nx * .835 - ny * .55; z -= .023 * g(hyp(un * .62, vn), .0085); z += .0085 * g(np.abs(hyp(un * .66, vn) - .021), .0062) * sm(-.02, .01, un)
    # Auge mit Lidern und Braue
    ex, ey = X + .137, Y - .757; a, b = ex * .76 + ey * .65, -ex * .65 + ey * .76; almond = hyp(a * .6, b * (1.05 + 5 * np.abs(a)))
    z -= .03 * g(almond, .02); z += .035 * g(hyp(a * .82, b * 1.02), .0125); z += .0125 * g(dist([(-.178, .732), (-.163, .772), (-.133, .797), (-.098, .802)])[0], .0068); z += .0065 * g(dist([(-.172, .722), (-.14, .728), (-.104, .756)])[0], .0055)
    # Stirnlocke
    for p, q, s in [((-.1, .884), (-.166, .818), .0062), ((-.078, .892), (-.14, .822), .0062), ((-.052, .894), (-.108, .832), .0062)]: z -= .0095 * g(dist([p, ((p[0] + q[0]) / 2 - .012, (p[1] + q[1]) / 2 + .006), q])[0], s)
    z = np.where(inside, np.maximum(z, .0015), 0); w = np.clip(D / .006, 0, 1); z = z * (1 - w) + w * nd.gaussian_filter(z, 1.5)
    return X, Y, np.where(inside, z, 0), inside, res

def horse(name='kopf', step=1):
    X, Y, Z, ins, res = field(); X, Y, Z, ins = (a[::step, ::step] for a in (X, Y, Z, ins)); H, W = Z.shape; idx = np.arange(H * W).reshape(H, W)
    quad = ins[:-1, :-1] | ins[1:, :-1] | ins[:-1, 1:] | ins[1:, 1:]; a, b, c, d = idx[:-1, :-1][quad], idx[:-1, 1:][quad], idx[1:, 1:][quad], idx[1:, :-1][quad]; F = np.stack([a, b, c, d], -1)
    V = np.stack([X, -Z, Y], -1).reshape(-1, 3); V2 = V.copy(); V2[:, 1] *= -1
    use = np.unique(F); new = np.full(H * W, -1); new[use] = np.arange(len(use)); f1 = new[F]; f2 = f1[:, ::-1] + len(use)
    m = bpy.data.meshes.new(name); v = np.vstack([V[use], V2[use]]); f = np.vstack([f1, f2]); m.vertices.add(len(v)); m.vertices.foreach_set('co', v.ravel().astype('f')); m.loops.add(f.size); m.loops.foreach_set('vertex_index', f.ravel().astype('i')); m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', np.arange(0, f.size, 4).astype('i')); m.update(calc_edges=True); m.validate(); m.shade_smooth()
    fine = np.clip((nd.gaussian_filter(Z, 5 / step) - Z) * 230, 0, 1); wide = np.clip((nd.gaussian_filter(Z, 14 / step) - Z) * 45, 0, 1); cav = np.clip(fine * .75 + wide * .45, 0, 1).ravel()[use]; at = m.attributes.new('kerbe', 'FLOAT', 'POINT'); at.data.foreach_set('value', np.concatenate([cav, cav]).astype('f'))
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); return o

def ear(side):
    """Ein Ohr: spitz zulaufend, nach vorn gebogen, mit Mulde nach vorn außen."""
    n, k = 72, 46; t = np.linspace(0, 1, k)[:, None]; a = np.linspace(0, 2 * math.pi, n, endpoint=False)[None]; r = .05 * np.sin(np.clip(t * .82 + .2, 0, 1) * math.pi) ** .62 * (1 - t) ** .32; front = np.angle(np.exp(1j * (a - math.radians(205)))); cup = 1 - .74 * np.exp(-(front / .62) ** 2) * np.sin(np.clip(t * 1.06, 0, 1) * math.pi) ** .5
    x = np.cos(a) * r * cup * .92; y = np.sin(a) * r * cup * .78; h = t * .16; bend = -.02 * t ** 1.8 + .014 * np.sin(t * math.pi)
    v = np.stack([x + bend, y + .012 * t, h + 0 * a], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(k - 1), np.arange(n), indexing='ij'); a0 = i * n + j; a1 = i * n + (j + 1) % n
    o = mesh('ohr', v.tolist(), np.stack([a0, a1, a1 + n, a0 + n], -1).reshape(-1, 4).tolist()); o.location = (-.083, -.047 * side, .862); o.scale = (1, side, 1); o.rotation_euler = (math.radians(12) * side, math.radians(-14), 0); return o

# ---- Figuren ------------------------------------------------------------------------------------------------------
def pawn(): return [lathe([*foot(.232), (.118, .222, 0), (.088, .27, 0), (.076, .33, 0), (.072, .372, 0), *ring(.392, .128, .07), *ball(.545, .118, .066)])]
def rook():
    o = lathe([*foot(.262), (.158, .222, 0), (.137, .29, 0), (.13, .36, 0), (.134, .425, 0), (.143, .458, S), (.172, .468, 0), (.18, .482, 0), (.172, .497, 0), (.158, .503, S), (.17, .525, 0), (.196, .55, 0), (.203, .568, S), (.203, .706, 0), (.196, .714, S), (.146, .714, 0), (.14, .708, S), (.14, .64, S), (0, .64, S)])
    for i in range(3):
        a = i * math.pi / 3 + math.pi / 6; bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, .705 * WIDE[2]), rotation=(0, 0, a)); t = bpy.context.object; t.scale = (.8, .07 * WIDE[1], .1); cut(o, t)
    return [o]
def bishop():
    o = lathe([*foot(.25), (.128, .225, 0), (.094, .3, 0), (.078, .39, 0), (.072, .47, 0), *ring(.49, .142, .072), (.082, .57, 0), (.113, .602, 0), (.131, .655, 0), (.128, .715, 0), (.105, .782, 0), (.068, .84, 0), (.032, .876, S), *ball(.898, .034, .024)])
    a = math.radians(40); bpy.ops.mesh.primitive_cube_add(size=1, location=(.094 * WIDE[1], 0, .768 * WIDE[2]), rotation=(0, a, 0)); t = bpy.context.object; t.scale = (.027, .8, .21); cut(o, t); return [o]
def queen():
    """Krone mit acht ausgestellten Zacken, innen Kuppel mit Kugel."""
    n = 8; tip = .062
    def warp(R, Y, a, k):
        c = np.abs(np.cos((a - math.pi / 2) * n / 2 + math.pi / 2)) ** 1.25; low, top = .80 * WIDE[2], .878 * WIDE[2]; w = np.clip((Y - low) / (top - low), 0, 1) * (R > .118 * WIDE[1]); down = (1 - c) * tip * w; return R - .012 * WIDE[1] * (1 - c) * w, Y - down
    crown = lathe([*foot(.272), (.142, .23, 0), (.106, .32, 0), (.088, .42, 0), (.08, .52, 0), *ring(.543, .158, .08), (.088, .63, 0), (.097, .685, 0), (.121, .74, 0), (.156, .79, 0), (.176, .83, 0), (.195, .871, 0), (.198, .878, 0), (.192, .88, 0), (.172, .846, 0), (.15, .815, 0), (.12, .8, S), (0, .8, S)], warp=warp)
    dome = lathe([(.0, .78, S), (.138, .78, S), (.14, .81, 0), (.128, .842, 0), (.1, .872, 0), (.06, .893, 0), (.036, .9, S), *ball(.934, .042, .03)], 'kuppel'); return [crown, dome]
def king():
    o = lathe([*foot(.28), (.148, .232, 0), (.112, .33, 0), (.092, .44, 0), (.084, .54, 0), *ring(.565, .166, .083), (.092, .655, 0), (.102, .71, 0), (.128, .775, 0), (.16, .828, 0), (.166, .842, S), (.166, .858, S), (.158, .866, S), (.13, .882, 0), (.08, .902, 0), (.044, .91, S), (.044, .922, 0), (.032, .93, S), (0, .93, S)])
    h = [(-.017, .92), (-.024, .956), (-.062, .948), (-.062, 1.004), (-.024, .996), (-.03, 1.046), (.03, 1.046), (.024, .996), (.062, 1.004), (.062, .948), (.024, .956), (.017, .92)]
    w = (WIDE[0] + WIDE[1]) / 2; return [o, prism([(x * w * 1.1, y * WIDE[2]) for x, y in h], .04 * w, 'kreuz', .008)]
def knight():
    h = horse(); w = WIDE[1] ** .55 * WIDE[0] ** .45; h.scale = (w, w, WIDE[2]); e = [ear(1), ear(-1)]
    for o in e: o.location.x *= w; o.location.y *= w; o.location.z *= WIDE[2]; o.scale = (w, o.scale[1] * w, WIDE[2])
    return [lathe([*foot(.262), (.186, .196, 0), (.205, .2, 0), (.212, .211, 0), (.205, .222, 0), (.19, .226, S), (0, .226, S)]), h, *e]
BUILD = {'K': king, 'Q': queen, 'R': rook, 'B': bishop, 'N': knight, 'P': pawn}
