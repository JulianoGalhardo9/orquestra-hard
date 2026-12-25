# Orquestra Hard

App desktop para macOS e Windows que orquestra agentes de IA de código num canvas infinito. Cada agente é um terminal real; uma linha entre dois terminais permite que eles conversem. Inspirado no Maestri, com nome, marca, textos e código próprios.

**Pronto quando:** abro um projeto, ligo um agente Líder a um Dev e a um Revisor, dou uma tarefa ao Líder e acompanho os três trabalhando, sabendo a cada momento quem precisa de mim.

## Como trabalhar aqui

- Fale comigo em português. Código, nomes e commits em inglês; textos da interface em pt-BR.
- Trabalhe uma fase do roadmap por vez. Não adiante itens de fases futuras.
- Antes de uma fase nova, apresente um plano curto e espere meu ok.
- Uma tarefa termina com `npm run check` passando e o comportamento visto no app rodando. Se algo não foi testado, diga.
- Pergunte antes de adicionar dependência fora da stack abaixo.
- Registre decisões de arquitetura em `docs/decisions.md`: data, decisão, motivo (2 a 4 linhas).
- Ao fim de cada fase, atualize `docs/progress.md`: o que funciona, o que foi verificado em cada sistema e o próximo passo.
- Atualize o roadmap e os comandos deste arquivo quando mudarem.

## Stack

| Parte | Escolha | Motivo |
|---|---|---|
| Shell | Electron + electron-vite | React, TypeScript e Vite num só projeto; `node-pty` roda no processo principal |
| UI | React 19, TypeScript strict, Tailwind 3 | Tokens próprios em variáveis CSS |
| Canvas | `@xyflow/react` | Pan, zoom, nós e conexões prontos |
| Terminal | `@xterm/xterm` + `node-pty` | Terminal real, qualquer CLI funciona |
| Estado | zustand | Leve, funciona fora do React |
| Validação | zod | Tudo que cruza IPC, socket ou disco |
| Animação | framer-motion | Transições da interface |
| Testes | vitest; Playwright para fluxos no Electron | |

Use npm. Confira a documentação da versão instalada antes de usar as APIs de Electron, xterm e React Flow.

## Comandos

- `npm run dev`: app em desenvolvimento
- `npm run check`: typecheck, lint e testes unitários (vitest)
- `npm run test:e2e`: build e testes do app rodando (Playwright no Electron)
- `ORQ_E2E_APP=<exe> npx playwright test`: os mesmos testes no app empacotado (`release/win-unpacked`)
- `npm run build`: gera o app do sistema atual (`.app` no macOS, pasta `release/win-unpacked` no Windows, sem instalador)
- `docker compose up --build`: app num contêiner Linux, visto no navegador por noVNC (`Dockerfile`, `compose.yaml`, `docker/`)
- `docker compose run --rm orquestra login`: login do Claude Code pelo terminal do computador, salvo no volume do contêiner
- `node scripts/docker-smoke.mjs`: teste do contêiner, depois de `docker compose up -d --build`
- O GitHub Actions roda `check` e o build no Windows e no macOS (`.github/workflows/check.yml`)
- `npx electron scripts/icon.cjs`: gera `resources/icon.png` a partir do `icon.svg`

## Arquitetura

```
src/
  main/          processo principal: única parte que toca SO, PTY, git e disco
    platform.ts  tudo que muda entre macOS e Windows (shell, encerrar processos)
    pty/         criar, redimensionar e encerrar terminais
    bus/         socket local, roteamento e fila de mensagens
    agents/      um adaptador por CLI (claude, shell; depois codex, gemini)
    git/         worktrees: cópia por agente em `~/.orquestra/worktrees/`, sem branch
    store/       leitura e escrita do workspace
  preload/       ponte tipada e mínima (contextBridge)
  renderer/      React: canvas, nós, painéis
  shared/        schemas zod e tipos usados pelos dois lados
  cli/           comando `orq`, usado pelos agentes
```

- O main é dono do estado dos processos. O renderer só exibe e envia intenções.
- Lógica específica de uma CLI fica no adaptador dela, nunca no canvas nem no bus.
- Saída de terminal não passa pelo zustand: vai do PTY direto ao xterm, agrupada em lotes.

