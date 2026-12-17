/** Call only after the existing admin session check. This feature has no write path. */
function lbAdminDrivePreview_(){
  const props=PropertiesService.getScriptProperties();
  const endpoint=props.getProperty('LB_DRIVE_SYNC_URL')||'', key=props.getProperty('LB_DRIVE_SYNC_KEY')||'';
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{25,180}\/exec$/.test(endpoint)||!/^[a-f0-9]{64}$/.test(key))return {ok:false,code:'not_configured'};
  const nonce=Utilities.getUuid().replace(/-/g,''),time=Date.now();
  const body={v:1,action:'preview',nonce,time,sig:hex_(Utilities.computeHmacSha256Signature('1:preview:'+time+':'+nonce,key,Utilities.Charset.UTF_8))};
  try{
    const res=UrlFetchApp.fetch(endpoint,{method:'post',contentType:'text/plain; charset=UTF-8',payload:JSON.stringify(body),muteHttpExceptions:true});
    if(res.getResponseCode()!==200)return {ok:false,code:'drive_unavailable'};
    const answer=JSON.parse(res.getContentText());
    if(!answer.ok||!Array.isArray(answer.data?.clients))return {ok:false,code:'drive_unavailable'};
    const statuses=lbAdminRead_().posts;
    const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const clients=answer.data.clients.map(c=>({
      label:c.label,checked:c.checked,issues:c.issues,
      candidates:c.candidates.map(p=>{
        const matches=statuses.filter(q=>normal(q.client)===normal(c.label)&&normal(q.title)===normal(p.title));
        const state=matches.length>1?'conflito':matches.length===1?'já está no painel':'localizado no Drive';
        return {title:p.title,caption:p.caption,media:p.media.map(x=>x.name),state};
      })
    }));
    return {ok:true,data:{clients,scannedAt:answer.data.scannedAt}};
  }catch(_){return {ok:false,code:'drive_unavailable'}}
}
