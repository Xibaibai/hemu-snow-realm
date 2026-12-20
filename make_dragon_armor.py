"""Create layered ice armor for the animated dragon's body and head."""
import bpy
from mathutils import Vector
from pathlib import Path
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
out=Path(__file__).resolve().parent/'assets'
def material(name,c,metal,rough,em=0):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    p.inputs['Emission Color'].default_value=(*c,1)
    p.inputs['Emission Strength'].default_value=em
    return m
mats=[material('Glacial enamel',(.045,.1,.3),.48,.29),
      material('Silver frost',(.33,.56,.79),.64,.25),
      material('Azure seams',(.015,.62,1),.25,.24,1.4)]
# Coordinates are authored in the same Y-up space as the game.
def convert(p):return (p[0],-p[2],p[1])
class Batch:
    def __init__(self):self.v=[];self.f=[];self.mi=[]
    def face(self,pts,mat):
        i=len(self.v);self.v.extend(convert(p) for p in pts)
        self.f.append(tuple(range(i,i+len(pts))));self.mi.append(mat)
    def finish(self,name):
        m=bpy.data.meshes.new(name);m.from_pydata(self.v,[],self.f);m.update()
        for mat in mats:m.materials.append(mat)
        for f,i in zip(m.polygons,self.mi):f.material_index=i
        o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o)
def plate(m,c,n,axis,w,l):
    c,n,axis=Vector(c),Vector(n).normalized(),Vector(axis).normalized()
    side=n.cross(axis).normalized()
    axis=side.cross(n).normalized()
    a=c-axis*l*.55
    b=c+side*w-axis*l*.14
    d=c-side*w-axis*l*.14
    tip=c+axis*l*.64
    ridge=c+n*w*.35
    m.face([a,b,ridge],1);m.face([b,tip,ridge],0)
    m.face([tip,d,ridge],0);m.face([d,a,ridge],1)
    # Inlaid narrow stripe along the ridge.
    m.face([ridge+n*.001,tip+n*.001,c+axis*l*.2+side*w*.11+n*w*.32],2)
body=Batch()
for s in [-1,1]:
    for row in range(3):
        for i in range(7):
            z=-.56+i*.19+(row%2)*.06
            y=.27-row*.18
            x=s*(.47 if row==1 else .39)*(1-.13*max(0,z))
            plate(body,(x,y,z),(s,.3-row*.19,.06),(0,-.19,1),.105,.245)
    for i in range(7):
        z=-.43+i*.17
        plate(body,(s*.18,.43,z),(s*.3,1,0),(0,0,1),.13,.22)
body.finish('Carapace')
crown=Batch()
for s in [-1,1]:
    for i in range(3):
        plate(crown,(s*(.06+i*.068),.19-i*.051,-.19+i*.054),
              (s*.4,1,-.5),(s*.2,0,1),.062,.19)
plate(crown,(0,.24,-.18),(0,1,-.6),(0,.1,1),.075,.21)
crown.finish('Crown')
# Reusable armor and crystal ridges for the other creatures.
wolf=Batch()
for s in [-1,1]:
    for j in range(5):
        z=-.46+j*.21
        plate(wolf,(s*.28,.16-j*.012,z),(s,.55,0),(0,-.18,1),.095,.22)
    for j in range(3):
        plate(wolf,(s*(.1+j*.055),.3-j*.035,-.48+j*.1),
              (s*.4,1,0),(s*.18,0,1),.071,.18)
wolf.finish('WolfArmor')
golem=Batch()
for s in [-1,1]:
    for j in range(4):
        plate(golem,(s*(.52-j*.03),.49-j*.24,-.38),
              (s*.4,.1,-1),(0,-1,.04),.16,.36)
    for j in range(3):
        plate(golem,(s*(.17+j*.17),.65,-.29),(s*.3,1,-.4),(0,0,1),.13,.24)
golem.finish('GolemArmor')
# Ivory and gilded shoulder shells for the player.
mats.extend([material('Ivory porcelain',(.72,.84,.97),.28,.24),
             material('Antique gold',(.78,.43,.10),.72,.25),
             material('Turquoise enamel',(.015,.52,.65),.38,.19,.25)])
pauldron=Batch()
from math import sin,cos,pi
def pipe(batch,points,r,mat):
    for a,b in zip(points,points[1:]):
        a,b=Vector(a),Vector(b); d=(b-a).normalized()
        u=d.cross(Vector((0,1,0)))
        if u.length<.01:u=d.cross(Vector((1,0,0)))
        u.normalize();v=d.cross(u).normalized()
        ring=lambda p:[p+r*(u*cos(j*pi/3)+v*sin(j*pi/3)) for j in range(6)]
        aa,bb=ring(a),ring(b)
        for j in range(6):batch.face([aa[j],aa[(j+1)%6],bb[(j+1)%6],bb[j]],mat)
def shellpoint(a,y,w,d):
    return (.015+w*cos(a),y,d*sin(a))
rows=[(.081,.035,.044),(.064,.091,.105),(.018,.129,.144),(-.046,.128,.14),(-.093,.106,.118)]
for (y,w,d),(yy,ww,dd) in zip(rows,rows[1:]):
    for j in range(16):
        a=-pi*.68+j*pi*1.36/16; b=-pi*.68+(j+1)*pi*1.36/16
        pauldron.face([shellpoint(a,y,w,d),shellpoint(b,y,w,d),
                       shellpoint(b,yy,ww,dd),shellpoint(a,yy,ww,dd)],3)
for y,w,d in [rows[2],rows[-1]]:
    pipe(pauldron,[shellpoint(-pi*.68+j*pi*1.36/24,y,w+.002,d+.002) for j in range(25)],.007,4)
for a in [-1.65,-.85,0,.85,1.65]:
    pipe(pauldron,[shellpoint(a,y,w+.003,d+.003) for y,w,d in rows[1:]],.004,4)
# Faceted enamel set into the outside of the shell.
c=Vector((.15,-.024,0))
rim=[Vector((.148,-.024+.047,0)),Vector((.148,-.024,.045)),
     Vector((.148,-.024-.047,0)),Vector((.148,-.024,-.045))]
for j in range(4):pauldron.face([rim[j],rim[(j+1)%4],c+Vector((.018,0,0))],5)
pipe(pauldron,rim+[rim[0]],.006,4)
pauldron.finish('HeroPauldron')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'dragon-armor.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'dragon-armor.glb'),export_format='GLB',export_yup=True)
print('DRAGON_ARMOR_OK')

