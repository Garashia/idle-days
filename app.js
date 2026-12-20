(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const key='garashia.idle-days.v1';
 const pics=['assets/sleep.webp','assets/dream.webp','assets/cat.webp','assets/train.webp'];
 const alt=['海の見える駅で猫と昼寝するナギ','夕焼けのホームで紙飛行機を見上げるナギ','ランプの下で猫を抱くナギ','空を走る列車の中で切符を見せるナギ'];
 const {chapters,ends}=Tale;
 let s,storage=true,saved='',invalid=false,oldTab=false;
 try{
   saved=localStorage.getItem(key)||'';
   if(saved)s=Idle.decode(saved)
 }catch{invalid=!!saved;storage=false}
 if(!s){s=Idle.newGame();s.settings.still=matchMedia('(prefers-reduced-motion:reduce)').matches}
 const bonus=Idle.tick(s,Date.now());
 const t=(id,text)=>{const el=$(id);if(el.textContent!==String(text))el.textContent=text};
 const show=$('sheet'),lab=$('lab');
 let auto=false,page='',toast=0,clock=0,glyphs=[],reading=false,autoAt=0,displayed='',scene=-1,editing=false,lastSave=0;
 const time=ms=>{
   const sec=Math.floor(ms/1000);
   return (sec>=3600?Math.floor(sec/3600)+'時間':'')+(sec>=60?Math.floor(sec/60)%60+'分':'')+sec%60+'秒'
 };
 function notify(str){
   clearTimeout(toast);t('notice',str);$('notice').hidden=false;
   toast=setTimeout(()=>{$('notice').hidden=true},2400)
 }
 function save(force=false){
   if(oldTab||!storage)return;
   try{
     if(!force&&(localStorage.getItem(key)||'')!==saved){conflict();return}
     const json=JSON.stringify(s);localStorage.setItem(key,json);saved=json;lastSave=Date.now()
   }catch{storage=false;notify('保存できません。設定から記録を書き出せます')}
 }
 function conflict(){
   if(oldTab)return;
   oldTab=true;setAuto(false);
   if(lab.open)lab.close();if(show.open)show.close();
   modal('別のタブで記録が更新されました','<p>古い状態で上書きしないよう、この画面の進行を止めています。</p><button class="gold full" id="refresh">最新の記録で再開</button>','conflict',false);
   $('refresh').onclick=()=>location.reload()
 }
 window.addEventListener('storage',e=>{if(e.key===key&&e.newValue!==saved)conflict()});
 // The little station tune, effects and final descending whistle are made here.
 let audio,master,music=0,beat=0;
 function note(midi,dur=.3,amp=.08,delay=0,wave='sine'){
   if(!s.settings.sound||!audio||audio.state!=='running')return;
   const n=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+delay;
   n.type=wave;n.frequency.value=440*2**((midi-69)/12);
   gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(amp,at+.012);
   gain.gain.exponentialRampToValueAtTime(.0001,at+dur);
   n.connect(gain);gain.connect(master);n.start(at);n.stop(at+dur+.01)
 }
 function fx(type){
   const seq={click:[80],pick:[67,74],death:[64,60,57,49,38],level:[72,76,79,84],won:[69,74,78,81],birth:[55,62,67,71,74],end:[62,69,74,78,81,86]}[type]||[74];
   seq.forEach((n,i)=>note(n,seq.length===1?.12:.64,.095,.105*i,'triangle'))
 }
 function tune(){
   if(document.hidden||!s.settings.sound||oldTab)return;
   const progression=[[50,57,66],[47,54,62],[43,50,59],[45,52,61]],melody=[78,81,76,74,71,74,69,0,66,71,74,78,76,73,69,0,74,78,81,86,83,81,78,74,71,74,78,76,73,69,62,0];
   const triad=progression[Math.floor(beat/8)%4],n=melody[beat%melody.length];
   if(beat%2===0)note(triad[(beat%8)/2===3?1:(beat%8)/2],1.7,.055,0,'triangle');
   if(n&&beat%2===0)note(n,1.34,.055);
   if(n&&beat%4===3)note(n,1.24,.031,.04);
   beat++
 }
 function enableSound(){
   if(!s.settings.sound)return;
   try{
     if(!audio){
       audio=new (window.AudioContext||window.webkitAudioContext)();master=audio.createGain();master.connect(audio.destination);
     }
     master.gain.value=.64;
     if(audio.state==='suspended')audio.resume().catch(()=>{});
     if(!music)music=setInterval(tune,366)
   }catch{s.settings.sound=false;notify('この環境では音を再生できません')}
 }
 document.addEventListener('pointerdown',enableSound,{passive:true});
 document.addEventListener('keydown',enableSound);
 function sound(){
   s.settings.sound=!s.settings.sound;
   if(s.settings.sound){enableSound();fx('pick')}
   else if(master){master.gain.value=0;clearInterval(music);music=0}
   prefs();save()
 }
 function prefs(){
   document.body.classList.toggle('still',s.settings.still);
   $('audio').setAttribute('aria-pressed',s.settings.sound);
   for(const id of ['sound','fast','still'])if($('pref'+id)){
     t('pref'+id,s.settings[id]?'ON':'OFF');$('pref'+id).setAttribute('aria-pressed',s.settings[id])
   }
 }
 function drawScene(){
   if(s.art===scene)return;
   scene=s.art;
   const a=$('art');a.src=pics[scene];a.alt=alt[scene];a.classList.remove('change');
   void a.offsetWidth;a.classList.add('change');$('snore').hidden=scene!==0
 }
 function update(){
   const lv=Idle.level(s),xp=Math.floor(s.xp-Idle.lvBase(lv)),need=Idle.lvBase(lv+1)-Idle.lvBase(lv);
   t('generation',s.gen===1?'初代':'第'+s.gen+'代');t('level','Lv.'+lv);
   t('income',lv<99?'+'+Number(Idle.rate(s).toFixed(2))+' EXP/秒':'MAX');
   t('exp',lv<99?xp+' / '+need:'MAX');t('role',Idle.rank(lv));t('stars',s.stars);
   $('bar').style.transform='scaleX('+(lv<99?xp/need:1)+')';
   $('status').setAttribute('aria-label','第'+s.gen+'代、レベル'+lv+'、経験値'+xp+'、才能の育成');
   t('gauge',Idle.angleTotal(s)+'° / 45°');
   document.querySelectorAll('[data-mode]').forEach((b,i)=>{
     t('stat'+i,Idle.mastery(s,i));b.setAttribute('aria-pressed',i===s.mode)
   });
   if(page==='skills'&&show.open){
     t('points',s.stars);
     Idle.stats.forEach((_,i)=>{$('learn'+i).disabled=s.stars<1||s.skills[i]===5})
   }
 }
 function stepTime(now=Date.now(),alerts=true){
   if(oldTab)return null;
   const res=Idle.tick(s,now);
   if(res?.levels&&alerts&&!lab.open&&!show.open){notify('Lv.'+Idle.level(s)+'　'+Idle.rank(Idle.level(s))+'！');fx('level')}
   return res
 }
 function setAuto(value){
   auto=value;
   $('auto').setAttribute('aria-pressed',value);autoAt=performance.now()+2100
 }
 function finish(){
   if(!reading)return;
   reading=false;clearInterval(clock);$('line').textContent=displayed;$('line').setAttribute('aria-live','polite');autoAt=performance.now()+Math.max(1800,glyphs.length*78)
 }
 function type(text,animate){
   clearInterval(clock);displayed=text;glyphs=Array.from(text);reading=true;
   if(!animate||s.settings.fast||s.settings.still)return finish();
   // Reserve space for the whole line so the dialogue and controls do not jump.
   const textNode=document.createElement('span'),rest=document.createElement('span');
   rest.style.visibility='hidden';rest.setAttribute('aria-hidden','true');
   $('line').replaceChildren(textNode,rest);$('line').setAttribute('aria-live','off');
   let n=0;
   const render=()=>{
     n++;textNode.textContent=glyphs.slice(0,n).join('');rest.textContent=glyphs.slice(n).join('');
     if(n>=glyphs.length){finish();$('line').setAttribute('aria-live','polite')}
   };
   render();if(reading)clock=setInterval(render,29)
 }
 const choiceNames=['安眠','空想','なごみ'];
 let offered='';
 function gate(){
   const line=Idle.read(s);
   if(line.kind==='choice'&&s.chapter===chapters.length-1&&offered!==line.choices.map(a=>a[0]).join())return renderStory(false);
   if(line.kind!=='gate')return;
   const left=Idle.lvBase(line.lv)-s.xp;
   const sub=line.ready?'続きが読めます':'Lv.'+line.lv+'で解放　あと約'+Math.ceil(left/Idle.rate(s))+'秒';
   t('line','第'+(s.chapter+2)+'話　'+line.text+'\n'+sub);
   t('nextLabel',line.ready?'次の話へ':'育成する');$('next').setAttribute('aria-label',line.ready?'次の話へ':'育成する')
 }
 function renderStory(animate=true){
   finish();const line=Idle.read(s);
   t('episode','第'+(s.chapter+1)+'話');t('subtitle',chapters[s.chapter].title);t('who',line.who);
   const choose=line.kind==='choice';
   const btn=$('next'),box=$('answers');
   btn.hidden=choose;box.hidden=!choose;box.replaceChildren();
   t('nextLabel','次へ');btn.setAttribute('aria-label','物語を進める');
   if(choose){
     setAuto(false);
     offered=line.choices.map(a=>a[0]).join();
     for(const [i,name] of line.choices){
       const b=document.createElement('button');b.textContent=name;
       const sub=document.createElement('small');sub.textContent=s.chapter===6?(i===3?'継承の結末':choiceNames[i]+'の結末'):choiceNames[i]+' +3';
       b.appendChild(sub);if(i===3)b.classList.add('rare');
       b.onclick=()=>advance(i);box.appendChild(b)
     }
   }else if(line.kind==='gate'){gate();autoAt=performance.now()+1600}
   else if(line.kind==='end'){
     setAuto(false);t('line','終幕　「'+line.text+'」\n第'+s.gen+'代 ナギ　　最高 Lv.'+s.peak);
     t('nextLabel','結末を見る');btn.setAttribute('aria-label','結末を見る')
   }else type(line.text,animate);
   drawScene();update()
 }
 function advance(pick){
   if(lab.open||show.open||s.receipt||oldTab)return;
   if(reading){finish();return}
   stepTime();
   const line=Idle.read(s);
   if(line.kind==='gate'&&!line.ready){skills();return}
   if(line.kind==='end'){diary('end');return}
   const result=Idle.next(s,pick);if(!result)return;
   if(result.gain)notify(choiceNames[result.attr]+' +3　EXP +'+result.gain+'　才能 +1');
   fx(result.ended?'end':result.levels?'level':result.gain||result.chapter?'pick':'click');
   renderStory();save()
 }
 function modal(title,html,which,closable=true){
   finish();setAuto(false);page=which;
   $('close').hidden=!closable;t('modalTitle',title);$('body').innerHTML=html;Pixels.all($('body'));
   if(!show.open)show.showModal();
   show.scrollTop=0
 }
 function close(){if(!oldTab&&!s.receipt)show.close()}
 $('close').onclick=close;
 show.oncancel=e=>{if(s.receipt||oldTab)e.preventDefault()};
 show.addEventListener('close',()=>{if(!show.open){page='';update();gate()}});
 const pix=id=>'<canvas aria-hidden="true" data-pix="'+id+'"></canvas>';
 const esc=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 function skills(){
   stepTime();
   modal('才能を育てる','<div class="pairs"><strong class="green">第'+s.gen+'代　Lv.'+Idle.level(s)+'　'+Idle.rank(Idle.level(s))+'</strong><b>★ 才能 <span id="points">'+s.stars+'</span></b></div>'+
   '<p class="muted">才能を１つ使うと、その夢の獲得量が毎秒 0.35 EXP 増えます。最高レベルの更新、物語の選択、試験の初合格で才能を獲得。</p>'+
   Idle.talents.map((name,i)=>'<div class="pairs listing">'+pix(['sleep','dream','cat'][i])+'<div class="desc"><strong>'+name+'　'+s.skills[i]+'/5</strong><br><small>'+Idle.modes[i]+'　+'+Number(Idle.rate({...s,mode:i}).toFixed(2))+' EXP/秒</small></div><button class="soft" id="learn'+i+'">'+(s.skills[i]===5?'MAX':'強化')+'</button></div>').join('')+
   '<p class="muted">安眠・空想・なごみは各方針で12秒ごとに１上昇。育てた力と選択によって物語の結末が変わります。<br>継承ボーナス　+'+Idle.legacy(s)+'%（基本速度に加算）</p><button class="gold full" id="goExam">静止試験で経験値を得る</button>','skills');
   Idle.talents.forEach((name,i)=>{
     $('learn'+i).onclick=()=>{
       stepTime();if(!Idle.improve(s,i))return;
       fx('level');save();skills();$('learn'+i).focus({preventScroll:true})
     }
   });
   $('goExam').onclick=()=>{show.close();enterLab()};
   update()
 }
 function diary(tab='story'){
   const tabs=['story','ancestry','end','log'];
   const markup='<div class="tabs">'+['物語','歴代','結末','会話ログ'].map((name,i)=>'<button aria-pressed="'+(tab===tabs[i])+'" id="tab'+i+'">'+name+'</button>').join('')+'</div>';
   let html='';
   if(tab==='story'){
     html='<p class="muted">第'+s.round+'周　最高 Lv.'+s.peak+'　累計 '+time(s.total)+'</p>'+
       chapters.map((c,i)=>'<div class="pairs listing"><b class="'+(i===s.chapter?'green':'')+'">第'+(i+1)+'話　'+(i<=s.chapter||s.peak>=c.lv?c.title:'？？？')+'</b><small>'+(s.chapter===i?'現在':s.chapter>i?'読了':'Lv.'+c.lv)+'</small></div>').join('')+
       '<p class="muted">開放済みの話は、ひとつ前の話を読み終えると始まります。選択肢はあなたが決めるまで待ちます。</p>'
   }else if(tab==='ancestry'){
     html='<p><strong>第'+s.gen+'代 ナギ　Lv.'+Idle.level(s)+'</strong>　生存 '+time(s.life)+'</p><p class="muted">歴代最高 Lv.'+s.peak+'　継承 +'+Idle.legacy(s)+'%　直近100代を記録</p>'+
     (s.archive.length?s.archive.map(r=>'<div class="listing"><strong>第'+r.gen+'代　Lv.'+r.lv+'　'+time(r.life)+'</strong><p>'+esc(r.cause)+'</p><small>第'+(r.chapter+1)+'話　最終角度 '+Number(r.angle).toFixed(1)+'°</small></div>').join(''):'<p>まだ初代が元気に何もしていません。</p>')
   }else if(tab==='end'){
     const done=Idle.read(s).kind==='end';
     html=(done?'<img class="preview" src="'+pics[3]+'" alt="空の列車"><h3 class="seal">終幕　'+ends[s.route].name+'</h3><button id="again" class="gold full">記録を引き継いでもう一周</button>':'')+
       ends.map((e,i)=>'<div class="listing pairs"><b>'+(s.seen&(1<<i)?'★ '+e.name:'？？？')+'</b><small>'+e.tag+'</small></div>').join('')+
       '<p class="muted">最終話で、いちばん得意な力の結末を選べます。対応する選択を２回、または能力値12以上でも候補が増えます。<br>継承の結末は第２代以降、静止試験３種類すべての合格で開放されます。</p>'
   }else{
     html=(s.log.length?s.log.slice().reverse().map(([name,line,c,g])=>'<div class="listing"><strong>'+esc(name)+'</strong><small>　 第'+(c+1)+'話・第'+g+'代</small><p>'+esc(line)+'</p></div>').join(''):'<p>読み終えた会話が、新しい順にここに残ります。</p>')
   }
   modal('海待駅の記録帳',markup+html,'diary');
   tabs.forEach((id,i)=>{$('tab'+i).onclick=()=>diary(id)});
   if($('again'))$('again').onclick=()=>{Idle.replay(s);save();show.close();renderStory();fx('birth')}
 }
 function settings(){
   modal('設定と遊び方',
   ['サウンド','文章を一度に表示','演出を抑える'].map((label,i)=>'<div class="pairs listing"><b>'+label+'</b><button id="pref'+['sound','fast','still'][i]+'" class="soft"></button></div>').join('')+
   '<h3>夢の中で育てよう</h3><p>下の３つから過ごし方を選ぶと、自動で経験値と能力が増えます。閉じている間も一度に最大８時間分。会話をタップすると物語が進みます。オートは選択肢で止まります。</p>'+
   '<h3>起きている本体は動かすべからず</h3><p>静止試験で光る点をドラッグするか、関節を選んで角度を調整。足場の移動は安全です。全関節の初期姿勢からのずれを絶対値で合計し、<b class="bad">45°を超えた瞬間に死亡</b>します。45°ちょうどなら生存です。</p>'+
   '<p>次の世代はLv.1から。物語、能力、才能、最高到達レベル、試験の合格証は引き継ぎます。１世代ごとに基本獲得量が５%ずつ上がります（上限＋100%）。</p>'+
   '<p class="muted">キーボードは Enter / Space で次へ、A でオート、T で試験。試験では上下で関節を選び、左右で１度、Shift 併用で５度回転。Esc で戻ります。</p>'+
   '<h3>セーブデータ</h3><p class="muted">'+(storage?'このブラウザに自動保存中。別端末には書き出したファイルを読み込んでください。':'端末内に保存できません。終了前に書き出してください。')+'</p>'+
   '<div class="row"><button id="export" class="soft">書き出す</button><button id="import" class="soft">読み込む</button><input type="file" id="file" accept=".json,application/json" hidden></div><p role="alert" class="bad" id="loadError"></p>'+
   '<button class="soft full" id="new">最初から遊ぶ</button>','settings');
   prefs();
   $('prefsound').onclick=sound;
   for(const opt of ['fast','still'])$('pref'+opt).onclick=()=>{s.settings[opt]=!s.settings[opt];prefs();save()};
   $('export').onclick=()=>{
     stepTime();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}));
     a.download='idle-days-'+s.gen+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
   };
   $('import').onclick=()=>$('file').click();
   $('file').onchange=async e=>{
     const f=e.target.files[0];if(!f)return;
     try{
       if(f.size>524288)throw Error();
       const backup=Idle.decode(await f.text());
       if(show.open&&page==='settings')replace(backup)
     }catch{if($('loadError'))t('loadError','この記録を読み込めませんでした。現在の記録はそのままです。')}
   };
   $('new').onclick=()=>replace(null)
 }
 function replace(backup){
   modal('記録の置き換え', '<p>現在の育成記録を置き換えます。'+(backup?'第'+backup.gen+'代、Lv.'+Idle.level(backup)+'の記録に戻ります。':'世代、才能、物語、歴代の記録をすべて消去します。')+'</p><div class="row"><button class="soft" id="cancel">やめる</button><button class="gold" id="replace">'+(backup?'読み込む':'リセットする')+'</button></div>','replace');
   $('cancel').onclick=settings;
   $('replace').onclick=()=>{
     s=backup||Idle.newGame();stepTime(Date.now(),false);show.close();storage=true;save(true);
     if(master)master.gain.value=s.settings.sound?.64:0;
     prefs();renderStory(false);
     if(s.receipt)death(s.archive[0]);else notify('育成を開始しました')
   }
 }
 function death(r){
   setAuto(false);fx('death');save();update();const inherited='第'+s.gen+'代';
   modal('世代交代',pix('grave')+
     '<div class="center"><div>第'+r.gen+'代 ナギ　Lv.'+r.lv+'</div><div class="big bad">死亡　'+r.angle.toFixed(1)+'°</div><div class="alarm"><b>死因　'+esc(r.cause)+'</b><br><small>生存 '+time(r.life)+'　／　上限 45°</small><br>'+
     r.values.map((n,i)=>n?Idle.joints[i][0]+' '+(Math.abs(n)/10)+'°':'').filter(Boolean).join(' ＋ ')+'</div><h3>'+inherited+'のナギが着任しました</h3>'+
     '<p>「前任者から、動くなと聞いています」</p><p class="muted">Lv.1 から再開　継承ボーナス +'+Idle.legacy(s)+'%<br>物語・能力・才能・合格証はそのままです。</p></div>'+
     '<div class="row"><button id="retry" class="soft">試験に戻る</button><button id="resume" class="gold">物語に戻る</button></div>','death',false);
   const resume=again=>{s.receipt=false;save();show.close();fx('birth');renderStory(false);if(again)enterLab()};
   $('resume').onclick=()=>resume(false);$('retry').onclick=()=>resume(true)
 }
 function away(r){
   modal('おかえり、プロデューサー',pix(['sleep','dream','cat'][s.mode])+
    '<div class="center"><h3>'+time(r.ms)+' のあいだ、'+Idle.modes[s.mode]+'</h3><div class="big green">+'+r.gain+' EXP</div><p>'+Idle.stats[s.mode]+' +'+r.skill+'　／　Lv.'+Idle.level(s)+'</p>'+
    '<p>「私、一歩も動いてないよ。えらい？」</p><small>留守中の成長は１回８時間まで</small></div><button class="gold full" id="welcome">続きを読む</button>','away');
   $('body').querySelector('canvas').classList.add('grave');$('welcome').onclick=close
 }
 const openTest=setupLab(()=>s,{
   lost:r=>death(r),
   changed:()=>{update();editing=true},
   won:r=>{fx('won');save();update()}
 });
 function enterLab(){if(oldTab||s.receipt)return;finish();setAuto(false);fx('pick');openTest()}
 $('station').onclick=enterLab;
 lab.addEventListener('close',()=>{save();gate();update()});
 $('skills').onclick=skills;$('status').onclick=skills;
 $('diary').onclick=()=>diary('ancestry');$('chapBtn').onclick=()=>diary();$('backlog').onclick=()=>diary('log');
 $('settings').onclick=settings;$('audio').onclick=sound;
 $('next').onclick=()=>advance();
 $('auto').onclick=()=>{if(['choice','end'].includes(Idle.read(s).kind)){notify('選択肢ではオートが止まります');return}setAuto(!auto);fx('click')};
 document.querySelectorAll('[data-mode]').forEach((b,i)=>{
   b.onclick=()=>{
     stepTime();Idle.change(s,i);drawScene();update();save();fx('pick');
     notify(Idle.modes[i]+'　'+Idle.stats[i]+'育成中　+'+Number(Idle.rate(s).toFixed(2))+' EXP/秒')
   }
 });
 document.addEventListener('keydown',e=>{
   if(oldTab||e.ctrlKey||e.altKey||e.metaKey||lab.open||show.open||e.repeat)return;
   if(e.code==='KeyA')$('auto').click();
   if(e.code==='KeyT')enterLab();
   if(e.code==='KeyL')diary('log');
   if(e.code==='KeyM')sound();
   if((e.code==='Enter'||e.code==='Space')&&(!e.target.closest('button')||e.target===$('next'))){
     e.preventDefault();advance()
   }
 });
 function wake(){
   if(oldTab)return;
   if(document.hidden){setAuto(false);stepTime();save();return}
   try{if(storage&&(localStorage.getItem(key)||'')!==saved){conflict();return}}catch{storage=false}
   const result=stepTime(Date.now(),false);
   save();update();gate();
   if(result?.ms>=30000&&!show.open&&!lab.open)away(result)
 }
 document.addEventListener('visibilitychange',wake);
 window.addEventListener('pagehide',()=>{if(!document.hidden)stepTime();save()});
 window.addEventListener('pageshow',ev=>{if(ev.persisted)wake()});
 for(let i=0;i<19;i++){
   const item=document.createElement('i');item.style.cssText='left:'+((i*67)%95+2)+'%;top:'+((i*39.47)%91+3)+'%;animation-delay:-'+(i*.54)+'s;animation-duration:'+(4+i%7)+'s';
   $('dust').appendChild(item)
 }
 Pixels.all();prefs();renderStory(false);save();
 if(s.receipt)death(s.archive[0]);
 else if(bonus?.ms>=30000)away(bonus);
 else if(!storage)notify(invalid?'前の記録が読めないため、上書きせずに開始します':'この環境では自動保存できません');
 setInterval(()=>{
   if(oldTab||document.hidden)return;
   const now=Date.now();stepTime(now);update();gate();
   if(now-lastSave>(editing?250:1800)){save();editing=false}
   if(auto&&!reading&&!show.open&&!lab.open&&performance.now()>=autoAt){
     const data=Idle.read(s);
     if(data.kind==='line'||data.ready)advance()
   }
 },200);
 window.addEventListener('load',()=>pics.slice(1).forEach(src=>{const image=new Image();image.src=src}))
})();
