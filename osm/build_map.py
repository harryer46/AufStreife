#!/usr/bin/env python3
"""OpenStreetMap (Stuttgart-Kessel) -> Spielkarte. 1 Kachel = 2 m.
Erzeugt ../src/js/data/kessel_map.js (komprimiertes Kachelraster, Gebäude, Straßengraph, Reviere)."""
import json,zlib,base64,random,math,collections,os,sys
import numpy as np
from PIL import Image,ImageDraw
D=os.path.dirname(os.path.abspath(__file__))
d=json.load(open(os.path.join(D,'kessel_osm.json')))
EL=d['el']
S=2.0  # Meter pro Kachel
W=int(((d['bbox'][3]-d['bbox'][1])*d['kx'])/S); H=int(((d['bbox'][2]-d['bbox'][0])*d['ky'])/S)
print('Karte',W,'x',H)
T=dict(GRASS=0,ROAD=1,WALK=2,WALL=3,FLOOR=4,DOOR=5,TREE=6,FURN=7,PARK=8,WIN=9,FENCE=10,PUMP=11,COUNTER=12,BOARD=13,BUSH=14,HOF=15,WATER=16,RAIL=17)
rnd=random.Random(4711)
tile=Image.new('L',(W,H),T['HOF']);dr=ImageDraw.Draw(tile)
def pts(g):return [(x/S,y/S) for x,y in g]
def closed(e):g=e['g'];return len(g)>3 and g[0]==g[-1]
# ---------- Flächen ----------
GREEN={'grass','meadow','recreation_ground','village_green','cemetery','park','garden','pitch','playground'}
for e in EL:
    if 'w' not in e or not closed(e):continue
    t=e['t'];lu=t.get('landuse') or t.get('leisure') or t.get('natural')
    if t.get('amenity')=='parking' and t.get('parking')!='underground' and not t.get('layer','0').startswith('-'):dr.polygon(pts(e['g']),fill=T['PARK'])
    elif lu in GREEN:dr.polygon(pts(e['g']),fill=T['GRASS'])
    elif lu in('forest','wood','scrub'):dr.polygon(pts(e['g']),fill=T['GRASS'])
    elif lu=='railway':dr.polygon(pts(e['g']),fill=T['RAIL'])
for e in EL:
    if 'w' in e and closed(e) and e['t'].get('natural')=='water':dr.polygon(pts(e['g']),fill=T['WATER'])
# ---------- Gleise ----------
def under(t):return t.get('tunnel') in('yes','building_passage','culvert') or t.get('layer','0').startswith('-') or t.get('covered')=='yes' or 'indoor' in t or 'level' in t and str(t.get('level','0')).startswith('-')
for e in EL:
    t=e['t']
    if 'w' in e and t.get('railway') in('rail','light_rail','tram') and not under(t):dr.line(pts(e['g']),fill=T['RAIL'],width=2)
# ---------- Straßen ----------
HW={'motorway':4,'trunk':3.5,'primary':3.5,'secondary':3,'tertiary':2.5,'residential':1.9,'unclassified':1.9,'living_street':1.6,'service':1.2,
    'primary_link':2,'secondary_link':2,'tertiary_link':1.8,'trunk_link':2,'motorway_link':2}
CAR={'trunk','primary','secondary','tertiary','residential','unclassified','living_street','primary_link','secondary_link','tertiary_link','trunk_link'}
FOOT={'footway','path','cycleway','steps','track','pedestrian','bridleway'}
roads=[]
for e in EL:
    t=e['t'];h=t.get('highway')
    if 'w' not in e or not h or under(t) or h in('construction','proposed','platform','elevator','corridor','raceway'):continue
    roads.append(e)
# Reihenfolge: Fußwege, dann Gehwege der Straßen, dann Fahrbahnen (größere zuletzt)
for e in roads:
    t=e['t'];h=t['highway']
    if h=='pedestrian' and (t.get('area')=='yes' or closed(e)) and t.get('area')!='no' and closed(e):dr.polygon(pts(e['g']),fill=T['WALK'])
    elif h in FOOT:dr.line(pts(e['g']),fill=T['WALK'],width=6 if h=='pedestrian' else 1)
