"""Post-hoc controls on the reading room. Run python -B controls.py."""
import itertools
from verify_profiles import (boxes, profile, intersects, images, LEVELS, WORLDS)

def l_rule(values, bits):
    """Room-specific baseline given complete geometry for this hypothesis."""
    a, b, x, y, d, slack = values
    cheap, other = 10+a//2, -40-a//2
    r = b//2
    def clear(p, q, dy):
        x1,y1=p
        x2,y2=q
        tube = (min(x1,x2)-r,min(y1,y2)-r,max(x1,x2)+r,max(y1,y2)+r)
        return not any(intersects(tube,box) for box in boxes(bits,dy))
    start=(x,y)
    end=(d,435)
    def one(dy):
        return any(clear(start,corner,dy) and clear(corner,end,dy)
                   for corner in [(x,435),(d,y)])
    return other if (not clear(start,start,cheap) or
                     (slack==0 and one(0) and not one(cheap))) else cheap

if __name__ == '__main__':
    views=images()[0]
    solved=0
    for p in itertools.product(*LEVELS):
        row=profile(p,views)
        for i in WORLDS:
            solved+=f"0,{l_rule(p,i)}" in row['optima'][i]
    print('Two-corner rule, complete geometry:',solved,'/ 3456')
    assert solved==3456
    print('start x, end x, width, coverage [initial, shelf, wing, cabinet]')
    for x,d in [(475,585),(490,575),(470,595),(470,575),(490,595)]:
        for w in [50,70]:
            result=profile((70,w,x,230,d,0),views)
            print(x,d,w,result['scores'])
            if x==475:
                assert result['scores']==([0,8,0,0] if w==50 else [0,0,8,0])