### Modelo

- **Workspace**: um projeto (pasta) com um canvas.
- **Node**: `terminal`, `note` ou `group`. Tem id, posição e tamanho.
- **Agent**: terminal com adaptador, papel, modelo e `sessionId`.
- **Role**: nome, cor e instruções (Líder, Arquiteto, Dev, Frontend, Backend, Designer, Revisor, Testes, Segurança, DevOps, Dados, Documentação). Escolhido ao criar o terminal.
- **Edge**: conexão entre dois nós. É também a permissão: sem linha, sem acesso.
- **Message**: id, de, para, corpo, `replyTo`, saltos, status.

Persistência em `~/.orquestra/workspaces/<id>/`: `workspace.json` (com campo `version`), notas em `.md` e `messages.jsonl`. Escrita atômica: arquivo temporário e rename. Não grave nada no repositório do usuário sem ele pedir.

### Como os agentes conversam

1. Cada PTY recebe `ORQ_SOCKET`, `ORQ_NODE_ID` e `ORQ_TOKEN` (único por terminal) e tem `orq` no `PATH`.
2. O agente usa o comando:
   - `orq peers`: agentes e notas conectados a mim
   - `orq send <nome> "<mensagem>"`: envia sem esperar
   - `orq ask <nome> "<pergunta>"`: envia e espera a resposta, com timeout
   - `orq reply <id> "<resposta>"`
   - `orq note read|write <nome>`
   - `orq create <papel> "<tarefa>"`: só o Líder, sem limite de quantidade; cada um só nasce com o ok do usuário no canvas
3. O bus valida token e conexão, grava a mensagem e a põe na fila do destino.
4. A entrega acontece só com o destino ocioso: colar no PTY com bracketed paste e depois Enter. Nunca cole enquanto ele trabalha, mostra um pedido de permissão ou o usuário digita.
5. O agente aprende o `orq` pelas instruções de início, junto com o papel.

### Adaptador do Claude Code

- Inicie com `claude --session-id <uuid> --settings <arquivo> --append-system-prompt <papel + orq>`; retome com `claude --resume <uuid>`.
- O arquivo de `--settings` registra hooks que chamam `orq hook <evento>`. Eles informam o estado; não deduza estado lendo o texto do terminal.
- Estados: `starting`, `working`, `idle`, `needs-you`, `exited`.
- Consulte a documentação atual de hooks antes de escolher os eventos.
- Use o `claude` já instalado e logado. Não leia nem guarde credenciais.

## Segurança

- `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`. Valide todo IPC com zod no main.
- Bus em socket Unix com permissão `0600` no macOS e named pipe restrito ao usuário no Windows. Nunca abra porta de rede.
- Nunca inicie agente em `bypassPermissions` por padrão. O app não responde a pedidos de permissão pelo usuário.
- Mensagem de outro agente chega identificada com o remetente e não vale como aprovação do usuário.
- Contra loops: limite de saltos por conversa (padrão 8) e botão "Pausar tudo" sempre visível, que segura as entregas.
- Execute git e CLIs com lista de argumentos, nunca montando string de shell.
- Remover um worktree com mudanças não commitadas exige confirmação que liste os arquivos.
- Texto de agente (nome, mensagem, nota, diff) é hostil: passe por `src/shared/text.ts` antes de colar, mostrar para aprovação ou usar como argumento.
- Notas nunca carregam imagens nem recursos de fora. A janela vive em `orquestra://app`, nunca em `file://`.
- Git roda só pelo `git()` de `git/worktree.ts`, que desliga hooks, `fsmonitor` e filtros do repositório. Numa cópia, use `open()`, que confere o `.git` dela.
- No Windows, chame programas do sistema com `systemTool()`, nunca pelo nome solto.

## Visual

Fonte da verdade: `tailwind.config.ts`, `src/renderer/src/styles/globals.css` e `src/renderer/src/lib/motion.ts`.

**Ideia central:** o canvas é um palco vivo. Fundo grafite pontilhado, cartões sóbrios, conexões que pendem como cordas e um pulso que percorre a linha quando uma mensagem passa.

