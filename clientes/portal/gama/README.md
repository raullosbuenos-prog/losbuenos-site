# Espaço GAMA | piloto LosBuenos

Rota: `/clientes/portal/gama/`. A aprovação original em `/clientes/aprovacoes/gama/` permanece íntegra.

## Adaptação do material de referência

O ZIP enviado continha 10 arquivos TXT com capturas HTML de telas. Não incluía os CSS/JS referenciados, as imagens do fornecedor, o servidor, o banco de dados ou a implementação de autenticação. `Roteiros.txt` tinha o mesmo conteúdo de `Calendário.txt`.

A interface foi reimplementada com a identidade LosBuenos e os materiais reais da GAMA. Nenhum dado, token CSRF, e-mail de acesso, rota de publicação ou cookie do sistema de referência foi incorporado.

## Recursos funcionais

- Painel mensal com contagens reais de decisões, progresso da revisão e fila de aprovação.
- Aprovações com busca, filtros, prévia ampliada, navegação de carrossel, legenda, comentários e decisões.
- Resumo semanal via WhatsApp, com revisão antes de abrir a mensagem. Não envia mensagens automaticamente.
- Feed visual em três colunas, com ordenação experimental local e restauração da ordem por data. A simulação não muda as datas editoriais.
- Calendário mensal real, com células de dias vizinhos, agenda e acesso à revisão de cada publicação.
- Biblioteca de artes aprovadas no navegador. Download das cópias WebP otimizadas do site, sem exigir Drive.
- Direção editorial com alinhamentos já existentes e regras do fluxo; sem inventar plano estratégico completo.
- Resultados com estado vazio explícito: nenhum perfil Instagram está conectado e não há métricas importadas.
- Tema escuro fixo, fundo LosBuenos, partículas no desktop com movimento permitido, menu móvel, diálogos acessíveis e rascunho persistente.

## Dados e limites deste piloto

Reutiliza `../../aprovacoes/gama/data.json`, o modelo de decisão e as imagens locais já importadas. Compartilha a chave `los.aprovacoes.gama.v1` com a aprovação original, preservando as decisões desse navegador. Eventos `storage` mantêm as duas páginas coerentes quando abertas em abas diferentes.

Não existe backend ou autenticação. Não há login fictício, aprovação automática por prazo, agendamento, publicação no Instagram ou sincronização de decisões entre aparelhos. As opções do sistema de referência que dependem desses recursos não são simuladas como se fossem reais.

`noindex` não é controle de acesso. O endereço é um link de revisão sem autenticação. Comentários e decisões ficam somente no navegador, sendo compartilhados quando Gabriel envia o resumo pelo WhatsApp.

Os avisos de artes faltantes e datas inconsistentes da importação original continuam visíveis. A biblioteca só apresenta as artes existentes, e identifica o formato otimizado, sem afirmar que são arquivos finais PNG de produção.

## Testes

`node --test tests/gama-approvals.test.mjs tests/gama-portal.test.mjs`

Calendário, limites mensais, ordenação do feed, rascunhos, resumo, dados reais, caminhos locais e ausência de dependências privadas do fornecedor.
