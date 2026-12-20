(()=>{
 'use strict';
 const $=id=>document.getElementById(id),screen=$('screen'),desk=$('desk'),stage=$('stage'),details=$('details');
 const text=(id,s)=>{const el=$(id);if(el&&el.textContent!==String(s))el.textContent=s};
 const enc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const seconds=ms=>{
   const t=Math.floor(ms/1000);
   return (t>=3600?Math.floor(t/3600)+'時間':'')+(t>=60?Math.floor(t/60)%60+'分':'')+(t%60)+'秒'
 };
 const key='garashia.idle-days.v2',legacyKey='garashia.idle-days.v1';
 let s,saved='',writable=true,unknown=false,migrated=false,other=false,lastSave=0,dirty=false,leaving=false;
 try{
   saved=localStorage.getItem(key)||'';
   const old=saved?'':localStorage.getItem(legacyKey);
   if(saved||old)s=Idle.decode(saved||old);
   migrated=!!old
 }catch{unknown=!!saved;writable=false}
 if(!s){s=Idle.newGame();s.settings.still=matchMedia('(prefers-reduced-motion:reduce)').matches}
 let bonus=Idle.tick(s,Date.now()),page='idle',tab='stats',auto=false,autoAt=0,typing=false,typeTimer,tipTimer;
 let optionsShown='',audio=null,menuReady=false;
 const reduced=()=>s.settings.still||matchMedia('(prefers-reduced-motion:reduce)').matches;
 function save(force=false){
   if(!writable||other||leaving)return;
   try{
     if(!force&&(localStorage.getItem(key)||'')!==saved){conflict();return}
     const json=JSON.stringify(s);
     localStorage.setItem(key,json);saved=json;lastSave=Date.now();dirty=false
   }catch{writable=false}
 }
 function conflict(){
   if(other||leaving)return;
   other=true;
   if(page!=='idle')open('conflict')
 }
 // A queued storage event can describe the *previous* document's last save.
 // Only the current value matters when deciding which tab may keep writing.
 window.addEventListener('storage',e=>{
   if(!writable||other||leaving||e.key!==key)return;
   try{if((localStorage.getItem(key)||'')!==saved)conflict()}catch{writable=false}
 });
 function tick(){
   if(other)return;
   const r=Idle.tick(s,Date.now());
   if(r?.levels&&page==='read')tip('Lv.'+Idle.level(s)+'　'+Idle.rank(Idle.level(s)));
   return r
 }
 function sound(hz=426,duration=.11){
   if(!s.settings.sound)return;
   try{
     const Ctx=window.AudioContext||window.webkitAudioContext;
     if(!audio)audio=new Ctx();
     if(audio.state==='suspended')audio.resume().catch(()=>{});
     const a=audio.createOscillator(),b=audio.createGain(),t=audio.currentTime;
     a.frequency.value=hz;b.gain.value=.055;b.gain.exponentialRampToValueAtTime(.0001,t+duration);
     a.connect(b);b.connect(audio.destination);a.start();a.stop(t+duration)
   }catch{s.settings.sound=false}
 }
 function tip(message,ms=3500){
   clearTimeout(tipTimer);
   const e=$('notice');e.hidden=!message;
   if(message){e.textContent=message;tipTimer=setTimeout(()=>{e.hidden=true},ms)}
 }
 function summary(){
   const lv=Idle.level(s),xp=Math.floor(s.xp-Idle.lvBase(lv)),amount=Idle.lvBase(lv+1)-Idle.lvBase(lv);
   text('generation','第'+s.gen+'代');text('level','Lv.'+lv);
   text('exp',lv<99?xp+' / '+amount+' EXP':'MAX');
   if(page==='grow'){
     text('points',s.stars);
     text('rank',Idle.rank(lv));
     Idle.stats.forEach((_,i)=>{
       text('stat'+i,Idle.mastery(s,i));$('up'+i).disabled=s.stars<1||s.skills[i]===5
     })
   }
 }
 function autoPlay(on){
   auto=on;
   $('auto').setAttribute('aria-pressed',on);
   text('auto',on?'自動停止':'自動');
   autoAt=performance.now()+2300
 }
 function stopType(){
   clearInterval(typeTimer);typing=false
 }
 function complete(){
   if(!typing)return;
   stopType();
   const str=Idle.read(s).text;
   $('line').textContent=str;autoAt=performance.now()+Math.max(1900,str.length*78)
 }
 function type(str,animate){
   stopType();autoAt=performance.now()+Math.max(1900,str.length*78);
   if(!animate||s.settings.fast||reduced()){text('line',str);return}
   const chars=Array.from(str);let i=0;
   const span=document.createElement('span'),rest=document.createElement('span');
   rest.style.visibility='hidden';rest.setAttribute('aria-hidden','true');rest.textContent=str;
   $('line').replaceChildren(span,rest);typing=true;
   typeTimer=setInterval(()=>{
     i++;
     if(i>=chars.length){$('line').replaceChildren();complete();return}
     span.textContent=chars.slice(0,i).join('');rest.textContent=chars.slice(i).join('')
   },28)
 }
 function gate(line=Idle.read(s)){
   if(line.kind!=='gate')return;
   const wait=Math.max(0,Math.ceil((Idle.lvBase(line.lv)-s.xp)/Idle.rate(s)));
   text('line','第'+(s.chapter+2)+'話　'+line.text+'\n'+(line.ready?'次の話が読めます。':'最高 Lv.'+line.lv+' で解放。あと約 '+wait+' 秒。'));
   text('more',line.ready?'次の話へ →':'育成へ →');
   $('next').setAttribute('aria-label',line.ready?'次の話へ':'育成へ')
 }
 function story(animate=false){
   stopType();
   const line=Idle.read(s),choose=line.kind==='choice',btn=$('next'),box=$('choices');
   btn.hidden=choose;box.hidden=!choose;box.replaceChildren();
   text('chapter','第'+(s.chapter+1)+'話　'+Tale.chapters[s.chapter].title);
   text('who',line.who);text('more','次へ →');btn.setAttribute('aria-label','物語を進める');
   $('auto').disabled=choose||line.kind==='end';
   if(choose){
     autoPlay(false);optionsShown=line.choices.map(x=>x[0]).join();
     for(const [i,name] of line.choices){
       const b=document.createElement('button'),small=document.createElement('span');
       b.textContent=name;
       small.textContent=s.chapter===6?(i===3?'継承':Idle.stats[i]):Idle.stats[i]+' ＋3';
       b.appendChild(small);b.onclick=()=>advance(i);box.appendChild(b)
     }
   }else if(line.kind==='end'){
     autoPlay(false);text('line','「'+line.text+'」\n第'+s.gen+'代　最高 Lv.'+s.peak);text('more','結末と周回 →');
     btn.setAttribute('aria-label','結末と周回')
   }else if(line.kind==='gate'){gate(line);autoAt=performance.now()+1600}
   else type(line.text,animate);
   $('reading').scrollTop=0
 }
 function advance(pick){
   if(page!=='read'||s.receipt||other)return;
   if(typing){complete();return}
   tick();const line=Idle.read(s);
   if(line.kind==='gate'&&!line.ready){open('grow');return}
   if(line.kind==='end'){tab='end';open('records');return}
   const result=Idle.next(s,pick);if(!result)return;
   if(result.gain)tip(Idle.stats[result.attr]+' ＋3　EXP ＋'+result.gain+'　強化点 ＋1');
   sound(result.gain?660:386);story(true);summary();save()
 }
 function growth(){
   details.innerHTML='<div class="row first"><strong id="rank"></strong><small>継承 ＋'+Idle.legacy(s)+'%</small><b>強化点 <span id="points"></span></b></div>'+
   '<p class="hint">どれか一つを選んで待つ。12秒ごとにその能力が1上がります。</p>'+
   Idle.modes.map((m,i)=>'<div class="row skill"><button aria-pressed="'+(s.mode===i)+'" id="set'+i+'">'+m+'</button><div>'+
     Idle.stats[i]+' <b id="stat'+i+'"></b><br><small>毎秒 ＋'+Number(Idle.rate({...s,mode:i}).toFixed(2))+' EXP</small></div>'+
     '<button id="up'+i+'" aria-label="'+Idle.talents[i]+'を強化">'+Idle.talents[i]+' '+s.skills[i]+'/5 '+(s.skills[i]===5?'':'＋')+'</button></div>').join('')+
   '<p class="hint">強化点を1使うと、その方針で毎秒得る経験値が0.35増えます。最高レベルの更新、物語の選択、試験の初合格で獲得できます。脱力は姿勢の復元力、凝視は予告時間、反芻は踏ん張れる時間も伸ばします。</p>'+
   '<button class="primary" id="challenge">静止試験へ</button>';
   Idle.modes.forEach((m,i)=>{
     $('set'+i).onclick=()=>{tick();Idle.change(s,i);sound();save();if(!other){growth();summary()}};
     $('up'+i).onclick=()=>{tick();if(!Idle.improve(s,i))return;sound(680);save();if(!other){growth();summary()}}
   });
   $('challenge').onclick=()=>open('test')
 }
 function records(){
   const tabs=['stats','history','end','log'];
   let html='<div class="tabs">'+['進行','歴代','結末','履歴'].map((k,i)=>'<button id="tab'+i+'" aria-pressed="'+(tabs[i]===tab)+'">'+k+'</button>').join('')+'</div>';
   if(tab==='stats'){
     html+='<p>第'+s.round+'周　最高 Lv.'+s.peak+'　経過 '+seconds(s.total)+'</p>'+
       Tale.chapters.map((c,i)=>'<div class="row"><b>第'+(i+1)+'話　'+(i<=s.chapter||s.peak>=c.lv?c.title:'……')+'</b><small>'+(i===s.chapter?'現在':i<s.chapter?'読了':'Lv.'+c.lv)+'</small></div>').join('')+
       '<p>合格 '+s.passes+'回　'+Idle.trials.map((c,i)=>c.name+(s.medals&(1<<i)?' ✓':'')+' '+s.best[i]+'/'+c.waves+'波').join('　')+'</p>'
   }else if(tab==='history'){
     html+='<p>第'+s.gen+'代　生存 '+seconds(s.life)+'　継承 ＋'+Idle.legacy(s)+'%</p>'+
     (s.archive.length?s.archive.map(r=>'<div class="log"><b>第'+r.gen+'代　Lv.'+r.lv+'　'+seconds(r.life)+'　'+r.angle.toFixed(1)+'°</b>'+enc(r.cause)+'</div>').join(''):'<p>まだ初代が立っています。</p>')+
     '<p class="hint">直近の100体を記録します。</p>'
   }else if(tab==='end'){
     if(Idle.read(s).kind==='end')html+='<p>終　「'+Tale.ends[s.route].name+'」</p><button class="primary" id="again">育成記録を引き継いで最初の話へ</button>';
     html+=Tale.ends.map((e,i)=>'<div class="row"><b>'+(s.seen&(1<<i)?e.name:'……')+'</b><small>'+e.tag+'</small></div>').join('')+
      '<p class="hint">能力と選択で最も得点の高い結末に加え、能力が12以上、または対応する選択が2回以上の結末も選べます。継承の結末には2代目以降で3種類の合格証が必要です。</p>'
   }else{
     html+=s.log.length?s.log.slice().reverse().map(x=>'<div class="log"><b>'+enc(x[0])+'　 第'+(x[2]+1)+'話・第'+x[3]+'代</b>'+enc(x[1])+'</div>').join(''):'<p>読み終えた文章がここに残ります。</p>'
   }
   details.innerHTML=html;details.scrollTop=0;
   tabs.forEach((k,i)=>$('tab'+i).onclick=()=>{tab=k;records()});
   if($('again'))$('again').onclick=()=>{Idle.replay(s);save();open('read')}
 }

 function settings(){
   details.innerHTML='<h2>設定</h2>'+
   ['操作音','文章を一度に表示','動きを抑える'].map((label,i)=>'<div class="row">'+label+'<button id="pref'+i+'" aria-label="'+label+'"></button></div>').join('')+
   '<h3>待機</h3><p>何もしなくても成長します。画面を押すと物語が開き、もう一度人形を押すと操作を隠せます。閉じている間は1回最大8時間分まで成長します。</p>'+
   '<h3>関節</h3><p>人形の頭・手・足などをドラッグすると回転します。10関節それぞれの初期角からのずれを絶対値で合計。45°ちょうどは生存、超えた瞬間に死亡します。元の角度に戻すと、その分もゼロに戻ります。</p>'+
   '<p>静止試験では、最後の波まで姿勢を保ちます。移動そのものは安全でも、急停止の慣性で関節が曲がることがあります。試験を始めると直立からスタートします。</p><p>突風には反対向きのボタンを長押し。鉄球と赤いカーソルは、見えたら「弾く」か直接タップ。急ブレーキは「踏ん張る」を予告中から長押しできます。構えている間は体力を消費しません。波が終わったら離して回復します。体力が少ない時は逆向きの矢印でも支えられます。人形の頭や手足を同時に2か所までつかんで支えられます。</p><p>次の世代はLv.1から。物語、能力、強化、合格証、最高レベルを受け継ぎ、世代ごとに基本の経験値獲得量が5%ずつ増えます（上限＋100%）。</p>'+
   '<p class="hint">Enter / Space で物語、A で自動送り、T で試験、Esc で待機。試験中は左右または A / D で支え、Space で踏ん張り、F でカーソルか鉄球を弾きます。P または Esc で一時停止。</p>'+
   '<h3>保存</h3><p class="hint">'+(writable?'このブラウザに自動保存中。別の端末には書き出したファイルで移せます。':unknown?'記録が読み取れないため上書きしていません。':'自動保存できません。閉じる前に書き出してください。')+'</p>'+
   '<div class="controls"><button id="savefile">書き出す</button><button id="recover">読み込む</button><input id="file" type="file" accept=".json,application/json" hidden></div><p id="error" role="alert"></p>'+
   '<div class="controls"><button id="reset">最初からやり直す</button></div>';
   ['sound','fast','still'].forEach((k,i)=>{
     const b=$('pref'+i);
     const update=()=>{b.textContent=s.settings[k]?'オン':'オフ';b.setAttribute('aria-pressed',s.settings[k])};
     b.onclick=()=>{s.settings[k]=!s.settings[k];sound();update();save()};
     update()
   });
   $('savefile').onclick=()=>{
     tick();const a=document.createElement('a');
     const url=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}));
     a.download='idle-days-'+s.gen+'.json';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
   };
   $('recover').onclick=()=>$('file').click();
   $('file').onchange=async event=>{
     const file=event.target.files[0];if(!file)return;
     try{
       if(file.size>512*1024)throw Error();
       const json=await file.text(),next=Idle.decode(json);
       if(page==='setup'&&!other)replace(next,JSON.parse(json).v===1)
     }catch{text('error','このファイルを読み込めませんでした。記録は変更されていません。')}
   };
   $('reset').onclick=()=>replace(null,false)
 }
 function replace(next,old){
   details.innerHTML='<h2>記録の置き換え</h2><p>'+(next?'第'+next.gen+'代、Lv.'+Idle.level(next)+'の記録を読み込みます。':'世代、能力、物語を含め、現在の育成記録を消去します。')+
   (old?'旧版からは育成値を引き継ぎ、物語は第1話から始まります。':'')+'</p><div class="controls"><button id="cancel">やめる</button><button id="confirm" class="primary">'+(next?'記録を読み込む':'記録を消去して開始')+'</button></div>';
   details.scrollTop=0;
   $('cancel').onclick=settings;
   $('confirm').onclick=()=>{
     if(other)return;
     s=next||Idle.newGame();bonus=Idle.tick(s,Date.now());writable=true;migrated=false;unknown=false;
     save(true);open('idle')
   }
 }
 function report(){
   const r=s.archive[0];
   details.innerHTML='<div class="report"><h2>死亡　'+r.angle.toFixed(1)+'°</h2><p>第'+r.gen+'代　Lv.'+r.lv+'　生存 '+seconds(r.life)+'</p>'+
     '<p>死因　'+enc(r.cause)+'</p><p class="hint">'+r.values.map((v,i)=>v?Idle.joints[i][0]+' '+(Math.abs(v)/10)+'°':'').filter(Boolean).join(' ＋ ')+'　／　上限 45°</p>'+
     '<p>第'+s.gen+'代に交代しました。継承 ＋'+Idle.legacy(s)+'%</p><p class="hint">レベルは1から。物語・能力・強化・合格証を継承。</p>'+
     '<div class="controls"><button id="retry">静止試験へ</button><button id="resume" class="primary">待機する</button></div></div>';
   const resume=p=>{s.receipt=false;save();open(p)};
   $('retry').onclick=()=>resume('test');$('resume').onclick=()=>resume('idle')
 }
 function hide(){
   if(other||page==='fall')return;
   if(page==='receipt'){s.receipt=false;save()}
   open('idle')
 }
 function open(to){
   if(other)to='conflict';
   else if(s.receipt&&to!=='fall'&&to!=='idle')to='receipt';
   page=to;stopType();autoPlay(false);tip('');
   const blank=to==='idle'||to==='fall';
   const sub=!blank&&!['read','test'].includes(to);
   screen.dataset.mode=sub?'details':to;
   desk.hidden=blank;
   $('overview').hidden=to==='conflict'||to==='receipt';
   $('nav').hidden=$('overview').hidden;
   $('reading').hidden=to!=='read';$('lab').hidden=to!=='test';details.hidden=!sub;
   stage.setAttribute('aria-label',blank?'白いラグドール。タップして物語と操作を開く':to==='test'?'白いラグドール。つかんで支える。鉄球と赤いカーソルをタップで撃退':'操作を隠す');
   stage.setAttribute('aria-expanded',!blank);
   document.querySelectorAll('[data-page]').forEach(el=>{
     if(el.dataset.page===to)el.setAttribute('aria-current','page');
     else el.removeAttribute('aria-current')
   });
   if(to==='read')story();
   if(to==='grow')growth();
   if(to==='records')records();
   if(to==='setup')settings();
   if(to==='receipt')report();
   if(to==='conflict'){
     details.innerHTML='<p>別のタブで記録が更新されました。</p><button class="primary" id="reload">最新の記録で再開</button>';
     $('reload').onclick=()=>location.reload()
   }
   if(!blank)summary();
   if(to==='read'){
     if(!writable)tip('自動保存を停止中。設定から書き出せます。');
     else if(migrated){tip('旧版の育成値を継承しました。物語は第1話からです。',5000);migrated=false}
     else if(bonus?.ms>=30000){tip('待機 '+seconds(bonus.ms)+'　＋'+bonus.gain+' EXP');bonus=null}
   }
   details.scrollTop=0;
   if(to!=='fall'&&menuReady)view.show(to==='test');
   if(blank&&desk.contains(document.activeElement))document.activeElement.blur()
 }
 const view=makeStage(()=>s,{
   locked:()=>other,
   toggle:()=>{if(page==='idle')open('read');else hide()},
   before:tick,signal:hz=>sound(hz,.16),
   changed:()=>{dirty=true},
   won:()=>{sound(659,.3);summary();save()},
   died:()=>{sound(107,.52);open('fall');save()},
   report:()=>open('receipt')
 });
 menuReady=true;
 $('hide').onclick=hide;
 $('next').onclick=()=>advance();
 $('log').onclick=()=>{tab='log';open('records')};
 $('auto').onclick=()=>autoPlay(!auto);
 document.querySelectorAll('[data-page]').forEach(el=>el.onclick=()=>{
   if(el.dataset.page==='records')tab='stats';
   open(el.dataset.page)
 });
 document.addEventListener('keydown',e=>{
   if(e.altKey||e.metaKey||e.ctrlKey||other||page==='fall')return;
   if(view.key(e)){e.preventDefault();return}
   if(e.repeat)return;
   if(e.key==='Escape'){hide();return}
   if(page==='receipt')return;
   if(e.code==='KeyT'){open(page==='test'?'idle':'test');return}
   if(e.code==='KeyL'){tab='log';open('records');return}
   if(e.code==='KeyA'&&page==='read'){$('auto').click();return}
   if(['Enter','Space'].includes(e.code)&&(!e.target.closest('button')||e.target===stage||e.target===$('next'))){
     e.preventDefault();
     if(page==='idle')open('read');
     else if(page==='read')advance()
   }
 });
 function wake(){
   if(other||leaving)return;
   if(document.hidden){autoPlay(false);tick();save();return}
   try{if(writable&&(localStorage.getItem(key)||'')!==saved){conflict();return}}catch{writable=false}
   const r=tick();
   if(r?.ms>=30000){
     bonus=r;
     if(page==='read'){tip('待機 '+seconds(bonus.ms)+'　＋'+bonus.gain+' EXP');bonus=null}
   }
   save()
 }
 document.addEventListener('visibilitychange',wake);
 window.addEventListener('pagehide',()=>{
   if(!document.hidden){tick();save()}
   leaving=true
 });
 window.addEventListener('pageshow',e=>{if(e.persisted){leaving=false;wake()}});
 open('idle');save();
 setInterval(()=>{
   if(other||document.hidden)return;
   tick();
   if(Date.now()-lastSave>(dirty?200:2200))save();
   if(page==='idle'||page==='fall')return;
   summary();
   if(page==='read'){
     const line=Idle.read(s);
     if(line.kind==='gate')gate(line);
     if(line.kind==='choice'&&optionsShown!==line.choices.map(x=>x[0]).join())story();
     if(auto&&!typing&&performance.now()>=autoAt&&(line.kind==='line'||line.ready))advance()
   }
 },200)
})();
