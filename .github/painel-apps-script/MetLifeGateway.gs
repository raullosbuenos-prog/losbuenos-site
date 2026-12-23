// MetLife Legends. This role never accepts admin or GAMA credentials.
const ML_CLIENT='MetLife Legends',ML_USER='metlife-legends';
function mlConfig_(){return PropertiesService.getScriptProperties();}
function mlKey_(t){return typeof t==='string'&&/^mlclient_[0-9a-f]{64}$/.test(t)?'ml:session:'+lbAdminDigest_(t):'';}
function mlProof_(hash){return lbAdminDigest_('ml:v1:'+hash);}
function mlLogin_(b){
 const h=mlConfig_().getProperty('ML_PASSWORD_SHA256')||'';
 if(!/^[a-f0-9]{64}$/.test(h)||String(b.user||'').trim().toLowerCase()!==ML_USER||typeof b.password!=='string'||!b.password||b.password.length>160)return {ok:false,code:'invalid'};
 const c=CacheService.getScriptCache(),l=LockService.getScriptLock();
 if(!l.tryLock(2500))return {ok:false,code:'retry'};
 try{
  const k='ml:fail',n=Number(c.get(k)||0);
  if(n>=8)return {ok:false,code:'retry'};
  if(!lbAdminEqual_(h,lbAdminDigest_(b.password))){c.put(k,String(n+1),300);return {ok:false,code:'invalid'};}
  c.remove(k);const t='mlclient_'+(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');
  c.put(mlKey_(t),mlProof_(h),21600);return {ok:true,token:t};
 }finally{l.releaseLock();}
}
function mlSheet_(){
 const s=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(ML_CLIENT);
 if(!s||s.getLastRow()>5000)throw Error('source');return s;
}
function mlItems_(s){
 const data=s.getRange(1,1,s.getLastRow(),26).getValues(),h=data.shift();
 if(h[0]!=='ID do post'||h[7]!=='Liberar no portal'||h[15]!=='Decisão do cliente'||h[18]!=='Situação da publicação')throw Error('schema');
 const seen=new Set(),res=[];
 data.forEach((r,i)=>{
  const id=String(r[0]||'').trim(),title=String(r[3]||'').trim();
  if(!id||!title||!/^sim$/i.test(String(r[7]).trim()))return;
  if(seen.has(id))throw Error('duplicate');seen.add(id);
  const day=r[1] instanceof Date?Utilities.formatDate(r[1],'America/Sao_Paulo','yyyy-MM-dd'):String(r[1]||'');
  const date=/^\d{4}-\d{2}-\d{2}$/.test(day)?day:'';
  const decidedAt=r[17] instanceof Date?Utilities.formatDate(r[17],'America/Sao_Paulo','dd/MM/yyyy'):String(r[17]||'');
  const decision=String(r[15]||'').trim().toLowerCase();
  const status=Object.keys(STATUS_MAP).find(k=>STATUS_MAP[k].toLowerCase()===decision)||(/^(pediu ajuste|ajuste solicitado)$/.test(decision)?'changes':'pending');
  const link=String(r[11]||'').trim().split('\n')[0].trim(),url=/^https:\/\/(drive|docs)\.google\.com\/[A-Za-z0-9_/?&=.%-]+$/.test(link)?link:'';
  const file=url.match(/\/file\/d\/([\w-]+)/),packed=r.slice(21,26).join('');
  const preview=file&&packed.startsWith(file[1]+':UklG')?packed.slice(file[1].length+1):'';
  const caption=r.slice(8,11).filter(Boolean).join('\n\n').slice(0,6000);
  res.push({row:i+2,id,title,date,caption,url,preview,status,comment:String(r[16]||'').slice(0,1200),decidedAt,publication:String(r[18]||'').trim(),notice:String(r[13]||'').slice(0,1200)});
 });return res;
}
function mlAdminPosts_(){
 return mlItems_(mlSheet_()).map(({row,...p})=>({...p,id:ML_CLIENT+'::'+p.id,client:ML_CLIENT}));
}
function mlDispatch_(action,b){
 if(action==='mlLogin')return json_(mlLogin_(b));
 const cache=CacheService.getScriptCache(),k=mlKey_(b.token),h=mlConfig_().getProperty('ML_PASSWORD_SHA256')||'';
 if(!k||!h||!lbAdminEqual_(cache.get(k),mlProof_(h)))return json_({ok:false,code:'unauthorized'});
 if(action==='mlLogout'){cache.remove(k);return json_({ok:true});}
 try{
  if(action==='mlLoad')return json_({ok:true,posts:mlItems_(mlSheet_()).map(({row,...p})=>p)});
  if(action==='mlSave'){
   if(typeof b.id!=='string'||!['pending','approved','changes','rejected'].includes(b.status)||typeof b.comment!=='string'||b.comment.length>1200)return json_({ok:false,code:'invalid'});
   const comment=b.comment.trim();if(['changes','rejected'].includes(b.status)&&!comment)return json_({ok:false,code:'comment_required'});
   const l=LockService.getScriptLock();if(!l.tryLock(3500))return json_({ok:false,code:'retry'});
   try{
    const s=mlSheet_(),p=mlItems_(s).find(x=>x.id===b.id);if(!p)return json_({ok:false,code:'not_found'});
    if(/^(publicad[oa]|postad[oa]|sim)$/i.test(p.publication)||s.getRange(p.row,1).getDisplayValue().trim()!==p.id)return json_({ok:false,code:'locked'});
    s.getRange(p.row,16,1,3).setValues([[STATUS_MAP[b.status],/^[=+\-@]/.test(comment)?"'"+comment:comment,new Date()]]);SpreadsheetApp.flush();
    return json_({ok:true});
   }finally{l.releaseLock();}
  }
 }catch(_){return json_({ok:false,code:'source_unavailable'});}
 return json_({ok:false,code:'invalid'});
}
