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

// The opponent and the player's hands use the rig's coordinate system.
// Red is a force coming from outside, black marks the player's contact.
function arenaLayer(g,d,scale,still,front){
 const {abs,cos,sin,min,max,PI}=Math;
 const red='#af301e',ink='#222',paper='#f6f6f4';
 const line=(x,y,X,Y,color,w=1.4,dash=[])=>{
   g.strokeStyle=color;g.lineWidth=w;g.setLineDash(dash);
   g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();g.setLineDash([])
 };
 const circle=(x,y,r,col,width=0)=>{
   g.beginPath();g.arc(x,y,r,0,2*PI);
   if(width){g.strokeStyle=col;g.lineWidth=width;g.stroke()}
   else{g.fillStyle=col;g.fill()}
 };
 const arrow=(x,y,sign,col,size=1)=>{
   g.save();g.translate(x,y);g.scale(sign*size,size);line(-20,0,14,0,col,3);line(4,-10,15,0,col,3);line(4,10,15,0,col,3);g.restore()
 };
 const map=p=>Figure.project(p.x,p.y);
 const ring=(x,y,r,t,col)=>{
   circle(x,y,r,'#ffffff80',1.3);g.strokeStyle=col;g.lineWidth=2;
   g.beginPath();g.arc(x,y,r,-PI*.5,PI*2*max(0,min(1,t))-PI*.5);g.stroke()
 };
 const origin=-d.deck;
 if(!front){
   g.fillStyle='#b1b1b1';g.fillRect(-78,0,156,7);
   g.fillStyle='#838383';g.fillRect(-78,7,156,1.7);
   for(let i=-5;i<6;i++)line(i*14,1,i*14-4,6,'#8d8d8d',1);
   if(d.bracing){
     for(const i of [7,9]){
       const p=map(d.rig[i].end);
       line(p.x-13,2,p.x+13,2,ink,4);line(p.x,-2,p.x,8,ink,1.6)
     }
   }
 }
 for(const e of d.events){
   if(d.t<e.start||d.t>=e.end)continue;
   const s=e.dir,t=e.age,ready=t<0,lead=1+t/e.warning;
   if(e.type==='wind'&&!front){
     const x=origin-s*161;
     ring(x,-150,23,lead,red);
     const phase=still?0:d.t*(ready?3:17);
     for(let j=0;j<4;j++){
       const a=j*PI/2+phase;
       g.beginPath();g.moveTo(x,-150);g.lineTo(x+cos(a)*18,-150+sin(a)*18);
       g.lineTo(x+cos(a+.65)*14,-150+sin(a+.65)*14);
       g.fillStyle=red;g.fill()
     }
     circle(x,-150,4,paper);
     const length=ready?52+lead*47:311;
     for(let j=0;j<16;j++){
       const z=(j*.613+(still?0:d.t*(ready?.8:1.7)))%1;
       const y=-205+(j*37%109),a=x+s*(27+length*z);
       line(a,y,a+s*min(23+j%14,length*(1-z)),y,ready?'#a936257a':'#ac3220bd',j%3===0?1.8:1)
     }
     arrow(x+54*s,-150,s,red,.9)
   }
   if(e.type==='jerk'&&!front){
     const x=origin;
     line(x-174,22,x+174,22,'#8e8e8e',1.6);
     for(let j=-10;j<=10;j++)line(x+j*17,24,x+j*17-5,28,'#999',1.4);
     const edge=x+144*s;
     line(edge,20,edge,-19,red,4);
     for(let j=0;j<3;j++)line(edge,-j*11+14,edge+12*s,-j*11+6,red,3);
     for(let j of [-55,55])circle(j,15,6,ink);
     arrow(s*105,-32,s,red);
     if(t>=0&&t<.5)line(-75,7,75,7,red,3)
   }
   if(!front)continue;
   if(e.type==='hook'&&!e.cut){
     const hand=map(d.rig[e.i].end),x=e.x,y=e.y;
     line(hand.x,hand.y,x,y,red,ready?1.5:2.4,ready?[4,4]:[]);
     circle(hand.x,hand.y,8,red,1.6);ring(x,y,25,lead,red);
     g.save();g.translate(x,y);g.scale(s,1);g.beginPath();
     g.moveTo(-3,-3);g.lineTo(1,30);g.lineTo(8,22);g.lineTo(18,38);g.lineTo(26,33);g.lineTo(16,18);g.lineTo(28,16);g.closePath();
     g.lineWidth=3;g.strokeStyle=red;g.stroke();g.fillStyle=ready?paper:red;g.fill();g.restore()
   }
   if(e.type==='ball'){
     const b=e.body,x=b.x,y=b.y;
     if(b.tapped&&abs(x)>193)continue;
     if(!b.hit&&!b.tapped){
       line(x+23*s,y,x+114*s,y,red,1.6,[4,4]);arrow(x+53*s,y,s,red,.8);ring(x,y,26,lead,red)
     }
     const gradient=g.createRadialGradient(x-8,y-10,2,x-3,y-4,24);
     gradient.addColorStop(0,'#969696');gradient.addColorStop(.6,'#404040');gradient.addColorStop(1,'#121212');
     circle(x,y,b.r,gradient);circle(x,y,b.r,b.tapped?paper:red,2.8);
     const a=b.spin;
     line(x+10*cos(a),y+10*sin(a),x-10*cos(a),y-10*sin(a),paper,1.5);
     line(x+10*sin(a),y-10*cos(a),x-10*sin(a),y+10*cos(a),paper,1.5)
   }
 }
 if(!front)return;
 if(d.pressed&&abs(d.pressed)>.06)arrow(-Math.sign(d.pressed)*78,-74,Math.sign(d.pressed),ink,.92);
 for(const grip of d.grips){
   const p=map(d.rig[grip.i].end),q=map(grip);
   line(p.x,p.y,q.x,q.y,ink,1.5);
   circle(q.x,q.y,3,ink);circle(p.x,p.y,9,ink,1.5)
 }
 for(const b of d.fx){
   const age=(d.t-b.birth)/.53;
   g.globalAlpha=max(0,1-age);
   circle(b.x,b.y,13+(still?0:age*45),b.good?ink:red,2.5);
   if(!still)for(let i=0;i<10;i++){
     const a=i*PI*.2,r=20+age*55;
     line(b.x+cos(a)*r,b.y+sin(a)*r,b.x+cos(a)*(r+9),b.y+sin(a)*(r+9),b.good?paper:red,2)
   }
   g.globalAlpha=1
 }
}

