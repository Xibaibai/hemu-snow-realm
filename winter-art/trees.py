"""Winter forest assets. Z up, metres. All LODs use the same branch skeletons."""
from math import sin, cos, pi, sqrt
from random import Random

TAU = 2*pi
SNOW = 0xeff7ff
TWIG = 0x504343


def shift(p, angle, length, height):
    return (p[0]+cos(angle)*length, p[1]+sin(angle)*length, p[2]+height)


def lerp(a,b,t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))


def limb(batch, points, radii, n, color, cap=None):
    """Connected tapered rings. Keep each ring in a common frame along a branch."""
    a,b=points[0],points[-1]
    x,y,z=(v-u for u,v in zip(a,b))
    d=sqrt(x*x+y*y+z*z)
    h=sqrt(x*x+y*y)
    u=(-y/h,x/h,0) if h>.00001 else (1,0,0)
    v=(-z*u[1]/d,z*u[0]/d,(x*u[1]-y*u[0])/d)
    dirs=[tuple(cos(i*TAU/n)*s+sin(i*TAU/n)*t for s,t in zip(u,v)) for i in range(n)]
    prev=None
    for j,(p,r) in enumerate(zip(points,radii)):
        ring=[tuple(x+r*y for x,y in zip(p,dr)) for dr in dirs]
        if prev:
            c=color[j-1] if isinstance(color,list) else color
            for i in range(n):
                batch.face([prev[i-1],prev[i],ring[i],ring[i-1]],c)
        prev=ring
    if cap:
        batch.face(ring,cap)
        batch.face([tuple(x+radii[0]*y for x,y in zip(points[0],dr)) for dr in dirs[::-1]],cap)


def birch(batch,seed,lod,dead=False):
    rng=Random(3917+seed)
    young=seed>8 and not dead
    H=rng.uniform(4.4,6.8) if young else rng.uniform(7.6,11.4)
    if dead:H=5.65
    R=H*(.014 if young else .0185)
    wind=rng.random()*TAU
    sweep=rng.uniform(.025,.135)
    spine=[shift((.12*sin(i*.77),.081*sin(i*1.4),H*i/12),wind,H*sweep*(i/12)**1.6,0) for i in range(13)]
    spine[0]=(0,0,-.13)
    widths=[R*(1.12-.080*i) for i in range(13)]
    widths[0]*=1.32
    if dead:widths=[r*.68+R*.31 for r in widths]
    bark=[0x5c5150 if dead else (0x92877d if i==0 else rng.choice([0xeee7d7,0xe1dfd7,0xece8df])) for i in range(12)]
    step=[1,2,3][lod]
    limb(batch,spine[::step],widths[::step],[9,6,4][lod],bark[::step],0x997452)
    # Short, ragged dark lenticels and larger patches around the base.
    if lod<2:
        mark=Random(seed*127)
        for i in range(88 if lod==0 else 22):
            t=mark.uniform(.03,10)
            k=int(t)
            p=lerp(spine[k],spine[k+1],t-k)
            r=widths[k]*(1-(t-k)*.078)+.003
            a=mark.random()*TAU
            w=mark.uniform(.18,.67)*r
            h=mark.uniform(.05,.28)*r*(2.6 if k==0 else 1)
            m=shift(p,a,r,0)
            batch.face([shift(m,a+pi/2,-w,-.22*h),shift(m,a,0,-h),
                        shift(m,a+pi/2,w,.15*h),shift(m,a,0,h*.34)],mark.choice([0x473f3c,0x645856,0x847b76]))
    count=10 if dead else (15 if young else 22)
    for j in range(count):
        A=wind+2.39996*j+rng.uniform(-.3,.3)
        t=(1.25 if dead else 2.3)+j/count*9.3
        p=lerp(spine[int(t)],spine[int(t)+1],t%1)
        length=H*rng.uniform(.145,.26)*(.54+.5*sin(.31*t-.3))
        rise=H*rng.uniform(.11,.28)*(1-.52*(t/12)**3)
        if dead:rise*=.56
        q=shift(p,A,length*.37,rise*.21)
        u=shift(q,A+.35,length*.39,rise*.31)
        v=shift(u,A-.23,length*.24,rise*.48)
        rad=R*(1-.049*t)*rng.uniform(.27,.54)
        if lod==2:
            if j%2==0:limb(batch,[p,u,v],[rad*1.25,rad*.65,.014],3,TWIG)
            continue
        limb(batch,[p,q,u,v],[rad,rad*.73,rad*.46,.009],[5,3][lod],
             [0xbdbbb1,0x887972,TWIG] if not dead else 0x574a42,0x9d7952 if dead else None)
        if not lod and j%3 and not dead:
            limb(batch,[shift(p,0,0,rad*.84),shift(q,0,0,rad*.7),shift(u,0,0,rad*.42)],
                 [rad*.38,rad*.54,.004],4,SNOW)
        f=Random(710*seed+j)
        for k in range((1 if dead else 4) if not lod else 2):
            start=[q,u,v,lerp(q,u,.57)][k]
            a=A+(-1 if k%2 else 1)*f.uniform(.7,1.54)
            end=shift(start,a,length*f.uniform(.2,.58),rise*f.uniform(.23,.55))
            bend=shift(lerp(start,end,.55),a+.8,.08,-.025*H)
            if lod:
                limb(batch,[start,end],[rad*.49,.009],3,TWIG)
            else:
                limb(batch,[start,bend,end],[rad*.41,rad*.28,.005],3,TWIG)
                if not dead:
                    limb(batch,[bend,shift(bend,a+1.54,.18*length,.23*rise)],[.014,.003],3,0x695452)


