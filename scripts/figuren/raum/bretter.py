"""Rendert die Bretter von oben: jedes Feld ein eigenes Stück Holz oder Stein. python bretter.py ziel name größe strahlen"""
import sys, math, os, time
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from render import node, base, mix, scene, area, world

def veneer(light, dark, pore, along=0, rough=.42, rings=5.5, pores=.55, tone=.12):
    """Furnier: Jahresringe als verzogene Bänder, feine Fasern und Poren. Jedes Feld liest eine andere Stelle des Stammes."""
    m, b = base('furnier', light, rough, .18, .2); L = m.node_tree.links; tc = node(m, 'ShaderNodeTexCoord'); oi = node(m, 'ShaderNodeObjectInfo')
    of = node(m, 'ShaderNodeVectorMath', operation='SCALE'); cb = node(m, 'ShaderNodeCombineXYZ'); wn = node(m, 'ShaderNodeTexWhiteNoise', noise_dimensions='1D'); L.new(oi.outputs['Random'], wn.inputs['W']); L.new(wn.outputs['Color'], of.inputs[0]); of.inputs['Scale'].default_value = 37
    ad = node(m, 'ShaderNodeVectorMath', operation='ADD'); L.new(tc.outputs['Object'], ad.inputs[0]); L.new(of.outputs[0], ad.inputs[1]); rt = node(m, 'ShaderNodeMapping'); rt.inputs['Rotation'].default_value = (0, 0, math.pi / 2 * along); L.new(ad.outputs[0], rt.inputs[0]); p = rt.outputs[0]
    def noise(scale, detail=2, rough_=.5, dist=0):
        mp = node(m, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; L.new(p, mp.inputs[0]); n = node(m, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough_; n.inputs['Distortion'].default_value = dist; L.new(mp.outputs[0], n.inputs[0]); return n.outputs[0]
    def rng(v, a, b_, c=0, d=1):
        r = node(m, 'ShaderNodeMapRange'); [r.inputs.__getitem__(i + 1).__setattr__('default_value', x) for i, x in enumerate((a, b_, c, d))]; L.new(v, r.inputs[0]); return r.outputs[0]
    sep = node(m, 'ShaderNodeSeparateXYZ'); L.new(p, sep.inputs[0]); big = noise((.22, .8, 1), 1.5, .4); s1 = node(m, 'ShaderNodeMath', operation='MULTIPLY_ADD'); s1.inputs[1].default_value = 1.35; L.new(big, s1.inputs[0]); L.new(sep.outputs[1], s1.inputs[2]); s2 = node(m, 'ShaderNodeMath', operation='MULTIPLY'); s2.inputs[1].default_value = rings; L.new(s1.outputs[0], s2.inputs[0]); fr = node(m, 'ShaderNodeMath', operation='FRACT'); L.new(s2.outputs[0], fr.inputs[0])
    rp = node(m, 'ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].position = 0; e[0].color = (0, 0, 0, 1); e[1].position = .8; e[1].color = (1, 1, 1, 1); x = e.new(.97); x.color = (.05, .05, .05, 1); L.new(fr.outputs[0], rp.inputs[0])
    c = mix(m, rng(rp.outputs[0], 0, 1, 0, .6), light, dark); c = mix(m, rng(noise((.35, 2.6, 1), 3), .35, .7, 0, .55), c, dark); c = mix(m, rng(noise((.9, 55, 1), 4, .6), .42, .72, 0, .6), c, dark); c = mix(m, rng(noise((3.2, 130, 1), 2), .6, .69, 0, pores), c, pore)
    hv = node(m, 'ShaderNodeHueSaturation'); L.new(rng(oi.outputs['Random'], 0, 1, 1 - tone, 1 + tone), hv.inputs['Value']); L.new(c, hv.inputs['Color']); L.new(hv.outputs[0], b.inputs['Base Color'])
    bp = node(m, 'ShaderNodeBump'); bp.inputs['Strength'].default_value = .12; bp.inputs['Distance'].default_value = .004; L.new(noise((4, 120, 1), 2), bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); return m
def stone(a, b_, vein, amount=.6, scale=1.1, rough=.24, grit=0.):
    m, b = base('stein', a, rough, .25, .1); L = m.node_tree.links; tc = node(m, 'ShaderNodeTexCoord'); oi = node(m, 'ShaderNodeObjectInfo'); wn = node(m, 'ShaderNodeTexWhiteNoise', noise_dimensions='1D'); L.new(oi.outputs['Random'], wn.inputs['W']); of = node(m, 'ShaderNodeVectorMath', operation='SCALE'); L.new(wn.outputs['Color'], of.inputs[0]); of.inputs['Scale'].default_value = 23; ad = node(m, 'ShaderNodeVectorMath', operation='ADD'); L.new(tc.outputs['Object'], ad.inputs[0]); L.new(of.outputs[0], ad.inputs[1])
    def noise(s, d, dist=0):
        n = node(m, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = s; n.inputs['Detail'].default_value = d; n.inputs['Distortion'].default_value = dist; L.new(ad.outputs[0], n.inputs[0]); return n.outputs[0]
    sb = node(m, 'ShaderNodeMath', operation='SUBTRACT'); sb.inputs[1].default_value = .5; L.new(noise(scale, 5, .5), sb.inputs[0]); aa = node(m, 'ShaderNodeMath', operation='ABSOLUTE'); L.new(sb.outputs[0], aa.inputs[0]); r = node(m, 'ShaderNodeMapRange'); r.inputs[1].default_value = 0; r.inputs[2].default_value = .016; r.inputs[3].default_value = amount; r.inputs[4].default_value = 0; L.new(aa.outputs[0], r.inputs[0])
    c = mix(m, noise(scale * .9, 5, .6), a, b_); c = mix(m, r.outputs[0], c, vein)
    if grit: g = node(m, 'ShaderNodeMapRange'); g.inputs[1].default_value = .4; g.inputs[2].default_value = .75; g.inputs[4].default_value = grit; L.new(noise(60, 4), g.inputs[0]); c = mix(m, g.outputs[0], c, vein)
    hv = node(m, 'ShaderNodeHueSaturation'); rr = node(m, 'ShaderNodeMapRange'); rr.inputs[3].default_value = .94; rr.inputs[4].default_value = 1.06; L.new(oi.outputs['Random'], rr.inputs[0]); L.new(rr.outputs[0], hv.inputs['Value']); L.new(c, hv.inputs['Color']); L.new(hv.outputs[0], b.inputs['Base Color']); return m
BOARD = {
    'walnuss': (lambda: veneer((.66, .445, .235), (.53, .325, .155), (.36, .2, .09), 0, pores=.25), lambda: veneer((.235, .112, .052), (.135, .058, .027), (.05, .02, .011), 1, pores=.7)),
    'ahorn': (lambda: veneer((.72, .52, .30), (.60, .39, .2), (.42, .25, .12), 0, pores=.2), lambda: veneer((.40, .165, .066), (.27, .098, .038), (.12, .04, .018), 1, pores=.5)),
    'eiche': (lambda: veneer((.52, .475, .41), (.41, .365, .305), (.25, .215, .17), 0, pores=.5, rings=7), lambda: veneer((.105, .095, .088), (.06, .053, .049), (.02, .018, .017), 1, pores=.6, rings=7)),
    'marmor': (lambda: stone((.80, .79, .75), (.70, .69, .65), (.42, .41, .39), .55, .5), lambda: stone((.05, .145, .10), (.028, .09, .062), (.34, .48, .40), .6, .5)),
    'stein': (lambda: stone((.60, .575, .53), (.52, .495, .45), (.40, .375, .335), .25, 1.4, .5, .35), lambda: stone((.165, .20, .235), (.125, .155, .185), (.24, .28, .315), .3, 1.2, .5, .3)),
}
def board(name, path, px, spp):
    s = scene(px, spp, False); w = 1.0
    l, d = (f() for f in BOARD[name]); bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -.1)); c = bpy.context.object; c.scale = (1, 1, .2); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); bv = c.modifiers.new('rund', 'BEVEL'); bv.width = .011; bv.segments = 3; me = c.data
    for f in range(8):
        for r in range(8):
            o = c if (f, r) == (0, 0) else c.copy()
            if o is not c: bpy.context.collection.objects.link(o)
            o.location = (f - 3.5, r - 3.5, -.1); o.data = me; 
            if not me.materials: me.materials.append(l)
            o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = d if (f + r) % 2 == 0 else l
    bpy.ops.mesh.primitive_plane_add(size=9, location=(0, 0, -.03)); g, gb = base('fuge', (.02, .012, .008), .8, 0, .5); bpy.context.object.data.materials.append(g)
    world(.72, (1, .985, .96)); area((-5, 6, 13), (9, 9), 980, (1, .975, .94), (0, 0, 0)); area((6, -5, 12), (8, 8), 420, (.93, .96, 1), (0, 0, 0))
    cam = bpy.data.cameras.new('k'); cam.type = 'ORTHO'; cam.ortho_scale = 8; o = bpy.data.objects.new('k', cam); bpy.context.collection.objects.link(o); o.location = (0, 0, 12); s.camera = o; s.render.image_settings.color_mode = 'RGB'; s.render.filepath = path; t = time.time(); bpy.ops.render.render(write_still=True); print('ZEIT', name, round(time.time() - t, 1), flush=True)
if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for n in sys.argv[2].split(','): board(n, f'{sys.argv[1]}/{n}.png', int(sys.argv[3]), int(sys.argv[4]))
