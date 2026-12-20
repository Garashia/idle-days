/* The saved state contains local angle offsets only. Site position, scenic
   animations and device orientation never enter the death calculation. */
const Idle=(()=>{
  const {chapters,ends}=typeof Tale==='undefined'?require('./story.js'):Tale;
  const min=Math.min,max=Math.max,floor=Math.floor;
  const clamp=(n,lo,hi)=>min(hi,max(lo,n));
  const limit=45,cap=8*3600,stats=['静止','観察','記憶'];
  const modes=['じっとする','見つめる','思い出す'];
  const talents=['脱力','凝視','反芻'];
  const trials=[
    {name:'初動',waves:4,period:4,xp:90},
    {name:'反撃',waves:6,period:3.5,xp:160},
    {name:'総攻撃',waves:9,period:10/3,xp:260}
  ];
  const roles=['置物','備品','固定物','不動産','史跡','地形'];
  const rank=lv=>roles[lv>=30?5:lv>=15?4:lv>=8?3:lv>=5?2:lv>=3?1:0];
  const lvBase=lv=>10*(lv*lv-1);
  const level=s=>min(99,floor(Math.sqrt(s.xp/10+1)));
  // Screen left and right as seen by the player. Rest angles are in degrees
  // relative to the parent's orientation, in the frontal plane.
  const joints=[
    ['腰',0,-1],['首',0,0],
    ['左肩',13,0],['左ひじ',-7,2],['右肩',-13,0],['右ひじ',7,4],
    ['左脚',4,-1],['左ひざ',-5,6],['右脚',-4,-1],['右ひざ',5,8]
  ];
  const epitaph=['腰にひねりを加えた','うなずく気配を見せた','左手で挙手を試みた','左ひじに自由を与えた','右肩がやる気を出した','右ひじを使った','左脚から出社しようとした','左ひざの動作を確認した','一歩目を踏み出しかけた','右ひざを信用しすぎた'];
  const zero=()=>joints.map(()=>0);
  const sum=a=>a.reduce((n,v)=>n+Math.abs(v),0);
  // Quantise once at the input boundary. Tenths of degrees stay integers,
  // including the exact 45.0 degree boundary and floating point drags.
  const angleTotal=s=>sum(s.angles)/10;
  const phase=s=>s.gen-1;
  const legacy=s=>min(100,phase(s)*5);
  const rate=s=>(100+legacy(s)+35*s.skills[s.mode])/100;
  const mastery=(s,i)=>floor(s.work[i]/12000)+s.bonus[i];
  const options=s=>{
    const votes=stats.map((_,i)=>s.votes.filter(x=>x===i).length);
    const score=votes.map((v,i)=>4*v+min(30,mastery(s,i)));
    const list=[0,1,2].filter(i=>score[i]===max(...score)||votes[i]>=2||mastery(s,i)>=12);
    if(s.gen>1&&s.medals===7)list.push(3);
    return list
  };
  function newGame(now=Date.now()){
    return {v:2,stamp:now,gen:1,life:0,total:0,xp:0,peak:1,mode:0,work:[0,0,0],bonus:[0,0,0],
      skills:[0,0,0],stars:0,angles:zero(),medals:0,passes:0,timer:0,best:[0,0,0],
      chapter:0,step:0,route:-1,votes:[],seen:0,archive:[],log:[],round:1,
      completed:0,settings:{sound:false,fast:false,still:false},receipt:false}
  }
  function credit(s,xp){
    const old=level(s);
    s.xp=min(lvBase(99),s.xp+xp);
    const lv=level(s);
    if(lv>s.peak){s.stars+=lv-s.peak;s.peak=lv}
    return lv-old
  }
  function tick(s,now){
    const ms=clamp(floor(now-s.stamp),0,cap*1000);
    if(!ms)return null;
    s.stamp=now;
    const before=floor(s.xp),val=mastery(s,s.mode);
    s.work[s.mode]+=ms;s.life+=ms;s.total+=ms;s.timer=max(0,s.timer-ms);
    // Retain 5 decimal places so fractional XP is identical on and offline.
    const target=Math.round((s.xp+ms*rate(s)/1000)*100000)/100000;
    const levels=credit(s,target-s.xp);
    return {ms,gain:floor(s.xp)-before,skill:mastery(s,s.mode)-val,levels}
  }
  function change(s,i){
    if(![0,1,2].includes(i))return;
    s.mode=i;
  }
  function improve(s,i){
    if(![0,1,2].includes(i)||s.skills[i]>=5||s.stars<1)return false;
    s.stars--;s.skills[i]++;return true
  }
  function turn(s,i,delta){
    if(!joints[i]||!Number.isFinite(delta)||s.receipt)return null;
    s.angles[i]=clamp(Math.round(delta*10),-1800,1800)||0;
    return measure(s,s.angles,i)
  }
  // Apply all ten joints atomically so coupled motion has just one verdict.
  function measure(s,values,i,cause){
    if(s.receipt)return null;
    s.angles=values.slice();
    const angle=angleTotal(s);
    if(angle<=limit)return null;
    const record={gen:s.gen,life:s.life,lv:level(s),angle,which:i,cause:cause||epitaph[i],chapter:s.chapter,values:s.angles.slice()};
    s.archive.unshift(record);s.archive.length=min(s.archive.length,100);
    s.gen++;s.xp=s.life=0;s.angles=zero();s.receipt=true;
    return record
  }
  function skeleton(s,platform){
    const point=(q,a,dx,dy)=>{
      const rad=a*Math.PI/180;
      return {x:q.x+dx*Math.cos(rad)-dy*Math.sin(rad),y:q.y+dx*Math.sin(rad)+dy*Math.cos(rad)}
    };
    const rot=platform.angle||0;
    const hip=point(platform,rot,0,-106);
    const bones=[];
    for(let i=0;i<joints.length;i++){
      const [,rest,parent]=joints[i];
      const base=parent===-1?rot:bones[parent].a;
      const a=base+rest+s.angles[i]/10;
      let start=parent===-1?hip:bones[parent].end;
      if(i===2||i===4)start=point(start,base,i===2?-29.5:29.5,12);
      if(i===6||i===8)start=point(hip,base,i===6?-12:12,0);
      const len=[-71,-30,37,34,37,34,50,49,50,49][i];
      const end=point(start,a,0,len);
      bones.push({start,end,a,len,rest,base})
    }
    // Both feet travel with the platform; place the lowest shoe on its plane.
    const height=max(...[7,9].map(i=>point({x:0,y:0},-rot,bones[i].end.x-hip.x,bones[i].end.y-hip.y).y));
    const offset=point({x:0,y:0},rot,0,99-height);
    for(const b of bones)for(const key of ['start','end'])b[key]={x:b[key].x+offset.x,y:b[key].y+offset.y};
    return bones
  }
  function platform(t,running=true){
    return {x:running?Math.sin(t*.69)*70:0,y:running?Math.sin(t*.97)*6:0,angle:0}
  }
  function result(s,i,cleared){
    const task=trials[i];
    if(s.receipt||!task||!Number.isInteger(cleared)||cleared<0||cleared>task.waves)return null;
    s.best[i]=max(s.best[i],cleared);
    if(cleared<task.waves)return null;
    const first=!(s.medals&(1<<i)),gain=first?task.xp:30+20*i;
    s.medals|=1<<i;s.passes++;
    const levels=credit(s,gain);if(first)s.stars++;
    return {gain,first,levels}
  }
  function note(s,name,line){
    s.log.push([name,line,s.chapter,s.gen]);
    if(s.log.length>240)s.log.shift()
  }
  function read(s){
    const c=chapters[s.chapter],k=s.step;
    const last=s.chapter===chapters.length-1;
    const from=([who,body])=>({kind:'line',who,text:typeof body==='function'?body(s):body});
    if(k<c.lines.length)return from(c.lines[k]);
    if(k===c.lines.length)return {kind:'choice',who:'あなた',text:last?'どうやって出る？':'どう答えよう？',choices:last?
      options(s).map(i=>[i,['ここに残る','外をこちらに呼ぶ','用件を思い出す','歴代の記録を重ねる'][i]]):c.options.map(([txt],i)=>[i,txt])};
    const j=k-c.lines.length-1;
    if(last){
      const e=ends[s.route];
      if(j<e.lines.length)return from(e.lines[j]);
      return {kind:'end',who:'終了',text:e.name}
    }
    const a=c.options[s.votes[s.chapter]];
    if(j<2)return from([j?'記録':'人形',a[j+1]]);
    const next=chapters[s.chapter+1];
    return {kind:'gate',who:'記録',text:next.title,lv:next.lv,ready:s.peak>=next.lv}
  }
  function next(s,pick){
    if(s.receipt)return false;
    const c=chapters[s.chapter],line=read(s);
    if(line.kind==='end')return false;
    if(line.kind==='gate'){
      if(!line.ready)return false;
      s.step=0;s.chapter++;
      return {chapter:true}
    }
    if(line.kind==='choice'){
      const choice=line.choices.find(a=>a[0]===pick);
      if(!choice)return false;
      note(s,'あなた',choice[1]);s.step++;
      if(!c.options){s.route=pick;return {route:pick}}
      s.votes.push(pick);s.bonus[pick]+=3;change(s,pick);
      const gain=25+s.chapter*5;
      const levels=credit(s,gain);s.stars++;
      return {gain,levels,attr:pick}
    }
    note(s,line.who,line.text);s.step++;
    if(read(s).kind==='end'){
      s.seen|=1<<s.route;s.completed++;
      note(s,'終了',ends[s.route].name);
      return {ended:true}
    }
    return {line:true}
  }
  function replay(s){
    if(read(s).kind!=='end')return;
    s.chapter=s.step=0;s.route=-1;s.votes=[];s.round++;
    note(s,'記録','第'+s.round+'周　待機開始')
  }
  function decode(input){
    const s=JSON.parse(input);
    const num=(x,lo=0,hi=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
    const arr=(a,len,lo=0,hi=Number.MAX_SAFE_INTEGER)=>Array.isArray(a)&&a.length===len&&a.every(n=>num(n,lo,hi));
    const check=ok=>{if(!ok)throw Error('セーブデータを読み込めません')};
    check(s&&(s.v===1||s.v===2)&&num(s.gen,1)&&num(s.stamp)&&Number.isFinite(s.xp)&&s.xp>=0&&s.xp<=lvBase(99));
    check(num(s.peak,level(s),99)&&num(s.life)&&num(s.total)&&num(s.mode,0,2));
    check(arr(s.angles,joints.length,-450,450)&&angleTotal(s)<=limit&&arr(s.work,3)&&arr(s.bonus,3));
    check(arr(s.skills,3,0,5)&&num(s.medals,0,7)&&num(s.passes)&&num(s.timer,0,8000)&&num(s.stars));
    if(s.best===undefined)s.best=[0,0,0];
    check(arr(s.best,3)&&s.best.every((n,i)=>n<=trials[i].waves));
    check(num(s.chapter,0,chapters.length-1)&&num(s.step)&&num(s.round,1)&&num(s.completed)&&num(s.seen,0,15));
    const ch=chapters[s.chapter],decided=s.step>ch.lines.length;
    check(arr(s.votes,s.chapter+Number(!!ch.options&&decided),0,2));
    check(ch.options||!decided?s.route===-1:num(s.route,0,3));
    check(s.step<=ch.lines.length+(ch.options?3:decided?ends[s.route].lines.length+1:0));
    check(typeof s.receipt==='boolean'&&Array.isArray(s.archive)&&s.archive.length<=100&&(!s.receipt||s.archive.length));
    for(const r of s.archive){
      check(r&&num(r.gen,1)&&num(r.lv,1,99)&&num(r.life)&&num(r.chapter,0,chapters.length-1));
      check(num(r.which,0,joints.length-1)&&typeof r.cause==='string'&&arr(r.values,joints.length,-1800,1800));
      check(r.angle>limit&&r.angle===sum(r.values)/10);
      // Old reports are also shown in the history and after reloading a fall.
      r.cause=r.cause.replace(/^メタの/,'').replace('ドラッグ','手首の引っ張り')
    }
    check(Array.isArray(s.log)&&s.log.length<=240);
    for(const row of s.log)check(Array.isArray(row)&&row.length===4&&typeof row[0]==='string'&&typeof row[1]==='string'&&
      num(row[2],0,chapters.length-1)&&num(row[3],1));
    check(s.settings&&['sound','fast','still'].every(k=>typeof s.settings[k]==='boolean'));
    // Preserve the previous edition's progress in its own storage slot. This
    // edition carries over growth and measurements, but starts a new text.
    if(s.v===1){
      check(num(s.art,0,3));
      const fresh=newGame(s.stamp);
      for(const k of ['gen','life','total','xp','peak','mode','work','bonus','skills','stars','angles','medals','passes','timer','settings','receipt'])fresh[k]=s[k];
      fresh.archive=s.archive.map(r=>({...r,chapter:0,cause:epitaph[r.which]}));
      return fresh
    }
    read(s);return s
  }
  return {level,lvBase,rank,legacy,rate,mastery,stats,talents,modes,trials,joints,limit,angleTotal,zero,
    newGame,credit,tick,change,improve,turn,measure,skeleton,platform,result,read,next,replay,decode,cap,options}
})();
if(typeof module!=='undefined')module.exports=Idle;
