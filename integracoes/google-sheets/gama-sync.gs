/**
 * LosBuenos · GAMA Portal Auth + Sheets Sync
 *
 * Implantar como Google Apps Script Web App.
 * Nenhuma credencial deve ficar neste arquivo ou no Git.
 *
 * Script Properties obrigatórias:
 * GAMA_PORTAL_USER
 * GAMA_PORTAL_PASSWORD_HASH
 * GAMA_PORTAL_SALT
 *
 * Gere o hash executando portalPasswordHash_('SUA-SENHA', 'SEU-SALT')
 * no editor do Apps Script e copie apenas o hash para Script Properties.
 */

const SPREADSHEET_ID = '184M_Wf9mEUQ-rewRGAiXTtGyCh_e4l7pJSyYsw1uzX4';
const SHEET_NAME = 'GAMA Contabilidade';
const SESSION_TTL_SECONDS = 21600; // 6 horas

const STATUS_MAP = {
  pending: 'Pendente',
  approved: 'Aprovado',
  changes: 'Pedir ajuste',
  rejected: 'Não aprovado'
};

function json_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function hex_(bytes) {
  return bytes.map(function(b) {
    const v = b < 0 ? b + 256 : b;
    return ('0' + v.toString(16)).slice(-2);
  }).join('');
}

function portalPasswordHash_(password, salt) {
  return hex_(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(salt) + ':' + String(password),
    Utilities.Charset.UTF_8
  ));
}

function props_() {
  const p = PropertiesService.getScriptProperties();
  const user = String(p.getProperty('GAMA_PORTAL_USER') || '').trim();
  const hash = String(p.getProperty('GAMA_PORTAL_PASSWORD_HASH') || '').trim();
  const salt = String(p.getProperty('GAMA_PORTAL_SALT') || '').trim();
  if (!user || !hash || !salt) throw new Error('Credenciais do portal não configuradas');
  return {user, hash, salt};
}

function sessionKey_(token) {
  return 'gama-session:' + String(token || '');
}

function requireSession_(token) {
  if (!token) throw new Error('Sessão ausente');
  const user = CacheService.getScriptCache().get(sessionKey_(token));
  if (!user) throw new Error('Sessão expirada');
  return user;
}

function login_(body) {
  const cfg = props_();
  const user = String(body.user || '').trim();
  const password = String(body.password || '');
  const candidate = portalPasswordHash_(password, cfg.salt);

  if (user !== cfg.user || candidate !== cfg.hash) {
    Utilities.sleep(450);
    throw new Error('Login ou senha inválidos');
  }

  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put(sessionKey_(token), user, SESSION_TTL_SECONDS);

  return {
    ok: true,
    token: token,
    expiresIn: SESSION_TTL_SECONDS
  };
}

function validateSession_(body) {
  const user = requireSession_(body.token);
  return {ok:true, user:user};
}

function logout_(body) {
  if (body.token) CacheService.getScriptCache().remove(sessionKey_(body.token));
  return {ok:true};
}

function saveDecisions_(body) {
  requireSession_(body.token);

  if (!Array.isArray(body.decisions) || !body.decisions.length) {
    throw new Error('Nenhuma decisão recebida');
  }
  if (body.decisions.length > 30) throw new Error('Quantidade inválida');

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('Aba não encontrada');

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) throw new Error('Planilha sem conteúdos');

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues().flat();
  const rowById = new Map(ids.map(function(id, i) {
    return [String(id).trim(), i + 2];
  }));

  const now = new Date();
  const updated = [];

  body.decisions.forEach(function(item) {
    const id = String(item.id || '').trim();
    const status = String(item.status || '').trim();
    const comment = String(item.comment || '').slice(0, 1200);

    if (!id || !rowById.has(id)) throw new Error('ID de post inválido');
    if (!Object.prototype.hasOwnProperty.call(STATUS_MAP, status)) {
      throw new Error('Status inválido');
    }

    const row = rowById.get(id);
    sheet.getRange(row, 16, 1, 3).setValues([[
      STATUS_MAP[status],
      comment,
      now
    ]]);
    updated.push(id);
  });

  SpreadsheetApp.flush();

  return {
    ok: true,
    updated: updated,
    savedAt: now.toISOString()
  };
}

function doGet() {
  return json_({ok:true, service:'losbuenos-gama-portal', version:2});
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) throw new Error('Payload ausente');
    const body = JSON.parse(e.postData.contents);
    const action = String(body.action || '');

    if (action === 'login') return json_(login_(body));
    if (action === 'validateSession') return json_(validateSession_(body));
    if (action === 'logout') return json_(logout_(body));
    if (action === 'saveDecisions') return json_(saveDecisions_(body));

    throw new Error('Ação não permitida');
  } catch (error) {
    return json_({
      ok: false,
      error: String(error && error.message ? error.message : error)
    });
  }
}
