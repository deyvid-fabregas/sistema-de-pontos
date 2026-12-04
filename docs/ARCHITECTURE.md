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

A batida ocorre dentro de `prisma.$transaction`. A transação bloqueia a linha do funcionário com `SELECT ... FOR UPDATE`, recalcula o dia e a próxima ação e compara com o formulário apresentado. A chave única por pessoa, dia de referência e ação também é aplicada pelo MySQL. Escritas de escala e decisões de ajuste usam o mesmo bloqueio por pessoa para serializar alterações relacionadas.
