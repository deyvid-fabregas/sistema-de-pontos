# Ponto e Escala

Sistema de ponto e escala em português do Brasil, com Next.js App Router, React, TypeScript, Tailwind CSS, Prisma e MySQL 8.4 LTS.

## Rodar localmente

Pré-requisitos: Node.js 22.13 ou mais recente na série 22, ou Node.js 24 ou superior, com npm e Docker Compose.

1. Copie `.env.example` para `.env`. No PowerShell, use `Copy-Item .env.example .env`. No Linux ou macOS, use `cp .env.example .env`.
2. Instale as dependências e suba o banco:

   ```sh
   npm ci
   docker compose up -d --wait
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

3. No PC, abra `http://localhost:3000`. Para testar em um celular, inicie o app com `npm run dev -- --hostname 0.0.0.0`, conecte ambos à mesma rede e acesse `http://IP-DO-PC:3000` no celular. Defina `DEV_ALLOWED_ORIGINS` no `.env` com o IP ou os nomes de host adicionais, separados por vírgulas, e reinicie o servidor. A lista é vazia por padrão e vale somente fora de produção. No Windows, o IPv4 da rede aparece em `ipconfig`. O firewall do PC precisa permitir a porta 3000 nessa rede privada. O MySQL fica vinculado à interface local.

O relógio exibido e os horários informados usam São Paulo. Os instantes persistidos usam UTC. As credenciais abaixo são fictícias e destinadas ao banco de demonstração.

## Contas de demonstração

Senha para todas as contas: `PontoDemo#2026`.

| Papel | Nome | E-mail |
| --- | --- | --- |
| Funcionária | Ana Beatriz Lima | `ana@ponto.example` |
| Funcionário | Lucas Pereira | `lucas@ponto.example` |
| Supervisora | Marina Costa | `marina@ponto.example` |
| Responsável por ajustes | Rafael Nunes | `rafael@ponto.example` |
| CEO | Helena Duarte | `ceo@ponto.example` |

## Roteiro no PC e no celular

1. Entre como Ana em **Hoje**. Em dia de trabalho, registre a entrada a partir de dez minutos antes do início previsto, inicie e encerre as pausas e registre a saída. Em folga ou sem turno, a entrada fica bloqueada. Para observar a proteção contra duplicidade, abra **Hoje** com Ana nos dois dispositivos antes de enviar a mesma batida nos dois.
2. Em **Minha escala**, veja a quarta-feira da semana atual, com a alteração gerada pelo seed. No **Histórico**, escolha as datas da semana anterior para conferir as batidas originais e consideradas. Abra um dia e envie um ajuste para uma batida de sua escolha.
3. Em uma sessão separada, entre como Marina. Em **Minha equipe**, selecione Ana e salve um turno ou uma folga. Use o filtro de datas para consultar as batidas da pessoa selecionada. Reabra **Minha escala** como Ana para ver quem alterou e os horários anteriores e novos.
4. Como Marina, abra **Resumo semanal** e navegue uma semana para trás. Veja a entrada sem saída de Ana na quinta-feira e o pedido pendente. Em **Ajustes**, decida o pedido e confira o resultado no resumo e no histórico de Ana.
5. Entre como Rafael e decida o pedido de ajuste de entrada de Marina. A decisão aparece no histórico de Marina, mantendo o horário original. A fila de Marina mostra os pedidos dos funcionários da equipe.
6. Entre como Helena. Em **Hoje**, registre ponto mesmo sem turno. Em **Administração**, crie uma conta de teste, selecione uma pessoa para editar sua escala e confira a revisão. Use os filtros de equipe, pessoa e datas para consultar batidas e pedidos de ajuste.

Use duas sessões de navegador ou o PC e o celular para trocar de papel sem perder a outra sessão. O seed prepara a semana atual e a anterior, e mantém as escalas já cadastradas ao ser executado novamente.

## Montar e administrar equipes

- **CEO:** em **Administração → Gestão de equipes**, informe o nome, selecione um supervisor e um responsável por ajustes e clique em **Criar equipe**. Se precisar, crie antes as contas desses papéis em **Criar conta**. Use **Alterar liderança** para substituir quem administra uma equipe e **Vincular, transferir ou remover integrante** para mudar o vínculo de um funcionário ou supervisor. O vínculo de um supervisor define sua própria equipe, enquanto a liderança define quais equipes ele pode administrar.
- **Supervisor:** em **Minha equipe**, use **Cadastrar novo funcionário** para criar e vincular uma conta ou **Vincular funcionário existente** para adicionar pelo e-mail quem já tem conta e está sem equipe. **Remover da equipe** desfaz o vínculo e mantém a conta e os registros. Selecione um integrante para consultar o histórico de ponto por período e alterar a escala e os horários.

## Verificação

