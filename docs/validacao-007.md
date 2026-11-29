# Validação da sede no Edge · 29/11/2026

## Memória e custo da navegação

Edge headless de produção, 1366 × 768, movimento reduzido, dados sintéticos. A mesma aba retornou por navegação interna ao OS após cada percurso de 47 níveis. Antes da entrada, espera de 1,5 s; após a saída, 2 s de espera natural, seguidos de coleta diagnóstica no CDP. O ciclo 0 é aquecimento. Cada rodada registra as amostras em .local/test-runs/<rodada>/hq-performance.json. MB decimais. O pico é a maior amostra, não o máximo contínuo.

| Rodada/ciclo | OS MB | Pico MB | Saída MB | +2 s MB | Pós-GC MB | Montagem ms | Percurso ms | Thread principal ms¹ | rAF p95 ms² |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Antes 0 | 9,77 | 38,81 | 38,80 | 38,81 | 8,39 | 342,95 | 603,45 | 350,33 | 16,70 |
| Antes 1 | 8,42 | 34,19 | 34,18 | 34,19 | 8,63 | 62,60 | 574,06 | 338,01 | 16,80 |
| Antes 2 | 8,66 | 34,87 | 34,86 | 34,87 | 8,83 | 75,12 | 581,78 | 335,58 | 16,70 |
| Antes 3 | 8,85 | 35,39 | 35,38 | 35,39 | 8,99 | 61,72 | 576,52 | 331,39 | 16,80 |
| Antes 4 | 9,01 | 35,29 | 35,28 | 35,29 | 9,19 | 74,51 | 576,62 | 334,46 | 16,80 |
| Antes 5 | 9,21 | 34,94 | 34,93 | 34,94 | 9,23 | 72,58 | 565,64 | 332,13 | 16,70 |
| Depois 0 | 9,87 | 21,66 | 21,14 | 21,15 | 8,37 | 311,93 | 586,65 | 328,25 | 16,70 |
| Depois 1 | 8,40 | 17,03 | 13,54 | 13,59 | 8,64 | 79,79 | 562,80 | 326,23 | 16,80 |
| Depois 2 | 8,66 | 15,23 | 14,04 | 14,08 | 8,84 | 67,91 | 576,85 | 324,00 | 16,70 |
| Depois 3 | 8,86 | 18,02 | 17,97 | 18,02 | 8,98 | 77,74 | 565,77 | 320,25 | 16,80 |
| Depois 4 | 9,01 | 17,73 | 12,21 | 12,26 | 9,18 | 51,67 | 563,38 | 317,79 | 16,80 |
| Depois 5 | 9,20 | 17,97 | 12,39 | 12,44 | 9,23 | 67,63 | 552,22 | 311,07 | 16,80 |
| Estendido 0 | 9,82 | 21,12 | 21,11 | 21,12 | 8,37 | 340,13 | 587,66 | 324,34 | 16,70 |
| Estendido 1 | 8,26 | 17,32 | 12,06 | 12,11 | 8,51 | 77,73 | 613,48 | 344,82 | 16,80 |
| Estendido 2 | 8,41 | 16,06 | 15,71 | 15,75 | 8,57 | 66,38 | 635,41 | 357,66 | 16,70 |
| Estendido 3 | 8,46 | 17,45 | 11,61 | 11,66 | 8,69 | 80,59 | 618,04 | 335,86 | 16,70 |
| Estendido 4 | 8,58 | 17,79 | 11,90 | 11,95 | 8,81 | 68,74 | 606,09 | 340,73 | 16,80 |
| Estendido 5 | 8,70 | 18,94 | 13,53 | 13,58 | 8,82 | 80,49 | 612,36 | 345,86 | 16,80 |
| Estendido 6 | 8,70 | 17,38 | 17,21 | 17,26 | 8,88 | 62,87 | 627,21 | 358,30 | 16,80 |
| Estendido 7 | 8,76 | 17,52 | 17,34 | 17,39 | 8,90 | 75,93 | 607,37 | 347,23 | 16,80 |
| Estendido 8 | 8,78 | 17,91 | 17,71 | 17,76 | 9,14 | 49,16 | 630,59 | 354,56 | 16,80 |
| Estendido 9 | 9,01 | 19,97 | 19,97 | 13,32 | 9,18 | 62,89 | 644,64 | 352,01 | 16,80 |
| Estendido 10 | 9,05 | 18,09 | 18,05 | 18,09 | 9,22 | 65,64 | 647,72 | 352,42 | 16,80 |
| Estendido 11 | 9,07 | 17,59 | 12,31 | 12,33 | 9,19 | 65,03 | 625,23 | 344,48 | 16,80 |
| Estendido 12 | 9,06 | 18,91 | 18,90 | 18,91 | 9,24 | 63,27 | 594,56 | 345,76 | 16,70 |
| Estendido 13 | 9,08 | 17,42 | 17,00 | 17,01 | 9,22 | 70,73 | 605,05 | 345,62 | 16,80 |
| Estendido 14 | 9,09 | 16,10 | 16,09 | 16,10 | 9,23 | 60,49 | 693,34 | 364,42 | 16,80 |
| Estendido 15 | 9,07 | 15,90 | 15,13 | 15,15 | 9,23 | 62,80 | 727,96 | 414,35 | 16,70 |

