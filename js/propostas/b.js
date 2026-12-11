// PROPOSTA B · Marcador. O pódio anunciado num placard de LED; o resto é uma tabela de liga.
import { carregar, classificacao, comPontos, melhorDoMes, evolucao, mesEscolhido, foto, fmt, mesCurto, lerRota, prepararRaiz, reduzMovimento, esc, nomeCurto, monthOnly, iniciais } from './comum.js';
import { monthKey } from '../util.js';

const R = '#/proposta-b';
/** "Guilherme Nunes" → "G NUNES" (como nos placards). */
const nomePlacard = n => { const p = nomeCurto(n).split(' '); return (p.length > 1 ? `${p[0][0]} ${p[p.length - 1]}` : p[0]).toUpperCase(); };
const estadoMes = m => (m === monthKey() ? 'A DECORRER' : 'FINAL');

export async function montar(raiz, be, partes) {
  const d = await carregar(be);
  const rota = lerRota(partes);
  const limpar = prepararRaiz(raiz, 'pp-b', 'Marcador');
  const mes = mesEscolhido(d, rota.mes);
  const j = rota.vista === 'jogador' ? d.porId.get(rota.id) : null;

  raiz.innerHTML = `
    <div class="mb">
      ${j ? placardJogador(d, j, mes) : placardMes(d, mes)}
      <main class="mb-corpo">${j ? paginaJogador(d, j, mes) : paginaMes(d, mes)}</main>
      ${d.exemplo ? '<p class="mb-nota">Dados de exemplo. Com o Supabase ligado aparecem os dados reais.</p>' : ''}
    </div>`;
  const ativo = raiz.querySelector('.mb-meses [aria-current]');
  if (ativo) ativo.parentElement.scrollLeft = ativo.offsetLeft - ativo.parentElement.clientWidth / 2 + ativo.offsetWidth / 2;
  acender(raiz);
  return limpar;
}

function linhaLed(cls, a, b, c) {
  return `<p class="mb-l ${cls}"><span class="mb-a">${a}</span><span class="mb-b">${b}</span><span class="mb-c">${c}</span></p>`;
}

function placardMes(d, mes) {
  const top = comPontos(d, mes).filter(x => x.pos <= 3).slice(0, 4); // empatados no 3.º entram todos (até 4 linhas)
  const leitura = top.length ? top.map(x => `${x.pos}.º ${x.nome}, ${x.total} pontos`).join('; ') : 'ainda sem pontos';
  return `
    <section class="mb-placard" aria-label="Placard de ${monthOnly(mes).toLowerCase()}: ${esc(leitura)}">
      <div class="mb-ecra" aria-hidden="true">
        ${linhaLed('mb-cab', '', monthOnly(mes).toUpperCase(), estadoMes(mes))}
        ${top.length ? top.map(x => linhaLed('', x.pos, esc(nomePlacard(x.nome)), x.total)).join('') : linhaLed('', '', 'SEM PONTOS', '')}
      </div>
    </section>`;
}

function placardJogador(d, j, mes) {
  const e = evolucao(d, j.id).find(x => x.mes === mes);
  return `
    <section class="mb-placard" aria-label="Placard: ${esc(j.nome)}, ${e.pos ? `${e.pos}.º em ${monthOnly(mes).toLowerCase()} com ${e.total} pontos` : `sem pontos em ${monthOnly(mes).toLowerCase()}`}">
      <div class="mb-ecra" aria-hidden="true">
        ${linhaLed('mb-cab', '', esc(nomePlacard(j.nome)), j.numero != null ? `Nº${j.numero}` : '')}
        ${linhaLed('', '', `${mesCurto(mes).toUpperCase()} ${e.pos ? `${e.pos}º` : '--'}`, e.total)}
        ${linhaLed('', '', 'EX GANHOS', e.vitorias)}
      </div>
    </section>`;
}

function navMeses(d, mes, j) {
  return `<nav class="mb-meses" aria-label="Meses">
    ${d.meses.map(m => {
      const v = melhorDoMes(d, m);
      return `<a href="${R}/${j ? `jogador/${encodeURIComponent(j.id)}/` : ''}${m}" ${m === mes ? 'aria-current="page"' : ''} aria-label="${monthOnly(m)}${v ? `, venceu ${esc(v.nome)} com ${v.total} pontos` : ', sem pontos'}">
        <span class="mb-m">${mesCurto(m)}</span>
        <span class="mb-v">${v ? `${esc(iniciais(v.nome))} ${v.total}` : '–'}</span>
      </a>`;
    }).join('')}
  </nav>`;
}

