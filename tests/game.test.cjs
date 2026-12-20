'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../game.js'),T=require('../story.js');
const clone=s=>G.decode(JSON.stringify(s));
test('joint local angles, not cumulative motion, determine a single succession',()=>{
 const s=G.newGame(0);G.tick(s,120000);
 for(let n=0;n<500;n++){
   assert.equal(G.turn(s,3,n%2===0?30:0),null);
   assert.equal(s.gen,1)
 }
 G.turn(s,3,30);G.turn(s,4,-15);
 assert.equal(G.angleTotal(s),45);
 assert.equal(s.gen,1);assert.equal(G.level(s),3);
 const r=G.turn(s,4,-15.1);
 assert.equal(r.angle,45.1);assert.equal(r.lv,3);assert.equal(r.which,4);
 assert.equal(G.level(s),1);assert.equal(s.peak,3);assert.equal(s.gen,2);
 assert.equal(s.life,0);assert.equal(s.total,120000);assert.equal(G.angleTotal(s),0);
 assert.equal(G.turn(s,4,80),null);assert.equal(s.gen,2);
 assert.equal(clone(s).archive[0].angle,45.1);assert.equal(s.receipt,true);
 assert.equal(G.next(s),false);s.receipt=false;assert.ok(G.next(s));
 assert.equal(G.rate(s),1.05)
});
test('platform translation and rotation are excluded, children do not double-count their parent',()=>{
 const s=G.newGame(0),old=G.skeleton(s,G.platform(0));let moved=0;
 for(let i=0;i<3600;i++){
   const p=G.platform(i/60);
   const nodes=G.skeleton(s,p);
   assert.ok(Math.abs(nodes[1].end.x-old[1].end.x-p.x)<1e-7);
   assert.ok(Math.abs(nodes[3].end.y-old[3].end.y-p.y)<1e-7);
   assert.equal(G.angleTotal(s),0);
   if(Math.abs(p.x)>60)moved++
 }
 assert.ok(moved>0);
 G.turn(s,0,-11);G.turn(s,2,20);G.turn(s,3,14);
 const expected=G.skeleton(s,{x:-912.3,y:217,angle:314});
 for(const [i,b] of expected.entries())assert.equal(b.a-b.base-b.rest,s.angles[i]/10);
 assert.equal(G.angleTotal(s),45);assert.equal(s.gen,1)
});
test('all ten independent joints can cross the boundary in both directions',()=>{
 for(let i=0;i<G.joints.length;i++)for(const sign of [1,-1]){
   const s=G.newGame(0);assert.equal(G.turn(s,i,sign*45),null);
   assert.equal(G.turn(s,i,sign*45.1).gen,1);assert.equal(s.gen,2)
 }
});
test('reloading and split time slices cannot credit the same period again',()=>{
 const s=G.newGame(0);G.change(s,1);
 G.tick(s,30000);assert.equal(s.stars,1);assert.ok(G.improve(s,1));
 assert.ok(!G.improve(s,1));const b=clone(s);
 for(let i=1;i<=2000;i++)G.tick(s,30000+i*29);
 G.tick(b,88000);assert.equal(b.xp,s.xp);assert.equal(G.mastery(b,1),7);
 assert.equal(G.tick(b,88000),null);assert.equal(G.tick(b,87000),null);
 const away=G.tick(s,10**9);assert.equal(away.ms,8*3600*1000);
 assert.equal(G.tick(clone(s),10**9),null);
 G.tick(s,2*10**9);G.tick(s,3*10**9);assert.equal(G.level(s),99);
 assert.ok(s.xp<=G.lvBase(99))
});
test('death preserves chapter, progress, learned skills, story unlocks and medals',()=>{
 const s=G.newGame(500);G.tick(s,140500);
 for(let i=0;i<8;i++)G.next(s);
 assert.equal(G.read(s).kind,'choice');assert.equal(G.next(s,7),false);
 G.next(s,2);G.next(s);G.next(s);G.next(s);assert.equal(s.chapter,1);
 G.improve(s,0);s.medals=3;const kept=clone(s);
 G.turn(s,0,90);s.receipt=false;
 for(const k of ['chapter','step','mode','log','votes','stars','skills','medals','bonus','work','peak'])assert.deepEqual(s[k],kept[k]);
 assert.equal(G.level(s),1);assert.ok(G.read(s).text)
});
test('challenge resets off target, pays once per hold, has a cooldown and repeat rewards',()=>{
 const s=G.newGame(0);G.turn(s,1,13);
 const a=G.trial(s,0,0,2.9);assert.equal(a.hold,2.9);
 G.turn(s,1,10);assert.equal(G.trial(s,0,a.hold,1).hold,0);
 G.turn(s,1,12);assert.equal(G.trial(s,0,2.9,.11).gain,55);
 assert.equal(s.medals,1);assert.equal(G.trial(s,0,3,1).gain,undefined);
 G.tick(s,8000);assert.equal(G.trial(s,0,3,0).gain,15);
 G.tick(s,16000);G.turn(s,1,36);assert.equal(G.trial(s,1,3,0).gain,90);
 G.tick(s,24000);G.turn(s,1,45);assert.equal(G.trial(s,2,3,0).gain,140);
 assert.equal(s.medals,7);assert.ok(!G.options(s).includes(3));G.turn(s,1,45.1);assert.ok(G.options(s).includes(3))
});
test('all 729 paths reach a complete ending, save points and inherited new game',()=>{
 const types=new Set();
 for(let n=0;n<729;n++){
   let s=G.newGame(0);G.tick(s,1000000);
   if(n===0){s.medals=7;G.turn(s,2,-46);s.receipt=false}
   for(let j=0;j<150;j++){
     const data=G.read(s);if(n%50===0)s=clone(s);
     if(data.kind==='end')break;
     if(data.kind==='line')assert.ok(data.text&&data.who);
     if(data.kind==='gate')assert.ok(data.ready);
     const pick=s.chapter<6?Math.floor(n/3**s.chapter)%3:(data.choices||[]).at(-1)?.[0];
     assert.ok(G.next(s,pick))
   }
   assert.equal(G.read(s).kind,'end');assert.equal(s.completed,1);types.add(s.route);
   const peak=s.peak;G.replay(s);assert.equal(s.peak,peak);assert.equal(s.chapter,0);assert.equal(s.round,2);clone(s)
 }
 assert.equal(types.size,T.ends.length)
});
test('gates wait for level and corrupted backups are refused',()=>{
 const s=G.newGame(0);for(let i=0;i<11;i++)G.next(s,0);
 assert.equal(G.read(s).kind,'gate');assert.equal(G.next(s),false);
 G.tick(s,5010);assert.equal(G.next(s).chapter,true);clone(s);
 for(const invalid of [{gen:0},{v:9},{log:[['x']]},{angles:[0]},{step:700},{archive:[{}]},{votes:[]},{route:'bad'},{stars:-1}]){
   assert.throws(()=>clone({...s,...invalid}))
 }
});

