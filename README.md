# Orquestra Hard

[![Check](https://github.com/JulianoGalhardo9/orquestra-hard/actions/workflows/check.yml/badge.svg)](https://github.com/JulianoGalhardo9/orquestra-hard/actions/workflows/check.yml)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)
![macOS · Windows · Docker](https://img.shields.io/badge/roda%20em-macOS%20%C2%B7%20Windows%20%C2%B7%20Docker-lightgrey.svg)

App desktop que orquestra agentes de IA de código num canvas infinito. Cada agente é um terminal de verdade, e uma linha entre dois terminais deixa que eles conversem.

*A desktop app that runs AI coding agents as real terminals on an infinite canvas and lets connected ones talk to each other. The interface and docs are in Brazilian Portuguese.*

![Líder, Dev e Revisor trabalhando juntos num canvas, ligados por linhas, com uma nota de plano](docs/images/canvas.webp)

> **Em desenvolvimento.** Testado no macOS e no Windows 11, e no Linux pelo Docker. Ainda não há instalador: o app roda a partir do código, é gerado por você ou roda no navegador pelo Docker.

## Sumário

- [O que ele faz](#o-que-ele-faz)
- [Instalação](#instalação)
  - [A partir do código](#a-partir-do-código)
  - [Gerar o app](#gerar-o-app)
  - [Com Docker](#com-docker)
- [Primeiros passos](#primeiros-passos)
- [Como os agentes conversam](#como-os-agentes-conversam)
- [Papéis](#papéis)
- [Cópia separada](#cópia-separada)
- [Atalhos](#atalhos)
- [Onde ficam os dados](#onde-ficam-os-dados)
- [Segurança](#segurança)
- [Problemas comuns](#problemas-comuns)
- [Desenvolvimento](#desenvolvimento)
- [Roadmap](#roadmap)
- [Licença e marcas](#licença-e-marcas)

## O que ele faz

- **Terminais no canvas:** Claude Code ou o terminal do sistema, lado a lado, com zoom e notas em markdown. Tudo fica salvo por projeto, e as conversas do Claude são retomadas quando você reabre.
- **Agentes que conversam:** ligue dois terminais com uma linha e eles trocam mensagens pelo comando `orq`. Sem linha, sem acesso.
- **Papéis:** Líder, Dev, Revisor, Testes, Segurança e outros sete, cada um com suas instruções.
- **Quem precisa de você:** cada terminal mostra se está trabalhando, ocioso ou esperando você. `⌘J` (`Ctrl+J` no Windows) leva ao próximo que precisa de você.
- **Cópia separada:** um agente pode trabalhar numa cópia do projeto. Você vê as mudanças e decide se elas entram.
- **Líder que monta a equipe:** ele pede agentes novos, e cada um só nasce com o seu ok.
- **Enquanto você esteve fora:** ao voltar para a janela, um resumo mostra quem terminou, quem recebeu mensagem e quem espera você.

| | |
|---|---|
| ![Um agente pedindo uma decisão, com o aviso laranja de "Precisa de você"](docs/images/precisa-de-voce.webp) | ![Janela de novo terminal, com a escolha do agente e do papel](docs/images/novo-terminal.webp) |
| **Precisa de você:** o laranja só aparece quando um agente espera uma resposta sua. | **Novo terminal:** escolha o agente, o papel e se ele trabalha numa cópia separada. |
| ![Janela de mudanças, com a lista de arquivos e as diferenças](docs/images/mudancas.webp) | ![Tela de projetos, com a miniatura de cada canvas](docs/images/projetos.webp) |
| **Mudanças:** revise o que o agente fez na cópia antes de trazer para o projeto. | **Projetos:** cada pasta tem o seu canvas, e você troca sem encerrar os terminais. |

Codex, Gemini e OpenCode aparecem na lista de agentes, mas ainda não foram testados e não recebem mensagens de outros agentes.

## Instalação

Escolha uma das três formas:

| Forma | Para quem | Precisa de |
|---|---|---|
| [A partir do código](#a-partir-do-código) | quem usa macOS ou Windows e quer acompanhar as novidades | Node.js, Git e Claude Code |
| [Gerar o app](#gerar-o-app) | quem prefere abrir pelo Finder ou pelo menu Iniciar | o mesmo, só para gerar |
| [Com Docker](#com-docker) | quem usa Linux ou não quer instalar nada além do Docker | Docker |

### A partir do código

Você precisa de:

- [Node.js](https://nodejs.org) 22.13 ou mais novo (as versões 23 e 25 não servem; use a 22 ou a 24)
- [Git](https://git-scm.com)
- [Claude Code](https://code.claude.com/docs) instalado e com login feito, para usar agentes Claude

```sh
git clone https://github.com/JulianoGalhardo9/orquestra-hard.git
cd orquestra-hard
npm install
npm run dev
```

O `npm install` também baixa o Electron e prepara o terminal; não é preciso compilar nada.

Para atualizar depois: `git pull` e `npm install`.

### Gerar o app

```sh
npm run build
```

| Sistema | Onde fica |
|---|---|
| macOS (Apple Silicon) | `release/mac-arm64/Orquestra Hard.app` |
| macOS (Intel) | `release/mac/Orquestra Hard.app` |
| Windows | `release/win-unpacked/Orquestra Hard.exe` |

Arraste o `.app` para a pasta Aplicativos, ou crie um atalho para o `.exe`. Não há instalador: o app roda direto dessa pasta.

No macOS, o app recebe uma assinatura local, sem certificado da Apple. Ele abre normalmente no Mac onde foi gerado. Para usar em outro Mac, gere o app nele: um app copiado de outro computador é bloqueado pelo macOS.

### Com Docker

O app roda num contêiner Linux e aparece no navegador. Serve para Linux, macOS e Windows, e no computador você só precisa do [Docker](https://docs.docker.com/get-docker/).

```sh
git clone https://github.com/JulianoGalhardo9/orquestra-hard.git
cd orquestra-hard
docker compose build
docker compose run --rm orquestra login
docker compose up
```

1. **`build`** gera a imagem. A primeira vez leva alguns minutos e precisa de uns 8 GB livres.
2. **`login`** entra no Claude Code pelo seu terminal: abra o link que ele mostra, autorize e cole o código de volta. O login fica salvo, então só é preciso uma vez.
3. **`up`** abre o app e mostra um link `http://localhost:6080/vnc.html#...` com a senha. Abra esse link no navegador.

O Claude Code não vem dentro da imagem, porque não é open source: o primeiro `login` ou `up` o baixa do npm para o volume do contêiner, então essa primeira vez precisa de internet. Depois ele se atualiza sozinho.

**Seus projetos:** os agentes só enxergam a pasta `projects/` deste repositório, que aparece como `/projects` no app. Para usar outra pasta:

```sh
ORQ_PROJECTS=/caminho/da/pasta docker compose up
```

**No Linux:** os arquivos dos projetos precisam ser do mesmo usuário do contêiner. Antes do primeiro `build`, rode:

```sh
echo "ORQ_UID=$(id -u)" > .env
```

**Opções** (no `.env` ou na linha de comando):

| Variável | O que faz | Padrão |
|---|---|---|
| `ORQ_PROJECTS` | pasta do computador que os agentes enxergam | `./projects` |
| `ORQ_PORT` | porta do navegador | `6080` |
| `ORQ_PASSWORD` | senha fixa, com 8 ou mais caracteres | uma nova a cada início |
| `ORQ_UID` | seu usuário no Linux (veja acima) | `1000` |
| `CLAUDE_CODE_VERSION` | versão do Claude Code instalada na primeira vez | a mais recente |

**Dia a dia:**

| Para | Rode |
|---|---|
| parar | `Ctrl+C`, ou `docker compose down` |
| atualizar o app | `git pull` e `docker compose build` |
| apagar tudo, inclusive login e canvases | `docker compose down -v` |

A tela só abre neste computador (`127.0.0.1`) e com a senha. Quem a abre controla os terminais: não publique essa porta na rede.

## Primeiros passos

1. Clique em **Abrir projeto** e escolha a pasta de um projeto.
2. Em **Novo terminal**, crie um Claude com o papel **Líder** e outro com o papel **Dev**.
3. Clique em **Conectar** e depois nos dois terminais. A linha entre eles é a permissão para conversarem.
4. Peça uma tarefa ao Líder. Ele fala com o Dev pelo `orq`, e o Claude pede a sua permissão para usar esse comando na primeira vez.
5. Acompanhe pelo canvas: a linha pulsa quando uma mensagem passa, e o laranja mostra quem espera você.

Dicas:

- Role a roda do mouse ou faça pinça no trackpad para dar zoom; arraste o fundo para mover o canvas. **Ver tudo** enquadra todos os terminais.
- Longe demais para ler? Clique no terminal e ele vem para 100%, pronto para digitar.
- **Pausar tudo** segura todas as mensagens entre agentes até você liberar.
- Notas são markdown: clique duas vezes para editar e `Esc` para voltar.

## Como os agentes conversam

Cada terminal recebe o comando `orq` no seu `PATH`. Os agentes aprendem a usá-lo pelas instruções de início, junto com o papel.

| Comando | O que faz |
|---|---|
| `orq peers` | lista os agentes e as notas ligados a você |
| `orq send <nome> "<mensagem>"` | envia sem esperar |
| `orq ask <nome> "<pergunta>"` | envia e espera a resposta (`--timeout <segundos>`, padrão 110) |
| `orq reply <id> "<resposta>"` | responde a uma pergunta |
| `orq create <papel> "<tarefa>"` | pede a você um agente novo (só o Líder; `--name <nome>`, `--copy` para cópia separada) |
| `orq note read <nome>` | lê uma nota ligada a você |
| `orq note write <nome> "<texto>"` | escreve numa nota ligada a você |

Use `-` no lugar do texto para lê-lo da entrada padrão, com várias linhas e aspas.

Regras que valem sempre:

- **Sem linha, sem acesso:** um agente só alcança quem está ligado a ele.
- **Entrega na hora certa:** a mensagem só chega quando o destino está ocioso, nunca no meio de um trabalho ou de um pedido de permissão.
- **Mensagem de agente não é ordem sua:** ela chega com o nome do remetente e não vale como aprovação do usuário.
- **Contra conversas sem fim:** cada conversa tem um limite de 8 saltos, e **Pausar tudo** segura as entregas.

## Papéis

Ao criar um Claude, você pode dar a ele um papel. O papel define a cor, o nome e as instruções que ele recebe:

Líder · Arquiteto · Dev · Frontend · Backend · Designer · Revisor · Testes · Segurança · DevOps · Dados · Documentação

O papel é opcional: um Claude sem papel continua conversando pelo `orq` normalmente.

## Cópia separada

Marque **Trabalhar numa cópia separada** ao criar um terminal, e ele trabalha numa cópia própria do projeto (um `git worktree`). Pelo botão **Mudanças** você vê os arquivos e as diferenças, traz tudo para o projeto sem fazer commit ou descarta.

O projeto precisa ser um repositório git com pelo menos um commit. Encerrar um terminal com mudanças pendentes lista os arquivos e pede confirmação.

## Atalhos

| Atalho | O que faz |
|---|---|
| `⌘J` / `Ctrl+J` | vai ao próximo agente que precisa de você |
| `Esc` | sai do modo de conectar, fecha as telas de início e de projetos, sai da edição de uma nota |
| clique duplo numa nota | edita a nota |

Com um terminal em foco, as teclas são dele: os atalhos do app usam `⌘` no macOS e `Ctrl` no Windows.

## Onde ficam os dados

Tudo fica em `~/.orquestra`. O app não grava nada dentro dos seus projetos.

```
~/.orquestra/
├── workspaces/<id>/
│   ├── workspace.json   o canvas: terminais, notas, linhas e posições
│   ├── notes/*.md       as notas
│   └── messages.jsonl   as mensagens entre agentes
├── worktrees/           as cópias separadas
├── bin/                 o comando orq
└── run/                 o canal local entre os terminais e o app
```

No Docker, essa pasta fica no volume do contêiner.

## Segurança

Os agentes rodam com as **suas** permissões no computador. A cópia separada organiza o trabalho, mas não é uma prisão: leia cada pedido antes de aprovar.

- O app nunca responde a pedidos de permissão por você e não inicia agentes em modo sem permissões.
- Os terminais conversam por um socket local (named pipe no Windows), com um token por terminal. O app não abre porta de rede.
- A janela roda isolada: sem acesso ao Node, sem abrir outros sites e sem permissões de câmera, microfone ou localização.
- No Docker, a tela só abre em `127.0.0.1` e com senha, e os agentes só enxergam a pasta de projetos.

Achou uma falha? Não abra uma issue pública: veja [SECURITY.md](SECURITY.md).

## Problemas comuns

| Problema | O que fazer |
|---|---|
| `npm install` falha na versão do Node | Use o Node 22.13+ ou o 24. As versões 23 e 25 não servem. |
| "Claude Code não encontrado" | Instale o `claude`, faça login e confira se ele abre num terminal comum. Depois reabra o app. |
| O agente não recebe mensagens | Confira se há uma linha entre os dois, se **Pausar tudo** está desligado e se o destino terminou o que fazia. |
| **Mudanças** não aparece | O projeto precisa ser um repositório git com pelo menos um commit. |
| Docker: porta 6080 ocupada | Rode com `ORQ_PORT=6081 docker compose up`. |
| Docker no Linux: os agentes não conseguem gravar | Crie o `.env` com `ORQ_UID=$(id -u)` e rode `docker compose build` de novo. |
| Docker: os agentes Claude pedem login | Rode `docker compose run --rm orquestra login` uma vez. |

## Desenvolvimento

| Comando | O que faz |
|---|---|
| `npm run dev` | abre o app em modo de desenvolvimento |
| `npm run check` | verifica tipos, lint e testes unitários |
| `npm run test:e2e` | gera o app e roda os testes do app aberto (Playwright) |
| `npm run build` | gera o app do sistema atual |
| `node scripts/docker-smoke.mjs` | testa o contêiner, depois de `docker compose up -d --build` |

Os testes com um Claude de verdade gastam uso e só rodam quando pedidos: `ORQ_E2E_CLAUDE=1 ORQ_E2E_PROJECT=<pasta confiável> npx playwright test claude`.

```
src/
├── main/       processo principal: terminais, canal entre agentes, git e disco
├── preload/    ponte mínima entre o app e a janela
├── renderer/   a interface: canvas, terminais, notas e janelas
├── shared/     tipos e validações usados pelos dois lados
└── cli/        o comando orq
```

Feito com Electron, React, TypeScript, Tailwind, React Flow, xterm.js e node-pty. As decisões de arquitetura ficam em [docs/decisions.md](docs/decisions.md), o estado de cada parte em [docs/progress.md](docs/progress.md), e as regras do projeto para quem usa Claude Code em [CLAUDE.md](CLAUDE.md).

Contribuições são bem-vindas. Antes de abrir um pull request, rode `npm run check` e, se mexeu na interface, `npm run test:e2e`. Textos da interface em português; código e commits em inglês.

## Roadmap

- [x] Terminais reais num canvas com zoom, notas e sessões retomadas
- [x] Agentes que conversam pelo `orq`, com papéis, estados e "Pausar tudo"
- [x] macOS e Windows
- [x] Cópia separada por agente, com revisão das mudanças
- [x] Líder que pede agentes novos e resumo de quando você esteve fora
- [x] Docker, com o app no navegador
- [ ] Adaptadores para Codex e Gemini

## Licença e marcas

Código sob a licença [MIT](LICENSE).

Projeto independente, sem ligação com Anthropic, OpenAI, Google ou OpenCode. Nomes e símbolos dessas ferramentas pertencem aos seus donos e aparecem só para identificá-las.
