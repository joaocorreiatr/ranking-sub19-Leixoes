# Guia de instalação — Ranking Sub-19

Tempo total: cerca de 30 minutos. Não é preciso saber programar.
Usa o **email do clube** em todas as contas.

São duas contas gratuitas:
- **GitHub**: guarda a app e põe-na online num endereço próprio.
- **Supabase**: guarda os pontos e faz a ligação em tempo real entre o telemóvel e o Surface.

---

## Passo 0 — Experimentar primeiro (opcional, 2 minutos)

Antes de criar contas, podes ver a app a funcionar em **modo demonstração**. Neste modo os dados ficam só no browser.

1. Faz o passo 2 (GitHub Pages) e abre o endereço no computador.
2. Abre **dois separadores**: num escolhe "Ecrã de exposição" e no outro "Treinador" (PIN **1234**).
3. Forma equipas, regista um exercício e vê a celebração no outro separador.

> Em modo demonstração **o telemóvel não comunica com o Surface**. Para isso é preciso o Supabase (passo 3).

---

## Passo 1 — Criar a conta GitHub e carregar a app

1. Vai a **github.com** → *Sign up* e cria a conta.
2. Carrega no **+** (canto superior direito) → *New repository*.
   - Nome: `ranking-sub19-Leixoes` (já criado)
   - Escolhe **Public**. O GitHub Pages gratuito exige repositório público. Não fica lá nenhum dado de jogadores: os dados vivem no Supabase.
   - Carrega em *Create repository*.
3. Na página do repositório, carrega em *uploading an existing file*.
4. Arrasta **todo o conteúdo** da pasta `ranking-sub19` (as pastas `css`, `js`, `icons`, `vendor`, `supabase`, `assets` e os ficheiros `index.html`, `manifest.webmanifest`, `sw.js`, …).
5. Carrega em *Commit changes*.

## Passo 2 — Pôr a app online (GitHub Pages)

1. No repositório: **Settings** → **Pages**.
2. Em *Branch* escolhe `main` e a pasta `/ (root)` → **Save**.
3. Espera 1–2 minutos. Aparece o endereço, algo como:
   `https://joaocorreiatr.github.io/ranking-sub19-Leixoes/`

Guarda este endereço: é o mesmo para o Surface e para o telemóvel.

## Passo 3 — Criar a base de dados (Supabase)

1. Vai a **supabase.com** → *Start your project* e entra com a conta GitHub.
2. *New project*:
   - Name: `ranking-sub19`
   - Database Password: gera uma e guarda-a num sítio seguro (a app não precisa dela).
   - Region: **West EU (Ireland)** ou **Central EU (Frankfurt)**.
   - *Create new project* e espera ~2 minutos.
3. No menu lateral abre o **SQL Editor** → *New query*.
4. Abre o ficheiro `supabase/schema.sql`, copia **tudo**, cola e carrega em **Run**. Deve aparecer *Success*.
5. Vai a **Project Settings** → **API** (ou *Data API*) e copia dois valores:
   - **Project URL** (ex.: `https://abcdefgh.supabase.co`)
   - **anon public** key (um texto comprido que começa por `eyJ…`; nas versões novas chama-se *publishable key* e começa por `sb_publishable_…`)

## Passo 4 — Ligar a app à base de dados

1. No GitHub, abre o ficheiro `js/config.js` → ícone do lápis (*Edit*).
2. Cola os dois valores entre as plicas:
   ```js
   supabaseUrl: 'https://abcdefgh.supabase.co',
   supabaseAnonKey: 'eyJhbGciOi…',
   ```
3. *Commit changes*. Em 1–2 minutos a app está ligada.

> A chave *anon* pode estar no site: só permite **ler**. Para escrever é sempre preciso o PIN de um treinador.
> **Nunca** coloques a chave *service_role* (ou *secret*) neste ficheiro.

## Passo 5 — Telemóvel do treinador

1. Abre o endereço da app no telemóvel → **Treinador**.
2. Na primeira vez aparece **"Primeiro acesso"**: cria o teu nome e PIN (4 a 6 números).
3. Instala no ecrã inicial:
   - **Android (Chrome)**: menu ⋮ → *Adicionar ao ecrã principal*.
   - **iPhone (Safari)**: botão partilhar → *Adicionar ao ecrã principal*.
4. Em **Plantel**:
   - **Importar fotos**: escolhe todas as fotos de uma vez. O **nome do ficheiro** é o nome do jogador, por exemplo `10 - João Silva.jpg` (número opcional). As fotos são reduzidas automaticamente.
   - Ou **Colar nomes**, um por linha, e mais tarde **toca no jogador** para lhe pôr a foto.
5. Adjuntos: **Mais** → **Adicionar treinador**. Cada um tem o seu nome e PIN, e o nome fica gravado em cada registo.

## Passo 6 — Surface 3 (ecrã de exposição)

1. Liga o Surface à rede do clube (ou ao hotspot) e abre o **Microsoft Edge**.
2. Abre o endereço da app → **Ecrã de exposição**.
3. Instala como app: menu **⋯** → *Aplicações* → **Instalar este site como aplicação**. Fica um ícone no ambiente de trabalho e no menu Iniciar.
4. Abre a app e toca em **"Tocar para começar"**. Isto liga o ecrã inteiro e o som; o browser exige um toque antes de poder tocar som.
5. **Impedir que o ecrã se desligue** (importante):
   - *Definições* → *Sistema* → *Energia e suspensão*:
     - "Quando ligado à corrente, desligar o ecrã após" → **Nunca**
     - "Quando ligado à corrente, o PC entra em suspensão após" → **Nunca**
   - Deixa o Surface **ligado ao carregador** durante a exposição.
