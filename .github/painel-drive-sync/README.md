# Prévia de atualização de materiais do Drive

Branch de teste, não ativada no portal. A busca não publica, não escreve em Sheets, não muda a visibilidade no Drive e não lê o conteúdo dos criativos. A conta autorizada deve ter acesso às pastas editoriais; registre cada cliente em propriedades privadas como `[{ "id":"slug", "label":"Nome no Painel", "folder":"ID da pasta editorial" }]`. Cadastros não ficam neste repositório. O escopo da conta é de leitura; a aplicação não busca fora das pastas cadastradas.

1. Instalar Importer.gs e appsscript.json em um projeto independente e preencher as propriedades privadas DRIVE_SYNC_CLIENTS e SYNC_HMAC_KEY.
2. Autorizar no Google com a conta da agência. Testar duas pastas e conferir os resultados sem expor legendas no log. Só implantar depois de verificar a negação para chamadas sem assinatura.
3. Adicionar GatewayPreview.gs à implantação de teste do gateway do painel. Registrar LB_DRIVE_SYNC_URL e LB_DRIVE_SYNC_KEY em propriedades privadas. No dispatcher chamar lbAdminDrivePreview_() somente para a ação lbAdminDrivePreview, depois de validar a sessão interna. O arquivo do gateway em produção não deve ser substituído pela cópia histórica do repositório.
4. Testar login, prévia e separação de clientes antes de disponibilizar o botão. Este branch não muda a versão em produção.
5. A etapa de liberação não está implementada: precisa de confirmação de itens, deduplicação estável e verificação de que o cliente consegue abrir os criativos antes de acrescentar registros, preservando aprovações e comentários.

Formato reconhecido: pasta editorial / ano / mês numerado / Semana N. A busca verifica até três semanas dos meses atual e anterior. Arquivos de texto simples como Legenda.txt e PNG/JPEG/WebP/MP4 são reconhecidos quando há correspondência. Arquivos ou versões ambíguos ficam sinalizados para conferência.

Teste local: `node .github/painel-drive-sync/check.mjs`.
