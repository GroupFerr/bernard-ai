# Missão 008 · Piloto local de ofertas sintéticas

## Operação

Em Rex Command, a sessão do fundador pode criar um piloto sintético, pausar ou liberar a capacidade de Lia, cancelar um item em fila e processar um item por vez. A sessão validada determina o emissor; o servidor escolhe mandato, tarefa, agente, ferramenta e orçamento. O único argumento permitido à ferramenta é um objeto vazio. Revisor e analista continuam com as alçadas do fluxo humano existente.

Para uma base existente, usar o ambiente local do proprietário do banco com a aplicação parada, executar `node scripts/migrate.mjs` e aplicar `db/runtime-grants.sql` pelo psql no mesmo banco. As migrações 003 e 004 são aditivas. A homologação utilizou exclusivamente clusters sintéticos. O roteiro de inicialização privada permanece em [execucao-local.md](execucao-local.md).

## Contratos e evidência

| Domínio | Implementação e cobertura |
|---|---|
| Despacho | O agente recebe uma função de pedido. Identidade, tarefa, emissor, validade e saldo vêm do controlador. A suíte adulterou esses campos e mediu zero chamadas antes da autorização válida. |
| Fila e mandato | PostgreSQL gera o identificador; task_id único, emissor, versão da tarefa, capacidade versionada, validade de uma hora e teto de uma chamada. Uma nova tentativa com a mesma chave de cadastro encontra o trabalho original. A data de emissão e a conclusão ficam preservadas. |
| Worker e recuperação | Um lock transacional global serializa os workers do piloto. A linha, a política e a tarefa são verificadas na transação. A operação é uma leitura local com resultado persistido na mesma transação. O encerramento do processo libera os locks. O teste parou e reiniciou o PostgreSQL entre dois processos Node, conservou a fila e a pausa, liberou uma chamada e confirmou que o reenvio não a renovou. Esse desenho é específico a trabalho curto, sem efeitos externos. |
| Contexto e memória | A entrada de trabalho fica local à execução. Uma única passagem da ficha COM-01, com seção e SHA-256 do trecho, fornece o contexto semântico. O caminho é fixo. O resultado registra proveniência, executor, versão, identificador da tarefa e exigência de revisão. O registro de execução e as alterações da política constituem memória episódica. A decisão empresarial continua no histórico humano do OS. |
| Router e maturidade | A regra de roteamento do piloto admite somente a tarefa sintética registrada, atribuída a COM-01, do próprio fundador. O diretório da sede mostra L0 para identidades cadastradas, L2 para Lia configurada e L3 quando a base contém execução determinística comprovada. O modelo não tem acesso a métodos de concessão ou ao banco. |
| Aprovação | A ferramenta não altera o estado da oferta. O fundador que criou a oferta sintética pode preparar e encaminhar a análise, um revisor humano distinto revisa e somente o fundador realiza o aceite final. O piloto não assume identidade humana. |
| Interrupção | A pausa da capacidade é persistente e auditada; cancelamento afeta apenas item pendente. Validade expirada ou mudança de versão bloqueia o trabalho. Uma execução curta já comprometida conserva sua evidência. |
| Provedor | O adaptador aceita um identificador de modelo configurado pelo operador e uma porta numérica de loopback. O pedido limita tokens e duração; a resposta tem teto de 16 KiB, modelo esperado, uma única proposta de até mil caracteres e nenhuma solicitação de ferramenta. O teste utilizou servidor HTTP sintético e rejeitou troca de modelo, comandos, respostas excessivas e redirects. |

## Reproduzir

1. Executar TypeScript, lint e build conforme a documentação local.
2. Para os testes de autoridade e transporte, executar `node --test tests/tool-authorization.test.mjs tests/task-guardian.test.mjs tests/mandate-controller.test.mjs tests/trusted-dispatch.test.mjs tests/local-provider.test.mjs`.
3. Executar a homologação Edge descrita em [execucao-local.md](execucao-local.md). O roteiro inclui migrações, SQL, reinício do cluster de testes, HTTP, fluxos humanos, painel e sede. Evidências da retomada em `.local/test-runs/run-bp1G7G` e `.local/test-runs/run-Wos8gD`.

## Dependência cognitiva

