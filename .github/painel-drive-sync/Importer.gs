// Pure planner: no Drive/Sheets/Git credentials, writes or sharing operations here.
// Adapter input: lists of direct children, with text on caption files only.
const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const stem = x => String(x ?? '').replace(/\.[^.]+$/,'');
const isCaption = x => !x.folder && /^(legenda|legendas|copy|caption)$/.test(plain(stem(x.name))) &&
  ['text/plain','application/vnd.google-apps.document'].includes(x.mime);
const isArt = x => !x.folder && /^(image\/(png|jpeg|webp)|video\/(mp4|quicktime))$/.test(x.mime);
const number = a => Number(/(?:-|_|\s)(\d{1,2})$/.exec(stem(a.name))?.[1] || 0);
const isRevision = p => /^versao ([a-z]|\d{1,2})$/.test(plain(p.name));
const clean = s => String(s ?? '').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
const ordered = list => [...list].sort((a,b)=>(number(a)||1)-(number(b)||1)||a.id.localeCompare(b.id));
function supportedMedia(files) {
  const a=files.filter(isArt);
  if(a.length===1)return a;
  if(a.length<2||a.length>20||a.some(x=>!x.mime.startsWith('image/')))return [];
  const result=ordered(a);
  return result.every((x,i)=>number(x)===i+1)?result:[];
}
const headings = /^\s*(?:GAMA\s*\|\s*)?Pauta de not[ií]cia\s+(\d+)\s*\/\s*(\d+)\s*:\s*(.*?)\s*$/gim;
function indexedCaption(txt) {
  const t=clean(txt), m=[...t.matchAll(headings)];
  if(!m.length)return null;
  return m.map((x,i)=>({slot:Number(x[1]),total:Number(x[2]),title:x[3],body:t.slice(x.index+x[0].length,m[i+1]?.index??t.length).trim()}));
}
const briefTitle = t => clean(t).split('\n').find(x=>x.trim())?.trim()||'';
const cleanBody = (txt, title, structured = false) => {
  const t=clean(txt);
  if(!structured&&t.split('\n')[0].trim()===title)return clean(t.split('\n').slice(1).join('\n'));
  if(!structured)return t;
  const lines=t.split('\n'), start=lines.findIndex(x=>/^\s*Legenda\s*:/i.test(x));
  if(start<0)return '';
  const end=lines.findIndex((x,i)=>i>start&&/^\s*(?:CTA|Hashtags|Dire[cç][aã]o de arte|Fonte|Refer[eê]ncia)\s*:/i.test(x));
  return clean([lines[start].replace(/^\s*Legenda\s*:\s*/i,''),...lines.slice(start+1,end<0?lines.length:end)].join('\n'));
};
function record(client, container, title, body, source, media, previous, scope) {
  const id=client+':'+scope.id;
  const revision=JSON.stringify({title,caption:body,source:[source.id,source.rev||''],media:media.map(x=>[x.id,x.rev||''])});
  const old=previous[id];
  const action=!old?'draft':old.revision===revision?'unchanged':old.status==='approved'?'review-revision':'update-draft';
  return {id,client,title,revision,action,caption:body,media:media.map(x=>({id:x.id,name:x.name})),folderId:container.id};
}
function planWeek({client,week,previous={},selectedVersions={}}) {
  if(!client||!week?.id||!Array.isArray(week.files))throw Error('Missing configured client/week');
  const candidates=[],issues=[];
  const caption=week.files.filter(isCaption), directArt=week.files.filter(isArt), sections=caption.length===1?indexedCaption(caption[0].text):null;
  const possible=week.files.filter(x=>x.folder&&/^pauta de noticia \d+ \d+ /.test(plain(x.name)));
  if(caption.length===1&&!sections&&directArt.length===1){
    const source=caption[0],title=briefTitle(source.text);
    const matches=plain(stem(directArt[0].name))===plain(title);
    const body=matches?cleanBody(source.text,title):'';
    if(body)candidates.push(record(client,week,title,body,source,directArt,previous,directArt[0]));
    else issues.push({folderId:week.id,reason:'caption-title-mismatch'});
  }else if(sections&&possible.length){
    for(const node of possible) {
      const title=plain(node.name);
      const matching=sections.filter(x=>title.replace(/ /g,'')===('pauta de noticia '+x.slot+' '+x.total+' '+plain(x.title)).replace(/ /g,''));
      if(matching.length!==1){issues.push({folderId:node.id,reason:'caption-title-mismatch'});continue}
      const vers=(node.files||[]).filter(x=>x.folder&&isRevision(x));
      const selected=selectedVersions[node.id];
      const chosen=vers.length===1?vers[0]:vers.find(x=>x.id===selected);
      if(vers.length>1&&!chosen){issues.push({folderId:node.id,reason:'choose-version',options:vers.map(x=>({id:x.id,name:x.name}))});continue}
      const media=supportedMedia((chosen||node).files||[]),body=cleanBody(matching[0].body,matching[0].title,true);
      if(!media.length||!body){issues.push({folderId:node.id,reason:!media.length?'missing-or-ambiguous-media':'missing-caption'});continue}
      candidates.push(record(client,node,matching[0].title,body,caption[0],media,previous,node));
    }
  }else if(directArt.length||caption.length||possible.length) issues.push({folderId:week.id,reason:'ambiguous-bundle'});
  for(const node of week.files.filter(x=>x.folder&&!possible.includes(x))){
    const child=(node.files||[]), cap=child.filter(isCaption), media=supportedMedia(child);
    if(cap.length===1&&media.length){
      const t=briefTitle(cap[0].text), body=cleanBody(cap[0].text,t);
      if(t&&body)candidates.push(record(client,node,t,body,cap[0],media,previous,node));
      else issues.push({folderId:node.id,reason:'missing-caption'});
    }else issues.push({folderId:node.id,reason:'unpaired-draft'});
  }
  return {candidates,issues};
}


