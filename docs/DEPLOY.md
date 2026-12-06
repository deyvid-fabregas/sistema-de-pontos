# Implantação e operação

## Configuração

Use MySQL 8.4, Node 24 e armazenamento persistente para o banco e os anexos. Copie `.env.production.example` para um arquivo privado `.env.production`. Gere senhas exclusivas, configure o nome e CNPJ do empregador e monte a URL MySQL com a senha codificada para uso em URL. Gere a chave do autenticador com `openssl rand -base64 32`. Guarde uma cópia dessa chave no cofre de segredos usado para restauração. A troca da chave requer recriptografia dos segredos existentes ou novo cadastramento de autenticadores.

```sh
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
curl --fail http://127.0.0.1:3000/api/health
```

O processo da aplicação roda como o usuário node e executa as migrações antes de aceitar tráfego. A porta publicada fica no loopback. Configure um proxy reverso com HTTPS, limite de corpo suficiente para anexos de 5 MB e `SESSION_SECURE_COOKIE=true`. Quando o proxy for o único caminho de acesso, faça-o sobrescrever X-Real-IP e X-Forwarded-Proto e habilite `TRUST_PROXY_IP=true`. Confirme HSTS pelo endereço HTTPS. Restrinja o acesso aos arquivos de configuração e ao volume de uploads. O download de anexos passa pela autorização do servidor.

## Primeiro CEO

Com a aplicação em execução, use Bash para passar uma senha temporária sem gravá-la no histórico. O subshell descarta a variável ao terminar.

```bash
(
  read -rs -p 'Senha inicial do CEO: ' CEO_INITIAL_PASSWORD
  echo
  export CEO_INITIAL_PASSWORD
  docker compose --env-file .env.production -f docker-compose.prod.yml exec -T -e CEO_INITIAL_PASSWORD app npm run admin:create-ceo -- --name "Nome do responsável" --email "direcao@empresa.com.br"
)
```

No primeiro acesso, troque a senha, aceite a política de privacidade e cadastre o autenticador se CEO estiver em REQUIRE_2FA_ROLES. O comando cria apenas a conta administrativa. O seed continua exclusivo da demonstração. Para provisionar outro CEO ativo, o operador precisa informar `--permitir-outro` explicitamente.

Em uma migração de instalação existente, confira as contas e seus papéis antes de liberar acesso.

## Tarefas agendadas

Exemplo de crontab em servidor Linux. Ajuste o diretório da implantação.

```cron
*/5 * * * * cd /srv/ponto && docker compose --env-file .env.production -f docker-compose.prod.yml exec -T app npm run jobs:reminders
17 2 * * * cd /srv/ponto && docker compose --env-file .env.production -f docker-compose.prod.yml exec -T app npm run sessions:cleanup
35 2 * * * cd /srv/ponto && BACKUP_DIR=/srv/backups/ponto sh scripts/backup-mysql.sh
```

O SMTP usa TLS implícito na porta 465 e STARTTLS nas demais portas. Sem host e remetente, as notificações funcionam no aplicativo. Configure monitoramento de saída dos jobs e de respostas 503 do health check.

## Backup e restauração

O script de backup produz um dump lógico consistente do InnoDB, com permissões privadas e nome único. Em conjunto com o dump, faça snapshot do volume de anexos durante uma janela de manutenção para manter a correspondência com o banco. Armazene cópias cifradas fora da máquina e guarde separadamente a chave TOTP. Defina a retenção dos backups com o jurídico.

Para ensaiar restauração, suba uma instância isolada com volumes novos, mesma versão de MySQL e credenciais próprias. Importe o dump no banco vazio dessa instância e restaure o diretório de anexos. Dentro do diretório da implantação isolada:

```sh
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T db sh -ec 'export MYSQL_PWD="$MYSQL_PASSWORD"; exec mysql -u "$MYSQL_USER" "$MYSQL_DATABASE"' < /caminho/backup.sql
docker compose --env-file .env.production -f docker-compose.prod.yml up -d app
```

Verifique login com 2FA, leitura de um anexo, última batida e concordância entre o maior NSR e o contador. Autorize a troca de tráfego somente após a conferência.

## Observabilidade

O hook `onRequestError` em `instrumentation.ts` registra rota, método, instante e digest em JSON. Evite dados pessoais, cookies e corpos de requisição em coletores. O SDK opcional `@sentry/nextjs` aceita Next 16. Configure `SENTRY_DSN` para ativar o envio de erros do servidor. Sem DSN, a observabilidade usa apenas o log local. Os eventos usam mensagem fixa, rota, método e digest. Confirme a região, a retenção e o acesso ao projeto Sentry antes da ativação.

## Checklist de entrada em produção

- [ ] Confirmar identificação do empregador, prazo de retenção, contato do responsável por privacidade e política aplicável.
- [ ] Validar com contador ou advogado a tolerância de marcações, regras de compensação e conformidade com a Portaria 671/2021.
- [ ] Definir papéis sujeitos a 2FA, recuperar uma conta com código reserva e testar a entrega segura das senhas iniciais.
- [ ] Verificar HTTPS, cookies, CSP, origem confiável dos IPs, volumes e acesso ao MySQL apenas pela rede privada.
- [ ] Ensaiar restauração, migrações, fechamento e reabertura, SMTP, cron e alertas de falha.
- [ ] Testar a instalação da PWA e a permissão de localização em celular físico.
- [ ] Executar os testes em banco descartável; a suíte cria e exclui registros próprios.
- [ ] Teste logins com IP conhecido e desconhecido. Sem IP válido, somente o e-mail limita as tentativas. Um aviso JSON `proxy_ip_indisponivel` indica cabeçalho inválido com confiança habilitada.
- [ ] Criar o primeiro CEO pelo comando administrativo e concluir o primeiro acesso.
- [ ] Em celular físico, testar a precisão do GPS dentro e fora do raio pelo endereço HTTPS da implantação.

Use `npm run db:seed` exclusivamente em banco de demonstração, nunca em banco real. Ele executa `scripts/number-demo-punches.ts`, que grava NSR em batidas existentes ainda sem numeração.
