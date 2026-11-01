# Renders one Mixamo exercise FBX to a looping, phone-friendly MP4 on a dark studio stage.
# Usage: blender -b -P scripts/blender/render_exercise.py -- <in.fbx> <out.mp4> [yaw_degrees] [frames]
import math
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1 :]
src, out = argv[0], argv[1]
yaw = float(argv[2]) if len(argv) > 2 else 35.0
max_frames = int(argv[3]) if len(argv) > 3 else 0

# Empty scene.
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.fbx(filepath=src, automatic_bone_orientation=True)

arm = next(o for o in scene.objects if o.type == 'ARMATURE')
meshes = [o for o in scene.objects if o.type == 'MESH']
action = arm.animation_data.action if arm.animation_data else None
start, end = (int(action.frame_range[0]), int(action.frame_range[1])) if action else (1, 60)
if max_frames:
    end = min(end, start + max_frames - 1)
scene.frame_start, scene.frame_end = start, end
scene.render.fps = 30

# Frame the whole movement: bounds of the meshes across the clip.
lo = Vector((1e9, 1e9, 1e9))
hi = Vector((-1e9, -1e9, -1e9))
deps = bpy.context.evaluated_depsgraph_get()
for f in range(start, end + 1, max(1, (end - start) // 12)):
    scene.frame_set(f)
    deps = bpy.context.evaluated_depsgraph_get()
    for m in meshes:
        ev = m.evaluated_get(deps)
        for v in ev.data.vertices:
            w = ev.matrix_world @ v.co
            lo = Vector((min(lo.x, w.x), min(lo.y, w.y), min(lo.z, w.z)))
            hi = Vector((max(hi.x, w.x), max(hi.y, w.y), max(hi.z, w.z)))
centre = (lo + hi) / 2
size = max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z)

# Dark stage: floor, soft key + rim lights, dark world.
bpy.ops.mesh.primitive_plane_add(size=size * 8, location=(centre.x, centre.y, lo.z))
floor = bpy.context.object
fm = bpy.data.materials.new('floor')
fm.use_nodes = True
fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.03, 0.035, 0.045, 1)
fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.35
floor.data.materials.append(fm)

world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.012, 0.014, 0.02, 1)


def light(kind, energy, loc, size_=2.0, color=(1, 1, 1)):
    data = bpy.data.lights.new(kind, kind)
    data.energy = energy
    data.color = color
    if kind == 'AREA':
        data.size = size_ * size
    obj = bpy.data.objects.new(kind, data)
    obj.location = loc
    scene.collection.objects.link(obj)
    direction = centre - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    return obj


d = size * 1.6
light('AREA', 900 * size, centre + Vector((d, -d, d)), 1.2)  # key
light('AREA', 250 * size, centre + Vector((-d, -d * 0.5, d * 0.4)), 1.5, (0.75, 0.85, 1))  # fill
light('AREA', 1200 * size, centre + Vector((-d * 0.3, d, d * 0.9)), 0.6, (0.85, 1, 0.7))  # rim (brand volt)

# Camera orbiting at `yaw` around the figure, slightly above.
cam_data = bpy.data.cameras.new('cam')
cam_data.lens = 50
cam = bpy.data.objects.new('cam', cam_data)
scene.collection.objects.link(cam)
r = size * 2.4
a = math.radians(yaw)
cam.location = centre + Vector((math.sin(a) * r, -math.cos(a) * r, size * 0.35))
cam.rotation_euler = (centre - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam

# EEVEE, 720x720, H.264 MP4 that plays on phones (yuv420p).
scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
scene.render.resolution_x = 720
scene.render.resolution_y = 720
scene.render.film_transparent = False
scene.view_settings.view_transform = 'AgX'
if hasattr(scene.render.image_settings, 'media_type'):  # Blender 5+
    scene.render.image_settings.media_type = 'VIDEO'
scene.render.image_settings.file_format = 'FFMPEG'
scene.render.ffmpeg.format = 'MPEG4'
scene.render.ffmpeg.codec = 'H264'
scene.render.ffmpeg.constant_rate_factor = 'HIGH'
scene.render.ffmpeg.ffmpeg_preset = 'GOOD'
scene.render.filepath = out
bpy.ops.render.render(animation=True)
print('RENDERED', out, start, end)
