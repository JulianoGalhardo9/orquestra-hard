# Progresso

Estado do projeto para continuar de qualquer máquina. Atualize ao fim de cada fase.

## Onde estamos (2026-12-24)

- **Fase 0 e Fase 1**: concluídas.
- **Fase 2, orquestra**: concluída. Dois Claudes reais trocaram três `ask`/`reply` no Windows (visto no `messages.jsonl`).
- **Fase 3, Windows**: concluída. App em pasta, ícone, e nenhum processo sobra ao fechar.
- **Fase 4, isolamento**: concluída no Windows com terminal comum; falta ver um Claude trabalhando na cópia.
- **Fase 5, expansão**: em andamento. Prontos: Líder cria agentes com aprovação e o resumo de ausência. Faltam os adaptadores Codex e Gemini, que dependem de instalar essas CLIs para testar.
- **Revisão de segurança**: feita em 2026-12-23, com testes de ataque (`e2e/security.spec.ts` e casos hostis em `worktree`, `router`, `text`). Só no Windows; `chmod` da pasta do app no macOS não foi testado. O `npm audit` acusa 10 avisos no electron-builder, usado só para empacotar e ainda sem correção compatível; o que vai no app tem 0.
- **Líder real**: visto no Windows em 2026-12-23. Um Claude (Haiku) pediu um Revisor, passou a tarefa após o ok e recebeu a resposta (`e2e/claude.spec.ts`).
- **macOS**: verificado em 2026-12-24. Suíte completa e os dois testes com Claude real passam (Claude Code 2.1.308). Dois problemas achados aqui e corrigidos: o hook `Interrupt` travava versões antigas do Claude numa tela de aviso, e o "Mudanças" podia ignorar uma edição do mesmo tamanho (racy git).
- **GitHub**: configurado em 2026-12-24. Relato privado de falhas, descrição, tags e regra "Protect main" (sem exclusão nem force push; push direto continua liberado).
- **Docker**: concluído em 2026-12-25, na branch `docker`. Imagem Linux com o app visto no navegador (noVNC); o teste `scripts/docker-smoke.mjs` passa no macOS (Apple Silicon): senha, terminal com `orq` e `claude`, gravação em `projects/` e parada limpa. O Claude Code não vem na imagem: é instalado no volume no primeiro início. O login (`docker compose run --rm orquestra login`) mostra o link e espera o código, também no teste; o login completo, com uma conta de verdade, não foi testado.
- **Próximo passo**: adaptadores Codex e Gemini.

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
| `npm run check` | passa | passa |
| `npm run test:e2e` (20 testes) | passa | passa |
| `orq` pelo PowerShell (nota e perda de acesso) | não se aplica (zsh passa no teste do app) | passa no teste do app |
| Entrega de mensagem a um Claude real | passa (`e2e/claude.spec.ts`) | visto em uso real |
| Worktree: trazer, conflito, descartar, remover | passa com git real | passa com git real |
| `orq create`: pedir, recusar, aprovar | passa, também com Claude real | passa com um shell no papel de Líder; não visto com Claude real |
| Processos encerrados ao fechar o app | passa (terminal comum) | passa (terminal comum) |
| `ask` e `reply` | vistos com Claude real (Líder e Revisor) | vistos em uso real |
| Limite de saltos, pausa, hook `Interrupt` | só testes unitários (`Interrupt` só entra com Claude Code 2.1.335 ou mais novo) | só testes unitários |
| `npm run build` | não rodado | gera a pasta `release/win-unpacked`, sem instalador |
| Testes do app no app empacotado | não rodado | passa |

## Teste com o Claude real

Automático (gasta tokens, pede uma pasta já confiada):
`ORQ_E2E_CLAUDE=1 ORQ_E2E_PROJECT=<pasta> npx playwright test claude`

No macOS a pasta temporária fica fora da pasta do usuário, então o Claude para na pergunta de confiança. Aponte também `ORQ_E2E_ROOT` para dentro de uma pasta confiada, por exemplo:
`ORQ_E2E_CLAUDE=1 ORQ_E2E_PROJECT="$PWD" ORQ_E2E_ROOT="$PWD/test-results/trusted" npx playwright test claude`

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