/** Separate Apps Script project. No sharing, writes, or configurable URL fetches. */
function driveSyncJson_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
function driveSyncEqual_(a,b) {
  if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;
  let d=0; for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i); return d===0;
}
function driveSyncSig_(message,secret) {
  return Utilities.computeHmacSha256Signature(message,secret,Utilities.Charset.UTF_8).map(b=>('0'+(b&255).toString(16)).slice(-2)).join('');
}
function doPost(e) {
  const raw=e&&e.postData&&e.postData.contents;
  if(typeof raw!=='string'||raw.length>600)return driveSyncJson_({ok:false,code:'invalid'});
  let req;try{req=JSON.parse(raw)}catch(_){return driveSyncJson_({ok:false,code:'invalid'})}
  if(!req||req.v!==1||req.action!=='preview'||!Number.isSafeInteger(req.time)||
     Math.abs(Date.now()-req.time)>90000||!/^([0-9a-f]{32})$/.test(req.nonce)||
     !/^[a-f0-9]{64}$/.test(req.sig))return driveSyncJson_({ok:false,code:'denied'});
  const props=PropertiesService.getScriptProperties(),secret=props.getProperty('SYNC_HMAC_KEY')||'';
  if(!/^[a-f0-9]{64}$/.test(secret)||!driveSyncEqual_(req.sig,driveSyncSig_('1:preview:'+req.time+':'+req.nonce,secret)))return driveSyncJson_({ok:false,code:'denied'});
  const lock=LockService.getScriptLock(), cache=CacheService.getScriptCache();
  if(!lock.tryLock(1000))return driveSyncJson_({ok:false,code:'busy'});
  try {
    const key='drive-sync:'+req.nonce;
    if(cache.get(key))return driveSyncJson_({ok:false,code:'denied'});
    cache.put(key,'1',200);
  }finally{lock.releaseLock()}
  try{return driveSyncJson_({ok:true,data:driveSyncPreview_(props)})}
  catch(_){return driveSyncJson_({ok:false,code:'source_unavailable'})}
}
function driveSyncSome_(it,max){
  const result=[];while(it.hasNext()&&result.length<max)result.push(it.next());
  if(it.hasNext())throw Error('Folder exceeds scan bounds');return result;
}
function driveSyncFolderInfo_(f,depth,budget){
  if(Date.now()>budget.stop||++budget.folders>55)throw Error('Scan exceeds bounds');
  const files=driveSyncSome_(f.getFiles(),75).filter(x=>{
    const mime=x.getMimeType();return mime==='text/plain'||/^image\/(png|webp|jpeg)$|^video\/(mp4|quicktime)$/.test(mime);
  }).map(x=>{
    const name=x.getName(),mime=x.getMimeType(),isText=mime==='text/plain'&&/^(legenda|legendas|copy|caption)$/.test(plain(stem(name)));
    const size=isText?x.getSize():0;
    if(isText&&(size>24000||++budget.texts>30))throw Error('Caption exceeds scan bounds');
    const text=isText?x.getBlob().getDataAsString('UTF-8'):undefined;
    return {id:x.getId(),name,mime,rev:x.getLastUpdated().toISOString(),text};
  });
  if(depth>0)for(const k of driveSyncSome_(f.getFolders(),40))files.push(driveSyncFolderInfo_(k,depth-1,budget));
  return {id:f.getId(),name:f.getName(),folder:true,files};
}
function driveSyncWeeks_(root) {
  const monthNum=s=>/^(0?[1-9]|1[0-2])(?:\b|\s|-)/.exec(s);
  const weekNum=s=>/^semana\s+(\d{1,2})$/.exec(plain(s));
  const rootDirs=driveSyncSome_(root.getFolders(),100);
  const now=Utilities.formatDate(new Date(),'America/Sao_Paulo','yyyy-MM-dd').split('-').map(Number);
  const years=rootDirs.filter(x=>/^20\d\d$/.test(x.getName().trim())).sort((a,b)=>b.getName().localeCompare(a.getName())).slice(0,2);
  const months=rootDirs.map(m=>({m,year:Number(/(?:^|\D)(20\d\d)$/.exec(m.getName().trim())?.[1])})).filter(x=>x.year);
  for(const year of years)for(const m of driveSyncSome_(year.getFolders(),24))months.push({m,year:Number(year.getName())});
  const picked=[],seen=new Set();
  for(const {m,year} of months){
    const mm=monthNum(m.getName().trim());if(!mm)continue;
    const offset=(now[0]-year)*12+now[1]-Number(mm[1]);if(offset<0||offset>1)continue;
    for(const week of driveSyncSome_(m.getFolders(),50)){
      const n=weekNum(week.getName()),id=week.getId();
      if(n&&!seen.has(id)){picked.push({week,offset,n:Number(n[1])});seen.add(id)}
    }
  }
  return picked.sort((a,b)=>a.offset-b.offset||b.n-a.n).slice(0,3).map(x=>x.week);
}
function driveSyncPreview_(props){
  const cfg=JSON.parse(props.getProperty('DRIVE_SYNC_CLIENTS')||'[]');
  if(!Array.isArray(cfg)||!cfg.length||cfg.length>10)throw Error('Invalid clients');
  const clients=[], ids=new Set(), stop=Date.now()+18500;
  for(const c of cfg){
    if(!c||!/^[a-z0-9-]{1,50}$/.test(c.id)||ids.has(c.id)||!/^[A-Za-z0-9_-]{15,128}$/.test(c.folder)||
      typeof c.label!=='string'||!c.label.trim()||c.label.length>90)throw Error('Invalid client config');
    ids.add(c.id);
    const result={id:c.id,label:c.label,checked:0,issues:[],candidates:[]};
    try {
      const budget={stop,folders:0,texts:0};
      const weeks=driveSyncWeeks_(DriveApp.getFolderById(c.folder));
      for(const w of weeks) {
        try{
          const week=driveSyncFolderInfo_(w,2,budget), plan=planWeek({client:c.id,week});
          result.checked++;
          for(const i of plan.issues) if(result.issues.length<45)result.issues.push({context:w.getName(),reason:i.reason});
          for(const x of plan.candidates) if(result.candidates.length<20)result.candidates.push({
            id:x.id,title:x.title,caption:x.caption.slice(0,10000),media:x.media,folderId:x.folderId,
            revision:Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x.revision,Utilities.Charset.UTF_8).map(b=>('0'+(b&255).toString(16)).slice(-2)).join('')
          });
        }catch(_){result.issues.push({context:w.getName(),reason:'week-not-read'})}
      }
      if(!weeks.length)result.issues.push({reason:'no-editorial-weeks'});
    }catch(_){result.issues.push({reason:'folder-not-read'})}
    clients.push(result);
  }
  return {clients,scannedAt:new Date().toISOString()};
}
function testDriveSyncAuthorization(){
  const data=driveSyncPreview_(PropertiesService.getScriptProperties());
  console.log(JSON.stringify(data.clients.map(c=>({client:c.id,weeks:c.checked,pairs:c.candidates.length,issues:c.issues.length}))));
}
