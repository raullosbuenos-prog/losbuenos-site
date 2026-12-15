# Portal MetLife Legends

Prévia escura, sem conexão a dados privados. Não está cadastrada no login central. Não oferece gravação de decisões. O resumo de novembro reaproveita apenas valores já expostos no relatório existente. Não inclui o total de 89, pois os arquivos usam rótulos de crescimento diferentes para os dois perfis. O relatório e a estratégia originais não são alterados.

## Atualizações

- Resultados: conferir período e fonte por perfil. Só somar medidas comparáveis, sem apresentar a soma como pessoas únicas.
- Planejamento: manter o link para o plano já compartilhado e adicionar ciclos apenas à medida que forem liberados.
- Aprovações e biblioteca: deixar no estado vazio até os arquivos chegarem e o acesso privado estar validado. Não incorporar pastas, arquivos internos ou dados brutos do Drive no HTML ou em JSON servido pelo GitHub Pages.
- Entrada única: manter `/clientes/portal/`. Antes de cadastrar a equipe, o serviço de autenticação deve devolver a identidade do cliente com base na sessão validada e autorizar cada leitura e atualização para esse cliente. O navegador não deve definir qual cliente está autorizado. Não reutilizar sessão, planilha ou endpoint de escrita da GAMA.
- Aceite de lançamento: validar direcionamento por conta, separação entre clientes, expiração de sessão e acesso direto aos arquivos sem login no domínio e na origem. Validar em ambiente de teste que a decisão fica registrada antes de apresentar sucesso; WhatsApp é opcional. Preservar links de relatório e estratégia já enviados.
