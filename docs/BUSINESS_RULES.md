# Regras de negócio

- A jornada começa pela entrada, passa pelo início e retorno das pausas previstas em ordem e termina pela saída. Funcionários, supervisores e responsáveis por ajustes precisam ter turno no dia. O servidor libera a entrada dez minutos antes do início previsto, inclusive, e até o fim do turno. Folga ou falta de escala bloqueiam a entrada. A data de referência de um turno noturno é a data em que estava previsto começar. Uma jornada noturna aberta continua disponível até seis horas depois da saída prevista. Depois desse prazo, o histórico aceita pedidos de correção nos perfis que podem solicitá-los. Uma entrada considerada depois do fim previsto é sinalizada como “Entrada fora do turno”, não como atraso.
- O ponto do CEO é opcional e independente de escala ou atraso. A ausência de batidas do CEO não gera inconsistência de ausência. Batidas efetivamente iniciadas ainda aparecem no resumo.
- A escala prevista, as batidas originais e as solicitações de ajuste são armazenadas separadamente. O resumo calcula o realizado com as correções aprovadas e indica jornadas incompletas.
- Uma alteração efetiva de escala cria uma revisão com autor, instante, valores anteriores e novos. Folga explícita pode ser registrada deixando horários e pausas em branco.
- O CEO cria equipes com um supervisor e um responsável por ajustes, pode substituir o supervisor responsável e vincular, transferir ou desvincular funcionários e supervisores. A equipe de vínculo de um supervisor é independente das equipes que ele lidera. O CEO pode criar contas de qualquer papel, consultar histórico, resumo semanal e pedidos de ajuste de todas as contas e editar a escala de qualquer usuário.
- O supervisor cadastra novas contas de funcionário nas equipes que lidera e pode vincular funcionários sem equipe pelo e-mail. Também pode remover funcionários dessas equipes, consultar suas batidas por período e editar turnos, folgas e pausas dos integrantes sob sua responsabilidade. Mudanças de liderança e transferências diretas entre equipes são feitas pelo CEO.
- Remover ou transferir um integrante mantém a conta, as escalas, as batidas e os pedidos de ajuste. A autorização de supervisão e o encaminhamento dos pedidos pendentes seguem o vínculo atual. O CEO pode decidir qualquer pedido de outra pessoa. Pedidos sem equipe e pedidos do responsável por ajustes seguem para o CEO.
- O supervisor decide solicitações de integrantes de suas equipes. Solicitações do próprio supervisor são decididas pelo responsável daquela equipe. Autoaprovação e autorrecusa são bloqueadas no servidor.
- Qualquer funcionário, supervisor ou responsável por ajustes pode solicitar atestado para si mesmo. O pedido fica pendente; o funcionário é revisado pelo supervisor da equipe, o supervisor pelo responsável por ajustes da equipe, e o CEO pode decidir pedidos de qualquer outra pessoa. O CEO não solicita atestado para si por não haver aprovador. Pedidos próprios notificam os responsáveis da cadeia e também o CEO; lançamento direto do supervisor da equipe ou do CEO para outra pessoa nasce aprovado.
- Todo atestado, pedido ou lançamento direto, exige anexo de até 5 MB validado pelo conteúdo: PDF, JPEG/JPG, PNG ou WEBP. O arquivo não se torna confiável por causa da extensão ou do MIME enviado pelo navegador.
- Atestado aprovado abona os dias cobertos e credita as horas previstas. Atestado pendente não abona a falta e aparece como “Atestado em análise”; atestado recusado não abona nada e o dia continua sujeito à falta. Criação e decisão continuam bloqueadas quando qualquer mês do período está fechado.
- Ajustes podem incluir, corrigir ou excluir uma batida do cálculo. Toda decisão mantém a versão da correção, o motivo, o horário proposto, o decisor e a batida original.
- A integração com sistemas externos de folha de pagamento continua fora do escopo.

## Acesso e segregação

O supervisor também pode conceder, editar e revogar a autorização diária, individualmente ou em lote, para funcionários ativos das equipes que lidera. O servidor confere a liderança e os vínculos atuais ao salvar o lote.

Para funcionários e supervisores, o CEO pode substituir a janela de entrada de um dia com turno previsto. A autorização contém a data, o início e o último minuto permitido em São Paulo. Somente a entrada daquele turno usa essa janela. Alterações e revogações ficam na auditoria. Em outros dias vale a regra normal da escala.

Contas existentes mantêm a senha. Novos cadastros exigem troca no primeiro acesso. A pessoa informa a senha atual e escolhe uma nova de 10 a 128 caracteres. A troca encerra as demais sessões. O supervisor consulta sua própria escala e o CEO a edita.

A desativação preserva vínculos e registros. O último CEO ativo e os responsáveis atuais pela supervisão ou pelos ajustes de equipes precisam de substituição antes da desativação.

