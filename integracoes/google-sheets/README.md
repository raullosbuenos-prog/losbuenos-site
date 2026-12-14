# Integração Google Sheets · Portal GAMA

Esta integração persiste as decisões do portal GAMA na planilha **Área do Cliente - LosBuenos** antes de abrir o WhatsApp.

## Fluxo

Portal → autenticação server-side → Google Sheets → confirmação → WhatsApp

## Arquivo

- `gama-sync.gs`: Google Apps Script do endpoint.

## Implantação

1. Abra https://script.google.com/ usando a conta LosBuenos.
2. Crie um novo projeto: **LosBuenos · Portal GAMA**.
3. Cole o conteúdo de `gama-sync.gs` no arquivo `Code.gs`.
4. Em **Configurações do projeto → Propriedades do script**, crie:
   - `GAMA_PORTAL_USER`
   - `GAMA_PORTAL_PASSWORD_HASH`
   - `GAMA_PORTAL_SALT`
5. Para gerar o hash, no editor execute temporariamente:
   `portalPasswordHash_('SENHA_ESCOLHIDA','SALT_ALEATORIO')`
   e registre o resultado em `GAMA_PORTAL_PASSWORD_HASH`.
6. Não use telefone, CPF ou outro dado previsível como senha. Gere uma senha individual forte.
7. Implante como **Aplicativo da Web**:
   - Executar como: proprietário do script
   - Acesso: qualquer pessoa
8. Copie a URL `/exec`.
9. No repositório, edite `clientes/portal/gama/sync-config.js` e coloque apenas a URL do endpoint.
10. Nunca coloque usuário, senha, hash ou salt em `sync-config.js`.

Quando o endpoint estiver configurado, o portal:
- exige autenticação;
- armazena a sessão apenas em `sessionStorage`;
- salva P:R da planilha (decisão, comentário, data);
- abre o WhatsApp somente após confirmação do salvamento.

## Limite de segurança

O login acima protege as **ações e gravações**, porque a senha é validada no servidor. Porém os arquivos estáticos do GitHub Pages continuam acessíveis diretamente por URL.

Para proteção completa de `/clientes/*` e `/painel/*`, usar uma camada de borda como Cloudflare Access/Worker ou migrar essas rotas para hospedagem autenticada.

## Migração do domínio antigo

As decisões da versão anterior eram salvas apenas no `localStorage` do navegador em `raullosbuenos-prog.github.io`. O domínio `losbuenos.com.br` possui outro armazenamento. Portanto, decisões antigas que nunca foram enviadas para a planilha não existem no backend e não podem ser recuperadas automaticamente pelo portal novo.
