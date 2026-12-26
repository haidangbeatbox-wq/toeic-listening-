'use strict';
// One independent session per recording, plus the short practice in Từ vựng.
// Store only IDs. Workbook entries include lesson data, which changes between releases.
const drillUnit=k=>'u'+unitId(k);
const drillTitle=id=>id==='all'?'Từ vựng · Luyện tai':'Câu '+id.slice(1)+(+id.slice(1)>=32?'–'+(+id.slice(1)+2):'');
const drillItems=k=>k<32?words.filter(x=>x.q.n===k):workbook(k).entries;
const drillComplete=r=>r.done===r.ids.length;
const firstHits=r=>r.done-r.retried.length;
const emptyDrill=ids=>({ids,heard:[],done:0,retried:[],options:[],wrong:[],rounds:0,last:null,updated:0});
function validOptions(ids,target){
 if(!target||!Array.isArray(ids)||ids.length!==3||!ids.includes(target)||!ids.every(id=>byId(id)))return false;
 const choices=ids.map(byId);
 return new Set(choices.map(x=>x.w[1])).size===3&&new Set(choices.map(x=>typedForm(x.w[0]))).size===3
}
function readDrills(saved){
 const data={};
 if(!saved||typeof saved!=='object')return data;
 const select=(items,list)=>Array.isArray(items)?list.filter(id=>items.includes(id)):[];
 const count=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0;
 for(const id of ['all',...unitList(nums).map(drillUnit)]){
  const raw=saved[id];
  if(!Array.isArray(raw?.ids)||!raw.ids.length)continue;
  const ids=raw.ids;
  if(id==='all'){
   if(ids.length>8||new Set(ids).size!==ids.length||!ids.every(x=>byId(x)))continue
  }else{
   const expected=drillItems(+id.slice(1)).map(x=>x.id);
   if(expected.length!==ids.length||!expected.every((x,i)=>x===ids[i]))continue
  }
  const r=emptyDrill(ids.slice());
  r.done=count(raw.done,ids.length);
  r.retried=select(raw.retried,ids.slice(0,r.done));
  r.heard=select(raw.heard,ids.slice(0,r.done+1));
  if(validOptions(raw.options,ids[r.done])){
   r.options=raw.options.slice();
   r.wrong=select(raw.wrong,r.options.filter(x=>x!==ids[r.done]))
  }
  r.updated=count(raw.updated,8640000000000000);
  r.rounds=count(raw.rounds,1000000);
  if(r.rounds&&count(raw.last?.total,words.length)){
   r.last={total:raw.last.total,first:count(raw.last.first,raw.last.total)}
  }
  data[id]=r
 }
 return data
}
function drillCaption(r){
 const total=r.ids.length;
 return 'Đã nghe '+r.heard.length+'/'+total+' · Đã xong '+r.done+'/'+total
}
function drillAction(r){
 return !r?'Bắt đầu':drillComplete(r)?'Xem kết quả':'Tiếp tục từ '+(r.done+1)
}
function lessonDrillCard(q){
 const r=db.drills[drillUnit(q.n)];
 return ico('ear',21)+'<span class="drillLabel">Nghe và chọn nghĩa'+
  (r?'<small>'+drillCaption(r)+'</small>':'')+'</span>'+
  (r?'':'<span class="tag">'+q.words.length+' từ</span>')+
  '<span class="soft practiceStart">'+ico(r&&drillComplete(r)?'circle-check':'play',16)+'<span>'+drillAction(r)+'</span></span>'
}
function listeningPractice(q){
 return btn('drill',lessonDrillCard(q),'panel listeningPractice','current','aria-haspopup="dialog"')
}
function vocabDrillCard(count){
 const r=db.drills.all;
 return '<div><b>Nghe và chọn nghĩa</b><small>'+(r?drillCaption(r):'Nghe từ tiếng Anh trước khi xem chữ.')+'</small></div>'+
  btn('drill',ico('ear',18)+(r?drillAction(r):'Luyện tai'),'soft','all',!count&&!r?'disabled':'')
}
function saveDrill(study=false){
 const {id,state:r}=drill;
 r.updated=Date.now();
 persist(study);
 const card=$('.listeningPractice');
 if(card&&id===drillUnit(n))card.innerHTML=lessonDrillCard(wordExercise());
 if(id==='all'&&$('.earIntro'))$('.earIntro').innerHTML=vocabDrillCard(filterWords().length);
 if($('#drillSave'))$('#drillSave').innerHTML=saveLabel();
 if($('#drillStats'))$('#drillStats').innerHTML=drillStats(r)
}
function drillStats(r){
 const n=r.ids.length;
 return `<div class="drillCounts"><span>Đã nghe <b>${r.heard.length}/${n}</b></span><span>Đã xong <b>${r.done}/${n}</b></span><span>Đúng lần đầu <b>${firstHits(r)}/${n}</b></span></div>${bar(r.done/n*100)}`
}
function startDrill(scope,restart=false){
 const id=scope==='current'?drillUnit(n):scope;
 let r=db.drills[id];
 if(!r||restart&&drillComplete(r)){
  let ids;
  if(id==='all'){
   const pool=filterWords().slice();
   ids=[];
   while(pool.length&&ids.length<8){
    const [x]=pool.splice(Math.floor(Math.random()*pool.length),1);
    if(!ids.some(v=>typedForm(byId(v).w[0])===typedForm(x.w[0])))ids.push(x.id)
   }
   if(!ids.length&&r)ids=r.ids.slice()
  }else if(scope==='current'||r)ids=drillItems(+id.slice(1)).map(x=>x.id);
  if(!ids?.length)return toast('Chưa có từ nào để luyện.');
  const next=emptyDrill(ids);
  if(r){next.rounds=r.rounds;next.last=r.last}
  r=db.drills[id]=next
 }
 drill={id,state:r,list:r.ids.map(byId)};
 nextSound()
}
function drillOptions(x){
 const pool=words.slice(),options=[x.id];
 while(options.length<3&&pool.length){
  const [y]=pool.splice(Math.floor(Math.random()*pool.length),1);
  if(!options.some(v=>byId(v).w[1]===y.w[1]||typedForm(byId(v).w[0])===typedForm(y.w[0])))options.push(y.id)
 }
 const swap=Math.floor(Math.random()*options.length);
 [options[0],options[swap]]=[options[swap],options[0]];
 return options
}
function recordHeard(source,id){
 if(!drill||!source||source.id!=='drillReplay'||!modal.open||!modal.contains(source))return;
 const r=drill.state;
 if(r.heard.includes(id))return;
 r.heard.push(id);saveDrill(true)
}
const tryAgainText='<p>Chưa đúng. Nghe lại chậm hơn rồi chọn một trong các nghĩa còn lại.</p>';
function nextSound(){
 const {state:r,id,list}=drill;
 stopAudio();
 if(drillComplete(r)){
  dialog('Hoàn thành lượt nghe',`<div class="drillSummary">
   <b>${testTitle} · ${drillTitle(id)} · Lượt ${r.rounds}</b>
   ${drillStats(r)}
   <p>${r.retried.length?'Bạn đã sửa đúng '+r.retried.length+' từ. Bấm loa để nghe lại các từ này.':'Bạn đã chọn đúng tất cả ngay lần đầu.'}</p>
   ${r.retried.map(v=>{const x=byId(v);return '<div class="reviewSound">'+ib('wordSound','volume-2','Nghe '+esc(x.w[0]),v,'icon audioWord')+'<div><b lang="en">'+esc(x.w[0])+'</b><small>'+esc(x.w[1])+'</small></div></div>'}).join('')}
   <div class="actions">${btn('repeatDrill',ico('rotate-ccw',16)+(id==='all'?'Lượt mới':'Luyện lại'),'soft')}${btn('close','Xong','primary')}</div></div>`);return
 }
 const x=list[r.done];
 drill.current=x.id;
 if(!r.options.length)r.options=drillOptions(x);
 saveDrill();
 dialog('Nghe và chọn nghĩa',`<section class="earBox">
  <div class="row drillHead"><b>Từ ${r.done+1} / ${list.length}</b><small id="drillSave" role="status">${saveLabel()}</small></div>
  <div id="drillStats" aria-live="polite">${drillStats(r)}</div>
  ${btn('wordSound',ico('volume-2',22)+'Nghe lại','soft',x.id,'id="drillReplay"')}
  <div class="choices long">${r.options.map((v,i)=>btn('pickMeaning','<strong>'+L[i]+'</strong>'+esc(byId(v).w[1]),r.wrong.includes(v)?'wrong':'',v,r.wrong.includes(v)?'disabled':'')).join('')}</div>
  <div id="meaning" aria-live="polite">${r.wrong.length?tryAgainText:''}</div>
 </section>`);
 say(x.id,$('#drillReplay'),r.wrong.length?.75:undefined)
}
function pickMeaning(b,v){
 const r=drill.state,x=drill.list[r.done];
 if(!x||drill.current!==x.id||!r.options.includes(v)||r.wrong.includes(v))return;
 if(x.id!==v){
  b.classList.add('wrong');b.disabled=true;r.wrong.push(v);
  $('#meaning').innerHTML=tryAgainText;
  saveDrill(true);say(x.id,$('#drillReplay'),.75);return
 }
 // Credit the word now, before the learner closes the dialog or clicks Next.
 if(r.wrong.length)r.retried.push(x.id);
 r.done++;r.options=[];r.wrong=[];
 if(drillComplete(r)){r.rounds++;r.last={first:firstHits(r),total:r.done}}
 b.classList.add('correct');modal.querySelectorAll('[data-do=pickMeaning]').forEach(t=>t.disabled=true);
 $('#meaning').innerHTML=`<p>Đúng rồi! <strong>${esc(x.w[0])}</strong> nghĩa là “${esc(x.w[1])}”. Đọc nhại theo hai lần nhé.</p>${btn('nextSound',drillComplete(r)?'Xem kết quả':'Từ tiếp theo','primary')}`;
 saveDrill(true);header()
}
function drillTotals(records){
 const states=Object.values(records);
 return {done:states.reduce((n,r)=>n+r.done,0),total:states.reduce((n,r)=>n+r.ids.length,0),heard:states.reduce((n,r)=>n+r.heard.length,0)}
}
function drillProgressLink(){
 const {total,done,heard}=drillTotals(db.drills);
 return `<div class="row progressLink earProgress"><div><b>Nghe và chọn nghĩa</b><small>${total?'Đã nghe '+heard+'/'+total+' · Đã xong '+done+'/'+total:'Chưa bắt đầu'}</small></div>${total?btn('drillHistory','Xem chi tiết','soft'):''}</div>`
}
function drillHistory(){
 const rows=Object.entries(db.drills).sort((a,b)=>b[1].updated-a[1].updated);
 dialog('Nghe và chọn nghĩa',`<p>${testTitle} · Tiến độ lượt gần nhất của từng bài</p>
  ${rows.map(([id,r])=>`<section class="drillRow"><div class="row"><b>${drillTitle(id)}</b>${btn('drill',drillAction(r),'soft',id)}</div>
  ${drillStats(r)}
  ${r.last?'<small>Đã hoàn thành '+r.rounds+' lượt · Lần gần nhất đúng ngay '+r.last.first+'/'+r.last.total+'</small>':''}</section>`).join('')}
  ${btn('progress',ico('chevron-left',16)+'Tiến độ đề','outline')}`)
}
