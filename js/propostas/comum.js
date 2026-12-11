// Dados e utilitários comuns às três propostas de UI.
// Só lê dados e usa o cálculo de js/ranking.js tal como está (não muda a pontuação).
import { calcularRanking } from '../ranking.js';
import { monthKey, prevMonthKey, monthName, monthOnly, esc, iniciais, nomeCurto, corAvatar } from '../util.js';

export { esc, iniciais, nomeCurto, monthName, monthOnly };

let cache = null;
/** Últimos 6 meses. Com Supabase: dados reais; em demonstração: dados de exemplo (js/propostas/dados-exemplo.js). */
export async function carregar(be) {
  if (cache && Date.now() - cache.em < 60e3) return cache;
  let d;
  if (be.modo === 'demo') {
    const { gerarExemplo } = await import('./dados-exemplo.js');
    d = { ...gerarExemplo(), exemplo: true };
  } else {
    const meses = [monthKey()];
    for (let i = 0; i < 5; i++) meses.unshift(prevMonthKey(meses[0]));
    const [jogadores, registos] = await Promise.all([be.getJogadores(), be.getRegistosMeses(meses)]);
    d = { jogadores, registos, meses, exemplo: false };
  }
  d.em = Date.now();
  d.porId = new Map(d.jogadores.map(j => [j.id, j]));
  d.classif = new Map(d.meses.map(m => [m, calcularRanking(d.jogadores, d.registos, { mes: m, dia: '0000-00-00' })]));
  cache = d;
  return d;
}

/** Classificação do mês: todos os jogadores ativos, ordenados (os sem pontos no fim). */
export const classificacao = (d, mes) => d.classif.get(mes) || [];
export const comPontos = (d, mes) => classificacao(d, mes).filter(x => x.total > 0);
export const melhorDoMes = (d, mes) => comPontos(d, mes)[0] || null;

/** Evolução de um jogador: posição, pontos e vitórias em cada mês (null quando não pontuou). */
export function evolucao(d, id) {
  return d.meses.map(m => {
    const lista = comPontos(d, m);
    const x = lista.find(y => y.id === id);
    return { mes: m, pos: x ? x.pos : null, total: x ? x.total : 0, vitorias: x ? x.vitorias : 0, de: lista.length };
  });
}

/** Mês pedido no endereço, ou o mais recente com pontos. */
export function mesEscolhido(d, pedido) {
  if (pedido && d.meses.includes(pedido)) return pedido;
  for (let i = d.meses.length - 1; i >= 0; i--) if (comPontos(d, d.meses[i]).length) return d.meses[i];
  return d.meses[d.meses.length - 1];
}

export function foto(j, cls = '') {
  return j?.foto
    ? `<img class="${cls}" src="${esc(j.foto)}" alt="" decoding="async">`
    : `<span class="${cls} sem-foto" style="--av:${corAvatar(j?.id || '')}" aria-hidden="true">${esc(iniciais(j?.nome))}</span>`;
}

export const fmt = new Intl.NumberFormat('pt-PT');
export const mesCurto = m => monthOnly(m).slice(0, 3);

/** Lê "#/proposta-x/jogador/ID/AAAA-MM" ou "#/proposta-x/AAAA-MM". */
export function lerRota(partes) {
  if (partes[0] === 'jogador') return { vista: 'jogador', id: decodeURIComponent(partes[1] || ''), mes: partes[2] };
  return { vista: 'classificacao', mes: partes[0] };
}

/** Coloca o tema da proposta na raiz e devolve uma função para limpar. */
export function prepararRaiz(raiz, classe, titulo) {
  raiz.className = `pp ${classe}`;
  document.body.className = `pagina-proposta ${classe}-body`;
  document.title = `${titulo} | Ranking Sub-19`;
  scrollTo(0, 0);
  return { destruir() { document.title = 'Ranking Sub-19 | Leixões SC'; } };
}

export const reduzMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
