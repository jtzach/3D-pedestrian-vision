"""ReSpace validation probe. Synthetic aligned journeys, geometric tests in mm.

No door, trajectory, disability, or furniture-use labels are inferred.
Only the selected furniture item's intended axial translation can be uncertain.
"""
import csv
import hashlib
import json
import math
import re
from collections import Counter
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq

HERE = Path(__file__).resolve().parent
DATA = HERE / 'ssr-val.parquet'
SHA = '38e99958698c2633199e041f68cba51b91f2db1255718ea894a6db8ee323fe40'
DIRS = [(1, 0), (-1, 0), (0, 1), (0, -1)]
NAMES = ['+x', '-x', '+z', '-z']
OFFSET = (0, 50, -50, 100, -100, 150, -150)


def hit(a, b):
    return a[0]<b[2] and a[2]>b[0] and a[1]<b[3] and a[3]>b[1]


def inside(a, border):
    return (a[0]>=border[0] and a[1]>=border[1] and
            a[2]<=border[2] and a[3]<=border[3])


def union(a,b):
    return min(a[0],b[0]),min(a[1],b[1]),max(a[2],b[2]),max(a[3],b[3])


def translated(a, u, distance):
    x,z = u
    return a[0]+x*distance,a[1]+z*distance,a[2]+x*distance,a[3]+z*distance


def read_scene(scene):
    bounds = [(round(1000*x),round(1000*z)) for x,y,z in scene['bounds_bottom']]
    if len(bounds)!=4 or len(set(bounds))!=4 or any(len(set(t))!=2 for t in zip(*bounds)):
        return 'nonrectangular',None
    xs,zs = zip(*bounds)
    border = min(xs),min(zs),max(xs),max(zs)
    boxes,movable = [],{}
    for obj_id,o in enumerate(scene['objects']):
        desc = o['desc']
        if o['pos'][1]>=1.7 or re.search(r'\b(ceiling|chandelier|pendant)\b',desc,re.I):
            continue
        x,y,z,w = o['rot']
        angle = math.degrees(2*math.atan2(y,w))
        if abs(x)+abs(z)>=0.001 or abs(angle-90*round(angle/90))>=0.75:
            return 'noncardinal',None
        x,_,z = o['pos']
        width,_,depth = o['size']
        if round(angle/90)%2:
            width,depth = depth,width
        a = tuple(round(v*1000) for v in (x-width/2,z-depth/2,x+width/2,z+depth/2))
        noun = re.search(r'\b(chair|armchair|stool|coffee table|side table|end table|nightstand|ottoman|pouf)\b',desc,re.I)
        if noun and not re.search(r'\b(hanging|wall.mounted|built.in|fixed)\b',desc,re.I):
            movable[len(boxes)] = (obj_id,noun.group().lower())
        boxes.append(a)
    if any(not inside(b,border) or any(hit(b,c) for c in boxes[:i]) for i,b in enumerate(boxes)):
        return 'box_violation',None
    if not movable:
        return 'no_candidate',None
    return 'included',(border,boxes,movable)


def probes(border,boxes):
    for width in (600,700):
        half = width//2
        for x in range(border[0]+400,border[2]-400+1,200):
            for z in range(border[1]+400,border[3]-400+1,200):
                a = (x-half,z-half,x+half,z+half)
                if any(hit(a,o) for o in boxes):
                    continue
                for u in [(1,0),(0,1)]:
                    b = translated(a,u,2000)
                    if b[2]>border[2]-400+half or b[3]>border[3]-400+half:
                        continue
                    if not any(hit(b,o) for o in boxes):
                        yield a,b,u,width


def routes(q,offset):
    a,b,u,_=q
    if offset==0:
        return [union(a,b)]
    v=(u[1],u[0])
    c,d=translated(a,v,offset),translated(b,v,offset)
    return [union(a,c),union(c,d),union(d,b)]


def allowed_edits(border,boxes,movable,error):
    edits=[]
    for j in range(1,21):
        for i in movable:
            for k,u in enumerate(DIRS):
                lo=translated(boxes[i],u,j*10-error)
                hi=translated(boxes[i],u,j*10+error)
                destination=union(lo,hi)
                swept=union(boxes[i],destination)
                if inside(swept,border) and not any(hit(swept,b) for h,b in enumerate(boxes) if h!=i):
                    edits.append((j,i,k,destination))
    return edits


