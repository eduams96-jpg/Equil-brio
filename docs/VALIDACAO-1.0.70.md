# Validação do Equilíbrio 1.0.70

Revisão de 9 de dezembro de 2026 com perfis de ensaio e dados fictícios.

| Área | Percursos verificados |
|---|---|
| Finanças pessoais | Movimentos manuais e repartidos, transferências, conferência de contas com ajustes, fecho e reabertura do mês, conclusões, património, alertas por categoria, previsões por conta e relatórios. |
| Casa | Compras com campanha e exclusões, PDF, lista interativa offline, catálogo, embalagens múltiplas e preço por unidade, lotes e reposição de stock, devoluções e consumos de água e eletricidade. |
| Dados e Definições | Importações e prevenção de duplicados, comprovativos, OCR local, categorias e regras, ícones, espaços SQLite antigos, cópias encriptadas e restauro. |
| Ecrãs e teclado | 12 combinações de resolução e escala em oito páginas. Ensaios de 184 estados de consistência e 220 estados de interface, incluindo temas claro e escuro, menus e navegação por teclado. |
| Desempenho | Relatório com 50 mil movimentos e 100 contas, igualdade dos resultados históricos partilhados e 300 ciclos de navegação. |
| Integrações | Consulta da ficha pública do Continente com preço corrente, preço recomendado e depósito distintos. Google Calendar exercitado com um serviço de ensaio, incluindo pré-visualização e confirmação. |
| Android | 346 testes de interface, regras partilhadas e sincronização. Compilação, lint e assinatura da APK 1.0.3 com núcleo 1.0.70. |

## Repetir a validação

Na pasta `equilibrio/`, executa `npm run test:release` com as dependências instaladas. Inclui 46 suites de validação. `npm run test:ipc` repete os 773 testes Node com o transporte de ensaio por pipe. `npm run styles:check` verifica as folhas de estilo. O empacotamento verifica o conteúdo de 139 recursos necessários à aplicação.

As auditorias das dependências npm de Windows e Android terminaram sem classificações altas ou críticas. Permanecem avisos moderados nas ferramentas de desenvolvimento.

## Instalador e atualização

O executável e os 139 recursos extraídos do instalador coincidiram com os ficheiros empacotados. O ensaio de atualização de 1.0.62 para 1.0.70 verificou a assinatura Ed25519, o cancelamento, a falha ao abrir o instalador, a cópia prévia, a reabertura e a preservação de um movimento em SQLite. A execução do instalador e a elevação UAC foram simuladas durante esse ensaio. A instalação habitual e o perfil pessoal ficaram fora do ensaio.
