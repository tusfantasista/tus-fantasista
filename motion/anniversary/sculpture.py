"""Silent photographic installation for the 60th celebration. Blender 4.5."""
import bpy, json
from mathutils import Vector
from math import sin, cos, pi
from pathlib import Path

HERE = Path(__file__).resolve().parent
TMP = HERE / 'tmp'
(TMP / 'frames').mkdir(parents=True, exist_ok=True)
PUBLIC = HERE.parents[1] / 'public'
LIB = {item['photo_id']: item for item in json.loads((PUBLIC / 'assets/data/public-photo-library.json').read_text())['photos']}
FRONT = [
    '1107646942686761',
    'founding-1976-anniversary-demonstration',
    '1107676216017167',
    '1107692106015578',
    '1107721079346014',
    '1107720266012762',
    '776513109355428',
    'festa-2025-group',
]
REAR = [
    '1107647126020076',
    'founding-members',
    '1107675822683873',
    '1107694519348670',
    '1107722159345906',
    '1107719716012817',
    '1107756789342443',
    '513819195845532',
]

TOTAL = 192
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 4
sc.cycles.max_bounces = 3
sc.cycles.diffuse_bounces = 1
sc.cycles.glossy_bounces = 2
sc.cycles.use_denoising = True
sc.cycles.use_adaptive_sampling = False
sc.cycles.sample_clamp_indirect = 3
prefs = bpy.context.preferences.addons['cycles'].preferences
if 'METAL' in {x[0] for x in prefs.get_device_types(bpy.context)}:
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'METAL'
    if any((d.use for d in prefs.devices)):
        sc.cycles.device = 'GPU'
sc.render.resolution_x, sc.render.resolution_y = (960, 640)
sc.render.resolution_percentage = 100
sc.render.fps = 24
sc.frame_start, sc.frame_end = (1, TOTAL)
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGB'
sc.render.image_settings.compression = 12
sc.render.use_persistent_data = True
sc.render.filepath = str(TMP / 'frames' / 'f')
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.world = bpy.data.worlds.new('Night air')
sc.world.use_nodes = True
sc.world.node_tree.nodes['Background'].inputs[0].default_value = (0.024, 0.033, 0.065, 1)


def obj(name, data):
    o = bpy.data.objects.new(name, data)
    sc.collection.objects.link(o)
    return o


def key(o, prop, fr, val):
    setattr(o, prop, val)
    o.keyframe_insert(data_path=prop, frame=fr)


