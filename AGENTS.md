<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Regras do projeto

Antes de planejar ou alterar o projeto, leia `docs/README.md`, `docs/ARCHITECTURE.md`, `docs/BUSINESS_RULES.md`, `docs/CONVENTIONS.md` e `docs/PROGRESS.md`, nessa ordem. Confira o status, os diffs e o histórico recente do Git para preservar alterações existentes. Atualize `docs/PROGRESS.md` ao concluir.

- Valide sessão, papel e escopo no servidor. O CEO cria equipes, troca lideranças, transfere funcionários e supervisores e administra contas, registros e escalas globalmente. Supervisores podem cadastrar funcionários, vincular funcionários sem equipe, remover vínculos e consultar batidas e editar escalas nas equipes que lideram. Preserve as contas, as batidas e o histórico de escala ao mudar vínculos.
- Ponto do CEO é opcional e independe de escala. A ausência de batidas do CEO não gera pendência. Nos demais papéis, a entrada exige turno no dia e só é liberada nos dez minutos anteriores ao início previsto ou depois dele. Use o relógio do servidor em UTC e apresente os horários em `America/Sao_Paulo`.
- Registre as batidas dentro da transação que verifica a sequência e a disponibilidade da entrada. Preserve os registros originais e a cadeia de aprovação de ajustes por equipe.
