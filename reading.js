/* Original synthetic reading room. No scan data. Positive y points down. */
(function(host){
const reading={
  bounds:[0,0,800,480],item:'chair',offset:[0,0],
  target:[[50,150],[750,150],70],guard:[[490,230],[630,435],60],
  boxes:{
    panel:[50,0,300,75],console:[415,0,665,60],chair:[535,140,595,190],
    table:[100,240,290,400],shelf:[315,340,530,465],desk:[675,245,785,445],
    wing:[615,190,720,245]
  },
  patches:[{name:'shelf',label:'Low shelf',index:2,cut:445},
    {name:'wing',label:'Desk wing',index:0,cut:680},
    {name:'console',label:'Wall cabinet',index:2,cut:540}]
};
if(typeof module!=='undefined')module.exports=reading;else host.reading=reading;
})(globalThis);
