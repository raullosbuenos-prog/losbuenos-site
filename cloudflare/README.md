# Cloudflare · LosBuenos

## Worker: GAMA API proxy

Objetivo: eliminar o CORS entre o portal em `losbuenos.com.br` e o Google Apps Script, mantendo o Apps Script como backend de autenticação e sincronização com Sheets.

Arquivo:
- `workers/gama-api.js`

Configuração recomendada no Cloudflare:
1. Workers & Pages → Create → Worker.
2. Nome: `losbuenos-gama-api`.
3. Substituir o código pelo conteúdo de `workers/gama-api.js`.
4. Em Settings → Variables and Secrets, criar:
   - `APPS_SCRIPT_URL` = URL pública `/exec` do Apps Script.
5. Adicionar rota:
   - `losbuenos.com.br/api/gama*`
6. Depois de publicar o Worker, alterar `clientes/portal/gama/sync-config.js` para:
   - `endpoint: "/api/gama"`

O Worker:
- aceita apenas GET, POST e OPTIONS;
- limita o tamanho do payload;
- adiciona CORS apenas para `losbuenos.com.br` e `www.losbuenos.com.br`;
- não armazena senha;
- encaminha o payload ao Apps Script;
- devolve a resposta JSON para o portal;
- usa `Cache-Control: no-store`.

## Teste

Antes de ligar o portal ao Worker:
- abrir diretamente a URL do Apps Script `/exec`;
- ela deve retornar JSON com `ok: true` e `service: losbuenos-gama-portal`;
- se abrir tela de login Google ou erro de permissão, revisar a implantação do Apps Script para acesso público.

## Segurança

O Worker resolve CORS e cria um ponto único para a API. A proteção das rotas HTML deve ser feita separadamente com Cloudflare Access em:
- `/painel/*`
- `/clientes/*`
