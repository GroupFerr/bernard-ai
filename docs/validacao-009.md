# Missão 009 · Entrada comercial sintética

V9.0, 03/12/2026. A unidade implementa o primeiro recibo de notificação de pedido. O ADR 002 orienta a transação PostgreSQL. O ADR 008 mantém um programa e um relatório autorizado como próximo passo de conciliação.

## Contrato interno

O controlador local chama authorizeSyntheticDelivery com identidade confiável do operador, tarefa e corpo aprovado. Somente a função de entrega e o corpo atravessam a fronteira. O Guardian vincula os bytes autorizados a tarefa, identidade e ferramenta por até 60 segundos e consome a concessão no despacho. Uma nova entrega precisa de nova concessão. O banco confere papel fundador, autoria da oferta, fonte sintética e tarefa registrada. Este módulo é interno; expor a função emissora como webhook permitiria ao solicitante escolher a autoridade.

A entrada usa o tópico orders_v2, caminho /orders/ seguido de identificador decimal, aplicação fictícia 90001 e vendedor fictício 90002. Exige _id estável, attempts positivo e datas UTC canônicas com milissegundos. A documentação geral apresenta _id e o exemplo específico de pedidos também mostra um formato sem esse campo. O perfil sintético exige a chave e rejeita sua ausência. Antes de conectar uma conta, verificar a disponibilidade e estabilidade da identidade do evento e a autenticação da origem no contrato efetivo. [Notificações do Mercado Livre](https://developers.mercadolivre.com.br/pt_br/gerenciamento-de-vendas/produto-receba-notificacoes)

A migração 008 define unicidade por fonte e evento. Recibo e auditoria de criação são gravados na mesma transação. Reenvio legítimo admite mudança nos metadados de transporte. Divergência de tarefa, recurso ou demais campos de identidade resulta em rejeição. Para tarefa e ator existentes, recusas registram o motivo resumido sem armazenar o corpo. Identificadores de contexto inexistentes falham antes da escrita de auditoria vinculada a tarefa. O recibo informa a notificação recebida; valores de venda e comissões exigem outra fonte autorizada.

## Evidência reproduzível

Executar node scripts/test-local.mjs com o PostgreSQL portátil local. O roteiro cria uma base descartável, reaplica as migrações e executa tests/mercado-livre.test.mjs após criar as contas sintéticas. Na rodada V9.0, duas entregas concorrentes produziram created e duplicate, e novo reenvio também produziu duplicate. A consulta final encontrou um recibo, uma auditoria de criação e nove recusas auditadas. O roteiro terminou com código zero, incluindo recuperação da fila e HTTP local. As 15 regressões de autorização, transporte e fundamentação passaram, assim como TypeScript e lint. Logs locais em .local/v90.log e .local/v90-regression.log.

Próxima unidade proposta: conciliar um relatório sintético de uma única fonte com recibos autorizados. Verificar uma correspondência por pedido, uma divergência explícita e zero efeitos duplicados na reaplicação. Credenciais, callback público e operações externas dependem de autorização específica.

## V9.1 · Conciliação comercial sintética

O controlador interno authorizeSyntheticReport vincula o corpo autorizado ao operador e à tarefa pelo Guardian. O relatório é identificado por tarefa e id, usa BRL e uma competência mensal e admite até 100 pedidos distintos. Cada linha traz o pedido e os centavos devidos e pagos declarados pela fonte. A regra determinística compartilhada com Caio calcula valor conciliado, residual e excedente. Os montantes provêm exclusivamente do relatório. O recibo comprova a presença da notificação do pedido no escopo local.

O resultado é uma fotografia da importação, registrada em audit_events sob ml.report.applied.<id>. A evidência inclui hash do relatório normalizado, fonte, competência e linhas com identificador de recibo ou null para ausência. Para múltiplas notificações de um pedido, a consulta escolhe a primeira por received_at e desempata por id. O bloqueio transacional da tarefa serializa reaplicações. Mudança de ordem das linhas preserva o hash; conteúdo diferente sob a mesma identidade gera rejeição. A leitura restringe tarefa, fonte, vendedor, aplicação e tópico. Recusas no contexto conhecido produzem apenas auditoria.

No ensaio com PostgreSQL, o pedido 123 com dois recibos locais produziu uma correspondência, 90 centavos conciliados e 30 residuais. O pedido 999 tinha recibo apenas em outra tarefa e ficou sem correspondência. Duas aplicações concorrentes produziram applied e duplicate; a reaplicação com linhas invertidas também foi duplicate. Uma consulta confirmou um resultado persistido e quatro recusas auditadas (papel, corpo alterado, pedido repetido, conflito de competência). O roteiro scripts/test-local.mjs passou com recuperação após reinício e HTTP local. Passaram também as 15 regressões, TypeScript e lint. Evidências locais em .local/v91.log e .local/v91-regression.log.

A autenticação da origem externa e a chave estável de reenvio real continuam pendentes. Próxima unidade proposta: confrontar os critérios de encerramento da Missão 009 com as evidências do recibo e do relatório, apontando cada requisito obrigatório como comprovado ou pendente antes da decisão.

## V9.2 · Decisão final do Quality Gate 009

**Aprovado em 03/12/2026.** O critério original do mapa de dependências da Missão 009 é importar e reconciliar o relatório de uma fonte autorizada, preservando os recibos e evitando efeitos duplicados. A conferência sobre 532c6cc encontrou zero impedimentos obrigatórios no escopo local sintético. A V9.2 reutilizou os resultados anteriores e alterou apenas documentação.

| Requisito comprovado | Evidência identificável |
|---|---|
| Entrada autorizada e rastreável de uma fonte | V9.0, 45b58f6. O controlador confiável vincula o corpo à concessão Guardian. A migração 008 e a transação vinculam recibo, tarefa, fonte e auditoria. O perfil sintético dispensa segredos de contas reais. |
| Idempotência de evento | tests/mercado-livre.test.mjs e .local/v90.log. Entregas concorrentes e reenvio com nova tentativa resultaram em um recibo e um evento de criação. |
| Origem local, integridade e escopo | Mesmo teste V9.0. Nove recusas auditadas para solicitações inválidas ou incompatíveis. |
| Importação e conciliação determinística | V9.1, 532c6cc, mesmo teste e .local/v91.log. Pedido 123 com dois recibos gerou uma correspondência; o relatório declarou 120 centavos devidos e 90 pagos, resultando em 30 residuais. |
| Divergência rastreável e isolamento | Pedido 999 tinha recibo em outra tarefa. A linha persistida ficou sem vínculo; origem, competência e hash permitem identificar o relatório. |
| Idempotência, autorização e auditoria do relatório | Concorrência e linhas reordenadas deixaram um resultado persistido. Quatro recusas registradas no PostgreSQL, incluindo alteração de conteúdo e conflito de competência. |
| Preservação técnica | .local/v90-regression.log e .local/v91-regression.log registram 15/15 em cada rodada. Os registros das unidades documentam TypeScript, lint, recuperação da fila e HTTP local. |

A conexão comercial real depende de autorização específica, autenticação da origem externa e confirmação da chave estável de reenvio. A reserva presidencial vigente passa de 10% para 5% da janela de cinco horas.

**Missão 010 — primeira unidade proposta, sujeita à autorização presidencial.** Selecionar uma oferta e um canal orgânico para o piloto de 30 dias. Critério de abertura: uma ficha com evidência de elegibilidade, fonte, canal, responsável com mandato humano e regra de apuração de cancelamentos e custos para o fechamento. A aprovação da 009 encerra a integração sintética.
