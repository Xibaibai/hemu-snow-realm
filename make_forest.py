"""Run blender --background --python make_forest.py with Node and npm dependencies installed."""
import bpy
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parent
assets = root / 'assets'
# The LOD generator is also the source for the editable models. Avoid duplicating
# the branch skeleton and random seed logic across the Python and JS runtimes.
source = """
import {forestModels} from './woodland.js'
const meshes=forestModels().map(g=>({
  points:Array.from(g.attributes.position.array),
  colors:Array.from(g.attributes.color.array),
  indices:Array.from(g.index.array)
}))
process.stdout.write(JSON.stringify(meshes))
"""
trees = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', source], cwd=root))
bpy.ops.wm.read_factory_settings(use_empty=True)
mat = bpy.data.materials.new('Forest | needles, bark and snow')
mat.use_nodes = True
shader = mat.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = .88
color = mat.node_tree.nodes.new('ShaderNodeVertexColor')
color.layer_name = 'Col'
mat.node_tree.links.new(color.outputs['Color'], shader.inputs['Base Color'])

def triples(flat):
    return zip(*[iter(flat)] * 3)

for name, tree in zip(('Spruce', 'Birch'), trees):
    mesh = bpy.data.meshes.new(name)
    points = [(x, -z, y) for x, y, z in triples(tree['points'])]
    mesh.from_pydata(points, [], list(triples(tree['indices'])))
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    colors = mesh.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    colors.data.foreach_set('color', [v for rgb in triples(tree['colors']) for v in (*rgb, 1)])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mesh.materials.append(mat)

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(assets / 'forest.blend'))
bpy.ops.export_scene.gltf(filepath=str(assets / 'forest.glb'), export_format='GLB', export_yup=True)
print('FOREST_EXPORT_OK')
