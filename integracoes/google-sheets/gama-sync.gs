/**
 * LosBuenos · GAMA Portal Sync
 *
 * Implantar como Google Apps Script Web App vinculado à conta LOSBUENOS.
 * Este arquivo NÃO contém senha, token ou credencial.
 *
 * A função aceita somente IDs de posts já existentes e grava exclusivamente:
 * P = Decisão do cliente
 * Q = Comentário do cliente
 * R = Data da decisão
 *
 * Segurança recomendada:
 * - manter o spreadsheetId fixo abaixo;
 * - futuramente exigir um token de sessão emitido por uma camada autenticada;
 * - não aceitar nome de aba, range ou coluna vindos do navegador.
 */

const SPREADSHEET_ID = '184M_Wf9mEUQ-rewRGAiXTtGyCh_e4l7pJSyYsw1uzX4';
const SHEET_NAME = 'GAMA Contabilidade';

const STATUS_MAP = {
  pending: 'Pendente',
  approved: 'Aprovado',
  changes: 'Pedir ajuste',
  rejected: 'Não aprovado'
};

function json_(payload, status) {
  const out = ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
  return out;
}

function doGet() {
  return json_({ok:true, service:'losbuenos-gama-sync', version:1});
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error('Payload ausente');
    }

    const body = JSON.parse(e.postData.contents);
    if (body.action !== 'saveDecisions') {
      throw new Error('Ação não permitida');
    }
    if (!Array.isArray(body.decisions) || !body.decisions.length) {
      throw new Error('Nenhuma decisão recebida');
    }
    if (body.decisions.length > 30) {
      throw new Error('Quantidade inválida');
    }

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) throw new Error('Aba não encontrada');

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) throw new Error('Planilha sem conteúdos');

    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues().flat();
    const rowById = new Map(ids.map((id, i) => [String(id).trim(), i + 2]));

    const now = new Date();
    const updated = [];

    body.decisions.forEach(item => {
      const id = String(item.id || '').trim();
      const status = String(item.status || '').trim();
      const comment = String(item.comment || '').slice(0, 1200);

      if (!id || !rowById.has(id)) throw new Error('ID de post inválido');
      if (!Object.prototype.hasOwnProperty.call(STATUS_MAP, status)) {
        throw new Error('Status inválido');
      }

      const row = rowById.get(id);

      // P:R somente. Nenhum range é recebido do cliente.
      sheet.getRange(row, 16, 1, 3).setValues([[
        STATUS_MAP[status],
        comment,
        now
      ]]);

      updated.push(id);
    });

    SpreadsheetApp.flush();

    return json_({
      ok: true,
      updated,
      savedAt: now.toISOString()
    });
  } catch (error) {
    return json_({
      ok: false,
      error: String(error && error.message ? error.message : error)
    });
  }
}
