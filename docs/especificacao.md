# Ranking Mensal Sub-19 — Leixões SC · Especificação

## 1. Objetivo

Mostrar num Surface 3 o ranking mensal de pontos dos jogadores Sub-19, atualizado em tempo real durante o treino. Um treinador regista os pontos noutro aparelho (telemóvel). Cada registo dispara uma celebração animada no ecrã, para que os pontos tenham impacto naquele treino.

## 2. Contexto e restrições

| Item | Valor |
|---|---|
| Ecrã de exposição | Microsoft Surface 3: 10,8", 1920×1280, Atom x7 (fraco), 4 GB RAM, Windows 10 x64 |
| Aparelho do treinador | Telemóvel (um ou vários treinadores) |
| Rede | **Pode ser diferente nos dois aparelhos.** Surface: Wi-Fi do clube ou hotspot. Telemóvel: dados móveis ou Wi-Fi do clube. ⇒ sincronização **pela nuvem**, não pela rede local. |
| Plantel | ~25 jogadores, com foto (fornecida pelo utilizador) |
| Orçamento | Gratuito (planos grátis) |
| Contas | O utilizador cria as contas com o email do clube, seguindo um guia passo a passo |

## 3. Arquitetura

- **Frontend:** site estático (HTML + CSS + JavaScript simples, sem framework pesada) alojado no **GitHub Pages**. Uma só app com duas rotas:
  - `/#/ecra`: modo exposição (Surface)
  - `/#/treinador`: modo treinador (telemóvel)
- **Backend:** **Supabase** (plano grátis)
  - Postgres para os dados
  - Realtime para enviar as alterações ao ecrã em < 1 s
  - Storage para as fotos
- **Instalável como PWA:** no Surface abre em janela própria e em ecrã inteiro; no telemóvel fica como ícone no ecrã inicial.
- **Privacidade:** o link do modo exposição é o suficiente para ver (decisão do utilizador: "link secreto chega"). Só a escrita está protegida por PIN.

### Segurança da escrita
- A chave pública do Supabase permite só **leitura**.
- Todas as escritas passam por funções RPC (`security definer`) que validam o PIN do treinador (guardado como hash) antes de gravar.
- Cada treinador tem nome e PIN próprios, e o nome fica gravado em cada registo (auditoria).

## 4. Modelo de dados

```
jogadores        (id, nome, alcunha?, numero?, foto_url, ativo, criado_em)
treinadores      (id, nome, pin_hash, ativo)
exercicios_tpl   (id, nome, pontos_padrao, usado_em)          -- memória de nomes, opcional
registos         (id, criado_em, treinador_id, tipo['exercicio'|'ajuste'],
                  nome_exercicio, anulado bool, anulado_em, anulado_por)
pontos           (id, registo_id, jogador_id, pontos int, lugar int?, equipa_cor?)
equipas_atuais   (jogador_id, cor)                            -- estado das equipas durante o treino
```

- **Total mensal** = soma de `pontos` cujo registo não foi anulado e cujo `criado_em` cai no mês civil atual (fuso **Europe/Lisbon**).
- **Reinício mensal automático:** nada é apagado. O mês é um filtro, por isso no dia 1 todos começam do zero sem ação de ninguém.
- **Histórico:** qualquer mês anterior pode ser recalculado e consultado.
- **"Hoje"** = registos do dia civil atual (Lisboa).
- **Ajuste manual** (editar pontos à mão) = registo do tipo `ajuste` com +/- pontos para um jogador. Mantém o histórico auditável em vez de sobrescrever totais.

## 5. Regras de pontuação

- Os pontos ganham-se **apenas a ganhar exercícios**. Não há pontos por presença nem pontos negativos.
  - Exceção: os ajustes manuais do treinador podem corrigir para baixo um erro.