Em uma estação que já disponha de um servidor de inferência local autorizado, sob controle do operador e sem encaminhamento externo, configurar BAI_APPROVED_LOCAL_MODEL e BAI_LOCAL_MODEL_PORT e executar `node scripts/evaluate-local-model.mjs`. O avaliador usa um caso sintético, registra o modelo, a latência, os hashes do trecho e da proposta, e devolve a proposta para revisão. O avaliador é separado do worker e não promove identidades automaticamente.

Nesta execução não se identificou um servidor generativo autorizado: variáveis de configuração ausentes, portas locais 11434/1234/8080 fechadas e nenhum executável Ollama, llama-server ou lms encontrado no PATH consultado. Foram identificadas entradas de cache de ModernBERT e kompress; essas entradas não comprovam disponibilidade de um gerador de propostas homologado. Qualidade das respostas, aderência ao contexto, consumo real de inferência, habilitação cognitiva e aprovação L4/L5 permanecem sem evidência. A ativação das outras identidades, a política ampla de retenção de memória e a revisão independente também permanecem pendentes.

V8.8 · Matriz factual real, qwen3:4b via Ollama loopback. Primeira rodada 2/8. Com ausências e conflitos explicitados no contexto: 6/8. Sete dias e sua repetição, início isolado, fonte vazia, elegibilidade e conflito de duração passaram. Intervalos com referência no último dia e após o término falharam: o validador recusou o estado temporal. Temperatura 0, máximo 256 tokens, raciocínio desativado. Evidências locais .local/grounding-v88.jsonl e .local/grounding-v88-explicit.jsonl. Após descarregamento, zero modelos residentes. Doze testes unitários, TypeScript e lint direcionado aprovados. PostgreSQL, Edge e build não reexecutados. Lia L3; gate aberto. Próxima unidade: fornecer a relação civil derivada pelo controlador com proveniência de start/end/asOf e testar antes, dentro e após o intervalo, mantendo rejeição de divergências antes da fila.

**IDENTIFICAÇÃO** — Missão 008, V8.9, comparação temporal, 02/12/2026. Baseline 1269c6d.

**PROGRESSO** — pilot-grounding.ts fornece a classificação inclusiva com início, fim e referência. evaluate-grounding.mjs envia a comparação e os fatos normalizados. O validador recalcula as afirmações da fonte. Registros locais completos em Enterprise/.local/grounding-v89-run1.jsonl e grounding-v89-run2.jsonl. Primeira rodada 7/8: no conflito entre 3 e 5 dias o modelo escolheu 3; rejeição UNSUPPORTED_CLAIM:durationDays. Segunda rodada com claimValue explícito: 8/8, incluindo conflito, último dia vigente, dia posterior encerrado e duração sem datas indeterminada. Cada aceite exigiu igualdade de todos os campos e proposta permitida. Teste adicional em tests/pilot-grounding.test.mjs inclui dia intermediário bissexto, intervalo invertido e rejeição de data inválida. 13/13, TypeScript e lint direcionado aprovados. Descarregamento confirmado com zero modelos residentes.

**GOVERNANÇA** — Qwen3:4b gerou cada resposta; os fatos normalizados e a classificação são fornecidos pela aplicação. Amostra sintética limitada. Lia L3; Gate 008 aberto. Na consulta inicial restavam 31% na janela de cinco horas e 89% na semanal. Referência normativa integral em Downloads/BERNARDOAI_V8.9_Dante_Penegui_Prompt_Consolidado.txt, SHA-256 9A711B79EC3EA68ACD2F530756E0E391F7AB787B0EEE6683FBCB512F9E26AEE2. Dante Penegui mantém SEC-01 e independência funcional; habilitação futura.

**CONTINUIDADE** — Integrar o contrato factual ao piloto autorizado em lib/pilot.ts. Demonstrar em PostgreSQL consumo único, proveniência, registro de rejeição e revisão humana antes de validar Enterprise OS, Headquarters e aceite exclusivo do fundador.

V8.10 · 02/12/2026 · main, base 74dc987. Integração local passou na primeira rodada (.local/v810-test.log): modelo real review, fixture inválida blocked, calls=1 em ambos após reenvio, tarefa registrada e apenas evento registrar. 13 testes anteriores, TypeScript e lint passaram. Segunda rodada após ajuste de cancelamento registrada em .local/v810-final.log; verificar o término, descarregar modelo, conferir diff e versionar. Lia L3, Gate aberto. Telemetria: 21% iniciais e 4% na última consulta de cinco horas, abaixo da reserva. Alterações preservadas sem commit de conclusão.
Fechamento V8.10: segunda rodada confirmada por leitura do log, incluindo integração PostgreSQL, reinício, HTTP e parada do cluster. Zero modelos residentes confirmados. Próxima unidade: revisão humana e integração das propostas generativas no Enterprise OS e Headquarters. Lia L3.

