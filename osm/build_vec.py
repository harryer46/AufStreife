#!/usr/bin/env python3
"""OpenStreetMap (Stuttgart-Kessel) -> Vektor-Spielkarte. Einheit: 1 = 2 m.
Gebäude als Polygone, Wände/Fenster/Möbel als Segmente, Türen als Drehflügel, Straßen als Linien mit Breite.
Ausgabe: ../src/js/data/kessel_vec.js (JSON, deflate+base64)."""
import json,zlib,base64,random,math,collections,os
from shapely.geometry import Polygon,LineString,Point,box,MultiPolygon
from shapely.ops import split,unary_union
from shapely.strtree import STRtree
from shapely import affinity
D=os.path.dirname(os.path.abspath(__file__))
d=json.load(open(os.path.join(D,'kessel_osm.json')));EL=d['el']
S=2.0;Q=20  # Koordinaten als ganze Zahlen in 1/20 Einheit (10 cm)
W=((d['bbox'][3]-d['bbox'][1])*d['kx'])/S;H=((d['bbox'][2]-d['bbox'][0])*d['ky'])/S
BOX=box(0,0,W,H);rnd=random.Random(4711)
print('Karte %.0f x %.0f Einheiten'%(W,H))
def P(g):return [(x/S,y/S) for x,y in g]
def closed(e):g=e.get('g');return g and len(g)>3 and g[0]==g[-1]
def under(t):return t.get('tunnel') in('yes','building_passage','culvert') or t.get('layer','0').startswith('-') or t.get('covered')=='yes' or 'indoor' in t or str(t.get('level','0')).startswith('-')
def q(v):return int(round(v*Q))
def flat(coords):out=[];[out.extend((q(x),q(y))) for x,y in coords];return out
def polyok(p):
    if not p.is_valid:p=p.buffer(0)
    if p.is_empty:return None
    if isinstance(p,MultiPolygon):p=max(p.geoms,key=lambda g:g.area)
    return p
# ---------- Flächen ----------
AREA={'grass':0,'meadow':0,'recreation_ground':0,'village_green':0,'cemetery':0,'park':0,'garden':0,'pitch':0,'playground':0,'forest':5,'wood':5,'scrub':5,'water':1,'railway':2}
areas=[]
for e in EL:
    if 'w' not in e or not closed(e):continue
    t=e['t'];k=None
    if t.get('amenity')=='parking' and not under(t) and t.get('parking') not in('underground','multi-storey'):k=3
    elif t.get('highway')=='pedestrian' and t.get('area')!='no' and not under(t):k=4
    else:
        lu=t.get('natural') if t.get('natural') in AREA else t.get('landuse') if t.get('landuse') in AREA else t.get('leisure') if t.get('leisure') in AREA else None
        if lu:k=AREA[lu]
    if k is None:continue
    p=polyok(Polygon(P(e['g'])))
    if not p:continue
    p=p.intersection(BOX)
    for g in (p.geoms if hasattr(p,'geoms') else [p]):
        if g.geom_type!='Polygon' or g.area<1:continue
        g=g.simplify(.25)
        areas.append([k,flat(g.exterior.coords)]+[flat(r.coords) for r in g.interiors])
