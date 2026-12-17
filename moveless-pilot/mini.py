"""Generate and score a development-only mobility editing benchmark.

Generate using the pinned ReSpace validation file. Score from the generated
files with only Python's standard library. Cost is commanded distance in cm.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'local'
DIRECTIONS = {'+x':(1,0), '-x':(-1,0), '+z':(0,1), '-z':(0,-1)}
NO = {'status':'infeasible'}


def invalid_pairs(pairs):
    row={}
    for k,v in pairs:
        if k in row:
            raise ValueError(f'Duplicate key {k}')
        row[k]=v
    return row


def dump(path, values):
    with path.open('w',encoding='utf-8') as fp:
        for item in values:
            print(json.dumps(item,ensure_ascii=False,separators=(',',':')),file=fp)


def by_id(path):
    records={}
    with Path(path).open(encoding='utf-8-sig') as fp:
        for line in fp:
            row=json.loads(line,object_pairs_hook=invalid_pairs)
            i=row['id']
            if not isinstance(i,str) or i in records:
                raise ValueError('IDs must be unique strings')
            records[i]=row
    return records


def conflict(x,y):
    return all(max(x[i],y[i]) < min(x[i+2],y[i+2]) for i in [0,1])


def trip(q):
    a,b,u,width=q
    return [a[0]+width//2,a[1]+width//2,'x' if u[0] else 'z',width]


def corridor(route):
    x,z,axis,width=route
    r=width//2
    return [x-r,z-r,x+r+2000*(axis=='x'),z+r+2000*(axis=='z')]


def physical_moves(room,err):
    # Independent scalar enumeration. The envelope includes every destination
    # position within the axial error bound. Furniture cannot cross other objects.
    xmin,zmin,xmax,zmax=room['bounds']
    objects=room['objects']
    keep=[corridor(t) for t in room['protected']]
    for cm in range(1,21):
        for i,b in enumerate(objects):
            if i not in room['movable']:
                continue
            for name,(dx,dz) in DIRECTIONS.items():
                x,z=cm*10*dx,cm*10*dz
                dest=[b[0]+x-abs(dx)*err,b[1]+z-abs(dz)*err,
                      b[2]+x+abs(dx)*err,b[3]+z+abs(dz)*err]
                sweep=[min(b[0],dest[0]),min(b[1],dest[1]),
                       max(b[2],dest[2]),max(b[3],dest[3])]
                if sweep[0]<xmin or sweep[1]<zmin or sweep[2]>xmax or sweep[3]>zmax:
                    continue
                if any(conflict(sweep,c) for k,c in enumerate(objects) if k!=i):
                    continue
                harm=sum(conflict(dest,c) for c in keep)
                yield i,name,cm,dest,harm


def evaluate(room,task,edits):
    c=corridor(task['target'])
    blockers={i for i,b in enumerate(room['objects']) if conflict(c,b)}
    assert blockers
    return [[i,d,cm,h] for i,d,cm,b,h in edits
            if blockers=={i} and not conflict(c,b)]


def choose(actions,protect):
    candidates=[a for a in actions if not protect or not a[3]]
    if not candidates:
        return NO
    i,d,cm,_=min(candidates,key=lambda a:a[2])
    return {'status':'move','object':i,'direction':d,'cm':cm}


def generate():
    import pilot
    if hashlib.sha256(pilot.DATA.read_bytes()).hexdigest()!=pilot.SHA:
        raise ValueError('Wrong validation data')
    raw=pilot.pq.read_table(pilot.DATA).to_pylist()
    with (ROOT/'cases.csv').open(encoding='utf-8') as fp:
        audit={(int(c['val_row']),int(c['x_mm']),int(c['z_mm']),c['axis'],int(c['width_mm'])):c
               for c in csv.DictReader(fp)}
    rooms,queries,keys=[],[],[]
    for row_id,row in enumerate(raw):
        reason,scene=pilot.read_scene(row['scene'])
        if reason!='included':
            continue
        bounds,boxes,movable=scene
        trips=[trip(q) for q in pilot.probes(bounds,boxes)]
        groups={False:[],True:[]}
        for t in trips:
            groups[any(conflict(corridor(t),b) for b in boxes)].append(t)
        if not groups[True]:
            continue
        room=dict(id=str(row_id),bounds=bounds,objects=boxes,movable=list(movable),
                  source_indices={str(i):j for i,(j,_) in movable.items()},protected=groups[False])
        rooms.append(room)
        for error in (0,20):
            edits=list(physical_moves(room,error))
            for j,t in enumerate(groups[True]):
                case=dict(id=f'v{row_id}-{j}-e{error}',room=str(row_id),target=t,error_mm=error)
                actions=evaluate(room,case,edits)
                entry=audit[row_id,*t]
                for protect in (False,True):
                    column=('robust_' if error else '')+('protected' if protect else 'target')+'_cm'
                    expected=int(entry[column]) if entry[column] else None
                    if choose(actions,protect).get('cm')!=expected:
                        raise ValueError(f'Inconsistent minimum in {case["id"]} for {column}')
                keys.append(dict(id=case['id'],actions=actions))
                queries.append(case)
    if len(queries)!=2*len(audit):
        raise ValueError('Coverage error')
    OUT.mkdir(exist_ok=True)
    dump(OUT/'rooms.jsonl',rooms)
    dump(OUT/'queries.jsonl',queries)
    dump(OUT/'key.jsonl',keys)
    for name in ['no_move','target_only','optimum']:
        preds=[]
        for k in keys:
            a=NO if name=='no_move' else choose(k['actions'],name=='optimum')
            preds.append(dict(id=k['id'],**a))
        dump(OUT/(name+'.jsonl'),preds)
    print(f'{len(rooms)} rooms, {len(queries)} paired-condition queries. All minima cross-checked.')


def score(predictions):
    qs=by_id(OUT/'queries.jsonl')
    keys=by_id(OUT/'key.jsonl')
    preds=by_id(predictions)
    if set(keys)!=set(qs) or not set(preds)<=set(qs):
        raise ValueError('Unexpected IDs or incomplete key')
    result={}
    for error in (0,20):
        positive=negative=solved=optimal=rejected=harmful=bad=0
        conflicts=rejected_conflicts=0
        excess=[]
        for k,q in qs.items():
            if q['error_mm']!=error:
                continue
            actions=keys[k]['actions']
            ref=choose(actions,True)
            positive+=int(ref!=NO)
            negative+=int(ref==NO)
            conflicts+=int(ref==NO and bool(actions))
            guess={x:y for x,y in preds.get(k,{}).items() if x!='id'}
            if guess==NO:
                rejected+=int(ref==NO)
                rejected_conflicts+=int(ref==NO and bool(actions))
                continue
            if (set(guess)!={'status','object','direction','cm'} or guess['status']!='move'
                    or type(guess['object'])!=int or type(guess['cm'])!=int):
                bad+=1
                continue
            cmd=[guess['object'],guess['direction'],guess['cm']]
            action=next((x for x in actions if x[:3]==cmd),None)
            if action is None:
                bad+=1
            elif action[3]:
                harmful+=1
            else:
                solved+=1
                gap=guess['cm']-ref['cm']
                assert gap>=0
                optimal+=int(gap==0)
                excess.append(gap)
        ordinary=negative-conflicts
        rates=[optimal/positive,rejected_conflicts/conflicts,(rejected-rejected_conflicts)/ordinary]
        result[f'error_{error}_mm']=dict(feasible=positive,infeasible=negative,
            valid_repairs=solved,minimum_repairs=optimal,correct_rejections=rejected,
            target_fixed_but_protection_broken=harmful,missing_invalid_or_target_not_fixed=bad,
            mean_excess_cm_given_valid=sum(excess)/len(excess) if excess else None,
            conflicts=conflicts,conflicts_rejected=rejected_conflicts,
            impossible_even_without_protection=ordinary,
            harmful_share_of_target_opening_moves=harmful/(harmful+solved) if harmful+solved else None,
            three_stratum_macro=sum(rates)/3)
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=['generate','score'])
    parser.add_argument('predictions',type=Path,nargs='?')
    args=parser.parse_args()
    if args.action=='generate':
        generate()
    elif args.predictions:
        print(json.dumps(score(args.predictions),indent=2))
    else:
        parser.error('Supply predictions.jsonl')
