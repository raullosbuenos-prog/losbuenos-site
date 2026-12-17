
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHmac,createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
const project='lb-sync-demo';
const issuer='preview-reader@'+project+'.iam.gserviceaccount.com';
const rootA='rootAA00000000001', rootB='rootBB00000000001';
const monthA='monthA00000000001', yr='yearAA00000000001', monthB='monthB00000000001';
const wkA='weekAA00000000001',wkB='weekBB00000000001';
const tA='textAA00000000001',tB='textBB00000000001',imgA='imageA00000000001',imgB='imageB00000000001';
const folder='application/vnd.google-apps.folder';
const dir=(id,name)=>({id,name,mimeType:folder});
const asset=(id,name,mimeType)=>({id,name,mimeType,modifiedTime:'2026-12-17T00:00:00Z',size:'42',capabilities:{canDownload:true}});
const children=new Map([
 [rootA,[dir(yr,'2026')]],
 [yr,[dir(monthA,'12 - DEZ')]], [monthA,[dir(wkA,'SEMANA - 3')]],
 [rootB,[dir(monthB,'12 - DEZ - 2026')]], [monthB,[dir(wkB,'SEMANA - 3')]],
 [wkA,[asset(tA,'Legenda.txt','text/plain'),asset(imgA,'Projeto A.jpg','image/jpeg')]],
 [wkB,[asset(tB,'Legenda.txt','text/plain'),asset(imgB,'Projeto B.png','image/png')]]
]);
const calls=[], mediaDownloads=[], cache=new Map(), now=Date.UTC(2026,11,17,16),secret='a'.repeat(64);
const key='-----BEGIN PRIVATE KEY-----\n'+'Z'.repeat(120)+'\n-----END PRIVATE KEY-----';
const cfg={SYNC_HMAC_KEY:secret,DRIVE_READER_EMAIL:issuer,DRIVE_READER_KEY:key,DRIVE_SYNC_CLIENTS:JSON.stringify([
 {id:'metlife',label:'MetLife',folder:rootA},{id:'gama',label:'GAMA',folder:rootB}
])};
const response=(code,body)=>({getResponseCode:()=>code,getContentText:()=>typeof body==='string'?body:JSON.stringify(body)});
const sandbox={
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>cfg[k]})},
 ContentService:{MimeType:{JSON:1},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
 LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},
 CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
 Date:class extends Date{static now(){return now}},
 Utilities:{
   Charset:{UTF_8:1},DigestAlgorithm:{SHA_256:1},formatDate:()=> '2026-12-17',
   base64EncodeWebSafe:x=>Buffer.from(x).toString('base64url'),
   computeRsaSha256Signature:(message,k)=>{assert.equal(k,key);return [1,2,3]},
   computeHmacSha256Signature:(message,k)=>[...createHmac('sha256',k).update(message).digest()],
   computeDigest:(_,message)=>[...createHash('sha256').update(message).digest()]
 },
 UrlFetchApp:{fetch:(raw,opts)=>{
   const u=new URL(raw);calls.push([u.origin,u.pathname]);
   assert.equal(opts.followRedirects,false);
   if(u.origin==='https://oauth2.googleapis.com'){
     const [head,body]=opts.payload.assertion.split('.').map(part=>Buffer.from(part,'base64url').toString());
     assert.equal(JSON.parse(head).alg,'RS256');
     const b=JSON.parse(body);assert.equal(b.iss,issuer);assert.equal(b.sub,undefined);
     assert.equal(b.scope,'https://www.googleapis.com/auth/drive.readonly');
     return response(200,{token_type:'Bearer',access_token:'service-reader-test'});
   }
   assert.equal(u.origin,'https://www.googleapis.com');assert.equal(opts.method,'get');
   assert.equal(opts.headers.Authorization,'Bearer service-reader-test');
   if(u.pathname.endsWith('/files')){
      const parent=/^'([^']+)' in parents/.exec(u.searchParams.get('q'))?.[1];
      assert.ok(children.has(parent),'do not leave the configured subtree');
      assert.ok(u.searchParams.get('q').includes('trashed = false'));
      return response(200,{files:children.get(parent)});
   }
   const id=u.pathname.split('/').pop();
   if(u.searchParams.get('alt')==='media'){
      mediaDownloads.push(id);assert.ok([tA,tB].includes(id));
      return response(200,id===tA?'Projeto A\n\nLegenda da primeira pasta':'Projeto B\n\nLegenda da segunda pasta');
   }
   if([rootA,rootB].includes(id))return response(200,dir(id,'externo'));
   throw Error('not allowed');
 }}
};
runInNewContext(readFileSync(new URL('./ScopedImporter.gs',import.meta.url),'utf8'),sandbox);
function req(n, time=now){
 const nonce=n.repeat(32);return {v:1,action:'preview',nonce,time,sig:createHmac('sha256',secret).update('1:preview:'+time+':'+nonce).digest('hex')};
}
const send=value=>sandbox.doPost({postData:{contents:JSON.stringify(value)}});
assert.equal(send({action:'preview'}).ok,false);
assert.equal(send({...req('a'),sig:'c'.repeat(64)}).code,'denied');assert.equal(calls.length,0);
assert.equal(send(req('b',now-100000)).code,'denied');assert.equal(calls.length,0);
const res=send(req('a'));
assert.equal(res.ok,true);assert.equal(res.data.clients[0].candidates[0].caption,'Legenda da primeira pasta');
assert.equal(res.data.clients[1].candidates[0].caption,'Legenda da segunda pasta');
assert.deepEqual(mediaDownloads,[tA,tB]); 
const callsBefore=calls.length;assert.equal(send(req('a')).code,'denied');assert.equal(calls.length,callsBefore);
console.log('Folder-scoped reader: two layouts, authorized read only, no creative downloads, no domain impersonation.');