areas.sort(key=lambda a:{0:1,5:1,3:2,4:3,2:0,1:4}[a[0]])
# ---------- Straßen ----------
HW={'motorway':4,'trunk':3.5,'primary':3.5,'secondary':3,'tertiary':2.5,'residential':1.9,'unclassified':1.9,'living_street':1.6,'service':1.2,'primary_link':2,'secondary_link':2,'tertiary_link':1.8,'trunk_link':2,'motorway_link':2}
CAR={'trunk','primary','secondary','tertiary','residential','unclassified','living_street','primary_link','secondary_link','tertiary_link','trunk_link'}
FOOT={'footway','path','cycleway','steps','track','pedestrian','bridleway'}
CODE={'primary':0,'secondary':1,'tertiary':2,'residential':3,'unclassified':3,'living_street':4,'service':5,'primary_link':6,'secondary_link':6,'tertiary_link':6,'trunk':0,'trunk_link':6,'footway':7,'path':7,'cycleway':7,'steps':8,'track':7,'pedestrian':9,'bridleway':7,'motorway':0,'motorway_link':6}
roads=[e for e in EL if 'w' in e and e['t'].get('highway') and not under(e['t']) and e['t']['highway'] not in('construction','proposed','platform','elevator','corridor','raceway') and (e['t']['highway'] in HW or e['t']['highway'] in FOOT)]
rlines=[];rcar=[]
for e in roads:
    h=e['t']['highway'];hw=HW.get(h,3 if h=='pedestrian' else .5)
    ls=LineString(P(e['g']))
    if not ls.intersects(BOX.buffer(10)):continue
    ls=ls.simplify(.2)
    rlines.append([CODE.get(h,7),round(hw,2),flat(ls.coords)])
    if h in CAR:rcar.append(ls.buffer(hw,cap_style='flat'))
rlines.sort(key=lambda r:(r[0]<7,r[1]))
rails=[]
for e in EL:
    t=e['t']
    if 'w' in e and t.get('railway') in('rail','light_rail','tram') and not under(t):
        ls=LineString(P(e['g'])).simplify(.2)
        if ls.intersects(BOX):rails.append(flat(ls.coords))
asphalt=unary_union(rcar) if rcar else None
print('Straßen',len(rlines))
# ---------- Bäume ----------
trees=[]
for e in EL:
    if 'n' in e and e['t'].get('natural')=='tree':
        x,y=e['p'][0]/S,e['p'][1]/S
        if 0<x<W and 0<y<H:trees.append((x,y))
for a in areas:
    if a[0]==5:
        g=Polygon([(a[1][i]/Q,a[1][i+1]/Q) for i in range(0,len(a[1]),2)])
        if not g.is_valid:continue
        n=int(g.area*.12);x0,y0,x1,y1=g.bounds;k=0
        while k<n*4 and n>0:
            k+=1;pt=Point(x0+rnd.random()*(x1-x0),y0+rnd.random()*(y1-y0))
            if g.contains(pt):trees.append((pt.x,pt.y))
# ---------- Gebäude ----------
SOLIDB={'garage','garages','shed','hut','greenhouse','container','toilets','service','carport','transformer_tower','kiosk','allotment_house','elevator'}
SKIPB={'roof','bridge','construction','corridor','carport','no'}
B=[]
for e in EL:
    t=e['t'];b=t.get('building')
    if 'w' not in e or not b or b in SKIPB or not closed(e) or under(t):continue
    p=polyok(Polygon(P(e['g'])))
    if not p or p.area<2:continue
    p=p.intersection(BOX.buffer(-1))
    if p.is_empty:continue
    p=polyok(p)
    if not p or p.area<2:continue
    p=p.simplify(.12)
    if not p.is_valid or p.is_empty:continue
    from shapely.geometry.polygon import orient
    B.append({'t':t,'p':orient(p,1.0)})
print('Gebäude',len(B))
tree_b=STRtree([b['p'] for b in B])
U=unary_union([b['p'] for b in B])
yards=[]
for g in (U.geoms if hasattr(U,'geoms') else [U]):
    for r in g.interiors:yards.append(Polygon(r))
tree_y=STRtree(yards) if yards else None
roadpts=STRtree([LineString([(r[2][i]/Q,r[2][i+1]/Q) for i in range(0,len(r[2]),2)]) for r in rlines if len(r[2])>=4])
roadgeoms=[LineString([(r[2][i]/Q,r[2][i+1]/Q) for i in range(0,len(r[2]),2)]) for r in rlines if len(r[2])>=4]
def inside_other(pt,me):
    for i in tree_b.query(pt):
        if i!=me and B[i]['p'].contains(pt):return True
    return False
