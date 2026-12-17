"""Reproduce the two solvers and check the worked example on a copy of the SSR."""
import copy
import csv
import json
from pathlib import Path
import math
import tempfile

import mini
import pilot

ROOT=pilot.HERE
OUT=mini.OUT


def apply_move(scene,room,action):
    """Translate a projection index back to the original object and update x,z only."""
    i=action['object']
    if i not in room['movable']:
        raise ValueError('Object is fixed')
    if type(action['cm'])!=int or not 1<=action['cm']<=20:
        raise ValueError('Displacement must be a whole cm between 1 and 20')
    raw_id=room['source_indices'][str(i)]
    edited=copy.deepcopy(scene)
    xyz=edited['objects'][raw_id]['pos']
    dx,dz=mini.DIRECTIONS[action['direction']]
    xyz[0]+=dx*action['cm']/100
    xyz[2]+=dz*action['cm']/100
    return edited


def valid_options(room,target,e):
    actions=mini.evaluate(room,dict(target=target),mini.physical_moves(room,e))
    return [a[:3] for a in actions if not a[3]]


def worked_example():
    rooms=mini.by_id(OUT/'rooms.jsonl')
    room=rooms['1288']
    scene=pilot.pq.read_table(pilot.DATA).slice(1288,1).to_pylist()[0]['scene']
    goal=[-800,-1600,'z',700]
    verified=[]
    for tol,expected in [(0,[8,9,10]),(10,[9]),(20,[])]:
        options=valid_options(room,goal,tol)
        assert options==[[5,'+x',j] for j in expected]
        verified.append(dict(tolerance_mm=tol,feasible=options))
    action=dict(object=5,direction='+x',cm=9)
    after=apply_move(scene,room,action)
    assert scene['room_id']=='LivingRoom-27926'
    assert all(a==b for i,(a,b) in enumerate(zip(scene['objects'],after['objects'])) if i!=5)
    a,b=scene['objects'][5],after['objects'][5]
    assert {k for k in a if a[k]!=b[k]}=={'pos'}
    assert a['pos'][1:]==b['pos'][1:] and math.isclose(b['pos'][0]-a['pos'][0],0.09)
    for cm in range(7,12):
        edited=apply_move(scene,room,{**action,'cm':cm})
        _,boxes,_=pilot.read_scene(edited)[1]
        clear=not any(mini.conflict(mini.corridor(goal),o) for o in boxes)
        assert clear==(cm>=8)
        harm=sum(any(mini.conflict(o,mini.corridor(t)) for o in boxes) for t in room['protected'])
        assert harm==(2 if cm==11 else 0)
    return dict(room=scene['room_id'],target=goal,protected=len(room['protected']),
                decisions=verified,native_move_test=action,
                original_x_m=a['pos'][0],new_x_m=b['pos'][0])


def main():
    pilot.main()
    mini.generate()
    results={name:mini.score(OUT/(name+'.jsonl')) for name in ['no_move','target_only','optimum']}
    assert all(s['three_stratum_macro']==1.0 for s in results['optimum'].values())
    assert all(s['minimum_repairs']==0 for s in results['no_move'].values())
    keys=mini.by_id(OUT/'key.jsonl')
    queries=mini.by_id(OUT/'queries.jsonl')
    assert len(keys)==len(queries)==784
    assert len(mini.by_id(OUT/'rooms.jsonl'))==18
    for qid,task in queries.items():
        if task['error_mm']==0:
            continue
        exact=keys[qid[:-2]+'0']['actions']
        for i,d,c,h in keys[qid]['actions']:
            assert any(a[:3]==[i,d,c] and a[3]<=h for a in exact)
    with (ROOT/'cases.csv').open(encoding='utf-8') as fp:
        rows=list(csv.DictReader(fp))
    assert len({(r['val_row'],r['x_mm'],r['z_mm'],r['axis'],r['width_mm']) for r in rows})==392
    # Test missing and invalid answers without substituting labels.
    with tempfile.TemporaryDirectory(dir=OUT) as tmp:
        test=Path(tmp)/'test.jsonl'
        first=next(iter(keys))
        mini.dump(test,[dict(id=first,status='move',object=0,direction='+x',cm=999)])
        assert all(g['missing_invalid_or_target_not_fixed']==392 for g in mini.score(test).values())
    results['example']=worked_example()
    (ROOT/'verification.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
    print(json.dumps(results['example']))


if __name__=='__main__':
    main()
