# Três propostas de UI — planos

Base comum: vermelho, branco e preto do Leixões. Só a app do telemóvel (390 px), a funcionar também em desktop.
Rotas: `#/proposta-a`, `#/proposta-b`, `#/proposta-c` (o GitHub Pages obriga a rotas com `#`).
Cada uma tem: classificação do mês com troca de mês, página do jogador com a evolução mês a mês e o melhor do mês em destaque.

---

## A · Caderneta

A época é uma caderneta de cromos e cada mês uma página. Os jogadores com pontos têm o cromo colado, pela ordem da classificação. Quem ainda não pontuou aparece como espaço por colar, com o número da camisola tracejado.

| Cor | Hex | Uso |
|---|---|---|
| Papel | `#FFFFFF` | fundo da página |
| Tinta | `#111111` | moldura dos cromos, texto |
| Vermelho | `#C8102E` | faixa do topo e faixa do nome em cada cromo |
| Ranhura | `#B9BDC4` | contorno tracejado dos espaços por colar |
| Cinzento | `#575C63` | texto secundário |
| Metalizado | `#C9CED6` / `#F4F6F8` | só no cromo do melhor do mês |

- **Big Shoulders Display** (800): nomes nos cromos, números grandes.
- **Atkinson Hyperlegible**: todo o texto corrido e os botões (lê-se bem ao sol).

```
┌──────────────────────────────┐
│▓▓ Caderneta Sub-19 ▓▓▓▓▓▓▓▓▓▓│  faixa vermelha
│ Jan Fev Mar Abr Mai [Jun]    │  separadores de página
├──────────────────────────────┤
│  Página 6  Junho             │
│ ┌──────────────────┐         │
│ │ ░ foto ░░░░░░░░░ │ cromo   │
│ │ ░░░░░░░░░░░░░░░░ │ do mês  │
│ │▓ ANDRÉ SOARES ▓▓▓│ metal.  │
│ │ 1.º        44 pts│         │
│ └──────────────────┘         │
│ ┌────┐┌────┐┌────┐           │
│ │ 2  ││ 3  ││ 4  │  cromos   │
│ │foto││foto││foto│  3/linha  │
│ │NOME││NOME││NOME│           │
│ └────┘└────┘└────┘           │
│ ┌╌╌╌╌┐┌╌╌╌╌┐                 │
│ ╎ 17 ╎╎ 22 ╎  por colar      │
│ └╌╌╌╌┘└╌╌╌╌┘                 │
└──────────────────────────────┘
```

**Ousadia:** o cromo do melhor do mês é metalizado e o brilho segue o dedo ou o rato. É o único momento animado. O resto é uma página branca, quieta.

## B · Marcador

A classificação anunciada como no placard do estádio. O pódio do mês aparece num painel de LED por cima. O resto é uma tabela de liga, simples e branca.

| Cor | Hex | Uso |
|---|---|---|
| Painel | `#0B0B0B` | fundo do placard (só o placard) |
| LED aceso | `#FF2A2A` | letras e números do placard |
| LED apagado | `#2B1515` | a grelha de pontos por acender |
| Página | `#FFFFFF` | fundo |
| Tinta | `#111111` | tabela |
| Linha | `#E3E3E3` | separadores da tabela |

- **Doto** (matriz de pontos): só no placard.
- **Barlow Semi Condensed**: tabela, títulos, botões. Condensada para caberem nome, exercícios ganhos e pontos numa linha de 390 px.

```
┌──────────────────────────────┐
│█ JUNHO ████████████ FINAL ██│  placard LED
│█ 1 A.SOARES ██████████ 44 ██│
│█ 2 B.PIRES  ██████████ 40 ██│
│█ 3 V.MENDES ██████████ 38 ██│
├──────────────────────────────┤
│ Classificação de junho       │
│ Jan Fev Mar Abr Mai Jun      │  meses com o vencedor
│ AS  BP  AS  VM  TL  AS       │  de cada um
├──────────────────────────────┤
│ Pos Jogador         Ex  Pts  │
│  4  Martim Sousa    10   34  │
│  5  Tomás Lopes      9   34  │
│  …                           │
└──────────────────────────────┘
```

