# Progresso

## Pedidos de atestado

Funcionários, supervisores e responsáveis por ajustes podem solicitar atestado para si; o CEO não pode solicitar para si por não ter aprovador. Pedidos próprios ficam pendentes, e lançamentos de supervisor ou CEO para outra pessoa continuam diretos e aprovados. A decisão segue a equipe atual e inclui o CEO, com notificações aos responsáveis. A lista do CEO também inclui pedidos pendentes.

Todos os atestados exigem PDF, JPG, PNG ou WEBP de até 5 MB, validados pela assinatura do conteúdo. Anexos gerais continuam aceitando PDF, JPG e PNG. A rota de download reconhece WEBP e PNG e preserva o escopo do dono, supervisor, revisor e CEO. Dias aprovados creditam as horas previstas; pedidos pendentes exibem “Atestado em análise” sem abonar, e recusas continuam como falta.

Os testes cobrem ausência de anexo, formatos proibidos, conteúdo incompatível com a extensão, os quatro formatos aceitos, aprovação e recusa por supervisor/CEO/revisor, notificações, escopo de download e remoção do arquivo quando a gravação falha. Não houve alteração de schema nem inclusão de dependências.

Passaram `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:unit` (9 testes), `npm run test:integration` em banco descartável `_test` e `npm run test:http`. Não foi feita validação visual manual no navegador.

## Permissão de entrada fora do horário

Supervisores concedem, editam e revogam janelas individuais ou em lote em **Minha equipe → Autorizações de entrada**. O servidor verifica a conta do supervisor e bloqueia as linhas dos integrantes e das equipes para confirmar a liderança no momento da alteração. A integração confirmou o bloqueio de lotes com funcionário desvinculado, outro supervisor ou pessoa fora do escopo. Passaram build, lint, oito testes unitários, integração MySQL e testes HTTP dos painéis CEO e Minha equipe.

O painel exibe os nomes diretamente em Autorizações de entrada e permite aplicar ou revogar a mesma janela para várias pessoas na data escolhida. A operação valida todo o grupo antes de gravar e mantém a auditoria individual.

No Painel CEO, cada dia com turno de funcionário ou supervisor tem uma autorização de entrada editável com início e limite em horas e minutos. Hoje exibe a janela e o servidor a verifica na transação da batida. A autorização e sua revogação ficam na auditoria.

## Minha conta e controles de seleção

Minha conta ganhou seções de senha, autenticação em dois fatores e privacidade, com formulário focado no primeiro acesso. A confirmação da senha é verificada no navegador e na Server Action. As telas de conta, CEO, equipe e gestão passaram a usar rótulos clicáveis de pelo menos 44 px para os checkboxes.

Passaram typecheck, lint, build, oito testes unitários, integração no MySQL descartável e testes HTTP com confirmação divergente. O Chrome headless renderizou os dois fluxos em 360, 768 e 1280 px, nos temas claro e escuro. Os controles nas quatro telas mediram 20 × 20 px e ficaram centralizados nos rótulos.

## Histórico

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

- [x] Execução em rede local para acesso pelo celular. A rota de login respondeu via IPv4 do Wi-Fi, e o Prisma consultou o MySQL local existente.
- [x] O Next.js em desenvolvimento aceita a origem do IPv4 do Wi-Fi. Pelo IP local, o login e um arquivo JavaScript retornaram HTTP 200, e o WebSocket de desenvolvimento retornou HTTP 101.
- [x] Execução local nesta sessão: MySQL portátil iniciado, duas migrações pendentes aplicadas e página inicial do Next.js respondeu HTTP 200 em `http://127.0.0.1:3000`. Docker Compose não está disponível neste ambiente.
- [x] Resumo semanal, mensal e espelho: entradas consideradas após o fim do turno são identificadas como “Entrada fora do turno”, sem alterar batidas originais; CEO permanece isento de atraso pela escala. Validado com TypeScript, lint, oito testes unitários, integração MySQL e rota local HTTP 200. Os saldos semanal de −40h e mensal de −7h52 conferem com escalas e batidas existentes. Registros fora do turno permanecem preservados; eventual exclusão do cálculo deve seguir o fluxo de ajuste aprovado.

O sistema exporta o espelho mensal e envia notificações por SMTP quando configurado. A integração com folha de pagamento continua fora do escopo.

## Evolução por fases

