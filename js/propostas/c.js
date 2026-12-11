// PROPOSTA C · Relvado. A classificação desenhada dentro das linhas do campo:
// pequena área = 1.º, grande área = pódio, linha de meio campo = mediana do plantel.
import { carregar, classificacao, comPontos, evolucao, mesEscolhido, foto, fmt, mesCurto, lerRota, prepararRaiz, reduzMovimento, esc, monthOnly } from './comum.js';
import { monthKey } from '../util.js';

const R = '#/proposta-c';
const fmt1 = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 });

export async function montar(raiz, be, partes) {
  const d = await carregar(be);
  const rota = lerRota(partes);
  const limpar = prepararRaiz(raiz, 'pp-c', 'Relvado');
  const mes = mesEscolhido(d, rota.mes);
  const j = rota.vista === 'jogador' ? d.porId.get(rota.id) : null;
  const base = j ? `${R}/jogador/${encodeURIComponent(j.id)}/` : `${R}/`;
  const i = d.meses.indexOf(mes);
  const ant = d.meses[i - 1], seg = d.meses[i + 1];

  raiz.innerHTML = `
    <div class="rv">
      <header class="rv-topo">
        <p class="rv-marca">Ranking Sub-19 <span>Leixões SC</span></p>
        <nav class="rv-mes" aria-label="Mês">
          ${ant ? `<a class="rv-btn" href="${base}${ant}">Mês anterior</a>` : '<span class="rv-btn" aria-disabled="true">Mês anterior</span>'}
          <span class="rv-mes-atual">${monthOnly(mes)}</span>
          ${seg ? `<a class="rv-btn" href="${base}${seg}">Mês seguinte</a>` : '<span class="rv-btn" aria-disabled="true">Mês seguinte</span>'}
        </nav>
      </header>
      <main class="rv-corpo">${j ? paginaJogador(d, j, mes) : paginaMes(d, mes)}</main>
      ${d.exemplo ? '<p class="rv-nota">Dados de exemplo. Com o Supabase ligado aparecem os dados reais.</p>' : ''}
    </div>`;
  desenharCorrida(raiz);
  return limpar;
}

