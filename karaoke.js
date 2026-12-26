'use strict';

// Render the translation once. Spaces stay outside the spans for normal wrapping,
// text selection and screen readers, even when the active syllable changes.
function viWords(text){
 return text.trim().split(/\s+/).map(w=>'<span>'+esc(w)+'</span>').join(' ')
}
function scriptPlayLabel(on,paused=false){
 return ico(on?'pause':'play',15)+(on?'Tạm dừng':paused?'Tiếp tục':'Nghe cả đoạn')
}
function transcript(q){
 const on=playing&&!playing.short;
 return `<div class="karaHead"><h3>Lời thoại song ngữ</h3>
 ${btn('scriptPlay',scriptPlayLabel(on,lastClip),'soft')}</div>
 <div class="karaGuide"><span>Tiếng Việt sáng theo lời đọc. Bấm loa để nghe từng câu.</span>
 ${q.n<32?'':'<label><input id="karaFollow" type="checkbox" checked> Tự cuộn</label>'}</div>
 ${track(q).lines.map(([en,vi],j)=>{
  const k=j-Number(q.n>6);
  const prefix=q.n<=31&&k>=0?L[k]+'. ':'';
  return `<div class="scriptline" data-kline="${j}">
   ${ib(q.n>=32?'scriptLine':'clip','volume-2','Nghe dòng '+(j+1),j)}
   <div><b lang="en">${prefix}${esc(en)}</b><small class="viKara" lang="vi">${viWords(vi)}</small></div>
  </div>`
 }).join('')}`
}

let karaokeText=null,karaokeIndex=-1;
function clearKaraoke(){
 if(!karaokeText)return;
 karaokeText.closest('.scriptline')?.removeAttribute('aria-current');
 for(const w of karaokeText.children)w.classList.remove('sung','singing');
 karaokeText=null;karaokeIndex=-1
}
function karaokeAt(el,i,follow=false){
 if(!el||!el.isConnected||!el.children[i])return clearKaraoke();
 if(el===karaokeText&&i===karaokeIndex)return;
 if(el!==karaokeText){
  clearKaraoke();
  karaokeText=el;
  const row=el.closest('.scriptline');
  if(row){
   row.setAttribute('aria-current','true');
   if(follow&&$('#karaFollow')?.checked&&!modal.open){
    const {top,bottom}=row.getBoundingClientRect(),box=$('#script').getBoundingClientRect();
    const player=$('.groupPlayer');
    const edge=player&&getComputedStyle(player).position==='sticky'?player.offsetHeight:0;
    const nav=$('header nav');
    const limit=innerHeight-(nav&&getComputedStyle(nav).position==='fixed'?nav.offsetHeight:0);
    if(box.top<limit&&box.bottom>edge&&(top<edge+8||bottom>limit-16)){
     const y=top-edge-Math.max(8,(limit-edge-row.offsetHeight)/2);
     window.scrollBy({top:y,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
    }
   }
  }
 }
 karaokeIndex=i;
 for(let k=0;k<el.children.length;k++){
  el.children[k].classList.toggle('sung',k<i);
  el.children[k].classList.toggle('singing',k===i)
 }
}

// Timing marks use the original recording's timeline. Use the media clock, so
// buffering, pauses, rate changes, loops and seeks never need their own timers.
const mp3Delay=()=>activeTest===1?0:.046;
function syncTranscript(id,seconds,line=null,context=null,follow=false){
 const script=document.getElementById('script');
 if(!context&&(!script||Number(script.dataset.track)!==id))return clearKaraoke();
 const lines=viTiming[id],cs=seconds*100;
 const j=line??lines.findLastIndex(marks=>marks[0]<=cs);
 const marks=lines[j];
 if(!marks||cs<marks[0]||cs>=marks.at(-1))return clearKaraoke();
 const el=context||script.querySelector('[data-kline="'+j+'"] .viKara');
 karaokeAt(el,marks.findLastIndex(t=>t<=cs),follow)
}
function playTranscript(q){
 if((playing&&!playing.short)||lastClip)return togglePlay();
 const span=track(q).span,at=lessonSpan(q)[0]+Number($('#seek').value);
 playTrack(q,span,at>=span[0]&&at<span[1]?at:span[0])
}

function followShortClip(path,source,token){
 const line=/^clips\/line-(\d+)-(\d+)\.mp3$/.exec(path);
 const cue=/^clips\/cue-(\d+)\.mp3$/.exec(path);
 const context=source?.closest('.inContext')?.querySelector('.viKara');
 let paintClip;
 if(line||cue){
  const id=line?Number(line[1]):get(+cue[1]).id;
  const j=line?Number(line[2]):null;
  // Test 1 has trimmed files. The other tests use 24 ms MP3 frame slices.
  const start=activeTest>1?clipMap[path][1]*.024-mp3Delay():
   line?tracks[id].lines[j][2][0]:get(+cue[1]).cue[0];
  paintClip=()=>syncTranscript(id,start+audio.currentTime,j,context)
 }else{
  // Isolated terms and spoken versions of printed questions have no original
  // dialogue timestamp. Spread their gloss across this clip only.
  const el=context||source?.closest('.wordRow')?.querySelector('.termText .viKara');
  if(!el)return;
  paintClip=()=>karaokeAt(el,Math.floor(el.children.length*audio.currentTime/audio.duration))
 }
 const tick=()=>{
  if(token!==gen)return;
  paintClip();
  frame=requestAnimationFrame(tick)
 };
 tick()
}
