"""Bake locomotion on the same 16-bone Blender control rig used by the sword clips."""
import json
import math
import runpy
import sys
from pathlib import Path

import bpy

root = Path(__file__).resolve().parent
rig = runpy.run_path(str(root.parent / 'combat-art' / 'bake.py'))
rig['rig'].name = 'Snowfield cat'
rest = rig['rest']
actions = {}


def pose(y=.55, z=0, lean=0, twist=0, bank=0, hand=(.46,.72,.26), other=None,
         left=(-.198,.104,0), right=None, shift=0):
    twin = lambda v: (-v[0], v[1], v[2])
    return [y,z,lean,twist,bank,*hand,*(other or twin(hand)),.98,.52,
            *left,*(right or twin(left)),shift]


def gait(angle, stride, lift, bend):
    keys = {}
    for i in range(13):
        t = i * math.pi / 6
        s, c = math.sin(t), math.cos(t)
        def step(side):
            across = -side * c * stride * math.sin(angle)
            return (side * .194 + across, .104 + lift * max(0, s * side),
                    -side * c * stride * math.cos(angle))
        def arm(side):
            return (side * (.45 + .033 * abs(c)), .76 + bend*.48 + .05*s*side,
                    .15 + side*c*stride*.79)
        keys[round(i*3.5)] = pose(.54 + lift*.16*math.cos(t*2+.5), .04, bend,
                                  .13*c, .05*s, arm(1), arm(-1), step(-1), step(1), -.042*s)
    return keys


actions['idle'] = {0:rest, 11:pose(.565,.009,.024), 23:pose(.544,-.017,-.013),
                   34:pose(.56,twist=.056,shift=.027), 42:rest}
for i in range(8):
    actions['walk'+str(i)] = gait(i*math.pi/4,.285,.17,.094)
actions['run'] = gait(0,.395,.254,.196)
actions['sprint'] = gait(0,.449,.338,.335)
actions['brake'] = {0:pose(.51,lean=.18), 10:pose(.345,-.132,-.32,.08,-.08,
                    (.61,.89,.36),left=(-.27,.104,.32),right=(.26,.104,-.18)),
                    25:pose(.436,lean=.37,hand=(.56,.58,.32)), 42:rest}
for d, name in [(-1,'left'),(1,'right')]:
    actions[name] = {0:rest, 16:pose(.475,.09,.19,d*.35,-d*.27,(.63,.77,.14),
                     left=(-.29,.104+.16*(d<0),-.12*d),right=(.29,.104+.16*(d>0),.12*d),shift=.086*d),
                     32:pose(.485,.11,.17,d*.225,-d*.13),42:rest}

compress = pose(.307,.09,.43,hand=(.53,.565,.24),left=(-.263,.104,.19))
loft = pose(.61,0,-.09,.17,-.05,(.54,1.35,.3),(-.61,.87,-.21),
            (-.25,.392,.26),(.21,.18,-.31))
fall = pose(.506,.02,.12,hand=(.85,1.02,.166),left=(-.294,.194,.12))
actions['jump'] = {0:compress, 9:pose(.636,.02,-.07,hand=(.57,1.14,.17)), 22:loft, 42:fall}
actions['fall'] = {0:fall, 20:pose(.555,lean=.24,hand=(.75,1.225,.25),left=(-.26,.12,.08)), 42:fall}
actions['land'] = {0:fall, 9:compress, 22:pose(.399,.049,.33,hand=(.56,.66,.31)), 42:rest}
curl = pose(.436,0,.89,.12,.13,(.44,.92,.34),left=(-.186,.339,.376))
actions['roll'] = {0:compress, 9:curl, 29:curl, 36:compress, 42:rest}
down = pose(.21,-.05,-.92,.15,-.16,(.55,.16,-.255),left=(-.252,.118,.413))
actions['slam'] = {0:fall, 7:compress, 17:pose(.37,.13,.92,hand=(.43,.263,.45)),
                   26:down, 34:pose(.26,-.1,-.73,hand=(.518,.245,-.2)), 42:down}
actions['recover'] = {0:down, 12:pose(.285,-.07,-.29,hand=(.51,.121,-.18),left=(-.24,.11,.314)),
                      25:compress, 36:pose(.53,.08,.28), 42:rest}
hang = pose(.668,-.092,-.052,hand=(.38,1.6,.37),left=(-.21,.188,.14))
actions['hang'] = {0:hang, 21:pose(.65,-.135,-.033,hand=(.38,1.6,.37),
                   left=(-.217,.32,.18),right=(.205,.174,.1)), 42:hang}
actions['shimmy'] = {0:hang, 10:pose(.636,-.133,-.05,.14,-.15,(.61,1.566,.37),
                     (-.25,1.6,.37),(-.24,.14,.09),(.25,.347,.24),.067),
                     21:hang, 31:pose(.632,-.125,-.06,-.15,.14,(.255,1.6,.37),
                     (-.595,1.566,.37),(-.218,.35,.24),(.27,.19,.065),-.052), 42:hang}
actions['climb'] = {0:hang, 12:pose(.645,-.09,.115,hand=(.398,1.07,.36),
                    left=(-.232,.415,.221),right=(.197,.214,.146)),
                    25:pose(.442,.093,.662,.18,.07,(.43,.509,.334),left=(-.25,.417,.32)),
                    33:compress,42:rest}
actions['vault'] = {0:pose(.495,.123,.41,hand=(.385,.86,.61)),
                    12:pose(.566,.19,.66,.18,.21,(.38,.50,.545),left=(-.29,.38,.22)),
                    23:pose(.535,.14,.56,.59,.48,(.37,.344,-.05),(-.66,.941,.12),
                            (-.41,.406,.206),(-.085,.33,.445),-.1), 34:fall,42:compress}
actions['slide'] = {0:pose(.427,-.13,-.27,.32,.092,(.75,.94,.119),left=(-.343,.104,.1)),
                    20:pose(.42,-.14,-.25,.25,-.1,(.765,.859,.195),left=(-.35,.104,.086))}
actions['slide'][42] = actions['slide'][0]
actions['bump'] = {0:rest, 7:pose(.48,-.09,-.28,hand=(.475,1.02,.445)),
                   19:pose(.41,-.12,-.15,hand=(.596,.78,.23),left=(-.24,.14,.195)),42:rest}
clips = {name:rig['animate'](name, keys) for name,keys in actions.items()}
(root/'poses.json').write_text(json.dumps(clips,separators=(',',':'))+'\n')
if '--blend' in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'cat-motion.blend'))
print('Baked',len(clips),'locomotion actions on',len(rig['pb']),'bones')
