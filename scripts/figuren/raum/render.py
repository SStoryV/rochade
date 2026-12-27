"""Rendert Figurensätze. python render.py ziel stil figuren farben größe strahlen"""
import sys, math, time, os
import bpy, numpy as np
from mathutils import Vector, Matrix
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import modell as M

STOUT = {'K': (1.2, 1.5, .925), 'Q': (1.22, 1.5, .945), 'R': (1.2, 1.36, 1.05), 'B': (1.2, 1.44, .95), 'N': (1.2, 1.32, .97), 'P': (1.24, 1.56, 1.06)}
SLIM = {'K': (1.05, 1.18, .965), 'Q': (1.07, 1.2, .975), 'R': (1.06, 1.12, 1.06), 'B': (1.06, 1.2, .985), 'N': (1.06, 1.14, .975), 'P': (1.08, 1.24, 1.08)}
STYLE = {  # Breiten (Fuß, Kopf) und Höhe je Figur, Bildausschnitt, Neigung, Rand unten
    'rochade': dict(wide=STOUT, scale=1.07, tilt=9, foot=.045), 'elfenbein': dict(wide=STOUT, scale=1.07, tilt=9, foot=.045), 'staunton': dict(wide=SLIM, scale=1.11, tilt=13, foot=.045), 'messing': dict(wide=STOUT, scale=1.07, tilt=9, foot=.045), 'marmor': dict(wide=STOUT, scale=1.07, tilt=9, foot=.045),
}
def node(m, t, **k):
    n = m.node_tree.nodes.new(t)
    for a, v in k.items(): setattr(n, a, v)
    return n
def base(name, color, rough, coat, coat_rough):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = coat_rough; return m, b
def mix(m, fac, a, b, kind='MIX'):
    n = node(m, 'ShaderNodeMix', data_type='RGBA', blend_type=kind)
    for i, v in ((0, fac), (6, a), (7, b)):
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        elif isinstance(v, tuple): n.inputs[i].default_value = (*v, 1)
        else: m.node_tree.links.new(v, n.inputs[i])
    return n.outputs[2]
def patina(m, b, color, dark):
    at = node(m, 'ShaderNodeAttribute', attribute_name='kerbe'); m.node_tree.links.new(mix(m, at.outputs['Fac'], color, dark), b.inputs['Base Color'])
def ivory():
    m, b = base('elfenbein', (.88, .81, .68), .34, .3, .16); b.inputs['Subsurface Weight'].default_value = .1; b.inputs['Subsurface Radius'].default_value = (.05, .035, .02); b.inputs['Subsurface Scale'].default_value = .25; patina(m, b, (.88, .81, .68), (.22, .13, .07)); return m
def onyx():
    m, b = base('onyx', (.021, .019, .021), .3, .45, .12); patina(m, b, (.021, .019, .021), (.001, .001, .001)); return m
