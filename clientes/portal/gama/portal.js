import {LABELS,decisionFor,weekStats,formatDate,captionText,missingComments,buildSummary,whatsappUrl,validateData} from './model.mjs';
import {monthPosts,monthCells,visibleFeed,moveItem} from './portal-model.mjs';
const $=s=>document.querySelector(s),KEY='los.aprovacoes.gama.v1',ORDER='los.portal.gama.feed.v1',AUTH_TOKEN_KEY='los.portal.gama.session.v1',MIGRATION_KEY='los.portal.gama.sheet-migration.v1';
const base=new URL('./',location.href),image=s=>new URL(s.src,base).href;
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeURL=s=>/^https:\/\//.test(s)?s:'#';
let data,state={},orders={},view='inicio',month='',filter='all',search='',activePost,slide=0,summary='',summaryWeek=null,focusReturn,toastTimer,syncTimer;const SYNC_ENDPOINT=String(window.GAMA_PORTAL_SYNC?.endpoint||'').trim();
const sections=[['inicio','Meu espaço','home'],['aprovacoes','Aprovações','check'],['feed','Prévia do feed','grid'],['calendario','Calendário','calendar'],['biblioteca','Biblioteca','folder'],['direcao','Direção editorial','compass'],['resultados','Resultados','chart']];
const shapes={home:'<path d="m3 10 9-7 9 7v10h-6v-7H9v7H3Z"/>',check:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7 12 3 3 7-7"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',folder:'<path d="M3 7h7l2 2h9v11H3Z"/>',compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5Z"/>',chart:'<path d="M4 20V12M12 20V4M20 20V8"/>'};
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))||fallback;}catch{return fallback;}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{toast('O navegador não permitiu salvar. Compartilhe o resumo antes de fechar.');}}
state=read(KEY,{});orders=read(ORDER,{});
function toast(text){$('#toast').textContent=text;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,3500);}
function applyHistory(){
 for(const p of data.weeks.flatMap(w=>w.posts)){
  if(p.published||p.approved&&!state[p.id])state[p.id]={...decisionFor(state,p.id),status:'approved'};
 }
}
function reviewWeeks(){return data.weeks.map(w=>({...w,posts:w.posts.filter(p=>!p.published)})).filter(w=>w.posts.length)}
function posts(){return monthPosts(data,month);}
function stats(){const p=posts();return weekStats({posts:p},state);}
function nav(){const pending=stats().pending;$('#navigation').innerHTML=sections.map(([id,label,icon])=>`<a href="#${id}" class="nav-item ${view===id?'active':''}" ${view===id?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${shapes[icon]}</svg><span>${label}</span>${id==='aprovacoes'&&pending?`<b class="nav-badge">${pending}</b>`:''}</a>`).join('');}
function badge(p){if(p.published)return '<span class="badge" data-status="approved">Publicado</span>';const s=decisionFor(state,p.id).status;return `<span class="badge" data-status="${s}">${LABELS[s]}</span>`;}
function heading(title,description,eyebrow='',button=''){return `<section class="hero"><div>${eyebrow?`<p class="eyebrow">${eyebrow}</p>`:''}<h1>${title}</h1><p>${description}</p></div>${button}</section>`;}
function cover(p,cls=''){return p.slides[0]?`<img class="${cls}" src="${image(p.slides[0])}" alt="${escape(p.title)}${p.notice?' (material parcial)':''}" loading="lazy" width="1080" height="1350">`:'';}
function monthTitle(){return new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'));}
function statsHTML(){const s=stats();return `<section class="stats" aria-label="Resumo do mês"><a href="#aprovacoes?pending" class="stat"><div class="stat-head"><b>${s.pending}</b><span class="stat-icon" aria-hidden="true">☑</span></div><span>Aguardando sua revisão</span></a><a href="#aprovacoes?approved" class="stat"><div class="stat-head"><b>${posts().filter(p=>!p.published&&decisionFor(state,p.id).status==="approved").length}</b><span class="stat-icon" aria-hidden="true">✓</span></div><span>Aprovados a publicar</span></a><a href="#calendario" class="stat"><div class="stat-head"><b>${s.total}</b><span class="stat-icon" aria-hidden="true">▦</span></div><span>Conteúdos neste mês</span></a><a href="#aprovacoes?published" class="stat progress"><div class="stat-head"><b>${posts().filter(p=>p.published).length}</b><span class="stat-icon" aria-hidden="true">◷</span></div><span>Publicados</span></a></section>`;}
function miniGrid(list){return `<div class="mini-grid">${list.map(p=>`<button class="mini-post" type="button" data-post="${p.id}" aria-label="Revisar ${escape(p.title)}">${cover(p)}<small>${formatDate(p.date)}</small></button>`).join('')}</div>`;}
function queue(list){return list.map(p=>`<div class="queue-item">${cover(p)}<div><h3>${escape(p.title)}</h3><small>${formatDate(p.date)} · ${p.type==='card'?'Card':'Carrossel'}</small></div><button type="button" class="quiet" data-post="${p.id}">Revisar</button></div>`).join('')||'<p class="hint">Nenhuma revisão pendente neste mês.</p>';}
function dashboard(){const list=posts(),s=stats();return heading('Olá, <em>Gabriel.</em>','Seu conteúdo, suas decisões e os próximos passos em um só lugar.','SEU ESPAÇO NA LOSBUENOS','<a href="#aprovacoes" class="button primary">Revisar conteúdos</a>')+statsHTML()+`<div class="row-layout"><div><section class="panel"><div class="section-head"><h2>Seu feed em construção</h2><a href="#feed">Ver prévia completa</a></div>${miniGrid([...list].reverse().slice(0,6))}<p class="hint">${escape(monthTitle())} · Simulação dos materiais disponíveis. Confira os avisos de carrosséis incompletos antes de aprovar.</p></section><section class="panel"><div class="section-head"><h2>Fila de aprovação</h2><a href="#aprovacoes">Ver todas</a></div>${queue(list.filter(p=>decisionFor(state,p.id).status!=='approved'))}</section></div><div><section class="panel"><div class="section-head"><h2>Como está este mês</h2></div><div class="roadmap"><div><div class="roadmap-row"><span>Conteúdos do mês</span><b>${s.total}</b></div></div><div><div class="roadmap-row"><span>Decisões preenchidas</span><b>${s.reviewed} de ${s.total}</b></div><div class="track"><span style="width:${s.total?s.reviewed/s.total*100:0}%"></span></div></div><div class="roadmap-row"><span>Pedidos de ajuste</span><b>${s.changes}</b></div><div class="roadmap-row"><span>Sem aprovação</span><b>${s.rejected}</b></div></div><p class="hint">Publicados são os conteúdos que a agência confirmou no Instagram.</p></section><section class="panel focus-card"><p class="eyebrow">DIREÇÃO EDITORIAL</p><h3>Informação que chega com contexto.</h3><p>Notícias contábeis, reforma tributária e rotina da construção civil, com orientação prática para o empresário.</p><a class="quiet" href="#direcao">Conhecer a linha editorial</a></section>${weekButtons()}</div></div>`;}
function weekButtons(){return reviewWeeks().filter(w=>w.start.startsWith(month)).map(w=>`<section class="panel"><p class="eyebrow">FECHAR REVISÃO</p><h2 style="font-size:20px;font-weight:400;margin:0 0 8px">${escape(w.label)}</h2><p class="hint">${formatDate(w.start)} a ${formatDate(w.end)}</p><button class="button primary" data-summary="${w.id}">Revisar resumo da semana</button></section>`).join('');}
function tile(p){return `<article class="post-tile"><button class="tile-image" data-post="${p.id}" aria-label="Revisar ${escape(p.title)}">${cover(p)}${badge(p)}<span class="count">${p.type==='card'?'Card':`${p.slides.length} artes`}</span></button><div class="tile-copy"><small>${formatDate(p.date)} · ${p.type==='card'?'Feed':'Carrossel'}</small><h3>${escape(p.title)}</h3><div class="excerpt">${escape(p.caption)}</div>${p.notice?'<div class="missing">Material parcial · confira os detalhes</div>':''}<button class="quiet" data-post="${p.id}">${p.published?"Ver publicação":"Revisar publicação"}</button></div></article>`;}
function approvalGrid(){const list=posts().filter(p=>(filter==='all'||(filter==='published'?p.published:!p.published&&decisionFor(state,p.id).status===filter))&&(!search||[p.title,p.caption].join(' ').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))));return list.length?list.map(tile).join(''):'<div class="empty"><h2>Nenhum conteúdo neste filtro.</h2><p>Altere a busca ou selecione outra situação.</p></div>';}
function approvals(){return heading('Aprovações','Confira as artes e as legendas, registre sua decisão e detalhe os ajustes.','CONTEÚDO + SEU OLHAR')+`<div class="toolbar"><div class="filters" aria-label="Filtrar situação">${[['all','Todos'],['pending','Pendentes'],['changes','Com ajustes'],['approved','Aprovados a publicar'],['published','Publicados'],['rejected','Não aprovados']].map(([id,label])=>`<button data-filter="${id}" class="${filter===id?'active':''}" aria-pressed="${filter===id}">${label}</button>`).join('')}</div><input id="search" class="search" placeholder="Buscar conteúdo…" aria-label="Buscar conteúdo" value="${escape(search)}"></div><div class="post-grid" id="approvalGrid">${approvalGrid()}</div><div style="margin-top:28px">${weekButtons()}</div>`;}
function feed(){const list=visibleFeed(posts(),orders[month]);return heading('Prévia do feed','Veja o conjunto antes de decidir. Toque em uma arte para abrir sua revisão.','COMPOSIÇÃO DO PERFIL')+`<div class="feed-layout"><section class="phone" aria-label="Simulação visual do Instagram"><div class="phone-bar">gama_contabil</div><div class="ig-profile"><span class="ig-initial">G</span><div><h2>GAMA Contabilidade</h2><p>${list.length} conteúdos nesta prévia</p></div></div><div class="ig-bio">Contabilidade para a rotina do seu negócio.<br>Construção civil · Informação e planejamento.</div><div class="ig-tabs" aria-hidden="true">▦ ▤</div><div class="feed-grid">${list.map(p=>`<button class="feed-tile" data-post="${p.id}" aria-label="Revisar ${escape(p.title)}">${cover(p)}<span>${formatDate(p.date)}</span></button>`).join('')}</div><div class="feed-note">Simulação de feed. Não representa publicações já realizadas nem inclui todo o perfil.</div></section><div><section class="panel"><div class="section-head"><h2>Ordem visual</h2></div><p class="hint">A prévia começa pela publicação mais recente. Experimente outra ordem abaixo; as datas do calendário permanecem iguais.</p><div class="order-list">${list.map((p,i)=>`<div class="order-item">${cover(p)}<span>${escape(p.title)}</span><div class="order-controls"><button data-move="${p.id}" data-delta="-1" ${i===0?'disabled':''} aria-label="Mover ${escape(p.title)} para antes">Antes</button><button data-move="${p.id}" data-delta="1" ${i===list.length-1?'disabled':''} aria-label="Mover ${escape(p.title)} para depois">Depois</button></div></div>`).join('')}</div><button class="quiet" id="resetFeed" style="margin-top:18px">Restaurar ordem por data</button></section><div class="callout"><strong>Uma simulação, sem alterar a programação.</strong><br>A ordem fica salva neste navegador. Para pedir uma mudança na agenda, registre o comentário na publicação e envie o resumo.</div></div></div>`;}
function calendar(){const list=posts(),today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date());return heading('Calendário','As datas propostas e os conteúdos do mês, organizados para sua revisão.','AGENDA EDITORIAL')+`<section class="panel"><div class="month-nav"><h2>${escape(monthTitle())}</h2><span class="badge">${list.length} conteúdos</span></div><div class="weekday-grid">${['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(x=>`<div>${x}</div>`).join('')}</div><div class="month-grid">${monthCells(month).map(c=>`<div class="calendar-cell ${c.outside?'outside':''} ${c.iso===today?'today':''}"><span class="day-number">${c.day}</span>${list.filter(p=>p.date===c.iso).map(p=>`<button class="calendar-event" data-post="${p.id}" data-status="${decisionFor(state,p.id).status}" aria-label="${formatDate(p.date)}: ${escape(p.title)}"><strong>${p.type==='card'?'Card':'Carrossel'}</strong>${escape(p.title)}</button>`).join('')}</div>`).join('')}</div></section><section class="panel"><div class="section-head"><h2>Agenda do mês</h2></div><div class="agenda">${list.map(p=>`<div class="agenda-row"><span class="agenda-date">${p.date.slice(-2)}</span><div><h3>${escape(p.title)}</h3><small>${new Intl.DateTimeFormat('pt-BR',{weekday:'long',timeZone:'UTC'}).format(new Date(p.date+'T12:00:00Z'))} · ${LABELS[decisionFor(state,p.id).status]}</small></div><button class="button small" data-post="${p.id}">Revisar</button></div>`).join('')}</div></section>`;}
function library(){const approved=posts().filter(p=>decisionFor(state,p.id).status==='approved');return heading('Sua biblioteca','Artes aprovadas nesta revisão, reunidas para baixar. Os arquivos são servidos pelo próprio site.','MATERIAIS DA GAMA')+(approved.length?`<div class="library-grid">${approved.flatMap(p=>p.slides.map((s,i)=>`<article class="asset-card"><a href="${image(s)}" target="_blank" rel="noopener noreferrer"><img src="${image(s)}" alt="${escape(s.alt)}" loading="lazy" width="1080" height="1350"></a><div><h3>${escape(p.title)} · ${i+1}/${p.slides.length}</h3><a href="${image(s)}" download="GAMA-${p.date}-${i+1}.webp">Baixar arte</a></div></article>`)).join('')}</div><p class="hint">Arquivos WebP otimizados para visualização e compartilhamento. Não substituem os PNGs originais de produção. As decisões aprovadas são sincronizadas com a planilha da LosBuenos.</p>`:`<div class="empty"><h2>A biblioteca começa com sua aprovação.</h2><p>Assim que você aprovar um conteúdo, as artes disponíveis aparecem aqui para baixar. Ainda não há posts aprovados nesta revisão.</p><a href="#aprovacoes" class="button primary">Revisar conteúdos</a></div>`);}
function direction(){return heading('Direção editorial','As orientações já alinhadas para a comunicação da GAMA, reunidas em um lugar.','CLAREZA ANTES DA ARTE')+`<div class="strategy-grid"><article class="strategy-card"><small>CONTEÚDO</small><h2>Notícia com consequência prática.</h2><p>Reforma tributária, obrigações e novidades contábeis explicadas pelo que muda na rotina das empresas.</p></article><article class="strategy-card"><small>ESPECIALIDADE</small><h2>Construção civil no contexto certo.</h2><p>INSS de obra e a rotina de construtoras, engenheiros e arquitetos. Elementos de obra quando o assunto pede.</p></article><article class="strategy-card"><small>IDENTIDADE</small><h2>Contraste, ritmo e consistência.</h2><p>Alternância entre claro e escuro, tipografia da marca e composição que deixa o conteúdo respirar.</p></article></div><section class="panel" style="margin-top:24px"><h2 style="font-size:21px;font-weight:400">Como aprovar com clareza</h2><p class="hint">Confira a arte e a legenda. Para ajustes, indique a lâmina e o trecho. No fechamento, envie o resumo pelo WhatsApp para que a LosBuenos receba suas observações.</p><p class="hint">Não há aprovação automática por prazo. Um conteúdo só muda de situação quando você registra uma decisão. A aprovação também não publica o post no Instagram.</p></section>`;}
function results(){
const cards=items=>'<div class="gr-grid">'+items.map(([l,v,n])=>'<div class="gr-card"><small>'+l+'</small><strong>'+v+'</strong><small>'+n+'</small></div>').join('')+'</div>';
const bars=items=>items.map(([l,v])=>'<div class="gr-bar"><span>'+l+'</span><b>'+v.toLocaleString('pt-BR')+'%</b><div><i style="width:'+v*2+'%"></i></div></div>').join('');
return heading('Resultados','Desempenho digital · 01/01/2026 a 15/12/2026','DESEMPENHO')+`<style>
.gr-wrap{display:grid;gap:22px}.gr-panel,.gr-card{background:#181818;border:1px solid #ffffff20;border-radius:14px;padding:20px}.gr-panel h2{margin:0 0 8px}.gr-panel p{line-height:1.6}.gr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.gr-card{display:grid;gap:8px}.gr-card strong{color:#d4ad70;font-size:clamp(1.5rem,3vw,2.1rem);font-variant-numeric:tabular-nums}.gr-card small,.gr-note{color:#b9b6af;font-size:.8rem}.gr-split{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:16px}.gr-bar{display:grid;grid-template-columns:1fr auto;gap:6px;margin:12px 0;font-size:.85rem}.gr-bar>div{grid-column:1/-1;background:#333;height:8px;border-radius:8px;overflow:hidden}.gr-bar i{display:block;height:100%;background:linear-gradient(90deg,#8c6b3c,#d4ad70);border-radius:8px}.gr-rank a{display:grid;grid-template-columns:30px 1fr auto;gap:10px;padding:14px 0;border-bottom:1px solid #ffffff20;color:inherit;text-decoration:none}.gr-rank b,.gr-rank a:hover{color:#d4ad70}
</style><div class="gr-wrap">
<section class="gr-panel"><h2>Visão geral do Instagram</h2><p class="hint">Meta Business Suite</p>${cards([['Visualizações','18 mil','+48,1%'],['Alcance','23,6 mil','+1,6 mil%'],['Interações','1,3 mil','+505,8%'],['Cliques no link','245','+100%'],['Visitas ao perfil','755','+28,2%'],['Seguidores','110','+3,6 mil%']])}<p class="gr-note">Variações informadas pela Meta; período comparativo não detalhado no arquivo.</p></section>
<section class="gr-panel"><h2>Tráfego pago</h2><p class="hint">GAMA ADS</p>${cards([['Investimento','R$ 126,35','Total'],['Alcance','25.608','Pessoas alcançadas'],['Impressões','26.437','Frequência: 1,03'],['Cliques no link','248','CTR: 0,94%'],['CPC','R$ 0,51','Por clique no link'],['CPM','R$ 4,78','Por mil impressões']])}<p>O investimento gerou exposição e tráfego. Sem dados de leads ou vendas, não é possível calcular retorno financeiro.</p></section>
<div class="gr-split"><section class="gr-panel"><h2>Perfil do público</h2>${bars([['18–24',2],['25–34',30.3],['35–44',41.5],['45–54',19.5],['55–64',3.8],['65+',2.9]])}<p><strong>71,8%</strong> entre 25 e 44 anos. Homens: 52,8%; mulheres: 47,2%.</p></section><section class="gr-panel"><h2>Presença regional</h2>${bars([['Londrina',48.1],['Apucarana',11.4],['Cambé',4.8],['Curitiba',3.5],['Iepê',2.8],['São Paulo',2.1],['Arapongas',2.1],['Presidente Prudente',1.4],['Maringá',1.4],['Presidente Bernardes',1]])}<p><strong>64,3%</strong> em Londrina, Apucarana e Cambé.</p></section></div>
<section class="gr-panel"><h2>Desempenho editorial</h2><p>31 publicações no CSV: 28 próprias da GAMA e 3 de contas parceiras, apresentadas separadamente.</p>${cards([['Imagens','21','2.047 visualizações'],['Carrosséis','6','5.225 visualizações'],['Reels','1','114 visualizações']])}<h3>Top 5 de publicações próprias por visualizações</h3><div class="gr-rank">${[['IBS e CBS: atenção ao prazo','4.888','DecTmG2FgPD'],['Quem está por trás da GAMA?','312','DYnmn2ak8O_'],['Contabilidade especializada','223','DbGZPyek5eI'],['Como funciona a GAMA na prática?','134','DZcz7waE1Tf'],['Custo real da obra','121','Da3b3y-E8j-']].map(([t,v,u],i)=>'<a target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/p/'+u+'/"><b>0'+(i+1)+'</b><span>'+t+'</span><strong>'+v+'</strong></a>').join('')}</div><p class="gr-note">O destaque de IBS/CBS consta também no relatório de anúncios; não é resultado exclusivamente orgânico.</p></section>
<section class="gr-panel"><h2>Publicações colaborativas (Collabs)</h2><p class="hint">Networking, reconhecimento e parcerias institucionais · BNI Sublime e Quase Terapia</p>${cards([['Collabs','3','2 contas parceiras'],['Visualizações','3.038','Soma das publicações'],['Alcance acumulado','1.292','Não deduplicado'],['Interações','214','Curtidas, comentários, compartilhamentos e salvamentos']])}<h3 style="margin-top:24px">Desempenho por publicação</h3><div class="gr-rank">${[['07/12/2026','@bninprsublime','Gabriel: melhor pitch da semana','1.475','623','151','Dgqgl0SviKo'],['28/06/2026','@quaseterapia.cast','Reconhecimento aos parceiros do podcast','1.083','459','31','DaJbFpfGm2l'],['28/09/2026','@bninprsublime','Profissionais e conexões do BNI','480','210','32','Dd1Gc5BPI7l']].map(([date,account,title,views,reach,inter,url],i)=>'<a target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/p/'+url+'/"><b>0'+(i+1)+'</b><span><strong>'+title+'</strong><br><small class="gr-note">'+account+' · '+date+'<br>Alcance: '+reach+' · Interações: '+inter+'</small></span><strong>'+views+'<br><small class="gr-note">visualizações</small></strong></a>').join('')}</div><p>As publicações de contas parceiras representam 29,1% das 10.424 visualizações somadas das 31 publicações do CSV. O reconhecimento profissional e as parcerias institucionais contribuem para ampliar a exposição da marca.</p><p class="gr-note">Classificação adotada a pedido do cliente; o CSV identifica as contas de origem, mas não possui campo que confirme formalmente o status de colaboração. As métricas são das publicações exportadas, não exclusivamente da audiência da GAMA. Não somar ao painel consolidado da Meta.</p></section>
<section class="gr-panel"><h2>Direção estratégica</h2><div class="gr-split"><div><h3>Autoridade técnica</h3><p>Priorizar reforma tributária, prazos e impactos na construção civil.</p></div><div><h3>Presença regional</h3><p>Testar campanhas para construtoras em Londrina e região.</p></div><div><h3>Conversão</h3><p>Mensurar contatos qualificados, origem dos leads e reuniões comerciais.</p></div><div><h3>Formatos</h3><p>Testar Reels educativos e comparar com carrosséis em condições equivalentes.</p></div></div></section><section class="gr-panel"><h2>Fontes e metodologia</h2><p class="gr-note">Meta Business Suite, exportação de conteúdo, GAMA ADS e público atual. Não somar alcance ou cliques entre relatórios de escopos distintos. Não há separação completa entre orgânico e pago.</p></section></div>`+(Array.isArray(data.results)&&data.results.length?'<div class="library-grid">'+data.results.map(r=>'<article class="asset-card report-card"><div><small class="eyebrow">'+escape(r.period||'RELATÓRIO')+'</small><h3>'+escape(r.title||'Resultados')+'</h3><p class="hint">'+escape(r.description||'Relatório mensal validado pela LosBuenos.')+'</p><a href="'+safeURL(escape(r.url))+'" target="_blank" rel="noopener noreferrer">Abrir relatório</a></div></article>').join('')+'</div>':'');
}
function render(){nav();$('#view').innerHTML=({inicio:dashboard,aprovacoes:approvals,feed,calendario:calendar,biblioteca:library,direcao:direction,resultados:results}[view]||dashboard)();}
function navigate(){filter=location.hash.split("?")[1]||"all";search="";const name=location.hash.slice(1).split('?')[0];view=sections.some(s=>s[0]===name)?name:'inicio';closeMenu();render();window.scrollTo({top:0,behavior:'instant'});}
function closeMenu(){$('#sidebar').classList.remove('open');$('#backdrop').hidden=true;$('#menuToggle').setAttribute('aria-expanded','false');}
function currentWeek(id){return data.weeks.find(w=>w.posts.some(p=>p.id===id));}
function showPost(id){activePost=data.weeks.flatMap(w=>w.posts).find(p=>p.id===id);if(!activePost)return;slide=0;focusReturn=document.activeElement;postContent();$('#postDialog').showModal();}
function postContent(){const p=activePost,d=decisionFor(state,p.id),s=p.slides[slide];$('#postDialogDate').textContent=`${formatDate(p.date)} · ${p.type==='card'?'Card':'Carrossel'}`;$('#postDialogTitle').textContent=p.title;$('#postDialogContent').innerHTML=`<div class="post-detail"><div><div class="detail-media">${s?`<img src="${image(s)}" alt="${escape(s.alt)}">`:'<p>Arte ainda não disponível.</p>'}${p.slides.length>1?`<span class="slide-count">${slide+1} / ${p.slides.length}</span><button class="carousel-control prev" data-slide="-1" aria-label="Arte anterior" ${slide===0?'disabled':''}>‹</button><button class="carousel-control next" data-slide="1" aria-label="Próxima arte" ${slide===p.slides.length-1?'disabled':''}>›</button>`:''}</div>${s?`<p class="hint"><a href="${image(s)}" target="_blank" rel="noopener noreferrer">Abrir arte ampliada</a></p>`:''}${p.notice?`<div class="callout">${escape(p.notice)}</div>`:''}</div><div class="detail-copy"><h3>LEGENDA</h3><div class="detail-caption">${escape(p.caption)}</div><p class="cta">${escape(p.cta)}</p><p class="tags">${escape(p.hashtags)}</p><button class="button small" id="copyCaption">Copiar legenda</button>${p.sources.length?`<details class="hint" style="margin-top:15px"><summary>Fontes</summary>${p.sources.map((u,i)=>`<p><a href="${safeURL(escape(u))}" target="_blank" rel="noopener noreferrer">Fonte ${i+1}</a></p>`).join('')}</details>`:''}${p.editorialNote?`<div class="callout">${escape(p.editorialNote)}</div>`:''}</div></div><section class="decision"><h3>Como seguimos com este conteúdo?</h3><div class="decision-options">${[['approved','Aprovar'],['changes','Pedir ajuste'],['rejected','Não aprovar']].map(([s,l])=>`<button data-decision="${s}" aria-pressed="${d.status===s}">${l}</button>`).join('')}</div><label for="postComment">Seu comentário ${['changes','rejected'].includes(d.status)?'(descreva o ajuste ou motivo)':'(opcional)'}</label><textarea id="postComment" maxlength="1200" placeholder="Ex.: na lâmina 2, ajustar o título…">${escape(d.comment)}</textarea><div class="decision-footer"><span id="commentCount">${d.comment.length} / 1200</span><button class="quiet" id="clearDecision">Limpar decisão</button></div></section><div class="dialog-buttons"><button class="button secondary" data-close>Voltar</button><button class="button primary" data-summary="${currentWeek(p.id).id}">Revisar resumo da semana</button></div>`;if(p.published){
 const panel=$('#postDialogContent');
 panel.querySelector('.decision').innerHTML='<strong>Aprovado · Publicado no Instagram</strong>';
 panel.querySelector('[data-summary]').remove();
}attachSwipe();}
function attachSwipe(){const el=$('.detail-media');let x,y;el?.addEventListener('touchstart',e=>{x=e.changedTouches[0].clientX;y=e.changedTouches[0].clientY;},{passive:true});el?.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4){slide=Math.max(0,Math.min(activePost.slides.length-1,slide+(dx<0?1:-1)));postContent();}},{passive:true});}
function closeDialog(el){el.close();focusReturn?.focus();}
async function apiPost(payload){
  const res=await fetch(SYNC_ENDPOINT,{
    method:'POST',
    headers:{'Content-Type':'text/plain;charset=utf-8'},
    body:JSON.stringify(payload)
  });
  if(!res.ok)throw new Error('Falha ao contatar o serviço');
  const data=await res.json();
  if(!data?.ok)throw new Error(data?.error||'O serviço não confirmou a operação');
  return data;
}
function authToken(){return sessionStorage.getItem(AUTH_TOKEN_KEY)||'';}
function setAuthToken(token){token?sessionStorage.setItem(AUTH_TOKEN_KEY,token):sessionStorage.removeItem(AUTH_TOKEN_KEY);}
async function syncOneDecision(id,{quiet=false}={}){
  if(!SYNC_ENDPOINT||data.weeks.some(w=>w.posts.some(p=>p.id===id&&p.published)))return;
  const token=authToken();
  if(!token){if(!quiet)toast('Sessão expirada. Entre novamente para sincronizar.');return;}
  const decision=decisionFor(state,id);
  try{
    await apiPost({action:'saveDecisions',token,decisions:[{id,...decision}]});
    if(!quiet)toast('Decisão salva na planilha.');
  }catch(err){
    console.error(err);
    toast('A decisão ficou salva neste navegador, mas ainda não sincronizou com a planilha.');
  }
}
function scheduleDecisionSync(id){
  clearTimeout(syncTimer);
  syncTimer=setTimeout(()=>syncOneDecision(id,{quiet:true}),650);
}
async function migrateLocalDecisionsOnce(){
  if(localStorage.getItem(MIGRATION_KEY)==='done')return;
  const reviewed=Object.entries(state)
    .map(([id,value])=>({id,...decisionFor(state,id)}))
    .filter(item=>item.status!=='pending'&&reviewWeeks().some(w=>w.posts.some(p=>p.id===item.id)));
  if(!reviewed.length){
    localStorage.setItem(MIGRATION_KEY,'done');
    return;
  }
  const token=authToken();
  if(!token)return;
  try{
    await apiPost({action:'saveDecisions',token,decisions:reviewed});
    localStorage.setItem(MIGRATION_KEY,'done');
    toast('Aprovações anteriores sincronizadas com a planilha.');
  }catch(err){
    console.error(err);
  }
}
async function syncWeekDecisions(week){
  if(!SYNC_ENDPOINT)return {ok:false,mode:'local',error:'Sincronização ainda não configurada'};
  const token=authToken();
  if(!token)throw new Error('Sessão expirada. Entre novamente.');
  const decisions=week.posts.map(p=>({id:p.id,...decisionFor(state,p.id)}));
  return apiPost({action:'saveDecisions',token,decisions});
}
function showSummary(id){const w=reviewWeeks().find(w=>w.id===id);if(!w)return;summaryWeek=w;const needs=missingComments(w,state);if(needs.length){if($('#postDialog').open)$('#postDialog').close();showPost(needs[0].id);$('#postComment').focus();toast('Descreva o ajuste ou o motivo antes de enviar o resumo.');return;}if($('#postDialog').open)$('#postDialog').close();focusReturn=document.activeElement;summary=buildSummary(data,w,state);const s=weekStats(w,state);$('#summaryContent').innerHTML=`<p class="hint">${escape(w.label)} · ${formatDate(w.start)} a ${formatDate(w.end)}</p>${s.pending?`<div class="callout">${s.pending} ${s.pending===1?'conteúdo permanece pendente':'conteúdos permanecem pendentes'}. Isso também será informado.</div>`:''}`+w.posts.map(p=>{const d=decisionFor(state,p.id);return `<section class="summary-row"><h3>${formatDate(p.date)} · ${escape(p.title)}</h3>${badge(p)}${d.comment?`<p>${escape(d.comment)}</p>`:''}${p.notice?`<p>${escape(p.notice)}</p>`:''}</section>`;}).join('');$('#sendSummary').href=whatsappUrl(data.whatsapp,summary);$('#sendSummary').dataset.sync=SYNC_ENDPOINT?'sheet':'local';$('#summaryDialog').showModal();}
async function copy(text){try{await navigator.clipboard.writeText(text);toast('Copiado.');}catch{toast('A cópia não foi permitida pelo navegador. Selecione o texto para copiar.');}}
function setDecision(status){if(activePost?.published)return;
  const id=activePost.id;
  state[id]={...decisionFor(state,id),status};
  write(KEY,state);
  postContent();
  render();
  syncOneDecision(id);
}
function initEvents(){window.addEventListener('hashchange',navigate);window.addEventListener('storage',e=>{if(e.key===KEY){state=read(KEY,{});applyHistory();render();if($('#postDialog').open)postContent();}});$('#scope').addEventListener('change',e=>{month=e.target.value;render();});$('#menuToggle').addEventListener('click',()=>{const open=$('#sidebar').classList.toggle('open');$('#backdrop').hidden=!open;$('#menuToggle').setAttribute('aria-expanded',String(open));});$('#backdrop').addEventListener('click',closeMenu);$('#copySummary').addEventListener('click',()=>copy(summary));
  $('#sendSummary').addEventListener('click',async e=>{
    if(!SYNC_ENDPOINT){
      toast('Modo local: a sincronização com a planilha ainda não foi ativada.');
      return;
    }
    e.preventDefault();
    if(!summaryWeek)return;
    const href=$('#sendSummary').href;
    const popup=window.open('about:blank','_blank');
    try{
      $('#sendSummary').setAttribute('aria-busy','true');
      $('#sendSummary').textContent='Salvando na planilha…';
      const saved=await syncWeekDecisions(summaryWeek);
      toast('Decisões salvas na planilha. Abrindo WhatsApp…');
      if(popup)popup.location.href=href;else window.location.href=href;
    }catch(err){
      popup?.close();
      toast('Não foi possível salvar na planilha. O WhatsApp não foi aberto.');
      console.error(err);
    }finally{
      $('#sendSummary').removeAttribute('aria-busy');
      $('#sendSummary').textContent='Abrir WhatsApp';
    }
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
 document.addEventListener('click',e=>{const el=e.target.closest('button');if(!el)return;if(el.dataset.post)showPost(el.dataset.post);else if(el.dataset.filter){filter=el.dataset.filter;render();}else if(el.dataset.decision)setDecision(el.dataset.decision);else if(el.dataset.slide){slide=Math.max(0,Math.min(activePost.slides.length-1,slide+Number(el.dataset.slide)));postContent();}else if(el.dataset.summary)showSummary(el.dataset.summary);else if(el.dataset.move){const order=visibleFeed(posts(),orders[month]).map(p=>p.id);orders[month]=moveItem(order,el.dataset.move,Number(el.dataset.delta));write(ORDER,orders);render();}else if(el.id==='resetFeed'){delete orders[month];write(ORDER,orders);render();toast('Ordem por data restaurada.');}else if(el.id==='clearDecision'){const id=activePost.id;state[id]={status:'pending',comment:''};write(KEY,state);postContent();render();syncOneDecision(id);}else if(el.id==='copyCaption')copy(captionText(activePost));else if(el.hasAttribute('data-close'))closeDialog(el.closest('dialog'));});
 document.addEventListener('input',e=>{if(e.target.id==='postComment'){const id=activePost.id;state[id]={...decisionFor(state,id),comment:e.target.value.slice(0,1200)};write(KEY,state);$('#commentCount').textContent=`${e.target.value.length} / 1200`;scheduleDecisionSync(id);}else if(e.target.id==='search'){search=e.target.value;$('#approvalGrid').innerHTML=approvalGrid();}});
 for(const dialog of document.querySelectorAll('dialog')){dialog.addEventListener('close',render);dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog(dialog);}});}
}
function showAuth(message=''){
  const gate=$('#authGate');
  gate.hidden=false;
  document.body.classList.add('auth-locked');
  $('#authStatus').textContent=message;
}
function hideAuth(){
  const gate=$('#authGate');
  if(gate)gate.hidden=true;
  document.body.classList.remove('auth-locked');
}
let publishedIds,checkingPublication=false;
function applyPublications(ids){
 if(!Array.isArray(ids))return false;
 const current=new Set(ids);
 let changed=false;
 for(const p of data.weeks.flatMap(w=>w.posts)){
  if(Boolean(p.published)!==current.has(p.id)){p.published=current.has(p.id);changed=true;}
 }
 return changed;
}
async function checkPublications(){
 const token=authToken();
 if(checkingPublication||!token||document.hidden||!data?.weeks)return;
 checkingPublication=true;
 try{
  const result=await apiPost({action:'validateSession',token,includePublished:true});
  if(token===authToken()&&applyPublications(result.publishedIds)){
   applyHistory();render();
   if($('#postDialog').open)postContent();
  }
 }catch{}finally{checkingPublication=false;}
}
async function validateAuth(){
  const token=authToken();
  if(!token)return false;
  try{
    publishedIds=(await apiPost({action:'validateSession',token,includePublished:true})).publishedIds;
    return true;
  }catch{
    setAuthToken('');
    return false;
  }
}
async function boot(){
  if(!SYNC_ENDPOINT){
    showAuth('A autenticação está temporariamente indisponível. Tente novamente em instantes.');
    return;
  }
  showAuth('Validando acesso…');
  if(await validateAuth()){
    hideAuth();
    return load();
  }
  const loginURL=new URL('../',location.href);
  const section=location.hash.slice(1);
  if(sections.some(([id])=>id===section))loginURL.searchParams.set('section',section);
  location.replace(loginURL.href);
}
$('#authForm')?.addEventListener('submit',async e=>{
  e.preventDefault();
  if(!SYNC_ENDPOINT)return;
  const user=$('#authUser').value.trim();
  const password=$('#authPassword').value;
  const button=e.currentTarget.querySelector('button[type="submit"]');
  button.disabled=true;
  $('#authStatus').textContent='Validando acesso…';
  try{
    const result=await apiPost({action:'login',user,password});
    setAuthToken(result.token);
    $('#authPassword').value='';
    hideAuth();
    await load();
  }catch(err){
    $('#authStatus').textContent=err.message||'Não foi possível entrar.';
    $('#authPassword').select();
  }finally{
    button.disabled=false;
  }
});

async function load(){try{const res=await fetch(new URL('./data.json',location.href),{cache:'no-store'});if(!res.ok)throw Error('Dados indisponíveis');data=validateData(await res.json());applyPublications(publishedIds);applyHistory();
document.addEventListener('visibilitychange',checkPublications);
setInterval(checkPublications,60000);
if(!publishedIds)checkPublications();const months=[...new Set(data.weeks.map(w=>w.start.slice(0,7)))].sort().reverse();month=months[0]||'';$('#scope').innerHTML=months.map(m=>`<option value="${m}">${new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T12:00:00Z'))}</option>`).join('');initEvents();navigate();migrateLocalDecisionsOnce();}catch{$('#view').innerHTML='<section class="empty"><h2>Não foi possível carregar o espaço.</h2><p>Tente atualizar a página. Se o problema persistir, fale com a LosBuenos.</p></section>';}}
boot();

// Reuse the LosBuenos homepage effect only for precise pointers and full motion.
if (matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
  const effect = document.createElement('script');
  effect.src = new URL('../../../assets/js/dissolve.js', import.meta.url).href;
  document.head.append(effect);
}
