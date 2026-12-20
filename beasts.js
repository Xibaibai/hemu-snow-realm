import * as T from 'three'
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js'

const night = 0x171831, fur = 0x333967, blue = 0x556dad, snow = 0xf1fcff
const silver = 0xa8d4ef, ice = 0x39bafa, glow = 0x82faff, amber = 0xff5112
const sides = [-1, 1], up = new T.Vector3(0,1,0)
const stone = new T.DodecahedronGeometry(1), oval = new T.IcosahedronGeometry(1,1)
const point = new T.ConeGeometry(1,1,5).toNonIndexed()
const rod = new T.CylinderGeometry(.68,1,1,6).toNonIndexed()
const gem = new T.OctahedronGeometry(1)
const templates = new Map()

// Bake each rigid bone into one colored mesh plus optional luminous inlays.
function sculpt(kind,armor) {
  const rig = new T.Group(), batches = new Map()
  function joint(parent,name,x,y,z) {
    const g = new T.Group()
    g.name = name
    g.position.set(x,y,z)
    parent.add(g)
    batches.set(g,[[],[]])
    return g
  }
  const v = new T.Vector3(), c = new T.Color(), q = new T.Quaternion()
  function stamp(g,color,shape,p,scale,rotation,lit=false,tip=null) {
    const data = batches.get(g)[+lit], pos = shape.attributes.position
    for (let i=0;i<pos.count;i++) {
      v.fromBufferAttribute(pos,i)
      c.set(tip && v.y>0 ? tip : color)
      if(!lit)c.multiplyScalar(.89+.18*v.y+.07*v.x)
      v.multiply(scale).applyQuaternion(rotation).add(p)
      data.push(v.x,v.y,v.z,c.r,c.g,c.b)
    }
  }
  function mass(g,color,x,y,z,w,h,d,tilt=0,roll=0,lit=false) {
    q.setFromEuler(new T.Euler(tilt,0,roll))
    stamp(g,color,kind==='golem'?stone:oval,new T.Vector3(x,y,z),new T.Vector3(w,h,d),q,lit)
  }
  function spur(g,color,from,to,r,shape=point,lit=false) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to), dir = b.clone().sub(a)
    const size = new T.Vector3(r,dir.length(),r)
    stamp(g,color,shape,a.lerp(b,.5),size,q.setFromUnitVectors(up,dir.normalize()),lit,color===ice?snow:null)
  }
  function plate(g,color,x,y,z,w,h,d,roll=0,lit=false,shape=gem) {
    stamp(g,color,shape,new T.Vector3(x,y,z),new T.Vector3(w,h,d),
      q.setFromAxisAngle(new T.Vector3(0,0,1),roll),lit)
  }
  const giant = kind==='golem', dragon = kind==='dragon'
  const body = joint(rig,'body',0,giant?1.65:.84,0)
  if (giant) {
    mass(body,night,0,.1,0,.74,.78,.45)
    mass(body,blue,0,.39,0,.91,.53,.51)
    mass(body,fur,0,-.38,0,.59,.37,.4)
    mass(body,night,0,.4,-.44,.34,.38,.15)
    mass(body,glow,0,.4,-.53,.2,.28,.11,0,0,true)
    // Recess the bright core behind a segmented metal socket.
    plate(body,0x1462ae,0,.4,-.643,.143,.204,.049,0,true)
    plate(body,0xe5ffff,0,.4,-.681,.074,.126,.037,0,true)
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5
      const x=.286*Math.cos(a),y=.403+.337*Math.sin(a)
      plate(body,i%2?blue:silver,x,y,-.552,.078,.114,.084,a)
      plate(body,ice,x,y,-.626,.031,.056,.017,a,true)
    }
    for(let j=0;j<3;j++){
      const y=-.08-j*.153
      plate(body,0x486491,0,y,-.43,.491-j*.047,.147,.124)
      plate(body,0x153158,0,y-.036,-.48,.37-j*.054,.118,.095)
      plate(body,glow,0,y-.041,-.568,.095,.026,.012,0,true)
    }
    const head = joint(body,'head',0,.82,-.32)
    mass(head,night,0,0,0,.34,.38,.34)
    mass(head,silver,0,.22,0,.41,.22,.39)
    plate(head,0x314380,0,.19,-.333,.383,.198,.171)
    plate(head,night,0,.044,-.349,.098,.23,.089)
    plate(head,ice,0,.27,-.472,.062,.135,.04,0,true)
    for (const s of sides) {
      mass(head,amber,s*.158,.03,-.35,.125,.042,.05,0,s*.28,true)
      plate(head,silver,s*.207,-.071,-.31,.079,.204,.087,-s*.35)
      spur(head,0x5f82b6,[s*.297,.09,-.185],[s*.423,.457,-.112],.116)
      spur(head,ice,[s*.24,.13,0],[s*.53,.59,.15],.14)
      spur(body,snow,[s*.78,.59,-.21],[s*.12,.16,-.59],.19)
      const arm = joint(body,'arm'+s,s*.87,.41,0)
      mass(arm,fur,0,0,0,.52,.51,.56)
      mass(arm,silver,0,.18,0,.51,.36,.58)
      for (let i=0;i<3;i++){
        spur(arm,ice,[s*.12,.2,i*.22-.21],[s*(.5+i*.08),.78-i*.09,i*.36-.25],.2)
        const x=s*(.02+i*.145),y=.12-i*.062,z=-.483+.06*i
        plate(arm,blue,x,y,z,.137,.28,.134,s*.46)
        plate(arm,0x8fe7ff,x,y,z-.117,.026,.133,.016,s*.46,true)
      }
      spur(arm,glow,[0,0,0],[s*.31,-.99,-.23],.21,rod,true)
      mass(arm,blue,s*.29,-.84,-.21,.42,.52,.48,.2)
      mass(arm,night,s*.33,-1.13,-.32,.44,.4,.48)
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4,x=s*.286+.372*Math.cos(a),z=-.228+.403*Math.sin(a)
        mass(arm,j%2?0x455287:0x7d9acd,x,-.845,z,.18,.153,.18)
        plate(arm,glow,x+.147*Math.cos(a),-.81,z+.15*Math.sin(a),.05,.086,.05,0,true)
      }
      for(let i=-1;i<=1;i++){
        const x=s*.34+i*.21
        mass(arm,fur,x,-1.16,-.65,.15,.24,.18)
        plate(arm,silver,x,-1.17,-.79,.105,.143,.078)
      }
      const leg = joint(body,'leg'+s,s*.41,-.48,0)
      mass(leg,blue,0,-.32,0,.34,.48,.35)
      mass(leg,fur,0,-.77,0,.39,.4,.38)
      mass(leg,night,0,-.94,-.13,.4,.25,.53)
      for(let i=-1;i<=1;i++) mass(leg,blue,i*.187,-1.035,-.47,.141,.139,.241)
      plate(leg,silver,0,-.594,-.359,.236,.291,.106)
      plate(leg,fur,0,-.594,-.419,.157,.209,.071)
      plate(leg,glow,0,-.594,-.474,.063,.104,.037,0,true)
      spur(leg,ice,[0,-.65,-.19],[s*.12,-.39,-.48],.17)
    }
  } else {
    if (dragon) rig.scale.setScalar(2.15)
    if (dragon) {
      const head=joint(body,'head',0,.72,-.83)
      wyrm(head)
      if(armor){
        body.add(armor.carapace.clone(true))
        head.add(armor.crown.clone(true))
      }
    } else {
      mass(body,fur,0,0,.05,.32,.35,.83)
      mass(body,night,0,.07,-.38,.39,.44,.46)
      mass(body,silver,0,-.02,-.55,.31,.37,.32)
      for(let row=0;row<4;row++){
        const y=.066-.074*row
        plate(body,row%2?silver:snow,0,y,-.819+.042*row,.232-.028*row,.147,.089)
      }
      plate(body,night,0,-.031,-.873,.105,.154,.047)
      plate(body,glow,0,-.031,-.91,.053,.098,.029,0,true)
      const head = joint(body,'head',0,.29,-.75)
      mass(head,fur,0,0,0,.286,.272,.315)
      mass(head,blue,0,.114,-.12,.249,.157,.22)
      mass(head,snow,0,-.053,-.284,.166,.111,.221)
      mass(head,night,0,-.018,-.454,.125,.08,.082)
      plate(head,0x46639a,0,.039,-.467,.089,.025,.055)
      plate(head,0x85c9ec,0,.127,-.287,.075,.132,.036)
      plate(head,night,0,.132,-.305,.048,.089,.032)
      plate(head,glow,0,.132,-.337,.026,.053,.013,0,true)
      const jaw = joint(head,'jaw',0,-.13,-.13)
      mass(jaw,night,0,-.012,-.16,.149,.055,.201)
      mass(jaw,silver,0,-.052,-.16,.124,.044,.184)
      mass(jaw,0x9c375c,0,.026,-.14,.086,.027,.141)
      spur(head,ice,[0,.15,-.2],[0,.34,-.15],.091)
      for(const s of sides){
        spur(head,night,[s*.155,.137,.012],[s*.257,.47,.126],.132)
        spur(head,ice,[s*.166,.167,-.055],[s*.25,.421,.052],.076)
        spur(head,0x1c2a5a,[s*.174,.19,-.087],[s*.244,.392,.015],.051)
        mass(head,night,s*.158,.039,-.241,.126,.076,.08,0,s*.41)
        mass(head,amber,s*.168,.04,-.281,.088,.037,.057,0,s*.41,true)
        mass(head,0xffdf6a,s*.17,.039,-.328,.031,.031,.014,0,0,true)
        mass(head,night,s*.171,.04,-.341,.011,.023,.008)
        mass(head,0xfffbde,s*.184,.052,-.346,.008,.008,.005,0,0,true)
        mass(head,0x06091c,s*.06,-.018,-.524,.028,.017,.012,0,-s*.17)
        spur(head,silver,[s*.079,.09,-.311],[s*.302,.173,-.109],.047)
        spur(head,glow,[s*.201,-.026,-.294],[s*.349,.006,-.031],.021,point,true)
        spur(head,snow,[s*.105,-.097,-.391],[s*.112,-.226,-.37],.037)
        spur(jaw,snow,[s*.088,-.001,-.294],[s*.1,.07,-.278],.027)
        for(let i=0;i<7;i++){
          const y=.203-i*.046
          const x=s*(.21+.068*Math.sin(i*.51))
          spur(body,i%2?silver:0x6083b0,[x,y,-.59],[x*1.52,y-.13,-.425],.071)
          spur(body,i%3?blue:ice,[x,y,-.373],[x*1.45,y+.06,-.15],.086)
        }
        for(let i=0;i<3;i++) {
          spur(head,i===1?silver:snow,[s*.164,.04-i*.067,-.063],[s*(.418-.03*i),.116-i*.177,.149],.115)
          spur(body,i===0?ice:blue,[s*.218,.219-i*.069,-.46],[s*(.46-i*.022),.496-i*.191,-.123],.147)
        }
      }
    }
    for(const s of sides) {
      for (const front of sides) {
        const leg = joint(body,'leg'+s+','+front,s*.212,0,.491*front)
        if (dragon) {
          leg.position.x = s*(front===1?.352:.435)
          mass(leg,fur,0,-.104,0,.243,.333,.281)
          mass(leg,night,s*.052,-.432,.013,.16,.297,.183)
          mass(leg,blue,s*.079,-.551,-.016,.158,.169,.181)
          for(let j=0;j<3;j++){
            const y=-.213-.128*j
            plate(leg,j%2?blue:silver,s*.071,y,-.173,.19-.015*j,.118,.077)
            plate(leg,0x18447d,s*.071,y-.023,-.21,.127-.011*j,.081,.043)
            plate(leg,glow,s*.071,y-.038,-.252,.055,.018,.013,0,true)
          }
          spur(leg,ice,[s*.09,-.481,0],[s*.266,-.277,.187],.093)
          spur(leg,silver,[s*.09,-.458,-.144],[s*.091,-.65,-.203],.083)
          mass(leg,night,s*.072,-.716,-.092,.199,.124,.237)
          for(let i=-1;i<=1;i++) {
            const x=s*.072+i*.109
            mass(leg,blue,x,-.72,-.213,.076,.092,.119)
            spur(leg,snow,[x,-.723,-.26],[x+i*.03,-.833,-.435+Math.abs(i)*.04],.063)
          }
          continue
        }
        const knee = front===1?-.112:.061
        mass(leg,fur,0,-.104,0,.153,.29,.197)
        spur(leg,blue,[0,-.162,0],[0,-.414,knee],.121,rod)
        spur(leg,night,[0,-.38,knee],[0,-.727,.023],.09,rod)
        mass(leg,silver,0,-.658,.014,.081,.1,.093)
        mass(leg,night,0,-.747,-.039,.117,.093,.163)
        for (let i=-1;i<=1;i++) {
          spur(leg,snow,[i*.06,-.752,-.116],[i*.067,-.81,-.231],.043)
          spur(leg,silver,[i*.036,-.576,.028],[i*.079,-.51,.164],.037)
        }
      }
      if(dragon) wing(joint(body,'wing'+s,s*.23,.209,-.18),s)
    }
    for(let i=0;i<6;i++)
      spur(body,ice,[0,.261,-.42+i*.174],[0,.651-i*.047,-.265+i*.174],.123-i*.009)
    const tail = joint(body,'tail',0,.08,.633)
    spur(tail,fur,[0,0,0],[0,-.158,.404],.163,rod)
    spur(tail,dragon?blue:snow,[0,-.128,.322],[0,-.107,dragon?1.34:.785],.155)
    if(!dragon)for(let i=0;i<5;i++)for(const s of sides){
      const z=.062+i*.092
      spur(tail,i<3?blue:silver,[s*.067,-.09,z],[s*.127,-.163,z+.253],.113-i*.012)
    }
    if(dragon) for(let i=0;i<5;i++) spur(tail,ice,[0,-.091,.381+i*.189],[0,.111-i*.022,.518+i*.189],.079)
  }
  function wyrm(head) {
    const rune = 0x12efff
    mass(body,fur,0,.051,.04,.493,.438,.897)
    mass(body,night,0,.079,-.382,.602,.525,.476)
    spur(body,fur,[0,.11,-.382],[0,.72,-.793],.492,rod)
    for(let i=0;i<4;i++){
      plate(body,blue,0,.193+i*.109,-.787-i*.04,.403-i*.032,.199,.126)
    }
    plate(body,silver,0,.038,-.876,.411,.396,.136)
    plate(body,night,0,.051,-.93,.302,.33,.106)
    plate(body,rune,0,.052,-.986,.161,.261,.087,0,true)
    plate(body,snow,0,.074,-1.035,.077,.156,.051,0,true)

    plate(head,fur,0,.026,0,.381,.298,.347,0,false,stone)
    plate(head,blue,0,.153,-.114,.312,.191,.29)
    plate(head,night,0,.179,-.296,.117,.191,.075)
    plate(head,rune,0,.184,-.327,.066,.129,.058,0,true)
    spur(head,silver,[0,.238,-.105],[0,.602,.103],.142)
    spur(head,night,[0,-.068,-.149],[0,-.094,-.681],.218,rod)
    plate(head,blue,0,-.055,-.495,.187,.109,.259,0,false,stone)
    spur(head,silver,[0,-.019,-.522],[0,.125,-.409],.081)
    const jaw = joint(head,'jaw',0,-.196,-.105)
    plate(jaw,night,0,-.023,-.264,.19,.093,.336,0,false,stone)
    plate(jaw,blue,0,-.077,-.326,.16,.091,.289,0,false,stone)
    mass(jaw,0x493770,0,.029,-.23,.12,.04,.246)
    plate(jaw,0x19bdea,0,.061,-.198,.085,.035,.19,0,true)
    for(let j=0;j<3;j++)plate(head,j%2?0x5973a8:0x365487,0,.025+j*.023,-.593+j*.092,.161-.013*j,.069,.117)
    for (const s of sides) {
      // Shoulder scales and paired blades framing the heart.
      plate(body,blue,s*.468,.156,-.51,.331,.347,.283,s*.431,false,stone)
      for(let i=0;i<3;i++){
        const y=.243-i*.148
        spur(body,i===0?ice:blue,[s*.386,y,-.506],[s*(.876-i*.04),y+.368,-.342],.179)
        plate(body,i===0?silver:blue,s*.499,y,-.742,.31,.118,.091,s*.623)
        spur(body,rune,[s*.311,y-.132,-.779],[s*.642,y+.097,-.789],.018,point,true)
      }
      spur(body,silver,[s*.373,.249,-.785],[s*.099,-.223,-.946],.092)
      // Swept segmented horns and cheek crown.
      const bend=[s*.491,.357,.207]
      spur(head,night,[s*.172,.098,0],bend,.167,rod)
      spur(head,silver,[s*.354,.235,.122],bend,.142,rod)
      spur(head,ice,bend,[s*.579,.739,.454],.114)
      for(let i=0;i<4;i++){
        const y=.306+i*.069,x=s*(.462+i*.019),z=.177+i*.044
        spur(head,i%2?0x507bac:silver,[x,y,z],[x+s*.02,y+.056,z+.038],.142-.015*i,rod)
      }
      spur(head,ice,[s*.183,.168,-.081],[s*.259,.543,.193],.108)
      for(let i=0;i<3;i++){
        const y=.075-i*.105
        spur(head,i===1?silver:blue,[s*.243,y,-.088],[s*(.638-i*.061),y+.191-i*.115,.122],.126)
      }
      plate(head,night,s*.215,.031,-.244,.192,.091,.093,s*.39,false,stone)
      plate(head,amber,s*.222,.034,-.311,.147,.053,.046,s*.391,true)
      plate(head,0xfff298,s*.218,.032,-.351,.034,.041,.019,0,true)
      plate(head,night,s*.219,.033,-.367,.012,.034,.01)
      for(let i=0;i<4;i++){
        const z=-.219+i*.085
        plate(head,i===0?silver:blue,s*(.278+i*.019),.118-i*.018,z,.139,.072,.09,s*.327)
        spur(head,silver,[s*.193,-.113,z],[s*(.318+i*.061),-.248+i*.028,z+.173],.079)
      }
      spur(jaw,ice,[s*.103,-.09,-.44],[s*.183,-.28,-.224],.079)
      spur(head,silver,[s*.098,.059,-.318],[s*.486,.279,-.203],.071)
      spur(head,rune,[s*.182,-.043,-.299],[s*.411,.036,-.213],.022,point,true)
      mass(head,0x516ca4,s*.086,-.032,-.672,.055,.038,.039,0,s*.33)
      mass(head,0x070c22,s*.086,-.034,-.699,.038,.021,.021,0,s*.33)
      for(let i=0;i<4;i++){
        const z=-.621+i*.102, x=s*(.129+i*.012)
        spur(head,snow,[x,-.139,z],[x*1.04,i===0?-.349:-.252,z+.034],i===0?.052:.035)
        spur(jaw,silver,[x,-.029,z+.159],[x,.066,z+.18],.032)
      }
    }
  }
  function wing(g,s) {
    const base=[0,0,0], elbow=[s*.56,.679,.14], wrist=[s*1.21,1.095,.11]
    const tips=[[s*2.18,.79,.25],[s*1.9,.31,.68],[s*1.53,.03,1.08],[s*.919,-.11,1.339],[0,.03,.935]]
    const data = batches.get(g)[0]
    function panel(a,b,d,color){
      // Convex folds recede between the wing fingers and lighten at the rim.
      const patch=(i,j)=>{
        const u=i/6,v=j/6,w=1-u-v
        const p=a.map((x,k)=>x*w+b[k]*u+d[k]*v)
        p[2]+=.59*u*v+.126*w*(u+v)
        c.set(color).lerp(new T.Color(0x133064),.7*w)
        if(u+v>.82)c.lerp(new T.Color(0x78ddff),(u+v-.82)*3.7)
        data.push(...p,c.r,c.g,c.b)
      }
      for(let i=0;i<6;i++)for(let j=0;j<6-i;j++){
        patch(i,j);patch(i+1,j);patch(i,j+1)
        if(i+j<5){patch(i+1,j);patch(i+1,j+1);patch(i,j+1)}
      }
    }
    panel(base,elbow,tips[4],blue)
    panel(elbow,wrist,tips[4],fur)
    spur(g,night,base,elbow,.104,rod)
    spur(g,blue,elbow,wrist,.081,rod)
    for(let i=0;i<5;i++){
      const p=elbow.map((x,k)=>x+(wrist[k]-x)*i*.192)
      spur(g,i%2?silver:blue,p,[p[0]+s*.219,p[1]+.259,p[2]+.031],.093-i*.004)
      plate(g,silver,p[0],p[1],p[2]-.077,.115,.05,.058,s*.648)
    }
    spur(g,ice,wrist,[s*1.28,1.37,-.047],.075)
    spur(g,silver,wrist,[s*1.467,1.192,-.12],.086,rod)
    spur(g,snow,[s*1.467,1.192,-.12],[s*1.541,1.032,-.21],.064)
    for(let i=0;i<tips.length;i++){
      const a=tips[i], b=tips[i+1]
      spur(g,ice,wrist,a,i===0?.089:.046)
      const joint=wrist.map((x,k)=>x+(a[k]-x)*.886)
      const claw=[a[0]+s*.105,a[1]-.16,a[2]+.101]
      spur(g,silver,joint,a,.037,rod)
      spur(g,ice,a,claw,.033)
      if(!b) break
      const scallop = a.map((x,j)=>(x+b[j])*.403+wrist[j]*.194)
      panel(wrist,a,scallop,0x457ac6)
      panel(wrist,scallop,b,0x31539a)
      // A luminous spearhead follows each fold of the membrane.
      const vein=(to,t)=>wrist.map((x,k)=>x+(to[k]-x)*t-(k===2?.021:0))
      const mid=vein(scallop,.56)
      for(const tip of [a,b]){
        const edge=vein(tip,.648)
        spur(g,0x25deff,mid,edge,.015,rod,true)
        spur(g,glow,edge,vein(tip,.918),.021,point,true)
      }
      spur(g,glow,mid,vein(scallop,.17),.036,point,true)
    }
  }
  if(armor && kind==='wolf')body.add(armor.wolf.clone(true))
  if(armor && kind==='golem')body.add(armor.golem.clone(true))
  for(const [bone,parts] of batches) parts.forEach((data,lit)=>{
    if(!data.length) return
    const buf = new T.InterleavedBuffer(new Float32Array(data),6)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0))
    geo.setAttribute('color',new T.InterleavedBufferAttribute(buf,3,3))
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo,lit?light:shade)
    mesh.castShadow = !lit
    bone.add(mesh)
  })
  return rig
}

