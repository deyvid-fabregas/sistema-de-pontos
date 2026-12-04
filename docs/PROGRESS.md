# Progresso

- [x] Documentação de controle em docs/ e instruções de leitura prévia para Codex, GitHub Copilot, Claude Code e Cursor.
- [x] MySQL 8.4 LTS no Compose, schema Prisma, migração versionada e seed fictício.
- [x] Login por e-mail e senha, sessões e autorização por equipe no servidor.
- [x] Tela Hoje, histórico por período e registro transacional contra duplicidade.
- [x] Escala pessoal, edição semanal das equipes e auditoria com antes e depois.
- [x] Resumo semanal, ajustes com decisões auditáveis e encaminhamento dos pedidos da supervisão.
- [x] Interface responsiva e roteiro local no README para PC e celular.
- [x] Verificação TypeScript e compilação de produção do Next.js.
- [x] Aplicação da migração, seed e verificação de correspondência entre schema e banco no MySQL 8.4.13 em UTC.
- [x] Integração com autenticação, escopo de equipe, auditoria, concorrência, jornada noturna, correções e encaminhamento.
- [x] Teste no Edge com tela de PC e celular emulado. Incluiu duas sessões concorrentes, histórico, escala, resumo, aprovação e recusa.
- [x] Ambiente local: Node.js e TypeScript verificados com `npm run typecheck`; extensões Prisma, Even Better TOML e YAML instaladas e confirmadas no VS Code.
- [x] Ambiente local: MySQL 8.4 portátil iniciado em localhost, migração aplicada e dados de demonstração carregados; aplicação e login de demonstração verificados no navegador.
- [x] Login: indicador de envio e bloqueio de cliques repetidos; verificados estado pendente, aviso para credenciais inválidas, acesso com conta de demonstração e tipos TypeScript. Usuário confirmou acesso no Chrome após atualizar.
- [ ] Execução pelo Docker Compose e teste em celular físico. O ambiente de verificação não tinha Docker nem acesso a um celular. O banco de teste rodou com o MySQL portátil para Windows.

Exportação de relatórios, envio de e-mails e integração com folha de pagamento ficam fora da v1.
