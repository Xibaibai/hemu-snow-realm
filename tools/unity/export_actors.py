"""Bake the Unity actors without touching the original .blend/.glb files.

blender -b --factory-startup --python-exit-code 1 --python tools/unity/export_actors.py
Append -- --verify-only to validate existing FBX files without exporting.
Requires Blender 5.3. The run clip is authored forwards in time. The game
samples the hero run backwards and the wolf run forwards, as on the web.
"""

from datetime import datetime
from math import asin, atan2, cos, floor, isfinite, pi, sin
from pathlib import Path
import sys
from zlib import crc32

import bpy
from io_scene_fbx import export_fbx_bin, fbx_utils
from mathutils import Matrix, Quaternion, Vector


ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets"
OUT = ROOT / "Unity/Hemu/Assets/Art/Actors"
FPS = 60
HERO = "idle run slash1 slash2 slash3 dash jump ice fire storm hurt dead".split()
WOLF = "idle run attack hurt dead".split()


def stable_metadata():
    # The stock exporter uses wall time and salted Python hashes for IDs.
    # Constrain both to this Blender background job to keep rebuilds diffable.
    header = export_fbx_bin.fbx_header_elements
    export_fbx_bin.fbx_header_elements = lambda root, data: header(root, data, datetime(2000, 1, 1))
    fbx_utils.hash = lambda key: crc32(str(key).encode("utf-8"))


def save(name, objects, animated):
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1
    scene.render.fps = FPS
    scene.render.fps_base = 1
    scene.frame_set(0)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    path = OUT / (name + ".fbx")
    result = bpy.ops.export_scene.fbx(
        filepath=str(path), use_selection=True, object_types={'ARMATURE', 'MESH'},
        axis_forward='-Z', axis_up='Y', apply_scale_options='FBX_SCALE_UNITS',
        bake_space_transform=not animated, add_leaf_bones=False,
        use_armature_deform_only=False, colors_type='LINEAR', use_triangles=True,
        bake_anim=animated, bake_anim_use_all_actions=False,
        bake_anim_use_nla_strips=True, bake_anim_use_all_bones=True,
        bake_anim_step=1, bake_anim_simplify_factor=0.01,
    )
    assert result == {'FINISHED'}, path


def sweep_grip(clip, frames):
    # The original linear blend of nearly opposed blade vectors passes
    # straight down through the snow. Sweep in front of the hips instead.
    # Change only the wind-up of slash2 or the recovery of slash1/slash3.
    last = len(frames) - 1
    a, b = (0, round(.21 * last)) if clip == "slash2" else (round(.61 * last), last)
    up = Vector((0, 0, 1))
    key = ("grip", "rotation_quaternion")

    def wrist(frame):
        rotation = Quaternion()
        for bone in ("spine", "armR", "elbowR", "handR"):
            rotation = rotation @ frame[bone, "rotation_quaternion"]
        return rotation

    start, end = [wrist(f) @ f[key] @ up for f in (frames[a], frames[b])]
    for i in range(a + 1, b):
        t = (i - a) / (b - a)
        t = .75 * t + .25 * t * t * (3 - 2 * t)
        yaw = (1 - t) * atan2(start.x, start.y) + t * atan2(end.x, end.y)
        pitch = (1 - t) * asin(start.z) + t * asin(end.z) + .35 * sin(pi * t)
        blade = Vector((sin(yaw) * cos(pitch), cos(yaw) * cos(pitch), sin(pitch)))
        frames[i][key] = wrist(frames[i]).inverted() @ up.rotation_difference(blade)
    for prev, frame in zip(frames, frames[1:]):
        if frame[key].dot(prev[key]) < 0:
            frame[key].negate()


def sample(rig, action):
    """Read original uniform authoring instants, including the loop seam."""
    scene = bpy.context.scene
    first, last = action.frame_range
    duration = (last - first) * scene.render.fps_base / scene.render.fps
    curves = action.layers[0].strips[0].channelbags[0].fcurves
    intervals = max(len(c.keyframe_points) for c in curves) - 1
    paths = {c.data_path for c in curves}
    for bone in rig.pose.bones:
        bone.matrix_basis = Matrix.Identity(4)
    rig.scale = (1, 1, 1)
    rig.animation_data.action = action
    frames = []
    for i in range(intervals + 1):
        frame = first + (last - first) * i / intervals
        scene.frame_set(floor(frame), subframe=frame - floor(frame))
        values = {}
        for bone in rig.pose.bones:
            key = (bone.name, "rotation_quaternion")
            q = bone.rotation_quaternion.copy()
            # Equivalent q/-q pairs in dash, slash and wrist keys can cause
            # Bezier interpolation to take a full detour between two samples.
            if frames and q.dot(frames[-1][key]) < 0:
                q.negate()
            values[key] = q
            if bone.path_from_id("location") in paths:
                values[bone.name, "location"] = bone.location.copy()
            if bone.name == "Wolf_body" and "scale" in paths:
                # In the GLB, death shrinks the entire display rig at the
                # origin. Move this effect to the body below the game root.
                s = max(rig.scale.x, 0.00001)
                values[bone.name, "scale"] = (s, s, s)
                values[bone.name, "location"] = (
                    bone.bone.matrix_local.inverted() @ (bone.matrix.translation * s)
                )
        frames.append(values)
    rig.animation_data.action = None
    if action.name.startswith("slash"):
        sweep_grip(action.name, frames)
    return round(duration * FPS), frames