const shade = new T.MeshStandardMaterial({vertexColors:true,roughness:.51,metalness:.23,side:T.DoubleSide})
const frozenTint=new T.Color(0x4589c9)
// Subtle overlapping scales catch the light on the blue armor plates.
shade.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
    totalEmissiveRadiance*=.095+edge*1.72+diffuseColor.rgb*.55;
  `)
  s.vertexShader='varying vec3 scalePos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n scalePos=position;')
  s.fragmentShader='varying vec3 scalePos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 uvScale=vec2(scalePos.x+scalePos.z*.63,scalePos.y-scalePos.z*.27)*31.;
    float a=abs(fract(uvScale.x+uvScale.y)-.5);
    float b=abs(fract(uvScale.x-uvScale.y)-.5);
    float seam=smoothstep(.39,.49,max(a,b));
    float blueMask=smoothstep(.018,.12,diffuseColor.b-diffuseColor.r);
    float visible=1.-smoothstep(.14,.65,max(fwidth(uvScale.x),fwidth(uvScale.y)));
    diffuseColor.rgb*=1.-.19*seam*blueMask*visible;
  `)
}
const light = new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})

export function gaitWeights(speed) {
  const t=T.MathUtils.smoothstep(Math.max(0,speed),0,3)
  return [1-t,t]
}
export function stepPhase(phase,dt,speed,kind) {
  if(dt<=0||speed<=0)return phase
  const cadence=(kind==='golem'?2:kind==='dragon'?2.7:4)*Math.sqrt(Math.max(0,speed))
  return ((phase+Math.max(0,dt)*cadence/(2*Math.PI))%1+1)%1
}

