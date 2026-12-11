// PROPOSTA A · Caderneta. A época é uma caderneta; cada mês é uma página de cromos.
import { carregar, classificacao, comPontos, melhorDoMes, evolucao, mesEscolhido, foto, fmt, mesCurto, lerRota, prepararRaiz, reduzMovimento, esc, nomeCurto, monthOnly } from './comum.js';

const R = '#/proposta-a';

export async function montar(raiz, be, partes) {
  const d = await carregar(be);
  const rota = lerRota(partes);
  const limpar = prepararRaiz(raiz, 'pp-a', 'Caderneta');
  const mes = mesEscolhido(d, rota.mes);
  const j = rota.vista === 'jogador' ? d.porId.get(rota.id) : null;

  raiz.innerHTML = `
    <div class="ca">
      <header class="ca-topo">
        <p class="ca-marca">Caderneta Sub-19</p>
        <p class="ca-clube">Leixões Sport Club</p>
      </header>
      <nav class="ca-paginas" aria-label="Páginas da caderneta (meses)">
        ${d.meses.map((m, i) => `<a href="${R}/${j ? `jogador/${encodeURIComponent(j.id)}/` : ''}${m}" ${m === mes ? 'aria-current="page"' : ''}><span class="ca-pn">${i + 1}</span>${mesCurto(m)}</a>`).join('')}
      </nav>
      <main class="ca-folha">${j ? paginaJogador(d, j, mes) : paginaMes(d, mes)}</main>
      ${d.exemplo ? '<p class="ca-nota">Dados de exemplo. Com o Supabase ligado aparecem os dados reais.</p>' : ''}
    </div>`;

  // O separador do mês aberto fica sempre à vista (no telemóvel não cabem os 6).
  const ativo = raiz.querySelector('.ca-paginas [aria-current]');
  if (ativo) ativo.parentElement.scrollLeft = ativo.offsetLeft - ativo.parentElement.clientWidth / 2 + ativo.offsetWidth / 2;
  ligarBrilho(raiz);
  colar(raiz.querySelector('.ca-cromo-mes'));
  return limpar;
}

function paginaMes(d, mes) {
  const lista = classificacao(d, mes);
  const colados = lista.filter(x => x.total > 0);
  const porColar = lista.filter(x => x.total === 0);
  const pag = d.meses.indexOf(mes) + 1;
  const m = melhorDoMes(d, mes);
  return `
    <div class="ca-cab">
      <h1>Classificação de ${monthOnly(mes).toLowerCase()}</h1>
      <p>Página ${pag} de ${d.meses.length}. ${colados.length} ${colados.length === 1 ? 'cromo colado' : 'cromos colados'}${porColar.length ? `, ${porColar.length} por colar` : ''}.</p>
    </div>
    ${m ? `
      <section class="ca-mes" aria-labelledby="ca-mes-t">
        <h2 id="ca-mes-t" class="ca-mes-t">Melhor de ${monthOnly(mes).toLowerCase()}</h2>
        <a class="ca-cromo ca-cromo-mes" href="${R}/jogador/${encodeURIComponent(m.id)}/${mes}" aria-label="Ver jogador: ${esc(m.nome)}, 1.º com ${m.total} pontos">
          <span class="ca-folha-brilho" aria-hidden="true"></span>
          <span class="ca-pos">1</span>
          <span class="ca-ft">${foto(m, 'ca-img')}</span>
          <span class="ca-faixa"><span class="ca-nome">${esc(m.nome)}</span><span class="ca-pts"><b>${fmt.format(m.total)}</b> pts</span></span>
          <span class="ca-extra">${m.vitorias} ${m.vitorias === 1 ? 'exercício ganho' : 'exercícios ganhos'}</span>
        </a>
        ${dadosMelhor(d, mes, m, colados)}
      </section>` : ''}
    ${colados.length > 1 ? `
      <ol class="ca-grelha" aria-label="Restante classificação">
        ${colados.slice(1).map(x => `
          <li><a class="ca-cromo" href="${R}/jogador/${encodeURIComponent(x.id)}/${mes}" aria-label="Ver jogador: ${esc(x.nome)}, ${x.pos}.º com ${x.total} pontos">
            <span class="ca-pos">${x.pos}</span>
            <span class="ca-ft">${foto(x, 'ca-img')}</span>
            <span class="ca-faixa"><span class="ca-nome">${esc(nomeCurto(x.nome))}</span><span class="ca-pts"><b>${fmt.format(x.total)}</b> pts</span></span>
          </a></li>`).join('')}
      </ol>` : ''}
    ${!colados.length ? '<p class="ca-vazia">Ainda não há pontos este mês.</p>' : ''}
    ${porColar.length ? `
      <h2 class="ca-sec">Por colar</h2>
      <p class="ca-sec-sub">Ainda sem pontos este mês.</p>
      <ul class="ca-grelha ca-por-colar">
        ${porColar.map(x => `<li><a class="ca-ranhura" href="${R}/jogador/${encodeURIComponent(x.id)}/${mes}" aria-label="Ver jogador: ${esc(x.nome)}, sem pontos este mês"><span class="ca-num">${x.numero ?? ''}</span><span class="ca-rnome">${esc(nomeCurto(x.nome))}</span></a></li>`).join('')}
      </ul>` : ''}`;
}

