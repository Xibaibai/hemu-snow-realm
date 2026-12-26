"""Blender -b --factory-startup --python-exit-code 1 -P tools/unity/export_scenery.py

Run from a checkout with Node and the existing Three.js dependencies. All
geometry remains in metres. The FBX mesh names encode the rendering group and
material, so Unity can share the meshes without instantiating FBX hierarchies.
"""
from pathlib import Path
import struct
import subprocess
from shutil import copyfile
import zlib

import bmesh
import bpy
import numpy as np
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / "Unity/Hemu/Assets/Art/Scenery"
ART.mkdir(exist_ok=True, parents=True)


def source(name):
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / "assets" / (name + ".blend")))
    bpy.ops.object.select_all(action="DESELECT")
    return [ob for ob in bpy.context.scene.objects if ob.type == "MESH"]


def texture(name, output):
    png = bpy.data.images[name].packed_file.data
    assert png.startswith(b"\x89PNG")
    (ART / (output + ".png")).write_bytes(png)


def piece(ob, model, material, slot=None):
    mesh = ob.data.copy()
    if slot is not None:
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != slot], context="FACES")
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
        bm.to_mesh(mesh)
        bm.free()
    publish(mesh, model, material)


def publish(mesh, model, material):
    # Source library transforms are for the Blender contact sheet only.
    mesh.materials.clear()
    mesh.name = model + "__" + material
    mesh.update()
    ob = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.scene.collection.objects.link(ob)
    ob.select_set(True)


def export(name):
    path = ART / (name + ".fbx")
    expected = {}
    for ob in bpy.context.selected_objects:
        mesh = ob.data
        count = len(mesh.loop_triangles)
        assert count > 0 and "__" in mesh.name
        expected[mesh.name] = (count, bool(mesh.color_attributes), bool(mesh.uv_layers))
    result = bpy.ops.export_scene.fbx(
        filepath=str(path), use_selection=True, object_types={"MESH"}, bake_anim=False,
        apply_scale_options="FBX_SCALE_UNITS", bake_space_transform=True,
        axis_forward="-Z", axis_up="Y", colors_type="LINEAR", use_triangles=True,
        mesh_smooth_type="FACE", path_mode="STRIP", use_metadata=False,
    )
    assert result == {"FINISHED"}
    # Always check the written file with Blender's independent native reader.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.fbx_import(filepath=str(path), use_anim=False, import_colors="LINEAR")
    for ob in bpy.context.scene.objects:
        mesh = ob.data
        count, col, uv = expected.pop(ob.name)
        assert count == len(mesh.loop_triangles), (ob.name, count, len(mesh.loop_triangles))
        assert not col or mesh.color_attributes, ob.name
        assert not uv or mesh.uv_layers, ob.name
        print("Verified", ob.name, count, "triangles", "RGB" if col else "", "UV" if uv else "")
    assert not expected, expected


def fix_cabin_normals(mesh, material):
    # The WebGL renderer draws both sides. The source log walls wind inwards,
    # and one of the two slopes winds down. Orient them for per-pixel lighting.
    bm = bmesh.new()
    bm.from_mesh(mesh)
    if material in ("Pine", "Cedar", "EndGrain"):
        bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.00001)
        bm.normal_update()
        unseen = set(bm.faces)
        while unseen:
            component = [unseen.pop()]
            for face in component:
                for edge in face.edges:
                    for neighbor in edge.link_faces:
                        if neighbor in unseen:
                            unseen.remove(neighbor)
                            component.append(neighbor)
            center = sum((face.calc_center_median() for face in component), Vector()) / len(component)
            for face in component:
                direction = face.calc_center_median() - center
                if material == "EndGrain":
                    # End caps at the front of the firewood pile face -Y.
                    direction = center - Vector((0, 0, 1.4))
                if direction.dot(face.normal) < -1e-5:
                    face.normal_flip()
    elif material == "Snow":
        for face in bm.faces:
            n, c = face.normal, face.calc_center_median()
            if (n.z < -.45 and abs(n.x) > .1 and c.z > 3.05) or (abs(c.x) > 4.84 and c.x * n.x < -4.8):
                face.normal_flip()
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def buildings():
    objects = source("cabin")
    texture("Timber | growth rings", "Pine")
    texture("Timber | end grain", "EndGrain")
    palette = ["Pine", "Cedar", "EndGrain", "Snow", "Stone", "Iron", "Glass"]
    for ob in objects:
        material = palette[int(ob.name[:2]) - 1]
        fix_cabin_normals(ob.data, material)
        piece(ob, "Cabin", material)
    export("Cabin")

    for ob in source("village-props"):
        for slot, mat in enumerate(["TintedPine", "Snow", "Iron", "Brass", "Silk"]):
            if any(face.material_index == slot for face in ob.data.polygons):
                piece(ob, ob.name, mat, slot)
    export("VillageProps")

    objects = source("dressing")
    texture("Larch | grain and sawn ends", "Larch")
    for ob in objects:
        if ob.name != "FrostHeart":
            piece(ob, ob.name, "Larch" if ob.data.uv_layers else "Paint")
    export("Dressing")

    objects = source("boulders")
    texture("rock-color.png", "Granite")
    for ob in objects:
        piece(ob, ob.name, "Granite", 0)
        piece(ob, ob.name, "Snow", 1)
    export("Boulders")