- **Exercício de equipa** (o caso normal): todos os jogadores da equipa vencedora recebem os pontos do exercício.
- **Exercício individual** (raro): o treinador escolhe os jogadores e atribui-lhes os pontos.
- **Várias equipas:** por defeito só o 1.º lugar pontua. Opção (escondida em "Mais"): pontos para o 2.º e 3.º lugar.
- **Empate:** por defeito 0 pontos. Opção: pontos parciais para as equipas empatadas, com valor à escolha (sugestão: metade, arredondada para cima).
- **Desempate no ranking:** 1) mais pontos → 2) **mais exercícios ganhos no mês** → 3) ordem alfabética.

## 6. Modo treinador (telemóvel)

Feito para usar com uma mão, no campo, à pressa. Botões grandes (≥ 48 px) e contraste alto ao sol.

### 6.1 Entrada
- Escolher treinador → PIN de 4–6 dígitos. A sessão fica lembrada no aparelho até terminar a sessão.

### 6.2 Ecrã principal: "Registar exercício"
1. **Equipas (cores de colete):** chips de cor, por exemplo Laranja, Verde, Azul, Amarelo e Sem colete. Cada jogador é um cartão com foto. Tocar num jogador muda-o para a cor selecionada.
   - As equipas **persistem** (`equipas_atuais`) até alguém as mudar, porque podem manter-se entre exercícios.
   - Ação rápida: "Limpar equipas".
   - Jogadores ausentes: marcar como "fora hoje" para não aparecerem nas equipas.
2. **Exercício:** nome opcional. Aparecem sugestões dos nomes já usados (`exercicios_tpl`), sem ser preciso preparar nada antes. Os pontos ficam pré-preenchidos com o último valor usado para esse nome.
3. **Resultado:** tocar na cor vencedora e depois em "Registar". Opções avançadas:
   - Empate (escolher equipas e pontos parciais)
   - 2.º e 3.º lugar
   - Individual (escolher jogadores soltos)
4. Confirmação visual: "Laranja +3 · 6 jogadores". O ecrã do Surface celebra em < 1 s.

### 6.3 Outras ações
- **Anular último registo:** botão sempre visível durante ~2 min após o registo. Depois disso, a anulação faz-se a partir da lista "Registos de hoje", onde qualquer registo pode ser anulado. Anular também atualiza o ecrã, com uma animação de recuo e sem celebração.
- **Editar pontos à mão:** escolher jogador → +/- valor → motivo opcional.
- **Jogadores:** adicionar, editar ou desativar jogadores e carregar as fotos. A foto é cortada em quadrado e redimensionada para 256 px WebP no próprio browser antes do envio.
- **Histórico:** ranking final de cada mês anterior.
- **Importação inicial:** carregar de uma vez o ficheiro de nomes e as fotos enviadas pelo utilizador.

## 7. Modo exposição (Surface)

### 7.1 Identidade visual
- Fundo escuro (quase preto), **vermelho Leixões** como cor principal, branco no texto, **dourado** (1.º), prata (2.º) e bronze (3.º).
- Tipografia condensada e forte para nomes e números, legível a 3–5 m.
- Emblema do clube, se o utilizador o fornecer.

### 7.2 Dois layouts que alternam a cada ~20 s
- **A · Pódio + lista:** top 3 com fotos grandes num pódio; os restantes (4.º–25.º) numa grelha compacta de 2 colunas. Todos visíveis sem scroll.
- **B · Grelha única:** todos os jogadores em cartões iguais (foto, nome, pontos), ordenados.
- A alternância **pausa** durante celebrações e retoma 20 s depois da última.

### 7.3 Informação em cada jogador
- Posição, foto, nome e pontos do mês.
- **Pontos de hoje** (ex.: `+8 hoje`) em destaque discreto.
- **Seta de subida/descida** com o número de posições ganhas ou perdidas **hoje** (comparação com a posição no início do dia).

