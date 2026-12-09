# Ranking Sub-19 · Leixões SC

Ranking mensal de pontos da equipa Sub-19, com:
- **Ecrã de exposição** (Surface 3): três ecrãs em rotação, 10 s cada — 1) equipa que ganhou o último exercício + treino de hoje, 2) grelha, 3) top 3 + resto.
- **Modo treinador** (telemóvel): plano do treino com exercícios, cada um com as suas equipas (por cores de colete), e registo do vencedor em tempo real.

👉 **Instalação passo a passo: [GUIA.md](GUIA.md)**

## Como está feita
- Site estático sem passo de compilação (HTML, CSS e JavaScript em módulos). Alojado no GitHub Pages.
- Dados e tempo real: [Supabase](https://supabase.com), plano grátis. A biblioteca está incluída em `vendor/` (v2.120.0).
- Sem `js/config.js` preenchido corre em **modo demonstração**: os dados ficam no browser e os separadores sincronizam entre si.
- `?demo` no endereço força o modo demonstração.

| Pasta / ficheiro | Conteúdo |
|---|---|
| `js/ecra.js` | Ecrã de exposição: layouts, fila de celebrações, animações |
| `js/treinador.js` | Modo treinador |
| `js/ranking.js` | Cálculo do ranking, desempates e setas do dia |
| `js/backend/` | `supabase.js` (nuvem) e `local.js` (demonstração) |
| `supabase/schema.sql` | Tabelas, segurança (leitura pública, escrita com PIN) e tempo real |
| `docs/especificacao.md` | Especificação (resultado da entrevista) |

## Notas técnicas
- **Desempenho no Surface 3 (Atom x7):** as animações usam só `transform` e `opacity`. O palco tem um tamanho fixo de 1280×853 e é escalado para caber no ecrã.
- **Ecrãs:** cada ecrã é desenhado de novo quando aparece, com entrada em cascata (opacidade + 10 px, 22 ms entre elementos). Os pontos contam a partir do último valor mostrado nesse ecrã. Com `prefers-reduced-motion` fica só a opacidade.
- **Fila:** um resultado novo salta para o ecrã 1; resultados seguidos ficam 5 s cada.
- **Plano do treino:** guardado em `estado['treino']` (Supabase), com cópia local no telemóvel para funcionar sem rede. Ver `js/plano.js`.
- **Fonte:** Archivo (largura variável 62–125 %), incluída em `fonts/` (licença OFL).
- **Robustez:** os registos têm um id gerado no telemóvel (reenviar não duplica). Há uma fila de envio offline no telemóvel e uma sincronização completa a cada 90 s no ecrã, para o caso de o tempo real falhar sem dar sinal.
- **Fuso:** dias e meses são calculados em `Europe/Lisbon`.
