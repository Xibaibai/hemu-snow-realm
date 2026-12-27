from math import sin,cos,pi,hypot
from random import Random
from ground import height,river,road
def layout():
 r=Random(362);u=r.uniform;pick=r.choice
 plan=[];houses=[];trees=[]
 def put(name,x,y,z=None,a=0,s=1):
  if z is None:z=height(x,y)-.035
  plan.append([name,float(x),float(y),float(z),float(a),float(s)])
 put('valley',0,0,0)
 put('stream',0,0,0)
 for side,ys in [(-1,[-5,12,30,47]),(1,[-1,17,36,53])]:
  for j,y in enumerate(ys):
   name=['shop','cabin','inn','cabin'][j] if side<0 else ['inn','shop','cabin','inn'][j]
   w,d={'cabin':(6.2,8),'shop':(10,6),'inn':(9,8)}[name]
   x=road(y)+side*(10.9 if name!='cabin' else 10)
   a=-side*u(.77,1.28)
   houses.append((x,y))
   def local(p,q):return x+p*cos(a)-q*sin(a),y+p*sin(a)+q*cos(a)
   put(name,x,y,0,a)
   for sign in [-1,1]:
    for t in [-.25,.27]:
     px,py=local(sign*w*.52,t*d)
     put(pick(['drift1','drift2','drift3']),px,py,.03,a+pi/2,u(.67,1.04))
    px,py=local(sign*w*.50,-d*.37)
    put('drift2',px,py,.02,a+pi/2,.75)
   for delta in [-6.4,6.4]:
    xx=road(y+delta)+side*5.8
    put('fence'+str(j%3+1),xx,y+delta,None,pi/2)
 for i in range(4):
  x=-26-u(0,6);y=-10+i*17
  put('cabin',x,y,0,u(.4,1.2));houses.append((x,y))
 for side in (-1,1):
  for i in range(63):
   y=-31+i*1.63+u(-.4,.4);x=river(y)
   if i%3!=1:put('ice'+str(1+i%3),x+side*u(4.35,5.1),y,-.34,u(-.34,.34),u(.7,1.25))
   if r.random()<.73:put('rock'+str(1+i%4),x+side*u(3.55,5.85),y,-.49,u(-pi,pi),u(.38,1.35))
   if i%2==0:put('drift'+str(1+i%3),x+side*u(5.83,6.56),y,-.13,pi/2+u(-.28,.28),u(.75,1.38))
 for i in range(22):
  y=u(-26,49);put('rock'+str(i%4+1),river(y)+u(-3.5,3.5),y,-.56,u(-pi,pi),u(.39,.95))
 for i in range(1250):
  x,y=u(-87,88),u(-36,108)
  if abs(x-road(y))<7.15 or abs(x-river(y))<6.55:continue
  if hypot(x-36,y+12)<4.5:continue
  if any(hypot(x-X,y-Y)<8.65 for X,Y in houses):continue
  if any(hypot(x-X,y-Y)<2.6 for X,Y in trees):continue
  trees.append((x,y))
  birch=abs(x-river(y))<13 or r.random()<.32
  name=('birch%02d'%r.randint(1,12)) if birch else ('pine%02d'%r.randint(1,5))
  if i%45==0:name='snag'
  put(name,x,y,None,u(-pi,pi),u(.68,1.14))
 for x,y in [(37,-5),(19,5),(39,23),(-20,-2)]:put('fallen',x,y,None,.97)
 return plan