function makeStage(state,callbacks){
 const $=id=>document.getElementById(id);
 const stage=$('stage'),cv=$('field'),g=cv.getContext('2d'),screen=$('screen');
 const cache=document.createElement('canvas'),brush=cache.getContext('2d');
 const fmt=n=>n.toFixed(1)+'°',atRest={x:0,y:0,angle:0};
 const text=(id,str)=>{const el=$(id);if(el.textContent!==str)el.textContent=str};
 let cx=0,cy=0,scale=1,frame=0,last=0,stamp='',world=[],drag=null,lost=null,spent=0,suppress=false;
 let testing=false,paused=false,task=0,lastTask=-1,duel=null,accumulator=0,flash=0,panel='brief';
 const fingers=new Map(),pads=new Map(),keys=new Set();
 const choices=Idle.trials.map((t,i)=>{
   const b=document.createElement('button');b.onclick=()=>{task=i;plan();paint()};
   $('tests').append(b);return b
 });
 function clearInputs(){
   fingers.clear();pads.clear();keys.clear();
   for(const key of ['left','right','brace'])$(key).classList.remove('active')
 }
 function section(which){
   panel=which;
   for(const id of ['brief','paused','combat','cleared'])$(id).hidden=id!==which;
   $('overview').hidden=$('nav').hidden=['combat','paused'].includes(which);
   $('lab').scrollTop=0
 }
 function plan(){
   const t=Idle.trials[task],s=state(),beaten=!!(s.medals&(1<<task));
   choices.forEach((b,i)=>{
     b.textContent=(s.medals&(1<<i)?'✓ ':'')+Idle.trials[i].name;
     b.setAttribute('aria-pressed',task===i)
   });
   text('plan',t.waves+'波 / '+(t.period*t.waves)+'秒　'+(beaten?'再戦 ＋'+(30+task*20):'初回 ＋'+t.xp)+' EXP　最高 '+s.best[task]+'波');
   text('launch',['防衛開始','防衛開始　変則攻撃','防衛開始　同時攻撃'][task])
 }
 const target=d=>d.events.find(e=>Duel.target(d,e));
 function deflect(){
   if(!duel||paused)return;
   const e=target(duel);
   if(e&&Duel.interrupt(duel,e)){status();paint()}
 }
 function status(){
   const d=duel,t=Idle.trials[task];
   text('wave',t.name+'　'+d.wave+' / '+t.waves+'波');text('clock','残り '+Math.ceil(10*(d.total-d.t))/10+'秒');
   text('degrees',fmt(d.angle)+' / 45°');
   $('meter').style.transform='scaleX('+Math.min(1,d.angle/45)+')';
   $('combat').classList.toggle('risk',d.angle>=33);
   const object=target(d),load=d.events.find(e=>e!==object&&Duel.live(d,e));
   const first=object||load;
   const dir=e=>e.dir<0?' ←':' →';
   const item=object?.type==='hook'?'カーソル':'鉄球';
   const side=load?.dir>0?'左へ':'右へ';
   const useBrace=load?.type==='jerk'&&(d.bracing||(!d.exhausted&&d.guard>=.35));
   let threat='',tip='ボタンを離して体力を回復';
   if(Duel.recoil(d)){
     threat='鉄球の衝撃';
     tip=d.bracing?'そのまま押し続ける':d.exhausted?'矢印で支える':'すぐに「踏ん張る」を長押し'
   }else if(first){
     if(object)threat=item+(load?' ＋ ':dir(object));
     if(load)threat+=Duel.names[load.type]+dir(load);
     if(first.age<0)threat+='　'+(Math.ceil(-first.age*10)/10).toFixed(1)+'秒後';
     if(object&&load)tip='弾く → 「'+(useBrace?'踏ん張る':side)+'」を長押し';
     else if(object)tip='「弾く」か'+item+'をタップ';
     else if(useBrace)tip=d.ready?'そのまま押し続ける':'「踏ん張る」を長押し';
     else tip='「'+side+'」を長押し'+(d.exhausted?'　体力切れ':'')
   }else{
     const rest=Math.max(0,d.wave*t.period-d.t);
     threat=(d.wave<t.waves?'次の波まで ':'終了まで ')+rest.toFixed(1)+'秒';
     if(d.feedback&&d.t<d.feedback.until)tip=d.feedback.msg
   }
   $('deflect').disabled=!object;
   text('threat',threat);
   text('advice',tip);
   text('stance',d.ready?'構え中':d.bracing?'踏ん張り中':'踏ん張る');
   text('powerText',d.exhausted&&d.holding&&!d.ready?'離して回復':'体力 '+Math.round(d.guard*100)+'%');
   $('power').style.transform='scaleX('+d.guard+')';
   $('brace').classList.toggle('empty',d.exhausted);
   $('brace').classList.toggle('active',d.bracing||d.ready);
   $('left').classList.toggle('active',d.dir<0);$('right').classList.toggle('active',d.dir>0);
   if(flash!==d.flash){flash=d.flash;callbacks.signal(d.feedback.good?715:141)}
 }
 function paint(bones){
   const W=stage.clientWidth,H=stage.clientHeight;
   if(!W||!H)return;
   const d=Math.min(2,window.devicePixelRatio||1);
   if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){
     cv.width=Math.round(W*d);cv.height=Math.round(H*d)
   }
   g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,H);
   const idle=screen.dataset.mode==='idle',battle=testing&&duel;
   scale=Math.min(W/(battle?403:idle?285:296),H/(battle?330:idle?454:331),3.85);
   cx=W/2+(battle?Duel.camera(duel):0)*scale;cy=H/2+(battle?105:114)*scale;
   g.save();g.translate(cx,cy);g.scale(scale,scale);
   const s=state(),fast=!!(bones||drag?.moved||battle);
   if(battle)arenaLayer(g,duel,scale,s.settings.still,false);
   const imageScale=fast?Math.min(1.68,scale*d):Math.max(2,Math.min(5.5,scale*d*1.6));
   const key=(battle?duel.values:s.angles).join(',')+','+imageScale+','+fast+','+!!battle;
   if(bones||stamp!==key){
     world=bones||(battle?duel.rig:Idle.skeleton(s,atRest));
     const w=Math.ceil(imageScale*340),h=Math.ceil(imageScale*280);
     if(cache.width!==w||cache.height!==h){cache.width=w;cache.height=h}
     Figure.raster(brush,world,imageScale,170*imageScale,253*imageScale,fast);
     stamp=bones?'':key
   }
   Figure.drawShadow(g,world);
   g.imageSmoothingEnabled=true;g.imageSmoothingQuality=fast?'low':'high';
   g.drawImage(cache,-170,-253,cache.width/imageScale,cache.height/imageScale);
   if(battle)arenaLayer(g,duel,scale,s.settings.still,true);
   if(drag?.moved){
     const end=world[drag.i].end,p=Figure.project(end.x,end.y);
     g.strokeStyle='#333';g.lineWidth=1.3/scale;g.beginPath();g.arc(p.x,p.y,Math.max(5,5/scale),0,2*Math.PI);g.stroke()
   }
   g.restore();
   if(battle){
     const threats=duel.events.filter(e=>Duel.live(duel,e)),e=threats[0];
     const y=Math.max(24,cy-259*scale),x=W/2;
     if(e){
       g.textAlign='center';g.fillStyle='#92230f';g.font='bold '+Math.min(17,Math.max(13,W*.035))+'px system-ui';
       const label={wind:'「換気します」',hook:'「この手、借ります」',ball:'「荷物です」',jerk:'「急停車します」'};
       g.fillText(threats.length>1?'「両方どうぞ」':label[e.type],x,y);
     }
     if(duel.bracing||fingers.size){
       g.font='bold 13px system-ui';g.fillStyle='#222';g.textAlign='center';
       g.fillText(duel.bracing?'踏ん張り中':fingers.size+' 点で支持',x,Math.min(H-6,cy+48*scale))
     }
   }
   if(drag?.moved){
     g.fillStyle='#292929';g.textAlign='center';g.font='14px monospace';
     g.fillText(fmt(Idle.angleTotal(s))+' / 45°',W/2,Math.min(H-14,cy+38))
   }
 }
 function stop(){
   cancelAnimationFrame(frame);clearInputs();drag=null;testing=false;duel=null;lost=null;paused=false;accumulator=0
 }
 function show(test){
   stop();testing=test;
   if(testing){
     task=lastTask>=0?lastTask:Idle.trials.findIndex((t,i)=>!(state().medals&(1<<i)));
     if(task<0)task=0;
     section('brief');plan()
   }
   paint()
 }
 function start(){
   if(!testing||state().receipt||callbacks.locked())return;
   clearInputs();accumulator=0;flash=0;paused=false;lastTask=task;
   duel=Duel.create(task,state().skills,Math.floor(Math.random()*4294967296));
   section('combat');Duel.advance(duel);status();paint();callbacks.signal(501);
   last=performance.now();frame=requestAnimationFrame(tick)
 }
 function pause(){
   if(!duel||paused)return;
   paused=true;cancelAnimationFrame(frame);clearInputs();section('paused');paint()
 }
 function resume(){
   if(!duel||!paused)return;
   section('combat');clearInputs();paused=false;last=performance.now();paint();frame=requestAnimationFrame(tick)
 }
 function victory(){
   const d=duel,s=state();
   callbacks.before();const out=Idle.result(s,d.index,d.cleared);
   if(!out)return;
   s.angles=Idle.zero();clearInputs();duel=null;
   section('cleared');
   $('cleared').innerHTML='<h2>防衛成功　'+Idle.trials[d.index].name+'</h2>'+
    '<p>'+d.wave+'波を阻止　最大 '+fmt(d.peak)+'　撃退 '+d.stops+'回</p>'+
    '<p>＋'+out.gain+' EXP　'+(out.first?'初回合格　強化点 ＋1':'')+'</p>'+
    '<div class="controls"><button id="againTest">もう一度</button><button id="otherTest" class="primary">'+(d.index===2?'試験を選ぶ':'次の難度へ')+'</button></div>';
   $('againTest').onclick=start;
   $('otherTest').onclick=()=>{task=(d.index+1)%3;section('brief');plan()};
   paint();callbacks.won(out)
 }
 function collapse(record,bones){
   stop();suppress=true;callbacks.died();
   if(state().settings.still){callbacks.report();return}
   lost=releaseDoll(bones,Math.sign(record.values[record.which])||1);
   spent=0;last=performance.now();frame=requestAnimationFrame(tick)
 }
 function lose(){
   const d=duel,s=state();
   callbacks.before();Idle.result(s,d.index,d.cleared);
   const i=d.values.reduce((best,n,j)=>Math.abs(n)>Math.abs(d.values[best])?j:best,0);
   const pressure=d.events.filter(e=>!e.cut&&e.age>=0&&e.age<e.dur+.15).map(e=>Duel.names[e.type]);
   const label=pressure.length?pressure.join('と'):'支え過ぎ';
   const why=label+'　／　第'+d.wave+'波　'+d.t.toFixed(1)+'秒';
   const r=Idle.measure(s,d.values,i,why);
   if(r)collapse(r,d.rig)
 }
 const has=(name)=>Array.from(pads.values()).includes(name)||keys.has(name);
 function tick(now){
   const dt=document.hidden?0:Math.min(.115,Math.max(0,(now-last)/1000));last=now;
   if(lost){
     const to=Math.min(154,spent+dt*120);
     for(let j=Math.floor(spent);j<Math.floor(to);j++)lost.step();
     spent=to;
     if(spent>=154){lost=null;callbacks.report();return}
     paint(lost.bones())
   }else if(duel&&!paused){
     const input={grips:Array.from(fingers.values()),push:Number(has('right'))-Number(has('left')),brace:has('brace')};
     accumulator+=dt;
     let cost;
     while(accumulator>=(cost=Duel.stepTime(duel))){
       accumulator-=cost;
       const verdict=Duel.advance(duel,input);
       if(verdict==='lost'){lose();return}
       if(verdict==='won'){victory();return}
     }
     status();paint()
   }else return;
   frame=requestAnimationFrame(tick)
 }

 $('launch').onclick=start;$('pause').onclick=pause;$('continue').onclick=resume;
 $('abort').onclick=()=>show(true);
 $('deflect').onpointerdown=e=>{if(e.button===0){e.preventDefault();deflect()}};
 $('deflect').onclick=e=>{if(e.detail===0)deflect()};
 $('deflect').oncontextmenu=e=>e.preventDefault();
 for(const id of ['left','right','brace']){
   const el=$(id);
   el.onpointerdown=e=>{
     if(!duel||paused||e.button!==0)return;
     e.preventDefault();el.setPointerCapture(e.pointerId);pads.set(e.pointerId,id)
   };
   for(const t of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(t,e=>pads.delete(e.pointerId));
   el.oncontextmenu=e=>e.preventDefault()
 }
 const coords=(e,x,y,k)=>{
   const rect=stage.getBoundingClientRect();
   return {x:(e.clientX-rect.left-x)/k,y:(e.clientY-rect.top-y)/k}
 };
 function grab(e){
   if(paused||!duel)return;
   const r=coords(e,cx,cy,scale);
   if(duel.events.some(e=>Duel.hitTest(duel,e,r,scale))){deflect();return}
   if(fingers.size>=2)return;
   const p=Figure.plane(r.x,r.y);
   let best=Math.max(34,26/scale),i=-1;
   duel.rig.forEach((b,j)=>{
     const d=Math.hypot(p.x-b.end.x,p.y-b.end.y);
     if(d<best){i=j;best=d}
   });
   if(i<0&&Math.abs(p.x-duel.rig[0].start.x)<38&&p.y<-73&&p.y>-187)i=0;
   if(i<0)return;
   const handle=duel.rig[i].end;
   // Deck-local handles keep a motionless finger from turning into a
   // second external shove while the support travels across the screen.
   fingers.set(e.pointerId,{i,x:handle.x,y:handle.y,px:e.clientX,py:e.clientY,startX:handle.x,startY:handle.y});
   stage.setPointerCapture(e.pointerId)
 }
 stage.onpointerdown=e=>{
   if(e.button!==0||lost||!world.length)return;
   suppress=false;
   if(testing){e.preventDefault();grab(e);return}
   if(drag||screen.dataset.mode!=='idle'||state().receipt||callbacks.locked())return;
   const r=coords(e,cx,cy,scale),p=Figure.plane(r.x,r.y);
   let nearest=Math.max(19,15/scale),i=-1;
   world.forEach((q,j)=>{
     const d=Math.hypot(q.end.x-p.x,q.end.y-p.y);
     if(d<nearest){i=j;nearest=d}
   });
   if(i<0)return;
   const a=world[i].start,b=world[i].end;
   drag={i,id:e.pointerId,start:a,x:cx,y:cy,k:scale,dx:b.x-p.x,dy:b.y-p.y,px:e.clientX,py:e.clientY,
     angle:Math.atan2(b.y-a.y,b.x-a.x),value:state().angles[i]/10,moved:false};
   stage.setPointerCapture(e.pointerId)
 };
 stage.onpointermove=e=>{
   const hand=fingers.get(e.pointerId);
   if(hand){
     const offset=Figure.plane((e.clientX-hand.px)/scale,(e.clientY-hand.py)/scale);
     hand.x=hand.startX+offset.x;hand.y=hand.startY+offset.y;return
   }
   if(!drag||drag.id!==e.pointerId||lost)return;
   if(!drag.moved&&Math.hypot(e.clientX-drag.px,e.clientY-drag.py)<(e.pointerType==='touch'?6:3))return;
   const r=coords(e,drag.x,drag.y,drag.k),p=Figure.plane(r.x,r.y);
   const x=p.x+drag.dx-drag.start.x,y=p.y+drag.dy-drag.start.y;
   if(Math.hypot(x,y)<5)return;
   const a=Math.atan2(y,x),delta=a-drag.angle;
   drag.angle=a;drag.value+=Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI;
   drag.moved=true;suppress=true;callbacks.before();
   const rec=Idle.turn(state(),drag.i,drag.value);
   if(rec){collapse(rec,Idle.skeleton({angles:rec.values},atRest));return}
   callbacks.changed();paint()
 };
 for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,e=>{
   fingers.delete(e.pointerId);
   if(drag?.id===e.pointerId){const after=drag.moved;drag=null;if(after)paint()}
 });
 stage.oncontextmenu=e=>e.preventDefault();
 stage.onclick=e=>{
   if(e.detail&&suppress){suppress=false;return}
   if(!testing&&!lost)callbacks.toggle()
 };
 const binding={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'brace'};
 function key(e){
   if(!testing)return false;
   if(!duel){
     if(e.code==='Space'&&panel==='brief'&&!e.repeat&&e.target===document.body){start();return true}
     return false
   }
   if(e.code==='Escape'||e.code==='KeyP'){
     if(!e.repeat){if(paused)resume();else pause()}
     return true
   }
   if(paused)return !['Enter','Space','Tab'].includes(e.code);
   if(binding[e.code]){if(!e.repeat)keys.add(binding[e.code]);return true}
   if(e.code==='KeyF'){
     if(!e.repeat)deflect();
     return true
   }
   if(e.code==='Enter'&&(e.target===$('pause')||e.target===$('deflect')))return false;
   return ['KeyL','KeyT','Enter'].includes(e.code)
 }
 document.addEventListener('keyup',e=>keys.delete(binding[e.code]));
 window.addEventListener('blur',()=>{clearInputs();pause()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 new ResizeObserver(()=>{drag=null;if(!lost)paint()}).observe(stage);
 return {show,stop,key}
}
if(typeof module!=='undefined')module.exports={releaseDoll};
