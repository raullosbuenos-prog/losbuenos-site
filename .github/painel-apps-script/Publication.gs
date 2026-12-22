// Rename the existing doPost to portalDoPost_ before deploying this wrapper.
function doPost(e) {
  let body;
  try { body=JSON.parse(e.postData.contents); } catch (_) { return portalDoPost_(e); }
  const json=x=>ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);
  if(body?.action==='lbAdminPublish'){
    try {
      if(!lbAdminSession_(body.token)) return json({ok:false});
      return json(lbPublish_(body.id));
    } catch (_) { return json({ok:false}); }
  }
  const response=portalDoPost_(e);
  if(body?.action==='validateSession' && body.token && body.includePublished===true){
    try {
      const result=JSON.parse(response.getContent());
      if(result.ok===true){
        result.publishedIds=lbPublicationRows_().filter(r=>/^sim$/i.test(r[7].trim()) && /^(publicad[oa]|postad[oa]|sim)$/i.test(r[18].trim())).map(r=>r[0].trim()).filter(Boolean);
        return json(result);
      }
    } catch (_) {}
  }
  return response;
}
function lbPublicationRows_(){
  const sheet=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const rows=sheet.getRange(1,1,sheet.getLastRow(),19).getDisplayValues();
  const h=rows.shift();
  if(h[0]!=='ID do post'||h[7]!=='Liberar no portal'||h[15]!=='Decisão do cliente'||h[18]!=='Situação da publicação') throw Error('Cabeçalho alterado');
  return rows;
}
function lbPublish_(id){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(5000))return {ok:false};
  try {
    const matches=lbPublicationRows_().map((r,i)=>({r,n:i+2})).filter(x=>x.r[0].trim() && SHEET_NAME+'::'+x.r[0].trim()===id);
    if(matches.length!==1)return {ok:false};
    const {r,n}=matches[0];
    if(!/^aprovado$/i.test(r[15].trim())||!/^sim$/i.test(r[7].trim()))return {ok:false};
    const sheet=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
    const cell=sheet.getRange(n,19);
    if(!/^Publicado$/i.test(r[18].trim())){
      if(cell.getFormula() || sheet.getRange(n,1).getDisplayValue()!==r[0] || cell.getDisplayValue()!==r[18])return {ok:false};
      cell.setValue('Publicado');
      SpreadsheetApp.flush();
    }
    return /^Publicado$/i.test(cell.getDisplayValue().trim())?{ok:true,published:true,id}:{ok:false};
  } finally {lock.releaseLock();}
}