/* Render actual solids from build.py using an orthographic camera.
   The paired images differ only by an appended measured section. */
const fs=require("node:fs"),path=require("node:path")
const {chromium}=require('playwright')
function draw(w,measured) {
 const cv=document.createElement("canvas")
 cv.width=1000;cv.height=measured?1130:800
 const g=cv.getContext("2d")
 const ink="#143731",teal="#077965",blue="#3965af",orange="#bf4d12",rust="#93445c"
 const rect=(x,y,W,H,c)=>{g.fillStyle=c;g.fillRect(x,y,W,H)}
 function label(s,x,y,size,c=ink,bold=550,align="left"){
   g.font=bold+" "+size+"px Arial";g.fillStyle=c;g.textAlign=align;g.fillText(s,x,y)
 }
 function poly(coords,fill,edge,width=1,close=true){
   g.beginPath();coords.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
   if(close)g.closePath()
   if(fill){g.fillStyle=fill;g.fill()}
   if(edge){g.lineWidth=width;g.strokeStyle=edge;g.stroke()}
 }
 const line=(a,b,c,width=1)=>poly([a,b],null,c,width,false)
 const mid=([a,b])=>(a+b)*.5
 const span=([a,b])=>b-a
 const [U,V,Y]=w.bounds, [u,v,y]=w.boxes[w.move]
 const ca=Math.cos(.46),sa=Math.sin(.46),ce=Math.cos(.88),se=Math.sin(.88)
 const proj=(x,z,h)=>[ca*x-sa*z,se*(sa*x+ca*z)-ce*h]
 const raw=[]
 for(const [a,b,c] of [[U,V,[0,-11]],...w.boxes]){
   for(const x of a)for(const z of b)for(const h of c)raw.push(proj(x,z,h))
 }
 const ext=[0,1].map(i=>[Math.min(...raw.map(p=>p[i])),Math.max(...raw.map(p=>p[i]))])
 const k=Math.min(908/span(ext[0]),555/span(ext[1]))
 const P=(x,z,h=0)=>proj(x,z,h).map((a,i)=>[500,340][i]+k*(a-mid(ext[i])))
 const plane=(a,b,h)=>[P(a[0],b[0],h),P(a[1],b[0],h),P(a[1],b[1],h),P(a[0],b[1],h)]
 function slab(a,b,c,pa){
    const l=plane(a,b,c[0]),t=plane(a,b,c[1])
    for(const i of [1,2])poly([l[i],l[i+1],t[i+1],t[i]],pa[i],pa[3],1.3)
    poly(t,pa[0],pa[3],1.3)
    line(t[2],t[3],"#ffffff96",1.3)
 }
 rect(0,0,1000,cv.height,"#f8f8f2")
 label("PANEL  "+w.id,30,39,22,ink,700)
 label("10 cm grid    /    50 cm bold",970,39,20,"#526961",500,"right")
 g.save();g.shadowColor="#182d2645";g.shadowBlur=22;g.shadowOffsetY=14
 poly(plane(U,V,-11),"#c9b297");g.restore()
 slab(U,V,[-11,0],["#f2eadc","#cab99e","#d9cbb4","#b5aa90"])
 for(let j=0;j<2;j++){
   let a=j?V:U,b=j?U:V
   for(let i=Math.ceil(a[0]/10)*10;i<a[1];i+=10){
    const pp=b.map(v=>j?P(v,i):P(i,v))
    line(...pp,i%50?"#cfbfaa":"#b3a68e",i%50?.73:1.55)
   }
 }
 function strip(l,fill,c){
   if(!l)return
   poly(plane(w.run,l,0),fill,c,2.4)
   g.setLineDash([12,6]);line(...w.run.map(x=>P(x,mid(l))),c,2);g.setLineDash([])
 }
 strip(w.guard,"#76abfa90",blue)
 strip(w.target,"#24bf978e",teal)
 // Subtle ground shadows and dotted plumb lines to hanging objects.
 for(const [a,b,c] of w.boxes)if(c[0]){
    g.setLineDash([4,5]);poly(plane(a,b,0),"#ab455913",rust,1.3)
    for(const i of [0,2])line(plane(a,b,0)[i],plane(a,b,c[0])[i],rust,1.15)
    g.setLineDash([])
 }
 const order=w.boxes.map((box,i)=>({box,i}))
 // Topological order on the separating planes, back to front.
 const before=([a,b,c],[d,e,f])=>a[1]<=d[0]||b[1]<=e[0]||c[1]<=f[0]
 while(order.length){
    let idx=order.findIndex(x=>!order.some(z=>before(z.box,x.box)&&!before(x.box,z.box)))
    const {box:[a,b,c],i}=order.splice(idx<0?0:idx,1)[0]
    if(c[0]===0){
      g.save();g.shadowColor="#30200f59";g.shadowBlur=10;g.shadowOffsetY=5
      poly(plane(a,b,0),"#967153");g.restore()
    }
    const palette=i===w.move?["#ff9654","#cf581e","#f1752e","#9f390a"]:
      c[0]?["#edacbc","#9b4055","#c46480","#853a51"]:
      ["#cddbd6","#68877f","#91aba2","#526d65"]
    slab(a,b,c,palette)
    if(c[0]){const pt=plane(a,b,c[1]);line(pt[0],pt[2],rust,1.3);line(pt[1],pt[3],rust,1.3)}
 }
 const origin=P(mid(u),mid(v),y[1]+1)
 function arrow(p,t){
    const dir=[-sa*w.sign,se*ca*w.sign]
    return p.map((a,i)=>a+t*dir[i]/Math.hypot(...dir))
 }
 const tip=arrow(origin,62),base=arrow(origin,44),dx=(tip[0]-base[0])*.65,dy=(tip[1]-base[1])*.65
 const head=[tip,[base[0]-dy,base[1]+dx],[base[0]+dy,base[1]-dx]]
 g.lineJoin="round";g.lineCap="round"
 line(origin,base,"white",11);poly(head,"white","white",6)
 line(origin,base,"#792b06",6);poly(head,"#792b06","#792b06",1)
 rect(26,635,948,1,"#d0d5cc")
 for(const [x,c,t] of [[30,"#21ad8a","Target · "+span(w.target)+" cm wide"],[296,w.guard?"#719fec":"#cddbd6",w.guard?"Protect · 120 cm high":"No second lane"],[576,"#ff883e","Slide"],[720,"#cc718b","Overhead light"]]){
    rect(x,662,20,20,c);label(t,x+30,679,20)
 }
 w.tests.forEach((t,i)=>{
   const x=30+480*i
   rect(x,709,458,64,"#e7ede7")
   label((i+1)+"   /   "+t.height+" cm high   ·   "+(t.error?"±"+t.error+" cm error":"exact placement"),x+17,748,21,ink,600)
 })
 if(measured){
    rect(0,800,1000,330,"#edf1ee")
    const side=measured==="side";
    label(side?"SECTION":"MEASURED SECTION   /   cm",30,842,20,ink,700)
    label("Along the lane, looking at all obstacles",30,870,18)
    const X=a=>45+(a-V[0])*430/span(V),Z=h=>1100-h*213/Y[1]
    for(const [a,b,c] of w.boxes){
       if(a[0]>=w.run[1]||a[1]<=w.run[0])continue
       const color=b===v?"#f37931":c[0]?"#c96985":"#9eb1aa"
       rect(X(b[0]),Z(c[1]),X(b[1])-X(b[0]),Z(c[0])-Z(c[1]),color)
    }
    for(const [l,c,h] of [[w.guard,blue,120],[w.target,teal,175]])if(l){
       poly([[X(l[0]),Z(0)],[X(l[0]),Z(h)],[X(l[1]),Z(h)],[X(l[1]),Z(0)]],c+"20",c,2.5)
       if(l===w.target&&!w.tests[1].error){
         g.setLineDash([6,3]);line([X(l[0]),Z(120)],[X(l[1]),Z(120)],c,2);g.setLineDash([])
       }
    }
    line([45,1100],[475,1100],ink,2)
    const x0=X(mid(v)),dir=w.sign
    const a=Z(y[1])-12
    line([x0,a],[x0+dir*39,a],orange,4)
    poly([[x0+dir*40,a],[x0+dir*30,a-6],[x0+dir*30,a+6]],orange)
    if(side)return cv.toDataURL("image/png").split(",")[1]
    const pair=a=>a.join(" to ")
    label("Across-lane coordinates increase to the right",510,842,20,ink,600)
    const hang=w.boxes.filter(([a,b,c])=>c[0]&&a[0]<w.run[1]&&a[1]>w.run[0])
    const rows=[["Target",pair(w.target),teal],["Protected",w.guard?pair(w.guard):"none",blue],
      ["Slider",pair(v)+(dir>0?"   (move right)":"   (move left)"),orange],
      ...hang.map(([,b,c])=>["Light",pair(b)+"   /   base "+c[0],rust])]
    rows.forEach(([t,val,c],i)=>{label(t,510,884+34*i,20,c,600);label(val,634,884+34*i,20,ink,500)})
    label("Other fixed solids never constrain these tests.",510,1100,19)
 }
 return cv.toDataURL("image/png").split(",")[1]
}
;(async()=>{
 const rooms=JSON.parse(fs.readFileSync(process.argv[2],"utf8")),out=process.argv[3]
 const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}),page=await browser.newPage()
 try{
   for(const w of Object.values(rooms))for(const m of (process.argv[4]==='--side-only'?['side']:[false,true,'side'])){
     const png=await page.evaluate(([src,w,m])=>eval("("+src+")")(w,m),[String(draw),w,m])
     fs.writeFileSync(path.join(out,w.id+(m==="side"?"-side":m?"-measured":"")+".png"),Buffer.from(png,'base64'))
   }
 }finally{await browser.close()}
})()
