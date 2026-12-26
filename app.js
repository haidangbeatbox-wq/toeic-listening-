'use strict';
const $=s=>document.querySelector(s);
const app=$('#app'), modal=$('#dialog'), audio=$('#audio');
const parts=['Mô tả tranh','Hỏi đáp','Hội thoại','Bài nói ngắn'];
const bounds=[1,7,32,71,101], symbols=['image','message-circle','messages-square','mic'];
const nums=Array.from({length:100},(_,i)=>i+1), L='ABCD';
const part=n=>bounds.findLastIndex(x=>n>=x), range=p=>nums.slice(bounds[p]-1,bounds[p+1]-1);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ico=(s,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${s==='play'||s==='pause'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[s]}</svg>`;
const get=n=>lessons[n-1], track=q=>tracks[q.id];
const hasPic=q=>q.n<=6||[62,65,68,95,98].includes(q.id);
const pic=q=>`<button class="picture ${q.n===1?'portrait':''} ${q.n>6?'graph':''}" data-do="zoom" data-v="${q.id}" aria-label="Phóng to hình câu ${q.n}"><img src="${examPath}media/${q.id}.webp" alt="${q.n>6?'Hình thông tin của nhóm câu':'Tranh đề bài câu'} ${q.id}"><span>${ico('maximize-2',17)}</span></button>`;
const key=examStore(activeTest);
try{localStorage.setItem('nghene.lastTest',String(activeTest))}catch{}
let db={n:1,attempt:{},incorrect:[],saved:[],known:[],words:[],days:[],guide:true,speed:.8,exam:null};
try{Object.assign(db,JSON.parse(localStorage.getItem(key))||{})}catch{}
let page='learn',n=db.n,expanded=part(n),sel=null,result=false,review='wrong',quiz=null,exam=null,examReview=false,queue=null,repeat=false,viewWords='all',filterP=-1,mini=false;
let drill=null;
let timer,playing=null,frame,gen=0,lastClip=null;
const day=offset=>{let d=new Date();d.setDate(d.getDate()-offset);return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')};
function persist(done=false){if(done&&!db.days.includes(day(0)))db.days.push(day(0));try{localStorage.setItem(key,JSON.stringify(db));saveAvailable=true}catch{saveAvailable=false;toast('Trình duyệt chặn tự lưu. Hãy tải bản sao tiến độ.')}}
function streak(){let a=db.days.includes(day(0))?0:1,b=a;while(db.days.includes(day(a)))a++;return a-b}
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('#toast').classList.remove('show'),3000)}
const btn=(action,txt,cl='',v='',extra='')=>`<button data-do="${action}" data-v="${v}" class="${cl}" ${extra}>${txt}</button>`;
const ib=(action,icon,title,v='',cl='icon')=>btn(action,ico(icon),cl,v,`aria-label="${title}" title="${title}"`);
const togg=(list,v)=>list.includes(v)?list.filter(x=>x!==v):list.concat(v);
const bar=val=>`<div class="bar"><div style="width:${Math.min(100,val)}%"></div></div>`;
const count=()=>Object.keys(db.attempt).length;
const tabs=[['learn','headphones','Luyện nghe'],['dict','notebook-pen','Nghe điền từ'],['vocab','book-open','Từ vựng'],['review','history','Ôn tập'],['exam','clipboard-list','Thi thử']];
function header(){
 $('#header').innerHTML=`<div class="wrap top"><button data-do="home" class="brand"><img src="media/logo.svg" alt="">Nghe<span>Nè</span></button><nav aria-label="Điều hướng chính">${tabs.map(([id,ic,label])=>btn('nav',ico(ic,19)+label,page===id?'active':'',id,page===id?'aria-current="page"':'')).join('')}</nav><div class="user">
 ${btn('collection',testTitle+ico('chevron-down',17),'testSwitch','','aria-label="Chọn đề, đang mở '+testTitle+'" aria-haspopup="dialog" '+(exam?'disabled':''))}
 ${btn('progress','<svg width="22" height="25" viewBox="0 0 26 30"><path d="M14 1C17 9 2 10 3 20a10 10 0 1 0 20-1c0-5-3-8-4-10 0 4-2 6-3 6C19 7 15 2 14 1" fill="#ff822e"/><path d="M12 15c1 4-5 6-3 10 3 5 10 2 9-3 0-2-2-3-3-4 0 2-1 3-2 3 1-3 0-5-1-6" fill="#ffcf4e"/></svg>'+streak()+' ngày','streak','','aria-label="Chuỗi học '+streak()+' ngày"')}${btn('progress','<img src="media/milo.svg" alt="">','avatar','','aria-label="Tiến độ cá nhân"')}</div></div>`;
}
function sidebar(){
 const done=count();
 return `<div class="course panel"><div class="courseHead"><div class="row"><h2>${testTitle}</h2><span class="tag">ETS 2023</span></div><div class="row prog"><span>${done}/100 câu</span><b>${done}%</b></div>${bar(done)}</div>
 <div class="parts">${parts.map((p,i)=>`<section class="part p${i} ${part(n)===i?'current':''}"><button class="partName" data-do="expand" data-v="${i}" aria-expanded="${expanded===i}"><span class="badge">${ico(symbols[i],21)}</span><span><b>Part ${i+1}</b><small>${p}</small></span>${ico(expanded===i?'chevron-down':'chevron-right',18)}</button>
 ${expanded===i?i>=2?groupNavigation(i):`<div class="numbers">${range(i).map(k=>btn('jump',k,k===n?'here':db.incorrect.includes(k)?'miss':db.attempt[k]!=null?'done':'',k,'aria-label="Câu '+k+'"')).join('')}</div>`:''}</section>`).join('')}</div></div>
 <section class="goal"><div><b>${ico('target',19)} Mục tiêu</b><h2>400<span>+</span></h2><p>TOEIC Listening</p>${btn('path','Xem lộ trình','soft')}</div><img src="media/milo.svg" alt=""></section>`;
}
function player(q){
 const t=track(q),span=lessonSpan(q),dur=span[1]-span[0],a=t.wave;
 let h=Array.from({length:56},(_,i)=>{let window=a.slice(Math.floor(i*a.length/56),Math.ceil((i+1)*a.length/56));return Math.max(9,Math.round(93*Math.pow(Math.max(...window)/Math.max(...a),1.5)))});
 return `<div class="player"><div class="playline">${ib('play','play','Phát bài nghe','','play')}<div class="wave"><div id="bars">${h.map(x=>`<i style="height:${x}%"></i>`).join('')}</div><input aria-label="Tua bài nghe" type="range" id="seek" min="0" max="${dur}" value="0" step=".01"></div></div>
 <div class="playtools"><span class="time"><span id="elapsed">0:00</span> / ${time(dur)}</span><span class="speed"><span id="rate">${db.speed}x</span>${ico('chevron-down',14)}<select aria-label="Tốc độ nghe" id="speed">${[.5,.65,.75,.8,.9,1,1.25].map(x=>`<option ${db.speed===x?'selected':''} value="${x}">${x}x</option>`).join('')}</select></span>${ib('restart','rotate-ccw','Nghe lại từ đầu')}${ib('loop','repeat','Lặp lại đoạn nghe','',repeat?'icon on':'icon')}</div></div>`;
}
const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const step=(a,label)=>`<h3 class="step">${db.guide?`<span>${a}</span>`:''}${label}</h3>`;
function options(q,chosen,done=false,isExam=false){
 const long=q.n>=32;
 return `<div class="choices ${long?'long':''}" role="group" aria-label="Chọn đáp án câu ${q.n}">${q.en.map((txt,i)=>btn(isExam?'examChoice':'choice',`<strong>${L[i]}</strong>${long?`<span>${esc(txt)}${!isExam&&done?`<small>${q.vi[i]}</small>`:''}</span>`:''}`,done?(q.answer===i?'correct':chosen===i?'wrong':''):i===chosen?'picked':'',i,`data-q="${q.n}" aria-pressed="${chosen===i}" ${done?'disabled':''}`)).join('')}</div>`;
}
function saveButton(q){return btn('save',ico('bookmark',18)+(db.saved.includes(q.n)?'Đã lưu':'Lưu câu'),db.saved.includes(q.n)?'thin on':'thin',q.n,'aria-pressed="'+db.saved.includes(q.n)+'"')}
function answerBox(q){
 const ok=sel===q.answer,t=track(q);
 return `<section class="feedback ${ok?'yes':'no'}" id="feedback" tabindex="-1"><h3>${ico(ok?'circle-check':'info',22)} ${ok?'Chính xác!':sel==null?'Bạn đã bỏ qua câu này.':'Chưa đúng, cùng nghe lại nhé!'} Đáp án ${L[q.answer]}</h3>
 ${q.n>6?`<p><strong>${esc(q.question)}</strong><br>${q.viet}</p>`:''}
 ${sel!=null&&!ok?`<p>Bạn chọn ${L[sel]} · ${q.vi[sel]}</p>`:''}
 <p><strong>${L[q.answer]}. ${esc(q.en[q.answer])}</strong><br>${q.vi[q.answer]}</p><p>${q.ex}</p>
 <div class="actions">${btn('cue',ico('volume-2',18)+(activeTest>1&&q.n>31?'Nghe đoạn gợi ý':'Nghe đoạn chứa đáp án'),'soft')}${btn('redo',ico('rotate-ccw',17)+'Tự làm lại','thin')}</div></section>`;
}
function split(q){
 const t=track(q);
 return `<div class="clips" id="clips"><p>${q.n>=32?'Nghe riêng phần liên quan đến câu này. Đọc lại câu hỏi và nghe thêm một lần.':'Bấm từng nút để nghe riêng. Đọc nhại theo hai lần, rồi nghe lại cả câu.'}</p><div class="actions">${q.n>=32?btn('cue',ico('volume-2',17)+'Nghe đoạn gợi ý','soft'):t.clips.map((c,i)=>btn('clip',ico('volume-2',17)+(q.n>6&&i===0?'Câu hỏi':L[i-(q.n>6)]),'soft',i)).join('')}</div></div>`;
}
function script(q){
 const long=q.n>=32;
 const summary=long?`<h3>Hiểu nhanh cả đoạn</h3><p>${track(q).summary}</p>`:'';
 const choices=long?`<h3 class="scriptQ">Câu hỏi và lựa chọn</h3><p><b>${esc(q.question)}</b><br>${q.viet}</p>
 ${q.en.map((x,k)=>`<div class="scriptline"><div><b>${L[k]}. ${esc(x)}</b><small>${q.vi[k]}</small></div></div>`).join('')}`:'';
 return `<div class="script" id="script" data-track="${q.id}">${summary}${transcript(q)}${choices}<small>Lời nghe tham khảo được chép từ bản ghi, có thể sai khác ở tên riêng.</small></div>`;
}
// Keep drafts per occurrence. The same word in two recordings may have different meanings.
const typedForm=text=>text.normalize('NFKC').trim().toLowerCase().replace(/[‘’ʼ`]/g,"'").replace(/[‐‑–—-]/g,' ').replace(/\s+/g,' ').replace(/[.?!,]+$/,'').trim();
function readTyping(values){
 const drafts={};
 for(const {id} of words){
  const v=values?.[id];
  if(typeof v==='string'&&v.length)drafts[id]=v.slice(0,96).replace(/[\r\n]/g,' ')
 }
 return copyAliasProgress(drafts,'typed')
}
const draft=(q,i)=>db.typed[wordKey(q,i)]||'';
const typedRight=(q,i)=>typedForm(draft(q,i))===typedForm(q.words[i][0]);
const typedCount=q=>q.words.filter((_,i)=>typedRight(q,i)).length;
const typedAll=q=>typedCount(q)===q.words.length;
function typeState(q,i,submitted=false){
 const val=typedForm(draft(q,i)),target=typedForm(q.words[i][0]);
 if(val===target)return ['right','Đã gõ đúng'];
 if(!submitted&&target.startsWith(val))return ['',''];
 if(!val)return ['error','Gõ lại chữ bên trái'];
 if(target.startsWith(val))return ['error','Chưa đủ chữ'];
 const source=target.split(' '),entry=val.split(' ');
 const j=source.findIndex((x,k)=>x!==entry[k]);
 return ['error',j<0?'Thừa từ ở cuối':source.length===1?'Xem lại chính tả':'Xem lại từ thứ '+(j+1)]
}
function typingField(q,i){
 const [status,msg]=typeState(q,i);
 return `<label class="copyTerm ${status}"><input type="text" data-type="${i}" lang="en" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="96" enterkeyhint="${i===q.words.length-1?'done':'next'}" aria-label="Gõ lại ${esc(q.words[i][0])}" aria-invalid="${status==='error'}" aria-keyshortcuts="1 2" aria-describedby="typeNote${i} keys${i}" placeholder="Gõ lại" value="${esc(draft(q,i))}"><span class="typeMark">${ico('check',18)}</span><small role="status" id="typeNote${i}">${msg}</small><span class="wordKeys" id="keys${i}"><kbd>1</kbd> Cả câu <kbd>2</kbd> Từ / cụm từ</span></label>`
}
function wordRow(q,w,i,sheet=q,idx=i){
 const id=q.n+'-'+i,marked=db.words.includes(id),canType=page==='learn'&&!examReview;
 return `<div class="wordRow termRow ${canType?'toCopy':''}" data-term="${id}">
 ${ib('wordSound','volume-2','Nghe '+esc(w[0]),id,'icon audioWord')}
 <div class="termText"><b lang="en">${esc(w[0])}</b><small class="viKara" lang="vi">${viWords(w[1])}</small>
 ${btn('wordLine',wordLink(q,i),'listenLine',id,'aria-expanded="false" aria-controls="line-'+id+'"')}</div>
 ${canType?typingField(sheet,idx):''}
 ${page==='vocab'?btn('jump','Câu '+q.n,'thin',q.n):''}
 ${ib('wordSave','bookmark',marked?'Bỏ lưu từ':'Lưu từ',id,marked?'icon on':'icon')}
 <section class="inContext" id="line-${id}" hidden></section></div>`
}
function wordPanel(q){
 const reviewOnly=examReview,open=result||q.words.some((_,i)=>draft(q,i));
 return `<details class="panel basics" ${open?'open':''}><summary>${ico('book-open',21)}Từ vựng cần nhớ <span class="tag" id="typeCount" aria-live="polite">${reviewOnly?q.words.length+' từ':typedCount(q)+'/'+q.words.length}</span>${ico('chevron-down',19)}</summary>
 ${reviewOnly?'':`<div id="typeGuide" class="typeGuide">${typeGuide(q)}</div>`}
 ${q.words.map((w,i)=>wordRow(q,w,i)).join('')}
 </details>`
}
// A completed pair belongs to a single occurrence, like the typing activity.
const isPaired=(q,i)=>db.matches[wordKey(q,i)]===q.words[i][1];
const pairedCount=q=>q.words.filter((_,i)=>isPaired(q,i)).length;
const pairedAll=q=>pairedCount(q)===q.words.length;
const lessonReady=q=>typedAll(q)&&pairedAll(q);
function readMatches(raw){
 const valid={};
 for(const {id,w,q,i} of words){
  const value=raw?.[id];
  if(value&&(value===w[1]||value===q.oldMeanings?.[i]))valid[id]=w[1]
 }
 return copyAliasProgress(valid,'match')
}
// Keep each layout stable on reload. Sattolo's shuffle avoids aligned answers.
function meaningOrder(q){
 const order=q.words.map((_,i)=>i);
 let seed=activeTest*1009+q.n*7919;
 for(let i=order.length-1;i>0;i--){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const j=Math.floor(seed/4294967296*i);
  [order[i],order[j]]=[order[j],order[i]]
 }
 return order
}
let pairPick=null;
function pairLines(q,order){
 return q.words.map((_,i)=>{
  if(!isPaired(q,i))return '';
  const a=i*100+50,b=order.indexOf(i)*100+50;
  const d=`M0 ${a} C 44 ${a} 56 ${b} 100 ${b}`;
  return `<path d="${d}" stroke="white" stroke-width="5"/><path d="${d}" stroke="#32ac87" stroke-width="2"/>`
 }).join('')
}
function pairMessage(q){
 return pairedAll(q)?(q.sheet&&!pairedAll(q.sheet)?'Đã nối đúng lượt này. Bấm “Nối tiếp” để luyện lượt sau.':'Đã nối đúng tất cả các cặp!'): 'Bấm từ tiếng Anh để nghe, rồi chọn nghĩa tiếng Việt.'
}
function matchPanel(q){
 pairPick=null;
 if(examReview)return '';
 const all=q.sheet||q,total=q.words.length,done=pairedCount(all),order=meaningOrder(q);
 const item=(side,i)=>{
  const en=side==='en',ok=isPaired(q,i);
  const icon=ok?i+1:en?ico('volume-2',16):'';
  const text=esc(q.words[i][en?0:1]);
  return btn(en?'pairEn':'pairVi','<span class="pairBadge">'+icon+'</span><span>'+text+'</span>',
   'pairItem '+side+(ok?' paired':''),i,
   'lang="'+side+'" '+(ok?'disabled aria-pressed="true"':'aria-pressed="false"'))
 };
 return `<details class="panel pairPanel ${pairedAll(all)?'donePairs':''}" id="pairPanel" ${result||typedAll(q)||done?'open':''}>
  <summary>${ico('route',21)}Nối từ với nghĩa <span class="tag" id="pairCount">${done}/${all.words.length}</span>${ico('chevron-down',19)}</summary>
  ${q.sheet?'<div id="rounds">'+roundStatus(all)+'</div>':''}
  <div class="pairStatus ${done===total?'good':''}" id="pairStatus" role="status" aria-live="polite">${pairMessage(q)}</div>
  <div class="pairHead"><span>Tiếng Anh</span><span>Nghĩa tiếng Việt</span></div>
  <div class="pairGrid">
   ${order.map((right,left)=>item('en',left)+item('vi',right)).join('')}
   <svg class="pairLines" viewBox="0 0 100 ${total*100}" preserveAspectRatio="none" aria-hidden="true">${pairLines(q,order)}</svg>
  </div>
 </details>`
}
function pairFeedback(message,kind=''){
 const status=$('#pairStatus');
 status.className='pairStatus '+kind;status.textContent=message
}
function pairClick(q,button,keyboard){
 const i=Number(button.dataset.v),en=button.dataset.do==='pairEn';
 if(page!=='learn'||examReview||!q.words[i]||isPaired(q,i))return;
 const board=$('#pairPanel');
 const target=(isEn,index)=>board.querySelector('[data-do="'+(isEn?'pairEn':'pairVi')+'"][data-v="'+index+'"]');
 const firstOpen=isEn=>board.querySelector('.pairItem.'+(isEn?'en':'vi')+':not(:disabled)');
 board.querySelectorAll('.hintPair').forEach(tile=>tile.querySelector('.pairBadge').innerHTML=tile.classList.contains('en')?ico('volume-2',16):'');
 board.querySelectorAll('.mismatch,.hintPair').forEach(el=>el.classList.remove('mismatch','hintPair'));
 if(!pairPick||pairPick.en===en){
  if(pairPick)target(en,pairPick.i).setAttribute('aria-pressed','false');
  pairPick={i,en,errors:0};
  button.setAttribute('aria-pressed','true');
  if(en)say(wordKey(q,i),null);
  pairFeedback((en?'Chọn nghĩa của “':'Chọn từ tiếng Anh có nghĩa là “')+q.words[i][en?0:1]+'”.');
  if(keyboard)firstOpen(!en)?.focus();
  return
 }
 const word=en?i:pairPick.i;
 if(i!==pairPick.i){
  button.classList.add('mismatch');
  pairPick.errors++;
  say(wordKey(q,word),null,.72);
  if(pairPick.errors>=2){
   const hint=target(en,pairPick.i);hint.classList.add('hintPair');
   hint.querySelector('.pairBadge').innerHTML=ico('lightbulb',17);
   pairFeedback('Thử ô có bóng đèn nhé. Bấm vào ô đó để nối cặp.','retry')
  }else pairFeedback('Chưa khớp. Giữ ô tím và thử ô khác ở cột bên kia nhé.','retry');
  return
 }
 if(en)say(wordKey(q,i),null);
 db.matches[wordKey(q,i)]=q.words[i][1];
 pairPick=null;
 for(const side of [true,false]){
  const tile=target(side,i);
  tile.disabled=true;tile.classList.add('paired');tile.setAttribute('aria-pressed','true');
  tile.querySelector('.pairBadge').textContent=i+1
 }
 board.querySelector('.pairLines').innerHTML=pairLines(q,meaningOrder(q));
 const all=q.sheet||q;
 $('#pairCount').textContent=pairedCount(all)+'/'+all.words.length;
 board.classList.toggle('donePairs',pairedAll(all));
 if(q.sheet)$('#rounds').innerHTML=roundStatus(all);
 const complete=pairedAll(q);
 pairFeedback(complete?pairMessage(q):'Đúng rồi! “'+q.words[i][0]+'” nghĩa là “'+q.words[i][1]+'”.','good');
 updateLessonGate(q);persist(true);
 if(keyboard){
  if(complete&&q.sheet&&!pairedAll(all))$('[data-do=groupUnfinished]').focus();
  else if(complete)goToTyping();
  else firstOpen(true)?.focus()
 }
}
function updateLessonGate(q){
 if(q.n>=32){
  const s=workbook();
  $('#typeGuide').textContent=bookGuide(s);
  $('#wordAction').innerHTML=nextWordAction(s);
  $('#groupActions').innerHTML=groupActions();
  return
 }
 const ready=lessonReady(q);
 $('#typeGuide').innerHTML=typeGuide(q);
 const reminder=$('#typingReminder');
 if(reminder)reminder.innerHTML=typingReminder(q);
 document.querySelectorAll('[data-type-gate]').forEach(b=>{
  b.disabled=!ready;
  if(b.dataset.do==='next')b.innerHTML=nextLabel(q,ready)
 })
}
function typeGuide(q){
 if(!typedAll(q))return ico('pen-line',18)+'<span>Nghe và gõ lại từng từ, sau đó nối từ với nghĩa ở phần dưới.</span>';
 if(!pairedAll(q))return ico('circle-check',19)+'Đã gõ đúng hết. Tiếp theo, nối từ với nghĩa ở phần dưới nhé.';
 return ico('circle-check',19)+(result?'Đã gõ và nối đúng hết. Bạn có thể chuyển câu.':'Đã gõ và nối đúng hết. Hãy chọn đáp án và bấm Kiểm tra.')
}
function updateTyping(q,i,submitted=false){
 const input=$('[data-type="'+i+'"]'),box=input.closest('label');
 const [status,msg]=typeState(q,i,submitted);
 box.className='copyTerm '+status;
 input.setAttribute('aria-invalid',status==='error');
 const note=box.querySelector('small');if(note.textContent!==msg)note.textContent=msg;
 const count=typedCount(q),done=count===q.words.length;
 const label=count+'/'+q.words.length,tag=$('#typeCount');
 if(tag.textContent!==label){
  tag.textContent=label;
  if(done)$('#pairPanel').open=true;
  updateLessonGate(q)
 }
 return status
}
function goToTyping(start=0){
 if(page!=='learn'||examReview||n!==db.n)go(db.n,db.checked,false,null);
 if(n>=32&&!result)return requireGroup();
 const q=wordExercise(),length=q.words.length;
 for(let offset=0;offset<length;offset++){
  const i=(start+offset)%length;
  if(!typedRight(q,i)){
   $('.basics').open=true;
   const field=$('[data-type="'+i+'"]');
   field.focus({preventScroll:true});field.scrollIntoView({block:'center',behavior:'smooth'});
   return
  }
 }
 if(!pairedAll(q)){
  if(n>=32)return openUnfinished();
  $('#pairPanel').open=true;
  const field=$('#pairPanel .en:not(:disabled)');
  field?.focus({preventScroll:true});
  $('#pairPanel').scrollIntoView({block:'nearest',behavior:'smooth'});
  return
 }
 const target=$(result?'[data-do=next]':'#check');
 if(n>=32)target?.scrollIntoView({block:'center',behavior:'smooth'});
 target?.focus()
}
function requireTyping(){
 if(db.n>=32)return requireGroup();
 modal.close();goToTyping();
 toast((typedAll(get(db.n))?'Nối đúng hết các cặp ở câu ':'Gõ đúng hết từ vựng câu ')+db.n+' để chuyển câu nhé.')
}
function showWordLine(id,b){
 const x=byId(id),info=x.q.extra?.[x.i],printed=info?.kind;
 const [j,heard]=printed?[info.index,info.text]:x.q.heard[x.i];
 const panel=$('#line-'+id);
 // Only the explicit show/hide control toggles. Replays keep the field focused.
 if(!panel.hidden&&b?.dataset.do==='wordLine'){
  if(panel.contains(playing?.source))stopAudio();
  panel.hidden=true;b.setAttribute('aria-expanded','false');b.innerHTML=wordLink(x.q,x.i);return
 }
 if(panel.hidden){
  document.querySelectorAll('.inContext:not([hidden])').forEach(el=>{
   if(el.contains(playing?.source))stopAudio();
   el.hidden=true;const opener=el.parentElement.querySelector('.listenLine');
   opener.setAttribute('aria-expanded','false');const last=byId(opener.dataset.v);opener.innerHTML=wordLink(last.q,last.i)
  });
  const line=printed?(printed===1?[x.q.question,x.q.viet]:[x.q.en[j],x.q.vi[j]]):track(x.q).lines[j];
  const pos=line[0].indexOf(heard),after=pos+heard.length;
  const label=printed===1?'Câu hỏi '+x.q.n:'Phương án '+x.q.n+L[j]+' · '+(j===x.q.answer?'Đáp án đúng':'Phương án nhiễu');
  const replay=btn('replayLine',ico(printed?'volume-2':'rotate-ccw',15)+(printed?'Nghe giọng đọc mẫu':'Nghe lại cả câu'),'soft',id);
  panel.innerHTML=`<p lang="en">${esc(line[0].slice(0,pos))}<mark>${esc(heard)}</mark>${esc(line[0].slice(after))}</p><p class="viKara" lang="vi">${viWords(line[1])}</p>${printed?'<small>'+label+'</small>':''}${replay}`;
  panel.hidden=false;
  const opener=panel.parentElement.querySelector('.listenLine');
  opener.setAttribute('aria-expanded','true');opener.innerHTML=ico('chevron-down',14)+'Ẩn câu';
 }
 // Keep the translation in view without moving the caret out of the input.
 panel.parentElement.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 const source=panel.querySelector('button'),rate=Math.min(db.speed,1);
 if(!printed)playLine(x.q,j,source,rate);
 else if(b?.dataset.do!=='wordLine'){
  const part=printed===1?'q':L[j];
  playShort('reading/'+activeTest+'/'+x.q.n+'-'+part+'.mp3',source,rate)
 }
}
function typingReminder(q){
 const left=q.words.length-typedCount(q);
 return left?btn('typeMissing',ico('pen-line',16)+'Còn '+left+' ô cần gõ'+ico('chevron-right',15),'thin')
  :!pairedAll(q)?btn('typeMissing',ico('route',16)+'Còn '+(q.words.length-pairedCount(q))+' cặp cần nối','thin')
  :ico('circle-check',18)+'Đã gõ và nối đúng tất cả các từ.'
}
function nextLabel(q,ready){
 const last=queue?queue.at(-1)===q.n:q.n===100;
 return (ready?'':ico('lock',16))+(last?'Xem kết quả':'Câu tiếp theo')+(ready&&!last?ico('chevron-right',18):'')
}
function lessonActions(q){
 const ready=examReview||lessonReady(q),first=queue?queue[0]===q.n:q.n===1;
 const gate=ready?'data-type-gate':'data-type-gate disabled';
 return `<div class="bottom row ${result&&!examReview?'afterTerms':''}">${btn('prev',ico('chevron-left',18)+'Câu trước','outline','',first?'disabled':gate)}${result?btn('next',nextLabel(q,ready),'primary','',gate):btn('check',ico('circle-check',19)+'Kiểm tra','primary','','id="check"')}</div>`
}
document.addEventListener('input',e=>{
 const field=e.target;
 if(!field.matches('[data-type]')||page!=='learn'||examReview)return;
 const i=+field.dataset.type,q=wordExercise();
 db.typed[wordKey(q,i)]=field.value.slice(0,96);
 updateTyping(q,i);persist();
});
// Follow the focused vocabulary row, including the separate workbook order in Parts 3–4.
document.addEventListener('keydown',e=>{
 if((e.key!=='1'&&e.key!=='2')||e.defaultPrevented||e.isComposing||e.keyCode===229||
    e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||modal.open||!['learn','vocab'].includes(page))return;
 const row=e.target.closest('.wordRow[data-term]');
 if(!row||!e.target.matches('input[data-type],button'))return;
 const id=row.dataset.term;
 // Allow the literal digit where it belongs, e.g. “starts in 15 minutes”.
 if(e.target.matches('input')){
  const prefix=e.target.value.slice(0,e.target.selectionStart)+e.key;
  if(typedForm(byId(id).w[0]).startsWith(typedForm(prefix)))return
 }
 e.preventDefault();
 if(e.repeat)return;
 if(e.key==='2')say(id,row.querySelector('.audioWord'));
 else showWordLine(id)
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'||e.isComposing||!e.target.matches('[data-type]')||page!=='learn'||examReview||modal.open)return;
 e.preventDefault();
 const i=+e.target.dataset.type,q=wordExercise();
 if(updateTyping(q,i,true)==='right')goToTyping(i+1);
 else{
  say(wordKey(q,i),e.target.closest('.wordRow').querySelector('.audioWord'));
  e.target.select()
 }
});
function lesson(){
 if(n>=32)return groupLesson();
 const q=get(n),p=part(n),guide=db.guide;
 const countText=queue?`Ôn tập · ${queue.indexOf(n)+1}/${queue.length}`:`Câu ${bounds[p]}–${bounds[p+1]-1}`;

 const hint=guide&&!examReview?`<div class="hint">${step(1,p===0?'Quan sát tranh':'Xác định điều cần nghe')}<p>${q.hint}</p></div>`:'';
 const listening=`<div>${step(2,p===0?'Nghe 4 câu mô tả':'Nghe câu hỏi và 3 lời đáp')}${player(q)}</div>`;
 const answers=`<div>${step(3,p===0?'Chọn đáp án đúng':'Chọn lời đáp phù hợp')}${options(q,sel,result)}</div>`;
 return `<div class="layout wrap"><aside id="side">${sidebar()}</aside><article>
 <div class="titleRow"><div class="title"><span class="label">Part ${p+1}</span><h1>${parts[p]}</h1></div><div class="headActions">${btn('guide',`<span class="modeText">Học từng bước</span><span class="switch ${guide?'on':''}"></span>`,'mode','','role="switch" aria-label="Học từng bước" aria-checked="'+guide+'"')}${btn('drawer',ico('list-music',20),'icon mobile','','aria-label="Chọn câu và phần học"')}</div></div>
 ${queue?`<div class="reviewBanner">${countText} ${btn('finishQueue','Kết thúc ôn','thin')}</div>`:''}
 <section class="panel lesson">
 <div class="questionHead row"><h2>Câu ${String(n).padStart(2,'0')} <span>${p===0?'/ 06':'· '+(n-6)+' / 25'}</span></h2><div id="save">${saveButton(q)}</div></div>
 <div class="exercise ${p===0?'photo':'listen'} ${!guide?'solo':''}">
 ${hasPic(q)&&p===0?pic(q):''}
 <div class="task">${hint}${listening}${answers}</div>
 </div>
 <div class="assist">${btn('mini',ico('ear',18)+'Nghe từng câu',mini?'thin on':'thin')}${btn('text',ico('file-text',18)+'Lời thoại','thin')}${btn('tips',ico('lightbulb',18)+'Gợi ý','thin')}</div>
 <div id="extra">${mini?split(q):''}</div>
 ${result?answerBox(q):''}
 ${!result||examReview?lessonActions(q):''}</section>
 ${wordPanel(q)}
 ${matchPanel(q)}
 ${listeningPractice(q)}
 ${result&&!examReview?`<div id="typingReminder" aria-live="polite">${typingReminder(q)}</div>`+lessonActions(q):''}
 <div class="source">ETS 2023 · ${testTitle} · ${countText} ${btn('about','Nguồn học liệu','thin')}</div>
 </article></div>`;
}
function go(k,show=false,fromExam=false,nextQueue=queue,retry=false){
 if(!fromExam&&unitId(k)!==unitId(db.n)&&!readyToLeave(db.n))return requireTyping();
 queue=nextQueue?unitList(nextQueue):null;
 stopAudio();page='learn';db.lastMode='learn';n=k;expanded=part(n);result=show;examReview=fromExam;sel=show?(fromExam?db.exam.ans[k]:db.attempt[k]):null;mini=false;repeat=false;
 if(!fromExam){
  if(k!==db.n||show||db.checked)delete db.pendingChoice;
  db.n=k;
  if(k>=32)initGroup(retry&&db.groupDraft?.id!==unitId(k));
  else{
   delete db.groupDraft;
   db.checked=show;if(!show)sel=db.pendingChoice??null
  }
  persist()
 }
 render();
}
function render(top=true){
 stopAudio();header();
 app.innerHTML=page==='dict'?dictPage():page==='learn'?lesson():page==='vocab'?vocab():page==='review'?reviewPage():exam?examRun():examPage();
 if(top)window.scrollTo(0,0);
}
function navigate(dest){if(exam)return confirmExam();queue=null;page=dest;quiz=null;dictMessage='';db.lastMode=dest==='dict'?'dict':dest==='exam'&&db.inProgress?'exam':'learn';persist();if(dest==='learn')go(db.n,db.checked);else render()}
function graded(){
 if(n>=32)return checkGroup();
 if(sel==null){toast('Hãy chọn một đáp án trước khi kiểm tra nhé.');return}
 const q=get(n);db.attempt[n]=sel;
 db.incorrect=db.incorrect.filter(k=>k!==n);
 if(sel!==q.answer)db.incorrect.push(n);
 delete db.pendingChoice;db.checked=true;persist(true);result=true;mini=false;render(false);
 $('#feedback').scrollIntoView({block:'nearest',behavior:'smooth'});
}
function move(d){
 if(!examReview&&!readyToLeave(n))return requireTyping();
 const id=unitId(n);
 let k=queue?queue[queue.indexOf(id)+d]:d===1?id+(id>=32?3:1):id<=1?0:unitId(id-1);
 if(!k||k>100){if(queue){const e=examReview;queue=null;navigate(e?'exam':'review');toast('Đã ôn hết lượt này!')}else showProgress();return}
 go(k,examReview,examReview,queue,!!queue&&d>0)
}
function paint(t=0){
 const seek=$('#seek');if(!seek)return;
 seek.value=t;$('#elapsed').textContent=time(t);
 const bars=$('#bars').children;
 for(let i=0;i<bars.length;i++)bars[i].classList.toggle('played',i/bars.length<t/seek.max)
}
function playIcon(on,paused=false){
 const transcriptButton=$('[data-do=scriptPlay]');
 if(transcriptButton)transcriptButton.innerHTML=scriptPlayLabel(on,paused);
 const b=$('.play');if(b){b.innerHTML=ico(on?'pause':'play',24);b.title=on?'Tạm dừng':'Phát bài nghe';b.setAttribute('aria-label',b.title)}
}
function stopAudio(paused=false){
 if(!paused)clearKaraoke();
 if(playing?.dict)endDictAudio();gen++;cancelAnimationFrame(frame);audio.pause();audio.onended=audio.onerror=audio.ontimeupdate=null;playing=null;lastClip=null;playIcon(false,paused);
 document.querySelectorAll('.sounding').forEach(b=>b.classList.remove('sounding'))
}
async function playTrack(q,span=lessonSpan(q),start=span[0],source=null,rate=db.speed,finish=null){
 stopAudio();const id=gen;const url=mediaUrl('audio/'+q.id+'.mp3');
 if(audio.getAttribute('src')!==url){audio.src=url;audio.load()}
 playing={q,span,finish,source,rate};lastClip=playing;
 audio.playbackRate=rate;audio.currentTime=start;
 if(source)source.classList.add('sounding');
 playIcon(true);
 function end(){
  if(id!==gen)return;
  if(finish){stopAudio();finish();return}
  if(repeat){playTrack(q,span,span[0],source,rate);return}
  stopAudio();paint(0)
 }
 audio.onended=end;
 const tick=()=>{
  if(id!==gen)return;
  const v=audio.currentTime;
  if(!audio.seeking&&v>=span[1])return end();
  if(!finish){
   paint(Math.max(0,v-lessonSpan(q)[0]));
   syncTranscript(q.id,v-mp3Delay(),null,null,true)
  }
  else if($('#examtime'))$('#examtime').textContent=time(v)+' / '+time(span[1]);
  frame=requestAnimationFrame(tick)
 };
 try{await audio.play();if(id===gen){audio.playbackRate=rate;tick()}}
 catch(e){if(id===gen){stopAudio();if(exam){exam.paused=true;updateExamAudio()}toast('Chưa phát được âm thanh. Bấm phát lại để thử lần nữa.')}}
}
function togglePlay(){
 if(playing&&!playing.short){const old=playing;stopAudio(true);lastClip=old;return}
 const q=get(n),a=lessonSpan(q);
 let t=+$('#seek').value+a[0];
 const x=lastClip;
 if(x&&x.q===q&&t>=x.span[0]&&t<x.span[1])return playTrack(q,x.span,t,x.source,x.rate);
 playTrack(q,a,t>=a[1]-.05?a[0]:t)
}
// Short listening exercises use standalone media. A word/line must never
// load a full recording, even if seeking fails or the page is in the background.
function testCollection(){
 if(exam)return;
 stopAudio();
 let answered=0,done=0;
 const cards=examNumbers.map(t=>{
  let state={};
  if(t===activeTest)state=db;
  else try{state=JSON.parse(localStorage.getItem(examStore(t)))||{}}catch{}
  const count=Math.min(100,Object.keys(state.attempt||{}).length);
  const rows=state.dict?.rows;
  const completed=t===activeTest?dictDone():Array.isArray(rows)?rows.filter(x=>x?.finished).length:0;
  answered+=count;done+=completed;
  const current=t===activeTest;
  const link=new URL(location.href);link.searchParams.set('test',String(t));link.hash='';
  return '<a class="examTile '+(current?'current':'')+'" href="'+esc(link.href)+'" '+(current?'data-current aria-current="page"':'')+'>'+
   '<span class="row"><b>'+examLabel(t)+'</b>'+(current?'<span class="activeLabel">Đang mở</span>'+ico('circle-check',17):ico('chevron-right',17))+'</span>'+
   bar(count)+'<span class="row marks"><small>'+ico('headphones',15)+'Đã làm '+count+'/100</small><small>'+ico('notebook-pen',15)+'Điền từ '+completed+'/100</small></span></a>'
 }).join('');
 dialog('Chọn đề ETS 2023','<p class="libraryInfo">Bạn đã làm <b>'+answered+'/1.000</b> câu nghe và hoàn thành <b>'+done+'/1.000</b> câu điền từ.</p><div class="libraryGrid">'+cards+'</div><p class="libraryFoot">'+ico('bookmark',16)+'Mỗi đề lưu riêng trên trình duyệt này. Chọn đề để tiếp tục học.</p>','collection');
 modal.querySelectorAll('.examTile').forEach(link=>link.addEventListener('click',e=>{
   if(link.hasAttribute('data-current')){e.preventDefault();modal.close();return}
   persist();stopAudio();
 }));
}
function mediaUrl(path){
 if(path.startsWith('reading/'))return path;
 if(path.startsWith('vocab/')){
  const x=byId(path.slice(6,-4));
  if(x?.q.extra?.[x.i])return 'data:audio/mpeg;base64,'+wordAudio[x.w[0]]
 }
 if(activeTest===1)return path;
 const clip=clipMap[path];
 if(clip){
  // Independently encoded 24 ms MP3 frames are exactly 128 base64 characters.
  const [id,start,end]=clip;
  return 'data:audio/mpeg;base64,'+recordings[id].slice(start*128,end*128)
 }
 const match=/^audio\/([0-9]+)\.mp3$/.exec(path);
 if(match&&recordings[match[1]])return 'data:audio/mpeg;base64,'+recordings[match[1]];
 throw Error('Missing audio clip '+path);
}

