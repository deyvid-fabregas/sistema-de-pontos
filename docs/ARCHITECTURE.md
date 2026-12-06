# Arquitetura

```text
app/                  App Router, páginas em Server Components e Server Actions
lib/                  Prisma, sessões, consultas e regras de ponto e calendário
prisma/               Schema, migrações MySQL e seed fictício
scripts/              Verificação dos fluxos principais
docker-compose.yml    MySQL 8.4 LTS
```

Next.js com React, TypeScript e Tailwind CSS. O Prisma conecta a aplicação ao MySQL. Os componentes de servidor consultam o banco e os formulários chamam Server Actions.

O login verifica a senha usando scrypt e gera um token opaco aleatório. O navegador recebe um cookie HttpOnly e o banco armazena apenas o hash do token com prazo de validade. Cada leitura e mutação protegida resolve a sessão no servidor.

Consultas pessoais sempre usam o ID da sessão. Uma equipe é administrada pelo supervisor associado a ela. Ajustes passam pelo supervisor dessa equipe ou pelo responsável associado quando o solicitante é o próprio supervisor. A decisão exige uma conta diferente da conta solicitante.

O painel `/ceo` valida o papel e permite cadastro de equipes, troca de supervisor responsável e transferência de vínculos. O painel `/equipe` valida o papel de supervisor e limita as consultas de escala e batidas ao vínculo atual com as equipes que ele lidera. Ambos usam o mesmo componente de histórico e a mesma rotina de revisão de escala.

`Team.supervisorId` define quem lidera e administra a equipe. `User.teamId` define a equipe à qual a pessoa pertence, inclusive quando é supervisora. A criação de contas usa a função scrypt do seed e trata e-mails duplicados com a restrição do banco. Nas mudanças de vínculo e em mutações que dependem do supervisor atual, o servidor bloqueia as linhas de pessoa e equipe necessárias antes de verificar e gravar a mudança.

A batida ocorre dentro de `prisma.$transaction`. A transação bloqueia a linha da pessoa com `SELECT ... FOR UPDATE`, recalcula o dia e a próxima ação e compara com o formulário apresentado. Se a ação for entrada, também consulta o papel atual e compara o relógio do servidor com o início previsto menos dez minutos, com exceção do CEO. A chave única por pessoa, dia de referência e ação também é aplicada pelo MySQL. Escritas de escala e decisões de ajuste usam o mesmo bloqueio por pessoa para serializar alterações relacionadas.

O módulo de acesso serializa o login por e-mail e endereço em LoginLock, verifica a senha e registra LoginAttempt na mesma transação que cria a sessão. A desativação bloqueia os CEOs ativos e a conta afetada. A troca de senha revalida a sessão dentro do lock da pessoa. A decisão de ajuste guarda o papel do decisor no momento da decisão.

As operações de folha adquirem o lock de PeriodClose antes de gravar. PeriodEvent conserva o histórico de fechamento. Os anexos ficam em armazenamento privado com nome aleatório e assinatura de arquivo verificada. A rota de download consulta o proprietário e o escopo atual no banco.

PunchCounter serializa a numeração global após o bloqueio da pessoa. Uma reversão desfaz conjuntamente o número reservado e a batida. AuditLog registra as mudanças na transação do domínio. LoginEvent conserva os eventos de acesso. A exportação CSV e a página imprimível usam o mesmo cálculo e filtro de escopo.

A gestão usa locks de pessoa e equipe, auditoria transacional e revisão por dia. O lote reaproveita changeShift em uma transação compartilhada. A pré-visualização do CSV não persiste dados, e a confirmação verifica novamente o escopo. O servidor calcula a distância geográfica e avalia a política de IP no registro da batida.

Notificações são persistidas junto à operação de origem. O cron deduplica por destinatário e chave do evento, verifica escalas e processa e-mails pendentes com reserva temporária. O service worker usa cache apenas para recursos públicos do shell e a página offline.

O TOTP usa as primitivas do Node, AES-256-GCM com vínculo ao ID da conta e hashes de códigos de recuperação. A verificação ocorre sob o mesmo lock da autenticação. O proxy injeta um nonce de CSP por resposta dinâmica. A instrumentação emite erros em JSON com rota e identificador. O health check executa SELECT 1 e retorna 503 quando o banco está indisponível.
