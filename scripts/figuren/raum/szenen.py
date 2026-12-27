"""Rendert die Bilder der App: Figurengruppen mit Schatten auf durchsichtigem Grund.
python szenen.py ziel name,… breite strahlen"""
import sys, math, time, os
import bpy, numpy as np
from mathutils import Vector, Matrix
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import modell as M, render as R

GLAS = {}
def glass(color, rough=.04):
    m = bpy.data.materials.new('glas'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Transmission Weight'].default_value = 1; b.inputs['IOR'].default_value = 1.42; return m
def put(kind, mat, x=0, y=0, yaw=0, size=1, lay=None, wide='rochade'):
    """Stellt eine Figur auf. lay: (Richtung in Grad) legt sie um."""
    old = set(bpy.data.objects); M.WIDE[:] = R.STYLE[wide]['wide'][kind]; m = mat() if callable(mat) else mat; bpy.context.view_layer.update(); M.BUILD[kind](); bpy.context.view_layer.update()
    new = [o for o in bpy.data.objects if o not in old and o.type == 'MESH']
    t = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Scale(size, 4)
    if lay is not None:
        # Umgefallen: kippen, bis Fußkante und Kopf gleich tief liegen, dann auf den Boden heben.
        parts = []
        for o in new:
            c = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', c); parts.append(c.reshape(-1, 3)[::3] @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.translation))
        p = np.concatenate(parts); foot, head = p[p[:, 2] < .12], p[p[:, 2] > .5]; low = lambda q, a: (q[:, 2] * math.cos(a) - q[:, 0] * math.sin(a)).min()
        a = min(np.linspace(math.radians(90), math.radians(112), 89), key=lambda a: abs(low(foot, a) - low(head, a)))
        t = Matrix.Translation((x, y, -low(p, a) * size)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Scale(size, 4) @ Matrix.Rotation(a, 4, 'Y') @ Matrix.Rotation(math.radians(lay), 4, 'Z')
    for o in new: o.data.materials.clear(); o.data.materials.append(m); o.matrix_world = t @ o.matrix_world
    return new
def disc(mat, x, y, r=.34, h=.045):
    o = M.lathe([(0, 0, 1), (r, 0, .008), (r, h, .014), (0, h, 1)], 'scheibe'); o.data.materials.clear(); o.data.materials.append(mat() if callable(mat) else mat); o.matrix_world = Matrix.Translation((x, y, 0)); return o
def stage(px, spp, catch=True):
    s = R.scene(px, spp); s.view_settings.view_transform = 'Standard'; s.view_settings.exposure = -.62
    bpy.ops.mesh.primitive_plane_add(size=40); f = bpy.context.object; f.name = 'boden'; f.is_shadow_catcher = catch
    R.world(.32, (.88, .93, 1)); R.area((-2.6, -3.1, 3.4), (1.5, 1.5), 330, (1, .95, .87)); R.area((3.1, -1.7, 1.5), (.6, 2.6), 60, (.84, .92, 1)); R.area((1.8, 3.0, 2.8), (1.6, 1.6), 190, (1, .97, .9)); return s
def camera(s, to, width, tilt, turn=0, lens=110):
    dist = width * lens / 36
    c = bpy.data.cameras.new('kamera'); c.lens = lens; o = bpy.data.objects.new('kamera', c); bpy.context.collection.objects.link(o); e, a = math.radians(tilt), math.radians(turn); to = Vector(to); o.location = to + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist; o.rotation_euler = (to - o.location).to_track_quat('-Z', 'Y').to_euler(); s.camera = o
W, B = R.PALE, R.MATERIAL['rochade']['b']; GOLD, GUN = R.MATERIAL['messing']['w'], R.MATERIAL['messing']['b']; ROT = R.MATERIAL['staunton']['b']; HONIG = R.BOX

# Name: (Seitenverhältnis Höhe/Breite, Aufbau, Kamera (Ziel, Abstand, Neigung, Drehung))
def rochade(): put('K', W, -.3, .1); put('R', W, .32, -.14)
def taktik(): put('N', W, 0, 0, -18)
def eroeffnung(): put('P', W, -.02, -.34); put('P', B, .58, .12); put('N', W, -.56, .3, -26, .98)
def endspiel(): put('K', W, -.34, .1); put('P', W, .24, -.22); put('K', B, .74, .62)
def lernen(): put('Q', W, .22, .22); put('P', W, -.38, -.2)
def meister(): put('K', GOLD, .0, .05)
def fehler(): put('K', B, -.36, .22, -26, 1, 0)
def remis(): put('K', W, -.34, .02); put('K', B, .34, .02)
def sieg(): put('Q', W, -.28, .34); put('K', B, -.22, -.18, -22, .96, 0)
def niederlage(): put('Q', B, -.28, .34); put('K', W, -.22, -.18, -22, .96, 0)
def reihe(): [put(k, W if i % 2 == 0 else B, -1.55 + i * .62, .05 * (i % 2), -14 if k == 'N' else 0) for i, k in enumerate('PNBRQK')]
def blind(): put('N', lambda: glass((.93, .97, .95)), 0, 0, -18)
def springer():
    for i, p in enumerate([(-.86, -.3), (-.02, .34), (.8, -.24)]): disc(GUN if i % 2 else HONIG, *p)
    for o in put('N', W, .8, -.24, -18, .86): o.matrix_world = Matrix.Translation((0, 0, .045)) @ o.matrix_world
def partie(): put('K', W, -.56, .1); put('Q', W, -1.18, .3); put('N', B, .3, -.1, 166); put('R', B, .92, .26)
def aufgabe(): put('N', W, -.34, -.04, -18); put('K', B, .4, .24)
def analyse(): put('B', W, -.3, -.06); put('B', B, .32, .16)
def karten(): put('P', W, -.62, .02); put('B', W, 0, .12); put('N', W, .6, -.06, -14)
# Bild: (Höhe/Breite, Aufbau, Kamera (Ziel, Bildbreite in Fußbreiten des Bretts, Neigung, Drehung))
SZENEN = {
    'rochade': (1, rochade, ((.08, 0, .46), 1.5, 13)), 'taktik': (1, taktik, ((.05, 0, .47), 1.24, 13)), 'eroeffnung': (1, eroeffnung, ((.06, .0, .42), 1.95, 16)), 'endspiel': (1, endspiel, ((.17, .1, .44), 1.9, 15)), 'lernen': (1, lernen, ((-.0, 0, .45), 1.45, 14)),
    'meister': (1, meister, ((.05, 0, .47), 1.24, 12)), 'fehler': (.7, fehler, ((.06, 0, .2), 1.45, 22)), 'remis': (1, remis, ((.06, 0, .46), 1.55, 13)), 'sieg': (1, sieg, ((.1, 0, .42), 1.5, 17)), 'niederlage': (1, niederlage, ((.1, 0, .42), 1.5, 17)),
    'reihe': (.36, reihe, ((.05, 0, .46), 4.1, 10)), 'blind': (1, blind, ((.05, 0, .47), 1.24, 13)), 'springer': (.62, springer, ((-.12, 0, .34), 3.15, 22)), 'partie': (.56, partie, ((-.14, .1, .46), 3.25, 13)), 'aufgabe': (1, aufgabe, ((.08, 0, .46), 1.62, 13)), 'analyse': (1, analyse, ((.05, 0, .44), 1.45, 13)), 'karten': (.72, karten, ((.05, 0, .42), 2.0, 15)),
}
def shoot(name, path, w, spp):
    ratio, build, cam = SZENEN[name]; s = stage((w, round(w * ratio)), spp); build(); camera(s, *cam); s.render.filepath = path; t = time.time(); bpy.ops.render.render(write_still=True); soften(path); print('ZEIT', name, round(time.time() - t, 1), flush=True)
def soften(path):
    i = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32); h, w = i.shape[:2]; y, x = np.mgrid[0:h, 0:w]; lum = i[..., :3].max(2)
    edge = np.clip(np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)) / (w * .16), 0, 1); edge = edge * edge * (3 - 2 * edge)
    # Nur Schatten (dunkel und halb durchsichtig) ausblenden, die Figuren bleiben, wie sie sind.
    solid = np.clip((i[..., 3] - 215) / 40, 0, 1); i[..., 3] *= solid + (1 - solid) * edge; Image.fromarray(i.astype(np.uint8)).save(path)
if __name__ == '__main__':
    out, names, w, spp = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); os.makedirs(out, exist_ok=True)
    for n in (SZENEN if names == 'alle' else names.split(',')): shoot(n, f'{out}/{n}.png', w, spp)