**IDENTIFICAÇÃO** — Missão 008, V8.11, Enterprise OS e Headquarters, 02/12/2026, main. Base eac8f11.

**PROGRESSO** — Monitor compartilhado, detalhe da oferta e diretório distinguem modo e estado persistidos. workflow.ts bloqueia avanço de proposta generativa sem validação. Registro generativo disponível no OS ao fundador com modelo configurado. Rodada completa run-4rMPEC em .local/v811-confirmado.log: proposta real com 7 dias e situação temporal indeterminada; fixture divergente rejeitada. Edge conferiu após recarga revisão pendente, revisão efetuada e aceite em OS e sede. SQL confirmou quatro transições humanas após o registro da válida e apenas o registro da bloqueada, uma chamada por mandato. Seis capturas generativas. Testes de autorização e fundamentação 13/13, integração generativa, piloto determinístico, cinco migrações reaplicadas, recuperação após reinício, HTTP, TypeScript, lint e build aprovados.

**GOVERNANÇA** — Identidade COM-01 sem conta humana no ambiente sintético; tentativa de login recusada. Analista e revisor sem ação de aceite. Aceite pela conta sintética do fundador. Duas rodadas anteriores interrompidas na automação de logout; roteiro final retornou ao OS e aguardou a tela de login. Saldo de cinco horas 97% inicialmente, 50% na consulta de encerramento. Modelo descarregado, zero residentes. Lia L3, Gate 008 aberto.

**CONTINUIDADE** — Conferir individualmente os critérios originais de L4 contra validacao-008.md, o histórico de auditoria, os testes Guardian e as capturas da rodada. Identificar testes de falha, cancelamento e demais evidências ainda pendentes antes de alterar maturidade. Ratificação SEC-01 preservada para habilitação posterior.

## Qualificação individual de Lia · V8.12

Matriz do §8 do V8.9 consolidado. Escopo da qualificação: COM-01, pesquisa de ofertas sintéticas, execução local sob demanda. As linhas de V8.9 a V8.11 reutilizam evidências históricas verificadas. Os arquivos de execução citados estão em Enterprise/.local.

| Requisito | Classificação | Evidência e conclusão |
|---|---|---|
| Inferência generativa real | Comprovado | v811-confirmado.log, local-real: qwen3:4b, mandato 60bd6d72-1e28-4341-a6db-4ca95b958927, uma chamada. |
| Contexto autorizado | Comprovado | pilotContext restringe identidade e capacidade; pilot.test.mjs verifica exclusões. A linha local-real registra SHA-256 do extrato COM-01 e o ID da oferta. |
| Fidelidade factual | Comprovado | grounding-v89-run2.jsonl: 8/8 nos dados sintéticos, incluindo ausência, conflito e limites de vigência. Escopo restrito aos campos e casos avaliados. |
| Validação externa | Comprovado | pilot-grounding.test.mjs e validateGrounding comparam as afirmações com a fonte e a comparação temporal calculada pelo controlador. |
| Propostas inválidas | Comprovado | v811-confirmado.log, invalid-fixture: estado blocked, factual_rejection, tarefa registrada e uma chamada. O modelo real foi exercitado separadamente no caso válido. |
| PostgreSQL | Comprovado | generative-pilot.test.mjs: reenvio preservou mandato e orçamento, consultas conferiram fatos, versão, modo e revisão. |
| Enterprise OS | Comprovado | run-4rMPEC/generativa-revisao-os.png, generativa-revisada-os.png e generativa-aceita-os.png; recarga e comparação SQL. |
| Headquarters | Comprovado | Mesmas três etapas em run-4rMPEC/generativa-*-hq.png; o caso rejeitado permaneceu bloqueado. |
| Guardian | Comprovado | Testes tool-authorization, task-guardian, mandate-controller e trusted-dispatch registrados em V8.11: negação antes da ferramenta, validade, escopo, uso único e saldo. Cancelamento do mandato em fila em pilot.test.mjs. V8.12 também confirmou fechamento da conexão por cancelamento e expiração com transporte local controlado. |
| Revisão humana | Comprovado | run-4rMPEC: conta sintética de revisor distinta do autor registrou revisar antes do aceite. |
| Aceite exclusivo do fundador | Comprovado | generative-edge.mjs confrontou a interface com a sequência SQL: aprovar pela conta sintética do fundador. COM-01 sem conta humana; analista e revisor sem ação de aceite. |
| Rastreabilidade | Comprovado | v811-confirmado.log vincula executor, mandato, fatos, oferta c5499ec6-2c1a-4257-a119-8aa11ab2b17a, versão 0, modelo e auditoria humana. |
| Regressões pertinentes | Comprovado | V8.11 preservou o fluxo determinístico, os controles técnicos, migrações e teste Edge. Nesta unidade, consulta SQL cobre o nível exclusivo de COM-01 e as duas telas leem o cadastro workforce. |

