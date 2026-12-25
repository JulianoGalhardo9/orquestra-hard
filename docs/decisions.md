# Decisões de arquitetura

## 2026-12-22: conexões como cordas

A pedido do usuário, a linha ortogonal virou corda: pontos com integração de Verlet que caem e balançam, sem biblioteca nova. Fica sempre atrás deles e só anima enquanto se move.

## 2026-12-21: electron-vite com preload em CommonJS

electron-vite 6 separa main, preload e renderer com o mesmo Vite. O preload roda com `sandbox: true`, que não aceita ES modules nem pacotes de `node_modules`. Por isso ele sai como `.cjs` e só importa `electron` e `src/shared/channels.ts`, sem zod. A validação com zod fica no main.

## 2026-12-21: terminal interativo só em 100%

Com escala CSS, o xterm desalinha o mouse e borra o texto. Em 100% o terminal é interativo e o viewport é arredondado para pixels inteiros. Entre 50% e 100% ele aparece sem receber mouse; abaixo de 50% vira um resumo das últimas linhas. Clicar leva o canvas ao nó em 100% e dá o foco ao terminal na hora, para não perder o que for digitado durante a animação.

## 2026-12-21: WebGL só em terminal visível

O Chromium limita os contextos WebGL. O addon é carregado quando o terminal aparece e descartado no modo resumo. Se o contexto se perder, o xterm volta ao renderizador DOM.

## 2026-12-21: saída do PTY em lotes de 8 ms

O main junta a saída de cada PTY por até 8 ms ou 256 KB e envia um único IPC. Ela vai direto para o xterm, sem passar pelo zustand.

## 2026-12-21: macOS e Windows desde a Fase 0

O app vai rodar nos dois sistemas. As diferenças ficam em `src/main/platform.ts`: shell (`zsh -l` ou PowerShell), encerramento (grupo de processos ou `taskkill /T`) e PATH (só o macOS precisa ler do shell de login). Instalador e teste completo no Windows formam a Fase 3.

## 2026-12-21: workspace por pasta, salvo pelo main

O id do workspace é um hash do caminho absoluto, então a mesma pasta sempre abre o mesmo canvas. O renderer manda o layout depois de 400 ms sem mudanças; o main valida com zod, força o caminho que ele mesmo conhece e grava de forma atômica numa fila por workspace. Notas ficam em `notes/<id>.md` e são apagadas quando o nó sai do canvas.

## 2026-12-21: retomar o Claude pela existência da conversa

`claude --resume` falha num id que nunca recebeu mensagem. O adaptador procura `<sessionId>.jsonl` nas pastas de projeto do Claude Code, olhando só nomes de arquivo, sem ler conteúdo. Se a conversa existe, usa `--resume`; senão, `--session-id` com o mesmo id.

## 2026-12-21: terminais não herdam a sessão de quem abriu o app

Quando o app é aberto de dentro de um Claude Code, o ambiente traz `CLAUDECODE`, `CLAUDE_CODE_*` e um token de mensagens. Um Claude dentro do app se achava sessão filha e parava de salvar a conversa, e o token vazava. Essas variáveis são removidas do ambiente de cada PTY; `CLAUDE_CONFIG_DIR` é mantida.

## 2026-12-22: `orq` roda com o Node do próprio app

O main grava lançadores `orq` (sh e, no Windows, cmd) que executam `out/main/orq.js` com `ELECTRON_RUN_AS_NODE`. O agente não precisa de Node instalado. A CLI só usa módulos nativos e manda uma linha JSON por conexão.

## 2026-12-22: named pipe adiantado da Fase 3

Sem ele a Fase 2 não poderia ser testada no Windows. O pipe usa a permissão padrão do sistema (outros usuários não escrevem nele) e cada pedido exige o token do terminal.

## 2026-12-22: só agentes com hooks recebem mensagens

Colar texto e Enter num shell executaria o que outro agente escreveu. Shells podem usar `orq`, mas não são destino. O corpo perde caracteres de controle para não encerrar o bracketed paste.

## 2026-12-22: o app não pré-autoriza o `orq` no Claude Code

O arquivo de `--settings` só registra hooks de estado. Liberar `Bash(orq:*)` fica a cargo do usuário, no pedido de permissão do próprio Claude.

## 2026-12-22: entrega só com o destino ocioso e a linha do usuário vazia

