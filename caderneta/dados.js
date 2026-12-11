// Dados da Caderneta: os mesmos da app principal (Supabase, ou o modo demonstração).
// Só lê e usa o cálculo de js/ranking.js tal como está.
import { calcularRanking } from '../js/ranking.js';
import { monthKey, prevMonthKey } from '../js/util.js';

export const MESES_VISIVEIS = 6;

export function mesesRecentes() {
  const m = [monthKey()];
  for (let i = 1; i < MESES_VISIVEIS; i++) m.unshift(prevMonthKey(m[0]));
  return m;
}

export async function carregar(be) {
  const meses = mesesRecentes();
  const [jogadores, registos] = await Promise.all([be.getJogadores(), be.getRegistosMeses(meses)]);
  return montar(jogadores, registos, meses);
}

export function montar(jogadores, registos, meses) {
  const d = { jogadores, registos, meses };
  d.porId = new Map(jogadores.map(j => [j.id, j]));
  d.classif = new Map(meses.map(m => [m, calcularRanking(jogadores, registos, { mes: m, dia: '0000-00-00' })]));
  return d;
}

export const classificacao = (d, mes) => d.classif.get(mes) || [];
export const comPontos = (d, mes) => classificacao(d, mes).filter(x => x.total > 0);
export const melhorDoMes = (d, mes) => comPontos(d, mes)[0] || null;

export function evolucao(d, id) {
  return d.meses.map(m => {
    const lista = comPontos(d, m);
    const x = lista.find(y => y.id === id);
    return { mes: m, pos: x ? x.pos : null, total: x ? x.total : 0, vitorias: x ? x.vitorias : 0, de: lista.length };
  });
}

/** Mês pedido, ou o mais recente com pontos (ou o atual, se nenhum tiver). */
export function mesEscolhido(d, pedido) {
  if (pedido && d.meses.includes(pedido)) return pedido;
  for (let i = d.meses.length - 1; i >= 0; i--) if (comPontos(d, d.meses[i]).length) return d.meses[i];
  return d.meses[d.meses.length - 1];
}
