# Decisões de arquitetura

## 2026-12-22: conexões como cordas

A pedido do usuário, a linha ortogonal virou corda: pontos com integração de Verlet que caem e balançam, sem biblioteca nova. Fica sempre atrás deles e só anima enquanto se move.

## 2026-12-21: electron-vite com preload em CommonJS

electron-vite 6 separa main, preload e renderer com o mesmo Vite do portfólio. O preload roda com `sandbox: true`, que não aceita ES modules nem pacotes de `node_modules`. Por isso ele sai como `.cjs` e só importa `electron` e `src/shared/channels.ts`, sem zod. A validação com zod fica no main.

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