def pine(batch,seed,lod):
    rng=Random(seed*427)
    H=[9.6,7.6,10.7,8.65,11.7][seed-1]
    spread=[.211,.255,.163,.21,.187][seed-1]
    snow=[.68,.82,.43,.57,.74][seed-1]
    lean=rng.uniform(-.047,.043)
    limb(batch,[(0,0,-.12),(lean*H,0,H)],[.019*H,.018],(8,6,4)[lod],0x553f32)
    # Inner needles connect the individual snow-laden sprays at every distance.
    for j in range(5):
        h=H*(.115+j*.158)
        rad=H*spread*(.77-.126*j)
        limb(batch,[(lean*h,0,h),(lean*(h+.29*H),0,h+.29*H)],
             [rad,.018],(9,7,5)[lod],0x203e40)
    for j in range(10):
        f=j/10
        n=7-j//4
        for i in range(n):
            a=(i+rng.uniform(-.23,.23))*TAU/n+j*2.4
            z=H*(.178+f*.842+rng.uniform(-.019,.019))
            l=H*spread*(1-.86*f)*rng.uniform(.79,1.19)
            w=H*spread*(1-.82*f)*rng.uniform(.23,.39)
            depth=H*(.082-.04*f)*rng.uniform(.63,1.12)
            c=rng.choice([0x1a3d41,0x21494a,0x2b5452,0x284749])
            if lod==2 and (j%2 or i%2):continue
            if lod==1 and j%3==1:continue
            p=(z*lean,0,z)
            tip=shift(p,a,l,-depth*.71+f*.32)
            right=a+pi/2
            if lod==2:
                left=shift(shift(p,a,l*.64,-depth),right,-w*1.5,0)
                r=shift(left,right,3*w,0)
                high=shift(p,a,0,H*.18)
                batch.solid([left,tip,r],[lerp(left,high,.25),lerp(tip,high,.17),lerp(r,high,.25)],c)
                batch.face([left,tip,high],SNOW)
                batch.face([tip,r,high],SNOW)
                continue
            # A bent, fan-shaped bough and a smaller cushion settling on it.
            for layer in range(2):
                b=Random(442*j+31*i+seed)
                col=c if not layer else (0xd7e7f1 if j<4 else SNOW)
                last=None
                ts=[0,.29,.55,.84,1.] if lod==0 else [0,.62,1.]
                for t in ts:
                    x=t*(.84+.14*snow if layer else 1)
                    span=w*(.16+sin(pi*t)**.65)*(1 if not layer else snow+.17)
                    fall=depth*(1.31*x-.6*x**4)-f*x*.32
                    ctr=shift(p,a,l*x,-fall+layer*depth*.18)
                    edge=span*(.48 if not layer else .27)
                    left=shift(ctr,right,-span*b.uniform(.85,1.17),-edge)
                    r=shift(ctr,right,span*b.uniform(.85,1.17),-edge)
                    ridge=shift(ctr,right,span*.09,depth*(.91*(1-t)**2+.19)+layer*span*.14)
                    section=[left,ridge,r]
                    if not lod:section.append(shift(ctr,0,0,-edge-depth*.12))
                    if last:
                        for k in range(len(section)):
                            batch.face([last[k-1],section[k-1],section[k],last[k]],col)
                    else:batch.face(section,col)
                    last=section
                batch.face(last[::-1],col)
    limb(batch,[(lean*H,0,H*.894),(lean*H,0,H*1.035)],[H*.038,.015],6,SNOW,0xadc2ce)


def fallen(batch,lod):
    points=[(0,0,.195),(1.43,.08,.175),(3.6,-.07,.158),(5.45,.13,.14)]
    limb(batch,points,[.22,.186,.14,.092],(10,7,4)[lod],0x685342,0xc29564)
    limb(batch,[shift(p,0,0,.19-i*.025) for i,p in enumerate(points)],
         [.176,.193,.128,.075],(8,5,3)[lod],SNOW,SNOW)
    for j in range(4 if lod<2 else 2):
        p=lerp(points[1],points[2],j/3)
        limb(batch,[p,shift(p,(-1)**j*.97,.81,.32+j*.095)],[.065,.022],4,0x554335,0x956f51)


def build(Batch,register):
    def asset(name,generator,*args):
        levels=[Batch() for _ in range(3)]
        for lod,b in enumerate(levels):generator(b,*args,lod)
        register(name,levels)
    for i in range(1,13):asset('birch%02d'%i,birch,i)
    for i in range(1,6):asset('pine%02d'%i,pine,i)
    asset('snag',lambda b,l:birch(b,17,l,True))
    asset('fallen',fallen)