function mediana(v) {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function linha(x, mes) {
  return `<li class="rv-l ${x.pos === 1 ? 'rv-lider' : ''}">
    <span class="rv-pos">${x.pos}</span>
    <a class="rv-nome" href="${R}/jogador/${encodeURIComponent(x.id)}/${mes}"><span class="rv-ft">${foto(x, 'rv-img')}</span><span class="rv-n">${esc(x.nome)}</span></a>
    <span class="rv-ex" title="Exercícios ganhos">${x.vitorias}</span>
    <span class="rv-pts">${fmt.format(x.total)}</span>
  </li>`;
}

function paginaMes(d, mes) {
  const lista = comPontos(d, mes);
  const zero = classificacao(d, mes).filter(x => !x.total);
  const n = lista.length;
  if (!n) return `<h1>Classificação de ${monthOnly(mes).toLowerCase()}</h1><p class="rv-vazio">Ainda não há pontos este mês.</p>`;
  const med = mediana(lista.map(x => x.total));
  const lider = lista.filter(x => x.pos === 1);
  const podio = lista.filter(x => x.pos > 1 && x.pos <= 3);
  const resto = lista.filter(x => x.pos > 3);
  // Meio campo: metade de cima do plantel (pela ordem) acima da linha.
  const metade = Math.ceil(n / 2);
  const cima = resto.filter(x => lista.indexOf(x) < metade);
  const baixo = resto.filter(x => lista.indexOf(x) >= metade);
  const fundo = baixo.length > 4 ? baixo.slice(-3) : [];
  const baixoMeio = fundo.length ? baixo.slice(0, -3) : baixo;
  return `
    <h1>Classificação de ${monthOnly(mes).toLowerCase()}</h1>
    <p class="rv-sub">${n} ${n === 1 ? 'jogador pontuou' : 'jogadores pontuaram'}${mes === monthKey() ? ', o mês ainda está a decorrer' : ''}. Pontos ao centro: ${fmt1.format(med)}.</p>
    <div class="rv-cab" aria-hidden="true"><span>Pos</span><span>Jogador</span><span>Ex.</span><span>Pts</span></div>
    <div class="rv-campo">
      <span class="rv-baliza" aria-hidden="true"></span>
      <div class="rv-area" role="group" aria-label="Grande área: os três primeiros">
        <ol class="rv-pequena" aria-label="Pequena área: o primeiro">${lider.map(x => linha(x, mes)).join('')}</ol>
        <ol class="rv-lista">${podio.map(x => linha(x, mes)).join('')}</ol>
        <span class="rv-penalti" aria-hidden="true"></span>
      </div>
      <span class="rv-meialua" aria-hidden="true"></span>
      <ol class="rv-lista rv-solta">${cima.map(x => linha(x, mes)).join('')}</ol>
      <div class="rv-meio" role="separator" aria-label="Meio campo: metade de cima e metade de baixo do plantel"><span class="rv-circulo" aria-hidden="true"></span></div>
      <ol class="rv-lista rv-solta">${baixoMeio.map(x => linha(x, mes)).join('')}</ol>
      ${fundo.length ? `<span class="rv-meialua rv-meialua-baixo" aria-hidden="true"></span><div class="rv-area rv-area-baixo"><ol class="rv-lista">${fundo.map(x => linha(x, mes)).join('')}</ol></div>` : ''}
      <span class="rv-baliza rv-baliza-baixo" aria-hidden="true"></span>
    </div>
    <p class="rv-legenda">A pequena área tem o 1.º e a grande área o pódio. A linha do meio divide o plantel ao meio. Ex. são os exercícios ganhos, o primeiro desempate.</p>
    ${zero.length ? `<h2>Sem pontos este mês</h2><ul class="rv-zero">${zero.map(x => `<li><a href="${R}/jogador/${encodeURIComponent(x.id)}/${mes}">${esc(x.nome)}</a></li>`).join('')}</ul>` : ''}`;
}

function paginaJogador(d, j, mes) {
  const ev = evolucao(d, j.id);
  const e = ev.find(x => x.mes === mes);
  const total = ev.reduce((s, x) => s + x.total, 0);
  const vit = ev.reduce((s, x) => s + x.vitorias, 0);
  const N = Math.max(...ev.map(x => x.de), 3);
  // SVG: meio campo vertical. y = posição (1 junto à baliza), x = mês.
  const W = 340, H = 300, top = 26, bot = 22, l = 24, r = 24;
  const y = p => top + ((p - 1) / Math.max(1, N - 1)) * (H - top - bot);
  const x = k => l + (k / (ev.length - 1)) * (W - l - r);
  const pontos = ev.map((v, k) => (v.pos ? [x(k), y(v.pos), v, k] : null));
  // Linha da corrida: segmentos só entre meses seguidos com pontos.
  let dPath = '', aberto = false;
  pontos.forEach(pt => { if (!pt) { aberto = false; return; } dPath += `${aberto ? 'L' : 'M'}${pt[0].toFixed(1)},${pt[1].toFixed(1)}`; aberto = true; });
  const yMeio = y((N + 1) / 2);
  return `
    <a class="rv-voltar" href="${R}/${mes}">Voltar à classificação de ${monthOnly(mes).toLowerCase()}</a>
    <div class="rv-jog">
      <span class="rv-ft rv-ft-grande">${foto(j, 'rv-img')}</span>
      <div>
        <h1>${esc(j.nome)}</h1>
        <p class="rv-sub">${j.numero != null ? `Número ${j.numero}. ` : ''}${e.pos ? `${e.pos}.º em ${monthOnly(mes).toLowerCase()} com ${fmt.format(e.total)} pontos.` : `Sem pontos em ${monthOnly(mes).toLowerCase()}.`}</p>
      </div>
    </div>
    <h2>A corrida dos últimos 6 meses</h2>
    <p class="rv-sub">Quanto mais perto da baliza, melhor a posição. A linha do meio é o centro do plantel.</p>
    <figure class="rv-fig">
      <svg class="rv-svg" viewBox="0 0 ${W} ${H + 24}" role="img" aria-label="Posição por mês: ${ev.map(v => `${monthOnly(v.mes)} ${v.pos ? `${v.pos}.º` : 'sem pontos'}`).join(', ')}">
        <rect x="1" y="1" width="${W - 2}" height="${H - 2}" class="rv-s-linha"/>
        <rect x="${W * 0.2}" y="1" width="${W * 0.6}" height="${(y(3.5) - 1).toFixed(1)}" class="rv-s-area"/>
        <rect x="${W * 0.36}" y="1" width="${W * 0.28}" height="${(y(1.5) - 1).toFixed(1)}" class="rv-s-linha"/>
        <line x1="1" x2="${W - 1}" y1="${yMeio.toFixed(1)}" y2="${yMeio.toFixed(1)}" class="rv-s-linha"/>
        <circle cx="${W / 2}" cy="${yMeio.toFixed(1)}" r="28" class="rv-s-linha"/>
        <path d="${dPath}" class="rv-s-corrida"/>
        ${pontos.map(pt => (pt ? `<g class="rv-s-ponto ${pt[2].mes === mes ? 'atual' : ''}"><circle cx="${pt[0].toFixed(1)}" cy="${pt[1].toFixed(1)}" r="13"/><text x="${pt[0].toFixed(1)}" y="${(pt[1] + 4.5).toFixed(1)}">${pt[2].pos}</text></g>` : '')).join('')}
        ${ev.map((v, k) => `<text class="rv-s-mes ${v.mes === mes ? 'atual' : ''}" x="${x(k).toFixed(1)}" y="${H + 18}">${mesCurto(v.mes)}</text>${v.pos ? '' : `<text class="rv-s-sem" x="${x(k).toFixed(1)}" y="${H - 8}">sem pts</text>`}`).join('')}
      </svg>
    </figure>
    <table class="rv-tabela">
      <caption>Mês a mês</caption>
      <thead><tr><th scope="col">Mês</th><th scope="col">Posição</th><th scope="col">Ex.</th><th scope="col">Pontos</th></tr></thead>
      <tbody>${ev.map(v => `<tr class="${v.mes === mes ? 'rv-atual' : ''}"><th scope="row"><a href="${R}/jogador/${encodeURIComponent(j.id)}/${v.mes}">${monthOnly(v.mes)}</a></th><td>${v.pos ? `${v.pos}.º` : '–'}</td><td>${v.vitorias}</td><td>${fmt.format(v.total)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th scope="row">Total</th><td></td><td>${vit}</td><td>${fmt.format(total)}</td></tr></tfoot>
    </table>`;
}

// O único momento animado: a corrida desenha-se uma vez.
function desenharCorrida(raiz) {
  const p = raiz.querySelector('.rv-s-corrida');
  if (!p || reduzMovimento() || !p.getTotalLength) return;
  const len = p.getTotalLength();
  if (!len) return;
  p.style.strokeDasharray = len;
  p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 1100, delay: 150, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'backwards' });
}
