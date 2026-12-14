(()=>{
'use strict';
const $=id=>document.getElementById(id), audio=$('audio');
const controls=[
 ['reverb','Vang',-30,12,.5,1.5,' dB'],
 ['velocity','Lực phím',55,145,1,100,'%'],
 ['width','Stereo',0,160,1,100,'%'],
 ['pedal','Pedal',0,150,1,100,'%'],
 ['bass','Âm trầm',-9,9,.5,0,' dB'],
 ['treble','Âm cao',-9,9,.5,0,' dB'],
 ['human','Biến thiên',0,100,1,20,'%'],
 ['speed','Tốc độ',50,160,1,100,'%'],
 ['transpose','Dịch tông',-12,12,1,0,' nửa cung'],
 ['target','Âm lượng',-23,-13,.1,-17.2,' LUFS']
];
const defaults=Object.fromEntries(controls.map(x=>[x[0],x[5]]));
let options={...defaults,instrument:11}, source, score, manifest, worker, url, rendering=false,reading=false, job='listen', fileName='', serial=0;
function time(sec){sec=Math.max(0,Math.round(sec))||0;return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
function dec(x){return String(x).replace('.',',').replace('-','−')}
function meter(el){el.style.setProperty('--pos',100*(el.value-el.min)/(el.max-el.min)+'%')}
function status(s,err=false){$('status').classList.toggle('error',err);$('status').textContent=s}
const prefKey='Piano11:remember:'+new URL('./',location.href).pathname;
let stored=[],clearing=false,statsRequest=0;
try{$('remember').checked=localStorage.getItem(prefKey)!=='off'}catch{}
function storeButtons(){
  const busy=reading||rendering||clearing;
  $('remember').disabled=busy||stored===null;
  $('clearMP3').disabled=busy||!stored?.some(r=>r.kind==='mp3');
  $('clearAll').disabled=busy||!stored?.length;
}
function storeText(){
  storeButtons();
  if(stored===null){
    $('storedSize').textContent='Không khả dụng';
    $('storedInfo').textContent='Trình duyệt chặn lưu trữ. Dựng và tải MP3 vẫn hoạt động.';return;
  }
  const sum=rows=>dec((rows.reduce((n,e)=>n+e.bytes,0)/1048576).toFixed(1))+' MiB';
  const bank=P11[options.instrument-1].bank, spec=manifest?.[bank];
  const banks=stored.filter(r=>r.kind==='bank'), tracks=stored.filter(r=>r.kind==='mp3');
  const active=spec&&banks.some(r=>r.id===P11Cache.bankID(bank,spec));
  $('storedSize').textContent=!$('remember').checked?'Đã tắt lưu':stored.length?sum(stored):'Tự lưu bộ tiếng và MP3';
  $('storedInfo').textContent=banks.length+' bộ tiếng ('+sum(banks)+') · '+tracks.length+' MP3 ('+sum(tracks)+').'+
    (spec&&$('remember').checked?(active?' Bộ tiếng đang chọn đã có trên máy.':' Bộ tiếng đang chọn chưa được lưu.'):'');
}
async function updateStorage(){
  const ticket=++statsRequest;
  const rows=await P11Cache.summary();
  if(ticket!==statsRequest)return;
  stored=rows;storeText();
}
function cacheNote(m){
  if(m.output==='hit')return 'Dùng MP3 đã lưu · Không cần tải bộ tiếng hoặc dựng lại.';
  const bank={hit:'Dùng bộ tiếng đã lưu',saved:'Đã tải và lưu bộ tiếng',ram:'Dùng lại bộ tiếng trong phiên',
    off:'Không lưu bộ tiếng',quota:'Không đủ chỗ lưu bộ tiếng',unavailable:'Chưa lưu được bộ tiếng',cleared:'Bộ nhớ vừa được xóa'};
  const track={saved:'đã lưu MP3',quota:'không đủ chỗ lưu MP3',off:'đã tắt lưu',unavailable:'không lưu được MP3',cleared:'không lưu MP3'};
  return (bank[m.bank]||'Đã dựng')+' · '+(track[m.output]||'đã dựng MP3')+'.';
}
$('remember').onchange=()=>{
  try{localStorage.setItem(prefKey,$('remember').checked?'on':'off')}catch{}
  $('storageMessage').textContent=$('remember').checked?'Đã bật lưu cho các lần dựng tới.':'Đã tắt đọc và ghi bộ nhớ đệm. Bản lưu cũ vẫn còn đến khi bạn xóa.';
  storeText();
};
async function erase(onlyAudio){
  if(clearing||reading||rendering)return;
  if(!window.confirm(onlyAudio?'Xóa tất cả MP3 đã lưu trong Piano 11 trên trình duyệt này?':'Xóa bộ tiếng và MP3 của Piano 11 trên trình duyệt này? Bạn sẽ cần tải lại bộ tiếng khi dựng bài mới.'))return;
  clearing=true;syncButtons();$('storageMessage').textContent='Đang xóa…';
  const ok=await P11Cache.clear(onlyAudio);
  if(ok){
    if(!onlyAudio)terminate();
    if(url)clearAudio();
    status('Đã xóa bản lưu trên máy. Các tệp đã tải về không bị ảnh hưởng.');
  }
  await updateStorage();clearing=false;syncButtons();
  $('storageMessage').textContent=ok?(onlyAudio?'Đã xóa MP3 đã lưu.':'Đã xóa cả bộ tiếng và MP3.'):'Chưa xóa được. Hãy kiểm tra quyền lưu trữ của trình duyệt.';
}
$('clearMP3').onclick=()=>erase(true);
$('clearAll').onclick=()=>erase(false);
window.addEventListener('focus',updateStorage);
function setupControls(){
  controls.forEach(([id,label,min,max,step,def,unit],i)=>{
    const box=document.createElement('div');box.className='control';
    box.innerHTML='<div class="row between"><label for="'+id+'">'+label+'</label><output for="'+id+'" id="val-'+id+'"></output></div><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+def+'">';
    $(i<4?'basic':'more').append(box);
    $(id).addEventListener('input',()=>{options[id]=+$(id).value;displayControl(id,unit);invalidate()});
  });
  const headings={salamander:'Salamander',nice:'Nice-Steinway',iowa:'Iowa · Chuyển thể',zenph:'Zenph'};
  let group,previous;
  for(const p of P11){
    if(p.bank!==previous){
      const head=document.createElement('p');head.className='group';head.textContent=headings[p.bank];$('list').append(head);
      group=document.createElement('optgroup');group.label=headings[p.bank];$('select').append(group);previous=p.bank;
    }
    const b=document.createElement('button');b.className='preset';b.id='p'+p.id;
    b.innerHTML='<span class="number">'+p.number+'</span><span>'+p.name.replace(/^(Nice-Steinway |Salamander )/,'')+'</span><svg><use href="#tick"/></svg>';
    b.setAttribute('aria-label',p.number+' '+p.name);b.onclick=()=>choose(p.id);
    $('list').append(b);group.append(new Option(p.number+' · '+p.name,p.id));
  }
  $('select').onchange=()=>choose(+$('select').value);
  $('reset').onclick=()=>{options={...defaults,instrument:11};redrawControls();invalidate()};
  redrawControls();
}
function displayControl(id,unit){
  const el=$(id),x=options[id];
  el.value=x;meter(el);
  const value=id==='reverb'&&x===-30?'Tắt':(x>0&&(unit===' dB'||id==='transpose')?'+':'')+dec(x)+unit;
  $('val-'+id).textContent=value;el.setAttribute('aria-valuetext',value);
}
function redrawControls(){
  storeText();
  controls.forEach(([id,,,,,,unit])=>displayControl(id,unit));
  const p=P11[options.instrument-1];$('select').value=p.id;
  for(const v of P11)$('p'+v.id).setAttribute('aria-pressed',v===p);
  const mb=manifest?.[p.bank]?.size;
  $('maker').textContent=p.family;$('desc').textContent=p.description;
  $('bankSize').textContent=mb?'Bộ tiếng · '+dec((mb/1048576).toFixed(1))+' MiB':'';
  document.querySelector('.mobileDescription').textContent=p.family+' · '+(mb?dec((mb/1048576).toFixed(1))+' MiB · ':'')+p.description;
}
function choose(id){if(id===options.instrument)return;options.instrument=id;redrawControls();invalidate()}
function listening(){
 const playing=!audio.paused&&!audio.ended;
 $('listenIcon').setAttribute('href',playing?'#pause':'#play');
 $('listenTitle').textContent=playing?'Tạm dừng':url?'Phát':'Nghe thử';
}
function progress(on,value=0){
  $('progress').hidden=!on;$('progress').value=value;$('cancel').hidden=!on;
}
function syncButtons(){
  storeButtons();
  const busy=reading||rendering||clearing, disabled=busy||!manifest||!score;
  for(const b of document.querySelectorAll('.preset,.control input,#select,#reset'))b.disabled=busy;
  $('listen').disabled=disabled;$('export').disabled=disabled;$('export').hidden=!!url;$('download').hidden=!url;
  $('seek').disabled=!url;$('replace').disabled=busy;$('demo').disabled=busy;$('pick').disabled=busy;
  $('capture')?.setAttribute('aria-busy',String(busy));listening();
}
function position(){
 const length=audio.duration&&Number.isFinite(audio.duration)?audio.duration:(score?.duration||0)*100/options.speed;
 const ratio=url&&length?(audio.currentTime||0)/length:0;
 $('elapsed').textContent=time(ratio*length);$('length').textContent=time(length);
 $('seek').value=Math.round(ratio*1000);meter($('seek'));$('needle').style.left=ratio*100+'%';
}
function clearAudio(){
 audio.pause();audio.removeAttribute('src');audio.load();
 if(url)URL.revokeObjectURL(url);url=null;$('download').removeAttribute('href');position();
}
function invalidate(){
 if(!score||reading||rendering)return;
 if(url)clearAudio();position();draw();syncButtons();
 status('Đã chỉnh cấu hình. Nhấn Nghe thử hoặc Xuất MP3 để tìm bản đã lưu hoặc dựng bản mới.');
}
function draw(){
 if(!score||$('loaded').hidden)return;
 const c=$('notes'),r=c.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);
 if(r.width===0||r.height===0)return;
 c.width=Math.round(r.width*d);c.height=Math.round(r.height*d);
 const ctx=c.getContext('2d');ctx.scale(d,d);
 const ks=score.lines.map(x=>x[2]),lo=Math.min(...ks)-2,hi=Math.max(...ks)+2;
 const duration=url&&Number.isFinite(audio.duration)?audio.duration*options.speed/100:score.duration;
 const scale=r.width/Math.max(.01,duration),h=r.height/Math.max(1,hi-lo);
 for(const [s,e,k,v] of score.lines){
  ctx.globalAlpha=.38+.62*v/127;ctx.fillStyle=k<58?'#e1b276':'#dbf0bd';
  ctx.fillRect(s*scale,(hi-k)*h,Math.max(1.85,(e-s)*scale-.45),Math.min(5,Math.max(1.7,h*.81)));
 }
}
function createWorker(){
 if(worker)return;
 const w=new Worker('engine.js?v=p11c1');worker=w;
 w.onerror=e=>{e.preventDefault();if(w===worker)fail('Không khởi động được bộ dựng. Hãy mở trang qua HTTPS và kiểm tra thư mục vendor.')};
 w.onmessage=({data:m})=>{
   if(w!==worker)return;
   if(m.type==='error')return fail(m.message);
   if(m.type==='score'){
     score=m;if(rendering)return;reading=false;progress(false);
     $('intro').hidden=true;$('loaded').hidden=false;
     $('title').textContent=fileName;$('title').title=fileName;
     $('facts').textContent=m.count.toLocaleString('vi-VN')+' nốt  ·  '+m.tempo+' BPM ban đầu  ·  '+(m.pedalCount?'Pedal MIDI':'Nối đuôi tự động');
     draw();position();syncButtons();
     status(manifest?'Sẵn sàng. Chọn Nghe thử hoặc Xuất MP3 để dùng bản lưu hoặc dựng mới.':'Chưa đọc được danh mục bộ tiếng. Hãy tải lại trang.',!manifest);
   }else if(m.type==='progress'){
     progress(true,m.value);status(m.label+' · '+m.value+'%');
   }else if(m.type==='ready'){
     rendering=false;progress(false);
     url=URL.createObjectURL(m.mp3);audio.src=url;
     const p=P11[options.instrument-1],name=(fileName+' - '+p.number+' '+p.name+'.mp3').replace(/[\\/:*?"<>|]/g,'-');
     $('download').href=url;$('download').download=name;syncButtons();
     updateStorage();
     status(cacheNote(m)+' '+dec((m.mp3.size/1e6).toFixed(2))+' MB · '+dec(m.stats.lufs)+' LUFS trước mã hóa.');
     if(job==='listen')play();else $('download').focus({preventScroll:true});
   }
 };
}
function terminate(){if(worker)worker.terminate();worker=null}
function fail(message){
 const wasReading=reading;terminate();reading=rendering=false;progress(false);
 if(wasReading){score=source=null;$('intro').hidden=false;$('loaded').hidden=true}
 status(message||'Có lỗi khi dựng âm thanh.',true);syncButtons();
}
async function openMidi(file,isDemo=false){
 if(rendering||reading||clearing)return;
 const token=++serial;reading=true;syncButtons();
 try{
   if(!isDemo&&(!file||!/[.]midi?$/i.test(file.name)||file.size>8388608))throw Error('Chọn tệp .mid hoặc .midi tối đa 8 MB.');
   clearAudio();score=null;progress(true,2);status('Đang đọc MIDI…');
   if(isDemo){
     const res=await fetch('assets/May-ngau.mid');if(!res.ok)throw Error('Không mở được bài mẫu.');
     source=await res.arrayBuffer();fileName='Mây ngâu';
   }else{source=await file.arrayBuffer();fileName=file.name.replace(/[.]midi?$/i,'').slice(0,170)}
   if(token!==serial)return;
   createWorker();worker.postMessage({action:'read',midi:source});
 }catch(e){if(token===serial)fail(e.message)}
}
function render(action){
 if(!score||!manifest||rendering||reading||clearing)return;
 if(!manifest[P11[options.instrument-1].bank])return fail('Bộ tiếng này không có trong danh mục. Kiểm tra thư mục banks.');
 if(!worker){
   createWorker();
   // A previous cancellation released all decoder memory, so reparse before rendering.
   worker.postMessage({action:'read',midi:source});
 }
 job=action;rendering=true;syncButtons();progress(true,1);status('Chuẩn bị âm thanh…');
 worker.postMessage({action:'render',options,manifest,remember:$('remember').checked});
}
function play(){audio.play().catch(()=>{if(url)status('Bản nhạc đã sẵn sàng. Chạm Phát để nghe.')})}
$('listen').onclick=()=>{if(!url)render('listen');else if(audio.paused)play();else audio.pause()};
$('export').onclick=()=>render('export');
$('cancel').onclick=()=>{
 serial++;terminate();rendering=reading=false;progress(false);if(!score){$('intro').hidden=false;$('loaded').hidden=true}
 updateStorage();status('Đã hủy. Bạn có thể thử lại.');syncButtons();
};
$('seek').oninput=()=>{if(url&&Number.isFinite(audio.duration)){audio.currentTime=audio.duration*($('seek').value/1000);position()}};
for(let ev of ['play','pause','ended'])audio.addEventListener(ev,listening);
audio.addEventListener('timeupdate',position);
audio.addEventListener('loadedmetadata',()=>{draw();position()});
$('pick').onclick=$('replace').onclick=()=>{$('file').value='';$('file').click()};
$('demo').onclick=()=>openMidi(null,true);
$('file').onchange=()=>{if($('file').files[0])openMidi($('file').files[0])};
$('help').onclick=()=>$('guide').showModal();$('closeGuide').onclick=()=>$('guide').close();
document.addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('dragging')});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('dragging')});
document.addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('dragging');if(e.dataTransfer?.files?.length)openMidi(e.dataTransfer.files[0])});
window.addEventListener('resize',draw);
setupControls();syncButtons();updateStorage();
(async()=>{
  try{
    if(location.protocol==='file:')throw Error('Đây là trang web tĩnh. Hãy mở bằng GitHub Pages hoặc máy chủ HTTP thay vì mở file trực tiếp.');
    const res=await fetch('banks/manifest.json',{cache:'no-cache'});if(!res.ok)throw Error('Không thấy banks/manifest.json. Hãy tải đủ thư mục banks và giữ nguyên tên.');
    const spec=await res.json();
    if(!P11.every(p=>Array.isArray(spec[p.bank]?.parts)&&spec[p.bank].parts.length>0&&Number.isSafeInteger(spec[p.bank].size)&&spec[p.bank].size>0&&spec[p.bank].size<=256*1048576&&/^[0-9a-f]{64}$/.test(spec[p.bank].sha256)))throw Error('Danh mục bộ tiếng không đầy đủ.');
    manifest=spec;redrawControls();syncButtons();if(score&&!rendering)status('MIDI đã sẵn sàng. Chọn Nghe thử hoặc Xuất MP3.');
  }catch(e){status(e.message||'Không tải được danh mục bộ tiếng.',true)}
})();

})();
