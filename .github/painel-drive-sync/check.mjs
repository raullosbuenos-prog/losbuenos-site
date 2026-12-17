
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHmac,createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
const code=readFileSync(new URL('./Importer.gs',import.meta.url),'utf8');
const folder=(id,name,dirs=[],files=[])=>({getId:()=>id,getName:()=>name,getFolders:()=>iter(dirs),getFiles:()=>iter(files)});
const iter=list=>{let n=0;return {hasNext:()=>n<list.length,next:()=>list[n++]}};
const file=(id,name,mime,text='')=>({getId:()=>id,getName:()=>name,getMimeType:()=>mime,getLastUpdated:()=>new Date('2026-12-17'),getSize:()=>text.length,getBlob:()=>({getDataAsString:()=>text})});
const img=file('f1','Material.jpg','image/jpeg'), cap=file('f2','Legenda.txt','text/plain','Material\n\nUma legenda.');
const cap2=file('f3','Legenda.txt','text/plain','Outro\n\nOutra legenda.');
const art2=file('f4','Outro.jpg','image/jpeg');
const rootA='rootA_1234567890123', rootB='rootB_1234567890123';
const makeRoot=(r,files)=>folder(r,'Cliente',[folder(r+'Y','2026',[folder(r+'M','12 - DEZ',[folder(r+'W','SEMANA - 3',[],files)])])]);
const roots=new Map([[rootA,makeRoot(rootA,[img,cap])],[rootB,folder(rootB,'Cliente B',[folder(rootB+'M','12 - DEZ - 2026',[folder(rootB+'W','SEMANA - 3',[],[art2,cap2])])])]]);
const config=[{id:'a',label:'A',folder:rootA},{id:'b',label:'B',folder:rootB}];
const props={getProperty:k=>k==='SYNC_HMAC_KEY'?secret:k==='DRIVE_SYNC_CLIENTS'?JSON.stringify(config):null};
const cache=new Map(), seen=[];
const secret='a'.repeat(64), time=Date.UTC(2026,11,17,16);
const ctx={PropertiesService:{getScriptProperties:()=>props},DriveApp:{getFolderById:id=>{seen.push(id);assert.ok(roots.has(id));return roots.get(id)}},
 CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
 LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},
 ContentService:{MimeType:{JSON:1},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
 Utilities:{Charset:{UTF_8:1},DigestAlgorithm:{SHA_256:1},formatDate:()=> '2026-12-17',
 computeHmacSha256Signature:(message,key)=>[...createHmac('sha256',key).update(message).digest()],
 computeDigest:(_,message)=>[...createHash('sha256').update(message).digest()]},
 Date:class extends Date {static now(){return time}}
};
runInNewContext(code,ctx);
const payload=(n,stamp=time)=>({v:1,action:'preview',time:stamp,nonce:n,sig:createHmac('sha256',secret).update('1:preview:'+stamp+':'+n).digest('hex')});
const call=data=>ctx.doPost({postData:{contents:JSON.stringify(data)}});
assert.equal(call({}).ok,false);
assert.equal(call({...payload('d'.repeat(32)),sig:'b'.repeat(64)}).code,'denied');
assert.equal(call(payload('e'.repeat(32),time-120000)).code,'denied');
assert.equal(seen.length,0);
const req=payload('f'.repeat(32)), result=call(req);
assert.equal(result.ok,true);
assert.equal(result.data.clients.length,2);
assert.equal(result.data.clients[0].candidates[0].caption,'Uma legenda.');
assert.equal(result.data.clients[1].candidates[0].caption,'Outra legenda.');
assert.equal(result.data.clients[0].candidates[0].media[0].id,'f1');
assert.equal(result.data.clients[1].candidates[0].media[0].id,'f4');
assert.deepEqual(seen,[rootA,rootB]);
assert.equal(call(req).code,'denied');
assert.equal(seen.length,2);
console.log('Preview isolated by client; unsigned, stale, and replayed requests denied.');
