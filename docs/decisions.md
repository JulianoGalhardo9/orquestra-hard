# Decisões de arquitetura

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