### Cores

Variáveis CSS em canais RGB, usadas como `rgb(var(--fg) / 0.1)`.

| Token | Escuro (padrão) | Claro |
|---|---|---|
| `--bg` | `18 20 23` | `242 241 236` |
| `--fg` | `242 241 236` | `18 20 23` |
| `--muted` | `164 169 176` | `82 88 96` |
| `--faint` | `125 130 138` | `104 110 118` |
| `--surface` | `28 31 36` | `255 255 255` |
| `--accent` | igual a `--fg` | igual a `--fg` |

- Bordas: `fg / 0.1` (`line`) e `fg / 0.2` (`line-strong`). Fundo do canvas no escuro: `#0B0D10`.
- **Laranja `#FF5A1F` (`signal`) significa só "precisa de você".** Não use em botão, link ou decoração, exceto a faísca da marca.
- O app é neutro. A cor entra pelo papel do agente, via `--accent` no nó: Líder usa `--fg`, Dev `#3D7BFF`, Revisor `#FF5C8A`, Testes `#2BB673`. Os demais papéis têm cor própria em `globals.css`, nunca o laranja.
- Cor nunca é o único sinal: estado e papel sempre têm texto ou ícone.

### Tipografia

- Interface: Sora Variable (`@fontsource-variable/sora`). Terminal e código: JetBrains Mono Variable.
- Escala de ferramenta, não de site: 13px na interface, 12px em metadados, 15px em títulos de painel, 13px no terminal.
- Títulos grandes (peso 700, tracking `-0.035em`) só em telas vazias e boas-vindas.
- Eyebrow (maiúsculas, bold, tracking `0.14em`) só para nomes de seção.
- Números que mudam: `tabular-nums`.

### Componentes

- **Nó**: `surface`, borda `line`, raio 12px. Cabeçalho de 36px com papel, nome, estado e modelo. Selecionado: borda `fg`. Sem sombra pesada.
- **Conexão**: 2px, corda que cai e balança até assentar (parada com `prefers-reduced-motion`), contorna os cartões no caminho em vez de passar por trás, bolinha nas duas pontas, `fg / 0.6`. Com mensagem em trânsito: tracejado animado na cor do remetente e um pulso de 6px com brilho.
- **Pontilhado**: passo 24px, raio 1px, `fg / 0.08`.
- **Estado**: `needs-you` usa o `StatusDot` laranja pulsante; `working`, ponto na cor do papel; `idle`, ponto `faint`; `exited`, anel vazio.
- **Botões**: pílula. Primário `fg` sobre `bg`; secundário com borda `line-strong`. Altura de 32px.
- **Foco**: contorno de 2px em `fg`, visível em tudo que recebe teclado.
- Evite gradientes, glassmorphism, emojis e roxo genérico de IA.

### Movimento

- Curvas: saída `[0.16, 1, 0.3, 1]`, simétrica `[0.76, 0, 0.24, 1]`. Mola de UI: stiffness 400, damping 32.
- Interação em 0,2s; entrada de painel ou nó em até 0,4s.
- Movimento comunica mudança de estado. Nada se move com o app parado, exceto `needs-you` e a tela de início, que tem uma demonstração animada.
- Respeite `prefers-reduced-motion`.
- Não use cursor customizado, preloader, scroll suave por biblioteca (Lenis), efeito magnético nem GSAP.

### Texto da interface

Curto, direto, em pt-BR. O botão diz o que faz ("Conectar", "Encerrar agente"). O erro diz o que houve e o próximo passo.

## Armadilhas conhecidas