Fase 1 validada com typecheck, lint, build e integração com MySQL. Build, typecheck e integração usaram uma cópia temporária do projeto porque o Windows mantinha a DLL do Prisma em uso. Inclui troca de senha, bloqueio de acesso, sessões, limites de login, decisões do CEO e segregação de escala. A migração de acesso foi aplicada no MySQL local. Nenhuma dependência adicionada.

Fase 2 validada com integração MySQL, typecheck, lint e build. Fechamento, afastamentos, cancelamentos e recusa motivada, crédito de dias abonados, saldos e avisos de escala. Anexos privados usam APIs nativas do Node.js.

Fase 3 validada com typecheck, lint, build e integração. A auditoria, o NSR, os comprovantes e a exportação compartilham autorização no servidor. As seis migrações foram reaplicadas em um MySQL 8.4 isolado. O teste de integração cria e exclui batidas sintéticas, por isso deve usar banco descartável para preservar a sequência operacional. Nenhuma dependência adicionada.

Fase 4 validada com typecheck, lint, build e integração no MySQL descartável. Inclui gestão de contas e equipes, importação com pré-visualização, modelos e aplicação atômica de escalas, feriados e política de localização por equipe. Nenhuma dependência adicionada.

Fase 5 validada com typecheck, integração MySQL, lint e build. Indicadores, filas paginadas, resumo do revisor, notificações idempotentes, aparência escura e PWA. Nodemailer implementa o transporte SMTP com TLS e @types/nodemailer mantém o TypeScript estrito. A entrega em um provedor de e-mail e a instalação em celular físico dependem de ambiente externo.

Fase 6 validada com typecheck, lint, build, seis testes unitários, integração MySQL e testes HTTP. Inclui 2FA, códigos de recuperação, privacidade, anonimização cadastral por retenção, CI, implantação e backup. O Sentry 11.23.0 é uma dependência opcional para captura no servidor quando há SENTRY_DSN. Um coletor local recebeu o evento de teste. As chaves estrangeiras da migração final ficaram alinhadas ao schema, sem divergência no Prisma. Um dump foi restaurado em outro banco descartável. Docker, GitHub Actions hospedado, SMTP externo, Sentry hospedado e instalação em celular físico ficaram sem ensaio de ponta a ponta.

Durante a fase 3, a remoção de batidas sintéticas consumiu números na sequência da demonstração local. A suíte agora exige banco descartável com nome terminado em _test. O teste local usa conta restrita a essa base e configuração ignorada pelo Git.

## Correções após as seis fases

- Login e políticas de equipe distinguem IP desconhecido de IP confiável. Falhas sem endereço ficam restritas ao e-mail.
- Provisionamento transacional de CEO por CLI com senha oculta ou variável temporária e origem explícita na auditoria.
- Geocerca avalia distância e precisão. Comprovante, histórico e espelho exibem o resultado original da batida.
- Origens locais configuráveis por ambiente, metadados Salesforce ignorados e uso do seed restrito na documentação ao banco de demonstração.

As duas migrações foram aplicadas no MySQL descartável `ponto_test`. Passaram typecheck, lint, build de produção, sete testes unitários, integração e testes HTTP. A CLI recusou execução sem senha em terminal não interativo. O checklist de implantação inclui as verificações de proxy e GPS físico.

- A rota `/` abre Hoje após o login e no acesso com sessão ativa nos quatro perfis. Enquanto houver troca de senha, aceite de privacidade ou ativação de 2FA pendente, Hoje indica a próxima ação e oferece um link para Minha conta. O servidor continua bloqueando as operações protegidas. O teste HTTP no build de produção verificou o acesso deslogado, o login, o retorno à raiz, Hoje como primeiro item ativo nos menus desktop e mobile, a abertura de Minha conta e as pendências de senha e privacidade.

- 11/12/2026 — Apresentação local verificada com o MySQL nativo do Windows. O health check retornou 200 e a conta CEO de demonstração abriu Hoje e Painel CEO por HTTP.
- 11/12/2026 — A escala dos dois funcionários ativos foi aplicada pelo painel de gestão de 11/12/2026 a 31/01/2027. Conferidos 36 turnos por pessoa, de segunda a sexta, das 08h às 17h com intervalo das 12h às 13h.
- Localização obrigatória por batida de funcionário, com coordenadas, precisão estimada e link de mapa no histórico de gestão e no comprovante. TypeScript, lint, nove testes unitários e integração passaram. Hoje, Minha equipe e Painel CEO responderam por HTTP autenticado. GPS físico não testado.
