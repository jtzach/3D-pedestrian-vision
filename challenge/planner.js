/* MoveLess. Finite edit and route search, shared by Node and the browser. */
'use strict';
const MoveLess = (() => {
  const size = m => m.toString(2).split('1').length-1;
  function geometry(s,world,mask) {
    const w=s.grid[0].length,h=s.grid.length, occ=new Uint8Array(w*h);
    s.grid.forEach((row,y)=>{for(let x=0;x<w;x++)occ[y*w+x]=+(row[x]==='#')});
    s.hidden.forEach(([x,y],i)=>{if(world&(1<<i))occ[y*w+x]=1});
    s.alternates?.forEach(([x,y],i)=>{if(!(world&(1<<i)))occ[y*w+x]=1});
    s.objects.forEach(([x,y])=>{occ[y*w+x]=1});
    // A bit denotes a completed translation. The same subset always produces
    // the same layout, even when several move orders can achieve it.
    function move(left,order) {
      if(!left)return order;
      for(let j=0;j<s.objects.length;j++) {
        if(!(left&(1<<j)))continue;
        const [x,y,dx,dy]=s.objects[j], from=y*w+x, to=(y+dy)*w+x+dx;
        const step=Math.sign(dy)*w+Math.sign(dx);
        if(!step||x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue;
        let free=true;
        for(let v=from+step;v!==to+step;v+=step)if(occ[v]){free=false;break}
        if(!free)continue;
        occ[from]=0;occ[to]=1;
        const answer=move(left^(1<<j),order.concat(j));
        if(answer)return answer;
        occ[from]=1;occ[to]=0;
      }
    }
    const order=move(mask,[]);
    if(!order)return null;
    return {occ,w,h,order};
  }
  function person([sx,sy,gx,gy,deadline,limit],g) {
    const {w,h,occ}=g,n=w*h,start=sy*w+sx,goal=gy*w+gx;
    if(occ[start]||occ[goal])return null;
    const dist=new Int16Array(n).fill(-1),q=[goal],step=[1,w,-1,-w];
    dist[goal]=0;
    for(let i=0;i<q.length;i++) {
      const u=q[i];
      for(const d of step){
        const p=u+d;
        if(p<0||p>=n||occ[p]||dist[p]!==-1||(Math.abs(d)===1&&Math.floor(p/w)!==Math.floor(u/w)))continue;
        dist[p]=dist[u]+1;q.push(p);
      }
    }
    if(dist[start]<0||dist[start]>deadline)return null;
    // Nodes are (cell, previous direction, turns). Waiting preserves heading.
    const cache=new Map(),scale=(limit+1)*5*n;
    function next(t,code) {
      const u=code%n,dir=Math.floor(code/n)%5,turns=Math.floor(code/(5*n));
      if(u===goal)return [code];
      if(t+dist[u]>deadline)return [];
      const key=t*scale+code;
      if(cache.has(key))return cache.get(key);
      const opts=[];
      for(let d=0;d<4;d++){
        const p=u+step[d];
        if(p<0||p>=n||(d===0&&u%w===w-1)||(d===2&&u%w===0)||dist[p]<0||dist[p]+t+1>deadline)continue;
        const diff=Math.abs(dir-d), r=turns+(dir===4?0:Math.min(diff,4-diff));
        if(r<=limit)opts.push(p+n*(d+5*r));
      }
      if(dist[u]+t+1<=deadline)opts.push(code);
      opts.sort((a,b)=>dist[a%n]-dist[b%n] || Math.floor(a/(5*n))-Math.floor(b/(5*n)));
      // Prune exactly: at least one individual continuation must hit the goal.
      const good=opts.filter(v=>v%n===goal||next(t+1,v).length);
      cache.set(key,good);
      return good;
    }
    const first=start+4*n;
    if(!next(0,first).length)return null;
    return {first,next,goal,scale};
  }
  function routes(s,g,independent=false) {
    if(!g)return null;
    const n=g.w*g.h, a=person(s.agents[0],g);
    if(!a)return null;
    const b=person(s.agents[1],g);
    if(!b||a.first%n===b.first%n||a.goal===b.goal)return null;
    const failed=new Set(),paths=[[],[]];
    function dfs(t,u,v) {
      const p=u%n,q=v%n,key=(t*a.scale+u)*b.scale+v;
      if(failed.has(key))return false;
      paths[0][t]=p;paths[1][t]=q;
      if(p===a.goal&&q===b.goal){paths[0].length=paths[1].length=t+1;return true}
      const bv=b.next(t,v);
      for(const r of a.next(t,u))for(const z of bv) {
        if(!independent && (r%n===z%n||(r%n===q&&z%n===p)))continue;
        if(dfs(t+1,r,z))return true;
      }
      failed.add(key);return false;
    }
    return dfs(0,a.first,b.first)?paths:null;
  }
  function conflict(paths) {
    if(!paths)return null;
    const [a,b]=paths;
    for(let i=1;i<a.length;i++){
      if(a[i]===b[i])return {t:i,cell:a[i],kind:'cell'};
      if(a[i]===b[i-1]&&a[i-1]===b[i])return {t:i,cell:a[i],other:b[i],kind:'swap'};
    }
    return null;
  }
  function cost(s,mask) {
    return s.objects.reduce((acc,[x,y,dx,dy],i)=>acc+((mask&(1<<i))?Math.abs(dx)+Math.abs(dy):0),0);
  }
  function solve(s,world,{all=false,independent=false}={}) {
    const masks=[];
    for(let m=0;m<2**s.objects.length;m++)if(size(m)<=s.budget)masks.push(m);
    masks.sort((a,b)=>size(a)-size(b)||cost(s,a)-cost(s,b)||a-b);
    const valid=[],opt=[];let first=null;
    for(const m of masks){
      const tied=first===null||(size(m)===size(first)&&cost(s,m)===cost(s,first));
      if(!all&&!tied)break;
      const g=geometry(s,world,m);
      if(!g||!routes(s,g,independent))continue;
      valid.push(m);
      if(first===null)first=m;
      if(tied)opt.push(m);
    }
    if(!opt.length)opt.push(-1);
    return {opt,valid};
  }
  // Belief = worlds that agree on all inspected binary cells.
  // Stop when their answer sets share an element (including -1).
  function policy(sets,k,order=null) {
    const memo=new Map();
    function tree(known=0,value=0) {
      const key=(known<<k)|value;
      if(memo.has(key))return memo.get(key);
      const worlds=sets.map((_,j)=>j).filter(j=>(j&known)===value);
      const shared=sets[worlds[0]].filter(a=>worlds.every(j=>sets[j].includes(a)));
      const counts=new Map();
      for(const j of worlds)for(const m of sets[j])counts.set(m,(counts.get(m)||0)+1);
      const out={worlds,shared,correct:Math.max(...counts.values()),expected:0,tests:[],best:[]};
      if(!shared.length){
        for(const i of order||Array.from({length:k},(_,i)=>i)){
          const bit=1<<i;if(known&bit)continue;
          const empty=tree(known|bit,value),occupied=tree(known|bit,value|bit);
          out.tests.push({i,expected:1+(empty.expected+occupied.expected)/2,
            one:empty.correct+occupied.correct,empty,occupied});
          if(order)break;
        }
        out.expected=Math.min(...out.tests.map(t=>t.expected));
        out.best=out.tests.filter(t=>t.expected===out.expected).map(t=>t.i);
      }
      memo.set(key,out);return out;
    }
    return tree;
  }
  return {routes,geometry,conflict,cost,solve,policy,size};
})();
if(typeof module!=='undefined')module.exports=MoveLess;