¹ Delta de TaskDuration da aba. Inclui o custo de instrumentação. ² Intervalo de callbacks durante interação, distinto da apresentação física de quadros. Heap reservado, DOM, listeners e tempos de CPU por PID disponíveis no JSON. A montagem mede o clique até o canvas visível, incluindo roteamento, dados e renderer.

## Ciclo de vida e decisão técnica

Graphics.destroy no PixiJS 8.23.0 destrói seu contexto próprio automaticamente quando chamado sem opções. A cena passava um objeto com children:true; a biblioteca exige context:true nesse caminho. O descarte agora é explícito para as formas criadas pela sede. A mudança preserva texturas compartilhadas. O renderer desenha por interação com autoStart:false. Após cada saída, o navegador reportou zero canvases no documento. Os cinco ciclos pareados não demonstraram redução material no heap pós-GC atribuível à correção.
Na série estendida, os últimos cinco valores pós-GC foram 9,19, 9,24, 9,22, 9,23, 9,23 MB. No último censo permaneceram zero objetos HTMLCanvasElement, um WebGLRenderingContext e zero WebGL2RenderingContext. Censos por protótipo e coleta forçada podem alterar a trajetória. O contexto WebGL remanescente não teve sua propriedade identificada. Os dados sustentam estabilidade aproximada no fim da janela observada; testes mais longos podem ter outro comportamento.

## Processos do Windows e gráfica

- Edge agrupado · conjunto residente entre 375,11 e 394,44 MB; variação do tempo acumulado de CPU 2,31 s nas oito amostras.
- GPU · conjunto residente entre 90,33 e 93,08 MB; variação do tempo acumulado de CPU 0,16 s nas oito amostras.
- node · conjunto residente entre 105,16 e 105,46 MB; variação do tempo acumulado de CPU 0,03 s nas oito amostras.
- postgres · conjunto residente entre 22,37 e 22,37 MB; variação do tempo acumulado de CPU 0,00 s nas oito amostras.
- Processo gráfico identificado no contador Windows: uso dedicado 76,64–90,99 MB; uso compartilhado 3,31–3,49 MB. Valores do processo do navegador, incluindo composição. Utilização exclusiva da sede e VRAM física por objeto não verificadas.

## Desempenho por cenário

Vestígios locais em run-TO8psc/hq-frames.json. A coleta usa somente timestamps e nomes de eventos CDP. Duração inclui a automação. A coluna de desenho usa eventos Display::FrameDisplayed do compositor; a composição física do monitor não é mensurável em headless. Repouso pode produzir poucos ou nenhum desenho pois a cena é dirigida por eventos.

| Cenário | Duração ms | Eventos FrameDisplayed | Quadros do compositor/s | p95 entre desenhos ms |
|---|---:|---:|---:|---:|
| idle-no-preference | 1199,94 | 2 | 1,66 | 16,64 |
| levels-no-preference | 305,29 | 17 | 55,46 | 16,70 |
| camera-no-preference | 206,08 | 7 | 33,81 | 50,00 |
| idle-reduce | 1214,80 | 1 | 0,82 | sem par de quadros |
| levels-reduce | 286,79 | 16 | 55,49 | 16,70 |
| camera-reduce | 204,32 | 6 | 29,22 | 49,96 |
| resize | 22,85 | 0 | 0,00 | sem par de quadros |
| refresh | 68,81 | 4 | 57,22 | 33,33 |

## Cobertura e resiliência

Arquivo de evidências: run-TO8psc/hq-validation.json. Os 47 níveis foram selecionados diretamente na torre com o mouse. Em cada caso conferimos número, nome e valor do seletor. Os dados da rodada também foram comparados com o mapa do Vault. O teste alternativo da 006/007 percorreu todos os níveis pelo seletor. Os andares têm representação esquemática provisória.

| Identidade | Andar | Cargo no OS | Divisão | Supervisão |
|---|---:|---|---|---|
| Rex ∞ | 45 | Gerência geral | Diretoria | Presidência |
| Toni ∞ | 44 | Agenda | Diretoria | Rex |
| Welington | 16 | Consultoria comercial | Diretoria | Rex |
| Cleidy | 40 | Apoio jurídico | Diretoria | Rex |
| Richard Louid | 20 | Direção de marketing | Marketing | Rex |
| Lia | 9 | Pesquisadora de ofertas | Affiliates | Welington |
| Caio | 42 | Analista de conciliação | Capital | Rex |
| Íris | 20 | Estrategista criativa | Marketing | Richard Louid |
| Nilo | 36 | Revisor independente | Operations | Rex |
| Ada | 33 | Arquiteta de software | Digital | Rex |
| Otávio | 33 | Engenheiro de frontend | Digital | Ada |
| Bia | 33 | Engenheira de backend | Digital | Ada |
| Dante | 38 | Arquiteto de segurança | Operations | Rex |
| Mara | 36 | Engenheira de qualidade | Operations | Rex |
| Eva | 25 | Designer de produto | Digital | Richard Louid |
| Teo | 24 | Designer de movimento | Studios | Richard Louid |
| Luma | 25 | Especialista em Pixel Art | Studios | Richard Louid |

