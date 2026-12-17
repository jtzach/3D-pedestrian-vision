"""Reproduce two sets of 8 paired probes in cm. Scratch JSON stays local."""
import hashlib, json, math, sys
from pathlib import Path
import pyarrow.parquet as pq

SHA = '38e99958698c2633199e041f68cba51b91f2db1255718ea894a6db8ee323fe40'
# row, movable index, already swept along-route limits, centre and width of
# target, translation sign, centre and width of protected route if present.
CASES = {
    'A': (777, 8, [-145,180], 68,60, 1,166,60),
    'B': (1176,3, [-185,185],115,70,-1,-82,60),
    'C': (1288,5, [-130,70], -80,70, 1,115,60),
    'D': (1237,7, [-140,140],105,60, 1,200,50),
    'E': (777, 8, [-145,180],117,60,-1,None,0),
    'F': (1288,5, [-130,70], 100,60,-1,-90,60),
    'G': (1176,3, [-185,185],-65,70, 1,136,60),
    'H': (1237,7, [-140,140],170,60,-1,None,0),
    # Exploratory follow-up. Change one lane position per matched pair.
    'I': (777, 8, [-145,180], 72,56, 1,None,0),
    'J': (1288,5, [-130,70], -81,70, 1,118,60),
    'K': (1237,7, [-140,140],112,58, 1,None,0),
    'L': (1176,3, [-185,185],112,70,-1,-86,60),
    'M': (1288,5, [-130,70], -81,70, 1,117,60),
    'N': (777, 8, [-145,180], 75,56, 1,None,0),
    'O': (1176,3, [-185,185],113,70,-1,-86,60),
    'P': (1237,7, [-140,140],109,58, 1,None,0)
}

def intervals(center,width):
    return [center-width/2,center+width/2]

def orient(obj, swap):
    u,v,w,t = obj['rot']
    quarter = math.atan2(v,t)*4/math.pi
    assert abs(u)+abs(w)<1e-5 and abs(quarter-round(quarter))<0.0001
    a,y,b = [round(x*100) for x in obj['pos']]
    l,h,d = [round(x*100) for x in obj['size']]
    if round(quarter)%2:
        l,d = d,l
    along,cross = intervals(a,l), intervals(b,d)
    if swap:
        along,cross = cross,along
    return [along,cross,[y,y+h]]

def overlap(a,b):
    return all(max(i,k)<min(j,l) for (i,j),(k,l) in zip(a,b))

def solve(w,h,e):
    fixed=[b for i,b in enumerate(w['boxes']) if i!=w['move']]
    u,(lo,hi),y=w['boxes'][w['move']]
    target=[w['run'],w['target'],[0,h]]
    protected=[w['run'],w['guard'],[0,120]] if w['guard'] else None
    assert all(not overlap(b,protected) for b in w['boxes']) if protected else True
    for r in [target,protected]:
        if r:
            assert all(p<=a<b<=q for (p,q),(a,b) in zip(w['bounds'],r))
    blocked=[i for i,b in enumerate(w['boxes']) if i!=w['move'] and overlap(b,target)]
    ok=[]
    for d in range(0,46,5):
        x=d*w['sign']
        err=e if d else 0
        # Swept union during motion, and the union of possible final volumes.
        motion=[u,[lo+min(x-err,0),hi+max(x+err,0)],y]
        end=[u,[lo+x-err,hi+x+err],y]
        if (not blocked and not overlap(end,target)
            and (not protected or not overlap(end,protected))
            and not any(overlap(motion,b) for b in fixed)
            and all(a<=c and d1<=b for (a,b),(c,d1) in zip(w['bounds'],motion))):
            ok.append(d)
    return dict(valid=ok,blockers=blocked,height=h,error=e)

def build(path):
    assert hashlib.sha256(Path(path).read_bytes()).hexdigest()==SHA
    data=pq.read_table(path,columns=['scene']).to_pylist()
    panels={}
    for letter,(row,i,run,z,width,sign,p,pw) in CASES.items():
        s=data[row]['scene']
        swap=row==1288
        bounds=[[round(100*min(a)),round(100*max(a))] for a in
                zip(*(s['bounds_bottom']+s['bounds_top']))]
        boxes=[orient(o,swap) for o in s['objects']]
        b=[bounds[2],bounds[0],bounds[1]] if swap else [bounds[0],bounds[2],bounds[1]]
        for j,box in enumerate(boxes):
            assert not any(overlap(box,c) for c in boxes[:j])
            assert all(a<=c and d<=f for (a,f),(c,d) in zip(b,box))
        w=dict(id=letter,row=row,move=i,bounds=b,boxes=boxes,run=run,
               target=intervals(z,width),sign=sign,guard=intervals(p,pw) if pw else None)
        w['tests']=[solve(w,*t) for t in ([(175,0),(175,3)] if swap else [(120,0),(175,0)])]
        panels[letter]=w
    return panels

if __name__=='__main__':
    panels=build(sys.argv[1])
    Path(sys.argv[2]).write_text(json.dumps(panels),encoding='utf-8')
    print(json.dumps({k:[t['valid'] for t in v['tests']] for k,v in panels.items()}))