order=sorted([e for e in roads if e['t']['highway'] in HW],key=lambda e:HW[e['t']['highway']])
for e in order:
    h=e['t']['highway'];w=HW[h]
    if h!='service':dr.line(pts(e['g']),fill=T['WALK'],width=int(round(2*w+2)),joint='curve')
for e in order:
    h=e['t']['highway'];w=HW[h];dr.line(pts(e['g']),fill=T['ROAD'],width=max(2,int(round(2*w))),joint='curve')
TL=np.array(tile,dtype=np.uint8)
# ---------- Gebäude ----------
SOLIDB={'garage','garages','shed','hut','greenhouse','container','toilets','service','carport','transformer_tower','kiosk','allotment_house','elevator'}
SKIPB={'roof','bridge','construction','corridor','carport','no'}
bimg=Image.new('I',(W,H),0);bd=ImageDraw.Draw(bimg)
blds=[None]
for e in EL:
    t=e['t'];b=t.get('building')
    if 'w' not in e or not b or b in SKIPB or not closed(e) or under(t):continue
    bid=len(blds);blds.append({'tags':t,'g':e['g']});bd.polygon(pts(e['g']),fill=bid)
B=np.array(bimg,dtype=np.int32)
B[:3,:]=0;B[-3:,:]=0;B[:,:3]=0;B[:,-3:]=0
print('Gebäude',len(blds)-1)
inside=B>0
def shift(a,dx,dy,fill):
    r=np.full_like(a,fill)
    ys=slice(max(0,dy),H+min(0,dy));yd=slice(max(0,-dy),H+min(0,-dy))
    xs=slice(max(0,dx),W+min(0,dx));xd=slice(max(0,-dx),W+min(0,-dx))
    r[ys,xs]=a[yd,xd];return r