Os doze perfis especializados foram confrontados campo a campo com WORKFORCE_IDENTITY_MASTER. Para os cinco executivos, os nomes foram confirmados no cadastro mestre e a UI foi comparada ao diretório SQL. O fundador é uma identidade humana separada.

Divisões localizadas individualmente na busca e comparadas ao cadastro institucional: Commerce, Affiliates, Media, Studios, Digital, Labs, Capital, Academy, Marketing, Automation, Intelligence, Operations. A interface projeta nome e vínculos registrados; chefias propostas e indicadores planejados continuam documentados no Vault.

- Duas sessões independentes: Registrada antes da atualização manual e Analisada depois.
- Falha controlada de inicialização, diretório e fila disponíveis, retorno ao OS e nova montagem com canvas.
- Diagnóstico de perda e restauração do contexto no canvas: extensão disponível; eventos de perda e restauração recebidos.
- A verificação SQL final exige oito eventos na ordem oficial, a sequência de papéis, estado aprovada e versão 7. Revisor e analista permanecem sem aceite final.
- Falha parcial de WebGL/WebGPU isoladamente não acionou a mensagem esperada na primeira tentativa. Na rodada seguinte, a falha de todos os contextos foi aplicada somente à aba sintética.

## Reprodução local

Após build, execute o procedimento Edge de execucao-local.md. Para a série de cinco ciclos, habilite BAI_HQ_PROFILE=1. Para quinze ciclos e censo diagnóstico, acrescente BAI_HQ_EXTENDED=1. Para a trilha de desenho, preferências de movimento e perda de contexto, habilite BAI_HQ_TRACE=1. Evidências locais por rodada. Nenhuma coleta de senhas ou conteúdo de heap.

## Distribuição dos intervalos e limites de atribuição

- Original, cinco percursos: callbacks/s 60,01; mediana 16,70 ms, p95 16,80 ms, p99 16,80 ms e maior intervalo 16,80 ms.
- Corrigido, cinco percursos: callbacks/s 60,01; mediana 16,70 ms, p95 16,80 ms, p99 16,80 ms e maior intervalo 16,80 ms.
Os cenários de atualização e redimensionamento são amostras exploratórias únicas. Tempos de driver, fila de apresentação física, pico contínuo de GPU e tempo exclusivo de SQL não foram isolados. Os contadores de processo foram amostrados em run-5KfRNc/os-samples.json antes de uma interrupção do coletor estendido. A série estendida posterior usou escrita atômica dos checkpoints e tem identificação própria.

## Reconciliação das divisões

A busca recuperou as doze chaves por nome. Coordenação e andares abaixo são propostas do acervo; o teste também conferiu os vínculos individuais efetivamente persistidos.

| Divisão | Coordenação proposta | Entrega de referência | Níveis propostos no mapa |
|---|---|---|---|
| Commerce | Welington / Rex | Operações de loja e entrega | 21, 16, 15, 13, 12, 11, 10, 00 |
| Affiliates | Welington / Richard | Seleção de ofertas e atribuição | 09, 08, 07, 06, 05, 04, 03, 02, 01 |
| Media | Richard | Audiência e canais | 18 |
| Studios | Richard | Produção de ativos autorais | 25, 24, 23 |
| Digital | Rex | CRM, interfaces e serviços digitais | 34, 33, 27, 26, 14 |
| Labs | Rex | Experimentos isolados | 35, 28 |
| Capital | Rex / CEO | Caixa e sustentabilidade | 42, 41, 39 |
| Academy | Rex | Formação e conhecimento | 30, 22 |
| Marketing | Richard | Aquisição e posicionamento | 20, 19, 17 |
| Automation | Rex | Fluxos e integrações futuras | 32 |
| Intelligence | Rex | Pesquisa competitiva | 31, 29 |
| Operations | Rex | Capacidade, prazo e continuidade | 46, 45, 44, 43, 40, 38, 37, 36 |

## Parecer

Quality Gate 007 aprovado para o ambiente local sintético. Classificação A para a trajetória de heap ao fim dos quinze ciclos medidos. Os dados não estabelecem uma causa exclusiva para o crescimento inicial. Nenhum bloqueio crítico ou alto identificado no escopo exercitado. Revisão independente pendente. Perda de contexto foi verificada por eventos; a inspeção artística final e o desempenho de apresentação no monitor físico continuam sob responsabilidade da Missão 011.