def valid_poses(segs,border,boxes,indices,poses):
    # One bit per permitted furniture edit, testing all candidates together.
    ok=np.ones(len(indices),dtype=bool)
    for r in segs:
        if not inside(r,border):
            return np.zeros_like(ok)
        for i,b in enumerate(boxes):
            if hit(r,b):
                ok &= indices==i
        ok &= (poses[:,0]>=r[2]) | (poses[:,1]>=r[3]) | (poses[:,2]<=r[0]) | (poses[:,3]<=r[1])
    return ok


def run_scene(scene):
    border,boxes,movable=scene
    candidates=list(probes(border,boxes))
    protected,targets=[],[]
    for q in candidates:
        (protected if not any(hit(b,union(*q[:2])) for b in boxes) else targets).append(q)
    answers=[]
    for q in targets:
        a,b,u,width=q
        base=None
        for delta in range(50,1001,50):
            if any(all(inside(r,border) and not any(hit(r,o) for o in boxes)
                       for r in routes(q,d)) for d in (delta,-delta)):
                base=2000+2*delta
                break
        answers.append(dict(x_mm=a[0]+width//2,z_mm=a[1]+width//2,axis='x' if u[0] else 'z',
                            width_mm=width,original_two_turn_mm=base,other_straight_trips=len(protected)))
    for error in [0,20]:
        edits=allowed_edits(border,boxes,movable,error)
        indices=np.array([i for j,i,k,r in edits],dtype=int)
        places=np.array([r for j,i,k,r in edits],dtype=int).reshape(-1,4)
        strict=np.ones(len(edits),dtype=bool)
        relaxed=strict.copy()
        for q in protected:
            direct=valid_poses(routes(q,0),border,boxes,indices,places)
            strict &= direct
            possible=direct.copy()
            if not np.all(possible):
                for d in OFFSET[1:]:
                    possible |= valid_poses(routes(q,d),border,boxes,indices,places)
            relaxed &= possible
        assert np.all(~strict | relaxed)
        for row,q in zip(answers,targets):
            repaired=valid_poses(routes(q,0),border,boxes,indices,places)
            for key,mask in [('target',repaired),('protected',repaired & strict),('detour',repaired & relaxed)]:
                field=('robust_' if error else '')+key
                solutions=np.flatnonzero(mask)
                row[field+'_cm']=None
                row[field+'_edit']=''
                if solutions.size:
                    j,i,k,_=edits[int(solutions[0])]
                    idx,noun=movable[i]
                    row[field+'_cm']=j
                    row[field+'_edit']=f'{idx} {noun} {NAMES[k]}'
    return len(protected),answers


def main():
    if hashlib.sha256(DATA.read_bytes()).hexdigest()!=SHA:
        raise ValueError('Check the pinned validation file')
    data=pq.read_table(DATA).to_pylist()
    out=[]
    counts=Counter()
    kinds=Counter()
    nprotected=0
    for index,row in enumerate(data):
        category,scene=read_scene(row['scene'])
        counts[category]+=1
        if scene is None:
            continue
        kinds[row['room_type']]+=1
        n,answers=run_scene(scene)
        nprotected+=n
        out.extend(dict(val_row=index,**q) for q in answers)
    def summary(rows):
        return dict(probes=len(rows),rooms=len({r['val_row'] for r in rows}),
                    with_two_turn_route=sum(bool(r['original_two_turn_mm']) for r in rows))
    res=dict(validation_rows=len(data),filters=counts,included_by_room=kinds,straight_probes=nprotected,
             blocked=summary(out))
    for opt in ('target','detour','protected','robust_target','robust_detour','robust_protected'):
        cost=opt+'_cm'
        res[opt]={b:summary([r for r in out if r[cost] and r[cost]<=b]) for b in (5,10,20)}
    for key in ('detour','protected','robust_protected'):
        res['extra_cost_or_infeasible_'+key]=summary([r for r in out if r['target_cm'] and
            (not r[key+'_cm'] or r[key+'_cm']>r['target_cm'])])
    with (HERE/'cases.csv').open('w',encoding='utf-8',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=out[0].keys())
        writer.writeheader()
        writer.writerows(out)
    (HERE/'summary.json').write_text(json.dumps(res,indent=2),encoding='utf-8')
    print(json.dumps(res))


if __name__=='__main__':
    main()
