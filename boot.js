'use strict';
const examNumbers=Array.from({length:10},(_,i)=>i+1);
const examLabel=t=>'Test '+String(t).padStart(2,'0');
const examStore=t=>'nghene.t'+t+'.v1';
const activeTest=(()=>{
  const given=Number(new URLSearchParams(location.search).get('test'));
  if(examNumbers.includes(given))return given;
  try{
    const previous=Number(localStorage.getItem('nghene.lastTest'));
    if(examNumbers.includes(previous))return previous;
  }catch{}
  return 1;
})();
const testTitle=examLabel(activeTest);
const fileLabel='NgheNe-'+testTitle.replace(' ','');
const examPath=activeTest===1?'':'exams/'+activeTest+'/';
document.title='NgheNè · ETS 2023 '+testTitle+' | TOEIC Listening';
document.getElementById('loadTest').textContent=testTitle;
// Load only the selected test, in order. Regular scripts also work from a local ZIP.
function loadExam(){
 const paths=activeTest===1?['lessons.js','dict-data.js']:[examPath+'data.js',examPath+'sound.js'];
 paths.push('timings.js?v=13','lexicon/'+activeTest+'.js?v=10');
 const scripts=paths.map(path=>new Promise((ok,fail)=>{
   const node=document.createElement('script');
   node.async=false;node.src=path;node.onload=ok;node.onerror=fail;
   document.head.append(node)
 }));
 Promise.all(scripts).then(()=>{
   if(typeof lessons==='undefined'||lessons.length!==100||typeof phrases==='undefined'||phrases.length!==100||
       (activeTest>1&&typeof recordings==='undefined'))throw Error('incomplete');
   const main=document.createElement('script');
   main.src='app.js?v=13';main.onerror=loadError;
   document.body.append(main)
 }).catch(loadError);
}
function loadError(){
 document.getElementById('loadMessage').textContent='Chưa tải được đề. Kiểm tra kết nối hoặc giải nén toàn bộ thư mục rồi thử lại.';
 document.getElementById('loadRetry').hidden=false;
}
loadExam();