// Keep clip time locked to combat's simulation clock. Slowed attacks, hit stops
// and a thaw in the middle of a swing all resume at the authoritative pose.
function animatedBeast(kind,{model,clips}){
  const root=new T.Group(),rig=cloneRig(model),mixer=new T.AnimationMixer(rig)
  const skin=shade.clone(),actions={}
  skin.onBeforeCompile=shade.onBeforeCompile
  root.add(rig)
  let skeleton
  rig.traverse(o=>{
    if(!o.isSkinnedMesh)return
    // GLTFLoader splits the material groups into meshes on the same armature.
    skeleton??=o.skeleton
    o.skeleton=skeleton
    if(o.material.name==='Hide')o.material=skin
    o.castShadow=!o.material.isMeshBasicMaterial
    o.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),kind==='dragon'?3.7:2.65)
  })
  for(const [name,clip] of Object.entries(clips)){
    const a=mixer.clipAction(clip).play()
    a.paused=true
    actions[name]=a
  }
  const joints={}
  rig.traverse(o=>{
    if(o.isBone)joints[o.name.replace(/^(Wolf|Golem|Dragon)_/,'')]=o
  })
  // Restore the mixer pose before sampling. Additive offsets must never accumulate
  // when a clip is paused or its sampled time does not change.
  const overlays=[]
  let overlayStrength=1
  function offset(name,x,y,z){
    const bone=joints[name]
    if(!bone)return
    overlays.push([bone,bone.quaternion.clone()])
    bone.quaternion.multiply(new T.Quaternion().setFromEuler(
      new T.Euler(x*overlayStrength,y*overlayStrength,z*overlayStrength)))
  }
  let stride=0,movement=0,lastAction='idle',transition=1,lastTime=-1
  let windDrive=0,hitDrive=0,bodyDrive=0
  let lastWeights={idle:1,run:0,attack:0,hurt:0,dead:0},from={...lastWeights}
  const actionTimes={attack:0,hurt:0,dead:0}
  function update(dt,time,{speed=0,action='idle',phase=0,flash=0,frozen=false,hitElement=null}={}){
    const glow=hitElement==='fire'?0xff8232:hitElement==='storm'?0xc483ff:hitElement==='ice'?0x68ddff:0xffd795
    skin.emissive.setHex(glow).multiplyScalar(flash*flash*.85)
    if(frozen)skin.emissive.add(frozenTint)
    if(time<lastTime||(lastAction==='dead'&&action!=='dead')){
      stride=movement=0;transition=1;lastAction=action
      windDrive=hitDrive=bodyDrive=0
      lastWeights={idle:1,run:0,attack:0,hurt:0,dead:0};from={...lastWeights}
    }
    lastTime=time
    if(frozen&&action!=='dead')return
    for(const [bone,q] of overlays)bone.quaternion.copy(q)
    overlays.length=0
    stride=stepPhase(stride,dt,speed,kind)
    movement=T.MathUtils.damp(movement,gaitWeights(speed)[1],12,dt)
    if(action!==lastAction){lastAction=action;transition=0;from={...lastWeights}}
    if(action in actionTimes)actionTimes[action]=Math.min(1,Math.max(0,phase))
    transition=Math.min(1,transition+dt*(action==='dead'?32:15))
    const blend=T.MathUtils.smoothstep(transition,0,1)
    // Even a lethal hit retains a short transition from the previous pose.
    const desired={idle:action==='idle'?1-movement:0,run:action==='idle'?movement:0,
      attack:+(action==='attack'),hurt:+(action==='hurt'),dead:+(action==='dead')}
    for(const key in actions){
      const a=actions[key],duration=clips[key].duration
      a.weight=T.MathUtils.lerp(from[key],desired[key],blend)
      a.time=key==='idle'?time%duration:key==='run'?stride*duration:actionTimes[key]*duration
    }
    mixer.update(0)
    for(const key in actions)lastWeights[key]=actions[key].weight
    const alive=1-lastWeights.dead
    overlayStrength=alive
    const t=stride*Math.PI*2, locomotion=lastWeights.run
    const wave=Math.sin(t),lift=Math.cos(t),breath=Math.sin(time*2.1)
    const attack=action==='attack'?Math.sin(Math.PI*Math.min(1,phase)):0
    const hurt=action==='hurt'?Math.sin(Math.PI*Math.min(1,phase)):0
    windDrive=T.MathUtils.damp(windDrive,attack,26,dt)
    hitDrive=T.MathUtils.damp(hitDrive,hurt,32,dt)
    bodyDrive=T.MathUtils.damp(bodyDrive,Math.abs(wave)*locomotion,14,dt)
    if(alive<.001)return
    const wind=windDrive
    if(kind==='golem'){
      offset('body',.085*bodyDrive-.08*hitDrive,.11*wave*locomotion,.085*lift*locomotion)
      offset('head',-.045*locomotion*lift+.08*hitDrive,-.045*wave*locomotion,0)
      for(const s of [-1,1]){
        offset('arm'+s,.21*s*wave*locomotion+.08*wind,0,s*(.045*locomotion+.03*hitDrive))
        offset('leg'+s,-.08*s*wave*locomotion,0,0)
      }
    }else{
      const dragon=kind==='dragon',k=dragon?.52:1
      offset('body',k*.095*lift*locomotion,.055*wave*locomotion,k*.043*lift*locomotion)
      offset('head',-.05*lift*locomotion+.018*breath-.08*hitDrive,-.06*wave*locomotion,0)
      offset('jaw',-.035*(1+breath)-.08*wind,0,0)
      offset('tail',.085*Math.sin(time*3.4-.7)+.11*lift*locomotion,
        .16*Math.sin(time*2.5-.4)+.17*wave*locomotion,0)
      if(dragon)for(const s of [-1,1]){
        offset('wing'+s,.08*Math.sin(time*2.8-.6)+.06*wind,
          s*.055*Math.cos(time*2.8),s*(.10*Math.sin(time*2.8-.3)+.12*wind-.05*hitDrive))
      }
      for(const s of [-1,1])for(const f of [-1,1]){
        // Diagonal pairs alternate, with a small front/rear delay.
        const step=Math.sin(t+((s*f<0)?Math.PI:0)+f*.14)
        offset('leg'+s+','+f,.16*step*locomotion-f*.045*wind,0,0)
      }
    }
  }
  function dispose(){
    mixer.uncacheRoot(rig)
    skeleton.dispose()
    skin.dispose()
  }
  return {root,update,dispose}
}

