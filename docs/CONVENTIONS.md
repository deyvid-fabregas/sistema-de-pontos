# Convenções

- Use TypeScript estrito, App Router, Server Components para leituras e Server Actions para mutações da interface. API Routes devem atender integrações que realmente precisem de HTTP.
- Valide os campos de cada formulário, resolva a sessão no servidor e aplique o escopo de equipe nas consultas e nas escritas. Use os tipos e helpers de domínio em `lib/`.
- Use `America/Sao_Paulo` para interpretar e exibir datas e horários locais. Datas civis usam `YYYY-MM-DD`, horários previstos usam `HH:mm` e instantes são gravados em UTC. Um horário proposto em um ajuste é convertido no servidor.
- Nunca use o relógio do cliente para determinar a batida. Nunca sobrescreva ou exclua uma batida original. A autorização deve usar o papel e o vínculo persistidos da conta autenticada.
- Em operações administrativas, confira o papel da sessão e valide no servidor os vínculos enviados. Use a equipe atual para autorizar supervisores, verifique os papéis de quem vai liderar ou assumir ajustes e preserve os dados ao remover um vínculo. Registre novos valores de enum em uma nova migração.
- Versione migrações Prisma e o lockfile. Use português do Brasil na interface e documentação.