6. Opcional:
   - *Definições* → *Personalização* → *Barra de tarefas* → **Ocultar automaticamente a barra de tarefas**.
   - Arrancar a app com o Windows: carrega em `Win + R`, escreve `shell:startup` e arrasta para essa pasta o atalho da app que está no ambiente de trabalho.

### Alternativa mais "blindada": modo quiosque do Edge
Cria um atalho no ambiente de trabalho com este destino (troca o endereço):
```
"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --kiosk "https://joaocorreiatr.github.io/ranking-sub19-Leixoes/#/ecra" --edge-kiosk-type=fullscreen
```
Para sair do modo quiosque: `Alt + F4`.

---

## Como se usa no treino

**Antes do treino (ou no início): preparar os exercícios** — separador **Treino** no telemóvel.
1. **Criar o primeiro exercício**: nome (opcional) e pontos por vitória.
2. Formar as **equipas desse exercício**: escolhe a cor (ex.: Laranja) e toca nos jogadores. "Não treina" marca quem faltou (vale para o treino todo).
3. **+ Novo** para o exercício seguinte: começa com as mesmas equipas do anterior; muda só quem troca de equipa. "Copiar anterior" volta a copiá-las.

**Durante o treino**

| Quando | O treinador faz (telemóvel) | O Surface mostra |
|---|---|---|
| Fim de um exercício | Toca no exercício (em cima) → toca na **equipa que ganhou** → **Registar**. A app passa sozinha ao exercício seguinte. | Salta para o ecrã **1 · Exercício**: equipa vencedora, pontos, fotos e um som |
| As equipas mudam | Abre o exercício e toca nos jogadores com outra cor | — |
| Engano | **Anular** (aparece no topo durante 2 min), ou no exercício → "Anular resultado", ou separador **Hoje** | Aviso "Resultado anulado"; os pontos descem |
| Empate / 2.º e 3.º lugar / individual | **Empate**, **Lugares** ou **Individual** em "Resultado" | Cada equipa com os seus pontos |
| Corrigir pontos | **Mais** → Ajuste manual | Aviso "Ajuste de pontos" |

**O Surface roda três ecrãs, 10 segundos cada:**
1. **Exercício** — a equipa que ganhou o último exercício e a lista do treino de hoje (feitos, a seguir, por jogar). Sem resultados ainda, mostra o top 5 do mês.
2. **Grelha** — todos os jogadores, com pontos, "+N hoje" e setas de subida/descida.
3. **Top 3 + resto** — pódio em destaque e a restante classificação.

Quem ganhou o último exercício aparece com contorno verde nos ecrãs 2 e 3. Se chegarem dois resultados seguidos, cada um fica 5 s no ecrã 1.

- O ranking **recomeça a 0 no dia 1 de cada mês** sem ser preciso fazer nada. O histórico fica em **Mais** → **Histórico**.
- **Desempate**: primeiro os pontos, depois o número de exercícios ganhos no mês, depois a ordem alfabética.
- **Sem rede no telemóvel?** Resultados e alterações às equipas ficam guardados ("A enviar…") e seguem sozinhos quando a rede voltar.
- **Sem rede no Surface?** Aparece "Sem ligação". Quando a rede volta, atualiza-se sozinho.

## Gestão (telemóvel)

- **Plantel → tocar num jogador:** mudar ou remover a foto, nome, número, "Entra no ranking" (desligar quando um jogador sai: o histórico fica) e **Eliminar jogador** (apaga de vez; os pontos dele deixam de contar).
- **Treino:** setas ‹ › mudam a ordem dos exercícios; **Repetir treino de DD/MM** copia os exercícios e as equipas do último treino.
- **Mais → Treinadores:** adicionar, remover e **Mudar o meu PIN**.
- **Mais → Histórico → Exportar para Excel (CSV):** classificação do mês escolhido.

### Ninguém sabe o PIN?
No Supabase, abre o **SQL Editor** e corre (troca o nome e o PIN):
```sql
update treinadores set pin_hash = extensions.crypt('1234', extensions.gen_salt('bf')) where nome = 'Mister';
```

## Emblema do clube (opcional)
Guarda o emblema como `assets/emblema.png` (fundo transparente, ~256×256), carrega-o no GitHub e em `js/config.js` escreve `emblema: 'assets/emblema.png'`. Aparece no canto do ecrã. Sem ele, é usado um ícone genérico.

## Problemas comuns
| Sintoma | Solução |
|---|---|
| O ecrã diz "Demonstração" | O `js/config.js` ainda está vazio ou tem erros (passo 4). |
| "PIN errado" | Confirma o PIN. Cada tentativa errada demora ~1 s de propósito. |
| O Surface não atualiza | Vê se aparece "Sem ligação". Se ficou muito tempo sem rede, fecha e volta a abrir a app. |
| Não toca som | É preciso tocar uma vez em "Tocar para começar" sempre que a app abre. |
| Projeto Supabase "pausado" | No plano grátis, um projeto **sem uso durante 7 dias** é pausado. Entra em supabase.com e carrega em *Restore*. Nas férias, abre a app uma vez por semana. |
