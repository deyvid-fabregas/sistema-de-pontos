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
- [x] Perfil CEO, conta de demonstração e painel protegido para cadastro de contas, gestão global de escalas e consulta de registros e ajustes.
- [x] Trava de entrada de dez minutos no servidor e bloqueio sem turno nos três perfis operacionais. O CEO pode registrar ponto sem escala e fica isento de pendências por ausência.
- [x] Build de produção, seed e integração no MySQL 8.4.13 isolado. A migração do CEO preservou uma conta anterior e o Prisma confirmou a correspondência entre schema e banco.
- [x] Fluxos HTTP no build de produção: login, acesso negado à administração, criação de conta, edição global de escala, ponto opcional do CEO e bloqueio operacional com horário de liberação. A auditoria inicial confirmou que o indicador de envio do login e a migração anterior foram preservados.
- [x] `npm run lint` executado sem avisos ou erros no código da aplicação, Prisma e scripts.
- [x] Gestão de equipes no painel do CEO, com criação, troca de liderança e transferência de vínculos de funcionários e supervisores.
- [x] Painel Minha equipe para supervisores, com cadastro, vínculo e remoção de funcionários, escala semanal e histórico de ponto por período.
- [x] Build de produção, lint, integração no MySQL local e fluxos HTTP de criação de equipe, gestão de funcionários, transferência e troca de liderança. Os testes confirmaram que o acesso acompanha a equipe atual e que as batidas originais são preservadas.
- [ ] Execução pelo Docker Compose e teste em celular físico. O ambiente de verificação não tinha Docker nem acesso a um celular. O banco de teste rodou com o MySQL portátil para Windows.

- [x] Identidade visual da Aécio Construtora aplicada ao login e à área autenticada, com navegação por perfil, relógio em tempo real na tela Hoje, ícones Lucide e estados visuais para escalas, históricos e relatórios. Padrões documentados em [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md).
- [x] Build de produção em cópia isolada para evitar o bloqueio da DLL do Prisma pelo servidor de desenvolvimento. Verificação em Chrome a 375 e 1440 px com as contas de demonstração dos quatro perfis, incluindo navegação mobile e atualização do relógio.

- [x] Resumo semanal e Painel CEO sinalizam jornadas encerradas com duração abaixo da prevista e exibem o tempo faltante. A verificação de regressão cobre 3 minutos realizados de 8 horas previstas.

Exportação de relatórios, envio de e-mails e integração com folha de pagamento ficam fora da v1.

## Evolução por fases

Fase 1 validada com typecheck, lint, build e integração com MySQL. Build, typecheck e integração usaram uma cópia temporária do projeto porque o Windows mantinha a DLL do Prisma em uso. Inclui troca de senha, bloqueio de acesso, sessões, limites de login, decisões do CEO e segregação de escala. A migração de acesso foi aplicada no MySQL local. Nenhuma dependência adicionada.

Fase 2 validada com integração MySQL, typecheck, lint e build. Fechamento, afastamentos, cancelamentos e recusa motivada, crédito de dias abonados, saldos e avisos de escala. Anexos privados usam APIs nativas do Node.js.

Fase 3 validada com typecheck, lint, build e integração. A auditoria, o NSR, os comprovantes e a exportação compartilham autorização no servidor. As seis migrações foram reaplicadas em um MySQL 8.4 isolado. O teste de integração cria e exclui batidas sintéticas, por isso deve usar banco descartável para preservar a sequência operacional. Nenhuma dependência adicionada.

Fase 4 validada com typecheck, lint, build e integração no MySQL descartável. Inclui gestão de contas e equipes, importação com pré-visualização, modelos e aplicação atômica de escalas, feriados e política de localização por equipe. Nenhuma dependência adicionada.

Fase 5 validada com typecheck, integração MySQL, lint e build. Indicadores, filas paginadas, resumo do revisor, notificações idempotentes, aparência escura e PWA. Nodemailer implementa o transporte SMTP com TLS e @types/nodemailer mantém o TypeScript estrito. A entrega em um provedor de e-mail e a instalação em celular físico dependem de ambiente externo.
