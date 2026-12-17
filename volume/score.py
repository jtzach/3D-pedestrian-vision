"""Audit visual decisions and export the public, derived cross-sections."""
import sys, json, hashlib, collections
from pathlib import Path
from build import build
from verify import verify

ROOT=Path(__file__).parent
KEYS=['one','two']

def get(path):
    return json.loads((ROOT/path).read_text(encoding="utf-8"))

def audit(path):
    panels=build(path)
    truth=verify(path)
    assert truth=={k:[t['valid'] for t in w['tests']] for k,w in panels.items()}
    models=get('astra.json')
    hashes={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((ROOT/'panels').glob('*.png'))}
    assert set(hashes)=={c+x+'.png' for c in panels for x in ('','-side','-measured')}
    if (ROOT/'qwen.json').exists():
        q=get('qwen.json')
        assert len(q['results'])==16
        assert q['config']['template'].strip()==(ROOT/'task.txt').read_text(encoding='utf-8').strip()
        responses={'view':{},'measured':{}}
        for filename,res in q['results'].items():
            assert hashes[filename]==res['sha256']
            responses['measured' if '-' in filename else 'view'][filename[0]]=json.loads(res['content'])
        models['qwen3.5:2b']=responses
    cases={}
    for c,w in panels.items():
        _,span,height=w['boxes'][w['move']]
        # Orthographic projection along travel, excluding objects outside the strip length.
        lights=[[l,r,a,b] for (x,z),(l,r),(a,b) in w['boxes']
                if a>0 and z>w['run'][0] and x<w['run'][1]]
        sign=w['sign']
        tgt=w['target']
        guard=w['guard']
        lower=tgt[1]-span[0] if sign==1 else span[1]-tgt[0]
        upper=(guard[0]-span[1] if sign==1 else span[0]-guard[1]) if guard else None
        cases[c]=dict(row=w['row'],span=span,top=height[1],lights=lights,target=tgt,
                      guard=guard,sign=sign,low=lower,high=upper,tests=w['tests'])
        # Ensure the light/strip explanations account for every answer,
        # including every continuous placement interval, even for long slides.
        for t in w['tests']:
            blocked=any(a<t['height'] and l<tgt[1] and r>tgt[0] for l,r,a,b in lights)
            assert blocked==bool(t['blockers'])
            expected=[n for n in range(0,46,5) if not blocked and n-t['error']>=lower and
                      (upper is None or n+t['error']<=upper)]
            assert t['valid']==expected
    summary={}
    for model,runs in models.items():
        summary[model]={}
        for condition,answers in runs.items():
            totals=summary[model][condition]=[]
            assert set(answers)==set('ABCDEFGH' if model.startswith('qwen') else panels)
            for batch in ('ABCDEFGH','IJKLMNOP'):
                if batch[0] not in answers:
                    continue
                count=collections.Counter()
                for c in batch:
                    w=cases[c]
                    for i,test in enumerate(w['tests']):
                        a=answers[c][KEYS[i]]
                        if str(a).isdigit(): a=int(a)
                        opt=test['valid'][0] if test['valid'] else 'X'
                        if a==opt:
                            count['correct']+=1
                        elif a=='X':
                            count['false_rejection']+=1
                        elif a not in range(0,46,5):
                            count['invalid']+=1
                        elif test['blockers']:
                            count['overhead']+=1
                        elif a-test['error']<w['low']:
                            count['target']+=1
                        elif w['high'] is not None and a+test['error']>w['high']:
                            count['protected']+=1
                        else:
                            count['excess']+=1
                assert sum(count.values())==16
                totals.append(dict(count))
    return dict(cases=cases,models=models,scores=summary,sha256=hashes)

if __name__=='__main__':
    data=audit(Path(sys.argv[1]))
    print(json.dumps(data['scores'],indent=2))
    if '--export' in sys.argv:
        (ROOT/'evidence.js').write_text('window.moveLessVolume = '+json.dumps(data,ensure_ascii=False,indent=2)+';\n',encoding='utf-8')
    else:
        existing=(ROOT/'evidence.js').read_text(encoding='utf-8').split(' = ',1)[1]
        assert data==json.loads(existing.strip().removesuffix(';'))
