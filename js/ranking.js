// Cálculo do ranking a partir dos registos.
// Registo: { id, criado_em, tipo: 'exercicio'|'ajuste', nome, entradas: [{ j, p, l, c }], anulado }
//   j = id do jogador, p = pontos, l = lugar (1,2,3; 0 = empate), c = cor da equipa (ou null)
import { dayKey, monthKey } from './util.js';

/** Conta como "exercício ganho" (critério de desempate). */
const ehVitoria = (r, e) => r.tipo === 'exercicio' && e.p > 0 && e.l === 1;

function ordenar(lista, chave) {
  lista.sort((a, b) => {
    const [ta, wa] = chave(a), [tb, wb] = chave(b);
    return tb - ta || wb - wa || a.nome.localeCompare(b.nome, 'pt');
  });
  // Posição partilhada só quando pontos e vitórias são iguais (1, 2, 2, 4).
  const pos = new Map();
  lista.forEach((x, i) => {
    const prev = lista[i - 1];
    const igual = prev && chave(prev)[0] === chave(x)[0] && chave(prev)[1] === chave(x)[1];
    pos.set(x.id, igual ? pos.get(prev.id) : i + 1);
  });
  return pos;
}

/**
 * @returns lista ordenada: { id, nome, foto, numero, total, vitorias, hoje, pos, delta }
 * delta = posições ganhas hoje (positivo = subiu).
 */
export function calcularRanking(jogadores, registos, { mes = monthKey(), dia = dayKey() } = {}) {
  const st = new Map();
  for (const j of jogadores) {
    if (!j.ativo) continue;
    st.set(j.id, { id: j.id, nome: j.nome, foto: j.foto, numero: j.numero, total: 0, vitorias: 0, hoje: 0, ini: 0, iniV: 0 });
  }
  for (const r of registos) {
    if (r.anulado || monthKey(r.criado_em) !== mes) continue;
    const hoje = dayKey(r.criado_em) === dia;
    for (const e of r.entradas || []) {
      const s = st.get(e.j); if (!s) continue;
      const v = ehVitoria(r, e) ? 1 : 0;
      s.total += e.p; s.vitorias += v;
      if (hoje) s.hoje += e.p; else { s.ini += e.p; s.iniV += v; }
    }
  }
  const lista = [...st.values()];
  const posIni = ordenar([...lista], x => [x.ini, x.iniV]);
  const pos = ordenar(lista, x => [x.total, x.vitorias]);
  for (const x of lista) {
    x.pos = pos.get(x.id);
    // Só mostra setas se houve pontos hoje no plantel (senão todos ficam "iguais").
    x.delta = posIni.get(x.id) - x.pos;
  }
  return lista;
}

/** Vencedor de um mês (para "Jogador do mês"). */
export function vencedorMes(jogadores, registos, mes) {
  const todos = jogadores.map(j => ({ ...j, ativo: true }));
  const r = calcularRanking(todos, registos, { mes, dia: '0000-00-00' });
  return r[0] && r[0].total > 0 ? r[0] : null;
}
