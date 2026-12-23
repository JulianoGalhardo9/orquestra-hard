# Orquestra Hard

App desktop que orquestra agentes de IA de código num canvas infinito. Cada agente é um terminal de verdade. Uma linha entre dois terminais permite que eles conversem.

*A desktop app that runs AI coding agents as real terminals on an infinite canvas and lets connected ones talk to each other. The interface and docs are in Brazilian Portuguese.*

![Um canvas com três terminais e uma nota, ligados por cordas](docs/images/canvas.png)

> **Em desenvolvimento.** Testado no Windows 11. O código já prevê o macOS, mas as versões recentes ainda não foram testadas nele. Não há instalador: o app é gerado a partir do código.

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
