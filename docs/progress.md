# Progresso

Estado do projeto para continuar de qualquer máquina. Atualize ao fim de cada fase.

## Onde estamos (2026-12-23)

- **Fase 0 e Fase 1**: concluídas.
- **Fase 2, orquestra**: concluída. Dois Claudes reais trocaram três `ask`/`reply` no Windows (visto no `messages.jsonl`).
- **Fase 3, Windows**: concluída. App em pasta, ícone, e nenhum processo sobra ao fechar.
- **Fase 4, isolamento**: concluída no Windows com terminal comum; falta ver um Claude trabalhando na cópia.
- **Fase 5, expansão**: em andamento. Prontos: Líder cria agentes com aprovação e o resumo de ausência. Faltam os adaptadores Codex e Gemini, que dependem de instalar essas CLIs para testar.
- **Revisão de segurança**: feita em 2026-12-23, com testes de ataque (`e2e/security.spec.ts` e casos hostis em `worktree`, `router`, `text`). Só no Windows; `chmod` da pasta do app no macOS não foi testado. O `npm audit` acusa 10 avisos no electron-builder, usado só para empacotar e ainda sem correção compatível; o que vai no app tem 0.
- **Líder real**: visto no Windows em 2026-12-23. Um Claude (Haiku) pediu um Revisor, passou a tarefa após o ok e recebeu a resposta (`e2e/claude.spec.ts`).
- **Próximo passo**: adaptadores Codex e Gemini.

## Pendências: configurar o repositório no GitHub

Para o Claude que continuar daqui: ajude o Juliano a terminar isto, com o ok dele, e apague esta seção no fim. Só a conta dona do repositório (`JulianoGalhardo9`) consegue; em outra, o GitHub responde 404.

1. Confira a conta: `gh api repos/JulianoGalhardo9/orquestra-hard --jq .permissions.admin` deve dar `true`. Senão, `gh auth login --web` com a conta certa aberta no navegador.
2. Relato privado de falhas (o mais importante: o `SECURITY.md` já aponta para ele):
   `gh api -X PUT repos/JulianoGalhardo9/orquestra-hard/private-vulnerability-reporting`
3. Descrição e tags:
   `gh repo edit JulianoGalhardo9/orquestra-hard --description "Orquestre agentes de IA de código num canvas infinito: cada agente é um terminal real, e uma linha entre dois deixa que conversem." --add-topic ai-agents,claude-code,electron,react,typescript,terminal,canvas,developer-tools,multi-agent`
4. Proteger a `main` contra exclusão e reescrita: Settings → Rules → Rulesets, na branch padrão, com "Restrict deletions" e "Block force pushes". Não exija pull request: ele envia direto para a `main`.
5. Conferir o teste do macOS em Actions. Em 2026-12-23 ele não rodou, por falta de máquina livre no GitHub; o do Windows passou. Se falhar de verdade, corrija: essas versões nunca foram testadas no macOS.

Antes do primeiro commit em outro computador, confira se `git config user.email` mostra o e-mail pessoal usado no histórico.

## O que já funciona

- Fases 0 e 1: canvas, terminais, Claude com retomada, notas e salvamento automático em `~/.orquestra/`.
- Conexões pelo botão "Conectar" da barra de cima ou arrastando entre os quatro lados; "Desconectar" na linha selecionada. Salvas no `workspace.json` (versão 2).
- `orq peers | send | ask | reply | note read|write` por socket local (named pipe no Windows), com token por terminal. Histórico em `messages.jsonl`.
- 12 papéis (de Líder a Documentação) escolhidos ao criar o Claude, na janela "Novo terminal".
- Estados por hooks, contador de fila, pulso na linha, "Pausar tudo", botão "esperando" e `⌘J`/`Ctrl+J`.

- Barra de arquivos do projeto à esquerda, recolhível; só navega, não abre arquivos.
- "Novo terminal" abre uma janela com logos (Claude, GPT/Codex, Gemini, OpenCode, terminal padrão) e campo de nome, sem nomes repetidos. Codex, Gemini e OpenCode não foram testados (não instalados).

- "Trabalhar numa cópia separada" ao criar um terminal: botão "Mudanças" mostra o diff, traz para o projeto sem commit ou descarta. Encerrar com algo pendente lista os arquivos e pede confirmação.

- `orq create`: o Líder pede um agente, o pedido aparece no canto do canvas e o usuário cria ou recusa. Sem limite de quantidade.
- Cordas contornam os cartões no caminho; o zoom só escala os terminais, sem redesenhar.
- Tela de início animada (também pela marca, no canto) e tela de projetos com a miniatura de cada canvas. As duas abrem por cima, sem encerrar terminais.
- "Enquanto você esteve fora": após 1 min ou mais em outra janela, mostra quem terminou, recebeu mensagem, fechou ou espera você.

## Verificado e não verificado

| Item | macOS | Windows |
|---|---|---|
| `npm run check` | não rodado na Fase 2 | passa |
| `npm run test:e2e` (16 testes) | não rodado na Fase 2 | passa |
| `orq` pelo PowerShell (nota e perda de acesso) | não testado | passa no teste do app |
| Entrega de mensagem a um Claude real | não testado | visto em uso real |
| Worktree: trazer, conflito, descartar, remover | não testado | passa com git real |
| `orq create`: pedir, recusar, aprovar | não testado | passa com um shell no papel de Líder; não visto com Claude real |
| Processos encerrados ao fechar o app | não testado | passa (terminal comum) |
| `ask` e `reply` | só testes unitários | vistos em uso real |
| Limite de saltos, pausa, hook `Interrupt` | só testes unitários | só testes unitários |
| `npm run build` | não rodado | gera a pasta `release/win-unpacked`, sem instalador |
| Testes do app no app empacotado | não rodado | passa |

## Teste com o Claude real

Automático (gasta tokens, pede uma pasta já confiada):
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
