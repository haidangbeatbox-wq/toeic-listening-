'use strict';
// Cross-site transfer runs only on an explicit click from the private learning site.
// The URL contains a temporary channel ID, never the learner's backup.
const pagesURL=new URL('https://haidangbeatbox-wq.github.io/toeic-listening-/');
const isStudySite=origin=>/^https:\/\/[a-z0-9-]+\.chatgpt\.site$/.test(origin);
const canSendProgress=()=>isStudySite(location.origin);
const backupPayload=()=>({app:fileLabel,version:2,time:new Date().toISOString(),progress:db});
let stopTransfer=()=>{};
function sendProgress(){
 if(!canSendProgress()||exam)return;
 stopTransfer();
 const out=$('#transferNote');
 const channel=crypto.randomUUID();
 const dest=new URL(pagesURL);
 dest.searchParams.set('test',activeTest);
 dest.hash='nhan='+channel;
 const tab=window.open(dest.href,'_blank');
 const fallback='Nếu trang mới chưa nhận được, hãy bấm Tải bản sao, rồi chọn Khôi phục trên GitHub Pages.';
 if(!tab){out.textContent='Trình duyệt đã chặn cửa sổ mới. '+fallback;return}
 out.textContent='Đang mở GitHub Pages…';
 function send(event){
  if(event.source!==tab||event.origin!==dest.origin||event.data?.type!=='nghene-ready'||event.data.channel!==channel)return;
  stopTransfer();
  tab.postMessage({type:'nghene-copy',channel,backup:backupPayload()},dest.origin);
  out.textContent='Hãy kiểm tra số câu ở trang mới và bấm Khôi phục. Bản trên trang này vẫn được giữ.'
 }
 const timer=setTimeout(()=>{stopTransfer();out.textContent=fallback},45000);
 stopTransfer=()=>{clearTimeout(timer);window.removeEventListener('message',send);stopTransfer=()=>{}};
 window.addEventListener('message',send)
}
function receiveProgress(channel){
 const source=window.opener;
 const fallback=()=>dialog('Chuyển tiến độ '+testTitle,'<p>Trên trang cũ, bấm ảnh đại diện rồi chọn <b>Tải bản sao</b>. Tại đây, bấm <b>Khôi phục</b> và chọn tệp vừa tải.</p>'+backupControls());
 if(!source||!channel)return fallback();
 dialog('Nhận tiến độ '+testTitle,'<p>Đang nhận bản sao từ trang học cũ…</p>');
 function receive(event){
  if(event.source!==source||!isStudySite(event.origin)||event.data?.type!=='nghene-copy'||event.data.channel!==channel)return;
  done();
  if(!modal.open)return;
  try{reviewBackup(readBackup(event.data.backup))}catch{fallback()}
 }
 const timer=setTimeout(()=>{done();if(modal.open)fallback()},12000);
 function done(){clearTimeout(timer);window.removeEventListener('message',receive);modal.removeEventListener('close',done)}
 modal.addEventListener('close',done);
 window.addEventListener('message',receive);
 // Only a readiness signal goes to the opener. No local data is returned.
 source.postMessage({type:'nghene-ready',channel},'*')
}
function reviewBackup(copy){
 const sum=copy.dict.rows.reduce((v,r)=>v+r.correct,0);
 const before=drillTotals(db.drills),after=drillTotals(copy.drills);
 const earNotice=before.total||after.total?'<p>Nghe và chọn nghĩa · Máy này đã xong '+before.done+' từ, bản sao đã xong '+after.done+' từ.</p>':'';
 const warning=before.done>after.done?'Bản sao có ít từ Nghe và chọn nghĩa đã hoàn thành hơn. Hãy tải bản hiện tại trước khi tiếp tục.':sum<totalDictWords()?'Bạn đã điền được nhiều từ hơn trên máy này. Hãy tải bản hiện tại trước khi tiếp tục.':'Bạn có thể tải bản hiện tại trước khi tiếp tục.';
 pendingRestore=copy;
 dialog('Khôi phục quá trình học?',`<p>Máy này có ${totalDictWords()} từ điền đúng và ${count()} câu trắc nghiệm đã làm.</p><p>Bản sao ${testTitle} có <strong>${sum} từ điền đúng</strong>, ${Object.keys(copy.attempt).length} câu trắc nghiệm đã làm và ${copy.days.length} ngày học.</p>${earNotice}<p><strong>Khôi phục sẽ thay thế tiến độ ${testTitle} trên trình duyệt này.</strong> ${warning}</p><div class="actions">${btn('dictExport','Tải bản hiện tại','soft')}${btn('close','Hủy','outline')}${btn('confirmRestore','Khôi phục','primary')}</div>`)
}
// A partial checkpoint has only validated sentence counts and study dates.
// Merge it without touching the learner's answers, vocabulary, exams or later work.
function resumeDictation(value){
 const match=/^(\d{1,2})\.(\d{1,2})\.(\d{1,4})\.(\d{4}-\d{2}-\d{2})\.(\d{1,3})$/.exec(value);
 if(!match)return false;
 const [,test,completed,wordsDone,stampDay,streakDays]=match;
 const end=new Date(stampDay+'T00:00:00Z'),num=Number(completed);
 if(+test!==activeTest||!num||num>=phrases.length||!+streakDays||+streakDays>366||
    !Number.isFinite(end.getTime())||end.toISOString().slice(0,10)!==stampDay||stampDay>day(0)||
    phrases.slice(0,num).reduce((sum,p)=>sum+p.sounds.length,0)!==+wordsDone)return false;
 const rows=db.dict.rows;
 for(let i=0;i<num;i++){
  const r=rows[i]??newRow();
  if(!finished(r,phrases[i])){
   r.correct=phrases[i].sounds.length;r.draft='';r.failed=false;r.partial=true;
   rows[i]=r
  }
 }
 if(rows.length===num)rows.push(newRow());
 const days=new Set(db.days);
 for(let i=0;i<+streakDays;i++)days.add(new Date(end.getTime()-i*86400000).toISOString().slice(0,10));
 db.days=[...days].sort();
 navigate('dict');
 if(saveAvailable)toast('Đã lưu tiến độ. Học tiếp ở câu '+(dictIndex()+1)+' nhé.');
 return true
}
function handleProgressLink(){
 const params=new URLSearchParams(location.hash.slice(1));
 if(!['nghe','nhan','chuyen','khoi-phuc'].some(k=>params.has(k)))return;
 try{history.replaceState(null,'',location.pathname+location.search)}catch{}
 if(params.has('nghe')){
  if(!resumeDictation(params.get('nghe')))toast('Mốc học không hợp lệ. Hãy dùng bản sao của đúng đề.');
 }else if(params.has('nhan')&&location.origin===pagesURL.origin){
  receiveProgress(params.get('nhan'))
 }else if(params.has('chuyen')&&canSendProgress()){
  dialog('Chuyển tiến độ '+testTitle,`<p>Trình duyệt này có <strong>${totalDictWords()} từ điền đúng</strong>, ${count()} câu trắc nghiệm đã làm và ${db.days.length} ngày học.</p>`+backupControls())
 }else if(params.has('khoi-phuc'))showProgress()
}
window.addEventListener('hashchange',()=>{
 if(typeof db!=='undefined'&&!exam)handleProgressLink()
});
