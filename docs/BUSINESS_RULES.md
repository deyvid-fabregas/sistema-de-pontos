# Regras de negócio

- A jornada começa pela entrada, passa pelo início e retorno das pausas previstas em ordem e termina pela saída. Em dias sem turno cadastrado, é possível registrar entrada e saída. A data de referência de um turno noturno é a data em que estava previsto começar. Uma jornada noturna aberta continua disponível até seis horas depois da saída prevista. Depois desse prazo, o histórico aceita pedidos de correção.
- A escala prevista, as batidas originais e as solicitações de ajuste são armazenadas separadamente. O resumo calcula o realizado com as correções aprovadas e indica jornadas incompletas.
- Uma alteração efetiva de escala cria uma revisão com autor, instante, valores anteriores e novos. Folga explícita pode ser registrada deixando horários e pausas em branco.
- O supervisor decide solicitações de integrantes de suas equipes. Solicitações do próprio supervisor são decididas pelo responsável daquela equipe. Autoaprovação e autorrecusa são bloqueadas no servidor.
- Ajustes podem incluir, corrigir ou excluir uma batida do cálculo. Toda decisão mantém a versão da correção, o motivo, o horário proposto, o decisor e a batida original.
- Exportação de relatórios, envio de e-mails e integração com folha de pagamento ficam fora da v1.