```sh
npm run typecheck
npm run lint
npm run build
npm run test:integration
```

O teste de integração usa o MySQL configurado no `.env`, cria registros próprios e os remove ao terminar. Execute em um banco de teste descartável já migrado. A remoção de batidas de teste consome números da sequência NSR. Consulte [PROGRESS.md](PROGRESS.md) para ver os resultados da implementação.

O sistema exporta o espelho mensal e envia notificações por SMTP quando configurado. A integração com folha de pagamento continua fora do escopo.

## Documentação do projeto

Antes de alterar o projeto, leia em ordem o roteiro acima e os documentos a seguir.

1. [Arquitetura](ARCHITECTURE.md)
2. [Regras de negócio](BUSINESS_RULES.md)
3. [Convenções](CONVENTIONS.md)
4. [Progresso](PROGRESS.md)

Codex, GitHub Copilot, Claude Code e Cursor têm instruções no repositório para seguir essa ordem. Ao concluir uma alteração, registre o resultado e as verificações em [Progresso](PROGRESS.md).

O Codex encontra as regras do projeto no `AGENTS.md` da raiz.

## Contas e sessões

Como supervisor, abra **Minha equipe → Autorizações de entrada**. Escolha o dia, carregue a lista e marque os funcionários das equipes que você lidera. Use **Salvar para as pessoas marcadas** para aplicar o intervalo ou **Restaurar horário normal das marcadas** para revogá-lo.

No **Painel CEO → Escalas e auditoria → Autorizações de entrada**, escolha a data e clique em **Carregar pessoas do dia**. Marque um ou mais funcionários ou supervisores com turno, preencha **Liberar a partir de** e **Permitir até** e clique em **Salvar para as pessoas marcadas**. A lista mostra o turno e a autorização vigente de cada pessoa. Por exemplo, uma autorização das 10:00 às 13:00 aceita a entrada até 13:00:59 de São Paulo. Para revogar em lote, marque as pessoas e clique em **Restaurar horário normal das marcadas**.

Em **Minha conta**, altere a senha. Para desativar ou reativar uma conta, selecione a pessoa nos filtros do **Painel CEO**. Use `npm run sessions:cleanup` para remover sessões vencidas. Ative `TRUST_PROXY_IP=true` somente se a aplicação aceitar conexões exclusivamente de um proxy que sobrescreve X-Real-IP com o endereço do cliente. Sem IP confiável, o limite é aplicado somente por e-mail.

O painel CEO fecha e reabre meses. Em **Afastamentos**, solicite folga, férias ou atestado e acompanhe a aprovação. O atestado exige anexo PDF, JPG, PNG ou WEBP de até 5 MB. As variáveis `ADJUSTMENT_MAX_DAYS` (30) e `LATE_TOLERANCE_MINUTES` (0) controlam o prazo e o indicador de atraso. Configure `UPLOAD_DIR` em diretório privado persistente fora da pasta pública e inclua-o no backup.

Configure `COMPANY_NAME` e `COMPANY_CNPJ` antes de registrar batidas. Use **Hoje** ou **Histórico** para imprimir um comprovante e **Espelho mensal** para baixar o CSV ou imprimir por pessoa ou equipe. Em **Painel CEO**, consulte as operações auditadas e os acessos. Use `npm run db:seed` exclusivamente em banco de demonstração, nunca em banco real. Ele executa `scripts/number-demo-punches.ts`, que grava NSR em batidas existentes ainda sem numeração.

Em **Gestão de pessoal**, o CEO edita contas, equipes, feriados e políticas de localização. Supervisores e CEO podem importar CSV com cabeçalho `nome;e-mail;equipe`, administrar seus modelos e aplicar escalas por período. Para copiar uma semana, informe uma semana de origem e um destino de segunda a domingo. No celular, o navegador precisa de contexto seguro para compartilhar localização.

Rode `npm run jobs:reminders` a cada cinco minutos. Para enviar e-mail, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` e `SMTP_FROM`. O sino mostra notificações dentro do sistema. A aparência acompanha o modo escuro do dispositivo. A aplicação instalada informa quando está offline e exige conexão para registrar o ponto.

No primeiro acesso, registre a ciência da política em **Minha conta**. A mesma página permite configurar o autenticador e exportar seus dados. Rode `npm run test:unit` para os testes de domínio. Consulte [Deploy e operação](DEPLOY.md) para configuração de produção, cron e restauração.

Configure `TEST_DATABASE_URL` em `.env.test.local` para os testes de integração e HTTP. Use uma base descartável com nome terminado em `_test` e aplique as migrações nela antes dos testes. Em CI, `DATABASE_URL` já aponta para `ponto_test`. A separação impede que o descarte de batidas sintéticas consuma NSRs na base da aplicação. Depois do build, `npm run test:http` verifica o fluxo HTTP com uma conta temporária.