edge=np.zeros_like(inside)
for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):edge|=inside&(shift(B,dx,dy,0)!=B)
TL[inside]=T['FLOOR'];TL[edge]=T['WALL']
# Gebäudestatistik
cnt=np.bincount(B.ravel(),minlength=len(blds))
ys,xs=np.nonzero(inside)
order_idx=np.argsort(B[ys,xs],kind='stable');bs=B[ys,xs][order_idx];ys=ys[order_idx];xs=xs[order_idx]
starts=np.searchsorted(bs,np.arange(len(blds)));ends=np.searchsorted(bs,np.arange(len(blds)),side='right')
OUTSIDE={T['ROAD'],T['WALK'],T['HOF'],T['PARK'],T['GRASS'],T['RAIL']}
OUTW={T['WALK']:0,T['HOF']:1,T['PARK']:1,T['GRASS']:2,T['RAIL']:3,T['ROAD']:3}
def walkable_out(v):return v in OUTSIDE
from scipy import ndimage
outm=np.isin(TL,list(OUTSIDE))&(B==0)
LAB,nl=ndimage.label(outm)
rl=LAB[(TL==T['ROAD'])&(LAB>0)];MAIN=int(np.bincount(rl).argmax())
print('Außenflächen-Komponenten',nl,'Hauptnetz',MAIN)
for bid in range(1,len(blds)):
    b=blds[bid];s,e2=starts[bid],ends[bid]
    if e2-s==0:b['skip']=1;continue
    by=ys[s:e2];bx=xs[s:e2];x0,x1,y0,y1=int(bx.min()),int(bx.max())+1,int(by.min()),int(by.max())+1
    b['bb']=(x0,y0,x1,y1);b['area']=int(e2-s)
    tag=b['tags'].get('building')
    sub=TL[y0:y1,x0:x1];mine=(B[y0:y1,x0:x1]==bid)
    floor=mine&(sub==T['FLOOR'])
    if tag in SOLIDB or floor.sum()<12:
        sub[mine]=T['WALL'];b['solid']=1;continue
    # Außentüren
    cand=[]
    for yy,xx in zip(by,bx):
        if TL[yy,xx]!=T['WALL']:continue
        for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
            ix,iy,ox,oy=xx-dx,yy-dy,xx+dx,yy+dy
            if not(0<=ox<W and 0<=oy<H and 0<=ix<W and 0<=iy<H):continue
            if B[iy,ix]==bid and TL[iy,ix]==T['FLOOR'] and B[oy,ox]==0 and walkable_out(int(TL[oy,ox])):
                # tangential Wand?
                tx,ty=dy,dx
                if 0<=xx+tx<W and 0<=yy+ty<H and 0<=xx-tx<W and 0<=yy-ty<H and B[yy+ty,xx+tx]==bid and B[yy-ty,xx-tx]==bid:
                    cand.append((OUTW[int(TL[oy,ox])]+rnd.random()*.5+(0 if LAB[oy,ox]==MAIN else 10),xx,yy,ox,oy))
    if not cand:sub[mine]=T['WALL'];b['solid']=1;continue
    cand.sort();c=cand[0];TL[c[2],c[1]]=T['DOOR'];b['entry']=(c[3]+.5,c[4]+.5);b['door']=(c[1],c[2])
    if c[0]>=10:b['hof']=1
    if b['area']>220 and len(cand)>3:
        far=max(cand[:max(4,len(cand)//2)],key=lambda q:(q[1]-c[1])**2+(q[2]-c[2])**2)
        if (far[1]-c[1])**2+(far[2]-c[2])**2>64:TL[far[2],far[1]]=T['DOOR']
b_list=[b for b in blds[1:]]
# ---------- Innenräume (BSP) ----------
def bsp(bid,x0,y0,x1,y1,depth):
    w,h=x1-x0,y1-y0
    if depth>6 or (w<9 and h<9):return
    vert=w>=h
    for tries in range(6):
        if vert:
            if w<9:vert=False;continue
            sx=rnd.randint(x0+4,x1-5);col=[(sx,y) for y in range(y0,y1)]
        else:
            if h<9:vert=True;continue
            sy=rnd.randint(y0+4,y1-5);col=[(x,sy) for x in range(x0,x1)]
        runs=[];cur=[]
        for x,y in col:
            ok=B[y,x]==bid and TL[y,x]==T['FLOOR']
            if ok and vert:ok=TL[y-1,x]!=T['DOOR'] and TL[y+1,x]!=T['DOOR']
            if ok and not vert:ok=TL[y,x-1]!=T['DOOR'] and TL[y,x+1]!=T['DOOR']
            if ok:cur.append((x,y))
            elif cur:runs.append(cur);cur=[]
        if cur:runs.append(cur)
        if sum(len(r) for r in runs)<3:continue
        for r in runs:
            for x,y in r:TL[y,x]=T['WALL']
            if len(r)>=2:
                x,y=r[rnd.randrange(1,len(r)-1) if len(r)>2 else 0];TL[y,x]=T['DOOR']
            else:
                x,y=r[0];TL[y,x]=T['DOOR']
        if vert:bsp(bid,x0,y0,sx,y1,depth+1);bsp(bid,sx+1,y0,x1,y1,depth+1)
        else:bsp(bid,x0,y0,x1,sy,depth+1);bsp(bid,x0,sy+1,x1,y1,depth+1)
        return
for bid in range(1,len(blds)):
    b=blds[bid]
    if b.get('skip') or b.get('solid'):continue
    x0,y0,x1,y1=b['bb'];bsp(bid,x0+1,y0+1,x1-1,y1-1,0)
# Fenster & Möbel
for bid in range(1,len(blds)):
    b=blds[bid]
    if b.get('skip') or b.get('solid'):continue
    s,e2=starts[bid],ends[bid]
    for k,(yy,xx) in enumerate(zip(ys[s:e2],xs[s:e2])):
        v=TL[yy,xx]
        if v==T['WALL'] and (xx*7+yy*13)%3==0:
            for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
                ox,oy,ix,iy=xx+dx,yy+dy,xx-dx,yy-dy
                if 0<=ox<W and 0<=oy<H and B[oy,ox]==0 and walkable_out(int(TL[oy,ox])) and TL[iy,ix]==T['FLOOR'] and B[iy,ix]==bid:
                    nb=[TL[yy+dy2,xx+dx2] for dx2,dy2 in((1,0),(-1,0),(0,1),(0,-1)) if 0<=xx+dx2<W and 0<=yy+dy2<H]
                    if T['DOOR'] not in nb:TL[yy,xx]=T['WIN']
                    break
        elif v==T['FLOOR'] and 2<yy<H-2 and 2<xx<W-2:
            win=TL[yy-1:yy+2,xx-1:xx+2]
            if (win==T['FLOOR']).all() and rnd.random()<.045:TL[yy,xx]=T['FURN']
# ---------- Bäume ----------
for e in EL:
    if 'n' in e and e['t'].get('natural')=='tree':
        x,y=int(e['p'][0]/S),int(e['p'][1]/S)
        if 0<=x<W and 0<=y<H and TL[y,x] in(T['GRASS'],T['HOF'],T['WALK']) and B[y,x]==0:
            if TL[y,x]==T['WALK'] and rnd.random()<.5:continue
            TL[y,x]=T['TREE']
for e in EL:
    t=e['t']
    if 'w' in e and closed(e) and (t.get('landuse')=='forest' or t.get('natural') in('wood','scrub')):
        g=np.array(e['g'])/S;x0,y0=g.min(0).astype(int);x1,y1=g.max(0).astype(int)
        m=Image.new('1',(W,H),0);ImageDraw.Draw(m).polygon([tuple(p) for p in g],fill=1);M=np.array(m)
        yy,xx=np.nonzero(M)
        for a,b2 in zip(yy,xx):
            if TL[a,b2]==T['GRASS'] and rnd.random()<.16:TL[a,b2]=T['TREE'] if rnd.random()<.7 else T['BUSH']
# ---------- POIs & Gebäudearten ----------
def bidAt(x,y):
    x,y=int(x/S),int(y/S)
    if 0<=x<W and 0<=y<H:
        v=int(B[y,x])
        if v:return v
        for r in(1,2,3,4,5,6):
            for dx in range(-r,r+1):
                for dy in(-r,r):
                    for X,Y in((x+dx,y+dy),(x+dy,y+dx)):
                        if 0<=X<W and 0<=Y<H and B[Y,X]:return int(B[Y,X])
    return 0
def addr(t):
    s=t.get('addr:street');n=t.get('addr:housenumber')
    return (s+(' '+n if n else '')) if s else ''
def kindOf(b):
    tag=b['tags'].get('building');a=b.get('area',0)
    if tag in('apartments','residential','dormitory'):return 'apart'
    if tag in('house','detached','semidetached_house','terrace'):return 'house'
    if tag in('office','commercial','government','civic','public'):return 'office'
    if tag in('retail',):return 'store'
    if tag in('school','university','college','kindergarten'):return 'school'
    if tag in('church','cathedral','chapel'):return 'church'
    if tag=='hospital':return 'hospital'
    if tag=='hotel':return 'hotel'
    if tag in('industrial','warehouse'):return 'office'
    return 'apart' if a<900 else 'office'
for b in blds[1:]:
    if b.get('skip'):continue
    b['kind']=kindOf(b);b['name']=b['tags'].get('name','');b['addr']=addr(b['tags'])
PRI={'station':9,'bank':8,'gas':8,'bar':7,'shop':6,'kiosk':6,'cafe':4,'store':3}
for e in EL:
    t=e['t'];k=None
    a=t.get('amenity');sh=t.get('shop')
    if a=='bank':k='bank'
    elif a in('bar','pub','nightclub'):k='bar'
    elif a=='fuel':k='gas'
    elif a in('cafe','restaurant','fast_food'):k='cafe'
    elif sh in('supermarket','department_store'):k='shop'
    elif sh in('kiosk','convenience','tobacco','newsagent','alcohol','beverages'):k='kiosk'
    elif sh:k='store'
    if not k:continue
    p=e['p'] if 'n' in e else e['g'][0]
    bid=bidAt(*p)
    if not bid:continue
    b=blds[bid]
    if b.get('skip') or b.get('solid') or 'entry' not in b:continue
    if PRI.get(b['kind'],0)<PRI[k]:
        b['kind']=k;b['name']=t.get('name') or b['name'];b['addr']=addr(t) or b['addr']
# ---------- Reviere ----------
REV=[('Polizeirevier 1 Theodor-Heuss-Straße','Revier 1'),('Polizeirevier 2 Wolframstraße','Revier 2'),('Polizeirevier 3 Gutenbergstraße','Revier 3'),('Polizeirevier Böheimstraße','Revier Böheimstraße')]
stations=[]
for full,short in REV:
    e=next((e for e in EL if e['t'].get('name')==full),None)
    if not e:print('fehlt',full);continue
    p=e['p'] if 'n' in e else (sum(g[0] for g in e['g'])/len(e['g']),sum(g[1] for g in e['g'])/len(e['g']))
    bid=bidAt(*p);b=blds[bid]
    if not bid or b.get('solid') or 'entry' not in b:print('kein Gebäude/Eingang',full,bid);continue
    b['kind']='station';b['name']=full;b['addr']=addr(e['t']) or b['addr']
    # BFS im Gebäude ab Eingangstür
    dx0,dy0=b['door'];q=collections.deque([(dx0,dy0)]);dist={(dx0,dy0):0}
    while q:
        x,y=q.popleft()
        for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
            X,Y=x+dx,y+dy
            if (X,Y) in dist or B[Y,X]!=bid or TL[Y,X] not in(T['FLOOR'],T['DOOR']):continue
            dist[(X,Y)]=dist[(x,y)]+1;q.append((X,Y))
    fl=sorted([(v,k) for k,v in dist.items() if TL[k[1],k[0]]==T['FLOOR'] and all(TL[k[1]+dy,k[0]+dx]==T['FLOOR'] for dx,dy in((1,0),(-1,0),(0,1),(0,-1)))])
    if len(fl)<10:print('Revier zu klein',full);continue
    spawn=fl[min(len(fl)-1,6)][1];board=fl[len(fl)//2][1];armory=fl[int(len(fl)*.85)][1]
    # Parkplätze für Streifenwagen: draußen, nicht auf der Fahrbahn
    ex,ey=b['entry'];spots=[]
    OKT=[T['HOF'],T['PARK'],T['WALK']]
    for rnd_ in range(3):
     if len(spots)>=2:break
     if rnd_==1:OKT=OKT+[T['GRASS']]
     if rnd_==2:OKT=OKT+[T['ROAD']]
     sq=collections.deque([(int(ex),int(ey))]);seen={(int(ex),int(ey))}
     while sq and len(spots)<4 and len(seen)<9000:
        x,y=sq.popleft()
        for horiz in(True,False):
            w2,h2=(3,2) if horiz else (2,3)
            if x+w2>=W or y+h2>=H:continue
            blk=TL[y:y+h2,x:x+w2];bb=B[y:y+h2,x:x+w2]
            if (bb==0).all() and np.isin(blk,OKT).all():
                cx,cy=x+w2/2,y+h2/2
                if all(abs(cx-s[0])>3.6 or abs(cy-s[1])>3.0 for s in spots):spots.append((cx,cy,0 if horiz else math.pi/2))
        for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
            X,Y=x+dx,y+dy
            if (X,Y) in seen or not(0<=X<W and 0<=Y<H):continue
            if B[Y,X] or TL[Y,X] in(T['WALL'],T['WATER'],T['WIN'],T['TREE']):continue
            seen.add((X,Y));sq.append((X,Y))
    stations.append({'name':full,'short':short,'b':bid,'spawn':[spawn[0]+.5,spawn[1]+.5],'board':[board[0]+.5,board[1]+.5],'armory':[armory[0]+.5,armory[1]+.5],'entry':[ex,ey],'cars':[[round(s[0],2),round(s[1],2),round(s[2],3)] for s in spots[:4]]})
    print(short,'Gebäude',bid,'Fläche',b['area'],'Parkplätze',len(spots))
# ---------- Straßengraph ----------
def key(p):return (round(p[0]/S,1),round(p[1]/S,1))
use=[e for e in roads if e['t']['highway'] in HW or e['t']['highway'] in FOOT]
occ=collections.Counter()
for e in use:
    ks=[key(p) for p in e['g']]
    for i,k in enumerate(ks):occ[k]+=2 if i in(0,len(ks)-1) else 1
nodes={};NL=[]
def nid(k):
    if k not in nodes:nodes[k]=len(NL);NL.append(k)
    return nodes[k]
names=[];NI={}
def nameidx(n):
    if not n:return -1
    if n not in NI:NI[n]=len(names);names.append(n)
    return NI[n]
def rdp(P,eps):
    if len(P)<3:return P
    a,b=np.array(P[0]),np.array(P[-1]);ab=b-a;L=np.hypot(*ab)
    best,bi=0,0
    for i in range(1,len(P)-1):
        p=np.array(P[i]);dd=abs(ab[0]*(p-a)[1]-ab[1]*(p-a)[0])/L if L>1e-9 else np.hypot(*(p-a))
        if dd>best:best,bi=dd,i
    if best>eps:return rdp(P[:bi+1],eps)[:-1]+rdp(P[bi:],eps)
    return [P[0],P[-1]]
edges=[]
inb=lambda k:-5<=k[0]<=W+5 and -5<=k[1]<=H+5
for e in use:
    t=e['t'];h=t['highway'];ks=[key(p) for p in e['g']]
    car=1 if h in CAR else 0;hw=HW.get(h,0.7 if h!='pedestrian' else 3)
    ow=1 if t.get('oneway') in('yes','1','true') or t.get('junction') in('roundabout','circular') else -1 if t.get('oneway')=='-1' else 0
    if h in FOOT:ow=0
    cur=[ks[0]]
    for i in range(1,len(ks)):
        cur.append(ks[i])
        if occ[ks[i]]>1 or i==len(ks)-1:
            if len(cur)>=2 and any(inb(k) for k in cur) and cur[0]!=cur[-1]:
                P=rdp([list(k) for k in cur],.35)
                edges.append([nid(cur[0]),nid(cur[-1]),h,car,ow,nameidx(t.get('name')),hw,P])
            cur=[ks[i]]
print('Knoten',len(NL),'Kanten',len(edges),'Auto',sum(1 for e in edges if e[3]))
# nur zusammenhängende Autonetz-Komponente behalten (größte)
adj=collections.defaultdict(list)
for i,e in enumerate(edges):
    if e[3]:adj[e[0]].append(e[1]);adj[e[1]].append(e[0])
comp={};best=None
for s in adj:
    if s in comp:continue
    st=[s];comp[s]=s;n=0
    while st:
        u=st.pop();n+=1
        for v in adj[u]:
            if v not in comp:comp[v]=s;st.append(v)
    if not best or n>best[1]:best=(s,n)
for e in edges:
    if e[3] and comp.get(e[0])!=best[0]:e[3]=0
# ---------- Ausgabe ----------
out_b=[]
for i,b in enumerate(blds):
    if i==0:out_b.append(0);continue
    if b.get('skip'):out_b.append(0);continue
    x0,y0,x1,y1=b['bb']
    out_b.append([b.get('kind','apart') if not b.get('solid') else 'solid' ,x0,y0,x1,y1,round(b['entry'][0],1) if 'entry' in b else -1,round(b['entry'][1],1) if 'entry' in b else -1,b.get('name',''),b.get('addr',''),1 if b.get('hof') else 0])
CODE={'primary':0,'secondary':1,'tertiary':2,'residential':3,'unclassified':3,'living_street':4,'service':5,'primary_link':6,'secondary_link':6,'tertiary_link':6,'trunk':0,'trunk_link':6,'footway':7,'path':7,'cycleway':7,'steps':8,'track':7,'pedestrian':9,'bridleway':7,'motorway':0,'motorway_link':6}
E2=[[a,b,CODE.get(h,7),car,ow,ni,hw,[round(v,1) for p in P for v in p]] for a,b,h,car,ow,ni,hw,P in edges]
Bout=B.astype(np.uint16)
data={'w':W,'h':H,'m':S,'src':d['src'],'time':d['time'],
      'tile':base64.b64encode(zlib.compress(TL.tobytes(),9)).decode(),
      'bld':base64.b64encode(zlib.compress(Bout.tobytes(),9)).decode(),
      'blds':out_b,'nodes':[[round(k[0],1),round(k[1],1)] for k in NL],'edges':E2,'names':names,'stations':stations}
os.makedirs(os.path.join(D,'..','src','js','data'),exist_ok=True)
js='/* Karte: Stuttgart-Kessel aus OpenStreetMap ('+d['src']+', Stand '+d['time'][:10]+') */\nconst MAPDATA='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n'
open(os.path.join(D,'..','src','js','data','kessel_map.js'),'w').write(js)
print('Größe',len(js)//1024,'KB · tile',len(data['tile'])//1024,'KB · bld',len(data['bld'])//1024,'KB')
Image.fromarray(np.array([[40,140,60],[70,72,80],[150,152,158],[25,27,34],[200,190,170],[150,90,40],[30,90,30],[120,80,50],[90,92,100],[120,180,220],[120,120,120],[200,40,40],[90,60,40],[140,100,60],[50,110,40],[175,170,160],[60,110,200],[120,105,90]],dtype=np.uint8)[TL]).save(os.path.join(D,'preview.png'))
