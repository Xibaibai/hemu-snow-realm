"""Generate the player's crystal sword in local animation coordinates."""
import bpy, math
from mathutils import Vector
from math import sin,cos,pi
from pathlib import Path
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
out=Path(__file__).resolve().parent/'assets'
def mat(name,color,metal,rough,emit=0):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    p.inputs['Emission Color'].default_value=(*color,1)
    p.inputs['Emission Strength'].default_value=emit
    return m
gold=mat('Engraved gold',(.72,.4,.095),.72,.24)
steel=mat('Blue crystal steel',(.025,.25,.73),.53,.18,.24)
gem=mat('Luminous ice',(.035,.72,1),.24,.18,1.3)
leather=mat('Wrapped leather',(.045,.018,.035),.12,.72)
silver=mat('Silver edges',(.63,.8,.96),.78,.23)
class Batch:
    def __init__(self,mat):self.mat=mat;self.v=[];self.f=[]
    def face(self,pts):
        i=len(self.v);self.v.extend(tuple(p) for p in pts);self.f.append(tuple(range(i,i+len(pts))))
    def tube(self,pts,r,n=6):
        pts=[Vector(p) for p in pts]
        rows=[]
        for i,p in enumerate(pts):
            d=pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]
            d.normalize()
            u=d.cross(Vector((0,1,0)))
            if u.length<.01:u=d.cross(Vector((1,0,0)))
            u.normalize();v=d.cross(u).normalized()
            rows.append([p+r*(u*cos(j*2*pi/n)+v*sin(j*2*pi/n)) for j in range(n)])
        for a,b in zip(rows,rows[1:]):
            for j in range(n):self.face([a[j],a[(j+1)%n],b[(j+1)%n],b[j]])
    def crystal(self,x,y,z,w,d,h):
        mid=[(x-w,y,z),(x,y-d,z),(x+w,y,z),(x,y+d,z)]
        for j in range(4):
            self.face([mid[j],mid[(j+1)%4],(x,y,z+h)])
            self.face([mid[(j+1)%4],mid[j],(x,y,z-h*.56)])
    def finish(self):
        m=bpy.data.meshes.new(self.mat.name);m.from_pydata(self.v,[],self.f);m.update()
        o=bpy.data.objects.new(self.mat.name,m);bpy.context.collection.objects.link(o)
        o.data.materials.append(self.mat)
G,S,E,L,M=[Batch(m) for m in [gold,steel,gem,leather,silver]]
# Faceted blade with a narrow central ridge and silver cutting edges.
rows=[]
for z,w,d in [(.23,.028,.018),(.31,.102,.034),(.46,.069,.027),(1.13,.049,.02),(1.40,.0005,.0005)]:
    rows.append([(-w,0,z),(-w*.78,-d*.26,z),(0,-d,z),(w*.78,-d*.26,z),
                 (w,0,z),(w*.78,d*.26,z),(0,d,z),(-w*.78,d*.26,z)])
for a,b in zip(rows,rows[1:]):
    for j in range(8):
        (M if j in (0,3,4,7) else S).face([a[j],a[(j+1)%8],b[(j+1)%8],b[j]])
for s in [-1,1]:
    for side in [-1,1]:
        E.tube([(s*.024,side*.028,.38),(s*.017,side*.026,.62),(s*.01,side*.021,.98),(0,0,1.39)],.004)
        G.tube([(s*.012,side*.036,.29),(s*.06,side*.027,.39),(s*.048,side*.026,.48)],.009)
    # Swept quillons with curling gold tips.
    pts=[]
    for i in range(22):
        t=i/21
        pts.append((s*(.018+.22*t),0,.18+.063*sin(t*pi)-.03*t))
    G.tube(pts,.022)
    G.tube([(s*(.18+.067*sin(t*pi/12)),0,.215+.047*(1-cos(t*pi/12))) for t in range(13)],.012)
    E.crystal(s*.233,0,.238,.027,.031,.055)
    for side in [-1,1]:
        G.tube([(s*.035,side*.032,.12),(s*.073,side*.039,.18),(s*.04,side*.04,.23)],.009)
# Grip and diagonal wrap.
L.tube([(0,0,-.18),(0,0,.16)],.028,10)
G.tube([(.029*cos(i*2*pi/18),.029*sin(i*2*pi/18),-.17+i/180*.32) for i in range(181)],.004,5)
for z in [-.184,-.16,.13,.16]:
    G.tube([(.034*cos(i*2*pi/12),.034*sin(i*2*pi/12),z) for i in range(13)],.008)
E.crystal(0,0,-.218,.037,.037,.068)
for side in [-1,1]:
    G.crystal(0,side*.025,.195,.061,.019,.103)
    E.crystal(0,side*.047,.195,.038,.014,.071)
for batch in [G,S,E,L,M]:batch.finish()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'sword.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'sword.glb'),export_format='GLB',export_yup=True)
print('SWORD_EXPORT_OK')

