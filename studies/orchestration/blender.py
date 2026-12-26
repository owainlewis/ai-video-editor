"""Blender Cycles study. One unit = half the pitch of a workstation key."""

import json
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
spec = json.loads((ROOT / "score.json").read_text())
out = ROOT / ".cache" / "blender"
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = int(os.environ.get("SAMPLES", 5))
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 3
scene.render.use_persistent_data = True
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = int(os.environ.get("SIZE", 100))
scene.render.fps = spec["fps"]
scene.frame_start, scene.frame_end = 1, spec["fps"] * spec["seconds"]
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
prefs = bpy.context.preferences.addons["cycles"].preferences
if sys.platform == "darwin":
    prefs.compute_device_type = "METAL"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "METAL"
    if any(device.use for device in prefs.devices):
        scene.cycles.device = "GPU"


def linear(hexcolor):
    return tuple((int(hexcolor[i : i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)) + (1,)


def material(color, metal=0, rough=0.27, glow=0):
    m = bpy.data.materials.new(color)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    for key, value in (
        ("Base Color", linear(color)),
        ("Metallic", metal),
        ("Roughness", rough),
        ("Emission Color", linear(color)),
        ("Emission Strength", glow),
    ):
        bsdf.inputs[key].default_value = value
    return m


white = material("#faf8f4")
ground = material("#e6e3dd", rough=0.65)
ink = material("#191a21", 0.25)
trim = material("#969795", 0.75, 0.31)
wire = material("#a6a5a2", 0.35)
colors = [material(c, 0.22, 0.38) for c in spec["colors"]]
lit = [material(c, 0.18, 0.24, 0.48) for c in spec["colors"]]


def assign(obj, mat, parent):
    obj.data.materials.append(mat)
    obj.parent = parent
    return obj


def box(loc, size, radius, mat, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel = obj.modifiers.new("Continuous edge", "BEVEL")
    bevel.width, bevel.segments, bevel.harden_normals = radius, 7, True
    obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return assign(obj, mat, parent)


def tube(points, radius, mat, parent=None):
    data = bpy.data.curves.new("Stroke", "CURVE")
    data.dimensions = "3D"
    data.bevel_depth, data.bevel_resolution, data.use_fill_caps = radius, 3, True
    spline = data.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for p, coord in zip(spline.points, points):
        p.co = (*coord, 1)
    obj = bpy.data.objects.new("Stroke", data)
    scene.collection.objects.link(obj)
    return assign(obj, mat, parent)


def bead(pos, radius, mat, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=16, ring_count=10, radius=radius, location=pos
    )
    return assign(bpy.context.object, mat, parent)


box((0, 0, -0.25), (45, 38, 0.5), 0.1, ground)
# Machined registration marks, deliberately subdued so the coloured signal reads first.
for x in range(-9, 10):
    for y in (-3.5, 3.5):
        box((x, y, 0.001), (0.017, 0.15 if x % 2 == 0 else 0.08, 0.003), 0.001, trim)
for x in (-5.65, 5.65):
    for y in (-2.55, 2.55):
        for w, h in ((0.22, 0.018), (0.018, 0.22)):
            box((x, y, 0.002), (w, h, 0.004), 0.001, trim)


def key(label, paths, base, face, symbol, index):
    group = bpy.data.objects.new(label, None)
    scene.collection.objects.link(group)
    box((0, 0, 0.125), (1.76, 1.76, 0.25), 0.12, trim, group)
    box((0, 0, 0.255), (1.65, 1.65, 0.22), 0.105, ink, group)
    box((0, 0, 0.37), (1.62, 1.62, 0.16), 0.078, base, group)
    box((0, 0, 0.62), (1.68, 1.68, 0.58), 0.225, face, group)
    if index == 0:
        paths = paths + [
            [
                [
                    0.45 * math.cos(i * math.pi / 24) - 0.12,
                    0.45 * math.sin(i * math.pi / 24) + 0.12,
                ]
                for i in range(49)
            ]
        ]
    for path in paths:
        pts = [(x * 0.61, y * 0.61, 0.907) for x, y in path]
        tube(pts, 0.052, symbol, group)
        for pos in pts if len(pts) < 10 else []:
            bead(pos, 0.052, symbol, group)
    return group


agents = [
    key(name, spec["agents"][i], lit[i], colors[i], white, i)
    for i, name in enumerate(spec["roles"])
]
source = key("Brief", spec["icons"], trim, white, ink, -1)
result = key("Build", spec["check"], trim, white, ink, -1)
routes = []
for i in range(5):
    x = (i - 2) * 2.38
    for direction in (1, -1):
        pts = []
        for n in range(81):
            u = n / 80
            a = u if direction == 1 else 1 - u
            pts.append(
                (
                    x * (0.07 + 0.93 * (3 * a * a - 2 * a**3)),
                    direction * (2.56 - 2.56 * a),
                    0.012,
                )
            )
        tube(pts, 0.026, wire)
        line = tube([(x, y, 0.034) for x, y, z in pts], 0.04, lit[i])
        routes.append((line.data, i, direction))

world = bpy.data.worlds.new("Softbox")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.68, 0.71, 0.79, 1)


def light(pos, power, size, color):
    bpy.ops.object.light_add(type="AREA", location=pos)
    ob = bpy.context.object
    ob.data.energy, ob.data.size, ob.data.color = power, size, color
    ob.rotation_euler = (-ob.location).to_track_quat("-Z", "Y").to_euler()


light((-7, 2, 10), 1380, 5, (1, 0.94, 0.83))
light((6, 1, 5), 380, 4, (0.8, 0.89, 1))
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.type = "ORTHO"


def ease(t, start, duration):
    u = min(1, max(0, (t - start) / duration))
    return u * u * (3 - 2 * u)


def pose(obj, pos, scale, turn=0):
    obj.location = pos
    obj.scale = (max(0.0001, scale),) * 3
    obj.rotation_euler.z = turn


def animate(t):
    spread = ease(t, 0.42, 1.5)
    finish = ease(t, 5.85, 1.6)
    az = 0.27 - 0.50 * ease(t, 0, 8)
    tilt = 0.56 + 0.18 * (1 - spread + finish)
    target = Vector((0, 2.56 * (1 - spread - finish), 0.4))
    cam.location = target + Vector(
        (
            19 * math.sin(az) * math.sin(tilt),
            -19 * math.cos(az) * math.sin(tilt),
            19 * math.cos(tilt),
        )
    )
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.ortho_scale = 13.85 - 8.6 * (1 - spread + finish)
    press = ease(t, 0.38, 0.19) - ease(t, 0.57, 0.27)
    pose(source, (0, 2.56, -0.27 * press), 1)
    pose(result, (0, -2.56, 0), ease(t, 5.2, 0.53))
    for i, obj in enumerate(agents):
        rise = ease(t, 1.39 + 0.096 * i, 0.6)
        press = sum(
            ease(t, k + 0.103 * i, 0.15) - ease(t, k + 0.103 * i + 0.15, 0.28)
            for k in (2.58, 3.38, 4.18)
        )
        pose(obj, ((i - 2) * 2.38, 0, -0.24 * press), rise, (1 - rise) * -0.42)
    for path, i, d in routes:
        path.bevel_factor_end = ease(
            t, (0.85 + 0.086 * i) if d == 1 else (4.48 + 0.085 * i), 0.79
        )


for i in range(5):
    box(((i - 2) * 0.18, -0.575, 0.915), (0.14, 0.062, 0.015), 0.007, colors[i], result)

# Frames are independently seekable for proofing and resuming the local preview.
indices = [int(n) for n in sys.argv[1:]] or range(scene.frame_end)
for frame in indices:
    animate(frame / spec["fps"])
    scene.render.filepath = str(out / f"{frame:04}.png")
    bpy.ops.render.render(write_still=True)