def bake(rig, skin, name, clips):
    rig.animation_data_clear()
    anim = rig.animation_data_create()
    data = {}
    for clip in clips:
        source = bpy.data.actions[("Wolf_" if name == "Wolf" else "") + clip]
        data[clip] = sample(rig, source)
        source.name = "source_" + clip

    for clip, (length, frames) in data.items():
        act = bpy.data.actions.new(clip)
        anim.action = act
        for i, values in enumerate(frames):
            for (key, prop), value in values.items():
                bone = rig.pose.bones[key]
                setattr(bone, prop, value)
                bone.keyframe_insert(data_path=prop, frame=length * i / (len(frames) - 1), group=key)
        for curve in act.layers[0].strips[0].channelbags[0].fcurves:
            if clip in ("idle", "run"):
                curve.modifiers.new('CYCLES')  # periodic Bezier tangents
            curve.update()
        anim.action = None

    for bone in rig.pose.bones:
        bone.matrix_basis = Matrix.Identity(4)
    rig.location = (0, 0, 0)  # remove the wolf's -5 m gallery offset
    rig.scale = (1, 1, 1)
    rig.rotation_mode = 'QUATERNION'
    # Both originals look along Blender +Y. Turn towards -Y (FBX +Z).
    rig.rotation_quaternion = Quaternion((0, 0, 1), pi)
    for clip in clips:
        track = anim.nla_tracks.new()
        track.name = clip
        strip = track.strips.new(clip, 1, bpy.data.actions[clip])
        strip.extrapolation = 'NOTHING'  # frame zero remains the bind pose
    save(name, [rig, skin], True)


def sword():
    bpy.ops.wm.open_mainfile(filepath=str(SRC / "sword.blend"))
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active = bpy.data.objects["Blue crystal steel"]
    bpy.ops.object.join()
    blade = bpy.context.object
    blade.name = blade.data.name = "Sword"
    save("Sword", [blade], False)


def verify(name, clips=(), bones=0):
    """Round-trip the on-disk FBX in a clean scene, independent of the source."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    bpy.ops.wm.fbx_import(filepath=str(OUT / (name + ".fbx")), import_colors='LINEAR', anim_offset=0)
    mesh, = [o for o in scene.objects if o.type == 'MESH']
    points = mesh.data.vertices
    height = max((mesh.matrix_world @ v.co).z for v in points)
    assert len(mesh.data.materials) == 5
    assert set(bpy.data.actions.keys()) == set(clips)
    print(f"{name}: {len(points)} vertices, {len(mesh.data.polygons)} triangles, "
          f"top {height:.3f} m, {len(clips)} clips")
    if not bones:
        assert abs(height - 1.4) < .001
        return
    rig, = [o for o in scene.objects if o.type == 'ARMATURE']
    assert len(rig.data.bones) == bones
    assert mesh.data.color_attributes and mesh.find_armature() == rig
    assert all(abs(sum(g.weight for g in v.groups) - 1) < .0001 for v in points)
    if name == "Hero":
        assert rig.data.bones["grip"].parent.name == "handR"
        assert (rig.matrix_world @ rig.data.bones["tips"].head_local).y > .2
    else:
        assert (rig.matrix_world @ rig.data.bones["Wolf_head"].head_local).y < -.7

    for act in bpy.data.actions:
        rig.animation_data.action = act
        initial = None
        travel = 0
        for i in range(round(act.frame_range.y) + 1):
            scene.frame_set(i)
            assert rig.location.length < .0001 and (rig.scale - Vector((1, 1, 1))).length < .0001
            pose = {b.name: rig.matrix_world @ b.matrix for b in rig.pose.bones}
            assert all(isfinite(v) for matrix in pose.values() for row in matrix for v in row)
            if initial is None:
                initial = pose
            delta = max(abs(x - y) for k in pose for r, s in zip(pose[k], initial[k]) for x, y in zip(r, s))
            travel = max(travel, delta)
            if act.name.startswith("slash"):
                assert (pose["grip"] @ Vector((0, 0, 1.4))).z > 0, (act.name, i)
        assert travel > .001, f"Static take {name}/{act.name}"
        if act.name in ("idle", "run"):
            assert delta < .0001, f"Open loop {name}/{act.name}"
        if name == "Wolf" and act.name == "dead":
            assert pose["Wolf_body"].to_scale().length < .001


def export():
    OUT.mkdir(parents=True, exist_ok=True)
    stable_metadata()
    sword()
    bpy.ops.wm.open_mainfile(filepath=str(SRC / "warden.blend"))
    bake(bpy.data.objects["LingShuang"], bpy.data.objects["Warden"], "Hero", HERO)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(SRC / "creatures.glb"))
    bake(bpy.data.objects["Wolf"], bpy.data.objects["Wolf_skin"], "Wolf", WOLF)


if __name__ == "__main__":
    if "--verify-only" not in sys.argv:
        export()
    verify("Sword")
    verify("Hero", HERO, 24)
    verify("Wolf", WOLF, 8)
    print("All three actor FBX files passed round-trip validation.")