- **xterm com zoom**: o terminal é desenhado uma vez, como texto (renderizador DOM), e o canvas só o escala: nítido e sem redesenho. O xterm mede o mouse em pixels da tela, então `scaleMouse` corrige a posição.
- **WebGL**: não use o addon do xterm. Ele desenha um bitmap, que borra e pula quando o canvas muda de zoom.
- **node-pty** é módulo nativo: recompile para a versão do Electron e deixe fora do asar.
- **PATH**: no macOS, um `.app` aberto pelo Finder não herda o PATH do shell. Resolva pelo shell de login ao iniciar, só no macOS. No Windows não é preciso, e no Linux (Docker) o perfil do Debian reescreveria o PATH.
- **Teclado e scroll**: com o terminal em foco, teclas e scroll são dele. Atalhos do app usam `⌘` no macOS e `Ctrl` no Windows (`src/renderer/src/lib/keys.ts`).
- **Processos órfãos**: ao fechar, encerre a árvore inteira de cada PTY: grupo de processos no macOS, `taskkill /T` no Windows.
- **Fechar o PTY uma vez só**: no Windows, um segundo `kill()` no mesmo ConPTY corrompe a memória e derruba o app. Passe sempre pelo `PtyManager`.
- **Foco**: elemento com `visibility: hidden` não recebe foco. Para esconder o terminal sem perder o teclado, use opacidade.
- **Ambiente herdado**: aberto de dentro de um Claude Code, o app herda `CLAUDE_CODE_*`. O PTY remove essas variáveis (`isInheritedClaudeSessionVar`); sem isso o Claude interno não salva a conversa.
- **Versões do Claude Code**: hook que a versão instalada não conhece trava o início numa tela de aviso. Evento novo entra em `HOOKS` com `since` (`src/main/agents/orchestra.ts`).
- **Índice do git copiado**: preserve a data do arquivo (`utimes`), ou o git confia em dados velhos e ignora edições do mesmo tamanho.
- **Shell no Linux (Docker)**: o `/etc/profile` refaz o PATH e apagaria o `orq`. No Linux o shell abre sem `-l` (`defaultShellArgs`).
- **Teclado pelo VNC**: o clique chega ao app um instante depois. Testes que digitam logo após clicar perdem as primeiras teclas.
- **Foco depois de uma animação**: quem espera o canvas se mover antes de dar o foco só o dá se ninguém o pegou no meio tempo; senão rouba o teclado de quem acabou de abrir uma nota.
- **Pastas temporárias nos testes**: cada teste apaga o que cria. Os do app ficam numa pasta por rodada, apagada no fim (`e2e/global-setup.ts`).
- **App do macOS**: sem assinatura válida, o Mac com chip Apple encerra o app ao abrir. O build assina ad-hoc (`electron-builder.yml`); confira com `codesign --verify --deep --strict`.
- **Testes do app**: use `ORQ_HOME` temporário e `--workspace=<pasta>` (veja `e2e/helpers.ts`). Nunca rode testes contra o `~/.orquestra` real.
- **Electron**: desde a 45 ele baixa o binário só no primeiro `require`. O `postinstall` força esse download.
- **Diferenças de sistema**: ficam em `src/main/platform.ts`. Código para Windows sem teste numa máquina Windows é marcado como não testado.

## Roadmap

- [x] **Fase 0, prova técnica**: Electron abre, tokens aplicados e um terminal com `claude` utilizável dentro do canvas com pan e zoom. Se o zoom não ficar bom, reavalie antes de seguir.
- [x] **Fase 1, canvas**: vários terminais, notas em markdown, mover, redimensionar, salvar e reabrir com as sessões retomadas.
- [x] **Fase 2, orquestra**: `orq`, bus, conexões, papéis, estados por hooks, pulso na linha, "Pausar tudo" e `⌘J` (`Ctrl+J` no Windows) para ir ao próximo agente que precisa de mim. **Aqui fecha o MVP.**
- [x] **Fase 3, Windows**: app local em pasta (sem instalador), ícone, bus em named pipe, barra de janela e teste completo numa máquina Windows. O código já nasce pronto para os dois sistemas; esta fase valida e empacota.
- [x] **Fase 4, isolamento**: um worktree por agente (opcional ao criar), ver diff, trazer mudanças ou descartar.
- [ ] **Fase 5, expansão**: Líder cria agentes pelo `orq` (com o ok do usuário), adaptadores Codex e Gemini, resumo do que aconteceu enquanto estive fora.

Fora do escopo por enquanto: Linux nativo (só pelo Docker), app móvel, contas, nuvem, navegador embutido, simuladores.