**IDENTIFICAÇÃO** — Missão 008, V8.12, 02/12/2026, main, base 859d7bf.

**PROGRESSO** — Lia (COM-01) promovida a L4, inteligência generativa validada no piloto local de ofertas. Todos os 13 requisitos do §8 classificados como comprovados na matriz acima. Migração 006 aplicada e reaplicada em banco de teste. SQL verificou COM-01 como único cadastro qualificado. A rodada run-rC9R8w confirmou a classificação no OS e na sede pelo Edge, além de HTTP e reinício de PostgreSQL. TypeScript, lint, build e testes de transporte aprovados. Evidência: .local/v812-qualificacao.log.

**GOVERNANÇA** — Qualificação registrada em workforce. Revisão e aceite exercitados com contas sintéticas; a promoção não autoriza novas ferramentas ou operação comercial. Gate 008 aberto. Janela de cinco horas: 45% iniciais, 30% na consulta de encerramento.

**CONTINUIDADE** — Próxima unidade do §9: conferir a infraestrutura cognitiva compartilhada e a engenharia de contexto antes da memória governada. Partir de pilot-context.ts, pilot-grounding.ts e local-provider.ts. Demonstrar reutilização do provedor autorizado e isolamento de fonte, identidade e capacidade; contexto fora do mandato deve ser negado antes da inferência.

**IDENTIFICAÇÃO** — Missão 008, V8.13, infraestrutura cognitiva compartilhada, 02/12/2026. Branch main, base 90be89e.

**PROGRESSO** — lib/shared-evaluation.ts reutiliza o controlador de mandatos e o provedor local. tests/shared-evaluation.test.mjs validou a mesma instância de qwen3:4b com Lia (COM-01, offer.inspect.v1) e Nilo (REV-01, review.inspect.synthetic, somente ensaio). Duas chamadas sequenciais, uma por tarefa. As entradas continham exclusivamente o extrato autorizado da respectiva ficha. Seis solicitações inválidas antes da primeira inferência, duas vinculações de mandato recusadas e dois reenvios após consumo produziram zero chamadas adicionais. O log .local/v813-compartilhado.log conserva identidade, tarefa, mandato, capacidade, fonte, hashes, modelo e saldo final de cada execução. 15 testes passaram, TypeScript e lint direcionado aprovados. Para reproduzir: com o Ollama em loopback, definir BAI_SHARED_EVALUATION=1 e BAI_LOCAL_MODEL_PORT=11457 e executar node --test tests/shared-evaluation.test.mjs; descarregar o modelo após o ensaio.

**GOVERNANÇA** — Uso de Nilo exclusivamente consultivo em dados sintéticos. A validação cobre entradas no transporte e isolamento lógico por tarefa na instância do controlador. Orçamento do ensaio em memória; persistência PostgreSQL prévia pertence ao piloto operacional de Lia. Nilo não recebeu autoridade de revisão humana. Lia permanece L4, Gate 008 aberto. Descarregamento confirmado (zero modelos residentes). Janela de cinco horas com 25% inicialmente e 17% na consulta de encerramento.

**CONTINUIDADE** — Próxima unidade: governança da memória de agentes. Partir da proveniência das fontes, dos mandatos e das evidências persistidas da Missão 008. Comprovar leitura e escrita somente no escopo autorizado e rejeitar recuperação transversal entre tarefas antes de entregar conteúdo ao provedor.