# Reuse the exact same seeded branch skeletons and ridge field as the web game.
# Add named exports to an in-memory copy without modifying any web sources.
PROCEDURAL = """
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
function load(file, exports) {
    const text = readFileSync(file, 'utf8')
        .replace("'three'", JSON.stringify(import.meta.resolve('three')))
        .replace("'./land.js'", JSON.stringify(pathToFileURL('land.js').href))
    return import('data:text/javascript;base64,' +
        Buffer.from(text + '\\nexport { ' + exports + ' }').toString('base64'))
}
const {spruce,birch} = await load('woodland.js', 'spruce,birch')
const {snowRange,randomSeed} = await load('sky.js', 'snowRange,randomSeed')
function emit(array) { process.stdout.write(Buffer.from(array.buffer)) }
for (const tree of [spruce, birch]) {
    for (const level of [1,2,3]) {
        const model = tree(level)
        emit(new Uint32Array([model.attributes.position.count, model.index.count]))
        emit(model.attributes.position.array)
        emit(model.attributes.color.array)
        emit(new Uint32Array(model.index.array))
    }
}
emit(snowRange(randomSeed(2063)).image.data)
"""


def panorama(rgba):
    # DataTexture starts at the bottom of the atlas. Preserve its four stacked
    # azimuth bands and write straight-alpha PNG scanlines in top-first order.
    w, h = 2048, 1536
    assert len(rgba) == w * h * 4

    def chunk(name, data):
        return struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))

    rows = b"".join(b"\0" + rgba[y*w*4:(y+1)*w*4] for y in reversed(range(h)))
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(rows, 7)) + chunk(b"IEND", b"")
    (ART / "Altai.png").write_bytes(png)


def forest():
    for ob in source("forest"):
        piece(ob, ob.name + "0", "Forest")
    data = subprocess.check_output(["node", "--input-type=module", "-e", PROCEDURAL], cwd=ROOT)
    cursor = 0
    for kind in ("Spruce", "Birch"):
        for level in (1, 2, 3):
            vertices, indices = struct.unpack_from("<II", data, cursor)
            cursor += 8
            xyz = np.frombuffer(data, "<f4", vertices*3, cursor).reshape(-1, 3)
            rgb = np.frombuffer(data, "<f4", vertices*3, cursor + vertices*12).reshape(-1, 3)
            faces = np.frombuffer(data, "<u4", indices, cursor + vertices*24).reshape(-1, 3)
            cursor += 24*vertices + 4*indices
            mesh = bpy.data.meshes.new(kind)
            mesh.from_pydata((xyz[:, [0, 2, 1]] * [1, -1, 1]).tolist(), [], faces.tolist())
            mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
            col = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
            rgba = np.ones((vertices, 4), dtype=np.float32)
            rgba[:, :3] = rgb
            col.data.foreach_set("color", rgba.ravel())
            publish(mesh, kind + str(level), "Forest")
    export("Forest")
    panorama(data[cursor:])


buildings()
forest()
copyfile(ROOT / "assets/ice-normal.png", ART / "IceNormal.png")
print("HEMU_SCENERY_VERIFIED", ART)