function dadosMelhor(d, mes, m, colados) {
  const seg = colados[1];
  const i = d.meses.indexOf(mes);
  const ant = i > 0 ? comPontos(d, d.meses[i - 1]).find(x => x.id === m.id) : null;
  const dif = seg ? m.total - seg.total : null;
  return `<dl class="ca-mes-dados">
    <div><dt>Pontos</dt><dd>${fmt.format(m.total)}</dd></div>
    <div><dt>Exercícios ganhos</dt><dd>${m.vitorias}</dd></div>
    ${seg ? `<div><dt>Vantagem para o 2.º</dt><dd>${dif} ${dif === 1 ? 'ponto' : 'pontos'}</dd></div>` : ''}
    ${i > 0 ? `<div><dt>Em ${monthOnly(d.meses[i - 1]).toLowerCase()}</dt><dd>${ant ? `${ant.pos}.º` : 'Sem pontos'}</dd></div>` : ''}
  </dl>`;
}

function paginaJogador(d, j, mes) {
  const ev = evolucao(d, j.id);
  const doMes = ev.find(e => e.mes === mes);
  const totalEpoca = ev.reduce((s, e) => s + e.total, 0);
  const vitEpoca = ev.reduce((s, e) => s + e.vitorias, 0);
  const melhor = ev.filter(e => e.pos).sort((a, b) => a.pos - b.pos || b.total - a.total)[0];
  return `
    <a class="ca-voltar" href="${R}/${mes}">Voltar à página de ${monthOnly(mes).toLowerCase()}</a>
    <div class="ca-jog">
      <div class="ca-cromo ca-cromo-grande">
        <span class="ca-pos">${doMes.pos ?? '–'}</span>
        <span class="ca-ft">${foto(j, 'ca-img')}</span>
        <span class="ca-faixa"><span class="ca-nome">${esc(j.nome)}</span><span class="ca-pts"><b>${fmt.format(doMes.total)}</b> pts em ${monthOnly(mes).toLowerCase()}</span></span>
      </div>
      <div class="ca-jog-txt">
        <h1>${esc(j.nome)}</h1>
        <dl class="ca-dados">
          ${j.numero != null ? `<div><dt>Número</dt><dd>${j.numero}</dd></div>` : ''}
          <div><dt>Posição em ${monthOnly(mes).toLowerCase()}</dt><dd>${doMes.pos ? `${doMes.pos}.º de ${doMes.de}` : 'Sem pontos'}</dd></div>
          <div><dt>Pontos nos últimos 6 meses</dt><dd>${fmt.format(totalEpoca)}</dd></div>
          <div><dt>Exercícios ganhos</dt><dd>${fmt.format(vitEpoca)}</dd></div>
          ${melhor ? `<div><dt>Melhor mês</dt><dd>${monthOnly(melhor.mes)}, ${melhor.pos}.º</dd></div>` : ''}
        </dl>
      </div>
    </div>
    <h2 class="ca-sec">A coleção</h2>
    <p class="ca-sec-sub">Um cromo por mês, com a posição desse mês.</p>
    <ol class="ca-colecao">
      ${ev.map(e => `<li>
        ${e.pos
          ? `<a class="ca-mini" href="${R}/${e.mes}" aria-label="${monthOnly(e.mes)}: ${e.pos}.º com ${e.total} pontos"><span class="ca-pos">${e.pos}</span><span class="ca-ft">${foto(j, 'ca-img')}</span><span class="ca-mini-pts">${fmt.format(e.total)}</span></a>`
          : `<span class="ca-ranhura ca-mini-vazio" aria-label="${monthOnly(e.mes)}: sem pontos"><span class="ca-num">${j.numero ?? ''}</span></span>`}
        <span class="ca-mini-mes ${e.mes === mes ? 'ca-atual' : ''}">${mesCurto(e.mes)}</span>
      </li>`).join('')}
    </ol>
    <table class="ca-tabela">
      <caption>Mês a mês</caption>
      <thead><tr><th scope="col">Mês</th><th scope="col">Posição</th><th scope="col">Pontos</th><th scope="col">Ex. ganhos</th></tr></thead>
      <tbody>${ev.map(e => `<tr${e.mes === mes ? ' class="ca-atual"' : ''}><th scope="row">${monthOnly(e.mes)}</th><td>${e.pos ? `${e.pos}.º` : '–'}</td><td>${fmt.format(e.total)}</td><td>${e.vitorias}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th scope="row">Total</th><td></td><td>${fmt.format(totalEpoca)}</td><td>${vitEpoca}</td></tr></tfoot>
    </table>`;
}

// O brilho metalizado segue o dedo ou o rato (movimento que responde ao toque).
function ligarBrilho(raiz) {
  const c = raiz.querySelector('.ca-cromo-mes'); if (!c) return;
  const mover = e => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
    c.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
  };
  c.addEventListener('pointermove', mover);
  c.addEventListener('pointerdown', mover);
}

// O único momento animado: o cromo do mês é "colado" quando a página abre.
function colar(c) {
  if (!c || reduzMovimento()) return;
  c.animate([
    { transform: 'rotate(-5deg) translateY(-14px) scale(1.04)', opacity: 0 },
    { transform: 'rotate(-1deg) translateY(2px) scale(1)', opacity: 1, offset: 0.7 },
    { transform: 'none', opacity: 1 },
  ], { duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards', delay: 120 });
}
