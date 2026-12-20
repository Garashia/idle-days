/* The platform and the camera are rendered independently of the stored rig.
   Angles are set only from a deliberate drag, the step keys, or a reset. */
function setupLab(state,callbacks){
 const $=id=>document.getElementById(id),cv=$('field'),g=cv.getContext('2d');
 const lab=$('lab'),motor=$('motor'),J=Idle.joints;
 let selected=2,index=0,paused=false,elapsed=0,drag=null,then=0,kept=0;
 let scale=1,cx=0,cy=0,world=[],closed=false,frame=0,won=null;
 const names=J.map((item,i)=>{
   const btn=document.createElement('button');
   btn.innerHTML='<span>'+item[0]+'</span><b></b>';
   $('jointRows').appendChild(btn);
   btn.onclick=()=>{select(i);sync()};
   return btn
 });
 const tests=Idle.trials.map((t,i)=>{
   const btn=document.createElement('button');
   btn.onclick=()=>{index=i;kept=0;won=null;sync()};
   $('tests').appendChild(btn);return btn
 });
 const fmt=x=>x.toFixed(1)+'°';
 const edit=(i,x)=>{
   const s=state();
   if(!lab.open||s.receipt)return;
   const record=Idle.turn(s,i,x);
   if(record){
     drag=null;closed=true;lab.close();cancelAnimationFrame(frame);
     callbacks.lost(record);return
   }
   const n=Idle.angleTotal(s),trial=Idle.trials[index];
   if(n<trial.lo||n>trial.hi)kept=0;
   sync();callbacks.changed()
 };
 function select(i){
   selected=i;names.forEach((btn,k)=>{btn.classList.toggle('marked',k===i);btn.setAttribute('aria-pressed',k===i)});
   document.querySelectorAll('[data-add]').forEach(btn=>{
     btn.title=J[i][0]+'を '+btn.dataset.add+'° 回す';btn.setAttribute('aria-label',btn.title)
   })
 }
 function sync(){
   const s=state(),a=Idle.angleTotal(s),hue=a>=43?'#ff9191':a>=34?'#ffd16a':'#81ebd6',target=Idle.trials[index];
   $('degrees').textContent=fmt(a)+' / 45°';
   $('rule').style.color=hue;$('meter').style.background=hue;
   $('meter').style.transform='scaleX('+a/45+')';
   $('genLabel').textContent='第'+s.gen+'代　Lv.'+Idle.level(s);
   names.forEach((b,i)=>{b.lastChild.textContent=(s.angles[i]>0?'+':'')+fmt(s.angles[i]/10)});
   tests.forEach((b,i)=>{
     b.textContent=(s.medals&(1<<i)?'✓ ':'')+Idle.trials[i].name;
     b.setAttribute('aria-pressed',i===index);b.classList.toggle('marked',i===index)
   });
   $('zone').style.left=(target.lo/45*100)+'%';$('zone').style.width=((target.hi-target.lo)/45*100)+'%';
   $('aim').textContent='合計 '+target.lo+'〜'+target.hi+'° を３秒キープ';
   motor.textContent=paused?'足場を動かす':'足場を止める';motor.setAttribute('aria-pressed',!paused)
 }
 function drawDoll(bones){
   const ink='#151a37',yellow='#ffb52e',lit='#ffe889',skin='#ffd298';
   function at(j,draw){
     const b=bones[j];g.save();g.translate(b.start.x,b.start.y);g.rotate(b.a*Math.PI/180);draw(b.len);g.restore()
   }
   const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
   for(const i of [6,8]){
     at(i,n=>{rect(-13,-6,26,n+12,ink);rect(-9,0,18,n+4,'#44416a');rect(-9,6,5,n-3,'#6a6189')});
     at(i+1,n=>{
       rect(-12,-9,24,n+12,ink);rect(-8,-5,16,n+1,'#48446a');rect(-7,4,4,n-11,'#6e6395');
       const x=i===6?-19:-11;
       rect(x,n-13,30,19,ink);rect(x+4,n-9,22,8,yellow);rect(x+3,n-3,24,5,'#fff1ca')
     })
   }
   at(0,n=>{
     rect(-29,n+3,58,69,ink);rect(-33,n+12,66,44,ink);rect(-26,n+9,52,51,yellow);
     rect(-28,n+15,56,33,yellow);rect(-25,n+8,50,9,lit);rect(-26,-9,52,11,'#ea7130');
     rect(-24,-2,48,5,lit);rect(-2,-52,4,41,'#ffe892');rect(-14,-50,3,23,'#fff2c4');rect(11,-50,3,20,'#fff2c4');
     rect(-22,-21,44,11,'#e48632');rect(-22,-20,44,7,'#fc9e20')
   });
   for(const i of [2,4]){
     at(i,n=>{
       rect(-13,-9,26,n+18,ink);rect(-16,0,32,n-1,ink);rect(-12,2,24,n-2,yellow);
       rect(-10,-5,20,12,lit);rect(-12,3,5,n,lit)
     });
     at(i+1,n=>{
       rect(-10,n-6,20,16,ink);rect(-6,n-7,12,13,skin);
       rect(-13,-10,26,n+12,ink);rect(-15,-4,30,n,ink);rect(-11,-6,22,n,yellow);
       rect(-12,n-12,24,9,lit);rect(-12,n-15,24,4,'#df6f2b');rect(7,-6,5,n-12,'#fe8923')
     })
   }
   at(1,n=>{
     rect(-29,-17,58,20,ink);rect(-27,-15,54,16,'#d87230');
     Pixels.sprite(g,'face',-56,n-53,112,103)
   });
   for(const i of [...bones.keys()].filter(i=>i!==selected).concat(selected)){
     const b=bones[i],active=i===selected;
     const r=active?9:6.2;
     const x=b.end.x,y=b.end.y;
     g.beginPath();g.arc(x,y,r,0,Math.PI*2);
     g.fillStyle=active?'#ffd15f':'#6ee5d7';g.fill();
     g.strokeStyle=ink;g.lineWidth=2.2;g.stroke();
     g.fillStyle=ink;g.fillRect(x-2,y-2,4,4);
     if(active){g.beginPath();g.arc(x,y,r+4,0,Math.PI*2);g.strokeStyle='#fff7c3';g.lineWidth=2;g.stroke()}
   }
 }
 function paint(){
   const d=window.devicePixelRatio||1,W=cv.clientWidth,H=cv.clientHeight,dpr=Math.min(2,d);
   if(!W||!H)return;
   const ww=Math.round(W*dpr),hh=Math.round(H*dpr);
   if(cv.width!==ww||cv.height!==hh){cv.width=ww;cv.height=hh}
   const s=state(),t=elapsed,pl=Idle.platform(t,true);
   g.setTransform(dpr,0,0,dpr,0,0);g.imageSmoothingEnabled=false;
   scale=Math.min(W/307,H/355);cx=W/2;cy=H*.795;
   const f=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h))};
   const sky=g.createLinearGradient(0,0,0,H);
   ['#274073','#4e79aa','#fcb299','#3882aa','#163050','#141c36'].forEach((col,i)=>sky.addColorStop([0,.33,.535,.54,.78,1][i],col));
   f(0,0,W,H,sky);
   const z=Math.max(1,Math.round(scale*2.3));
   for(let i=0;i<44;i++){
     const x=W*((i*1.618)%1),y=H*.44*((i*1.432)%1);
     f(x,y,z,z,'#ffeac6');if(i%7===1){f(x-z,y,z*3,z,'#ffde94');f(x,y-z,z,z*3,'#ffe6be')}
   }
   Pixels.sprite(g,'moon',W*.7,H*.18,z*24,z*22);
   for(let i=0;i<7;i++){
     const x=(i*W*.247+W+Math.sin(t*.08)*13)%W,y=H*(.27+((i*37)%20)/100);
     for(let j=0;j<4;j++)f(x-j*5*z,y+j*2*z,(17+j*7)*z,2*z,j===3?'#c58e9c':'#fcd6b3')
   }
   for(let i=0;i<60;i++)f((i*104.29+38)%W,H*.55+(i*13%55)*H*.0038,(i*31%13+1)*z,z,'#a7d9e288');
   for(let i=0;i<2;i++)for(let x=0;x<W*.33;x+=z*4){
     const h=H*(.1+.09*Math.sin(3.3*x/W*4+i*.6))*(1-x/W*3);
     f(i?W-x:x,H*.56-h,5*z,h+H*.035,'#343c67');f(i?W-x:x,H*.59-h,1.4*z,2*z,'#ffe58a')
   }
   f(0,cy+24*scale,W,H,'#162440');f(0,cy+24*scale,W,5*scale,'#7e92b2');
   for(let j=0;j<24;j++)f(j*35*scale,cy+33*scale,20*scale,5*scale,'#0a1328');
   g.save();g.translate(cx,cy);g.scale(scale,scale);
   for(const x of [-60,60]){
     f(pl.x+x-11,pl.y+16,22,14,'#0b182b');f(pl.x+x-7,pl.y+19,14,7,'#8198b7')
   }
   f(pl.x-82,pl.y+4,164,19,'#0b122c');f(pl.x-78,pl.y+8,156,10,'#566487');
   f(pl.x-77,pl.y+8,154,4,'#a3fbdd');
   for(let x=-70;x<=70;x+=13)f(pl.x+x,pl.y+14,6,6,'#ffd56a');
   world=Idle.skeleton(s,pl);drawDoll(world);g.restore()
 }
 function run(ts){
   if(!lab.open||closed)return;
   const s=state(),dt=document.hidden?0:Math.min(.15,Math.max(0,(ts-then)/1000));then=ts;
   if(!paused)elapsed+=dt;
   const out=Idle.trial(s,index,kept,dt);
   kept=out.hold;
   if(out.gain){won=out;sync();callbacks.won(out)}
   const level='第'+s.gen+'代　Lv.'+Idle.level(s);
   if($('genLabel').textContent!==level)$('genLabel').textContent=level;
   $('hold').style.transform='scaleX('+(out.gain?1:kept/3)+')';
   const msg=s.timer>0?(won?'合格！ +'+won.gain+' EXP'+(won.first?'　才能 +1':'')+'　':'')+'次の試験まで '+Math.ceil(s.timer/1000)+'秒':
     (s.medals&(1<<index)?'再挑戦 +'+(15+10*index):'初回 +'+Idle.trials[index].xp)+' EXP　'+kept.toFixed(1)+' / 3.0 秒';
   if($('prize').textContent!==msg)$('prize').textContent=msg;
   paint();frame=requestAnimationFrame(run)
 }
 function local(ev){const r=cv.getBoundingClientRect();return {x:(ev.clientX-r.left-cx)/scale,y:(ev.clientY-r.top-cy)/scale}}
 cv.onpointerdown=e=>{
   if(e.button!==0||drag||!world.length)return;
   const p=local(e),s=state();
   let best=Math.max(20,17/scale),i=-1;
   world.forEach((b,j)=>{
     const d=Math.hypot(b.end.x-p.x,b.end.y-p.y);
     if(d<best){i=j;best=d}
   });
   if(i<0)return;
   select(i);cv.setPointerCapture(e.pointerId);
   const a=world[i].start,handle=world[i].end;
   // Freeze the basis for this gesture. A moving floor under an unmoving
   // pointer cannot rotate a joint. Track successive wrapped angle differences.
   drag={id:e.pointerId,i,start:a,x:handle.x-p.x,y:handle.y-p.y,angle:Math.atan2(handle.y-a.y,handle.x-a.x),value:s.angles[i]/10};
   e.preventDefault()
 };
 cv.onpointermove=e=>{
   if(!drag||e.pointerId!==drag.id)return;
   const p=local(e),a=drag.start,dx=p.x+drag.x-a.x,dy=p.y+drag.y-a.y;
   if(Math.hypot(dx,dy)<6)return;
   const next=Math.atan2(dy,dx),d=next-drag.angle;
   drag.value+=Math.atan2(Math.sin(d),Math.cos(d))*180/Math.PI;drag.angle=next;
   edit(drag.i,drag.value)
 };
 for(const k of ['pointercancel','pointerup','lostpointercapture'])cv.addEventListener(k,e=>{if(drag?.id===e.pointerId)drag=null});
 window.addEventListener('resize',()=>{drag=null});
 motor.onclick=()=>{paused=!paused;sync()};
 $('straight').onclick=()=>{drag=null;state().angles=Idle.zero();kept=0;sync();callbacks.changed()};
 const step=v=>{drag=null;edit(selected,state().angles[selected]/10+v)};
 document.querySelectorAll('[data-add]').forEach(btn=>btn.onclick=()=>step(+btn.dataset.add));
 lab.onkeydown=e=>{
   if(e.ctrlKey||e.metaKey||e.altKey)return;
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step((e.shiftKey?5:1)*(e.key==='ArrowRight'?1:-1))}
   if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();select((selected+J.length+(e.key==='ArrowDown'?1:-1))%J.length)}
 };
 $('leave').onclick=()=>lab.close();
 lab.onclose=()=>{drag=null;kept=0;cancelAnimationFrame(frame)};
 return ()=>{
   const s=state();index=[0,1,2].find(i=>!(s.medals&(1<<i)))??index;
   closed=false;won=null;kept=0;paused=s.settings.still;
   select(selected);sync();lab.showModal();lab.scrollTop=0;then=performance.now();paint();frame=requestAnimationFrame(run)
 }
}
