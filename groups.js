'use strict';
// The recording ID is also the first question number in a listening unit.
const unitId=k=>get(k).id;
const trio=k=>lessons.slice(unitId(k)-1,unitId(k)+2);
const unitList=ids=>[...new Set(ids.map(unitId))];
const lessonSpan=q=>q.n<32?track(q).span:[0,track(q).duration];
const noMoreWords=k=>trio(k).every(lessonReady);
const readyToLeave=k=>k<32?lessonReady(get(k)):!db.groupDraft&&trio(k).every(q=>db.attempt[q.n]!=null)&&noMoreWords(k);
const missingWords=()=>trio(n).find(q=>!lessonReady(q));
function groupNavigation(i){
 const items=range(i).filter(k=>unitId(k)===k);
 return '<div class="numbers ranges">'+items.map(k=>{
  const qs=trio(k),current=unitId(n)===k;
  const done=qs.filter(q=>db.attempt[q.n]!=null).length;
  const state=qs.map(q=>db.incorrect.includes(q.n)?'bad':db.attempt[q.n]!=null?'ok':db.groupDraft?.picks?.[q.n]!=null?'chosen':'');
  return btn('jump',`<span>${k}–${k+2}</span><span class="rangeMarks" aria-hidden="true">${state.map(s=>'<i class="'+s+'"></i>').join('')}</span>`,
   current?'here':done===3?(state.includes('bad')?'hasMiss':'complete'):'',k,
   `aria-label="Câu ${k} đến ${k+2}, đã làm ${done} trên 3" ${current?'aria-current="step"':''}`)
 }).join('')+'</div>'
}
// Keep drafts separate from graded attempts. Old backups can contain one unanswered
// selection and one or two graded questions from the same recording.
function readGroupDraft(data,k){
 if(k<32||data?.id!==unitId(k)||!data.picks||typeof data.picks!=='object')return null;
 const picks={};
 for(const q of trio(k)){
  const value=data.picks[q.n];
  if(Number.isInteger(value)&&value>=0&&value<q.en.length)picks[q.n]=value
 }
 return {id:unitId(k),picks}
}
function initGroup(retry=false){
 if(n<32||examReview)return;
 const items=trio(n);
 let draft=readGroupDraft(db.groupDraft,n);
 if(retry)draft={id:unitId(n),picks:{}};
 if(!draft&&(!items.every(q=>db.attempt[q.n]!=null)||(!db.checked&&db.pendingChoice!=null))){
  const picks={};
  for(const {n:k} of items)if(db.attempt[k]!=null)picks[k]=db.attempt[k];
  if(!db.checked&&Number.isInteger(db.pendingChoice)&&get(n).en[db.pendingChoice])picks[n]=db.pendingChoice;
  draft={id:unitId(n),picks}
 }
 delete db.pendingChoice;
 if(draft)db.groupDraft=draft;else delete db.groupDraft;
 result=db.checked=!draft;
 sel=null
}
function groupAnswers(){
 return examReview?db.exam.ans:result?db.attempt:db.groupDraft.picks
}
function groupStatus(){
 const answers=groupAnswers();
 const selected=trio(n).filter(q=>result?answers[q.n]===q.answer:answers[q.n]!=null).length;
 return result?selected+'/3 đúng':'Đã chọn '+selected+'/3'
}
function groupSave(q){
 const marked=db.saved.includes(q.n);
 return btn('groupSave',ico('bookmark',18),'icon'+(marked?' on':''),q.n,
  'aria-label="'+(marked?'Bỏ lưu':'Lưu')+' câu '+q.n+'" aria-pressed="'+marked+'" title="'+(marked?'Bỏ lưu':'Lưu')+' câu '+q.n+'"')
}
function groupQuestion(q){
 const choice=groupAnswers()[q.n],right=choice===q.answer;
 const lang=result;
 return `<section class="groupQuestion" id="question-${q.n}" aria-labelledby="groupTitle${q.n}">
  <div class="groupHeading"><h3 id="groupTitle${q.n}"><b>${q.n}.</b> <span lang="en">${esc(q.question)}</span></h3>${groupSave(q)}</div>
  <small class="groupMeaning" ${lang?'':'hidden'}>${esc(q.viet)}</small>
  ${!result?`<div class="groupHint" hidden>${esc(q.hint)}${btn('groupSlow',ico('ear',16)+'Nghe gợi ý 0.65x','thin',q.n)}</div>`:''}
  <div class="choices long" role="group" aria-label="Chọn đáp án câu ${q.n}">
  ${q.en.map((text,j)=>btn('groupChoice','<strong>'+L[j]+'</strong><span><span lang="en">'+esc(text)+'</span><small class="groupMeaning" '+(lang?'':'hidden')+'>'+esc(q.vi[j])+'</small></span>',
   result?(j===q.answer?'correct':choice===j?'wrong':''):(choice===j?'picked':''),j,
   `data-q="${q.n}" aria-pressed="${choice===j}" ${result?'disabled':''}`)).join('')}</div>
  ${result?`<div class="groupReason ${right?'right':'wrongAnswer'}"><b>${ico(right?'circle-check':'circle-x',17)}${right?'Đúng · '+L[q.answer]:(choice==null?'Bỏ trống':'Bạn chọn '+L[choice])+' · Đáp án '+L[q.answer]}</b><p>${esc(q.ex)}</p>
  ${btn('groupCue',ico('volume-2',17)+'Nghe câu chứa đáp án','thin',q.n)}</div>`:''}
 </section>`
}
function groupTabs(){
 return trio(n).map(q=>btn('groupWords',`Câu ${q.n}${!examReview&&lessonReady(q)?ico('circle-check',16):''}`,q.n===n?'current':'',q.n,`aria-pressed="${q.n===n}"`)).join('')
}
function groupVocab(){
 const q=get(n);
 return `<div class="vocabSelector row"><h2>Từ vựng theo câu</h2><div id="wordTabs" role="group" aria-label="Từ vựng theo câu">${groupTabs()}</div></div>
 ${wordPanel(q)}${matchPanel(q)}${listeningPractice(q)}`
}
function groupReminder(){
 const left=lessonReady(get(n))?missingWords():get(n);
 return left?btn('typeMissing',ico('pen-line',16)+'Hoàn thành từ vựng câu '+left.n,'thin'):ico('circle-check',18)+'Bạn đã gõ và nối đúng từ của cả 3 câu.'
}
function groupActions(){
 const ready=examReview||noMoreWords(n),id=unitId(n);
 const first=queue&&queue[0]===id,last=queue?queue.at(-1)===id:id===98;
 return (examReview?'':'<div id="typingReminder" aria-live="polite">'+groupReminder()+'</div>')+
  `<div class="bottom row afterTerms">${btn('prev',ico('chevron-left',18)+'Nhóm trước','outline','',first||!ready?'disabled':'')}
   ${btn('next',(ready?'':ico('lock',16))+(last?(queue?'Hoàn tất':'Xem kết quả'):'Nhóm tiếp theo'),'primary','',ready?'':'disabled')}</div>`
}
function groupLesson(){
 const qs=trio(n),first=qs[0],id=first.n,p=part(id),pos=(id-bounds[p])/3+1;
 const title='Câu '+id+'–'+(id+2);
 const total=range(p).length/3;
 const summary=queue?'Ôn tập · '+(queue.indexOf(id)+1)+'/'+queue.length:'';
 return `<div class="layout wrap groupLayout"><aside id="side">${sidebar()}</aside><article>
 <div class="titleRow"><div class="title"><span class="label">Part ${p+1}</span><h1>${parts[p]}</h1></div><div class="headActions">${btn('guide',`<span class="modeText">Học từng bước</span><span class="switch ${db.guide?'on':''}"></span>`,'mode','','role="switch" aria-label="Học từng bước" aria-checked="'+db.guide+'"')}${btn('drawer',ico('list-music',20),'icon mobile','','aria-label="Chọn nhóm câu"')}</div></div>
 ${queue?`<div class="reviewBanner">${summary} ${btn('finishQueue','Kết thúc ôn','thin')}</div>`:''}
 <section class="panel lesson groupLesson">
 <div class="questionHead row"><h2>${title} <span>· Nhóm ${pos}/${total}</span></h2><span id="groupCount" class="tag" role="status">${groupStatus()}</span></div>
 ${db.guide&&!examReview&&!result?'<p class="groupGuide">Đọc trước cả 3 câu. Nghe một lượt và chọn một đáp án cho mỗi câu.</p>':''}
 ${!result?`<div class="previewPrompts">${qs.map(q=>btn('goCard','<b>'+q.n+'.</b><span lang="en">'+esc(q.question)+'</span>','',q.n)).join('')}</div>`:''}
 <div class="groupPlayer">${player(first)}<div class="jumpWithin">${qs.map(q=>btn('goCard','Câu '+q.n,groupAnswers()[q.n]!=null?'answered':'',q.n)).join('')}</div></div>
 ${hasPic(first)?pic(first):''}
 <div class="questionTrio">${qs.map(groupQuestion).join('')}</div>
 <div class="groupControls">
 <div class="assist">${!result?btn('groupTranslate',ico('book-open',16)+'Dịch 3 câu','thin','','aria-pressed="false"')+btn('groupTips',ico('lightbulb',17)+'Gợi ý','thin','','aria-pressed="false"'):''}
 ${btn('groupText',ico('file-text',17)+'Lời thoại','thin','','aria-expanded="false"')}</div>
 ${result?(examReview?'':btn('groupRedo',ico('rotate-ccw',17)+'Làm lại cả nhóm','soft')):btn('groupCheck',ico('circle-check',18)+'Kiểm tra 3 câu','primary','','id="check" '+(qs.every(q=>groupAnswers()[q.n]!=null)?'':'disabled'))}
 </div><div id="extra"></div></section>
 ${result?'<section id="groupVocab">'+groupVocab()+'</section><div id="groupActions">'+groupActions()+'</div>':''}
 <div class="source">ETS 2023 · ${testTitle} · ${title} ${btn('about','Nguồn học liệu','thin')}</div>
 </article></div>`
}
function chooseGrouped(k,j){
 if(result||examReview||!trio(n).some(q=>q.n===k)||!get(k).en[j])return;
 const picks=db.groupDraft.picks;
 picks[k]=j;
 document.querySelectorAll('#question-'+k+' .choices button').forEach((b,i)=>{
  b.classList.toggle('picked',i===j);b.setAttribute('aria-pressed',i===j)
 });
 document.querySelector('.jumpWithin [data-do=goCard][data-v="'+k+'"]').classList.add('answered');
 $('#groupCount').textContent=groupStatus();
 $('#check').disabled=trio(n).some(q=>picks[q.n]==null);
 persist();refreshSide()
}
function checkGroup(){
 if(result||examReview)return;
 const qs=trio(n),answers=groupAnswers();
 if(qs.some(q=>answers[q.n]==null))return toast('Hãy chọn đáp án cho cả 3 câu.');
 for(const q of qs)db.attempt[q.n]=answers[q.n];
 db.incorrect=nums.filter(k=>db.attempt[k]!=null&&db.attempt[k]!==get(k).answer);
 delete db.groupDraft;
 result=db.checked=true;
 n=db.n=missingWords()?.n??unitId(n);
 persist(true);render(false);
 $('.questionTrio').scrollIntoView({block:'start',behavior:'smooth'})
}
function switchGroupWords(k){
 if(!result||unitId(k)!==unitId(n))return;
 if(playing?.short)stopAudio();
 n=k;if(!examReview){db.n=k;persist()}
 $('#groupVocab').innerHTML=groupVocab();
 $('#groupVocab').scrollIntoView({block:'start',behavior:'smooth'})
}
function requireGroup(){
 modal.close();
 if(page!=='learn'||examReview||n!==db.n)go(db.n,db.checked,false,null);
 if(!result){
  const blank=trio(n).find(q=>groupAnswers()[q.n]==null);
  const target=blank?$('#question-'+blank.n):$('#check');
  target.scrollIntoView({block:'center',behavior:'smooth'});
  toast(blank?'Chọn đủ 3 đáp án rồi bấm Kiểm tra nhé.':'Bấm Kiểm tra 3 câu trước khi chuyển nhóm nhé.');
  return
 }
 const todo=lessonReady(get(n))?missingWords():get(n);
 if(todo&&todo.n!==n)switchGroupWords(todo.n);
 goToTyping()
}
function toggleGroupInfo(b,selector,label,hide,icon){
 const show=b.getAttribute('aria-pressed')!=='true';
 if(!show&&playing?.source?.closest(selector))stopAudio();
 document.querySelectorAll(selector).forEach(el=>el.hidden=!show);
 b.setAttribute('aria-pressed',show);b.classList.toggle('on',show);b.innerHTML=ico(icon,17)+(show?hide:label)
}
function groupEvent(a,b,k){
 switch(a){
 case 'groupChoice':chooseGrouped(+b.dataset.q,k);break;
 case 'groupCheck':checkGroup();break;
 case 'groupRedo':initGroup(true);persist();render();break;
 case 'groupWords':switchGroupWords(k);break;
 case 'goCard':$('#question-'+k).scrollIntoView({block:'start',behavior:'smooth'});break;
 case 'groupSave':
  db.saved=togg(db.saved,k);persist();b.outerHTML=groupSave(get(k));toast(db.saved.includes(k)?'Đã lưu câu '+k:'Đã bỏ lưu câu '+k);break;
 case 'groupCue':case 'groupSlow':if(playing?.source===b)stopAudio();else playCue(get(k),b,a==='groupSlow'?.65:db.speed);break;
 case 'groupTranslate':toggleGroupInfo(b,'.groupMeaning','Dịch 3 câu','Ẩn bản dịch','book-open');break;
 case 'groupTips':toggleGroupInfo(b,'.groupHint','Gợi ý','Ẩn gợi ý','lightbulb');break;
 case 'groupText':{
  const open=!$('#script');
  if(!open&&playing?.source?.closest('#script'))stopAudio();
  $('#extra').innerHTML=open?script(get(n)):'';
  b.classList.toggle('on',open);b.setAttribute('aria-expanded',open);
  if(open)$('#script').scrollIntoView({block:'nearest',behavior:'smooth'});
  break}
 }
}