A fila espera o estado `idle`, nenhum texto digitado sem enviar e 2 s de silêncio. O limite é de 8 saltos; o contador zera quando o usuário envia algo. "Pausar tudo" segura mensagens e respostas.

## 2026-12-22: terminal com aparência padrão

O tema, a fonte e o espaçamento do projeto atrapalhavam o desenho das CLIs. O xterm usa as cores padrão, fonte do sistema e `windowsPty` no Windows. O visual do app fica fora do terminal.

## 2026-12-22: um só "Novo terminal", com escolha do que rodar

A pedido do usuário, Codex e OpenCode entram antes da Fase 5, sem hooks nem retomada. Como não informam estado, enviam mensagens pelo `orq` mas não recebem.

## 2026-12-22: empacotar sem recompilar o node-pty

O electron-builder tentava recompilar o módulo e exigia o Visual Studio. Os binários prontos do node-pty usam N-API e funcionam no Electron, então `npmRebuild` fica desligado.

## 2026-12-22: Windows sem instalador

O app roda direto da pasta `release/win-unpacked`, a pedido do usuário. A pasta abre mais rápido que um `.exe` portátil único, que se extrai a cada abertura.

## 2026-12-22: isolamento por worktree sem branch

A cópia é opcional, porque cria registros no repositório do usuário. Fica em `~/.orquestra/worktrees/`, em HEAD solto. `refs/orquestra/<nó>` guarda a última árvore trazida, então só o que é novo aparece como pendente.

## 2026-12-22: trazer mudanças é aplicar um patch, sem commit

`git apply` é tudo ou nada: se um trecho conflita, o projeto não muda. O usuário revisa e commita. Trazer, descartar e encerrar valem só para a árvore que ele viu na janela.

## 2026-12-22: o Líder pede, o usuário cria

Cada agente gasta tokens do usuário, então `orq create` só abre um pedido no canvas. Limite de 4 por Líder, contando pedidos em espera; agente criado não cria outros. Se o usuário demora, o comando termina e a decisão chega como mensagem.

## 2026-12-22: resumo de ausência sem IA

O resumo conta estados e mensagens que o app já conhece. Não lê o texto dos terminais nem gasta tokens.

## 2026-12-22: cordas contornam os cartões

Quando há um cartão entre os dois ligados, a corda segue o caminho mais curto por fora (grafo de visibilidade em `detour.ts`) e, solta, apoia nos cartões em vez de passar por trás. Só passa por trás se não houver caminho, como com cartões sobrepostos.

## 2026-12-22: projetos por cima do canvas

O botão "Projetos" fechava o projeto e encerrava os terminais só para mostrar a lista. A tela agora abre por cima (e também o início, ao clicar na marca), com o canvas montado, e nada é encerrado até outro projeto ser escolhido. A lista traz nós e conexões de cada projeto para desenhar a miniatura.

## 2026-12-22: tela de início animada

A pedido do usuário, a tela de início mostra uma equipe de agentes fazendo uma tarefa, com as mesmas cordas do canvas, e o nome do projeto regido pela faísca da marca. É uma exceção à regra de nada se mover com o app parado. Com `prefers-reduced-motion`, aparece só o resultado final, parado.

## 2026-12-22: o zoom não altera o terminal

Redesenhar a letra a cada zoom fazia o conteúdo pular, e o resumo abaixo de 50% trocava a imagem. O terminal agora usa o renderizador DOM com fonte fixa e só é escalado, sem addon WebGL e sem resumo. A posição do mouse é corrigida em `scaleMouse`, que usa uma API interna do xterm.

## 2026-12-22: encerrar um agente isolado nunca fica preso

Um programa auxiliar do agente pode segurar a pasta da cópia. O app encerra a árvore de processos, apaga o que der e remove o resto na próxima abertura. Se algo falhar antes disso, a janela oferece encerrar e manter a cópia.

## 2026-12-23: a janela tem origem própria, `orquestra://app`

Em `file://`, o `'self'` da política de conteúdo vale para qualquer arquivo do computador e para compartilhamentos de rede. Uma imagem numa nota escrita por um agente podia entregar o hash da senha do Windows. A janela agora é servida por um protocolo do app, e notas mostram só a descrição das imagens.

## 2026-12-23: o git do app não confia no repositório nem na cópia

