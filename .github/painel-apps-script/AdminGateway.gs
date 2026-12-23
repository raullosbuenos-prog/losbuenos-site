// Internal admin panel: separate credential and token namespace. No write actions.
const LB_ADMIN_TTL = 14400;
function lbAdminDigest_(value) {
  return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8));
}
function lbAdminEqual_(a, b) {
  if(typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let different = 0; for(let i=0;i<a.length;i++) different |= a.charCodeAt(i)^b.charCodeAt(i);
  return different === 0;
}
function lbAdminConfig_() {
  const hash = PropertiesService.getScriptProperties().getProperty('LB_PANEL_PASSWORD_SHA256') || '';
  return /^[a-f0-9]{64}$/.test(hash) ? hash : '';
}
function lbAdminKey_(token) {
  return typeof token === 'string' && /^lbadmin_[0-9a-f]{64}$/.test(token) ? 'lb_panel_session:' + lbAdminDigest_(token) : '';
}
function lbAdminSession_(token) {
  const hash = lbAdminConfig_(), key = lbAdminKey_(token);
  return hash && key && lbAdminEqual_(CacheService.getScriptCache().get(key), lbAdminDigest_('session:' + hash));
}
function lbAdminLogin_(body) {
  const hash = lbAdminConfig_(), pass = body.password;
  if (!hash || typeof pass !== 'string' || !pass || pass.length > 160) return {ok:false,code:'invalid'};
  const cache = CacheService.getScriptCache(), lock = LockService.getScriptLock();
  if (!lock.tryLock(2000)) return {ok:false,code:'retry'};
  try {
    const limitKey = 'lb_panel_attempts', count = Number(cache.get(limitKey) || 0);
    if (count >= 8) return {ok:false,code:'retry'};
    if (!lbAdminEqual_(hash, lbAdminDigest_(pass))) {
      cache.put(limitKey, String(count+1), 300); return {ok:false,code:'invalid'};
    }
    cache.remove(limitKey);
    const token = 'lbadmin_' + (Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');
    cache.put(lbAdminKey_(token),lbAdminDigest_('session:' + hash),LB_ADMIN_TTL);
    return {ok:true,token};
  } finally { lock.releaseLock(); }
}
function lbAdminDispatch_(action, body) {
  if (action === 'lbAdminLogin') return json_(lbAdminLogin_(body));
  if(!lbAdminSession_(body.token)) return json_({ok:false,code:'unauthorized'});
  if (action === 'lbAdminLogout') {
    CacheService.getScriptCache().remove(lbAdminKey_(body.token));
    return json_({ok:true});
  }
  try { return json_({ok:true,data:lbAdminRead_()}); }
  catch (_) { return json_({ok:false,code:'source_unavailable'}); }
}
function lbAdminRead_() {
  const sheet=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  if (!sheet || sheet.getLastRow() > 10000) throw Error('Invalid source');
  const rows = sheet.getRange(1,1,sheet.getLastRow(),19).getValues();
  const normal = s => String(s == null ? '' : s).trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');
  const expected=[[0,'id do post'],[1,'data prevista'],[3,'titulo / pauta'],[15,'decisao do cliente'],[16,'comentario do cliente'],[17,'data da decisao'],[18,'situacao da publicacao']];
  if(expected.some(([i,h])=>normal(rows[0][i])!==h)) throw Error('Invalid columns');
  const status={'aprovado':'approved','nao aprovado':'rejected','reprovado':'rejected','ajuste':'changes','pedir ajuste':'changes','pediu ajuste':'changes','ajuste solicitado':'changes','pendente':'pending','':'pending'};
  const fmt = (x,style) => {
    if(x instanceof Date && Number.isFinite(x.getTime()))return Utilities.formatDate(x,'America/Sao_Paulo',style);
    if(typeof x==='number' && x>=1 && x<=2958465)return Utilities.formatDate(new Date(Date.UTC(1899,11,30,12)+Math.floor(x)*86400000),'America/Sao_Paulo',style);
    const v=String(x||'').trim(); const iso=/^\d{4}-\d{2}-\d{2}$/.test(v)?v:'';
    const pt=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
    const key=iso||(pt?pt[3]+'-'+pt[2]+'-'+pt[1]:'');if(!key)return '';
    const d=new Date(key+'T12:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==key)return '';
    return Utilities.formatDate(d,'America/Sao_Paulo',style);
  };
  const seen=new Set();
  const posts=rows.slice(1).filter(r=>String(r[0]||'').trim()).map(r=>{
    const id=String(r[0]).trim(), key=normal(r[15]);
    if(seen.has(id)||!Object.prototype.hasOwnProperty.call(status,key))throw Error('Invalid decision');
    seen.add(id);
    return {id:SHEET_NAME+'::'+id,client:SHEET_NAME,title:String(r[3]||id),date:fmt(r[1],'yyyy-MM-dd'),status:status[key],comment:String(r[16]||'').slice(0,1200),decidedAt:fmt(r[17],'dd/MM/yyyy'),publication:String(r[18]||'')};
  });
  let metlife=[]; try { metlife=mlAdminPosts_(); } catch (_) {}
  return {checkedAt:new Date().toISOString(),posts:posts.concat(metlife),pipeline:[],payments:[]};
}
