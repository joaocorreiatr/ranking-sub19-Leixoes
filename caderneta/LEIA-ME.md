# Caderneta Sub-19

App para jogadores e staff verem a classificação mensal em cromos, e para os treinadores colarem as fotos.
É uma app à parte: a app principal (`../index.html`) fica como estava. Usa os **mesmos dados**: uma foto colada aqui aparece também na app do treinador e no ecrã do Surface.

## Endereço
`https://joaocorreiatr.github.io/ranking-sub19-Leixoes/caderneta/`
No telemóvel: abrir o endereço e "Adicionar ao ecrã principal" (fica com o nome "Caderneta").

## O que tem
- **Classificação do mês:** cada mês é uma página. O melhor do mês é o cromo metalizado. Quem ainda não pontuou fica "por colar".
- **Página do jogador:** a coleção dos últimos 6 meses (um cromo por mês com a posição) e a tabela mês a mês.
- **Colar fotos:** só treinadores, com o mesmo PIN da app do treinador.
  1. Toca num cromo e escolhe a foto: do rolo ou tirada na hora.
  2. Arrasta e aproxima até a cara ficar dentro do cromo.
  3. Toca em "Colar foto".

  Também dá para trocar ou tirar uma foto.
- **Recuperar fotos deste computador:** se alguém colou fotos antes de a app estar ligada à nuvem, essas fotos ficaram só no browser desse computador.
  1. Abre a Caderneta **nesse computador e nesse browser**; aparece o aviso "Este computador tem N fotos guardadas".
  2. Toca em **Recuperar fotos** e entra com o PIN.
  3. Confirma o jogador de cada foto e toca em **Enviar**.

  A app sugere o jogador pelo nome; quando não sabe, escolhes tu na lista. Nada é apagado do computador.
- **Importar várias fotos:** escolhe várias de uma vez. Se o ficheiro tiver o nome do jogador (ex.: `Martim Sousa.jpg`), fica associado sozinho, e confirmas antes de enviar.
- **Atualiza sozinha** quando o treinador regista um exercício ou alguém cola uma foto.

## Tutorial em vídeo
`docs/trailer-caderneta.mp4`: 47 segundos, vertical, para partilhar no WhatsApp.

## Ficheiros
- `index.html`, `app.js`: vistas e rotas (`#/`, `#/AAAA-MM`, `#/jogador/ID/AAAA-MM`, `#/fotos`)
- `dados.js`: lê os dados e usa o cálculo de `../js/ranking.js` sem alterações
- `cortar.js`: recorte da foto (480×480, WebP; JPEG no Safari)
- `recuperar.js`: encontra fotos guardadas no browser e sugere o jogador
- `caderneta.css`, `manifest.webmanifest`, `sw.js`

Não precisa de nada novo no Supabase: usa a função `guardar_jogador` que já existe.
