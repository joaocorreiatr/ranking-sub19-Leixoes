# Ranking Sub-19 · Leixões SC

Ranking mensal de pontos da equipa Sub-19, com:
- **Ecrã de exposição** (Surface 3): tabela em ecrã inteiro, celebrações animadas e alternância entre dois layouts.
- **Modo treinador** (telemóvel): equipas por cores de colete, registo dos exercícios ganhos em tempo real.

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
- **Animações:** a reordenação usa transições CSS (retomam a meio, se chegarem dois registos seguidos). A celebração, os confetes e a contagem dos pontos usam WAAPI.
  - Curvas: `cubic-bezier(0.23, 1, 0.32, 1)` para entradas e `cubic-bezier(0.77, 0, 0.175, 1)` para movimento.
  - Com `prefers-reduced-motion` ficam só as transições de opacidade.
- **Fila:** registos seguidos são mostrados um a um. Com fila acumulada, a celebração fica mais curta.
- **Robustez:** os registos têm um id gerado no telemóvel (reenviar não duplica). Há uma fila de envio offline no telemóvel e uma sincronização completa a cada 90 s no ecrã, para o caso de o tempo real falhar sem dar sinal.
- **Fuso:** dias e meses são calculados em `Europe/Lisbon`.