O arquivo `.git` da cópia é do agente, que podia apontá-lo para outro lugar e fazer o app apagar ou executar algo ali. Ele é conferido contra o projeto e o git recebe as pastas por variável. Hooks, `fsmonitor` e filtros definidos só no repositório ficam desligados; filtros instalados pelo usuário (Git LFS) seguem valendo.

## 2026-12-23: texto de agente é tratado como hostil

Nomes viram uma linha visível, mensagens perdem caracteres invisíveis e não podem imitar o cabeçalho `[orq]`, e a janela de mudanças mostra caracteres escondidos pelo código. O token morre com o terminal, e o Enter depois de colar não sai se um pedido de permissão abriu.

## 2026-12-23: programas do Windows pelo caminho completo

O Windows procura um nome solto primeiro na pasta atual, que pode ser a do projeto. `powershell`, `taskkill` e `cmd` usam `System32`, e entradas relativas do PATH são ignoradas. O `claude.cmd` do npm não é aberto, porque o `cmd.exe` executaria partes do nome do agente; usa-se o `claude.exe` ao lado dele.

## 2026-12-23: o que a segurança não cobre

A cópia separada organiza o trabalho, não é uma prisão: o agente roda com as permissões do usuário. Qualquer programa do mesmo usuário lê `~/.orquestra` e o token de um terminal. O fuse `runAsNode` fica ligado porque o `orq` depende dele, e o de inspeção porque os testes dependem.

## 2026-12-23: sem limite de agentes por Líder

A pedido do usuário, saiu o limite de 4. O controle do gasto é o ok que cada agente exige antes de nascer. Agente criado por um Líder continua sem poder criar outros.

## 2026-12-24: hooks conforme a versão instalada do Claude Code

Uma versão do Claude que não conhece um evento de hook para a cada início numa tela de aviso. O app lê `claude --version` ao abrir e só registra eventos que ela tem; o `Interrupt` entra a partir da 2.1.335. Sem versão conhecida, ele fica de fora: perder o aviso de interrupção é melhor que travar o agente.

## 2026-12-24: a cópia do índice mantém a data original

O "Mudanças" monta a árvore da cópia com um índice temporário. Com a data de agora, o git deixava de reler um arquivo editado com o mesmo tamanho no mesmo instante do checkout e o dava como inalterado (racy git). A cópia agora recebe a data do índice original.

## 2026-12-25: Docker como outra forma de instalar

O app roda num contêiner Linux (Electron empacotado com `electron-builder --linux dir`) e aparece no navegador por noVNC, sem precisar de servidor gráfico no computador. A porta só abre em `127.0.0.1` e com senha, porque quem vê a tela controla os terminais. O contêiner roda sem capacidades extras e com `no-new-privileges`, e os agentes só enxergam a pasta montada em `/projects`. O Chromium roda com `--no-sandbox`: o sandbox dele precisa de privilégios que um contêiner não deve ter, e o próprio contêiner faz esse isolamento.

## 2026-12-25: shell sem `-l` no Linux

No Debian, o `/etc/profile` refaz o PATH do zero e tirava o `orq`, que o app põe na frente do PATH. No macOS o `path_helper` preserva o que já estava lá. No Linux o shell abre interativo e sem login, como nos terminais Linux comuns.

## 2026-12-25: o Claude Code fica fora da imagem Docker

O Claude Code não é open source. Instalado na construção, ele ia junto em qualquer imagem publicada. Agora o `docker/start.sh` o instala do npm no primeiro início, no volume do usuário (`NPM_CONFIG_PREFIX` em `~/.local`), e ele se atualiza ali. A imagem só leva software aberto. Por isso o app só consulta o shell de login para achar o PATH no macOS: no Linux o perfil do Debian reescreveria o PATH e perderia essa pasta.

## 2026-12-26: assinatura ad-hoc do app no macOS

O `electron-builder` muda o binário ao aplicar os fuses e, sem certificado da Apple, não assinava o app de novo: nos Macs com chip Apple o sistema o encerrava na hora (código 137). Agora o build assina ad-hoc (`identity: '-'`) com o hardened runtime desligado, que só serve para notarização e cuja validação de bibliotecas barraria o `node-pty`. O app abre no Mac onde foi gerado; distribuir para outros Macs exigiria um Developer ID.
