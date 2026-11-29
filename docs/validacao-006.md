# Validação local da Missão 006 · 29/11/2026

Checkpoint de entrada em main: `0107f09`. O gate técnico passou para o ambiente local sintético. O escopo cobre o fluxo operacional de ofertas no Edge desktop. A conta real do fundador aguarda provisionamento privado.

## Investigação e correções

| Dimensão | Evidência e conclusão |
|---|---|
| Navegação | Após o cadastro, a rota `/?area=ofertas&id=<id da tarefa>` abriu o detalhe com o título sintético. |
| Persistência | A consulta por identificador ligou tarefa e oferta pelo campo offer_id, com estado registrada, versão 0 e autoria do analista. |
| Interface e automação | A árvore do Edge expôs um combobox com nome Ação e opção analisar. O seletor por texto exato da etiqueta retornou zero, o seletor por papel e nome retornou um. O teste passou a aguardar o detalhe e localizar o controle por papel e nome acessível. |
| Clique ao reabrir a oferta | Com foco na navegação e movimento reduzido, o pointerdown atingiu o link na fila. Ao perder o foco, a coluna automática recolheu de 245 para 82 px. O link passou de x=350 para x=187, enquanto o ponteiro permaneceu em x=461. O pointerup e o clique atingiram a célula TD. A URL permaneceu na fila e o revisor não abriu o detalhe. |
| Correção de layout | A coluna desktop reserva a largura expandida de 245 px. O menu conserva seu recolhimento, e a coluna compacta conserva 82 px nas telas menores. A primeira alternativa de 82 px no desktop resolveu o clique mas sobrepôs o título. A versão final passou pelo mesmo clique e pela verificação de sobreposição. |

## Matriz executada

| Área | Cobertura verificada | Resultado |
|---|---|---|
| Verificação estática | TypeScript, build Next de produção e ESLint 9 com sete regras de correção sobre app, lib, scripts, tests, proxy e configuração Next. ESLint usou o cache local e configuração em .local/lint. | Passou |
| Credenciais e HTTP | Sal único, senha inválida, comprimento mínimo, login, sessão, área protegida, origem recusada (403), logout e tentativa de reutilizar a sessão encerrada. | Passou |
| PostgreSQL e migrações | Migrações 1 e 2 aplicadas e reaplicadas, tabela migrations com exatamente duas versões. Repetição da mesma solicitação retornou a mesma tarefa. | Passou |
| Concorrência e permissões | Dois encaminhamentos concorrentes, um sucesso. Revisor impedido de cadastrar, autor impedido de revisar, analista impedido de aprovar, fundador impedido de pular etapas. | Passou |
| Edge, três contas sintéticas | Analista cadastrou, analisou e encaminhou. Revisor devolveu. Analista corrigiu e reencaminhou. Revisor enviou para aceite. Fundador aprovou. Login, saída, foco pelo teclado e abertura da tarefa pelo mouse exercitados. | Passou |
| Auditoria | Leitura SQL pela tarefa criada no navegador confirmou os oito eventos na sequência, seus papéis, vínculo com a oferta, estado aprovada e versão 7. A interface mostrou oito itens. | Passou |
| Visual | 10 estados × 3 resoluções (1920 × 1080, 1600 × 900 e 1366 × 768). Login, erro, painel vazio, registro, tarefa, análise, revisão, aceite, histórico e painel preenchido. Inspeção das imagens e verificações de largura e sobreposição. | Passou |

As 30 imagens originais e três pranchas estão em `.local/test-runs/run-NiZbyw/`. A fila manteve visíveis oferta, responsável e estado. O painel preenchido preservou título e indicadores com a navegação expandida. O histórico longo exigiu rolagem vertical. A última execução terminou com código 0, sem exceção de página, com o servidor e o PostgreSQL de teste encerrados.

A inspeção usou o Edge com movimento reduzido. Auditoria independente, comparação quadro a quadro com o vídeo de referência e medições de FPS, GPU e memória permanecem fora da cobertura desta rodada. Nenhum bloqueio P0/P1 identificado no fluxo testado. A próxima operação com identidade real é o provisionamento privado descrito em [Execução local](execucao-local.md).
