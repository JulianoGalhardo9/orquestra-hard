# Orquestra Hard

App desktop que orquestra agentes de IA de código num canvas infinito. Cada agente é um terminal de verdade. Uma linha entre dois terminais permite que eles conversem.

*A desktop app that runs AI coding agents as real terminals on an infinite canvas and lets connected ones talk to each other. The interface and docs are in Brazilian Portuguese.*

![Um canvas com três terminais e uma nota, ligados por cordas](docs/images/canvas.png)

> **Em desenvolvimento.** Testado no Windows 11 e no macOS. Não há instalador: o app é gerado a partir do código ou roda pelo Docker.

## O que ele faz

- **Terminais no canvas:** Claude Code ou o terminal do sistema, com zoom, notas em markdown e tudo salvo por projeto. As conversas do Claude são retomadas ao reabrir.
- **Agentes que conversam:** ligue dois terminais e eles trocam mensagens pelo comando `orq`. Sem linha, sem acesso.
- **Papéis:** Líder, Dev, Revisor, Testes, Segurança e outros, cada um com suas instruções.
- **Quem precisa de você:** o app mostra quem trabalha, quem terminou e quem espera uma resposta sua. `Ctrl+J` (`⌘J` no macOS) leva ao próximo.
- **Cópia separada:** um agente pode trabalhar numa cópia do projeto. Você vê as mudanças e decide se elas entram.
- **Líder que monta a equipe:** ele pede agentes novos, e cada um só nasce com o seu ok.

Codex, Gemini e OpenCode aparecem na lista, mas ainda não foram testados e não recebem mensagens de outros agentes.

## Como rodar

Você precisa de:

- [Node.js](https://nodejs.org) 22.13 ou mais novo (as versões 23 e 25 não servem)
- [Git](https://git-scm.com)
- [Claude Code](https://code.claude.com/docs) instalado e com login feito, para usar agentes Claude

```
git clone https://github.com/JulianoGalhardo9/orquestra-hard.git
cd orquestra-hard
npm install
npm run dev
```

Para gerar o app, use `npm run build`. No Windows, o resultado fica em `release/win-unpacked/Orquestra Hard.exe`.

### Com Docker

Outra forma de rodar, sem instalar Node nem Claude Code no computador: só o [Docker](https://docs.docker.com/get-docker/). O app roda num contêiner Linux e aparece no navegador.

```
git clone https://github.com/JulianoGalhardo9/orquestra-hard.git
cd orquestra-hard
docker compose build
docker compose run --rm orquestra login
docker compose up
```

1. A primeira construção leva alguns minutos e precisa de uns 8 GB livres.
2. O Claude Code não vem dentro da imagem, porque não é open source. O primeiro `login` ou `up` o baixa do npm para o volume do contêiner, então essa primeira vez precisa de internet e demora um pouco mais. Depois ele se atualiza sozinho.
3. O `login` entra no Claude Code pelo seu terminal: abra o link que ele mostra, autorize e cole o código de volta. Ele fica salvo no volume do contêiner, então só é preciso uma vez. Sem ele, o app abre, mas os agentes Claude pedem login.
4. O `up` mostra um link `http://localhost:6080/vnc.html#...` com a senha. Abra-o no navegador.
5. Os agentes só enxergam a pasta `projects/` deste repositório, que aparece como `/projects` no app. Para usar outra pasta, rode com `ORQ_PROJECTS=/caminho/da/pasta docker compose up`.
6. Para parar: `Ctrl+C` no terminal onde rodou o compose, ou `docker compose down`.

No Linux, os arquivos dos projetos precisam ser do mesmo usuário do contêiner. Antes do primeiro `up`, rode `echo "ORQ_UID=$(id -u)" > .env`.

Opções no `.env` ou na linha de comando: `ORQ_PORT` (porta, padrão 6080), `ORQ_PASSWORD` (senha fixa de 8 ou mais caracteres; vazia, uma nova a cada início) e `ORQ_PROJECTS` (pasta dos projetos) e `CLAUDE_CODE_VERSION` (versão do Claude Code instalada na primeira vez; padrão, a mais recente).

A tela só abre neste computador (`127.0.0.1`) e com a senha. Quem a abre controla os terminais: não publique essa porta na rede.

## Primeiros passos

1. Clique em **Abrir projeto** e escolha uma pasta.
2. Em **Novo terminal**, crie um Claude com o papel Líder e outro com o papel Dev.
3. Clique em **Conectar** e depois nos dois terminais.
4. Peça uma tarefa ao Líder. Ele fala com o Dev pelo `orq`, e o Claude pede a sua permissão para usar esse comando.

![Janela de novo terminal, com a escolha do agente](docs/images/new-terminal.png)

## Segurança

Os agentes rodam com as **suas** permissões no computador. A cópia separada organiza o trabalho, mas não é uma prisão: leia cada pedido antes de aprovar. O app não responde a pedidos de permissão por você, não abre porta de rede e guarda tudo em `~/.orquestra`.

Achou uma falha? Veja [SECURITY.md](SECURITY.md).

## Sobre o código

As decisões de arquitetura ficam em [docs/decisions.md](docs/decisions.md), e o estado atual, em [docs/progress.md](docs/progress.md).

## Licença e marcas

Código sob a licença [MIT](LICENSE).

Projeto independente, sem ligação com Anthropic, OpenAI, Google ou OpenCode. Nomes e símbolos dessas ferramentas pertencem aos seus donos e aparecem só para identificá-las.