test('legacy saves retain growth, posture and generations but open the replacement story at its beginning',()=>{
 const s=G.newGame(0);G.tick(s,78000);G.improve(s,1);
 for(let k=0;k<11;k++)G.next(s,2);
 G.turn(s,2,46);s.receipt=false;G.turn(s,3,-15);
 s.medals=3;s.v=1;s.art=2;s.archive[0].cause='first edition';s.log[0][0]='first edition';
 const raw=JSON.stringify(s),v2=G.decode(raw);
 assert.equal(v2.v,2);assert.equal(v2.gen,2);assert.equal(v2.step,0);
 assert.deepEqual(v2.log,[]);assert.equal(v2.archive[0].angle,46);
 assert.ok(!JSON.stringify(v2).includes('first edition'));assert.equal(v2.angles[3],-150);
 for(const k of ['work','bonus','stars','skills','peak','timer','xp','settings','medals','mode','life','total'])assert.deepEqual(s[k],v2[k]);
 assert.deepEqual(clone(v2),v2)
});
test('the on-screen doll and the pointer use inverse transforms',()=>{
 const F=require('../figure.js');
 for(const n of [-45,-15,0,15,45]){
   const s=G.newGame(0);G.turn(s,0,n);
   for(const {end} of G.skeleton(s,G.platform(0))){
     const screen=F.project(end.x,end.y),p=F.plane(screen.x,screen.y);
     assert.ok(Math.hypot(p.x-end.x,p.y-end.y)<1e-7)
   }
 }
});
test('only the outgoing rig collapses, independent of the new generation',()=>{
 const {releaseDoll}=require('../stage.js');
 for(let joint=0;joint<10;joint++)for(const dir of [-1,1]){
   const s=G.newGame(0),r=G.turn(s,joint,dir*45.1);
   const rig=G.skeleton({angles:r.values},G.platform(0));
   const body=releaseDoll(rig,dir);
   for(let k=0;k<154;k++)body.step();
   const final=body.bones();
   for(const {start,end} of final)for(const p of [start,end]){
     assert.ok(Number.isFinite(p.x)&&p.y<=0&&Math.abs(p.x)<=146)
   }
   assert.ok(final[1].end.y>rig[1].end.y+20);
   assert.equal(s.gen,2);assert.equal(s.archive.length,1);assert.equal(G.angleTotal(s),0)
 }
});
