"""Meter-scale winter buildings. LOD 0,1,2 share foundations and roof silhouettes."""
from math import sin, cos, pi, sqrt
from random import Random

GLASS = 0xffad51
SNOW, ICE = 0xf3f8ff, 0xc2ddef
OAK, DARK, HONEY = 0x885133, 0x482d26, 0xc8874d


def shade(col, k):
    return sum(min(255, int((col >> s & 255)*k)) << s for s in (0, 8, 16))


def house(Batch, kind, w, d, h, slope, trim, timber, lod):
    b = Batch()
    box, rod, face = b.box, b.rod, b.face
    near, far = lod == 0, lod == 2
    inn, shop = kind == 'inn', kind == 'shop'
    W, D = w/2, d/2
    rand = Random(460 + int(w*10)).uniform
    box(0,0,.02,w+.18,d+.18,.85,0x68636a)
    box(0,0,(h+.34)/2,w,d,h-.34,DARK if near else timber)
    # Alternately projecting log ends at the corners.
    if not far:
        rows = round((h-.36)/(.31 if near else .46))
        step = (h-.36)/rows
        for j in range(rows):
            z = .36+(j+.5)*step
            c = shade(timber,rand(.83,1.13))
            if near:
                for s in (-1,1):
                    q = W+rand(.2,.32)
                    rod((-q,s*D,z),(q,s*D,z),step*.55,c,7,0xb87c4c)
                    q = D+rand(.2,.32)
                    rod((s*W,-q,z+.135),(s*W,q,z+.135),step*.55,c,7,0xaf7146)
            else:
                box(0,0,z,w+.24,d+.24,step*.94,c)
        for s in (-1,1):
            box(0,s*(D+.15),h-.07,w+.64,.22,.22,DARK)
            if inn:
                box(0,s*(D+.15),3.37,w+.63,.18,.22,DARK)
                box(s*(W+.15),0,3.37,.18,d+.63,.22,DARK)

    def icicle(x,y,z,length):
        r = length*.105
        for j in range(4):
            a = j*pi/2
            face([(x+r*cos(a),y+r*sin(a),z),(x+.012,y,z-length),
                  (x-r*sin(a),y+r*cos(a),z)],ICE)

    def roof(half, length, eave, k, center=0, turn=False, small=False):
        peak = eave+half*k
        extra = .27 if small else .54
        E, L = half+extra, length+extra
        def pos(x,y,z):
            return (-y,x+center,z) if turn else (x,y+center,z)
        for s in (-1,1):
            # Filled gables behind the front and rear fascia boards.
            pts = [pos(-half,s*length,eave),pos(half,s*length,eave),pos(0,s*length,peak)]
            face(pts if s<0 else pts[::-1],timber)
            if not far:
                for t in (-1,1):
                    rod(pos(0,s*L,peak),pos(t*E,s*L,peak-E*k),.095 if small else .145,trim,5)
                    if near:
                        rod(pos(0,s*L,peak-.12),pos(t*E,s*L,peak-E*k-.12),.04,HONEY,4)
                if near and not small:
                    for j in range(19):
                        x = half*(j-9)/9.5
                        z = (half-abs(x))*k
                        p = pos(x,s*(length+.021),eave+z/2)
                        box(*p,*((.085,half/9.6) if turn else (half/9.6,.085)),z,shade(timber,rand(.78,1.1)))
        n,m = ((18,12) if near else (10,6) if not far else (6,2))
        if small: n,m = ((10,5) if near else (6,2))
        def point(i,j,base=False):
            u,v = 2*i/n-1,2*j/m-1
            x,y = E*u,L*v
            if base:
                return pos(x,y,peak-k*abs(x)-.075)
            drift = (.052*sin(x*1.66+.81*y)+.023*sin(3.3*y-x)+.041*cos(x*.83-2*y))
            edge = max(abs(u),abs(v))
            thick = (.27 if small else .48)+drift+.10*abs(u)**5-.095*edge**10
            return pos(x+.041*sin(3*y)*u**5,y+.038*cos(2*x)*v**5,
                       peak-k*sqrt(x*x+.055)+thick)
        for i in range(n):
            for j in range(m):
                face([point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],SNOW)
        border = ([(i,0) for i in range(n)]+[(n,j) for j in range(m)]
                  +[(i,m) for i in range(n,0,-1)]+[(0,j) for j in range(m,0,-1)])
        for index,p in enumerate(border):
            prev = border[index-1]
            face([point(*prev,True),point(*p,True),point(*p),point(*prev)],0xdbeafb)
        for a,q in [(0,n//2),(n//2,n)]:
            face([point(a,0,True),point(a,m,True),point(q,m,True),point(q,0,True)],DARK)
        for s in (-1,1):
            z = peak-k*E-.08
            if not far:
                box(*pos(s*E,0,z),*((L*2,.19) if turn else (.19,L*2)),.18,trim)
            if near:
                for j in range(7 if small else 21):
                    y = rand(-L,L)
                    icicle(*pos(s*E,y,z),rand(.13,.47))
        return peak

    peak = roof(D if shop else W,W if shop else D,h,slope,turn=shop)
    if kind=='cabin':
        roof(1.36,.82,2.65,.47,-D-.74,small=True)
    # Stone chimney with irregular courses and a snow cap.
    cx,cy = -.43*W,.32*D
    foot = peak-(abs(cy) if shop else abs(cx))*slope-.5
    box(cx,cy,foot+1.12,.69,.74,2.24,0x694a40)
    if near:
        for j in range(8):
            box(cx,cy,foot+.14+j*.28,.72,.77,.26,shade(0x7b574b,rand(.85,1.13)))
    box(cx,cy,foot+2.23,.9,.92,.16,DARK)
    box(cx,cy,foot+2.37,.93,.95,.14,SNOW)

    def window(x,y,z,width,height,side=False):
        sign = 1 if (x if side else y)>0 else -1
        def block(u,v,t,a,b,c,color):
            if side: box(x+sign*v,y+u,z+t,b,a,c,color)
            else: box(x+u,y+sign*v,z+t,a,b,c,color)
        if not far: block(0,.15,0,width+.29,.16,height+.29,DARK)
        block(0,.25,0,width,.06,height,GLASS)
        if far: return
        for s in (-1,1):
            block(s*(width/2+.066),.29,0,.108,.12,height+.22,trim)
            block(0,.3,s*(height/2+.07),width+.35,.15,.11,HONEY)
        block(0,.32,.14*height,width,.05,.05,DARK)
        block(0,.35,-height/2,width+.29,.26,.085,SNOW)
        if near:
            for s in (-1,1):
                block(s*width/6,.31,0,.053,.06,height,DARK)
                if kind=='cabin' and not side:
                    block(s*(width/2+.36),.185,0,.42,.12,height,trim)
                    for v in (-.36,.36):
                        block(s*(width/2+.36),.26,v*height,.42,.055,.074,HONEY)
        else: block(0,.31,0,.055,.06,height,DARK)

    for s in (-1,1):
        window(s*W*.61,-D,1.67,3.03 if shop else w*.19,1.76 if shop else 1.29)
        if inn: window(s*W*.58,-D,4.88,1.57,1.45)
        if not far: window(s*W*.59,D,1.6,w*.17,1.18)
        for j in ((-1,0,1) if not far else (-1,1)):
            window(s*W,j*d*.31,1.64,d*.155,1.24,True)
            if inn: window(s*W,j*d*.31,4.92,d*.155,1.24,True)
    if not shop: window(0,-D,h+.87,.96,.82)
    for floor in ([0,3.37] if inn else [0]):
        box(0,-D-.16,1.38+floor,1.48,.22,2.35,DARK)
        box(0,-D-.32,1.34+floor,1.23,.11,2.2,trim)
        if not far:
            box(0,-D-.39,1.84+floor,.81,.05,.74,GLASS)
            box(.42,-D-.44,1.15+floor,.085,.1,.19,HONEY)
            for j in (-1,1): box(0,-D-.42,1.84+floor+j*.39,.97,.08,.07,HONEY)
    span = (W-.36) if inn or shop else 1.2
    box(0,-D-.81,.235,2*span+.53,1.62,.25,timber)
    for j in range(2): box(0,-D-1.64-.25*j,.19-.12*j,2.44,.35,.13,OAK)
    for s in (-1,1):
        box(s*span,-D-1.31,1.56,.2,.2,2.67,DARK)
        if not far:
            rod((s*span,-D-1.31,2.06),(s*(span-.59),-D-1.31,2.7),.09,OAK,5)
    if inn:
        box(0,-D-1.05,3.49,2*span+.61,1.74,.25,DARK)
        box(0,-D-1.05,3.64,2*span+.66,1.78,.09,SNOW)
        for s in (-1,1):
            box(s*span,-D-1.31,3.11,.21,.21,1.06,OAK)
            box(s*span,-D-1.08,4.6,.12,1.7,.14,trim)
        for j in range(23 if near else 11 if not far else 5):
            a = 22 if near else 10 if not far else 4
            box(span*(j*2/a-1),-D-1.83,4.13,.10,.10,.99,trim)
        box(0,-D-1.83,4.64,2*span+.28,.19,.13,OAK)
        box(0,-D-1.83,4.74,2*span+.32,.22,.1,SNOW)
    if shop:
        box(0,-D-1,2.82,w+.38,1.86,.23,trim)
        box(0,-D-1,3.01,w+.45,1.91,.19,SNOW)
        for s in (-1,1):box(s*1.08,-D-1.32,1.61,.16,.16,2.37,DARK)
        box(0,-D-1.89,3.41,3.47,.19,.94,DARK)
        box(0,-D-2.01,3.41,3.31,.08,.82,trim)
        box(0,-D-1.9,3.96,3.65,.39,.15,SNOW)
        if not far:
            for j in range(-6,7):
                box(j*.745,-D-1.92,2.62,.73,.1,.36,0x923931 if j%2 else 0xe0c590)
            # Inlaid brass alpine ridges and rising sun.
            for a,z,q,t in [(-1.22,3.19,-.57,3.63),(-.57,3.63,.15,3.19),(-.14,3.19,.58,3.6),(.58,3.6,1.22,3.19)]:
                rod((a,-D-2.08,z),(q,-D-2.08,t),.039,0xf3bc67,5)
            rod((0,-D-2.07,3.61),(0,-D-2.12,3.61),.128,0xffc464,12)
    return b


def build(Batch, register):
    for args in [('cabin',6.2,8,3.14,.66,0x345b59,0x9b5b34),
                 ('inn',9,8,6.31,.61,0x743b2f,0x7c4c32),
                 ('shop',10,6,3.58,.65,0x2c555c,0x865534)]:
        register(args[0],[house(Batch,*args,lod) for lod in range(3)])
