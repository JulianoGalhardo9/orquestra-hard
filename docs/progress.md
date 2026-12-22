# Progresso

Estado do projeto para continuar de qualquer máquina. Atualize ao fim de cada fase.

## Onde estamos (2026-12-22)

- **Fase 0 e Fase 1**: concluídas.
- **Fase 2, orquestra**: implementada, **ainda não fechada**. Falta ver dois ou três Claudes conversando no app.
- **Próximo passo**: o roteiro "Fechar a Fase 2" abaixo.

## O que já funciona

- Fases 0 e 1: canvas, terminais, Claude com retomada, notas e salvamento automático em `~/.orquestra/`.
- Conexões pelo botão "Conectar" da barra de cima ou arrastando entre os quatro lados; "Desconectar" na linha selecionada. Salvas no `workspace.json` (versão 2).
- `orq peers | send | ask | reply | note read|write` por socket local (named pipe no Windows), com token por terminal. Histórico em `messages.jsonl`.
- 12 papéis (de Líder a Documentação) escolhidos ao criar o Claude, na janela "Novo terminal".
- Estados por hooks, contador de fila, pulso na linha, "Pausar tudo", botão "esperando" e `⌘J`/`Ctrl+J`.

- Barra de arquivos do projeto à esquerda, recolhível; só navega, não abre arquivos.
- "Novo terminal" abre uma janela com logos (Claude, GPT/Codex, Gemini, OpenCode, terminal padrão) e campo de nome, sem nomes repetidos. Codex, Gemini e OpenCode não foram testados (não instalados).

## Verificado e não verificado

| Item | macOS | Windows |
|---|---|---|
| `npm run check` | não rodado na Fase 2 | passa |
| `npm run test:e2e` (10 testes) | não rodado na Fase 2 | passa |
| `orq` pelo PowerShell (nota e perda de acesso) | não testado | passa no teste do app |
| Entrega de mensagem a um Claude real | não testado | não testado |
| `ask`, `reply`, limite de saltos, pausa | só testes unitários | só testes unitários |
| `npm run build` | não rodado | gera a pasta `release/win-unpacked`, sem instalador |
| Testes do app no app empacotado | não rodado | passa |

## Fechar a Fase 2

1. `npm run dev`, abrir um projeto e criar um Claude. Aceitar a pergunta de confiança, se concordar.
2. O estado deve ir de "Iniciando" para "Ocioso". Se ficar em "Iniciando", os hooks não rodaram.
3. Criar três Claudes escolhendo os papéis Líder, Dev e Revisor e ligar o Líder aos outros.
4. Dar uma tarefa ao Líder. Conferir "Trabalhando", "Precisa de você", entrega só com o destino ocioso e a resposta.
5. Apertar Esc durante uma resposta: deve voltar a "Ocioso" (o hook `Interrupt` não foi confirmado na versão 2.1.355).

Teste automático com o Claude real (gasta tokens, pede uma pasta já confiada):
`ORQ_E2E_CLAUDE=1 ORQ_E2E_PROJECT=<pasta> npx playwright test claude`

## Começar numa máquina nova

```
git clone https://github.com/JulianoGalhardo9/orquestra-hard.git
cd orquestra-hard
npm install
npm run check
npm run dev
```

- O `npm install` já baixa o binário do Electron e acerta o `spawn-helper` do node-pty (`scripts/postinstall.cjs`).
- Precisa do `claude` instalado e logado para o "Novo Claude".
- Abra o Claude Code na pasta e diga "leia o CLAUDE.md e o docs/progress.md".

### Primeira vez no Windows: o que conferir

1. `npm install` sem erro de compilação do `node-pty` (ele traz prebuilds para Windows; se precisar compilar, instale as Build Tools do Visual Studio).
2. `npm run check` passa.
3. `npm run dev`: a janela abre com os botões do Windows à direita da barra superior.
4. "Novo terminal" abre um PowerShell na pasta do projeto.
5. "Novo Claude" encontra o `claude` (`claude.exe` ou `claude.cmd`).
6. Fechar o app encerra os processos (confira no Gerenciador de Tarefas que não sobra `powershell` nem `node` do Claude).
7. `npm run test:e2e`. O teste de terminal usa sintaxe do zsh (`$((40+2))`, `$PWD`) e deve falhar no PowerShell: ajuste o teste para cada sistema.

Anote aqui o que falhar.

## Armadilhas já resolvidas

Estão no CLAUDE.md ("Armadilhas conhecidas") e em `docs/decisions.md`. As principais: foco em elemento escondido, Electron baixando o binário só no primeiro `require`, e variáveis `CLAUDE_CODE_*` herdadas quando o app é aberto de dentro de um Claude Code.
