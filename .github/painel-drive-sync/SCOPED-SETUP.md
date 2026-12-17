# Caminho aprovado: leitura só das pastas editoriais

Não use a versão Importer.gs com consentimento de leitura no Drive pessoal. Para conectar sem dar essa permissão:

1. No projeto Google Cloud da LosBuenos, habilite a Google Drive API. Crie uma conta de serviço exclusiva, sem papéis IAM de administração, sem delegação de domínio e sem acesso a pastas por padrão.
2. Compartilhe só as pastas de produção editorial cadastradas com o e-mail da conta de serviço, como Leitor. Não compartilhe a raiz da conta nem pastas que misturem resultados, contratos ou outros documentos. Não habilite acesso público.
3. Instale ScopedImporter.gs e appsscript.scoped.json (como appsscript.json) no projeto separado. A única permissão delegada pelo Apps Script é requisição externa. Configure a identidade do leitor e sua credencial em armazenamento privado `DRIVE_READER_EMAIL` e `DRIVE_READER_KEY`, e as propriedades `DRIVE_SYNC_CLIENTS` e `SYNC_HMAC_KEY`. Nunca mande a chave em chat, commit, log ou front-end.
4. Faça primeiro o teste interno de contagem. Confirme que pastas fora da lista não são lidas e que a conta técnica não foi incluída em outros espaços. Valide a prévia autenticada no painel de teste antes de ativá-la em produção.
5. A prévia é só leitura. A liberação de um conteúdo exige validar o acesso do cliente ao criativo, conferir duplicatas e preservar comentários e aprovações. Essa etapa não é executada por este importador.

Teste offline: `node .github/painel-drive-sync/scoped-check.mjs`. Provisionamento e teste real pendentes de acesso ao Console do Google Cloud.