def wood(light, dark, streak, rough, coat, ring=26., fine=.35):
    """Gedrechseltes Holz: Jahresringe um eine Achse neben der Figur, dazu senkrechte Fasern."""
    m, b = base('holz', light, rough, coat, .14); L = m.node_tree.links; tc = node(m, 'ShaderNodeTexCoord'); mp = node(m, 'ShaderNodeMapping'); mp.inputs['Location'].default_value = (.52, .4, 0); L.new(tc.outputs['Object'], mp.inputs[0])
    st = node(m, 'ShaderNodeMapping'); st.inputs['Scale'].default_value = (5, 5, 1.2); L.new(tc.outputs['Object'], st.inputs[0]); nz = node(m, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1; nz.inputs['Detail'].default_value = 3; L.new(st.outputs[0], nz.inputs[0])
    va = node(m, 'ShaderNodeVectorMath', operation='MULTIPLY'); va.inputs[1].default_value = (1, 1, .06); L.new(mp.outputs[0], va.inputs[0]); ln = node(m, 'ShaderNodeVectorMath', operation='LENGTH'); L.new(va.outputs[0], ln.inputs[0])
    ad = node(m, 'ShaderNodeMath', operation='MULTIPLY_ADD'); ad.inputs[1].default_value = .1; L.new(nz.outputs[0], ad.inputs[0]); L.new(ln.outputs['Value'], ad.inputs[2]); mu = node(m, 'ShaderNodeMath', operation='MULTIPLY'); mu.inputs[1].default_value = ring; L.new(ad.outputs[0], mu.inputs[0]); fr = node(m, 'ShaderNodeMath', operation='FRACT'); L.new(mu.outputs[0], fr.inputs[0])
    rp = node(m, 'ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = 0; rp.color_ramp.elements[0].color = (*light, 1); rp.color_ramp.elements[1].position = .86; rp.color_ramp.elements[1].color = (*dark, 1); e = rp.color_ramp.elements.new(.99); e.color = (*light, 1); L.new(fr.outputs[0], rp.inputs[0])
    fm = node(m, 'ShaderNodeMapping'); fm.inputs['Scale'].default_value = (95, 95, 5); L.new(tc.outputs['Object'], fm.inputs[0]); fn = node(m, 'ShaderNodeTexNoise'); fn.inputs['Scale'].default_value = 1; fn.inputs['Detail'].default_value = 4; L.new(fm.outputs[0], fn.inputs[0]); fs = node(m, 'ShaderNodeMapRange'); fs.inputs[1].default_value = .45; fs.inputs[2].default_value = .72; fs.inputs[4].default_value = fine; L.new(fn.outputs[0], fs.inputs[0])
    c = mix(m, fs.outputs[0], rp.outputs[0], streak); at = node(m, 'ShaderNodeAttribute', attribute_name='kerbe'); L.new(mix(m, at.outputs['Fac'], c, tuple(x * .16 for x in dark)), b.inputs['Base Color'])
    bp = node(m, 'ShaderNodeBump'); bp.inputs['Strength'].default_value = .05; bp.inputs['Distance'].default_value = .01; L.new(fn.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); return m
def metal(color, rough):
    m, b = base('metall', color, rough, 0, .1); b.inputs['Metallic'].default_value = 1; patina(m, b, color, tuple(x * .06 for x in color)); return m
def marble(color, vein, dark, rough=.2):
    m, b = base('marmor', color, rough, .4, .08); L = m.node_tree.links; tc = node(m, 'ShaderNodeTexCoord'); n1 = node(m, 'ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 3.2; n1.inputs['Detail'].default_value = 6; n1.inputs['Distortion'].default_value = 1.1; L.new(tc.outputs['Object'], n1.inputs[0])
    ab = node(m, 'ShaderNodeMath', operation='SUBTRACT'); ab.inputs[1].default_value = .5; L.new(n1.outputs[0], ab.inputs[0]); aa = node(m, 'ShaderNodeMath', operation='ABSOLUTE'); L.new(ab.outputs[0], aa.inputs[0]); mr = node(m, 'ShaderNodeMapRange'); mr.inputs[1].default_value = 0; mr.inputs[2].default_value = .05; mr.inputs[3].default_value = .75; mr.inputs[4].default_value = 0; L.new(aa.outputs[0], mr.inputs[0])
    n2 = node(m, 'ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 1.6; n2.inputs['Detail'].default_value = 3; L.new(tc.outputs['Object'], n2.inputs[0]); c = mix(m, n2.outputs[0], color, dark); c = mix(m, mr.outputs[0], c, vein); at = node(m, 'ShaderNodeAttribute', attribute_name='kerbe'); L.new(mix(m, at.outputs['Fac'], c, tuple(x * .2 for x in dark)), b.inputs['Base Color']); b.inputs['Subsurface Weight'].default_value = .06; b.inputs['Subsurface Radius'].default_value = (.04, .04, .04); b.inputs['Subsurface Scale'].default_value = .2; return m
BOX = lambda: wood((.80, .585, .335), (.64, .42, .205), (.52, .32, .15), .36, .35, 24., .3)
PALE = lambda: wood((.90, .80, .63), (.80, .675, .485), (.68, .53, .35), .36, .35, 24., .22)
MATERIAL = {'rochade': {'w': PALE, 'b': lambda: wood((.040, .026, .021), (.017, .011, .010), (.009, .006, .006), .3, .5, 20., .6)}, 'elfenbein': {'w': ivory, 'b': onyx}, 'staunton': {'w': BOX, 'b': lambda: wood((.155, .042, .020), (.055, .016, .010), (.025, .008, .006), .28, .55, 20., .6)}, 'messing': {'w': lambda: metal((.93, .72, .36), .24), 'b': lambda: metal((.10, .105, .115), .27)}, 'marmor': {'w': lambda: marble((.84, .83, .80), (.36, .35, .34), (.74, .73, .71)), 'b': lambda: marble((.020, .055, .042), (.36, .48, .42), (.008, .024, .018))}}

def area(loc, size, power, color=(1, 1, 1), to=(0, 0, .45)):
    l = bpy.data.lights.new('licht', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power; l.color = color; o = bpy.data.objects.new('licht', l); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o); return o
def scene(px, spp, transparent=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = spp; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.max_bounces = 6; s.render.film_transparent = transparent; s.render.resolution_x, s.render.resolution_y = px if isinstance(px, tuple) else (px, px); s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    s.world = bpy.data.worlds.new('welt'); s.world.use_nodes = True; return s
def world(v, c=(1, 1, 1)): b = bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = v
def light(c):
    if c == 'w': world(.2, (.86, .92, 1)); area((-2.1, -2.7, 2.7), (1.3, 1.3), 185, (1, .97, .92)); area((2.7, -1.5, 1.1), (.4, 2.4), 16, (.85, .92, 1)); area((1.7, 2.2, 2.4), (1.2, 1.2), 60)
    else: world(.42, (.88, .93, 1)); area((-2.3, -2.2, 2.5), (.9, 1.9), 210, (1, .97, .93)); area((2.5, -1.3, 1.3), (.42, 2.4), 125, (.82, .9, 1)); area((1.5, 2.4, 2.3), (1.3, 1.3), 190, (.9, .95, 1))
def place(kind, style, c, yaw=None):
    M.WIDE[:] = STYLE[style]['wide'][kind]; m = MATERIAL[style][c](); bpy.context.view_layer.update(); o = M.BUILD[kind](); bpy.context.view_layer.update()
    for x in o: x.data.materials.clear(); x.data.materials.append(m)
    r = Matrix.Rotation(math.radians(-13 if yaw is None and kind == 'N' else yaw or 0), 4, 'Z')
    for x in bpy.context.collection.objects:
        if x.type == 'MESH' and x.name != 'boden' and not x.get('steht'): x.matrix_world = r @ x.matrix_world; x['steht'] = 1
    return o
def shot(kind, c, style, path, px, spp):
    st = STYLE[style]; s = scene(px * 2, spp); place(kind, style, c); light(c); cam = bpy.data.cameras.new('kamera'); cam.type = 'ORTHO'; cam.ortho_scale = st['scale']; o = bpy.data.objects.new('kamera', cam); bpy.context.collection.objects.link(o); e = math.radians(st['tilt']); mid = .49; o.location = (0, -4 * math.cos(e), mid + 4 * math.sin(e)); o.rotation_euler = (math.pi / 2 - e, 0, 0); s.camera = o; s.render.filepath = path + '.roh.png'
    t = time.time(); bpy.ops.render.render(write_still=True); finish(path, c, px, st['foot']); print('ZEIT', style, kind, c, round(time.time() - t, 1), flush=True)
def finish(path, c, px, foot):
    """Verkleinern, auf die Grundlinie setzen, feine Kontur und Schatten am Fuß."""
    a = Image.open(path + '.roh.png').convert('RGBA'); os.remove(path + '.roh.png'); n = np.asarray(a.convert('RGBa').resize((px, px), Image.LANCZOS), float) / 255; al = n[..., 3]; rows = np.where(al.max(1) > .5)[0]; cols = np.where(al.max(0) > .5)[0]; dy = round(px * (1 - foot)) - rows[-1]; dx = round((px - 1 - cols[0] - cols[-1]) / 2); n = np.roll(np.roll(n, dy, 0), dx, 1); al = n[..., 3]
    from scipy import ndimage as nd
    k = px / 320; edge = np.clip(nd.gaussian_filter(al, 1.7 * k) * 2.1, 0, 1); lc, la = ((.27, .17, .09), .62) if c == 'w' else ((.93, .93, .95), .2)
    y, x = np.mgrid[0:px, 0:px]; w = (cols[-1] - cols[0]) / 2; b = px * (1 - foot) - 5 * k
    def blot(ox, oy, rx, ry, v): return v * np.exp(-(((x - px / 2 - ox) / rx) ** 2 + ((y - b - oy) / ry) ** 2) ** 1.25)
    sh = np.clip(blot(w * .16, 1 * k, w * 1.13, 13 * k, .42) + blot(w * .04, 2 * k, w * .98, 6.5 * k, .4), 0, .75)
    out = np.zeros((px, px, 4)); out[..., 3] = sh; col = np.array((.05, .03, .02)); out[..., :3] = col * sh[..., None]
    e = edge * la; out = out * (1 - e[..., None]) + np.concatenate([np.array(lc) * e[..., None], e[..., None]], -1); out = out * (1 - al[..., None]) + n; q = out[..., 3:]; rgb = np.where(q > 0, out[..., :3] / np.maximum(q, 1e-4), 0)
    Image.fromarray((np.clip(np.concatenate([rgb, q], -1), 0, 1) * 255 + .5).astype('uint8'), 'RGBA').save(path + '.png')
if __name__ == '__main__':
    out, style, kinds, colors, px, spp = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5]), int(sys.argv[6]); os.makedirs(out, exist_ok=True)
    for c in colors:
        for k in kinds: shot(k, c, style, f'{out}/{c}{k}', px, spp)
