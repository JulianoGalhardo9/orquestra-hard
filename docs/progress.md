# Progresso

Estado do projeto para continuar de qualquer máquina. Atualize ao fim de cada fase.

## Onde estamos (2026-12-21)

- **Fase 0, prova técnica**: concluída.
- **Fase 1, canvas**: concluída e verificada no macOS.
- **Próximo passo**: Fase 2, orquestra (`orq`, bus, conexões, papéis, estados por hooks, pulso, "Pausar tudo", `⌘J`/`Ctrl+J`). Fecha o MVP. Comece apresentando o plano e esperando o ok, como pede o CLAUDE.md.

## O que já funciona

- Tela de boas-vindas: "Abrir projeto" (escolher pasta) e lista de recentes.
- Canvas com pan e zoom. Terminal interativo só em 100%; de 50% a 100% aparece sem receber mouse; abaixo de 50% vira resumo das últimas linhas. "Abrir em 100%" leva o canvas ao nó e dá o foco ao terminal.
- Nós: "Novo terminal" (shell), "Novo Claude" e "Nova nota". Nascem num espaço livre perto do centro, já selecionados. Arrastar pelo cabeçalho, redimensionar pelas bordas.
- Terminais abrem na pasta do projeto. Saída do PTY em lotes, direto para o xterm.
- Claude: inicia com `--session-id`, retoma com `--resume` quando a conversa existe (cabeçalho "claude · retomado"). "Retomar sessão" se ele for encerrado.
- Notas em markdown (`react-markdown` + `remark-gfm`): clique duplo para editar, Esc para sair.
- Encerrar terminal em execução ou nota com texto pede confirmação.
- Salvamento automático em `~/.orquestra/workspaces/<id>/` (`workspace.json` versionado e `notes/*.md`), com escrita atômica. Nada é gravado na pasta do projeto.

## Verificado e não verificado

| Item | macOS | Windows |
|---|---|---|
| `npm run check` (37 testes) | passa | não rodado |
| `npm run test:e2e` (6 testes) | passa | não rodado |
| Claude dentro do app e retomada | verificado à mão | não testado |
| `npm run build` | não rodado | não rodado |

O código para Windows está escrito em `src/main/platform.ts` (PowerShell, `taskkill /T`, botões de janela, busca de executável com `PATHEXT`), mas nunca rodou numa máquina Windows.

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