def pbr(name, color, metal, rough, emit=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    for i, v in [
        ('Base Color', (*color, 1)),
        ('Metallic', metal),
        ('Roughness', rough),
        ('Emission Color', (*color, 1)),
        ('Emission Strength', emit),
    ]:
        p.inputs[i].default_value = v
    return m


def grain(m, scale, power):
    t = m.node_tree
    n = t.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = scale
    n.inputs['Detail'].default_value = 2
    c = t.nodes.new('ShaderNodeTexCoord')
    b = t.nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = power
    b.inputs['Distance'].default_value = 0.006
    t.links.new(c.outputs['Object'], n.inputs['Vector'])
    t.links.new(n.outputs['Fac'], b.inputs['Height'])
    t.links.new(b.outputs['Normal'], t.nodes['Principled BSDF'].inputs['Normal'])


def photo(id, intensity):
    data = LIB[id]
    assert data['publication_status'] == 'published'
    m = pbr(data['caption'], (0.013, 0.008, 0.002), 0.87, 0.45, intensity)
    t = m.node_tree
    img = t.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(str((PUBLIC / 'festa-60th' / data['image']).resolve()), check_existing=True)
    t.links.new(img.outputs['Color'], t.nodes['Principled BSDF'].inputs['Emission Color'])
    return (m, img.image.size[0] / img.image.size[1])

gold = pbr('Satin gold | front', (0.92, 0.498, 0.148), 0.96, 0.23, 0.114)
grain(gold, 120, 0.27)
edge = pbr('Mirror cut edges', (0.96, 0.68, 0.3), 0.97, 0.145, 0.12)
bronze = pbr('Polished bronze', (0.43, 0.19, 0.045), 0.95, 0.24, 0.09)
body = pbr('Baltic amber | 35 mm base', (0.06, 0.025, 0.008), 0.83, 0.304, 0.04)
track = pbr('Edge ink', (0.9, 0.485, 0.128), 0.83, 0.28, 0.4)

# Original outlines, hand-built from cubic arcs. Narrow optical hairlines at the top.


def oval(cx, cy, w, h):
    k = 0.552285
    return [
        ((cx, cy + h), (cx + k * w, cy + h), (cx + w, cy + k * h)),
        ((cx + w, cy), (cx + w, cy - k * h), (cx + k * w, cy - h)),
        ((cx, cy - h), (cx - k * w, cy - h), (cx - w, cy - k * h)),
        ((cx - w, cy), (cx - w, cy + k * h), (cx - k * w, cy + h)),
    ]


six = [
    ((0.65, 4.06), (-0.47, 3.95), (-1.27, 2.87)),
    ((-1.27, 1.64), (-1.27, 0.52), (-0.75, -0.02)),
    ((-0.036, -0.02), (0.78, -0.02), (1.18, 0.6)),
    ((1.18, 1.24), (1.18, 1.98), (0.72, 2.43)),
    ((0.075, 2.43), (-0.43, 2.43), (-0.69, 2.11)),
    ((-0.795, 1.84), (-0.73, 3.07), (-0.105, 3.9)),
]


def number(name, paths, x):
    crv = bpy.data.curves.new(name, 'CURVE')
    crv.dimensions = '2D'
    crv.fill_mode = 'BOTH'
    crv.resolution_u = 36
    crv.extrude = 0.163
    crv.bevel_depth = 0.036
    crv.bevel_resolution = 5
    crv.materials.append(gold)
    crv.materials.append(edge)
    crv.materials.append(bronze)
    for path in paths:
        spl = crv.splines.new('BEZIER')
        spl.bezier_points.add(len(path) - 1)
        spl.use_cyclic_u = True
        for i, (p, a, b) in enumerate(path):
            k = spl.bezier_points[i]
            k.co = (*p, 0)
            k.handle_left_type = 'FREE'
            k.handle_right_type = 'FREE'
            k.handle_left = (*path[i - 1][2], 0)
            k.handle_right = (*a, 0)
    o = obj(name, crv)
    o.rotation_euler.x = pi / 2
    o.location = (x, 0, 1.73)
    o.scale = (0.92, 0.92, 0.93)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    for face in o.data.polygons:
        face.material_index = 0 if face.normal.z > 0.99999 else 2 if abs(face.normal.z) < 0.01 else 1
    o.select_set(False)

number('6 | chased gold', [six, oval(-0.035, 1.184, 0.774, 1.154)], -1.265)
number('0 | chased gold', [oval(0, 2.015, 1.314, 2.035), oval(0, 2.015, 0.839, 1.993)], 1.245)

# Two physical strips. Everything, including the perforations, follows the curved rail.


def strip(ids, near):
    verts = []
    faces = []
    uv = []
    slots = []
    mats = [body, track, edge]
    photos = [photo(id, 1.12 if near else 0.27) for id in ids]
    mats.extend((m for m, r in photos))

    def patch(lo, hi, b, t, depth, slot, n):
        idx = len(verts)
        for i in range(n + 1):
            u = i / n
            verts.extend([(lo + (hi - lo) * u, b, depth), (lo + (hi - lo) * u, t, depth)])
            uv.extend([(u, 0), (u, 1)])
            if i:
                k = idx + i * 2 - 2
                faces.append((k, k + 2, k + 3, k + 1))
                slots.append(slot)
    # Repeat the eight photographs beyond both sides of the camera aperture.
    for cell in range(-7, 16):
        patch(cell - 0.5, cell + 0.5, -0.356, 0.356, 0, 0, 14)
        # The spaces between the patches are actual sprocket holes.
        for sign in (-1, 1):
            for lo, hi in [(0.356, 0.391), (0.453, 0.5)]:
                patch(cell - 0.5, cell + 0.5, sign * lo, sign * hi, 0, 0, 20)
            for i in range(8):
                a = cell - 0.5 + i / 8
                patch(a, a + 0.07, sign * 0.391, sign * 0.453, 0, 0, 2)
            for h, sl in [(0.497, 1), (0.349, 2)]:
                patch(cell - 0.5, cell + 0.5, sign * (h - 0.005), sign * (h + 0.005), 0.004, sl, 20)
        patch(cell - 0.497, cell - 0.493, -0.35, 0.35, 0.004, 1, 1)
        k = (cell + 1) % len(ids)
        aspect = photos[k][1]
        # Fit the full photograph inside the exposed area.
        w = min(0.46, aspect * 0.336 / 1.265)
        h = min(0.336, 0.46 * 1.265 / aspect)
        patch(cell - w, cell + w, -h, h, 0.009, k + 3, 16)

    def coord(u, z, d):
        # u advances along the reel, z spans the strip, d offsets detail from the base.
        if near:
            t = u * 1.68
            a = t * 0.195
            x = t / (1 + 0.26 * a * a) ** 0.5
            y = -2.22 + 0.162 * t * t / (1 + 0.017 * t * t)
            zv = 0.81 + 0.09 * x + 0.017 * x * x
            roll = 0.12 * sin(0.52 * x) + 0.03 * x
            return (x - 0.12 * z, y - d + 1.26 * z * roll, zv + z * 1.28)
        t = u * 1.4
        x = t
        y = 3.16 - 0.061 * t * t
        return (x + 0.22 * z, y - d - 0.23 * z, 6.81 + 0.109 * t - 0.051 * t * t + z * 0.91)
    mesh = bpy.data.meshes.new('Perforated acetate')
    mesh.from_pydata([coord(*v) for v in verts], [], faces)
    mesh.update()
    for m in mats:
        mesh.materials.append(m)
    co = mesh.uv_layers.new(name='Archive UV')
    for slot, p in zip(slots, mesh.polygons):
        p.use_smooth = True
        p.material_index = slot
        for li in p.loop_indices:
            co.data[li].uv = uv[mesh.loops[li].vertex_index]
    o = obj('Near | restored film' if near else 'Far | restored film', mesh)
    o.shape_key_add(name='Base')
    keys = mesh.shape_keys
    keys.use_relative = False

    # Half-frame shape keys follow the curved guide; eight exposures complete the loop.
    assert len(ids) == 8, "Each strip requires eight published photos"
    for i in range(1, 17):
        sk = o.shape_key_add(name=f'Transport {i:02}', from_mix=False)
        sk.interpolation = 'KEY_CATMULL_ROM'
        pts = [c for u, z, d in verts for c in coord(u - i * 0.5, z, d)]
        sk.data.foreach_set('co', pts)
    for frame in range(1, TOTAL + 2):
        t = (frame - 1) / TOTAL
        key(keys, 'eval_time', frame, 160 * (t - 0.027 * sin(2 * pi * t)))

strip(FRONT, True)
strip(REAR, False)

# Satin stage with a swept seamless backdrop.
satin = pbr('Midnight polished stage', (0.008, 0.013, 0.029), 0.48, 0.19, 0.09)
grain(satin, 17, 0.026)
profile = [(-32, 0), (6, 0)] + [(6 + 6 * sin(i * pi / 64), 6 - 6 * cos(i * pi / 64)) for i in range(1, 33)] + [(12, 50)]
m = bpy.data.meshes.new('Backdrop')
m.from_pydata([(x, y, z) for y, z in profile for x in (-50, 50)], [], [(i, i + 1, i + 3, i + 2) for i in range(0, len(profile) * 2 - 2, 2)])
m.materials.append(satin)
for poly in m.polygons:
    poly.use_smooth = True
obj('Infinite stage', m)


def point(o, loc, target):
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


def area(name, loc, target, color, power, w, h):
    d = bpy.data.lights.new(name, 'AREA')
    d.energy = power
    d.color = color
    d.shape = 'RECTANGLE'
    d.size = w
    d.size_y = h
    o = obj(name, d)
    point(o, loc, target)
    return o

area('Soft box', (-4.2, -4.2, 6.7), (0, 0, 3), (1, 0.84, 0.62), 710, 3.9, 3.15)
area('Silver bounce', (4.8, -3.2, 2.5), (0, 0, 3), (0.56, 0.68, 1), 390, 2.5, 4.1)
area('Halo', (-1.8, 4, 3.2), (0, 11, 4), (0.32, 0.54, 1), 2660, 5, 4)
area('Skylight', (0.3, 1.9, 7.1), (0, 0, 2.1), (1, 0.69, 0.45), 1180, 5.5, 1.1)
spec = area('Key sweep', (0, -5.8, 4), (0, 0, 3), (1, 0.89, 0.69), 1030, 2.28, 5.5)
rake = area('Glint', (0, -2, 1), (0, 0, 1), (1, 0.62, 0.35), 230, 1.2, 0.28)

camera = obj('Dolly', bpy.data.cameras.new('Cine lens'))
sc.camera = camera
camera.data.lens = 54
camera.data.dof.use_dof = True
camera.data.dof.focus_distance = 16.5
camera.data.dof.aperture_fstop = 1.25
for fr in range(1, TOTAL + 2, 4):
    a = (fr - 1) / TOTAL * 2 * pi
    for o, xyz, target in [
        (camera, (1.83 * sin(a - 0.57), -16.7 + 0.52 * cos(a), 3.77 + 0.43 * sin(a + 0.7)), (0, 0, 2.96)),
        (spec, (-4.85 * cos(a + 0.4), -5.9, 4.1 + 1.55 * sin(a)), (0, 0, 3.3)),
        (rake, (3.9 * sin(a + 0.5), -2.9, 0.6 + 0.3 * cos(a)), (0, -1.6, 1.12)),
    ]:
        prev = o.rotation_euler.copy()
        point(o, xyz, target)
        if fr != 1:
            o.rotation_euler.make_compatible(prev)
        for prop in ('location', 'rotation_euler'):
            o.keyframe_insert(data_path=prop, frame=fr)

# Uneven pool of amber reflected on the cove and the stage.
area('Amber rake', (-5, 5.8, 1.75), (-6, 11, 1.5), (1, 0.365, 0.094), 1130, 2, 1.5)

# A second bounce skims the beveled edges without washing out faces.
area('Kick', (2, 2, 1.6), (-0.7, 0, 4.4), (1, 0.53, 0.2), 545, 0.14, 3.2)

sc.frame_set(1)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(TMP / 'Sculpture.blend'))
bpy.ops.file.make_paths_relative()
sc.render.filepath = '//frames/f'
bpy.ops.wm.save_as_mainfile(filepath=str(TMP / 'Sculpture.blend'))
