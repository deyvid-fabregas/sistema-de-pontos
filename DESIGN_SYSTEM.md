# Aécio Construtora

## Paleta

| Uso | Cores |
| --- | --- |
| Fundo e superfícies | Stone 50, branco, borda Stone 200 e sombra leve |
| Hierarquia e estrutura | Slate 900 no texto principal e na navegação, Slate 800 nas ações estruturais e Slate 600 no texto secundário |
| Ação principal | Amber 600 com texto Slate 950 e Amber 700 com texto branco no hover |
| Regular ou aprovado | Emerald 100 no fundo e Emerald 900 no texto dos indicadores |
| Pendente ou alterado | Amber 100 no fundo e Amber 950 no texto dos indicadores |
| Inconsistente ou recusado | Rose 100 no fundo e Rose 900 no texto dos indicadores |

## Tipografia e marca

Use Space Grotesk nos títulos e no relógio e Manrope no texto, nos controles e nas tabelas. O layout raiz carrega as fontes variáveis localmente. Aplique `tabular-nums` a horários, datas operacionais e totais de horas.

O componente `Brand` reúne o ícone HardHat, AÉCIO CONSTRUTORA e a assinatura “Gestão de Ponto & Escalas”. Use ícones do Lucide entre 16 e 24 px. Mantenha o rótulo visível em ações e estados. Em controles representados apenas por um ícone, forneça um nome acessível.

## Componentes

- Em Minha conta, use `Section` para reunir título, ícone de 20 px, descrição e controles relacionados. Mantenha uma coluna de até 672 px e apresente o estado com texto dentro de `.chip`.
- O `PasswordForm` reúne os três `PasswordField`, a ajuda de tamanho, o aviso de resultado e o botão de envio. Cada campo tem rótulo visível e um controle de visibilidade independente.

- Use `.check-row` no rótulo que envolve um checkbox ou radio. Toda a linha é clicável, com altura mínima de 44 px e controle nativo de 20 px alinhado ao texto.

- Use `.card` em superfícies de conteúdo e `.schedule-changed` em dias com revisões. Identifique a mudança com “Escala alterada”.
- Use `.button` para ações principais e `.secondary` para ações auxiliares. No ponto, a entrada usa âmbar, as pausas usam ardósia e a saída usa rosa. Controles comuns têm ao menos 44 px de altura e o botão de ponto tem ao menos 56 px.
- Use `.chip` e seus modificadores semânticos para estados curtos. Use `.warning` para avisos contextuais. Inclua texto para comunicar o estado.
- Use `EmptyState` nas listas sem registros, pedidos ou integrantes.
- Use `.grid-table` dentro de `.table-scroll`, com cabeçalhos de coluna e região nomeada que possa receber foco. Em telas estreitas, a rolagem fica na tabela.
- A navegação lateral fixa aparece a partir de 1024 px. A barra inferior tem quatro posições no mobile, com links diretos conforme o perfil e menu para os demais destinos quando necessário.

## Modo escuro

A interface acompanha a preferência de aparência do dispositivo. Use superfícies Slate 800 sobre Slate 900, texto Slate 100, bordas Slate 600 e âmbar para foco e ações. Os comprovantes continuam com fundo claro na impressão.