### 7.4 Elementos fixos
- Cabeçalho: "Ranking Sub-19 · Dezembro 2026".
- Faixa **"Jogador do mês" anterior**, com foto e pontos finais. Fica visível nos primeiros dias do mês e depois num canto discreto.
- **Indicador de ligação:** ponto discreto que só aparece quando a ligação se perde ("Sem ligação — a tentar novamente"). Ao voltar, a app sincroniza sozinha e anima as diferenças.
- Botão **ecrã inteiro**, que desaparece após 3 s sem toque.
- **Wake Lock API** para o ecrã não adormecer. Há também instruções para as definições de energia do Windows.

### 7.5 Celebração (o momento principal)
Quando chega um registo novo:
1. **Destaque (~1,5–2 s):** faixa na cor da equipa com "EQUIPA LARANJA +3" e o nome do exercício. As fotos dos vencedores entram em sequência (escalonadas ~40 ms) e soa um **som curto**.
2. **Reordenar (~0,6–0,8 s):** os cartões deslizam para a nova posição (técnica FLIP) e os pontos contam até ao novo valor. As setas atualizam-se.
3. Se **mudar o 1.º lugar**, há um destaque extra ao novo líder, com brilho dourado e uma pequena chuva de confetes (≤ 40 partículas).
4. Vários registos seguidos **entram numa fila** e são mostrados um a um, sem se sobreporem nem se perderem.
5. **Anulação:** sem celebração. Os pontos descem a contar e a tabela reordena-se.

**Som:** o browser exige um primeiro toque para permitir áudio. No arranque, o Surface mostra "Tocar para começar", que também ativa o ecrã inteiro.

### 7.6 Desempenho (Surface 3 é fraco)
- Animar **apenas `transform` e `opacity`**. Nada de `backdrop-filter`, sombras animadas ou blur animado.
- Fotos em 256 px WebP e pré-carregadas.
- Respeitar `prefers-reduced-motion`.
- Objetivo: 60 fps durante o reordenar com 25 cartões no Edge do Surface 3. Validar no aparelho real.

## 8. Instalação no Surface

1. Abrir o link no Microsoft Edge → "Instalar esta aplicação" (PWA).
2. Abrir a app → tocar em "Tocar para começar" (entra em ecrã inteiro).
3. Windows: Definições → Sistema → Energia: ecrã e suspensão em "Nunca" quando ligado à corrente.
4. Opcional: ocultar automaticamente a barra de tarefas e iniciar a app com o Windows.
5. Opcional (mais robusto): Edge em modo quiosque (`msedge --kiosk <url> --edge-kiosk-type=fullscreen`).

## 9. Casos-limite

- Registo feito sem rede no telemóvel: fica em fila local, com o aviso "a enviar…", e é enviado quando a rede voltar. Não pode haver registos duplicados (id gerado no telemóvel).
- Dois treinadores registam ao mesmo tempo: ambos entram e o ecrã mostra-os em fila.
- Surface reinicia ou perde rede: ao voltar carrega o estado completo e retoma.
- Jogador desativado a meio do mês: sai do ecrã, mas os pontos ficam no histórico.
- Treino a atravessar a meia-noite ou a viragem do mês: conta a hora do registo, em Lisboa.
- Equipa vencedora sem jogadores: o botão "Registar" fica desativado.

## 10. Fora de âmbito (v1)

- Estatísticas avançadas e gráficos de evolução.
- Contas individuais para jogadores.
- Notificações push.

## 11. Entregáveis

1. Código da app (repositório GitHub) e deploy no GitHub Pages.
2. Script SQL do Supabase (tabelas, funções RPC com PIN, políticas de leitura, Realtime).
3. Guia passo a passo em português: criar contas, colar chaves, importar jogadores e fotos, preparar o Surface.
4. Dados de demonstração para testar antes do primeiro treino.

## 12. Questões em aberto

- Emblema e materiais oficiais do clube: usar ou fazer um visual genérico com as cores?
- Lista de nomes e fotos (formato: nome do ficheiro = nome do jogador).
- Valor padrão de pontos por exercício (sugestão: 3).
