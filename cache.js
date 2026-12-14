/* Piano 11 · persistent, per-project offline copies. Never stores the selected MIDI. */
(() => {
'use strict';
const MiB=1048576, CHUNK=4*MiB, BANK_LIMIT=384*MiB, AUDIO_LIMIT=128*MiB, AUDIO_COUNT=48;
// On github.io, unrelated repositories can share an origin. Keep records and
// the erase button specific to this project's directory, not the whole host.
const scope=new URL('./',self.location.href).pathname;
const database='Piano11-'+scope;
const hex=n=>n.toString(16).padStart(8,'0');
// SHA-256 in a worker, constant scratch space. Do not give WebCrypto a 205 MiB
// buffer to copy while a large sound bank is already resident on a phone.
function sha256(bytes){
  const k=new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
  const h=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const w=new Uint32Array(64);
  function block(data,pos){
    for(let j=0;j<16;j++,pos+=4)w[j]=data.getUint32(pos);
    for(let j=16;j<64;j++){
      const x=w[j-15],y=w[j-2];
      w[j]=w[j-16]+(((x>>>7)|(x<<25))^((x>>>18)|(x<<14))^(x>>>3))+w[j-7]+(((y>>>17)|(y<<15))^((y>>>19)|(y<<13))^(y>>>10));
    }
    let a=h[0],b=h[1],c=h[2],d=h[3],e=h[4],f=h[5],g=h[6],t=h[7];
    for(let j=0;j<64;j++){
      const u=(t+(((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7)))+((e&f)^(~e&g))+k[j]+w[j])|0;
      const v=(((a>>>2)|(a<<30))^((a>>>13)|(a<<19))^((a>>>22)|(a<<10)))+((a&b)^(a&c)^(b&c));
      t=g;g=f;f=e;e=(d+u)|0;d=c;c=b;b=a;a=(u+v)|0;
    }
    h[0]+=a;h[1]+=b;h[2]+=c;h[3]+=d;h[4]+=e;h[5]+=f;h[6]+=g;h[7]+=t;
  }
  const n=bytes.byteLength, data=new DataView(bytes.buffer,bytes.byteOffset,n);
  let pos=0;for(;pos+64<=n;pos+=64)block(data,pos);
  const pad=new Uint8Array(n-pos>=56?128:64),tail=new DataView(pad.buffer);
  pad.set(bytes.subarray(pos));pad[n-pos]=128;
  tail.setUint32(pad.length-8,Math.floor(n/536870912));
  tail.setUint32(pad.length-4,n*8);
  for(let i=0;i<pad.length;i+=64)block(tail,i);
  return Array.from(h,hex).join('');
}
let opening;
function open(){
  if(opening)return opening;
  opening=new Promise((resolve,reject)=>{
    let expired=false;
    const timer=setTimeout(()=>{expired=true;reject(Error('IDB timeout'))},2000);
    let request;
    try{request=self.indexedDB.open(database,1)}catch(e){clearTimeout(timer);reject(e);return}
    request.onupgradeneeded=()=>{
      const db=request.result;
      db.createObjectStore('entries',{keyPath:'id'});
      db.createObjectStore('chunks');
      db.createObjectStore('state');
    };
    request.onerror=request.onblocked=()=>{clearTimeout(timer);expired=true;reject(Error('Storage not available'))};
    request.onsuccess=()=>{
      const db=request.result;clearTimeout(timer);
      if(expired){db.close();return}
      db.onversionchange=()=>{db.close();opening=null};
      db.onclose=()=>{opening=null};
      resolve(db);
    };
  });
  return opening;
}
// Chain one 4 MiB request at a time, inside ONE atomic transaction. No orphan
// pieces on cancellation, quota failure or tab closure. No large Blob IDB dependency.
async function transact(mode,fn){
  const db=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['entries','chunks','state'],mode);
    let result, why, timer;
    const failed=e=>{why=e;try{tx.abort()}catch{}};
    const watchdog=()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>{failed(Error('Storage timeout'));reject(why)},6000);
    };
    watchdog();
    tx.oncomplete=()=>{clearTimeout(timer);resolve(result)};
    tx.onabort=()=>{clearTimeout(timer);reject(why||tx.error||Error('Storage unavailable'))};
    tx.onerror=e=>{why=why||e.target.error};
    function next(request,cb){
      request.onsuccess=()=>{try{watchdog();cb(request.result)}catch(e){failed(e)}};
    }
    try{fn(tx.objectStore('entries'),tx.objectStore('chunks'),tx.objectStore('state'),next,v=>{result=v})}catch(e){failed(e)}
  });
}
const range=id=>IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);
function remove(index,chunks,id){index.delete(id);chunks.delete(range(id))}
const errCode=e=>e?.name==='QuotaExceededError'?'quota':'unavailable';
async function summary(){
  try{
    return await transact('readonly',(index,chunks,state,next,done)=>{
      next(index.getAll(),rows=>done(rows.map(({id,kind,bytes,name})=>({id,kind,bytes,name}))));
    });
  }catch{return null}
}
async function epoch(){
  try{return await transact('readonly',(i,c,s,next,done)=>next(s.get('generation'),n=>done(n||0)))}catch{return null}
}
async function clear(onlyAudio=false){
  try{
    return await transact('readwrite',(index,chunks,state,next,done)=>{
      next(state.get('generation'),n=>state.put((n||0)+1,'generation'));
      if(onlyAudio)next(index.getAll(),rows=>{
        for(const e of rows)if(e.kind==='mp3')remove(index,chunks,e.id);
      });
      else{index.clear();chunks.clear()}
      done(true);
    });
  }catch{return false}
}
// Reads must still work when the browser cannot accept even an LRU update.
// Check before touching metadata: do not resurrect anything cleared meanwhile.
function noteRead({id,used,digest},valid){
  transact('readwrite',(index,chunks,state,next)=>{
    next(index.get(id),row=>{
      if(!row||row.used!==used||row.digest!==digest)return;
      if(valid){row.used=Date.now();index.put(row)}
      else remove(index,chunks,id);
    });
  }).catch(()=>{});
}
async function read(id,expected){
  try{
    const out=await transact('readonly',(index,chunks,state,next,done)=>{
      next(index.get(id),row=>{
        if(!row)return;
        const {bytes,kind,digest}=row;
        if(!Number.isSafeInteger(bytes)||bytes<=0||bytes> (expected?BANK_LIMIT:40*MiB) ||
           (expected ? kind!=='bank'||bytes!==expected.size||digest!==expected.sha256 : kind!=='mp3'||!Number.isFinite(row.stats?.lufs)||!Number.isFinite(row.duration))){
          done(row);return;
        }
        const buffer=new Uint8Array(bytes);
        function step(i){
          if(i*CHUNK>=bytes){done({...row,buffer});return}
          next(chunks.get([id,i]),piece=>{
            if(!piece||piece.byteLength!==Math.min(CHUNK,bytes-i*CHUNK)){done(row);return}
            buffer.set(new Uint8Array(piece),i*CHUNK);step(i+1);
          });
        }
        step(0);
      });
    });
    if(!out)return null;
    const valid=!!out.buffer&&sha256(out.buffer)===out.digest;
    noteRead(out,valid);
    return valid?out:null;
  }catch{return null}
}
async function save(meta,buffer,generation){
  if(generation==null)return 'unavailable';
  const bank=meta.kind==='bank',limit=bank?BANK_LIMIT:AUDIO_LIMIT;
  if(buffer.byteLength>limit)return 'quota';
  try{
    return await transact('readwrite',(index,chunks,state,next,done)=>{
      next(state.get('generation'),value=>{
        if((value||0)!==generation){done('cleared');return}
        next(index.getAll(),rows=>{
          const current=rows.filter(r=>r.kind===meta.kind).sort((a,b)=>b.used-a.used);
          let bytes=buffer.byteLength,count=1;
          for(const r of current){
            if(r.id===meta.id||(bank&&r.name===meta.name)||bytes+r.bytes>limit||count>=(bank?4:AUDIO_COUNT))remove(index,chunks,r.id);
            else{bytes+=r.bytes;count++}
          }
          function step(i){
            const off=i*CHUNK;
            if(off>=buffer.byteLength){
              index.put({...meta,used:Date.now(),bytes:buffer.byteLength});done('saved');return;
            }
            const piece=buffer.slice(off,off+CHUNK).buffer;
            next(chunks.put(piece,[meta.id,i]),()=>step(i+1));
          }
          step(0);
        });
      });
    });
  }catch(e){return errCode(e)}
}
const bankID=(name,spec)=>'bank:1:'+name+':'+spec.sha256;
self.P11Cache={sha256,summary,epoch,clear,read,save,bankID};
})();
