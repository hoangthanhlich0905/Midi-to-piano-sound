/* Piano 11 — render locally in a worker at 48 kHz; no MIDI or audio is uploaded. */
'use strict';
importScripts('cache.js?v=1','vendor/spessa.js','vendor/lamejs.js','presets.js');
const {BasicSoundBank, BasicMIDI, SpessaSynthProcessor, SoundBankLoader,SpessaLog} = Spessa;
SpessaLog.setLogLevel(false,false,false);
const SR = 48000, block=128;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const gain=db=>10**(db/20);
let loaded,score,midiHash;
// Increment whenever render/encoder behavior changes; preset values, all UI
// settings, MIDI bytes, codec and the manifest's bank SHA are separate inputs.
const RENDER_VERSION='P11-2026.12-audio-1';
function mp3ID(options,preset,spec){
  const keys=Object.keys(options).sort().map(k=>[k,options[k]]);
  return 'mp3:1:'+P11Cache.sha256(new TextEncoder().encode(JSON.stringify([
    RENDER_VERSION,SR,2,'lamejs-1.2.7',320,'CBR',midiHash,preset,keys,spec.sha256
  ])));
}

const send=(type,fields={})=>postMessage({type,...fields});
let lastTime=0;
function progress(n,label,force=false){
  const t=performance.now();
  if(!force&&t-lastTime < 80)return;
  lastTime=t;send('progress',{value:Math.round(n),label});
}
function requireValid(condition,message){if(!condition)throw Error(message)}
function readScore(bytes){
  requireValid(bytes.byteLength>=14 && bytes.byteLength<=8*1024*1024,'Chọn tệp MIDI có dung lượng tối đa 8 MB.');
  const dv=new DataView(bytes);
  requireValid(dv.getUint32(0)===0x4d546864&&dv.getUint32(4)===6,'Tệp này không có phần đầu MIDI hợp lệ.');
  requireValid(dv.getUint16(8)<=1&&dv.getUint16(12)>0&&dv.getUint16(12)<32768,'Hãy dùng MIDI loại 0 hoặc 1, theo nhịp PPQ.');
  let count=dv.getUint16(10),cursor=14;
  requireValid(count>0&&count<=256,'Số track MIDI nằm ngoài giới hạn 1–256.');
  for(let n=0;n<count;n++){
    requireValid(cursor+8<=bytes.byteLength&&dv.getUint32(cursor)===0x4d54726b,'Tệp MIDI bị thiếu hoặc hỏng track.');
    cursor+=8+dv.getUint32(cursor+4);requireValid(cursor<=bytes.byteLength,'Tệp MIDI chưa đầy đủ.');
  }
  let midi;
  try{midi=BasicMIDI.fromArrayBuffer(bytes)}catch{throw Error('Không đọc được MIDI này. Hãy xuất lại MIDI loại 0 hoặc 1.')}
  requireValid(midi.timeline.length<=250000,'Tệp có quá nhiều sự kiện. Hãy thử một đoạn ngắn hơn.');
  const events=[],notes=[],open=new Map(),pedals=Array.from({length:16},()=>[]),hasChannels=new Set();
  let last=0,pedalCount=0,tempo=120,us=500000,prev=0,seconds=0;
  for (const {tr,ev} of midi.timeline){
    const e=midi.tracks[tr].events[ev],a=e.data[0],b=e.data[1],t=e.statusByte&240,c=e.statusByte&15;
    seconds+=(e.ticks-prev)*us/1000000/midi.timeDivision;prev=e.ticks;
    requireValid(Number.isFinite(seconds)&&seconds>=0&&seconds<=1800,'Tệp quá dài hoặc thời gian trong MIDI không hợp lệ.');
    if(e.statusByte===81&&e.data.length===3){us=(a<<16)|(b<<8)|e.data[2];if(!notes.length&&us>0)tempo=60e6/us;continue}
    if(t===144&&b>0){
      let k=c*128+a, n={s:seconds,e:seconds+.35,k:a,v:b,c};
      if(open.has(k))open.get(k).e=seconds;
      open.set(k,n);notes.push(n);hasChannels.add(c);last=seconds;
    }else if(t===128||t===144&&b===0){
      let k=c*128+a,n=open.get(k);if(n){n.e=seconds;open.delete(k);last=seconds;}
    }else if(t===176&&a===64){pedals[c].push({s:seconds,v:b});pedalCount++;last=seconds}
    else if(t===176&&[7,10,11,66,67].includes(a))events.push({s:seconds,t:2,c,a,b});
    else if(t===224)events.push({s:seconds,t:3,c,a:(b<<7)|a});
  }
  requireValid(notes.length>0,'Không tìm thấy nốt nhạc trong MIDI.');
  requireValid(notes.length<=65000,'Tệp có hơn 65.000 nốt. Hãy chia bài thành từng đoạn.');
  for(const n of open.values())n.e=Math.max(last,n.s+.48);
  let duration=Math.max(last,notes.at(-1).s+.15,...Array.from(open.values(),n=>n.e));
  requireValid(duration<=900,'Bản nhạc dài hơn 15 phút. Hãy chia bài thành từng đoạn.');
  const lines=notes.filter((_,i)=>i%Math.ceil(notes.length/3600)===0).map(n=>[n.s,n.e,n.k,n.v]);
  return {events,notes,pedals,channels:[...hasChannels],duration,summary:{lines,duration,count:notes.length,tracks:midi.tracks.filter(t=>t.channels.size>0).length,pedalCount,tempo:Math.round(tempo),tempoChanges:midi.tempoChanges.length}};
}
function timeEvents(s,opts,preset){
  let rand=74171;
  function noise(){rand=(Math.imul(rand,1664525)+1013904223)>>>0;return rand/4294967296-.5}
  let pedal=s.pedals,ratio=100/opts.speed;
  const events=s.events.filter(e=>e.s<=s.duration).map(e=>({...e,s:e.s*ratio}));
  // Pedal release is represented by held note lifetimes, not a hard envelope cut.
  // Blend the hold time of half-pedal values, cap at next stroke of this key.
  const nextOn=new Map(),adjusted=[];
  for(let i=s.notes.length-1;i>=0;i--){
    const n=s.notes[i],p=pedal[n.c];
    let end=n.e,key=n.c*128+n.k,start=n.s;
    if(opts.pedal!==0&&p.length){
      let lo=0,hi=p.length;
      while(lo<hi){const mid=(lo+hi)>>1;if(p[mid].s<=end)lo=mid+1;else hi=mid}
      let level=lo?p[lo-1].v:0;
      if(level>0){
        let j=lo;
        while(j<p.length&&p[j].v>=64&&level>=64)j++;
        const release=p[j]?.s??s.duration;
        const hold=level>=64?1:Math.min(.98,(level/64)**1.75);
        end+=Math.max(0,release-end)*hold*Math.min(1,opts.pedal/100);
        end+=Math.max(0,opts.pedal-100)*.004*hold;
      }
    }else if(opts.pedal!==0&&!p.length){
      end+=Math.min(.42,.1+.1*(n.e-n.s))*opts.pedal/100;
    }
    const jitter=opts.human/100;
    start=Math.max(0,start+noise()*.013*jitter);
    end=Math.min(end,nextOn.get(key)??Infinity);
    nextOn.set(key,start);
    let velocity=clamp(Math.round(n.v*opts.velocity/100+noise()*5*jitter),1,127);
    let pitch=n.k+opts.transpose;while(pitch<21)pitch+=12;while(pitch>108)pitch-=12;
    adjusted.push({s:start*ratio,t:1,c:n.c,a:pitch,b:velocity});
    adjusted.push({s:Math.max(start+.006,end)*ratio,t:0,c:n.c,a:pitch});
  }
  events.push(...adjusted.slice(0,60000));for(let a=60000;a<adjusted.length;a+=60000)events.push(...adjusted.slice(a,a+60000));
  events.sort((a,b)=>a.s-b.s||a.t-b.t);
  return events;
}
async function fetchBank(name,manifest,session){
  const spec=manifest[name],id=P11Cache.bankID(name,spec);
  if(loaded?.id===id){session.bank='ram';return loaded.sf}
  loaded=null;
  if(session.epoch!=null){
    progress(2,'Kiểm tra bộ tiếng đã lưu',true);
    const local=await P11Cache.read(id,spec);
    if(local){
      progress(26,'Dùng bộ tiếng đã lưu trên máy',true);
      session.bank='hit';
      return decodeBank(id,local.buffer);
    }
  }
  progress(3,'Tải bộ tiếng từ trang',true);
  const buf=new Uint8Array(spec.size);
  let offset=0;
  for (let i=0;i<spec.parts.length;i++){
    const file=spec.parts[i];
    let ok=false;
    for(let attempt=0;attempt<2&&!ok;attempt++){
      try{
        const res=await fetch('banks/'+encodeURIComponent(file)+'?sha='+spec.sha256,attempt?{cache:'reload'}:{});
        if(!res.ok)throw Error('HTTP '+res.status);
        const start=offset;
        if(res.body){
          const reader=res.body.getReader();
          let pos=start;
          for(;;){
            const {done,value}=await reader.read();if(done)break;
            buf.set(value,pos);pos+=value.length;
            progress(1+24*pos/spec.size,'Tải bộ tiếng · '+(pos/1048576).toFixed(1)+' / '+(spec.size/1048576).toFixed(1)+' MB');
          }offset=pos;
        }else{let chunk=new Uint8Array(await res.arrayBuffer());buf.set(chunk,offset);offset+=chunk.length}
        ok=true;
      }catch(err){if(attempt)throw Error('Không tải được banks/'+file+'. Kiểm tra mạng và đủ các phần trong thư mục banks.')}
    }
  }
  requireValid(offset===spec.size&&String.fromCharCode(...buf.slice(0,4))==='RIFF','Bộ tiếng thiếu dữ liệu. Hãy tải lại trang và kiểm tra thư mục banks.');
  progress(25,'Kiểm tra dữ liệu bộ tiếng',true);
  requireValid(P11Cache.sha256(buf)===spec.sha256,'Bộ tiếng không khớp mã SHA-256. Kiểm tra các tệp .part và manifest.json trên trang.');
  if(session.epoch!=null){
    progress(26,'Lưu bộ tiếng trên máy',true);
    session.bank=await P11Cache.save({id,kind:'bank',name,digest:spec.sha256},buf,session.epoch);
  }
  return decodeBank(id,buf);
}
async function decodeBank(id,buf){
  progress(26,'Chuẩn bị mẫu đàn',true);
  await BasicSoundBank.ready;
  let sf;
  try{sf=SoundBankLoader.fromArrayBuffer(buf.buffer,{copySampleData:false})}catch{throw Error('Không đọc được bộ tiếng. Hãy kiểm tra các tệp .part trong banks.')}
  loaded={id,sf};return sf;
}
async function synthesize(opt,manifest,remember){
  const p=P11[opt.instrument-1],spec=manifest[p.bank];
  const session={epoch:remember?await P11Cache.epoch():null,bank:remember?'unavailable':'off',output:remember?'unavailable':'off'};
  const key=mp3ID(opt,p,spec);
  if(session.epoch!=null){
    progress(1,'Tìm bản MP3 đã lưu trên máy',true);
    const hit=await P11Cache.read(key);
    if(hit){
      const mp3=new Blob([hit.buffer],{type:'audio/mpeg'});
      send('ready',{mp3,stats:hit.stats,duration:hit.duration,bank:'skipped',output:'hit'});
      return;
    }
  }
  let sf=await fetchBank(p.bank,manifest,session);
  requireValid(sf.presets.some(x=>x.program===p.program&&x.bankMSB===0),'Không tìm thấy tiếng đàn trong bộ mẫu.');

  const synth=new SpessaSynthProcessor(SR,{maxBufferSize:block,eventsEnabled:false,effectsEnabled:false,decodedSampleBudget:96*1024*1024});
  await synth.ready;synth.setSystemParameter('voiceCap',192);
  synth.soundBankManager.addSoundBank(sf,'piano');
  for(let ch=0;ch<16;ch++){
    synth.midiChannels[ch].setDrums(false);
    synth.programChange(ch,p.program);
  }
  const events=timeEvents(score,opt,p);
  const sec=Math.max(score.duration*100/opt.speed,events.at(-1)?.s||0);
  requireValid(sec<=900,'Bản nhạc vượt 15 phút ở tốc độ này. Hãy tăng tốc độ hoặc chia nhỏ MIDI.');
  const size=Math.ceil((sec+Math.max(3.3,p.decay+1.3))*SR);
  const L=new Float32Array(size),R=new Float32Array(size);
  let ix=0,i=0;
  while(i<size){
    while(ix<events.length&&Math.round(events[ix].s*SR)<=i){
      const e=events[ix++];
      if(e.t===1)synth.noteOn(e.c,e.a,e.b);
      else if(e.t===0)synth.noteOff(e.c,e.a);
      else if(e.t===2)synth.controllerChange(e.c,e.a,e.b);
      else if(e.t===3)synth.pitchWheel(e.c,e.a);
    }
    const count=Math.min(block,size-i,ix<events.length?Math.max(1,Math.round(events[ix].s*SR)-i):block);
    synth.process(L,R,i,count);
    i+=count;
    if(i%4096<block)progress(27+37*i/size,'Dựng piano · '+Math.floor(i/SR)+' / '+Math.ceil(size/SR)+' giây');
  }
  progress(64,'Phối không gian và EQ',true);
  spatial(L,R,p,opt);
  progress(73,'Đo và cân âm lượng',true);
  const stats=master(L,R,opt.target);
  progress(79,'Mã hóa MP3 · 320 kbps',true);
  const mp3=encode(L,R);
  if(session.epoch!=null){
    progress(99,'Lưu MP3 trên máy',true);
    try{
      const bytes=new Uint8Array(await mp3.arrayBuffer());
      session.output=await P11Cache.save({id:key,kind:'mp3',digest:P11Cache.sha256(bytes),stats,duration:size/SR},bytes,session.epoch);
    }catch{session.output='unavailable'}
  }
  send('ready',{mp3,stats,duration:size/SR,bank:session.bank,output:session.output});
}
// Two-section K weighting and BS.1770 gated 400 ms blocks with 75% overlap.
function biquad(x,b0,b1,b2,a1,a2){
  let s1=0,s2=0;
  for(let i=0;i<x.length;i++){
    let q=x[i],out=q*b0+s1;
    s1=b1*q-a1*out+s2;s2=q*b2-a2*out;x[i]=out;
  }
}
function shelf(buf,freq,db,high){
  if(Math.abs(db)<.001)return;
  const a=10**(db/40),w=2*Math.PI*freq/SR,c=Math.cos(w),d=Math.sqrt(2*a)*Math.sin(w),p=a+1,m=a-1,h=high?1:-1;
  const a0=p-h*m*c+d;
  biquad(buf,a*(p+h*m*c+d)/a0,-2*a*(h*m+p*c)/a0,a*(p+h*m*c-d)/a0,
         2*(h*m-p*c)/a0,(p-h*m*c-d)/a0);
}
function spatial(L,R,p,opt){
  for(let x of [L,R]){
    shelf(x,155,p.bass+opt.bass,false);
    shelf(x,3250,p.treble+opt.treble,true);
  }
  const w=clamp(p.width*opt.width/100,0,2.7),wet=opt.reverb<=-30?0:p.wet*gain(opt.reverb);
  const predelay=new Float32Array(1009),rightDelay=new Float32Array(1171);
  const sizes=[1429,1559,1783,1931,2081,2213,2381,2591];
  const d=sizes.map(k=>new Float32Array(k)),g=sizes.map(k=>10**(-3*k/SR/p.decay));
  const ix=new Int32Array(8),v=new Float64Array(8),lpf=new Float64Array(8);
  let a=0,b=0,drift=0;
  const highDamp=p.id===7?.42:.56;
  for(let i=0;i<L.length;i++){
    let mid=(L[i]+R[i])*.5,side=(L[i]-R[i])*.5;
    const earlyL=predelay[a],earlyR=rightDelay[b];
    predelay[a]=L[i];if(++a===predelay.length)a=0;
    rightDelay[b]=R[i];if(++b===rightDelay.length)b=0;
    let input=(earlyL+earlyR)*.5;
    drift+=.009*(input-drift);input-=drift;
    let avg=0;
    for(let k=0;k<8;k++){
      const q=d[k][ix[k]];
      lpf[k]+=highDamp*(q-lpf[k]);v[k]=lpf[k];avg+=v[k];
    }
    // Householder reflection preserves energy. Unequal prime delays decorrelate the sides.
    avg*=.25;
    for(let k=0;k<8;k++){
      d[k][ix[k]]=(v[k]-avg)*g[k]+(k===0||k===2||k===5||k===7?1:-1)*input*.32;
      if(++ix[k]===sizes[k])ix[k]=0;
    }
    const tailL=(v[0]+v[1]-v[2]+v[3]-v[4]+v[5]-v[6]-v[7])*.46;
    const tailR=(v[0]-v[1]+v[2]+v[3]-v[4]-v[5]+v[6]-v[7])*.46;
    const wl=tailL+earlyL*.30+earlyR*.15,wr=tailR+earlyR*.30+earlyL*.15;
    const wide=(p.bank==='zenph'?.075:p.id===10?.11:0)*(earlyL-earlyR);
    const tailFade=clamp((L.length-i)/(.16*SR));
    const m=mid+(wl+wr)*.5*wet,s=(side+wide+(wl-wr)*.5*wet)*w;
    L[i]=(m+s)*tailFade;R[i]=(m-s)*tailFade;
  }
}
function loudness(L,R){
  const hop=4800,energy=new Float64Array(Math.ceil(L.length/hop));
  for(const x of [L,R]){
    let a=0,b=0,c=0,d=0;
    for(let i=0,j=0;i<x.length;i+=hop,j++){
      const end=Math.min(i+hop,x.length);
      let e=0;
      for(let k=i;k<end;k++){
        const q=x[k],y=1.53512485958697*q+a;
        a=-2.69169618940638*q+1.69065929318241*y+b;
        b=1.19839281085285*q-.73248077421585*y;
        const z=y+c;c=-2*y+1.99004745483398*z+d;d=y-.99007225036621*z;e+=z*z;
      }
      energy[j]+=e/hop;
    }
  }
  function gated(thr){
    let sum=0,n=0;for(let k=3;k<energy.length;k++){
      const e=(energy[k]+energy[k-1]+energy[k-2]+energy[k-3])*.25;
      if(e>thr){sum+=e;n++}
    }return n?sum/n:0;
  }
  const floor=10**((-70+.691)/10),mean=gated(floor);
  return -.691+10*Math.log10(gated(Math.max(floor,mean*.1)));
}
function limit(L,R,amount){
  // Stereo linked, 5 ms preview, 110 ms release. Constrain peaks before lossy encoding.
  const b=48,N=Math.ceil(L.length/b);
  const env=new Float32Array(N+1);env.fill(amount);
  let peak=0,ceiling=gain(-2.15),reduction=0;
  for(let i=0;i<N;i++){
    let local=0;
    for(let j=i*b;j<Math.min(L.length,(i+1)*b);j++)local=Math.max(local,Math.abs(L[j]),Math.abs(R[j]));
    if(local*amount>ceiling){
      let cap=ceiling/local;
      for(let q=0;q<=5&&i>=q;q++)env[i-q]=Math.min(env[i-q],cap+(amount-cap)*Math.max(0,q-1)/5);
      if(i+1<N)env[i+1]=Math.min(env[i+1],cap);
    }
  }
  for(let i=1;i<=N;i++)env[i]=Math.min(env[i],amount-(amount-env[i-1])*.991);
  for(let i=0;i<N;i++){
    const first=env[i],slope=(env[i+1]-first)/b;
    reduction=Math.max(reduction,20*Math.log10(amount/first));
    for(let j=i*b;j<Math.min(L.length,(i+1)*b);j++){
      let v=first+slope*(j-i*b);
      L[j]*=v;R[j]*=v;peak=Math.max(peak,Math.abs(L[j]),Math.abs(R[j]));
    }
  }
  return {peak,reduction};
}
function master(L,R,target){
  const raw=loudness(L,R);
  requireValid(Number.isFinite(raw),'Không phát hiện tín hiệu âm thanh. Kiểm tra nốt MIDI, âm lượng và bộ tiếng.');
  let out=limit(L,R,gain(target-raw)),lufs=loudness(L,R);
  if(target-lufs>.13){out=limit(L,R,gain(Math.min(2.5,target-lufs)));lufs=loudness(L,R)}
  return {lufs:+lufs.toFixed(1),peak:+(20*Math.log10(out.peak)).toFixed(1)};
}
function encode(L,R){
  const encoder=new lamejs.Mp3Encoder(2,SR,320),data=[],k=1152*6;
  const l=new Int16Array(k),r=new Int16Array(k);
  for(let i=0;i<L.length;i+=k){
    const n=Math.min(k,L.length-i);
    for(let j=0;j<n;j++){
      l[j]=Math.round(clamp(L[i+j],-1,1)*32767);
      r[j]=Math.round(clamp(R[i+j],-1,1)*32767);
    }
    const x=encoder.encodeBuffer(l.subarray(0,n),r.subarray(0,n));
    if(x.length)data.push(x);
    progress(79+20*(i+n)/L.length,'Mã hóa MP3 · 320 kbps');
  }
  data.push(encoder.flush());
  return new Blob(data,{type:'audio/mpeg'});
}
self.onmessage=async({data})=>{
  try{
    if(data.action==='read'){
      midiHash=P11Cache.sha256(new Uint8Array(data.midi));
      score=readScore(data.midi);
      send('score',score.summary);
    }else if(data.action==='render'){
      requireValid(!!score,'Chưa có bản MIDI.');
      await synthesize(data.options,data.manifest,data.remember);
    }
  }catch(e){send('error',{message:e.message||'Không thể dựng âm thanh.'})}
};
