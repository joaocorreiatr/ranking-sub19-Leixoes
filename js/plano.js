// Plano do treino de hoje: lista de exercícios, cada um com as SUAS equipas.
// Guardado em estado['treino'] (sincronizado entre treinadores e lido pelo ecrã).
//
// { dia: 'AAAA-MM-DD', fora: [idJogador], atual: idExercicio,
//   exercicios: [{ id, nome, pontos, equipas: { idJogador: cor }, registo: idRegisto | null }] }
import { dayKey } from './util.js';

export const CHAVE_TREINO = 'treino';

export const planoVazio = () => ({ dia: dayKey(), fora: [], atual: null, exercicios: [] });

/** Devolve o plano se for de hoje; um plano de outro dia não serve. */
export function planoDeHoje(v) {
  if (!v || v.dia !== dayKey() || !Array.isArray(v.exercicios)) return planoVazio();
  return { fora: [], atual: null, ...v, exercicios: v.exercicios.map(e => ({ equipas: {}, registo: null, ...e })) };
}

/** Agrupa as entradas de um registo por equipa/lugar/pontos, vencedores primeiro. */
export function grupos(entradas) {
  const m = new Map();
  for (const e of entradas || []) {
    const k = `${e.c}|${e.l}|${e.p}`;
    if (!m.has(k)) m.set(k, { c: e.c, l: e.l, p: e.p, ids: [] });
    m.get(k).ids.push(e.j);
  }
  const ordem = l => (l === 1 ? 0 : l === 0 ? 1 : l ?? 9);
  return [...m.values()].sort((a, b) => ordem(a.l) - ordem(b.l) || b.p - a.p);
}
