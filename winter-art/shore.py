"""Z up, metres. All variations share the same shape parameters across LODs."""
from math import sin,cos,pi,exp
from random import Random
def build(Batch,register):
 def skin(b,rings,colors):
  for j,(a,d) in enumerate(zip(rings,rings[1:])):
   for i in range(len(a)):
    b.face([a[i-1],a[i],d[i],d[i-1]],colors[j])
  b.face(rings[-1],colors[-1]);b.face(rings[0][::-1],colors[0])
 def stone(i,lod):
  b=Batch();n=[16,10,6][lod];a=i*1.72;h=[.57,.85,.42,.66][i]
  def ring(r,z,warp=1):
   pts=[]
   for j in range(n):
    t=j*2*pi/n
    k=r*(1+.085*sin(3*t+a)+.079*cos(5*t-a)+.056*sin(2*t+z))
    pts.append((cos(t)*k+.17*z,sin(t)*k*(.68+.09*i),z*h+warp*.046*sin(3*t+a)+.046*cos(t)*r))
   return pts
  skin(b,[ring(.76,-.55),ring(1,.08),ring(.89,.6),ring(.6,.87)], [0x263c48,0x495964,0x697986])
  skin(b,[ring(.75,.49),ring(.99,.58),ring(1.02,.87),ring(.83,1.17),ring(.57,1.30),ring(.28,1.36,0)],[0x8faec7,0xc4dbee,0xe0effd,0xf2f7ff,0xf5faff])
  return b
 def mound(i,l):
  b=Batch();n=[26,15,9][l];rows=[11,7,4][l];rings=[]
  for j in range(rows):
   r=1-j/rows;pts=[]
   for k in range(n):
    a=k*2*pi/n;u=cos(a)*r;v=sin(a)*r
    z=(1-r*r)**1.7*(.6+.13*sin(4*u+2*v+i*2)+.06*sin(8*u-v+i)+.08*cos(5*v-i))
    pts.append((u*(1+.11*sin(a*3+i))*[2,1.64,2.65][i],v*(1+.12*cos(3*a-i)),z-.105*r**5))
   rings.append(pts)
  skin(b,rings,[0xeaf4ff]*(rows-1));return b
 def ice(i,l):
  b=Batch();n=[29,16,9][l];rings=[]
  for r,z in [(.94,-.24),(1,-.07),(1,.023),(.96,.081),(.68,.096),(.36,.11)]:
   line=[]
   for j in range(n):
    a=j*2*pi/n;k=(1+.12*sin(a*3+i)+.06*sin(a*6-i)+.035*sin(a*13))*r
    line.append((cos(a)*k,sin(a)*k*2.2,z+.032*sin(3*a+i)*r))
   rings.append(line)
  skin(b,rings,[0x346c82,0x73afc6,0xbbe5f0,0x9bcedf,0xcbe4ee]);return b
 def fence(i,l):
  b=Batch();rand=Random(i+71);wood=0x795039
  for x in (-1.47,1.47):
   h=rand.uniform(1.18,1.44);dx=rand.uniform(-.065,.065)
   b.rod((x,0,-.32),(x+dx,0,h),.09,wood,6)
   b.rod((x+dx,0,h),(x+dx,0,h+.09),.11,0xe6f2fe,6)
  for z in (.44,.93):
   v=rand.uniform(-.08,.08);b.rod((-1.56,.047,z),(1.56,.047,z+v),.075,0x986740,6)
   if z>.8 or l<2:b.rod((-1.56,.047,z+.076),(1.56,.047,z+v+.076),.058,0xe1ecfa,6)
  if i==1:b.rod((-1.43,-.056,.33),(1.43,-.056,1.06),.06,wood,5)
  if i==2:
   for j in range(12):
    x=-1.31+j*.236;h=rand.uniform(1.03,1.3)
    b.box(x,-.057,h/2,.18,.064,h,rand.choice([wood,0x855739,0x976440]))
    if l<2:b.box(x,-.057,h,.19,.095,.064,0xddebfc)
  return b
 for name,fn,count in [('rock',stone,4),('drift',mound,3),('ice',ice,3),('fence',fence,3)]:
  for i in range(count):register(name+str(i+1),[fn(i,l) for l in range(3)])