O login usa janelas móveis por e-mail e por IP. Cinco falhas em 15 minutos bloqueiam por 15 minutos a partir da quinta falha. Dez falhas na última hora estendem o bloqueio até 30 minutos após a última falha. Tentativas bloqueadas ficam registradas e não prolongam a janela.

## Integridade da folha

O mês da data de referência precisa estar aberto para editar escalas, decidir ou solicitar ajustes e registrar afastamentos. Uma proposta de horário em outro mês também exige esse mês aberto. Afastamentos verificam todos os meses do intervalo. O histórico de fechamento registra cada transição. Supervisores só alteram escala de hoje em diante. A entrada operacional é permitida até o fim do turno, inclusive.

O prazo de ajuste é contado em dias civis de São Paulo. O padrão é 30 dias. O CEO é isento do prazo e está sujeito ao fechamento. A confirmação de intervalo inferior a 1 h em jornada acima de 6 h, descanso inferior a 11 h ou trabalho acima de 10 h fica registrada na revisão da escala.

O saldo diário é realizado menos previsto. Uma jornada incompleta aguarda correção. Um dia passado sem batidas desconta o previsto, exceto para CEO. Afastamento aprovado credita as horas previstas. O banco soma os saldos dos meses fechados até o mês consultado. A tolerância operacional de atraso tem padrão zero. A CLT trata de 5 minutos por marcação e limite de 10 minutos por dia. Confirme com o contador a aplicação à folha. [CLT, art. 58, § 1º](https://planalto.gov.br/ccivil_03/decreto-lei/del5452compilado.htm)

O NSR é global e atribuído dentro da transação de registro. As batidas anteriores à migração recebem números por instante e ID. O comprovante utiliza a identificação disponível ao registrar a batida. O aplicativo fornece comprovante e espelho gerencial. A conformidade completa com a Portaria MTP 671/2021 e os arquivos AFD e AEJ exige validação com contador ou advogado.

A importação cria exclusivamente funcionários. O sistema valida novamente as linhas e bloqueia as equipes ao confirmar. As senhas temporárias são exibidas no download da confirmação. A aplicação em lote é atômica, preserva os dias sem escala na origem e pula feriados por padrão. A geocerca compara a distância ao raio e a precisão declarada ao limite LOCATION_MAX_ACCURACY_METERS (150 m por padrão, inclusive quando a configuração é inválida). Acima do limite, registra “Precisão baixa”. Problemas simultâneos são exibidos juntos. REGISTRAR aceita batidas com ressalvas e BLOQUEAR as impede. A geocerca é um indicador, não uma prova de presença. A localização enviada pelo navegador pode ser falsificada. Em BLOQUEAR, localização ausente para uma equipe com geocerca ou IP fora da lista impede a batida.

Lembretes são gerados nos dez minutos anteriores ao turno. O job detecta saída pendente após o horário previsto e verifica os dois dias anteriores. Afastamentos aprovados dispensam lembrete. O SMTP é opcional. Após falha entre a entrega SMTP e a confirmação no banco, o servidor pode receber novamente uma mensagem com o mesmo Message-ID. Os indicadores agrupam pelos vínculos atuais e excluem dias abonados da base de absenteísmo.

A configuração de 2FA expira em dez minutos e exige a senha atual. O login aceita um código TOTP de 6 dígitos por janela de 30 segundos, com margem de uma janela e rejeição de reuso, ou um código de recuperação de uso único. Com `REQUIRE_2FA_ROLES` configurado, a pessoa só acessa as áreas operacionais após ativar o segundo fator. A versão da política precisa ser aceita para liberar acesso. O prazo legal de retenção deve ser definido com o jurídico antes de configurar `RETENTION_DAYS`. A anonimização cadastral mantém registros originais e auditoria, que ainda podem conter dados pessoais sujeitos a retenção própria.

O resumo do revisor mostra os supervisores designados como líderes das equipes sob sua revisão, inclusive quando o vínculo pessoal do supervisor é com outra equipe. A fila de ajustes continua seguindo o vínculo do solicitante.

O proxy exclusivo deve sobrescrever X-Real-IP e X-Forwarded-Proto. Sem IP confiável, o bloqueio usa somente o e-mail. Tentativas alheias podem bloquear temporariamente uma conta específica. Em equipes com lista permitida, IP desconhecido gera “IP indisponível” e impede a batida apenas em BLOQUEAR.

O comando administrativo considera apenas CEOs ativos para exigir `--permitir-outro`. O e-mail permanece único mesmo em contas inativas. Batidas anteriores sem status de localização aparecem como “Sem avaliação”, sem reclassificação retroativa.

Cada batida de funcionário exige coordenadas e precisão do aparelho, inclusive sem equipe e no modo REGISTRAR. O navegador solicita uma posição a cada envio. O histórico de gestão e o comprovante exibem o local da batida original dentro do escopo de acesso.