async function playShort(path,source,rate,dict=false){
 stopAudio();
 const token=gen;
 playing={short:true,source,rate,dict};
 source?.classList.add('sounding');
 const fail=()=>{
  if(token!==gen)return;
  stopAudio();toast('Không phát được đoạn này. Hãy bấm nghe lại nhé.')
 };
 audio.onended=()=>{if(token===gen)stopAudio()};
 audio.onerror=fail;
 try{
  audio.loop=false;
  audio.src=mediaUrl(path);
  audio.playbackRate=rate;
  if(dict)audio.ontimeupdate=()=>{
   if(token===gen)dictPaint(phrase().span[0]+audio.currentTime)
  };
  await audio.play();
  if(token===gen){
   audio.playbackRate=playing.rate;
   if(!dict)followShortClip(path,source,token);
   if(source?.id==='drillReplay')recordHeard(source,source.dataset.v)
  }
 }catch{fail()}
}
function say(id,source,rate){
 const word=byId(id);
 if(!word)return;
 const recorded=!word.q.extra?.[word.i]&&(activeTest>1||word.i>=(word.q.n<=31?2:1));
 return playShort('vocab/'+id+'.mp3',source,rate??(recorded?Math.min(db.speed,.85):.93))
}
function playLine(q,index,source,rate=db.speed){
 return playShort('clips/line-'+q.id+'-'+index+'.mp3',source,rate)
}
function playCue(q,source,rate=db.speed){
 if(q.n<=31)return playLine(q,q.answer+Number(q.n>6),source,rate);
 return playShort('clips/cue-'+q.n+'.mp3',source,rate)
}
function dialog(title,body,cl=''){
 modal.className=cl;modal.innerHTML=`<div class="row modalHead"><h2 id="titleModal">${title}</h2>${ib('close','x','Đóng')}</div>${body}`;
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
modal.addEventListener('click',e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()}});
modal.addEventListener('close',()=>{if(playing?.source&&modal.contains(playing.source)||modal.querySelector('.sounding'))stopAudio()});
function tips(){
 const q=get(n),p=part(n);
 stopAudio();paint(0);
 dialog('Làm cùng mình nhé',`<section class="coach"><b>1. ${['Nhìn đúng chi tiết','Bắt đầu từ vài tiếng đầu','Đọc trước câu hỏi','Đọc trước câu hỏi'][p]}</b><p>${q.hint}</p>
 <b>2. ${p===0?'Nghe từ chỉ hành động và đồ vật':p===1?'Tìm lời đáp đúng ý':'Tập nghe từ khóa'}</b>
 <ul>${q.words.map(([word,vi])=>`<li><strong lang="en">${esc(word)}</strong> · ${esc(vi)}</li>`).join('')}</ul><p>Bấm nút dưới đây, nghe và đọc nhại lại hai lần.</p>
 ${btn('slow',ico('volume-2')+'Nghe mẫu chậm 0.65x','soft')}
 <b>3. Nghe lại và tự chọn</b><p>${p===0?'Giữ lại câu tả đúng cả người, hành động và đồ vật.':p===1?'Chọn câu trả lời giải quyết điều người kia vừa hỏi.':'So ý vừa nghe với nghĩa tiếng Việt của từng lựa chọn.'} Chọn một đáp án rồi bấm <strong>Kiểm tra</strong>.</p>${btn('backPlay','Nghe lại cả đoạn','primary')}</section>`)
}
const stages=[
 [1,6,'Ngày 1–2','Nhìn tranh và nghe động từ','Mỗi ngày 3 tranh. Nghe riêng từng lựa chọn, nhại hai lần rồi làm lại không nhìn chữ.'],
 [7,19,'Ngày 3–5','Nghe từ để hỏi','Làm 4–5 câu mỗi ngày. Nghe tiếng đầu, nói “ai, ở đâu, khi nào, vì sao” trước khi nghe đáp án.'],
 [20,31,'Ngày 6–8','Tập nghe câu trả lời gián tiếp','Mỗi ngày 4 câu. Mở lời thoại, đọc lời giải rồi che chữ và nghe lại một lần ở tốc độ 1x.'],
 [32,70,'Ngày 9–15','Hội thoại theo nhóm 3 câu','Mỗi ngày 1–2 đoạn. Đọc câu hỏi trước, nghe đoạn gợi ý rồi thử lại cả nhóm không xem nghĩa.'],
 [71,100,'Ngày 16–20','Nghe bài nói ngắn','Mỗi ngày 2 bài. Tìm mục đích ở đầu bài, chi tiết ở giữa và việc cần làm ở cuối.']
];
function path(){
 dialog('Lộ trình hướng tới 400+',`<p>Mỗi ngày học khoảng 25–35 phút. Ôn 5 từ cũ trước, làm bài mới rồi nghe lại câu sai. Nếu chưa nghe rõ, lặp lại buổi đó.</p>${stages.map(([a,b,d,t,s])=>{
 let ar=nums.slice(a-1,b),k=ar.find(x=>db.attempt[x]!==get(x).answer);
 return `<div class="stage"><small>${d} · Câu ${a}–${b}</small><h3>${t}</h3><p>${s}</p>${btn('jump',k?'Học câu '+k:'Ôn lại phần này','soft',k||a)}</div>`}).join('')}
 <div class="stage"><small>Ngày 21 trở đi</small><h3>Nghe một lượt ở tốc độ thật</h3><p>Thi trọn ${testTitle}. Thử đạt 85/100 câu đúng, sau đó kiểm tra lại bằng đề chưa học. Đây là mốc tự luyện, điểm quy đổi của mỗi đề có thể khác. Một đề không thể đảm bảo 400 điểm.</p>${btn('nav','Vào thi thử','primary','exam')}</div>`)
}
function scoreRows(answers){
 return parts.map((p,i)=>{const r=range(i),a=r.filter(x=>answers[x]===get(x).answer).length;return `<div class="meter"><div class="row"><strong>Part ${i+1} · ${p}</strong><span>${a}/${r.length} đúng</span></div>${bar(a/r.length*100)}</div>`}).join('')
}
function showProgress(){
 dialog('Tiến độ '+testTitle,`<div class="row progressLink"><b>Nghe điền từ · ${dictDone()}/100</b>${btn('dictProgress','Xem chi tiết','soft')}</div>${drillProgressLink()}<p>Bạn đã học ${db.days.length} ngày, làm ${count()}/100 câu. Các thanh bên dưới tính số câu đúng ở lần học gần nhất, kể cả khi đã dùng gợi ý.</p>${scoreRows(db.attempt)}<p>Đã gõ đúng <strong>${lessons.reduce((sum,q)=>sum+typedCount(q),0)}/${words.length}</strong> lượt từ và cụm từ trong Luyện nghe. Đã nối đúng <strong>${Object.keys(db.matches).length}/${words.length}</strong> cặp từ và nghĩa. Tiến độ được lưu trên trình duyệt này. Kết quả thi thử được lưu riêng.</p><div class="actions">${btn('path','Lộ trình 400+','soft')}${btn('nav','Ôn tập','primary','review')}</div>${backupControls()}`)
}
function reviewPage(){
 const items=review==='wrong'?db.incorrect:review==='saved'?db.saved:nums.filter(x=>db.attempt[x]!=null);
 return `<section class="wrap subpage"><div class="titleRow"><h1>Ôn tập</h1>${btn('progress',ico('chart-no-axes-column',18)+'Tiến độ','outline')}</div>
 <div class="tabs">${[['wrong','Câu sai',db.incorrect.length],['saved','Đã lưu',db.saved.length],['all','Đã làm',count()]].map(([k,t,a])=>btn('reviewTab',t+' ('+a+')',k===review?'active':'',k)).join('')}</div>
 ${items.length?`<div class="panel listPanel"><div class="row"><h3>${items.length} câu</h3>${btn('reviewNow',ico('headphones',18)+'Ôn lần lượt','primary')}</div>${items.map(k=>`<div class="row reviewRow"><span class="badge p${part(k)}">${ico(symbols[part(k)])}</span><div><b>Câu ${k} · ${parts[part(k)]}</b><small>${db.incorrect.includes(k)?'Cần nghe lại':db.attempt[k]!=null?'Đã làm đúng':'Chưa làm'}</small></div>${btn('jump','Làm lại','soft',k)}</div>`).join('')}</div>`:
 empty(review==='wrong'?'Chưa có câu sai':review==='saved'?'Chưa lưu câu nào':'Chưa có câu đã làm',review==='saved'?'Bấm “Lưu câu” trong bài học để tìm lại câu khó ở đây.':'Các câu bạn đã luyện sẽ được tự động phân loại ở đây.')}</section>`
}
function empty(h,p){return `<div class="panel empty"><img src="media/milo.svg" alt=""><h2>${h}</h2><p>${p}</p>${btn('nav','Tiếp tục học','primary','learn')}</div>`}
addVocabulary();
const words=lessons.flatMap(q=>q.words.map((w,i)=>({q,w,i,id:q.n+'-'+i})));
for(const x of words)entryMap.set(x.id,x);
const byId=id=>entryMap.get(id);
function filtered(){
 return words.filter(x=>(filterP<0||part(x.q.n)===filterP)&&(viewWords==='all'||(viewWords==='saved'?db.words.includes(x.id):viewWords==='known'?db.known.includes(x.id):db.attempt[x.q.n]!=null)))
}
function vocab(){
 let list=filtered();
 return `<section class="wrap subpage"><div class="titleRow"><h1>Từ vựng</h1>${btn('quiz',ico('layers-2',18)+'Ôn thẻ từ','primary','',!list.length?'disabled':'')}</div><p>Nghe, đọc theo rồi dùng thẻ từ để tự kiểm tra. Đã nhớ ${db.known.length}/${words.length} từ và cụm từ.</p>
 <div class="earIntro">${vocabDrillCard(list.length)}</div>
 <div class="tabs">${[['all','Tất cả'],['learned','Đã học'],['saved','Đã lưu'],['known','Đã nhớ']].map(([a,b])=>btn('wordsTab',b,viewWords===a?'active':'',a)).join('')}</div>
 <div class="filters"><label>${ico('search')}<input id="search" type="search" placeholder="Tìm từ hoặc nghĩa tiếng Việt" aria-label="Tìm từ"></label><label><select id="partFilter" aria-label="Lọc theo phần">${[-1,0,1,2,3].map(i=>`<option value="${i}" ${filterP===i?'selected':''}>${i<0?'Cả 4 phần':'Part '+(i+1)}</option>`).join('')}</select>${ico('chevron-down',17)}</label></div>
 ${list.length?`<section class="panel listPanel" id="wordlist">${wordList(list)}</section>`:empty('Chưa có từ ở mục này','Thử chọn một phần khác hoặc lưu từ trong bài học.')}</section>`
}
const wordList=list=>list.map(x=>wordRow(x.q,x.w,x.i)).join('')||'<p>Không tìm thấy từ phù hợp.</p>';
function showCard(){
 if(quiz.i>=quiz.list.length)return dialog('Xong một lượt!',`<p>Đã nhớ ${quiz.ok}/${quiz.list.length} thẻ trong lượt này. Ôn lại các từ chưa nhớ trước khi học tiếp.</p><div class="actions">${quiz.again.length?btn('again','Ôn từ chưa nhớ','primary'):''}${btn('endQuiz','Xong','soft')}</div>`);
 let x=quiz.list[quiz.i];
 dialog('Thẻ '+(quiz.i+1)+' / '+quiz.list.length,`<div class="flash"><small>Nghe rồi tự nói nghĩa tiếng Việt</small><h2>${x.w[0]}</h2>${ib('wordSound','volume-2','Nghe phát âm',x.id,'icon audioWord')}${quiz.open?`<p>${x.w[1]}</p><div class="actions">${btn('markWord','Học lại','outline','no')}${btn('markWord','Đã nhớ','primary','yes')}</div>`:btn('flip','Xem nghĩa','primary')}</div>`)
}
function examDefinition(v){
 const all=v===0?nums:range(v-1);
 return {v,all,title:v===0?testTitle:'Part '+v,ids:all.filter(k=>get(k).id===k)}
}
function validateSession(saved){
 if(!saved||![0,1,2,3,4].includes(saved.v))return null;
 const {all,ids}=examDefinition(saved.v);
 if(!Number.isInteger(saved.idx)||!ids[saved.idx])return null;
 const ans={};
 for(const k of all){
  const option=saved.ans?.[k];
  if(Number.isInteger(option)&&option>=0&&option<get(k).en.length)ans[k]=option
 }
 const end=track(get(ids[saved.idx])).duration;
 const pos=Number.isFinite(saved.pos)?Math.min(Math.max(0,saved.pos),end-.1):0;
 return {v:saved.v,idx:saved.idx,ans,pos}
}
function saveSession(pos){
 if(!exam)return;
 const {v,idx,ans}=exam;
 db.inProgress={v,idx,ans:{...ans},pos:pos??(exam.paused?exam.pos:audio.currentTime)};
 db.lastMode='exam';persist();
}
audio.addEventListener('timeupdate',()=>{
 if(exam&&!exam.paused&&playing?.finish&&!audio.seeking&&Math.abs(audio.currentTime-(db.inProgress?.pos||0))>=2)saveSession()
});
window.addEventListener('pagehide',()=>saveSession());
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveSession()});
function continueTest(){
 const saved=validateSession(db.inProgress);
 if(!saved||exam)return;
 exam={...examDefinition(saved.v),...saved,paused:true};
 render();runSound(saved.pos);updateExamAudio()
}
function unfinishedCard(){
 const saved=db.inProgress;
 if(!saved)return '';
 const {all,ids,title}=examDefinition(saved.v);
 return `<div class="panel listPanel"><h2>Thi thử đang làm dở</h2>
 <p>${title} · Câu ${ids[saved.idx]} · Đã chọn ${Object.keys(saved.ans).length}/${all.length} câu</p>
 ${btn('continueTest',ico('play',17)+'Nghe tiếp từ '+time(saved.pos),'primary')}</div>`
}
function examPage(){
 const old=db.exam;
 const tests=[nums,...parts.map((_,i)=>range(i))];
 return `<section class="wrap subpage"><h1>Thi thử</h1><p>Nghe một lượt ở tốc độ 1x. Mỗi đoạn tự chuyển khi hết thời gian. Không có gợi ý hoặc lời thoại trong lúc làm bài.</p>
 ${unfinishedCard()}
 ${old?`<div class="panel listPanel results"><div class="row"><h2>Kết quả gần nhất</h2><span class="label">${old.score}/${old.all.length} đúng</span></div>
 <p>${old.title} · Bỏ trống ${old.all.filter(x=>old.ans[x]==null).length} câu. Đây là số câu đúng, không phải điểm quy đổi TOEIC.</p>
 ${parts.map((p,i)=>{const list=old.all.filter(k=>part(k)===i);return list.length?`<p><b>Part ${i+1} · ${p}</b> · ${list.filter(k=>get(k).answer===old.ans[k]).length}/${list.length} đúng</p>`:''}).join('')}
 <div class="examGrid">${old.all.map(k=>btn('inspect',k,old.ans[k]===get(k).answer?'done':'miss',k)).join('')}</div>
 <p>Bấm vào số câu để xem lời giải. Màu cam là các câu sai hoặc bỏ trống.</p>${old.score<old.all.length?btn('examWrong','Ôn câu sai trong đề','primary'):''}</div>`:''}
 <section class="panel listPanel">${tests.map((r,i)=>{
 let mins=Math.round(r.filter(k=>get(k).id===k).reduce((s,k)=>s+track(get(k)).duration,0)/60)
 return `<div class="row reviewRow"><span class="badge p${i?i-1:0}">${ico(i?symbols[i-1]:'clipboard-list')}</span><div><b>${i?'Part '+i+' · '+parts[i-1]:'Toàn bộ '+testTitle}</b><small>${r.length} câu · Khoảng ${mins} phút</small></div>${btn('start','Bắt đầu',i?'soft':'primary',i)}</div>`}).join('')}</section>
 <p>Thời lượng bỏ qua phần đọc hướng dẫn. Lần nộp mới sẽ thay thế kết quả thi thử trước. Mục tiêu tự luyện là 85/100 trên đề chưa học.</p></section>`
}
function startExam(v,replace=false){
 if(db.inProgress&&!replace){
  dialog('Bắt đầu bài mới?',`<p>Bài mới sẽ thay thế phần thi đang làm dở của ${testTitle}. Kết quả đã nộp vẫn được giữ cho đến lần nộp mới.</p><div class="actions">${btn('close','Quay lại','outline')}${btn('replaceTest','Bắt đầu bài mới','primary',v)}</div>`);return
 }
 exam={...examDefinition(v),idx:0,ans:{},paused:false};
 render();runSound()
}
function examRun(){
 let k=exam.ids[exam.idx],q=get(k),items=k<32?[q]:[q,get(k+1),get(k+2)];
 return `<section class="wrap subpage test"><div class="row"><h1>${exam.title}</h1>${btn('submit','Nộp bài','outline')}</div><section class="panel listPanel">
 <div class="row"><strong>Part ${part(k)+1} · Câu ${k}${k<32?'':'–'+(k+2)}</strong><span id="answered">Đã chọn ${Object.keys(exam.ans).length}/${exam.all.length}</span></div>
 ${bar((exam.idx+1)/exam.ids.length*100)}
 <div class="examSound">${ib('pauseExam','pause','Tạm dừng')}<b id="examStatus">Đang nghe</b><span id="examtime"></span></div>
 ${hasPic(q)?pic(q):''}
 <div class="testQs ${k>=32?'triple':''}">${items.map(a=>`<div>${k>=32?`<h3>${a.n}. ${esc(a.question)}</h3>`:''}${options(a,exam.ans[a.n],false,true)}</div>`).join('')}</div>
 </section></section>`
}
function runSound(at=0){
 const q=get(exam.ids[exam.idx]);exam.paused=false;exam.pos=at;saveSession(at);
 playTrack(q,[0,track(q).duration],at,null,1,()=>{
  if(!exam)return;
  if(exam.idx+1===exam.ids.length)finishExam();
  else{exam.idx++;render();runSound()}
 })
}
function updateExamAudio(){
 const b=$('[data-do=pauseExam]');if(!b)return;
 b.innerHTML=ico(exam.paused?'play':'pause');b.title=exam.paused?'Tiếp tục':'Tạm dừng';b.setAttribute('aria-label',b.title);$('#examStatus').textContent=exam.paused?'Tạm dừng':'Đang nghe'
}
function pauseExam(){
 if(!exam.paused){exam.pos=audio.currentTime;exam.paused=true;saveSession();stopAudio()}else runSound(exam.pos||0);
 updateExamAudio()
}
function confirmExam(){
 if(!exam.paused)pauseExam();
 dialog('Nộp bài thi thử?',`<p>Đã chọn ${Object.keys(exam.ans).length}/${exam.all.length} câu. Các câu bỏ trống sẽ được tính là sai.</p><div class="actions">${btn('resume','Tiếp tục nghe','outline')}${btn('examLater','Lưu và thoát','soft')}${btn('finish','Nộp bài','primary')}</div>`)
}
function finishExam(){
 const {all,ans,title}=exam;exam=null;delete db.inProgress;db.exam={all,ans,title,score:all.filter(k=>get(k).answer===ans[k]).length};persist(true);modal.close();navigate('exam')
}
window.addEventListener('beforeunload',e=>{if(exam){saveSession();if(!saveAvailable){e.preventDefault();e.returnValue=''}}});
function refreshSide(){
 const where=modal.open?$('#drawer'):$('#side');if(where)where.innerHTML=sidebar()
}
function learnQueue(ids){if(ids.length)go(ids[0],false,false,[...ids],true)}
function filterWords(){
 let term=$('#search')?.value.trim().toLowerCase()||'';
 return filtered().filter(x=>x.w.join(' ').toLowerCase().includes(term))
}
document.addEventListener('input',e=>{
 if(e.target.id==='seek'){
  const start=lessonSpan(get(n))[0];lastClip=null;
  if(playing?.short)stopAudio();
  if(playing){playing.span=lessonSpan(get(n));audio.currentTime=start+ +e.target.value}
  if(!playing)playIcon(false);
  syncTranscript(get(n).id,start+Number(e.target.value)-mp3Delay(),null,null,!!playing);
  paint(+e.target.value)
 }
 if(e.target.id==='search'&&$('#wordlist'))$('#wordlist').innerHTML=wordList(filterWords());
});
document.addEventListener('change',e=>{
 if(e.target.id==='speed'){db.speed=+e.target.value;if(lastClip)lastClip.rate=db.speed;audio.playbackRate=db.speed;if(playing)playing.rate=db.speed;$('#rate').textContent=db.speed+'x';persist()}
 if(e.target.id==='partFilter'){filterP=+e.target.value;render(false)}
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-do]');if(!b||b.disabled)return;
 const a=b.dataset.do,v=b.dataset.v,k=+v,q=get(n),t=track(q);
 switch(a){
 default:if(a.startsWith('group')||a==='goCard')groupEvent(a,b,k);else dictEvent(a,b,k);break;
 case 'home':case 'nav':modal.close();navigate(v||'learn');break;
 case 'collection':testCollection();break;
 case 'progress':if(exam)break;showProgress();break;
 case 'path':path();break;
 case 'expand':expanded=expanded===k?-1:k;refreshSide();break;
 case 'drawer':dialog('Chọn bài học','<div id="drawer">'+sidebar()+'</div>','mobileSide');break;
 case 'jump':modal.close();go(k,false,false,null,page==='review');break;
 case 'guide':db.guide=!db.guide;persist();render(false);toast(db.guide?'Đã bật hướng dẫn từng bước':'Đã ẩn gợi ý. Hãy thử nghe ở tốc độ 1x.');break;
 case 'save':db.saved=togg(db.saved,n);persist();$('#save').innerHTML=saveButton(q);toast(db.saved.includes(n)?'Đã lưu vào Ôn tập':'Đã bỏ lưu câu này');break;
 case 'zoom':dialog('Hình câu '+k,`<img class="zoomed" src="${examPath}media/${k}.webp" alt="Hình phóng to">`,'zoom');break;
 case 'close':modal.close();break;
 case 'play':togglePlay();break;
 case 'scriptPlay':playTranscript(q);break;
 case 'restart':playTrack(q);break;
 case 'loop':repeat=!repeat;b.classList.toggle('on',repeat);b.setAttribute('aria-pressed',repeat);toast(repeat?'Đang bật lặp lại':'Đã tắt lặp lại');break;
 case 'choice':sel=k;db.pendingChoice=k;persist();b.parentElement.querySelectorAll('button').forEach((x,i)=>{x.classList.toggle('picked',i===sel);x.setAttribute('aria-pressed',i===sel)});break;
 case 'check':graded();break;
 case 'mini':case 'text':{
  mini=a==='mini'?!mini:false;let txt=a==='text'&&!$('#script');
  if(playing?.source?.closest('#script'))stopAudio();
  $('#extra').innerHTML=mini?split(q):txt?script(q):'';
  $('[data-do=mini]').classList.toggle('on',mini);$('[data-do=text]').classList.toggle('on',txt);
  if(mini||txt)$('#extra').scrollIntoView({block:'nearest',behavior:'smooth'});
  break}
 case 'clip':case 'cue':case 'slow':{
  if(playing?.source===b){stopAudio();paint(0);break}
  if(a==='clip')playLine(q,k,b);
  else playCue(q,b,a==='slow'?.65:db.speed);
  break}
 case 'tips':tips();break;
 case 'backPlay':modal.close();playTrack(q);break;
 case 'prev':move(-1);break;
 case 'next':move(1);break;
 case 'redo':go(n);break;
 case 'finishQueue':queue=null;navigate(examReview?'exam':'review');break;
 case 'reviewTab':review=v;render(false);break;
 case 'reviewNow':learnQueue(review==='wrong'?db.incorrect:review==='saved'?db.saved:nums.filter(k=>db.attempt[k]!=null));break;
 case 'wordsTab':viewWords=v;render(false);break;
 case 'pairEn':case 'pairVi':pairClick(n>=32?workbook().rounds[roundIndex]:q,b,e.detail===0);break;
 case 'typeMissing':goToTyping();break;
 case 'wordSound':if(playing?.source===b)stopAudio();else say(v,b);break;
 case 'wordLine':case 'replayLine':showWordLine(v,b);break;
 case 'scriptLine':{
  if(playing?.source===b)stopAudio();
  else playLine(q,k,b);
  break}
 case 'wordSave':{
  db.words=togg(db.words,v);persist();b.classList.toggle('on',db.words.includes(v));
  toast(db.words.includes(v)?'Đã lưu vào Từ vựng':'Đã bỏ lưu từ');
  if(page==='vocab'&&viewWords==='saved')render(false);
  break}
 case 'drill':startDrill(v);break;
 case 'pickMeaning':pickMeaning(b,v);break;
 case 'nextSound':nextSound();break;
 case 'repeatDrill':startDrill(drill.id,true);break;
 case 'drillHistory':drillHistory();break;
 case 'quiz':{
  const list=filterWords().sort(()=>Math.random()-.5).sort((a,b)=>+db.known.includes(a.id)-+db.known.includes(b.id)).slice(0,10);
  if(!list.length)return toast('Chọn một danh sách có từ để ôn nhé.');
  quiz={list,i:0,again:[],ok:0,open:false};showCard();break}
 case 'again':quiz={list:quiz.again,i:0,again:[],ok:0,open:false};showCard();break;
 case 'flip':quiz.open=true;showCard();break;
 case 'markWord':{
  const x=quiz.list[quiz.i];db.known=db.known.filter(id=>id!==x.id);
  if(v==='yes'){db.known.push(x.id);quiz.ok++}else quiz.again.push(x);
  quiz.i++;quiz.open=false;persist(true);showCard();break}
 case 'endQuiz':modal.close();break;
 case 'start':startExam(k);break;
 case 'replaceTest':modal.close();startExam(k,true);break;
 case 'continueTest':continueTest();break;
 case 'examLater':saveSession();exam=null;modal.close();navigate('exam');break;
 case 'pauseExam':pauseExam();break;
 case 'examChoice':exam.ans[b.dataset.q]=k;saveSession();b.parentElement.outerHTML=options(get(+b.dataset.q),k,false,true);$('#answered').textContent='Đã chọn '+Object.keys(exam.ans).length+'/'+exam.all.length;break;
 case 'submit':confirmExam();break;
 case 'resume':modal.close();if(exam.paused)pauseExam();break;
 case 'finish':finishExam();break;
 case 'inspect':queue=db.exam.all.slice();go(k,true,true);break;
 case 'examWrong':learnQueue(db.exam.all.filter(i=>db.exam.ans[i]!==get(i).answer));break;
 case 'about':
 if(activeTest>1){
  dialog('Học liệu '+testTitle,`<p>Đề, lời thoại và đáp án từ bộ ETS TOEIC Regular Test Practice 1000 Vol. 1 LC (YBM, 2023) trong thư mục học liệu bạn cung cấp.</p>
  <p>Âm thanh từ <a href="https://huggingface.co/datasets/mhoang0000/toeic900-assets/tree/main/exam/2023-test-${activeTest}/audio" target="_blank" rel="noopener">bộ đoạn nghe TOEIC 900</a>. ${activeTest===9?'Bốn ảnh câu 3–6 được bổ sung từ cùng bộ học liệu. ':''}Nút “Nghe cả câu” phát đoạn gốc. Các từ bổ sung và câu đọc mẫu từ phần chữ của đề ở Part 3 và 4 dùng giọng Piper tiếng Anh Mỹ từ LibriTTS-R (<a href="https://www.openslr.org/141/" target="_blank" rel="noopener">OpenSLR 141</a>, CC BY 4.0). Khi nhiều từ được nói liền nhau, bạn có thể nghe một phần âm lân cận.</p><p>Chữ được nhận dạng từ bản quét. Bản dịch tiếng Việt có hỗ trợ của VinAI và đoạn gợi ý được chọn tự động. Có thể còn lỗi ở tên riêng, nghĩa theo ngữ cảnh hoặc mốc cắt. Hãy đối chiếu lời thoại và bản ghi khi cần.</p><p>Điểm thi thử là số câu đúng để tự học. Mốc 400+ là mục tiêu luyện tập.</p>`);break
 }
 dialog('Học liệu '+testTitle,`<p>Đề ETS TOEIC Regular Test Practice 1000 Vol. 1 LC (YBM, 2023). Tranh, bảng và câu hỏi lấy từ trang 20–31 của bản ILEC English.</p><p>Âm thanh ${testTitle} được đối chiếu theo từng câu và lấy từ <a href="https://huggingface.co/datasets/mhoang0000/toeic900-assets/tree/main/exam/2023-test-1/audio" target="_blank" rel="noopener">bộ đoạn nghe TOEIC 900</a>. Phần học cắt bớt lời dẫn và khoảng lặng. Các đoạn nghe điền từ trích từ bản ghi ${testTitle}. Nút “Nghe cả câu” phát đoạn gốc, thời điểm cắt có thể chênh nhẹ. Mẫu đọc trong phần điền từ, 131 mục từ ban đầu, các từ mới bổ sung và các câu đọc mẫu từ phần chữ của đề ở Part 3 và 4 do Piper tổng hợp bằng giọng tiếng Anh Mỹ từ LibriTTS-R (<a href="https://www.openslr.org/141/" target="_blank" rel="noopener">OpenSLR 141</a>, CC BY 4.0).</p><p>Lời chép, bản dịch và đáp án được biên soạn để tự học. Đây là công cụ học độc lập, không phải bảng điểm chính thức của ETS.</p>`);break
 }
});
modal.addEventListener('close',()=>{if(!modal.open)drill=null;if(quiz&&page==='vocab'){quiz=null;render(false)}});
document.addEventListener('keydown',e=>{
 if(modal.open||page!=='learn'||e.altKey||e.ctrlKey||e.metaKey||['SELECT','INPUT','TEXTAREA'].includes(e.target.tagName))return;
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();togglePlay()}
 if(!result&&e.key.length===1&&L.includes(e.key.toUpperCase())){
  const index=L.indexOf(e.key.toUpperCase());
  if(n>=32){
   const target=trio(n).find(q=>groupAnswers()[q.n]==null);
   if(target)chooseGrouped(target.n,index);
   else if(e.target.dataset?.do==='groupChoice')chooseGrouped(+e.target.dataset.q,index)
  }else document.querySelectorAll('.choices button')[index]?.click()
 }
});
db.drills=readDrills(db.drills);
db.typed=readTyping(db.typed);
db.matches=readMatches(db.matches);
db.checked=Boolean(db.checked&&db.attempt[n]!=null);
if(db.checked){result=true;sel=db.attempt[n]}
else if(Number.isInteger(db.pendingChoice)&&get(n).en[db.pendingChoice])sel=db.pendingChoice;
initGroup();
db.inProgress=validateSession(db.inProgress);
if(db.inProgress&&db.lastMode==='exam')page='exam';
initDict();
render();
handleProgressLink();
