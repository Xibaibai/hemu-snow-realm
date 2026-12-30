"""Blender 5.3: animated control rig for Hemu's articulated cat. One metre per unit."""
import bpy, json, math, sys
from pathlib import Path
from mathutils import Vector

out=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=60
arm=bpy.data.armatures.new('Hemu')
rig=bpy.data.objects.new('Cat sword rig',arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
# Game +Y is up, +Z is forward. Vertical controls use the game's local axes.
def xyz(v):
    x,y,z=v
    return Vector((x,-z,y))

def make(name,base,end,parent=None):
    b=arm.edit_bones.new(name)
    b.head=xyz(base)
    b.tail=xyz(end)
    if parent:
        b.parent=arm.edit_bones[parent]
    return b

rest=[.55,0, 0,0,0, .46,.72,.26, -.46,.72,.26, .98,.52, -.198,.104,0, .198,.104,0, 0]
make('Root',(0,0,0),(0,.1,0))
make('Torso',(0,.55,0),(0,1.03,0),'Root')
make('Head',(0,1.03,0),(0,1.79,0),'Torso')
for s,side in [(-1,'L'),(1,'R')]:
    make('Hand.'+side,(.46*s,.72,.26),(.46*s,.83,.26),'Root')
    make('Foot.'+side,(.198*s,.104,0),(.198*s,.21,0),'Root')
    make('Shoulder.'+side,(s*.308,.969,.034),(s*.54,.74,-.08),'Torso')
    make('Forearm.'+side,(s*.54,.74,-.08),(s*.46,.72,.26),'Shoulder.'+side)
    make('Thigh.'+side,(s*.165,.596,0),(s*.205,.35,.15),'Torso')
    make('Shin.'+side,(s*.205,.35,.15),(s*.198,.104,0),'Thigh.'+side)
make('Sword',(.46,.72,.26),(.46,2.22,.26),'Hand.R')
bpy.ops.object.mode_set(mode='POSE')
pb=rig.pose.bones
for b in pb:
    b.rotation_mode='YXZ'
for side in 'LR':
    for end,target in [('Forearm.','Hand.'),('Shin.','Foot.')]:
        c=pb[end+side].constraints.new('IK')
        c.target=rig
        c.subtarget=target+side
        c.chain_count=2
# Row format: torso height, depth, pitch, yaw, roll; sword paw and free paw;
# blade yaw, elevation; left/right plants; lateral weight transfer.
cut={
 0:rest,
 7:[.48,-.05,.03,.54,-.11, .71,.98,-.07, -.18,.93,.57, 1.95,.56, -.22,.13,.13, .25,.104,-.11, .06],
 11:[.436,-.096,-.075,.86,-.15, .65,1.045,-.28, -.18,.94,.555, 2.275,.36, -.235,.146,.22, .29,.104,-.16, .077],
 15:[.433,.047,.18,.45,-.06, .86,.958,.226, -.374,.835,.38, 1.41,.18, -.28,.107,.34, .29,.104,-.16, .02],
 18:[.474,.18,.29,-.206,.09, .212,.955,.815, -.655,.78,.066, .005,.01, -.28,.104,.34, .29,.106,-.16, -.028],
 23:[.446,.21,.325,-.93,.14, -.24,.723,.664, -.612,.816,-.205, -1.48,-.20, -.28,.104,.34, .27,.152,-.08, -.074],
 30:[.476,.13,.249,-.66,.075, -.104,.695,.638, -.574,.759,.036, -1.23,-.332, -.264,.104,.264, .25,.117,-.06, -.055],
 36:[.52,.04,.105,-.21,.013, .341,.69,.49, -.516,.747,.16, .305,-.13, -.23,.119,.105, .23,.104,-.022, -.02],
 42:rest}
reverse={
 0:rest,
 7:[.435,-.01,.268,-.69,.084, -.13,.69,.569, -.623,.821,-.075, -1.44,-.24, -.245,.104,.185, .225,.116,-.147, -.06],
 11:[.38,-.055,.347,-.86,.17, -.244,.557,.484, -.58,.91,-.21, -1.93,-.27, -.28,.104,.14, .282,.147,-.11, -.087],
 15:[.443,.09,.243,-.517,.097, -.114,.699,.741, -.62,.875,-.11, -1.12,-.15, -.285,.104,.075, .296,.136,.265, -.036],
 18:[.538,.146,.094,.15,-.03, .236,.975,.75, -.44,.92,.342, .01,.233, -.285,.121,-.08, .273,.104,.312, .033],
 23:[.599,.103,-.159,.831,-.116, .832,1.28,.108, -.155,.941,.511, 1.804,.664, -.23,.184,-.093, .273,.104,.312, .076],
 31:[.521,.025,-.08,.495,-.089, .768,1.12,.055, -.245,.866,.393, 1.833,.473, -.21,.104,-.09, .25,.104,.26, .04],
 42:rest}
breaker={
 0:rest,
 7:[.462,-.057,-.124,.407,-.124, .767,1.163,-.165, -.164,1.022,.537, 1.56,1.12, -.237,.136,.066, .258,.104,-.159, .089],
 12:[.585,-.098,-.322,.312,-.104, .652,1.423,-.117, -.216,1.29,.494, .5,1.992, -.245,.24,.268, .277,.104,-.18, .06],
 15:[.548,.02,-.108,.116,-.031, .608,1.35,.308, -.418,1.034,.421, .286,1.264, -.236,.16,.374, .269,.104,-.182, .016],
 18:[.378,.23,.577,-.265,.087, .257,.756,.91, -.669,.857,-.044, -.047,-.286, -.241,.104,.405, .279,.128,-.139, -.067],
 22:[.296,.242,.641,-.38,.124, .199,.535,.83, -.702,.798,-.083, -.114,-.298, -.241,.104,.405, .29,.151,-.106, -.089],
 30:[.405,.177,.42,-.23,.067, .326,.63,.717, -.632,.671,.132, .145,-.174, -.241,.104,.345, .249,.104,-.112, -.051],
 42:rest}
heavy={
 0:rest,
 3:[.44,-.059,.209,.315,-.197, .666,.625,.11, -.302,.813,.43, 1.497,-.225, -.286,.149,.118, .285,.104,-.191, .06],
 6:[.412,-.105,-.09,.766,-.139, .726,1.092,-.184, -.102,.897,.552, 1.856,.697, -.323,.104,.226, .297,.104,-.213, .124],
 11:[.405,-.146,-.226,.892,-.126, .624,1.25,-.355, -.084,1.074,.483, 1.967,1.358, -.323,.104,.226, .297,.104,-.213, .129],
 13:[.461,-.135,-.298,.782,-.148, .674,1.335,-.266, -.112,1.155,.391, 1.943,1.654, -.32,.138,.23, .297,.104,-.213, .12],
 16:[.544,.057,.046,.437,-.11, .824,1.287,.251, -.402,.965,.49, 1.21,1.063, -.288,.181,.337, .287,.104,-.221, .066],
 18:[.381,.242,.584,-.305,.113, .113,.807,.922, -.646,.829,-.115, -.066,-.172, -.257,.104,.439, .289,.144,-.131, -.082],
 22:[.267,.262,.711,-.818,.195, -.18,.488,.727, -.649,.827,-.24, -1.015,-.26, -.257,.104,.439, .312,.175,-.066, -.119],
 26:[.323,.2,.566,-.715,.152, -.13,.504,.664, -.66,.803,-.115, -1.28,-.226, -.257,.104,.439, .298,.143,-.052, -.096],
 34:[.471,.09,.269,-.292,.02, .351,.704,.617, -.534,.781,.083, .036,-.078, -.248,.123,.211, .27,.104,-.043, -.04],
 42:rest}
hurt={
 0:rest,
 6:[.477,-.11,-.324,-.332,.184, .704,.898,.035, -.62,.948,-.16, 1.69,.847, -.238,.104,.095, .263,.128,-.195, -.08],
 13:[.422,-.164,-.241,-.242,.127, .667,.814,.046, -.696,.923,-.095, 1.828,.342, -.255,.137,.051, .285,.104,-.331, -.114],
 24:[.424,-.06,.248,.117,-.125, .599,.685,.345, -.419,.76,.457, 1.144,.176, -.22,.104,.091, .273,.104,-.275, -.016],
 33:[.513,.012,.085,.053,-.07, .493,.72,.311, -.442,.726,.286, 1.028,.343, -.208,.104,.035, .233,.13,-.145, .019],
 42:rest}

def key(name,data,prop,frame):
    b=pb[name]
    setattr(b,prop,data)
    b.keyframe_insert(data_path=prop,frame=frame,group=name)

def animate(name,keys):
    rig.animation_data_create()
    action=bpy.data.actions.new(name)
    rig.animation_data.action=action
    for frame,row in keys.items():
        assert len(row)==20
        key('Torso',(row[19],row[0]-.55,row[1]),'location',frame)
        key('Torso',row[2:5],'rotation_euler',frame)
        key('Head',(-row[2]*.58,-row[3]*.65,0),'rotation_euler',frame)
        for joint,i in [('Hand.R',5),('Hand.L',8),('Foot.L',13),('Foot.R',16)]:
            key(joint,[row[j]-rest[j] for j in range(i,i+3)],'location',frame)
        key('Sword',(math.pi/2-row[12],row[11],0),'rotation_euler',frame)
    action.use_fake_user=True
    rows=[]
    for frame in range(43):
        scene.frame_set(frame)
        eval_bones=rig.evaluated_get(bpy.context.evaluated_depsgraph_get()).pose.bones
        def pos(b):
            x,y,z=eval_bones[b].head
            return [x,z,-y]
        x,y,z=pos('Torso')
        r=eval_bones['Sword'].rotation_euler
        vals=[y,z,*eval_bones['Torso'].rotation_euler,*pos('Hand.R'),*pos('Hand.L'),r.y,math.pi/2-r.x,*pos('Foot.L'),*pos('Foot.R'),x]
        if frame in keys:
            assert max(abs(a-b) for a,b in zip(vals,keys[frame]))<.0001,(name,frame,vals)
        rows.append([round(v*1000) for v in vals])
    return rows

scene.frame_start=0
scene.frame_end=42
if __name__=='__main__':
    clips={name:animate(name,clip) for name,clip in [('cut',cut),('reverse',reverse),('breaker',breaker),('heavy',heavy),('hurt',hurt)]}
    (out/'poses.json').write_text(json.dumps(clips,separators=(',',':'))+'\n')
    if '--blend' in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=str(out/'cat-combat.blend'))
    print('Baked sword rig',len(pb),'bones,',len(clips),'actions')
