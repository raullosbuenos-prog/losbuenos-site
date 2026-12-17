const PANEL_TZ = 'America/Sao_Paulo';

// This is a separate web app. Do not add these handlers to GAMA's client script.
function doGet() {
  try { assertOwner_(); }
  catch (_) { return HtmlService.createHtmlOutput('<h1>Acesso restrito</h1><p>Use a conta Google autorizada da LosBuenos.</p>'); }
  const html = HtmlService.createHtmlOutputFromFile('Index').getContent()
    .replace(/<!-- PUBLIC_CONFIG -->[\s\S]*?<!-- \/PUBLIC_CONFIG -->/, '');
  return HtmlService.createHtmlOutput(html).setTitle('Meu painel | LosBuenos')
    .addMetaTag('viewport','width=device-width, initial-scale=1');
}

function getPanelData() {
  const props = assertOwner_();
  const workbook = required_(props,'PANEL_SHEET_ID');
  const names = [...new Set(required_(props,'PANEL_APPROVAL_TABS').split(',').map(x=>x.trim()).filter(Boolean))];
  if (!names.length || names.length > 30) throw Error('Invalid approval tabs');
  const posts = names.flatMap(name=>approvalRows_(getRows_(workbook,name,19),name));
  const pipe = props.getProperty('PANEL_PIPELINE_TAB'), pay = props.getProperty('PANEL_PAYMENTS_TAB');
  return {checkedAt:new Date().toISOString(),posts,
    pipeline:pipe?operationsRows_(getRows_(workbook,pipe,4),false):[],
    payments:pay?operationsRows_(getRows_(workbook,pay,5),true):[]
  };
}

function assertOwner_() {
  const props = PropertiesService.getScriptProperties();
  const allowed = required_(props,'PANEL_OWNER_EMAIL').toLowerCase();
  const current = String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();
  if (!current || current !== allowed) throw Error('Acesso restrito');
  return props;
}
function required_(props,key) {
  const s = String(props.getProperty(key)||'').trim();
  if (!s) throw Error('Configuração ausente');
  return s;
}
function getRows_(spreadsheetId,name,cols) {
  const tab = "'" + name.replace(/'/g, "''") + "'";
  const range = tab + '!A1:' + String.fromCharCode(64+cols) + '10001';
  const rows = Sheets.Spreadsheets.Values.get(spreadsheetId,range,{
    valueRenderOption:'UNFORMATTED_VALUE',dateTimeRenderOption:'SERIAL_NUMBER'
  }).values || [];
  if (!rows.length || rows.length>10000) throw Error('Fonte de dados inválida');
  return rows;
}
function clean_(s) {
  return String(s??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');
}
function headers_(row,expected) {
  if(!row||expected.some(([i,v])=>clean_(row[i])!==clean_(v))) throw Error('Cabeçalhos não reconhecidos');
}
function date_(v,fmt) {
  if (v instanceof Date && Number.isFinite(v.getTime())) return Utilities.formatDate(v,PANEL_TZ,fmt);
  if (typeof v==='number' && Number.isFinite(v) && v>=1 && v<=2958465) {
    const d=new Date(Date.UTC(1899,11,30,12)+Math.floor(v)*86400000);
    return Utilities.formatDate(d,PANEL_TZ,fmt);
  }
  const x=String(v??'').trim();
  if(!x)return '';
  let iso=/^\d{4}-\d{2}-\d{2}$/.test(x)?x:'';
  const pt=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(x);if(pt)iso=pt[3]+'-'+(Number(pt[2])>12?pt[1]+'-'+pt[2]:pt[2]+'-'+pt[1]);
  const ts=iso?new Date(iso+'T12:00:00Z'):null;
  if(!ts||!Number.isFinite(ts.getTime())||ts.toISOString().slice(0,10)!==iso)return '';
  return Utilities.formatDate(ts,PANEL_TZ,fmt);
}
function approvalRows_(rows,client) {
  headers_(rows[0],[[0,'ID do post'],[1,'Data prevista'],[3,'Título / pauta'],[15,'Decisão do cliente'],[16,'Comentário do cliente'],[17,'Data da decisão'],[18,'Situação da publicação']]);
  const map={'aprovado':'approved','nao aprovado':'rejected','reprovado':'rejected','ajuste':'changes','pedir ajuste':'changes','pediu ajuste':'changes','ajuste solicitado':'changes','pendente':'pending','':'pending'};
  const seen=new Set();
  return rows.slice(1).filter(r=>String(r[0]||'').trim()).map(r=>{
    const id=String(r[0]).trim(), decision=clean_(r[15]);
    if(seen.has(id)||!Object.hasOwn(map,decision))throw Error('Registro de aprovação inválido');
    seen.add(id);
    return {id:client+'::'+id,client,title:String(r[3]||id),date:date_(r[1],'yyyy-MM-dd'),
      status:map[decision],comment:String(r[16]??'').slice(0,1200),
      decidedAt:date_(r[17],'dd/MM/yyyy'),publication:String(r[18]??'')};
  });
}
function operationsRows_(rows,payments) {
  const expected=payments?['Cliente','Descrição','Status','Valor','Vencimento']:['Cliente','Descrição','Status','Próximo passo'];
  headers_(rows[0],expected.map((x,i)=>[i,x]));
  return rows.slice(1).filter(r=>String(r[0]||'').trim()).map(r=>({
    client:String(r[0]),title:String(r[1]??''),status:String(r[2]??''),
    next:payments?date_(r[4],'dd/MM/yyyy'):String(r[3]??''),
    amount:payments&&typeof r[3]==='number'&&Number.isFinite(r[3])?r[3]:null
  }));
}
