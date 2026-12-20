'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../game.js'),D=require('../duel.js');
const pairs=[['hook','wind'],['ball','wind'],['wind','hook'],['wind','ball'],['jerk','hook'],['jerk','ball']];
function isolated(level,dir,types,skill=0){
 const d=D.create(level,[skill,skill,skill]);
 d.wave=1;
 d.active=D.attack(d,types[0],dir,0,false,types.length>1);
 if(types.length>1)D.attack(d,types[1],-dir,0,true,true);
 return d
}
function wave(d,input){
 while(d.t<G.trials[d.index].period-1e-6&&d.status==='live')D.advance(d,input(d));
 return d
}
test('early hold waits for the brakes, release recovers and a continuous hold still runs out',()=>{
 for(const index of [0,1,2])for(const dir of [-1,1]){
   const d=isolated(index,dir,['jerk']);
   while(d.t<d.active.warning)D.advance(d,{brace:d.t>=.25});
   assert.equal(d.guard,1);assert.ok(d.ready&&!d.bracing);
   D.advance(d,{brace:true});assert.ok(d.bracing&&!d.ready&&d.guard<1);
   wave(d,()=>({brace:true}));
   assert.ok(d.peak<25);assert.ok(d.exhausted);assert.equal(d.guard,0);
   for(let n=0;n<50;n++)D.advance(d);
   assert.ok(!d.exhausted&&d.guard>0)
 }
});
test('both threats are visible together from the first step and the entire cursor is tappable',()=>{
 for(const types of pairs)for(const dir of [-1,1]){
   const d=isolated(2,dir,types);D.advance(d);
   assert.equal(d.events.filter(e=>D.live(d,e)).length,2);
   const obj=d.events.find(e=>D.target(d,e)),other=d.events.find(e=>e!==obj);
   assert.ok(obj.warning+.4<other.warning);
   const pos=obj.body||obj;
   assert.ok(D.hitTest(d,obj,pos,1));
   if(obj.type==='hook')assert.ok(D.hitTest(d,obj,{x:pos.x+17*obj.dir,y:pos.y+37},1));
   assert.ok(!D.hitTest(d,obj,{x:0,y:0},1));
   assert.ok(D.interrupt(d,obj));assert.ok(!D.interrupt(d,obj));
   assert.ok(D.live(d,other));assert.ok(!D.interrupt(d,other))
 }
});
test('the moving floor cannot clip a tappable object on a narrow display',()=>{
 for(const type of ['ball','hook'])for(const dir of [-1,1]){
   const d=isolated(2,dir,['jerk',type],5);
   let samples=0;
   wave(d,()=>{
     const obj=d.events.find(e=>D.target(d,e));
     if(obj){
       const x=(obj.body||obj).x+D.camera(d);
       assert.ok(Math.abs(x)+28<403/2);samples++
     }
     return {}
   });
   assert.ok(samples>85)
 }
});
test('each paired wave can be cleared one-handed without stamina, in both directions',()=>{
 for(const types of pairs)for(const dir of [-1,1])for(const delay of [.25,.65]){
   const d=isolated(2,dir,types);
   d.guard=0;d.exhausted=true;
   const obj=d.events.find(e=>D.target(d,e)),load=d.events.find(e=>e!==obj);
   wave(d,()=>{
     if(d.t>=delay&&!obj.cut)assert.ok(D.interrupt(d,obj));
     // Separate actions. Allow 350 ms to move from deflect to the arrow.
     return {push:d.t>=delay+.35&&d.t<load.end?-load.dir:0}
   });
   assert.equal(d.stops,1);assert.equal(d.hit,0);
   assert.ok(d.peak<40,types+' '+dir+' '+delay+' '+d.peak);
   assert.equal(d.cleared,1)
 }
});
test('a missed ball can be caught with a late brace without changing the impulse or angle limit',()=>{
 for(const index of [0,1,2]){
   const d=isolated(index,1,['ball']);
   while(!d.hit&&d.status==='live')D.advance(d);
   assert.equal(d.hit,1);assert.equal(D.interrupt(d,d.active),false);
   assert.ok(D.recoil(d));assert.ok(d.angle>0);
   let elapsed=0;
   while(elapsed<.35&&d.status==='live'){
     elapsed+=D.stepTime(d);D.advance(d)
   }
   D.advance(d,{brace:true});assert.ok(d.bracing);
   wave(d,()=>({brace:true}));
   assert.equal(d.cleared,1);assert.ok(d.peak<45);
   const undefended=wave(isolated(index,1,['ball']),()=>({}));
   assert.equal(undefended.status,'lost');assert.ok(undefended.angle>45)
 }
});
test('saved reports use the hazard name, retaining the wave and generation',()=>{
 const s=G.newGame(0);
 G.measure(s,[452,0,0,0,0,0,0,0,0,0],0,'メタの突風とドラッグ　／　第5波　14.1秒');
 const copy=G.decode(JSON.stringify(s));
 assert.equal(copy.archive[0].cause,'突風と手首の引っ張り　／　第5波　14.1秒');
 assert.ok(copy.receipt);assert.equal(copy.gen,2);
 assert.equal(copy.archive[0].angle,45.2);
 assert.deepEqual(G.decode(JSON.stringify(copy)),copy)
});
