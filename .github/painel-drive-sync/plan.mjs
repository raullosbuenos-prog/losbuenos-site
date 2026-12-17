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
export function planWeek({client,week,previous={},selectedVersions={}}) {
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
