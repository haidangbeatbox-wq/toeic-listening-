'use strict';
// Each row is one sentence. A new row can only be appended after all tokens match.
const dictRates=[.5,.65,.8,1];
let saveAvailable=true, dictMessage='', pendingRestore=null;
const newRow=()=>({correct:0,draft:'',failed:false,miss:{},help:{},finished:0,updated:0});
const newDict=()=>({speed:.8,rows:[newRow()]});
const dictIndex=()=>db.dict.rows.length-1;
const dictRow=()=>db.dict.rows.at(-1);
const phrase=()=>phrases[dictIndex()];
const tokens=p=>p.text.split(/\s+/);
const finished=(r,p)=>r.correct===p.sounds.length;
const dictDone=()=>dictIndex()+Number(finished(dictRow(),phrase()));
const totalDictWords=()=>db.dict.rows.reduce((sum,r)=>sum+r.correct,0);
const sumErrors=r=>Object.values(r.miss).reduce((s,v)=>s+v,0);
const typedsafe=s=>s.replace(/[.,?!]/g,'');
const stamp=ms=>new Date(ms).toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
function normWord(s){
 return s.trim().toLowerCase().normalize('NFKC').replace(/[’‘ʼ`']/g,'').replace(/^[“"(.]+|[”,.!?")]+$/g,'');
}
function validateDict(d){
 if(!d||!Array.isArray(d.rows)||!d.rows.length||d.rows.length>phrases.length)throw Error('rows');
 const rows=d.rows.map((r,i)=>{
  let max=phrases[i].sounds.length;
  if(!Number.isInteger(r.correct)||r.correct<0||r.correct>max||(i<d.rows.length-1&&r.correct!==max))throw Error('progress');
  const out=newRow();out.correct=r.correct;
  if(typeof r.draft==='string'&&out.correct<max)out.draft=r.draft.slice(0,60);
  out.failed=Boolean(r.failed&&out.draft);
  for(const field of ['help','miss']){
   for(let j=0;j<max&&j<=out.correct;j++){
    const x=r[field]?.[j];
    if(Number.isInteger(x)&&x>0)out[field][j]=Math.min(field==='help'?3:1000000,x)
   }
  }
  for(const field of ['finished','updated'])if(Number.isSafeInteger(r[field])&&r[field]>0&&r[field]<8640000000000000)out[field]=r[field];
  return out
 });
 return {speed:dictRates.includes(d.speed)?d.speed:.8,rows}
}
function initDict(){
 try{db.dict=validateDict(db.dict)}catch{db.dict=newDict()}
 if(db.lastMode==='dict')page='dict';
 try{saveAvailable=!!window.localStorage}catch{saveAvailable=false}
}
function commitDict(study=false){
 dictRow().updated=Date.now();db.lastMode='dict';
 persist(study);
 const status=$('#autoStatus');
 if(status)status.innerHTML=saveLabel();
}
function saveLabel(){
 return saveAvailable?ico('check-check',17)+'Đã lưu tự động':ico('info',17)+'Chưa lưu được';
}
function dictSide(){
 const steps=parts.map((p,i)=>{
  const len=range(i).length,c=Math.min(len,Math.max(0,dictDone()-bounds[i]+1)),active=i===part(dictIndex()+1);
  return `<div class="dpart p${i} ${active?'current':''}"><span class="badge">${ico(symbols[i],20)}</span><div><strong>Part ${i+1} · ${c}/${len}</strong><small>${p}</small></div>${ico(c===len?'circle-check':active?'audio-lines':'lock',18)}</div>`
 }).join('');
 return `<section class="panel course"><div class="courseHead"><div class="row"><h2>${testTitle}</h2><span class="tag">ETS 2023</span></div><div class="row prog"><span>${dictDone()}/100 câu</span><b>${totalDictWords()} từ đúng</b></div>${bar(dictDone())}</div><div class="parts">${steps}</div><div class="dc-history">${btn('dictProgress',ico('history',18)+'Xem quá trình học','thin')}</div></section>
 <section class="goal dictCoach"><div><b>${ico('ear',19)} Mẹo nghe</b><p>Nghe cả câu trước, sau đó nghe riêng từng từ.</p>${btn('dictGuide','Cách học','soft')}</div><img src="media/milo.svg" alt=""></section>`;
}
function listeningLine(){
 const p=phrase(),tr=track(get(dictIndex()+1));
 const len=tr.span[1]-tr.span[0];
 const a=tr.wave.slice(Math.max(0,Math.floor((p.span[0]-tr.span[0])/len*tr.wave.length)),Math.ceil((p.span[1]-tr.span[0])/len*tr.wave.length));
 const heights=Array.from({length:68},(_,j)=>{
  const u=(a.length-1)*j/67,k=Math.floor(u),v=a[k]*(1-u+k)+(a[k+1]||a[k])*(u-k);
  return Math.round(8+88*(v||0)/Math.max(1,...a))
 });
 return `<div class="dictAudio">
 ${btn('dictPhrase',ico('play',19)+'<span>Nghe cả câu</span>','primary listenAll','','aria-label="Nghe cả câu"')}
 <div class="dictWave" aria-hidden="true">${heights.map(h=>`<i style="height:${h}%"></i>`).join('')}</div>
 <span class="speed"><span id="dictSpeedLabel">${db.dict.speed}x</span>${ico('chevron-down',16)}<select id="dictSpeed" aria-label="Tốc độ nghe cả câu">${dictRates.map(x=>`<option value="${x}" ${x===db.dict.speed?'selected':''}>${x}x</option>`).join('')}</select></span>
 </div>`
}
function dictPage(){
 const num=dictIndex()+1,b=part(num);
 return `<div class="wrap layout dictLayout">
 <aside id="dictSide">${dictSide()}</aside><article>
 <div class="titleRow"><div class="title"><span class="label">Part ${b+1}</span><h1>Nghe điền từ</h1></div>
 ${btn('dictProgress',`<span id="autoStatus" role="status">${saveLabel()}</span>${ico('history',19)}`,'thin dictSave','','aria-label="Xem và lưu tiến độ"')}</div>
 <section class="panel lesson dictPanel"><div class="row questionHead"><h2>Câu ${String(num).padStart(2,'0')} <span>/ 100</span></h2>${btn('dictGuide',ico('circle-help',17)+'Cách học','thin')}</div>
 ${listeningLine()}<div id="dictTask">${wordTask()}</div></section>
 <div class="source dictFooter"><span>ETS 2023 · ${testTitle} · ${parts[b]}</span>${btn('dictProgress',ico('history',16)+'Lịch sử và sao lưu','thin')}</div>
 </article></div>`
}
function dictHints(){
 const p=phrase(),r=dictRow(),i=r.correct,level=r.help[i]||0;
 if(finished(r,p)||!level)return '';
 const token=typedsafe(tokens(p)[i]).toLowerCase();
 const mask=[...token].map((s,j)=>j===0||s==="'"?s:'_').join(' ');
 return `<div class="dictHint"><div class="hintText"><b>${ico('lightbulb',18)}Gợi ý cho từ ${i+1}</b><p>${esc(p.gloss[i])} · ${token.replaceAll("'","").length} chữ cái</p>
 ${level>=2?`<div class="spelling" lang="en">${level===3?esc(token):esc(mask)}</div>`:''}
 ${level===3?'<small>Đọc nhại lại hai lần, rồi tự gõ từ mẫu vào ô trên.</small>':''}</div>
 ${level<3?btn('dictHint',level===1?'Xem chữ đầu':'Xem từ mẫu','soft'):''}</div><p class="sentenceMeaning">Nghĩa cả câu · ${esc(p.vi)}</p>`
}
function wordTask(){
 const r=dictRow(),p=phrase(),words=tokens(p),i=r.correct,done=finished(r,p);
 const slots=words.map((word,j)=>{
  if(j<i)return btn('dictReplay',esc(word),'wordSlot solved',j,'aria-label="Nghe lại từ '+esc(word)+'" lang="en"');
  if(j===i)return btn('dictWord',ico('volume-2',17)+'<span>'+ (j+1)+'</span>','wordSlot focusWord','','aria-label="Nghe từ số '+(j+1)+'"');
  return `<span class="wordSlot blank">${j+1}</span>`
 }).join('');
 return `<div class="wordTitle row"><h3>${done?'Đã điền đúng cả câu':'Điền từ thứ '+(i+1)+' / '+words.length}</h3><span>${i}/${words.length} từ đúng</span></div>
 <div class="slots" aria-label="Các từ trong câu">${slots}</div>
 ${done?dictSuccess(p,r):`<div class="dictInput">
 <div class="row"><label for="wordEntry">Gõ một từ tiếng Anh</label>${btn('dictWord',ico('volume-2',18)+'Nghe từ này','thin singleWord')}</div>
 <form id="dictForm" autocomplete="off"><input id="wordEntry" type="text" enterkeyhint="done" placeholder="Nhập từ thứ ${i+1}…" value="${esc(r.draft)}" maxlength="60" autocorrect="off" autocapitalize="off" spellcheck="false" lang="en" aria-invalid="${r.failed}" aria-describedby="dictFeedback">
 <button type="submit" class="primary">${ico('check',19)} Kiểm tra</button></form>
 <div class="row dictResponse"><div id="dictFeedback" role="status" class="${r.failed?'failed':dictMessage?'positive':''}">${r.failed?'Chưa đúng. Nghe lại chậm rồi gõ lại nhé.':dictMessage||'Bấm Nghe từ này nếu chưa nghe rõ.'}</div>
 ${!r.help[i]?btn('dictHint',ico('lightbulb',17)+'Gợi ý','thin suggest'):''}</div>
 <div id="dictHintBox">${dictHints()}</div></div>`}
 <div class="row bottom">
 ${done?btn('dictPhrase',ico('rotate-ccw',17)+'Nghe lại','outline'):`<span class="noSkip">${ico('lock',15)} Đúng hết câu mới được đi tiếp</span>`}
 ${btn('dictNext',dictDone()===100?'Xem kết quả':'Câu tiếp theo','primary','',done?'':'disabled')}</div>`
}
function dictSuccess(p,r){
 const missed=sumErrors(r);
 return `<div class="dictSuccess" role="status"><h3>${ico('circle-check',22)} ${dictDone()===100?'Bạn đã hoàn thành cả 100 câu!':'Đúng rồi! Cùng đọc lại cả câu nhé.'}</h3>
 <p lang="en">${esc(p.text)}</p><p>${esc(p.vi)}</p>
 <small>${missed?'Bạn đã sửa đúng sau '+missed+' lần thử sai.':'Bạn đã điền đúng ngay lần đầu ở tất cả các từ.'} Bấm từng từ để nghe lại.</small></div>`
}
function updateTask(focus=false){
 $('#dictTask').innerHTML=wordTask();
 if(focus&&$('#wordEntry')){
  const field=$('#wordEntry');field.focus({preventScroll:true});field.select()
 }
}
function dictateWord(idx,slow=false){
 const p=phrase();
 if(!Number.isInteger(idx)||idx<0||idx>Math.min(dictRow().correct,p.sounds.length-1))return;
 const b=idx===dictRow().correct?$('.singleWord'):$('.slots')?.children[idx];
 playShort('dict-words/'+p.sounds[idx]+'.mp3',b,slow ? .70 : .94)
}
function dictatePhrase(){
 if(playing?.dict){stopAudio();return}
 const b=$('.listenAll');
 playShort('clips/dict-'+(dictIndex()+1)+'.mp3',b,db.dict.speed,true);
 if(playing?.dict){
  b.innerHTML=ico('pause',18)+'<span>Dừng nghe</span>';b.setAttribute('aria-label','Dừng nghe')
 }
}
function dictPaint(v){
 const [s,e]=phrase().span;
 const waves=document.querySelectorAll('.dictWave i');
 waves.forEach((b,j)=>b.classList.toggle('passed',j/waves.length<(v-s)/(e-s)))
}
function endDictAudio(){
 const b=$('.listenAll');
 if(b){b.innerHTML=ico('play',19)+'<span>Nghe cả câu</span>';b.setAttribute('aria-label','Nghe cả câu')}
 document.querySelectorAll('.dictWave .passed').forEach(x=>x.classList.remove('passed'))
}
function tryWord(){
 if(page!=='dict'||finished(dictRow(),phrase()))return;
 const p=phrase(),r=dictRow(),i=r.correct;
 const attempt=$('#wordEntry').value.trim(),expected=tokens(p)[i];
 if(!normWord(attempt)){$('#dictFeedback').textContent='Nghe rồi gõ từ vào ô trống trước nhé.';$('#wordEntry').focus();return}
 if(normWord(attempt)!==normWord(expected)){
  r.miss[i]=(r.miss[i]||0)+1;r.failed=true;r.draft=attempt;
  r.help[i]=Math.max(r.help[i]||0,Math.min(2,r.miss[i]));
  commitDict(true);updateTask(true);dictateWord(i,true);return
 }
 stopAudio();r.correct++;r.draft='';r.failed=false;
 dictMessage='Đúng rồi! Nghe và gõ từ tiếp theo.';
 if(finished(r,p))r.finished=Date.now();
 commitDict(true);updateTask(true);$('#dictSide').innerHTML=dictSide();header();
 if(!finished(r,p))dictateWord(r.correct);
 else{
  $('.dictSuccess').scrollIntoView({block:'nearest',behavior:'smooth'});
  $('[data-do=dictNext]').focus({preventScroll:true})
 }
}
function advanceDict(){
 if(page!=='dict'||!finished(dictRow(),phrase()))return;
 if(dictDone()===100){showDictProgress();return}
 db.dict.rows.push(newRow());dictMessage='';commitDict();render();dictatePhrase()
}
function moreHint(){
 const r=dictRow(),i=r.correct;
 if(finished(r,phrase()))return;
 r.help[i]=Math.min(3,(r.help[i]||0)+1);commitDict();updateTask();
 $('#dictHintBox').scrollIntoView({block:'nearest',behavior:'smooth'})
}
function showDictGuide(){
 dialog('Học nghe điền từ',`<div class="coach"><b>1. Nghe cả câu</b><p>Mỗi câu hỏi của ${testTitle} có một đoạn trích. Bấm nút tím để nghe. Chưa cần hiểu hết. Bạn có thể giảm tốc độ xuống 0.65x.</p>
 <b>2. Nghe từ đang tô tím</b><p>Bấm “Nghe từ này” để nghe giọng đọc mẫu từng từ. Ví dụ, nghe thấy “book” thì chỉ gõ <strong>book</strong>. Bấm Kiểm tra hoặc nhấn Enter.</p>
 <b>3. Nếu gõ sai, nghe lại</b><p>Web tự phát lại từ chậm hơn. Bấm Gợi ý để xem nghĩa, chữ đầu, rồi từ mẫu. Bạn vẫn phải gõ đúng mới được đi tiếp. Có thể bỏ dấu nháy trong từ viết tắt và dấu câu.</p>
 <b>4. Nghe lại cả câu và đọc theo</b><p>Điền đúng tất cả các từ sẽ mở khóa câu sau. Tiến độ phần này tách riêng với trắc nghiệm. Bạn có thể dừng ở bất kỳ từ nào.</p>${btn('close','Đã hiểu','primary')}</div>`)
}
function backupControls(){
 return `<div class="backupArea"><h3>Lưu quá trình học · ${testTitle}</h3><p>${saveAvailable?'Tự lưu trên trình duyệt này, kể cả từ đang gõ.':'Trình duyệt chặn tự lưu. Hãy tải bản sao trước khi đóng trang.'} Bản sao chỉ gồm ${testTitle}. Muốn đổi máy, chọn đúng đề rồi bấm Khôi phục trên máy mới.</p><div class="actions">${btn('dictExport',ico('download',17)+'Tải bản sao','soft')}${btn('dictImport',ico('upload',17)+'Khôi phục','outline')}<input type="file" accept=".json,application/json" id="progressFile" hidden></div><small id="restoreError" role="alert"></small></div>`
}
function showDictProgress(){
 if(page==='dict')stopAudio();
 const rows=db.dict.rows,r=dictRow(),done=dictDone(),total=totalDictWords();
 let errors=0,help=0;
 const history=rows.map((item,i)=>{
  const p=phrases[i],num=i+1;
  const missed=Object.keys(item.miss).filter(j=>+j<item.correct).map(j=>typedsafe(tokens(p)[j]));
  errors+=sumErrors(item);help+=Object.keys(item.help).length;
  return `<div class="logRow"><div class="row"><b>Câu ${num} · ${item.correct}/${p.sounds.length} từ</b><span>${finished(item,p)?'Đã xong':'Đang học'}</span></div>
  <small>${item.updated?stamp(item.updated)+' · ':''}${sumErrors(item)} lần sai · ${Object.keys(item.help).length} từ có gợi ý</small>
  ${missed.length?'<small>Từ đã sửa đúng · '+esc(missed.join(', '))+'</small>':''}
  ${finished(item,p)?btn('dictHistorySound',ico('volume-2',16)+esc(p.text),'thin',num):''}</div>`
 }).reverse().join('');
 dialog('Quá trình nghe điền từ',`<div class="dictStats"><strong>${done}/100 câu hoàn thành</strong>${bar(done)}
 <p>${total} từ đã điền đúng · ${errors} lần sai · ${help} từ có gợi ý</p></div>
 ${done===100?'<p>Bạn đã điền đúng tất cả các từ. Hãy nghe lại những câu có lỗi bên dưới, sau đó thử phần Thi thử.</p>':`<p>${finished(r,phrase())?'Đã hoàn thành câu '+rows.length+'.':'Đang học câu '+rows.length+', từ thứ '+(r.correct+1)+'.'}</p>${btn('resumeDict','Tiếp tục học','primary')}`}
 ${backupControls()}<h3>Lịch sử từng câu</h3>${history}`)
}
function exportProgress(){
 const payload={app:fileLabel,version:2,time:new Date().toISOString(),progress:db};
 const file=new Blob([JSON.stringify(payload)],{type:'application/json'});
 const link=document.createElement('a');
 link.download=fileLabel+'-tien-do-'+new Date().toISOString().slice(0,10)+'.json';link.href=URL.createObjectURL(file);
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function readBackup(raw){
 if(raw?.app!==fileLabel||raw.version!==2||!raw.progress)throw Error('type');
 const obj=raw.progress,dict=validateDict(obj.dict);
 const list=(v,check)=>Array.isArray(v)?Array.from(new Set(v.filter(check))):[];
 const answers=x=>Object.fromEntries(nums.filter(i=>Number.isInteger(x?.[i])&&x[i]>=0&&x[i]<get(i).en.length).map(i=>[i,x[i]]));
 const restored={
  n:nums.includes(obj.n)?obj.n:1,guide:obj.guide!==false,speed:[.5,.65,.75,.8,.9,1,1.25].includes(obj.speed)?obj.speed:.8,
  attempt:answers(obj.attempt),typed:readTyping(obj.typed),matches:readMatches(obj.matches),dict,lastMode:obj.lastMode==='dict'?'dict':'learn',
  saved:list(obj.saved,k=>nums.includes(k)),known:list(obj.known,w=>byId(w)),words:list(obj.words,w=>byId(w)),
  days:list(obj.days,k=>typeof k==='string'&&/^\d{4}-\d{1,2}-\d{1,2}$/.test(k)),exam:null
 };
 restored.checked=Boolean(obj.checked&&restored.attempt[restored.n]!=null);
 if(!restored.checked&&Number.isInteger(obj.pendingChoice)&&get(restored.n).en[obj.pendingChoice])restored.pendingChoice=obj.pendingChoice;
 restored.inProgress=validateSession(obj.inProgress);
 if(restored.inProgress&&obj.lastMode==='exam')restored.lastMode='exam';
 restored.incorrect=nums.filter(i=>restored.attempt[i]!=null&&restored.attempt[i]!==get(i).answer);
 if(obj.exam){
  const all=list(obj.exam.all,k=>nums.includes(k)),ans=answers(obj.exam.ans);
  if(all.length)restored.exam={all,ans,score:all.filter(i=>get(i).answer===ans[i]).length,title:all.length===100?testTitle:'Part '+(part(all[0])+1)}
 }
 return restored
}
async function selectBackup(file){
 if(!file)return;
 pendingRestore=null;
 try{
  if(file.size>1024*1024)throw Error('size');
  const copy=readBackup(JSON.parse(await file.text()));
  if(!modal.open||!$('#progressFile'))return;
  pendingRestore=copy;
  const sum=copy.dict.rows.reduce((v,r)=>v+r.correct,0);
  dialog('Khôi phục quá trình học?',`<p>Máy này có ${totalDictWords()} từ điền đúng và ${count()} câu trắc nghiệm đã làm.</p><p>Bản sao có ${sum} từ điền đúng và ${Object.keys(copy.attempt).length} câu trắc nghiệm đã làm.</p><p><strong>Khôi phục sẽ thay thế toàn bộ tiến độ ${testTitle} trên trình duyệt này.</strong> Bạn có thể tải bản hiện tại trước khi tiếp tục.</p><div class="actions">${btn('dictExport','Tải bản hiện tại','soft')}${btn('close','Hủy','outline')}${btn('confirmRestore','Khôi phục','primary')}</div>`)
 }catch{if($('#restoreError'))$('#restoreError').textContent='Chưa đọc được bản sao. Hãy chọn đúng tệp JSON được tải từ NgheNè '+testTitle+'.'}
}
function dictEvent(a,b,k){
 switch(a){
 case 'dictPhrase':dictatePhrase();break;
 case 'dictWord':dictateWord(dictRow().correct);break;
 case 'dictReplay':dictateWord(k);break;
 case 'dictHint':moreHint();break;
 case 'dictNext':advanceDict();break;
 case 'dictGuide':showDictGuide();break;
 case 'dictProgress':showDictProgress();break;
 case 'resumeDict':modal.close();if(page!=='dict')navigate('dict');else if(finished(dictRow(),phrase()))advanceDict();else $('#wordEntry')?.focus();break;
 case 'dictHistorySound':
  if(k>=1&&k<=dictDone()){
   if(playing?.source===b)stopAudio();
   else playShort('clips/dict-'+k+'.mp3',b,db.dict.speed)
  }
  break;
 case 'dictExport':exportProgress();break;
 case 'dictImport':$('#progressFile').click();break;
 case 'confirmRestore':
  if(pendingRestore&&!exam){
   db=pendingRestore;pendingRestore=null;n=db.n;modal.close();dictMessage='';
   navigate(db.lastMode);persist();if(saveAvailable)toast('Đã khôi phục tiến độ '+testTitle+'.')
  }
  break;
 }
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='dictForm')return;
 e.preventDefault();tryWord()
});
document.addEventListener('input',e=>{
 if(e.target.id!=='wordEntry'||page!=='dict')return;
 const r=dictRow();r.draft=e.target.value;r.failed=false;dictMessage='';
 e.target.setAttribute('aria-invalid','false');
 const m=$('#dictFeedback');m.className='';m.textContent='Gõ xong, nhấn Enter hoặc Kiểm tra.';
 commitDict()
});
document.addEventListener('change',e=>{
 if(e.target.id==='dictSpeed'){
  db.dict.speed=+e.target.value;$('#dictSpeedLabel').textContent=db.dict.speed+'x';
  if(playing?.dict)audio.playbackRate=db.dict.speed;
  commitDict()
 }
 if(e.target.id==='progressFile'){selectBackup(e.target.files[0]);e.target.value=''}
});