def in_yard(pt):
    if not tree_y:return False
    return any(yards[i].contains(pt) for i in tree_y.query(pt))
def road_dist(pt):
    i=roadpts.nearest(pt);return roadgeoms[i].distance(pt)
SEG=[];ST=[]   # Segmente + Typ (0 Wand, 1 Fenster, 2 Möbel/Hindernis, 3 Zaun)
DOORS=[]       # [hx,hy,ex,ey,bid,ext,locked]
FURN=[]
def seg(a,b,t):
    if math.hypot(b[0]-a[0],b[1]-a[1])<.05:return
    SEG.extend((q(a[0]),q(a[1]),q(b[0]),q(b[1])));ST.append(t)
def lerp2(a,b,t):return (a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
DW=.6 # Türbreite (1,2 m)
def kindOf(t,area):
    tag=t.get('building')
    if tag in('apartments','residential','dormitory'):return 'apart'
    if tag in('house','detached','semidetached_house','terrace'):return 'house'
    if tag in('office','commercial','government','civic','public','industrial','warehouse'):return 'office'
    if tag=='retail':return 'store'
    if tag in('school','university','college','kindergarten'):return 'school'
    if tag in('church','cathedral','chapel'):return 'church'
    if tag=='hospital':return 'hospital'
    if tag=='hotel':return 'hotel'
    return 'apart' if area<220 else 'office'
def bsp(poly,depth,rooms,walls):
    x0,y0,x1,y1=poly.bounds;w,h=x1-x0,y1-y0
    if depth>5 or (w<6.5 and h<6.5) or poly.area<16:rooms.append(poly);return
    vert=w>=h
    for tries in range(4):
        if vert:
            x=x0+w*rnd.uniform(.35,.65);line=LineString([(x,y0-1),(x,y1+1)])
        else:
            y=y0+h*rnd.uniform(.35,.65);line=LineString([(x0-1,y),(x1+1,y)])
        inter=poly.intersection(line)
        if inter.is_empty or inter.length<1:continue
        try:parts=split(poly,line)
        except Exception:continue
        if len(parts.geoms)<2:continue
        walls.extend(inter.geoms if hasattr(inter,'geoms') else [inter])
        for g in parts.geoms:
            if g.geom_type=='Polygon':bsp(g,depth+1,rooms,walls)
        return
    rooms.append(poly)
blds=[None];IW=[];FU=[]
for bid0,b in enumerate(B):
    bid=bid0+1;p=b['p'];t=b['t'];area=p.area;tag=t.get('building')
    solid=tag in SOLIDB or area<25
    ring=list(p.exterior.coords)[:-1];nr=len(ring)
    info={'kind':'solid' if solid else kindOf(t,area),'name':t.get('name',''),'addr':(t.get('addr:street','')+(' '+t['addr:housenumber'] if t.get('addr:housenumber') else '')).strip(),'entry':None,'hof':0,'p':p,'out':'','doors':[],'iw0':len(IW)//5,'iwn':0,'fu0':len(FU)//5,'fun':0}
    blds.append(info)
    outs=[]
    for i in range(nr):
        a,c=ring[i],ring[(i+1)%nr];L=math.hypot(c[0]-a[0],c[1]-a[1])
        if L<.05:outs.append(0);continue
        nx,ny=(c[1]-a[1])/L,-(c[0]-a[0])/L;m=((a[0]+c[0])/2,(a[1]+c[1])/2)
        outs.append(0 if inside_other(Point(m[0]+nx*.5,m[1]+ny*.5),bid0) else 1)
    info['out']=''.join(map(str,outs))
    if solid:continue
    cand=[]
    for i in range(nr):
        a,c=ring[i],ring[(i+1)%nr];L=math.hypot(c[0]-a[0],c[1]-a[1])
        if not outs[i] or L<1.2:continue
        nx,ny=(c[1]-a[1])/L,-(c[0]-a[0])/L
        for tt in ([.5] if L<4 else [.25,.5,.75]):
            m=lerp2(a,c,tt);po=Point(m[0]+nx*.7,m[1]+ny*.7)
            if asphalt is not None and asphalt.contains(po):continue
            yard=in_yard(po);sc=road_dist(po)+(60 if yard else 0)+rnd.random()*.5
            cand.append((sc,i,tt,yard,po,(nx,ny),m))
    if not cand:info['kind']='solid';continue
    cand.sort(key=lambda c:c[0]);sc,k,tt,yard,po,nn,m=cand[0]
    info['doors'].append((k,tt));info['entry']=(po.x,po.y);info['hof']=1 if yard else 0;info['door_in']=m;info['dn']=nn
    if area>110 and len(cand)>3:
        far=max(cand[:max(4,len(cand)//2)],key=lambda c:(c[4].x-po.x)**2+(c[4].y-po.y)**2)
        if (far[4].x-po.x)**2+(far[4].y-po.y)**2>36 and far[1]!=k:info['doors'].append((far[1],far[2]))
    mrr=p.minimum_rotated_rectangle;cc=list(mrr.exterior.coords)
    best=max(range(4),key=lambda i:math.hypot(cc[i+1][0]-cc[i][0],cc[i+1][1]-cc[i][1]))
    ang=math.degrees(math.atan2(cc[best+1][1]-cc[best][1],cc[best+1][0]-cc[best][0]))
    cen=p.centroid;lp=affinity.rotate(p,-ang,origin=cen)
    rooms=[];walls=[]
    bsp(lp,0,rooms,walls)
    for wl in walls:
        wl=affinity.rotate(wl,ang,origin=cen);co=list(wl.coords);a,c=co[0],co[-1];L=wl.length
        if L<1.1:continue   # kurze Stücke: offener Durchgang
        tc=rnd.uniform(.25/L+DW/2/L,1-.25/L-DW/2/L) if L>1.4 else .5
        IW.extend((q(a[0]),q(a[1]),q(c[0]),q(c[1]),int(tc*1000)));info['iwn']+=1
    wrooms=[affinity.rotate(r,ang,origin=cen) for r in rooms]
    for r,lr in zip(wrooms,rooms):
        if lr.area<8 or rnd.random()<.35:continue
        inner=lr.buffer(-.9)
        if inner.is_empty:continue
        x0,y0,x1,y1=inner.bounds
        for tries in range(6):
            pt=Point(rnd.uniform(x0,x1),rnd.uniform(y0,y1))
            if inner.contains(pt):
                fw,fh=rnd.choice([(.6,.4),(.4,.4),(.9,.35),(.5,.5)]);wp=affinity.rotate(pt,ang,origin=cen)
                FU.extend((q(wp.x),q(wp.y),q(fw),q(fh),int(math.radians(ang)*1000)));info['fun']+=1;break
    info['rooms']=wrooms
print('Innenwände',len(IW)//5,'Möbel',len(FU)//5)
# ---------- POIs ----------
def bidAt(x,y):
    pt=Point(x/S,y/S)
    for i in tree_b.query(pt.buffer(3)):
        if B[i]["p"].distance(pt)<3:return int(i)+1
    return 0
def addr(t):
    s=t.get('addr:street');n=t.get('addr:housenumber');return (s+(' '+n if n else '')) if s else ''
PRI={'station':9,'bank':8,'gas':8,'bar':7,'shop':6,'kiosk':6,'cafe':4,'store':3}
for e in EL:
    t=e['t'];k=None;a=t.get('amenity');sh=t.get('shop')
    if a=='bank':k='bank'
    elif a in('bar','pub','nightclub'):k='bar'
    elif a=='fuel':k='gas'
    elif a in('cafe','restaurant','fast_food'):k='cafe'
    elif sh in('supermarket','department_store'):k='shop'
    elif sh in('kiosk','convenience','tobacco','newsagent','alcohol','beverages'):k='kiosk'
    elif sh:k='store'
    if not k:continue
    p=e['p'] if 'n' in e else e['g'][0];bid=bidAt(*p)
    if not bid:continue
    b=blds[bid]
    if b['kind']=='solid' or not b['entry']:continue
    if PRI.get(b['kind'],0)<PRI[k]:b['kind']=k;b['name']=t.get('name') or b['name'];b['addr']=addr(t) or b['addr']
# ---------- Reviere ----------
REV=[('Polizeirevier 1 Theodor-Heuss-Straße','Revier 1'),('Polizeirevier 2 Wolframstraße','Revier 2'),('Polizeirevier 3 Gutenbergstraße','Revier 3'),('Polizeirevier Böheimstraße','Revier Böheimstraße')]
stations=[];bpolys=[b['p'] for b in B];treeT=STRtree([Point(x,y).buffer(.4) for x,y in trees]) if trees else None
for full,short in REV:
    e=next((e for e in EL if e['t'].get('name')==full),None)
    if not e:print('fehlt',full);continue
    p=e['p'] if 'n' in e else (sum(g[0] for g in e['g'])/len(e['g']),sum(g[1] for g in e['g'])/len(e['g']))
    bid=bidAt(*p);b=blds[bid] if bid else None
    if not b or b['kind']=='solid' or not b['entry'] or not b.get('rooms'):print('kein Gebäude',full);continue
    b['kind']='station';b['name']=full;b['addr']=addr(e['t']) or b['addr']
    din=b['door_in'];inpt=Point(din[0]-b['dn'][0]*.6,din[1]-b['dn'][1]*.6)
    rooms=sorted(b['rooms'],key=lambda r:r.distance(inpt))
    reps=[r.buffer(-.4).representative_point() if not r.buffer(-.4).is_empty else r.representative_point() for r in rooms]
    spawn=reps[0];board=reps[min(len(reps)-1,max(1,len(reps)//2))];armory=reps[-1] if len(reps)>1 else reps[0]
    if armory.distance(board)<1.5 and len(reps)>2:board=reps[1]
    ex,ey=b['entry'];spots=[]
    near=[(ex+dx*.5,ey+dy*.5) for dx in range(-30,31) for dy in range(-30,31)];near.sort(key=lambda c:(c[0]-ex)**2+(c[1]-ey)**2)
    for cx,cy in near:
        if len(spots)>=4:break
        if any(math.hypot(cx-s[0],cy-s[1])<2.8 for s in spots):continue
        for ang in (0,math.pi/2):
            r=affinity.rotate(box(cx-1.25,cy-.65,cx+1.25,cy+.65),ang,origin=(cx,cy),use_radians=True)
            if not BOX.contains(r):continue
            if any(bpolys[i].intersects(r) for i in tree_b.query(r)):continue
            if asphalt is not None and asphalt.intersects(r):continue
            if treeT and len(treeT.query(r))>0 and any(treeT.geometries[i].intersects(r) for i in treeT.query(r)):continue
            spots.append((cx,cy,ang));break
    if len(spots)<2:
        # Notlösung: am Fahrbahnrand
        for cx,cy in near:
            if len(spots)>=3:break
            if any(math.hypot(cx-s[0],cy-s[1])<3 for s in spots):continue
            r=box(cx-1.25,cy-.65,cx+1.25,cy+.65)
            if not any(bpolys[i].intersects(r) for i in tree_b.query(r)):spots.append((cx,cy,0))
    stations.append({'name':full,'short':short,'b':bid,'spawn':[round(spawn.x,2),round(spawn.y,2)],'board':[round(board.x,2),round(board.y,2)],'armory':[round(armory.x,2),round(armory.y,2)],'entry':[round(ex,2),round(ey,2)],'cars':[[round(s[0],2),round(s[1],2),round(s[2],3)] for s in spots[:4]]})
    print(short,'Räume',len(rooms),'Stellplätze',len(spots))
# ---------- Straßengraph (wie vorher) ----------
def key(p):return (round(p[0]/S,1),round(p[1]/S,1))
use=roads;occ=collections.Counter()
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
inb=lambda k:-5<=k[0]<=W+5 and -5<=k[1]<=H+5
edges=[]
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
                ls=LineString(cur).simplify(.35);co=list(ls.coords)
                edges.append([nid(cur[0]),nid(cur[-1]),CODE.get(h,7),car,ow,nameidx(t.get('name')),hw,[round(v,1) for c in co for v in c]])
            cur=[ks[i]]
adj=collections.defaultdict(list)
for e in edges:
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
print('Kanten',len(edges))
# ---------- Ausgabe (binär: Int32, Delta-codiert, deflate) ----------
import array
def packnums(nums):
    a=array.array('i',nums);return base64.b64encode(zlib.compress(a.tobytes(),9)).decode()
def ring_q(coords):
    out=[len(coords)];px=py=0
    for x,y in coords:X,Y=q(x),q(y);out.extend((X-px,Y-py));px,py=X,Y
    return out
BPn=[];meta=[]
for b in blds[1:]:
    p=b['p'];rings=[list(p.exterior.coords)[:-1]]+[list(r.coords)[:-1] for r in p.interiors]
    BPn.append(len(rings))
    for r in rings:BPn.extend(ring_q(r))
    meta.append([b['kind'],q(b['entry'][0]) if b['entry'] else -1,q(b['entry'][1]) if b['entry'] else -1,b['name'],b['addr'],b['hof'],b['out'],[[k,int(tt*1000)] for k,tt in b['doors']],b['iwn'],b['fun']])
def flatlist_rings(lst):
    out=[len(lst)]
    for r in lst:
        co=[(r[i]/Q,r[i+1]/Q) for i in range(0,len(r),2)];out.extend(ring_q(co))
    return out
AR=[];[AR.extend([a[0]]+flatlist_rings(a[1:])) for a in areas]
RD=[];[RD.extend([r[0],int(r[1]*10)]+ring_q([(r[2][i]/Q,r[2][i+1]/Q) for i in range(0,len(r[2]),2)])) for r in rlines]
RL=[];[RL.extend(ring_q([(r[i]/Q,r[i+1]/Q) for i in range(0,len(r),2)])) for r in rails]
TR=ring_q(trees)
EDn=[]
for a,b,cls,car,ow,ni,hw,pts in edges:
    EDn.extend([a,b,cls,car,ow,ni,int(hw*10)]);EDn.extend(ring_q([(pts[i],pts[i+1]) for i in range(0,len(pts),2)]))
NDn=ring_q([(k[0],k[1]) for k in NL])
def dq(nums):  # Innenwände/Möbel: Delta auf x,y
    return nums
data={'w':round(W,2),'h':round(H,2),'q':Q,'src':d['src'],'time':d['time'],'mz':base64.b64encode(zlib.compress(json.dumps([meta,names],ensure_ascii=False,separators=(',',':')).encode(),9)).decode(),'stations':stations,
  'bp':packnums(BPn),'iw':packnums(IW),'fu':packnums(FU),'ar':packnums(AR),'rd':packnums(RD),'rl':packnums(RL),'tr':packnums(TR),'ed':packnums(EDn),'nd':packnums(NDn)}
js=json.dumps(data,ensure_ascii=False,separators=(',',':'))
open(os.path.join(D,'..','src','js','data','kessel_vec.js'),'w').write('/* Karte: Stuttgart-Kessel aus OpenStreetMap ('+d['src']+', Stand '+d['time'][:10]+'). Zahlen gepackt (Int32, deflate, base64). */\nconst MAPV='+js+';\n')
print('Datei',len(js)//1024,'KB',{k:len(v)//1024 for k,v in data.items() if isinstance(v,str) and len(v)>1000})
