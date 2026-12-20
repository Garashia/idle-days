/* A 10-DOF planar articulated body. Coordinates are relative joint angles
   in radians; lengths are in the same units as the mesh, time in seconds.
   The integrator runs at 120 Hz, independently of the canvas frame rate. */
const Duel=(()=>{
 'use strict';
 const G=typeof Idle==='undefined'?require('./game.js'):Idle;
 const {abs,min,max,sin,cos,PI,sqrt,hypot}=Math;
 const h=1/120,deg=180/PI,clamp=(x,l,u)=>min(u,max(l,x));
 const names={wind:'突風',hook:'ドラッグ',ball:'鉄球',jerk:'床の急ブレーキ'};
 const mass=[6,2.45,1,.95,1,.95,2.2,1.65,2.2,1.65];
 const k=[880000,200000,245000,108000,245000,108000,1650000,1040000,1650000,1040000];
 const c=[245000,32200,43500,16400,43500,16400,262000,105000,262000,105000];
 const inertia=[6600,780,520,190,520,190,1600,540,1600,540];
 const vec=()=>new Float64Array(10);
 const mat=()=>Array.from({length:10},vec);
 // Midpoint of the shoe contacts is fixed to the deck. Moving the deck
 // does not by itself change any local angle. Leg flex moves the pelvis.
 function pose(q){
   const rig=G.skeleton({angles:q.map(x=>x*10*deg)},{x:0,y:0,angle:0});
   const x=(rig[7].end.x+rig[9].end.x)*.5;
   for(const b of rig){b.start.x-=x;b.end.x-=x}
   return rig
 }
 const rest=pose(vec());
 function point(rig,i,t=1){
   const b=rig[i];
   return {x:b.start.x+(b.end.x-b.start.x)*t,y:b.start.y+(b.end.y-b.start.y)*t}
 }
 // Jacobian of an application point, including the reaction of the
 // supported legs. Multiplication by J^T converts point force into torque.
 function jac(rig,i,p){
   const x=vec(),y=vec();
   for(let j=6;j<10;j++){
     const a=rig[j].start,b=rig[j|1].end;
     x[j]=(b.y-a.y)*.5;y[j]=(a.x-b.x)*.5
   }
   for(let j=i;j>=0;j=G.joints[j][2]){
     const o=rig[j].start;x[j]+=o.y-p.y;y[j]+=p.x-o.x
   }
   return {x,y}
 }
 function velocity(j,v){
   let x=0,y=0;for(let i=0;i<10;i++){x+=j.x[i]*v[i];y+=j.y[i]*v[i]}
   return {x,y}
 }
 const reference=rest.map((b,i)=>jac(rest,i,point(rest,i,i===1?1:.53)));
 // LDL-like elimination on the symmetric positive definite mass matrix.
 function solve(a,b){
   for(let i=0;i<10;i++){
     const inv=1/a[i][i];
     for(let j=i+1;j<10;j++){
       const s=a[j][i]*inv;if(!s)continue;
       for(let n=i+1;n<10;n++)a[j][n]-=s*a[i][n];
       b[j]-=s*b[i]
     }
   }
   for(let i=9;i>=0;i--){
     for(let j=i+1;j<10;j++)b[i]-=a[i][j]*b[j];
     b[i]/=a[i][i]
   }
   return b
 }
 function dynamics(d,loads,accel=0){
   const {q,v,rig}=d,M=mat(),f=vec();
   // M = sum(m J^T J + rotational inertia). Gravity is balanced by
   // pretension at the rest pose. A sudden floor acceleration adds -m a.
   for(let i=0;i<10;i++){
     const m=mass[i],p=point(rig,i,i===1?1:.53),j=jac(rig,i,p);
     for(let a=0;a<10;a++){
       f[a]+=m*(590*(j.y[a]-reference[i].y[a])-accel*j.x[a]);
       for(let b=0;b<10;b++)M[a][b]+=m*(j.x[a]*j.x[b]+j.y[a]*j.y[b])
     }
     for(let a=i;a>=0;a=G.joints[a][2])for(let b=i;b>=0;b=G.joints[b][2])M[a][b]+=inertia[i]
   }
   for(const load of loads){
     const j=jac(rig,load.i,load.at||rig[load.i].end);
     for(let a=0;a<10;a++)f[a]+=load.x*j.x[a]+load.y*j.y[a]
   }
   // Soft sole constraints allow the knees to yield under a side load.
   for(let i of [7,9]){
     const p=rig[i].end,j=jac(rig,i,p),speed=velocity(j,v);
     const fx=(rest[i].end.x-p.x)*190-speed.x*8;
     for(let a=0;a<10;a++)f[a]+=fx*j.x[a]
   }
   const stiff=(d.bracing?3.95:1)*d.tone,damp=d.bracing?2.65:1;
   // Implicit joint springs and dampers for stability at hard impacts.
   for(let i=0;i<10;i++){
     const spring=stiff*k[i],drag=c[i]*damp;
     M[i][i]+=drag*h+spring*h*h;
     f[i]=(f[i]-spring*(q[i]+h*v[i])-drag*v[i])*h
   }
   const dv=solve(M,f);
   for(let i=0;i<10;i++){
     v[i]=clamp(v[i]+dv[i],-9,9);q[i]+=v[i]*h;
     d.values[i]=Math.round(q[i]*10*deg)||0
   }
   d.rig=pose(q);
   d.angle=d.values.reduce((n,x)=>n+abs(x),0)/10;
   d.peak=max(d.peak,d.angle)
 }
 const create=(index,skills=[0,0,0],seed=1)=>({
    index,seed:seed>>>0,frames:0,t:0,total:G.trials[index].waves*G.trials[index].period,
    q:vec(),v:vec(),rig:pose(vec()),values:G.zero(),angle:0,peak:0,
    guard:1,bracing:false,exhausted:false,holding:false,guardTime:1.44+.085*skills[2],
    tone:1+.012*skills[0],bonus:.032*skills[1],rests:0,
    dir:0,pressed:0,bias:0,grips:[],wave:0,cleared:0,events:[],history:[],
    deck:0,hit:0,elapsedHit:0,lastHit:null,stops:0,saved:0,streak:0,chain:0,status:'live',feedback:null,
    flash:0,fx:[],active:null
 });
 function random(d){
   d.seed=(Math.imul(1664525,d.seed)+1013904223)>>>0;
   return d.seed/4294967296
 }
 const typeList=['wind','hook','ball','jerk'];
 function choose(d){
   const n=d.wave;
   if(!d.index)return typeList[n];
   if(n===0)return d.index===1?'hook':'ball';
   const last=d.history[n-1];
   const unused=typeList.filter(t=>!d.history.includes(t));
   const pool=unused.length?unused:typeList.filter(t=>t!==last);
   if(d.grips.length&&pool.includes('hook'))return 'hook';
   if(d.guard<.3&&pool.includes('jerk')&&random(d)<.6)return 'jerk';
   return pool[Math.floor(random(d)*pool.length)]
 }
 function attack(d,type,dir,start,secondary=false){
   const adv=type==='ball'?.22:0;
   const warning=[1.52,1.2,.94][d.index]+d.bonus-adv;
   const dur=type==='wind'?1.4:type==='hook'?1.3:type==='jerk'?.81:1.1;
   const i=type==='hook'?(dir===1?5:3):type==='ball'?1:0;
   const target=point(rest,i);
   const event={type,i,dir,start,warning,dur,end:start+warning+dur,cut:false,secondary,
     strength:(1+.1*d.index)*(secondary?.77:1),x:target.x,y:target.y,
     force:0,age:0,body:null};
   if(type==='ball'){
     const speed=230+30*d.index;
     event.x=-dir*161;event.y=-207;
     event.body={x:event.x,y:event.y,vx:speed*dir,vy:-42,r:20,spin:0,hit:false,tapped:false}
   }
   d.events.push(event);return event
 }
 function schedule(d){
   const task=G.trials[d.index];
   if(d.wave>=task.waves||d.frames<Math.round(d.wave*task.period/h))return;
   const type=choose(d),gripped=d.grips.map(g=>g.i);
   let dir=random(d)<.5?-1:1;
   if(abs(d.bias)>.22)dir=Math.sign(d.bias);
   if(type==='hook'){
     if(gripped.some(i=>i===2||i===3))dir=1;
     else if(gripped.some(i=>i===4||i===5))dir=-1
   }
   if(!d.index)dir=[1,-1,-1,1][d.wave];
   d.events=[];d.history.push(type);d.wave++;
   d.active=attack(d,type,dir,d.t);
   if(d.index===2&&d.wave>=5&&(d.wave%2===1||d.wave===8)){
     const extra=['hook','ball'].includes(type)?'wind':(d.wave===5?'hook':'ball');
     attack(d,extra,-dir,d.t+.28,true)
   }
   d.bias*=.35
 }
 function cue(d,msg,x,y,good=true){
   d.feedback={msg,until:d.t+.8,good};
   d.fx.push({x,y,birth:d.t,good});d.flash++
 }
 function interrupt(d,e){
   if(d.status!=='live'||!d.events.includes(e)||d.t-e.start<.1||d.t>e.end||e.cut)return false;
   if(e.type==='ball'){
     const b=e.body;
     if(b.hit||b.tapped)return false;
     b.tapped=true;b.vx=-e.dir*318;b.vy=-205;
     cue(d,'打ち返した',b.x,b.y)
   }else if(e.type==='hook'){
     
     cue(d,'切断',e.x,e.y)
   }else return false;
   e.cut=true;d.stops++;
   if(e.age>=-.24){d.guard=min(1,d.guard+.32);d.feedback.msg+='　体力回復'}
   return true
 }
 function projectile(d,e,loads){
   const b=e.body;
   if(e.age<0&&!b.tapped)return;
   b.x+=b.vx*h;b.y+=b.vy*h;b.vy+=155*h;b.spin+=b.vx*h/20;
   if(b.hit||b.tapped)return;
   // Continuous flight at fixed substeps, circle-to-capsule contact.
   for(const i of [1,0,2,4,3,5]){
     const tip=d.rig[i].end,base=d.rig[i].start;
     const dx=tip.x-base.x,dy=tip.y-base.y;
     const t=i===1?1:clamp(((b.x-base.x)*dx+(b.y-base.y)*dy)/(dx*dx+dy*dy),0,1);
     const p=point(d.rig,i,t),ax=p.x-b.x,ay=p.y-b.y,r=hypot(ax,ay);
     if(r>b.r+(i===1?22:i===0?20:9))continue;
     const nx=ax/(r||1),ny=ay/(r||1),u=velocity(jac(d.rig,i,p),d.v);
     const closing=(b.vx-u.x)*nx+(b.vy-u.y)*ny;
     if(closing<=0)continue;
     const m=4.12*e.strength,impulse=1.52*closing/(1/m+1/9);
     loads.push({i,at:p,x:impulse*nx/h,y:impulse*ny/h});
     b.vx-=nx*impulse/m;b.vy-=ny*impulse/m+66;
     b.hit=true;d.hit++;d.lastHit=e;d.elapsedHit=d.t;
     cue(d,d.bracing?'受け止めた':'衝突',p.x,p.y,d.bracing);
     return
   }
 }
 function advance(d,input={}){
   if(d.status!=='live')return d.status;
   d.grips=input.grips||[];
   schedule(d);
   const {index,t}=d;
   d.dir=clamp(input.push||0,-1,1);
   d.pressed+=(d.dir-d.pressed)*min(1,h*14);
   d.bias+=(d.pressed-d.bias)*h*1.25;
   if(!input.brace&&d.guard>.21)d.exhausted=false;
   if(input.brace&&!d.holding)d.guard=max(0,d.guard-.075);
   d.holding=!!input.brace;
   d.bracing=d.holding&&d.guard>0&&!d.exhausted;
   d.guard=clamp(d.guard+h*(d.bracing?-1/d.guardTime:d.holding?0:.31),0,1);
   if(d.guard<=0)d.exhausted=true;
   d.fx=d.fx.filter(p=>d.t-p.birth<.53);
   const loads=[];
   let accel=0;
   d.deck=0;
   for(const e of d.events){
     const a=e.age=t-e.start-e.warning,s=e.dir;
     if(e.type==='ball'){projectile(d,e,loads);continue}
     if(e.cut)continue;
     const u=clamp(a/e.dur,0,1);
     const pulse=Math.min(1,u*(e.type==='hook'?2.55:3.3),(1-u)*4);
     const pow=e.strength;
     e.force=pulse;
     if(e.type==='hook'){
       const hand=d.rig[e.i].end,home=rest[e.i].end;
       const hover=clamp(-a/e.warning,0,1);
       e.x=home.x+s*(53+hover*42+pulse*49);
       e.y=home.y-24-hover*36-pulse*20;
       if(pulse>0){
         const fx=clamp((e.x-hand.x)*22,-1750,1750)*pulse*pow;
         loads.push({i:e.i,x:fx,y:(e.y-hand.y)*11*pulse*pow})
       }
     }
     if(e.type==='wind'&&pulse>0){
       const f=s*pulse*pow*2010;
       loads.push({i:0,x:.67*f,y:0},{i:1,x:.33*f,y:0})
     }
     if(e.type==='jerk'){
       // The platform moves at constant speed, then brakes. The return
       // coast is outside the attack. Only braking accelerates the support.
       const phase=clamp(a/.55,0,1);
       const speed=106;
       const before=clamp(a+.78,0,.78)*speed;
       const brake=speed*.55*(.5*phase+sin(PI*phase)/(2*PI));
       d.deck=s*(before+brake-57)*min(1,clamp((t-e.start)*2.3,0,1),clamp((e.end+.75-t)*2,0,1));
       accel-=s*speed*PI/(2*.55)*sin(PI*phase)*pow
     }
     if(a>0&&a<e.dur)d.lastHit=e
   }
   // Players pull in world space. Drag points are damped springs, not
   // direct angle edits or invulnerability. Two fingers can hold two limbs.
   for(const grip of d.grips){
     const i=grip.i,p=d.rig[i].end,u=velocity(jac(d.rig,i,p),d.v);
     const fx=(grip.x-p.x)*265-u.x*29,fy=(grip.y-p.y)*190-u.y*20;
     const cap=i>1&&i<6?3250:10100,limit=min(1,cap/(hypot(fx,fy)||1));
     loads.push({i,x:fx*limit,y:fy*limit})
   }
   const main=d.events.find(e=>!e.cut)||d.active,hand=main.type==='hook';
   if(abs(d.pressed)>.001){
     // A directional support only pushes. Before contact it moves the
     // centre of pressure slightly, yielding instead of folding the doll.
     const i=main.i,p=d.rig[i].end,u=velocity(jac(d.rig,i,p),d.v);
     const side=Math.sign(d.pressed),off=p.x-rest[i].end.x;
     const force=d.pressed*clamp(800-side*(off*76+u.x*11),0,hand?1960:5400);
     loads.push({i,x:force,y:0})
   }
   dynamics(d,loads,accel);
   d.frames++;d.t=d.frames*h;
   if(d.angle>G.limit){
     d.status='lost';return d.status
   }
   const cleared=min(G.trials[index].waves,Math.floor((d.t+.00001)/G.trials[index].period));
   if(cleared>d.cleared){
     d.cleared=cleared;
     if(d.cleared===G.trials[index].waves)d.status='won'
   }
   return d.status
 }
 return {create,advance,interrupt,point,pose,names,h,rest,attack,dynamics}
})();
if(typeof module!=='undefined')module.exports=Duel;