**IDENTIFICAÇÃO** — Missão 008, V8.14, 03/12/2026, main, base 1482b34.

**PROGRESSO** — Memória operacional implementada em lib/operational-memory.ts e usada pelo worker de lib/pilot.ts. O PostgreSQL grava os fatos e a origem em pilot_jobs.evidence junto com o consumo do mandato. Após o commit, o worker recupera os fatos em uma nova transação para montar o contexto e validar a resposta. Sem migração de esquema. tests/operational-memory.test.mjs cobre gravação, leitura, tentativa de sobrescrita, origem divergente, cancelamento e incompatibilidades de identidade, tarefa, mandato, emissor, capacidade e versão. Em teste de invalidação entre transações, o contador HTTP permaneceu em 1 (uma chamada anterior autorizada, zero adicionais); o PostgreSQL registrou blocked/memory_denied, calls=1 e result nulo. Log .local/v814-memory-final.log: teste de memória, fluxo SQL, piloto, reinício e HTTP aprovados. Quinze testes de regressão unitários aprovados, incluindo isolamento da V8.13 com transporte instrumentado. TypeScript e lint direcionado aprovados.

**GOVERNANÇA** — Escopo operacional: memória dos fatos da oferta sintética no mandato generativo existente de Lia. Conteúdo fornecido pelo worker confiável; sem acesso direto do agente ao banco. Testes locais com provedor HTTP instrumentado. A prova de modelo real compartilhado continua no V8.13; Lia L4. Gate 008 aberto. Prioridade V1.0 e marco de publicação privada registrados nas diretrizes presidenciais. Cinco horas: 99% iniciais e 84% na consulta de encerramento.

**CONTINUIDADE** — Próxima unidade essencial: Rex Intelligence Core. Demonstrar com tarefa sintética que Rex produz uma recomendação usando somente contexto autorizado e que uma tentativa de acessar memória de outro mandato gera zero entregas ao provedor. Busca vetorial, sumarização histórica e memória entre sessões podem aguardar demanda comprovada.

**IDENTIFICAÇÃO** — Missão 008, protocolo V8.15, Rex Intelligence Core, 03/12/2026, main, base de6bf5e.

**PROGRESSO** — Rex recebe mandato próprio para examinar uma oferta sintética, com fonte da oferta e extrato do artigo 6 de REX_TASK_ROUTER_SPEC.md registrado por nome, seção e SHA-256. O worker reutiliza Guardian, a reserva de uma chamada, a memória PostgreSQL e a validação factual de Lia. Qwen3:4b recomendou solicitar evidências: duração de sete dias, sem datas ou vigência comprovada. Após autorização do perfil fundador, a fila recebe mandato distinto para COM-01. A transação vincula a recomendação, a pesquisa e o evento humano delegar. Duas autorizações simultâneas produziram um só mandato. Teste negativo mediu zero chamadas ao provedor ao solicitar memória do mandato de Lia a partir de Rex. Testes recusaram encaminhamento antecipado e por analista. Evidências integrais em .local/v815-rex.log e .local/v815-edge.log. Na rodada run-zmYPxU, Edge e PostgreSQL confirmaram a recomendação e o encaminhamento: Rex consumiu 1 chamada, Lia entrou na fila com 0 consumidas. Sete migrações reaplicadas; passaram 15 regressões unitárias, integrações, recuperação após reinício, HTTP, Edge, TypeScript, lint e build.

**GOVERNANÇA** — O modelo propõe uma decisão estruturada; o controlador valida os fatos. O fundador autoriza a pesquisa; o destino é determinado pela competência institucional existente. A proposta não aprova a oferta. Alcance demonstrado: Rex produz recomendação consultiva e coordena pesquisa sintética pelo fluxo autorizado. Sem promoção formal para Rex; Lia permanece L4. Quality Gate 008 aberto. Após descarregamento: zero modelos residentes. Cinco horas: 78% iniciais, 41% na consulta de encerramento.

**CONTINUIDADE** — Habilitação progressiva por competência. Começar pela avaliação individual de uma identidade com contrato institucional e fontes já documentados: provar uma entrega permitida, rejeição fora do mandato antes da inferência, orçamento e revisão rastreáveis. Registrar os resultados por identidade antes de confrontar a matriz da equipe com os requisitos restantes do Gate 008.
