'use strict';
// Add new vocabulary after existing entries. Backups store question-index pairs.
// Each occurrence keeps its own source, including reading-only words in the options.
function addVocabulary(){
 for(const [key,value] of Object.entries(meaningUpdates)){
  const [num,i]=key.split('-'),q=get(+num);
  (q.oldMeanings??={})[i]=q.words[i][1];
  q.words[i][1]=value
 }
 for(const entries of Object.values(wordExtras)){
  for(const [num,kind,index,en,vi,text] of entries){
   const q=get(num),i=q.words.length;
   q.words.push([en,vi]);
   (q.extra??={})[i]={kind,index,text};
   if(!kind)q.heard[i]=[index,text]
  }
 }
}
const wordKey=(q,i)=>q.entries?q.entries[i].id:q.n+'-'+i;
const entryMap=new Map();
const wordSets=new Map();
function workbook(k=n){
 const id=unitId(k);
 if(wordSets.has(id))return wordSets.get(id);
 const entries=[],seen=new Map();
 for(const q of trio(id)){
  q.words.forEach(([en,vi],i)=>{
   const x=byId(q.n+'-'+i),key=typedForm(en)+'|'+vi;
   const first=seen.get(key);
   if(first){
    first.aliases.push(x.id);
    return
   }
   const extra=q.extra?.[i],kind=extra?.kind||0;
   const index=kind?extra.index:q.heard[i][0];
   const line=kind===1?q.question:kind===2?q.en[index]:track(q).lines[index][0];
   const excerpt=kind?extra.text:q.heard[i][1];
   const entry={...x,aliases:[],kind,index,pos:line.indexOf(excerpt)};
   seen.set(key,entry);entries.push(entry)
  })
 }
 entries.sort((a,b)=>a.kind-b.kind||(a.kind?a.q.n-b.q.n:0)||a.index-b.index||a.pos-b.pos);
 const sheet={n:id,entries,words:entries.map(x=>x.w)};
 // Small, balanced matching rounds. Never put identical meanings in a round.
 const count=Math.ceil(entries.length/5),size=Math.floor(entries.length/count);
 const batches=Array.from({length:count},(_,i)=>({limit:size+Number(i<entries.length%count),items:[]}));
 const uses=new Map();
 for(const {w} of entries)uses.set(w[1],(uses.get(w[1])||0)+1);
 // Place synonyms in separate rounds first. Fill other slots in recording order.
 const sorted=entries.slice().sort((a,b)=>uses.get(b.w[1])-uses.get(a.w[1]));
 for(const x of sorted){
  const allowed=r=>r.items.length<r.limit&&!r.items.some(y=>y.w[1]===x.w[1]);
  const preferred=batches[Math.floor(entries.indexOf(x)*count/entries.length)];
  (allowed(preferred)?preferred:batches.find(allowed)).items.push(x)
 }
 sheet.rounds=batches.map(({items})=>{
  items.sort((a,b)=>entries.indexOf(a)-entries.indexOf(b));
  return {n:id,entries:items,words:items.map(x=>x.w),sheet}
 });
 wordSets.set(id,sheet);
 return sheet
}
function copyAliasProgress(data,type){
 for(const q of lessons){
  if(q.n<32||q.id!==q.n)continue;
  for(const x of workbook(q.n).entries){
   if(!x.aliases.length)continue;
   // Retain completed work if either copy was already solved in an old lesson.
   const keys=[x.id,...x.aliases];
   const complete=keys.find(id=>type==='match'?data[id]===x.w[1]:typedForm(data[id]||'')===typedForm(x.w[0]));
   const id=complete||keys.find(id=>data[id]);
   if(id)data[x.id]=data[id];
   for(const alias of x.aliases)delete data[alias]
  }
 }
 return data
}
const wordExercise=()=>n<32?get(n):workbook();
const listLabels=['Bài nghe','Câu hỏi','Lựa chọn'];
function bookGuide(sheet){
 const left=sheet.words.length-typedCount(sheet);
 if(!left)return pairedAll(sheet)?'Bạn đã gõ và nối đúng cả nhóm.':'Đã gõ đúng hết. Bây giờ hãy nối từng nhóm nhỏ với nghĩa tiếng Việt.';
 return 'Bấm loa để nghe riêng từng mục. Gõ lại rồi nhấn Enter. Bấm “Nghe cả câu” để nghe cách nói trong bài.'
}
function wordJumps(sheet){
 return listLabels.map((label,kind)=>{
  const total=sheet.entries.filter(x=>x.kind===kind).length;
  return total?btn('groupSection',label+' <b>'+total+'</b>','',kind,'aria-controls="wordSection'+kind+'"'):''
 }).join('')
}
function nextWordAction(sheet){
 if(examReview)return '';
 const todo=sheet.words.length-typedCount(sheet);
 return btn('typeMissing',todo?'Gõ tiếp'+ico('chevron-down',15):pairedAll(sheet)?'Cuối bài'+ico('chevron-down',15):'Nối từ'+ico('route',15),'soft')
}
function groupVocab(){
 const s=workbook(),total=s.words.length;
 const sections=listLabels.map((label,kind)=>{
  const rows=s.entries.map((x,i)=>x.kind===kind?wordRow(x.q,x.w,x.i,s,i):'').join('');
  return rows?'<section class="wordSection" id="wordSection'+kind+'"><h3>'+['Trong bài nghe','Trong câu hỏi','Trong các lựa chọn A–D'][kind]+'</h3>'+rows+'</section>':''
 }).join('');
 return `<details class="panel basics fullBook" open>
  <summary>${ico('book-open',21)}Từ vựng cần nhớ <span class="tag">Câu ${s.n}–${s.n+2}</span>${ico('chevron-down',19)}</summary>
  <div class="bookLinks">${wordJumps(s)}</div>
  ${examReview?'':`<div class="typeGuide" id="typeGuide">${bookGuide(s)}</div>`}
  <div class="bookMeter"><b>${examReview?'Từ và cụm từ':'Đã gõ đúng'} <span class="tag" aria-live="polite" id="typeCount">${examReview?total:typedCount(s)+'/'+total}</span></b><div id="wordAction">${nextWordAction(s)}</div></div>
  ${sections}
 </details>${examReview?'':roundPanel(s)}${listeningPractice(s)}`
}
let roundIndex=0;
function roundPanel(s,index){
 roundIndex=index??Math.max(0,s.rounds.findIndex(r=>!pairedAll(r)));
 return matchPanel(s.rounds[roundIndex])
}
function roundStatus(s){
 const finished=pairedAll(s.rounds[roundIndex]);
 const step=finished&&!pairedAll(s)?btn('groupUnfinished','Nối tiếp'+ico('chevron-right',16),'soft'):'';
 return `<div class="matchPages" role="group" aria-label="Chọn lượt nối"><b>Lượt</b>
  ${s.rounds.map((r,j)=>btn('groupRound',j+1,'pagePair'+(pairedAll(r)?' finished':''),j,
   'aria-label="Lượt '+(j+1)+', đã nối '+pairedCount(r)+' trên '+r.words.length+'" aria-pressed="'+(j===roundIndex)+'"')).join('')}
  ${step}</div>`
}
function openRound(index){
 const s=workbook();
 if(!s.rounds[index])return;
 if(playing?.short)stopAudio();
 $('#pairPanel').outerHTML=roundPanel(s,index);
 $('#pairPanel').open=true;
 $('#pairPanel').scrollIntoView({block:'start',behavior:'smooth'})
}
function openUnfinished(){
 const idx=workbook().rounds.findIndex(r=>!pairedAll(r));
 if(idx>=0)openRound(idx)
}
function bookJump(kind){
 $('.fullBook').open=true;
 $('#wordSection'+kind)?.scrollIntoView({block:'start',behavior:'smooth'})
}
function sourceLabel(q,i){
 const x=q.extra?.[i];
 return x?.kind===1?'Xem câu '+q.n:x?.kind===2?'Xem '+q.n+L[x.index]:'Nghe cả câu'
}
function wordLink(q,i){
 return ico(q.extra?.[i]?.kind?'book-open':'headphones',14)+sourceLabel(q,i)
}
// Teach the difference between the expression heard and the paraphrase on the test.
function paraphrase(q){
 if(activeTest!==1||q.id!==32)return '';
 const [spoken,printed,vi]=[
  ['upgrade my seats','request a ticket change','Nâng hạng ghế là một cách đổi vé.'],
  ['system seems to be down','a computer program is not working','“Down” ở đây là ngừng hoạt động. “I’m sorry” báo hiệu lời xin lỗi.'],
  ['better seats will cost more','an increase in price','“Cost more” nghĩa là phải trả thêm tiền, tức giá tăng.']
 ][q.n-32];
 return `<div class="rephrase"><small>Nghe thấy</small><strong lang="en">${spoken}</strong><small>Trong đáp án</small><strong lang="en">${printed}</strong><p>${vi}</p></div>`
}
