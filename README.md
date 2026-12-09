# Equilíbrio

O Equilíbrio reúne finanças pessoais, planeamento e gestão da casa. A aplicação Windows guarda os dados localmente em SQLite. A aplicação Android acompanha os registos e a lista de compras através da sincronização de um espaço.

## Instalar ou atualizar no Windows

Descarrega a versão estável **1.0.70**. [Ficheiros da versão](https://github.com/eduams96-jpg/Equil-brio/releases/tag/v1.0.70)

- **Instalação de raiz ou atualização da 1.0.49 e anteriores.** Executa `Equilibrio-Setup-1.0.70.exe`. Para manter a instalação atual, seleciona a mesma pasta.
- **Atualização da 1.0.50 em diante.** Em **Definições → Backup e Atualização → Atualizar aplicação**, escolhe `Equilibrio-1.0.70.equpdate`. O Equilíbrio verifica a assinatura, guarda uma cópia e abre o instalador. Conclui a instalação e volta a abrir a aplicação.

O perfil fica em `%APPDATA%/Financas Pessoais`. A instalação habitual fica em `C:/Program Files (x86)/Equilibrio`.

Um PC central com o programa aberto pode partilhar um espaço com outros PCs e Android. Os clientes trabalham offline e sincronizam por ação explícita. Mantém cada SQLite no disco local do dispositivo. A associação usa HTTPS e os conflitos podem ser revistos antes de aplicar alterações. Mantém cópias de segurança periódicas.

## Desenvolvimento

Em Windows de 64 bits, usa Node.js 24. Na pasta `equilibrio/`, executa `npm ci` e `npm run desktop`. A ronda de testes do Windows e do navegador corre com `npm run test:release`. O instalador é gerado com `npm run desktop:build:win`. O CSS editável vive em `ui-styles/` e é compilado com `npm run styles:build`.

O Android tem numeração própria e usa os módulos partilhados de `equilibrio/mobile-sync/shared/`. [Desenvolvimento Android](android/README.md)

[Instruções do atualizador](equilibrio/ATUALIZACOES.md) · [Estado do projeto](ESTADO-PROJETO.md) · [Avisos de terceiros](equilibrio/THIRD-PARTY-NOTICES.txt)
