// Rename the existing doPost to portalDoPost_ before deploying this wrapper.
function doPost(e) {
  let body;
  try { body=JSON.parse(e.postData.contents); } catch (_) { return portalDoPost_(e); }
  if(body && body.action==='lbAdminPublish'){
    try {
      if(!lbAdminSession_(body.token)) return json_({ok:false});
      return json_(lbPublish_(body.id));
    } catch (_) { return json_({ok:false}); }
  }
  if(body && body.action==='validateSession' && body.token && body.includePublished===true){
    try {
      const result=validateSession_(body);
      if(result.ok===true){
        result.publishedIds=lbPublicationRows_().filter(r=>/^sim$/i.test(r[7].trim()) && /^(publicad[oa]|postad[oa]|sim)$/i.test(r[18].trim())).map(r=>r[0].trim()).filter(Boolean);
        return json_(result);
      }
    } catch (_) {}
  }
  return portalDoPost_(e);
}
function lbPublicationRows_(name=SHEET_NAME){
  const sheet=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(name);
  const rows=sheet.getRange(1,1,sheet.getLastRow(),19).getDisplayValues();
  const h=rows.shift();
  if(h[0]!=='ID do post'||h[7]!=='Liberar no portal'||h[15]!=='Decisão do cliente'||h[18]!=='Situação da publicação') throw Error('Cabeçalho alterado');
  return rows;
}
function lbPublish_(id){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(5000))return {ok:false};
  try {
    const name=String(id).startsWith(ML_CLIENT+'::')?ML_CLIENT:SHEET_NAME;
    const matches=lbPublicationRows_(name).map((r,i)=>({r,n:i+2})).filter(x=>x.r[0].trim() && name+'::'+x.r[0].trim()===id);
    if(matches.length!==1)return {ok:false};
    const {r,n}=matches[0];
    if(!/^aprovado$/i.test(r[15].trim())||!/^sim$/i.test(r[7].trim()))return {ok:false};
    const sheet=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(name);
    const cell=sheet.getRange(n,19);
    if(!/^Publicado$/i.test(r[18].trim())){
      if(cell.getFormula() || sheet.getRange(n,1).getDisplayValue()!==r[0] || cell.getDisplayValue()!==r[18])return {ok:false};
      cell.setValue('Publicado');
      SpreadsheetApp.flush();
    }
    return /^Publicado$/i.test(cell.getDisplayValue().trim())?{ok:true,published:true,id}:{ok:false};
  } finally {lock.releaseLock();}
}