export function createBeast(kind,armor=null,creatures=null) {
  if(creatures?.[kind])return animatedBeast(kind,creatures[kind])
  if (!templates.has(kind)) templates.set(kind,sculpt(kind,armor))
  const root = new T.Group(), rig = templates.get(kind).clone()
  const skin = shade.clone(), bones = {}
  skin.onBeforeCompile=shade.onBeforeCompile
  root.add(rig)
  rig.traverse(o=>{
    if(o.name) bones[o.name]=o
    if(o.material===shade) o.material=skin
  })
  const {body,head,tail,jaw} = bones
  const height = body.position.y, giant = kind==='golem'
  const {sin,cos,PI} = Math
  let gait=0
  function update(dt,time,{speed=0,action='idle',phase=0,flash=0,frozen=false,hitElement=null}={}) {
    const glow=hitElement==='fire'?0xff8232:hitElement==='storm'?0xc483ff:hitElement==='ice'?0x68ddff:0xffd795
    skin.emissive.setHex(glow).multiplyScalar(flash*flash*.85)
    if(frozen)skin.emissive.add(frozenTint)
    if(frozen && action!=='dead') return
    const moving = Math.min(1,speed/3)
    gait += dt*(giant?2:4)*Math.sqrt(speed)
    const fall = action==='dead'?T.MathUtils.smoothstep(phase,0,.8):0
    const recoil = action==='hurt'?sin(phase*PI):0
    const wind = action==='attack'&&phase<.42?sin(phase/.42*PI):0
    const hit = action==='attack'&&phase>=.28?sin((phase-.28)/.72*PI)**2:0
    const breath = sin(2.6*time), step = moving*sin(gait)
    body.position.y = height*(1+.017*breath+.071*Math.abs(step)-.15*wind-.52*fall)
    body.position.z = .15*wind-.37*hit+.18*recoil
    body.rotation.set(.17*wind-.19*hit+.17*recoil,.067*step,.05*step+fall*1.48)
    head.rotation.set(-.074+.03*breath-.16*wind+.24*hit+.29*recoil,.1*sin(time*1.6),-.17*recoil)
    if(tail) {
      jaw.rotation.x = -.14-.058*breath-.66*wind-.23*hit
      tail.rotation.set(-.24+.15*sin(time*4)+.15*step,.36*sin(time*3.5),0)
    }
    for(const s of sides) {
      if(giant){
        bones['arm'+s].rotation.set(-.41*s*step+1.97*wind+.71*hit,0,s*(.08+.46*wind+.7*fall))
        bones['leg'+s].rotation.x=.48*s*step
      } else {
        for(const front of sides){
          const leg=bones['leg'+s+','+front]
          leg.rotation.x=.67*s*front*step-front*(.62*hit+.22*wind)
          leg.position.y=.153*moving*Math.max(0,s*front*cos(gait))
        }
        const wing=bones['wing'+s]
        if(wing) wing.rotation.set(.063*sin(time*3-.58)-.1*wind,
          s*(-.072*cos(time*3)+.183*wind-.124*hit),s*(.19*sin(time*3)+.24*wind-.43*hit-.82*fall))
      }
    }
    rig.scale.setScalar((kind==='dragon'?2.15:1)*(action==='dead'?1-T.MathUtils.smoothstep(phase,.72,1):1))
  }
  return {root,update,dispose:()=>skin.dispose()}
}
