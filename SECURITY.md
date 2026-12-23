# Segurança

*Please report vulnerabilities privately, in Portuguese or English, through the link below.*

## Como relatar uma falha

Não abra uma issue pública. Use o [relato privado do GitHub](https://github.com/JulianoGalhardo9/orquestra-hard/security/advisories/new) e conte:

- o que um atacante consegue fazer;
- os passos para repetir, de preferência com um projeto de exemplo;
- a versão (commit) e o sistema.

Este é um projeto mantido por uma pessoa, sem prazo garantido de resposta. Só a versão mais nova da `main` recebe correções.

## O que conta como falha

- Um agente, uma nota ou um repositório faz o **app** executar, apagar ou enviar algo sem a sua aprovação.
- Um agente alcança outro sem uma linha entre eles.
- Uma mensagem se passa pelo app ou pelo usuário.
- Texto escondido numa janela em que você aprova algo.

## Limites conhecidos

- Um agente roda com as permissões do seu usuário. A cópia separada não o impede de mexer em outras pastas.
- Outro programa do mesmo usuário consegue ler `~/.orquestra` e o ambiente dos terminais.
- Mensagens e notas ficam em texto simples no computador.
