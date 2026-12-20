/* A short, joint-constrained fall for the outgoing body. These points
   are deliberately separate from the successor's pose and the scoring rig. */
function releaseDoll(rig,direction){
 const pts=[],links=[],edges=[];
 function point(p,r){
   pts.push({x:p.x,y:p.y,px:p.x,py:p.y,r});return pts.length-1
 }
 function link(i,j,d,soft=false){links.push([i,j,d,soft])}
 const pelvis=point(rig[0].start,15);
 for(let i=0;i<rig.length;i++){
   const b=rig[i];
   const start=i===0?pelvis:[2,4,6,8].includes(i)?point(b.start,10):edges[i-1][1];
   const end=point(b.end,[9,24,8,14,8,14,10,8,10,8][i]);
   edges.push([start,end]);link(start,end,Math.abs(b.len))
 }
 const neck=edges[0][1],head=edges[1][1];
 const frame=[pelvis,neck,...[2,4,6,8].map(i=>edges[i][0])];
 for(let i=0;i<frame.length;i++)for(let j=i+1;j<frame.length;j++){
   const p=pts[frame[i]],q=pts[frame[j]];
   link(frame[i],frame[j],Math.hypot(p.x-q.x,p.y-q.y))
 }
 link(pelvis,head,93,true);
 for(const i of [2,4,6,8])link(edges[i][0],edges[i+1][1],i<6?32:40,true);
 for(let i=0;i<pts.length;i++)for(let j=0;j<i;j++)link(i,j,pts[i].r+pts[j].r-2,true);
 pts[head].px-=direction*.94;pts[neck].px-=direction*.58;
 for(let i of [7,9])pts[edges[i][1]].px+=direction*.36;
 function step(){
   for(const p of pts){
     const x=p.x,y=p.y;
     p.x+=(p.x-p.px)*(p.y>=-p.r-.1?.53:.994);
     p.y+=(p.y-p.py)*.994+.083;
     p.px=x;p.py=y
   }
   for(let k=0;k<10;k++){
     for(const [i,j,rest,minimum] of links){
       const p=pts[i],q=pts[j],dx=q.x-p.x,dy=q.y-p.y,d=Math.sqrt(dx*dx+dy*dy)||.01;
       if(minimum&&d>rest)continue;
       const f=(1-rest/d)*.5;
       p.x+=dx*f;p.y+=dy*f;q.x-=dx*f;q.y-=dy*f
     }
     for(const p of pts){
       p.y=Math.min(p.y,-p.r);p.x=Math.max(-146+p.r,Math.min(146-p.r,p.x))
     }
   }
 }
 function bones(){
   return edges.map(([i,j],k)=>{
     const start=pts[i],end=pts[j];
     const a=Math.atan2(start.x-end.x,end.y-start.y)*180/Math.PI+(k<2?180:0);
     return {start,end,a}
   })
 }
 return {step,bones}
}
function makeStage(state,callbacks){
 const $=id=>document.getElementById(id);
 const stage=$('stage'),cv=$('field'),g=cv.getContext('2d'),screen=$('screen');
 const cache=document.createElement('canvas');
 const buttons=Array.from(document.querySelectorAll('[data-add]'));
 const fmt=n=>n.toFixed(1)+'°';
 const text=(node,str)=>{if(node.textContent!==str)node.textContent=str};
 const atRest={x:0,y:0,angle:0};
 let testing=false,paused=false,chosen=2,task=0,drag=null,held=0,reward='',elapsed=0;
 let cx=0,cy=0,scale=1,world=[],frame=0,last=0,stamp='',lost=null,spent=0,suppress=false;
 const joints=Idle.joints.map(([name],i)=>{
   const b=document.createElement('button');
   b.textContent=name;b.append(document.createElement('b'));
   b.onclick=()=>{select(i);paint()};$('joints').append(b);
   return b
 });
 const tests=Idle.trials.map((t,i)=>{
   const b=document.createElement('button');
   b.onclick=()=>{task=i;held=0;reward='';sync()};
   $('tests').append(b);return b
 });
 function select(i){
   chosen=i;
   joints.forEach((el,j)=>el.setAttribute('aria-pressed',i===j));
   buttons.forEach(el=>el.setAttribute('aria-label',Idle.joints[i][0]+'を '+el.dataset.add+'° 回す'))
 }
 function sync(){
   const s=state(),n=Idle.angleTotal(s),goal=Idle.trials[task];
   if(n<goal.lo||n>goal.hi)held=0;
   text($('degrees'),fmt(n)+' / 45°');
   $('meter').style.transform='scaleX('+n/45+')';
   $('zone').style.left=goal.lo/45*100+'%';$('zone').style.width=(goal.hi-goal.lo)/45*100+'%';
   text($('motor'),paused?'足場を動かす':'足場を止める');
   joints.forEach((el,i)=>text(el.lastChild,(s.angles[i]>0?'+':'')+fmt(s.angles[i]/10)));
   tests.forEach((el,i)=>{
     text(el,(s.medals&(1<<i)?'✓ ':'')+Idle.trials[i].name);
     el.setAttribute('aria-pressed',i===task)
   });updateGoal()
 }
 function updateGoal(){
   const s=state(),t=Idle.trials[task];
   text($('aim'),s.timer>0?reward+'次の試験まで '+Math.ceil(s.timer/1000)+'秒':
     t.lo+'〜'+t.hi+'° を3秒　'+held.toFixed(1)+' 秒　＋'+(s.medals&(1<<task)?15+10*task:t.xp)+' EXP');
   $('hold').firstChild.style.transform='scaleX('+(s.timer?1:held/3)+')'
 }
 function paint(bones){
   const W=stage.clientWidth,H=stage.clientHeight;
   if(!W||!H)return;
   const d=Math.min(2,window.devicePixelRatio||1);
   if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){
     cv.width=Math.round(W*d);cv.height=Math.round(H*d)
   }
   g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,H);
   const idle=screen.dataset.mode==='idle';
   const pl=testing?Idle.platform(elapsed):atRest;
   scale=Math.min(W/(testing?365:idle?285:296),H/(testing?287:idle?454:331),3.85);
   cx=W/2+pl.x*scale;cy=H/2+((testing?109:114)+pl.y)*scale;
   g.save();g.translate(cx,cy);g.scale(scale,scale);
   if(testing){
     g.fillStyle='#b2b2b2';g.fillRect(-76,0,152,6);
     g.fillStyle='#909090';g.fillRect(-76,6,152,1.5)
   }
   const s=state(),fast=!!(bones||drag?.moved),imageScale=fast?Math.min(1.85,scale*d):Math.max(2,Math.min(5.5,scale*d*1.6));
   const key=s.angles.join(',')+','+imageScale+','+fast;
   if(bones||stamp!==key){
     world=bones||Idle.skeleton(s,atRest);
     cache.width=Math.ceil(imageScale*340);cache.height=Math.ceil(imageScale*280);
     Figure.raster(cache.getContext('2d'),world,imageScale,170*imageScale,253*imageScale,fast);
     stamp=bones?'':key
   }
   Figure.drawShadow(g,world);
   g.imageSmoothingEnabled=true;g.imageSmoothingQuality=fast?'low':'high';
   g.drawImage(cache,-170,-253,cache.width/imageScale,cache.height/imageScale);
   if(testing||drag?.moved){
     const end=world[chosen].end,p=Figure.project(end.x,end.y);
     g.strokeStyle='#333';g.lineWidth=1.3/scale;
     g.beginPath();g.arc(p.x,p.y,Math.max(5,5/scale),0,2*Math.PI);g.stroke();
     g.restore();
     if(!testing){
       g.fillStyle='#292929';g.textAlign='center';g.font='14px monospace';
       g.fillText(fmt(Idle.angleTotal(s))+' / 45°',W/2,Math.min(H-14,cy+38))
     }
   }else g.restore()
 }
 function tick(now){
   const dt=document.hidden?0:Math.max(0,Math.min(.12,(now-last)/1000));last=now;
   if(lost){
     const to=Math.min(154,spent+dt*120);
     for(let j=Math.floor(spent);j<Math.floor(to);j++)lost.step();
     spent=to;
     if(spent>=154){lost=null;callbacks.report();return}
     paint(lost.bones())
   }else if(testing){
     if(!paused)elapsed+=dt;
     const out=Idle.trial(state(),task,held,dt);held=out.hold;
     if(out.gain){reward='合格　＋'+out.gain+' EXP　';sync();callbacks.won(out)}
     updateGoal();
     if(!paused)paint()
   }else return;
   frame=requestAnimationFrame(tick)
 }
 function stop(){
   cancelAnimationFrame(frame);drag=null;testing=false;held=0;lost=null
 }
 function show(test){
   stop();testing=test;
   if(testing){
     const s=state();
     paused=s.settings.still;elapsed=0;reward='';
     task=Idle.trials.findIndex((t,i)=>!(s.medals&(1<<i)));if(task<0)task=0;
     select(chosen);sync();$('lab').scrollTop=0;
     last=performance.now();frame=requestAnimationFrame(tick)
   }
   paint()
 }
 function edit(i,n){
   if(lost||state().receipt||callbacks.locked())return;
   const s=state();callbacks.before();
   const record=Idle.turn(s,i,n);
   if(record){
     stop();suppress=true;callbacks.died();
     if(s.settings.still){callbacks.report();return}
     lost=releaseDoll(Idle.skeleton({angles:record.values},atRest),Math.sign(record.values[i]));
     spent=0;last=performance.now();frame=requestAnimationFrame(tick);return
   }
   if(testing)sync();
   callbacks.changed();paint()
 }
 function turnBy(n){
   if(!testing)return;
   drag=null;edit(chosen,state().angles[chosen]/10+n)
 }
 buttons.forEach(el=>el.onclick=()=>turnBy(+el.dataset.add));
 $('zero').onclick=()=>{drag=null;state().angles=Idle.zero();held=0;sync();paint();callbacks.changed()};
 $('motor').onclick=()=>{paused=!paused;sync()};
 const coords=(e,x,y,k)=>{
   const rect=stage.getBoundingClientRect();
   return Figure.plane((e.clientX-rect.left-x)/k,(e.clientY-rect.top-y)/k)
 };
 stage.onpointerdown=e=>{
   if(e.button!==0||drag||lost||!world.length)return;
   suppress=false;
   if((!testing&&screen.dataset.mode!=='idle')||state().receipt||callbacks.locked())return;
   const p=coords(e,cx,cy,scale);
   let nearest=Math.max(19,15/scale),i=-1;
   world.forEach((q,j)=>{
     const d=Math.hypot(q.end.x-p.x,q.end.y-p.y);
     if(d<nearest){i=j;nearest=d}
   });
   if(i<0)return;
   const a=world[i].start,b=world[i].end;select(i);
   drag={i,id:e.pointerId,start:a,x:cx,y:cy,k:scale,dx:b.x-p.x,dy:b.y-p.y,px:e.clientX,py:e.clientY,
     angle:Math.atan2(b.y-a.y,b.x-a.x),value:state().angles[i]/10,moved:false};
   stage.setPointerCapture(e.pointerId);
   if(testing)paint()
 };
 stage.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId||lost)return;
   // The start frame stays fixed even if the platform moves during a drag.
   if(!drag.moved&&Math.hypot(e.clientX-drag.px,e.clientY-drag.py)<(e.pointerType==='touch'?6:3))return;
   const p=coords(e,drag.x,drag.y,drag.k);
   const x=p.x+drag.dx-drag.start.x,y=p.y+drag.dy-drag.start.y;
   if(Math.hypot(x,y)<5)return;
   const a=Math.atan2(y,x),d=a-drag.angle;
   drag.angle=a;drag.value+=Math.atan2(Math.sin(d),Math.cos(d))*180/Math.PI;
   drag.moved=true;suppress=true;edit(drag.i,drag.value)
 };
 for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,e=>{
   if(drag?.id===e.pointerId){const after=drag.moved;drag=null;if(after)paint()}
 });
 stage.onclick=e=>{
   if(e.detail&&suppress){suppress=false;return}
   if(!testing&&!lost)callbacks.toggle()
 };
 function key(e){
   if(!testing)return false;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight')turnBy((e.key==='ArrowLeft'?-1:1)*(e.shiftKey?5:1));
   else if(e.key==='ArrowUp'||e.key==='ArrowDown'){select((chosen+10+(e.key==='ArrowUp'?-1:1))%10);paint()}
   else return false;
   return true
 }
 new ResizeObserver(()=>{drag=null;if(!lost)paint()}).observe(stage);
 return {show,stop,key}
}
if(typeof module!=='undefined')module.exports={releaseDoll};
