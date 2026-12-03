# Missão 009 · Entrada comercial sintética

V9.0, 03/12/2026. A unidade implementa o primeiro recibo de notificação de pedido. O ADR 002 orienta a transação PostgreSQL. O ADR 008 mantém um programa e um relatório autorizado como próximo passo de conciliação.

## Contrato interno

O controlador local chama authorizeSyntheticDelivery com identidade confiável do operador, tarefa e corpo aprovado. Somente a função de entrega e o corpo atravessam a fronteira. O Guardian vincula os bytes autorizados a tarefa, identidade e ferramenta por até 60 segundos e consome a concessão no despacho. Uma nova entrega precisa de nova concessão. O banco confere papel fundador, autoria da oferta, fonte sintética e tarefa registrada. Este módulo é interno; expor a função emissora como webhook permitiria ao solicitante escolher a autoridade.

A entrada usa o tópico orders_v2, caminho /orders/ seguido de identificador decimal, aplicação fictícia 90001 e vendedor fictício 90002. Exige _id estável, attempts positivo e datas UTC canônicas com milissegundos. A documentação geral apresenta _id e o exemplo específico de pedidos também mostra um formato sem esse campo. O perfil sintético exige a chave e rejeita sua ausência. Antes de conectar uma conta, verificar a disponibilidade e estabilidade da identidade do evento e a autenticação da origem no contrato efetivo. [Notificações do Mercado Livre](https://developers.mercadolivre.com.br/pt_br/gerenciamento-de-vendas/produto-receba-notificacoes)

A migração 008 define unicidade por fonte e evento. Recibo e auditoria de criação são gravados na mesma transação. Reenvio legítimo admite mudança nos metadados de transporte. Divergência de tarefa, recurso ou demais campos de identidade resulta em rejeição. Para tarefa e ator existentes, recusas registram o motivo resumido sem armazenar o corpo. Identificadores de contexto inexistentes falham antes da escrita de auditoria vinculada a tarefa. O recibo informa a notificação recebida; valores de venda e comissões exigem outra fonte autorizada.

## Evidência reproduzível

Executar node scripts/test-local.mjs com o PostgreSQL portátil local. O roteiro cria uma base descartável, reaplica as migrações e executa tests/mercado-livre.test.mjs após criar as contas sintéticas. Na rodada V9.0, duas entregas concorrentes produziram created e duplicate, e novo reenvio também produziu duplicate. A consulta final encontrou um recibo, uma auditoria de criação e nove recusas auditadas. O roteiro terminou com código zero, incluindo recuperação da fila e HTTP local. As 15 regressões de autorização, transporte e fundamentação passaram, assim como TypeScript e lint. Logs locais em .local/v90.log e .local/v90-regression.log.

Próxima unidade proposta: conciliar um relatório sintético de uma única fonte com recibos autorizados. Verificar uma correspondência por pedido, uma divergência explícita e zero efeitos duplicados na reaplicação. Credenciais, callback público e operações externas dependem de autorização específica.