**Ousadia:** o placard. Quando a página abre, os pontos do LED acendem uma vez, linha a linha, no anúncio do melhor do mês. É o único momento animado.

## C · Relvado

A classificação desenhada dentro das linhas de meio campo, sóbria e funcional:
- A **pequena área** envolve o 1.º lugar.
- A **grande área** envolve os três primeiros.
- A **linha de meio campo** passa na mediana do plantel.
- O **círculo central** marca essa divisão.

Quem está na metade de cima está acima da mediana.

| Cor | Hex | Uso |
|---|---|---|
| Branco | `#FFFFFF` | o "relvado" (sem verde: as cores são as do clube) |
| Cal | `#111111` | linhas do campo e texto |
| Vermelho | `#C8102E` | o 1.º lugar e o jogador escolhido |
| Cinzento | `#62676E` | texto secundário |
| Sombra de zona | `#F1F2F4` | fundo da grande área |

- **Schibsted Grotesk**, uma só família: 400 no texto, 700 nos nomes, 800 nos pontos. Algarismos de largura fixa.

```
┌──────────────────────────────┐
│ Classificação de junho       │
│ [Mês anterior] [Mês seguinte]│
│┌────────────────────────────┐│  linha de fundo
││ ┌──────────────────────┐   ││
││ │┌────────────────────┐│   ││  pequena área
││ ││ 1 André Soares  44 ││   ││
││ │└────────────────────┘│   ││
││ │  2 Bernardo Pires 40 │   ││  grande área
││ │  3 Vasco Mendes   38 │   ││
││ └───────────●──────────┘   ││  marca de penálti
││   4 Martim Sousa      34   ││
││   …                        ││
│├─────────────(  )───────────┤│  meio campo = mediana
││   13 Tiago Moreira     24  ││
││   …                        ││
│└────────────────────────────┘│
└──────────────────────────────┘
```

**Ousadia:** as linhas do campo a enquadrar a tabela. Na página do jogador, a evolução é uma "corrida" desenhada no meio campo: um ponto por mês, à altura da posição. É desenhada uma vez, e é o único momento animado.

---

## Revisão: outro projeto de rankings chegaria ao mesmo sítio?

| Parte | Primeira ideia (genérica) | O que mudei |
|---|---|---|
| A · troca de mês | setas ‹ › com o nome do mês | separadores de página da caderneta, numerados pela ordem da época (Página 1 a 6) |
| A · cromos | cartões com cantos redondos e sombra | cantos retos, moldura preta grossa, margem branca de corte e sem sombra; os espaços por colar são tracejados |
| A · evolução do jogador | gráfico de linhas | a "coleção" do jogador: o mesmo cromo pequeno em cada página do mês, com a posição carimbada, e vazio nos meses sem pontos |
| B · meses | separadores com o nome do mês | cada mês mostra também as iniciais do vencedor desse mês, como num quadro de campeões |
| B · evolução do jogador | gráfico de linhas | a "forma", como nas tabelas de liga: seis quadrados com a posição de cada mês; preenchidos a preto no top 3 |
| C · tabela | linhas alternadas cinzento/branco | sem riscas: as linhas do campo fazem a separação, e a mediana é a linha do meio campo |
| C · melhor do mês | cartão de destaque por cima | o 1.º fica dentro da pequena área e é a única linha a vermelho; não há cartão extra |
| Todas | rótulos em maiúsculas espaçadas, " · ", setas → | nenhum: rótulos em frase normal, botões com o verbo ("Ver jogador", "Mês anterior") |

## Dados

- **Com o Supabase ligado:** dados reais dos últimos 6 meses.
- **Em modo demonstração:** dados de exemplo em `js/propostas/dados-exemplo.js` (24 jogadores, 6 meses), assinalados no ecrã.
- **Cálculo dos pontos:** o mesmo `js/ranking.js`, sem alterações.
