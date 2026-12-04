# Enterprise OS em Windows


## Acesso nesta estação · V10.0-A

Abra **http://127.0.0.1:3100** no computador da empresa. No primeiro acesso, abra **Primeiro-acesso.cmd** na pasta Enterprise. Digite e confirme uma senha pessoal de 14 a 128 caracteres na janela local; os caracteres ficam ocultos. Entre no painel como **presidencia** e escolha Headquarters no menu. A criação é exclusiva: repetir o procedimento não substitui uma conta existente.

Depois de reiniciar o Windows, abra **Iniciar.cmd** e mantenha a janela em execução. O inicializador sobe o PostgreSQL institucional em loopback na porta 55438 e o painel em 3100. Se já estiver online, basta abrir o endereço. Estes atalhos utilizam o PowerShell 7 instalado com o Codex nesta estação. O processo de inicialização normal não solicita senha técnica quando as chaves institucionais estão disponíveis.

Nesta estação a preparação técnica já foi realizada com a ação SecureInitialize. Ela guarda duas senhas técnicas aleatórias protegidas por DPAPI do usuário Windows em .local/institution-keys. Proteja as chaves e o banco nos backups institucionais. A migração para outro usuário ou computador exige procedimento de recuperação de credenciais. A senha presidencial é definida separadamente e somente seu hash com sal fica no banco. A porta 3000 fica livre para outros projetos. Não foi configurado serviço automático.

## Preparação manual em estação restaurada

Execute em PowerShell a partir de Enterprise, com Node 24 e o pacote portátil PostgreSQL 17 da EDB em .local/pg17/pgsql. A distribuição usada foi 17.12-2 x64, SHA-256 520c8c6f19abb3b31fa83ec5e486e2f769eedd7593d94e60a7cda8a5bfb4df91. Banco e aplicação escutam somente em loopback. As dependências e os binários já foram preparados nesta estação.

1. Em uma estação restaurada, confira o checksum dos binários oficiais, execute `npm ci --ignore-scripts --no-audit --no-fund` e `npm run build`.
2. Na primeira configuração privada, execute `.\scripts\local.ps1 Initialize`. Escolha senhas distintas para o dono do banco e para o papel técnico bai_app nos prompts locais. A inicialização é exclusiva e preserva um diretório existente.
3. Execute `.\scripts\local.ps1 Account -Login presidencia -Role fundador`. O terminal pede a senha do dono do banco e depois a nova senha de acesso à aplicação. Para uma revisão real por outra pessoa autorizada, provisione sua conta local com o papel revisor. Atribuir um posto institucional não cria uma conta humana.
4. Inicie com `.\scripts\local.ps1 Start`, forneça apenas a senha técnica de bai_app e abra http://127.0.0.1:3100. Encerre o processo web com Ctrl+C e use `.\scripts\local.ps1 Stop` para o banco.
5. Homologação sintética segregada: depois do build, `node scripts/test-local.mjs`. Portas 55439 e 3317. Cada execução usa uma base nova em .local/test-runs e encerra seus processos. Dados institucionais ficam em outra pasta e porta.

Para falha parcial no Initialize, preserve .local/institution. Identifique o último comando bem-sucedido. Confira o banco e o papel no console local do proprietário, execute apenas a etapa faltante, migração versionada e db/runtime-grants.sql. Não execute initdb sobre um cluster existente. O bundle da 005 contém Git e documentação, sem dados operacionais. Uma base com dados reais requer backup PostgreSQL e restauração verificada em ambiente separado.

A lista de tarefas apresenta as cem alterações mais recentes; os indicadores agregam todas as tarefas. Encaminhar e revisar são ações humanas rastreadas. Atribuição a COM-01 ou REV-01 expressa responsabilidade institucional.

## Reproduzir a homologação do Edge

Execute `npm run typecheck` e `npm run build`. Na mesma sessão PowerShell, aponte `$env:BAI_PLAYWRIGHT` para o arquivo absoluto `index.mjs` do Playwright Core já disponível na estação e execute `node scripts/test-local.mjs`. O navegador utilizado é o Microsoft Edge instalado. Confira a mensagem de três papéis e 30 capturas antes de atribuir cobertura ao navegador. Com a variável ausente, o roteiro executa somente a parte de integração e HTTP.

Cada rodada cria um diretório exclusivo em `.local/test-runs`. A integração e o navegador usam bancos sintéticos distintos no mesmo cluster temporário. A inspeção visual usa dez estados em três larguras. As capturas permanecem locais. Consulte [a matriz de validação](validacao-006.md) para rastrear causas, evidências e limites.

## Sede virtual · Missão 007

Depois do login, abra Headquarters pelo menu. A rota local `/headquarters` consulta o diretório e as 100 tarefas mais recentes dentro de uma transação PostgreSQL de leitura com snapshot consistente. Atualizar consulta carrega um novo snapshot; o horário UTC identifica a leitura. O link de cada oferta abre a tarefa no OS, onde as permissões originais continuam vigentes. Uma falha de consulta oferece uma nova tentativa. Sem gráfico, o seletor e o diretório mantêm o acesso aos dados.

Os destinos de `lib/hq-floors.ts` vêm do artigo 3 da Resolução 001 e do mapa do Vault. Pessoas, funções, chefias, divisão e andar vêm de workforce. Atribuição da tarefa vem de tasks.assigned. A sede usa a mesma visibilidade da fila autenticada do OS e não carrega justificativas ou sessões para o cliente.

A planta é provisória. A torre usa uma faixa por nível, a sala usa piso modular e uma estação por identidade cadastrada. As formas são desenhadas localmente em PixiJS 8.23.0, licença MIT, sem dependência de imagens remotas. A superfície lógica tem 640 × 276 px; os tiles usam passo de 20 px. Há um canvas por visita, sem animação contínua. A cena selecionada é descartada ao mudar de nível e a aplicação gráfica é destruída ao sair. A Missão 011 poderá substituir a arte em `app/headquarters/scene.tsx` preservando os contratos de leitura. Para repetir a validação, use a homologação Edge da seção anterior.

Homologação V7.1: consultar [matriz de desempenho, cobertura e resiliência](validacao-007.md) para reproduzir a coleta opcional e interpretar cada métrica.
