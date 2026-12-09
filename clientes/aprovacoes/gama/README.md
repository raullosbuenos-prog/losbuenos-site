# Aprovação GAMA

Página estática do LosBuenos, em `/clientes/aprovacoes/gama/`. Sem alterações no restante do site.

## Uso

1. Selecione mês e semana; o calendário leva à publicação do dia.
2. Navegue pelas artes com setas ou gesto horizontal, abra a arte para ampliar, confira a legenda.
3. Marque Aprovar, Pedir ajuste ou Não aprovar. Ajustes e reprovações exigem comentário no fechamento.
4. Revise o resumo e abra o WhatsApp. O envio é manual no WhatsApp de quem está revisando, para Raul: +55 43 99959-0640.

Os rascunhos ficam no localStorage deste navegador; não são sincronizados entre aparelhos nem enviados em segundo plano. O link não tem login próprio; `noindex` evita indexação intencional, mas não é autenticação. Nenhum token ou credencial Google está no código.

## Materiais no Drive

`data.json` é o índice leve de títulos, legendas, datas, semanas e IDs. Conforme a correção do pedido de Raul, o Drive é apenas origem de importação. Cópias WebP otimizadas são publicadas em media/ e incorporadas no HTML por imagens servidas pelo próprio site. Gabriel não precisa de acesso nem login Google. As imagens são carregadas sob demanda. Não há pedido de mídia ao Drive no navegador e a página não altera permissões de compartilhamento.

Pasta raiz: https://drive.google.com/drive/folders/1NR1bkf4oUJU62FR6tkDsSI0uKQQZMY9o

A primeira importação contém dezembro/2026, Semana 2, lida pelo conector autenticado em 09/12/2026. Atualizar materiais recarrega o índice publicado. **Adicionar um arquivo ao Drive não atualiza este índice automaticamente nesta primeira versão.** Atualize `data.json` ou faça nova importação pelo conector. Nunca use URLs temporárias ou credenciais no índice.

## Organização e manutenção

- Uma semana por objeto de `weeks`, com `start`, `end`, `folderId`, `captionFileId` e `posts`.
- Preserve `post.id` entre atualizações para manter o rascunho. Se a arte/conteúdo mudar depois da aprovação, crie uma revisão com novo ID, para não herdar aprovação antiga.
- Um item em `slides` por arte, na ordem de leitura. `id` é o ID estável de origem e `src` aponta para o WebP local. Preserve a proporção ao otimizar; não troque artes por versões de outras conversas.
- Use `expectedSlides` e `notice` para sinalizar material incompleto; não crie slides substitutos.
- Legenda, CTA e hashtags não incluem o briefing interno; `editorialNote` separa observações da legenda pública.
- O histórico pode crescer: só a semana escolhida entra na tela e as imagens usam lazy loading. O JSON de metadados é pequeno; se houver muitos anos, pode ser dividido por mês. As cinco imagens iniciais ocupam aproximadamente 795 KiB, contra mais de 11 MiB dos PNGs originais.
- Preferir datas de LEGENDAS.txt às datas inconsistentes dos nomes das imagens. A legenda indica 09/12 para o eSocial; os nomes das três imagens indicam 08/12. O aviso está visível.

## Pendências detectadas na importação

- NFS-e: somente a capa no Drive para um carrossel previsto com 4 lâminas. O briefing de origem ainda menciona a implantação em 7/12; esta conversa já corrigiu para 8/12. A observação editorial aparece na revisão.
- eSocial: três lâminas de conteúdo e nenhuma capa na pasta. Ordem de leitura foi preservada: jornada, cadastro, mudanças de dezembro (independentemente dos sufixos inconsistentes).

## Verificação

`node --test tests/gama-approvals.test.mjs`

Testa decisões, comentários obrigatórios, pendências, codificação íntegra do resumo no WhatsApp, dados do Drive e legenda sem briefing.