function paginaMes(d, mes) {
  const lista = classificacao(d, mes);
  const n = lista.filter(x => x.total > 0).length;
  const ultimoPodio = lista.filter(x => x.pos <= 3 && x.total).pop();
  return `
    <h1>Classificação de ${monthOnly(mes).toLowerCase()}</h1>
    <p class="mb-sub">${n ? `${n} ${n === 1 ? 'jogador pontuou' : 'jogadores pontuaram'}.${mes === monthKey() ? ' O mês ainda está a decorrer.' : ''}` : 'Ainda não há pontos este mês.'}</p>
    ${navMeses(d, mes, null)}
    <table class="mb-tabela">
      <caption class="mb-sr">Classificação de ${monthOnly(mes).toLowerCase()}</caption>
      <thead><tr><th scope="col" class="mb-tp">Pos</th><th scope="col" class="mb-tj">Jogador</th><th scope="col" class="mb-te" title="Exercícios ganhos">Ex.</th><th scope="col" class="mb-tt">Pts</th></tr></thead>
      <tbody>
        ${lista.map(x => `<tr class="${x.pos <= 3 && x.total ? 'mb-top' : ''} ${x === ultimoPodio ? 'mb-corte' : ''} ${x.total ? '' : 'mb-zero'}">
          <td class="mb-tp">${x.total ? x.pos : '–'}</td>
          <th scope="row" class="mb-tj"><a href="${R}/jogador/${encodeURIComponent(x.id)}/${mes}"><span class="mb-ft">${foto(x, 'mb-img')}</span><span class="mb-nome">${esc(x.nome)}</span></a></th>
          <td class="mb-te">${x.vitorias}</td>
          <td class="mb-tt">${fmt.format(x.total)}</td>
        </tr>`).join('')}
      </tbody>
    </table>
    <p class="mb-legenda">Ex. = exercícios ganhos no mês, o primeiro critério de desempate.</p>`;
}

function paginaJogador(d, j, mes) {
  const ev = evolucao(d, j.id);
  const total = ev.reduce((s, e) => s + e.total, 0);
  const vit = ev.reduce((s, e) => s + e.vitorias, 0);
  return `
    <a class="mb-voltar" href="${R}/${mes}">Voltar à classificação de ${monthOnly(mes).toLowerCase()}</a>
    <div class="mb-jog">
      <span class="mb-ft mb-grande">${foto(j, 'mb-img')}</span>
      <div><h1>${esc(j.nome)}</h1><p class="mb-sub">${j.numero != null ? `Número ${j.numero}. ` : ''}${fmt.format(total)} pontos e ${vit} exercícios ganhos nos últimos 6 meses.</p></div>
    </div>
    <h2>Forma</h2>
    <p class="mb-sub">Posição em cada mês. A preto, os meses no pódio.</p>
    <ol class="mb-forma">
      ${ev.map(e => `<li><a href="${R}/jogador/${encodeURIComponent(j.id)}/${e.mes}" class="${e.pos && e.pos <= 3 ? 'mb-pod' : ''} ${e.pos ? '' : 'mb-semp'} ${e.mes === mes ? 'mb-atual' : ''}" aria-label="${monthOnly(e.mes)}: ${e.pos ? `${e.pos}.º` : 'sem pontos'}"><b>${e.pos ?? '–'}</b></a><span>${mesCurto(e.mes)}</span></li>`).join('')}
    </ol>
    <table class="mb-tabela mb-meses-t">
      <caption class="mb-sr">${esc(j.nome)} mês a mês</caption>
      <thead><tr><th scope="col" class="mb-tj">Mês</th><th scope="col" class="mb-tp">Pos</th><th scope="col" class="mb-te">Ex.</th><th scope="col" class="mb-tt">Pts</th></tr></thead>
      <tbody>${ev.map(e => `<tr class="${e.mes === mes ? 'mb-atual' : ''}"><th scope="row" class="mb-tj">${monthOnly(e.mes)}</th><td class="mb-tp">${e.pos ? `${e.pos}.º` : '–'}</td><td class="mb-te">${e.vitorias}</td><td class="mb-tt">${fmt.format(e.total)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th scope="row" class="mb-tj">Total</th><td class="mb-tp"></td><td class="mb-te">${vit}</td><td class="mb-tt">${fmt.format(total)}</td></tr></tfoot>
    </table>
    ${navMeses(d, mes, j)}`;
}

// O único momento animado: as linhas do placard acendem uma vez, da esquerda para a direita.
function acender(raiz) {
  if (reduzMovimento()) return;
  raiz.querySelectorAll('.mb-l').forEach((l, i) => {
    l.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
      { duration: 700, delay: 150 + i * 260, easing: 'steps(18, end)', fill: 'backwards' });
  });
}
