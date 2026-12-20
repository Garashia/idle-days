'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../game.js'),D=require('../duel.js');
function run(index,mode,seed=1){
 const d=D.create(index,[0,0,0],seed);
 while(d.status==='live'&&d.t<d.total+.1){
   const input={};
   if(mode==='always')input.brace=true;
   if(mode==='left')input.push=-1;
   if(mode==='respond'||mode==='drag'){
     for(const e of d.events)if(e.age>=-.18&&['ball','hook'].includes(e.type)){
       const ok=D.interrupt(d,e);
       if(ok)assert.equal(D.interrupt(d,e),false)
     }
     const e=d.events.find(e=>!e.cut);
     if(e&&e.age>-.6&&e.age<1.42){
       if(mode==='drag')input.grips=[{...D.rest[0].end,i:0}];
       else input.push=-e.dir;
       if(e.type==='jerk'&&e.age>=-.04&&e.age<.85)input.brace=true
     }
   }
   D.advance(d,input)
 }
 return d
}
test('no unattended wins, steering one way or holding brace forever loses',()=>{
 for(const i of [0,1,2])for(const mode of ['none','always','left']){
   const d=run(i,mode);
   assert.equal(d.status,'lost');assert.ok(d.angle>45);assert.ok(d.t<d.total)
 }
});
test('all three rounds can be defended by hand or by timed counterforce',()=>{
 for(const i of [0,1,2])for(const mode of ['respond','drag']){
   const d=run(i,mode,95831);
   assert.equal(d.status,'won');assert.equal(d.t,d.total);assert.ok(d.peak<=45);
   assert.ok(d.stops>=2);assert.equal(d.cleared,G.trials[i].waves);
   assert.equal(new Set(d.history).size,4);
   if(i===2)assert.equal(d.events.length,2)
 }
});
test('spring forces and contact points matter, and the pose returns when released',()=>{
 const d=D.create(0),arm=D.create(0);
 for(let i=0;i<70;i++){
   D.dynamics(d,[{i:1,x:880,y:0}]);D.dynamics(arm,[{i:3,x:880,y:0}])
 }
 assert.ok(d.angle>0&&arm.angle>0);
 assert.ok(Math.abs(arm.q[3])>Math.abs(d.q[3]));
 for(let i=0;i<900;i++)D.dynamics(arm,[]);
 assert.equal(arm.angle,0);
 const flat=D.create(0);
 for(let i=0;i<900;i++){flat.deck+=.3;D.dynamics(flat,[],0)}
 assert.equal(flat.angle,0)
});
test('the opponent avoids the held wrist, the strike can be severed',()=>{
 const d=D.create(1),hand={i:5,...D.rest[5].end};
 D.advance(d,{grips:[hand]});assert.equal(d.active.i,3);
 for(let i=0;i<116;i++)D.advance(d);
 assert.ok(D.interrupt(d,d.active));
 for(let i=0;i<206;i++)D.advance(d);
 assert.equal(d.angle,0);assert.equal(d.stops,1)
});
test('a projectile physically collides, triggers one replacement, and leaves no incoming angular velocity',()=>{
 const d=run(2,'none'),s=G.newGame(0);
 assert.ok(d.hit);assert.ok(d.values.some(x=>x!==0));
 assert.ok(G.measure(s,d.values,1,'鉄球'));
 assert.equal(G.measure(s,d.values,1,'鉄球'),null);
 assert.equal(s.gen,2);assert.equal(s.archive.length,1);assert.equal(G.angleTotal(s),0);
 assert.equal(G.decode(JSON.stringify(s)).archive[0].angle,d.angle);
 assert.equal(D.create(2).v.reduce((n,v)=>n+Math.abs(v),0),0)
});
