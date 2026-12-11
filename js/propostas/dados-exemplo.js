// Dados de exemplo para as propostas de UI (só em modo demonstração).
// 24 jogadores, os últimos 6 meses (o atual vai até hoje). Gerados sempre iguais (semente fixa).
// O formato é o mesmo da base de dados: jogadores + registos com entradas { j, p, l, c }.
import { dayKey, monthKey, prevMonthKey } from '../util.js';

const NOMES = [
  'André Soares', 'Bernardo Pires', 'Vasco Mendes', 'Martim Sousa', 'Tomás Lopes', 'Henrique Cardoso',
  'Miguel Fonseca', 'Simão Rocha', 'Dinis Vieira', 'Leonardo Antunes', 'Rafael Monteiro', 'Diogo Carvalho',
  'Tiago Moreira', 'João Faria', 'Lourenço Matos', 'Salvador Costa', 'Rúben Azevedo', 'Rodrigo Ferreira',
  'Afonso Teixeira', 'Gustavo Barros', 'Guilherme Nunes', 'Pedro Correia', 'Duarte Ribeiro', 'Gonçalo Pinto',
];
const EXERCICIOS = [['Rondo 5x2', 3], ['Jogo reduzido', 3], ['Finalização', 5], ['Posse 7x7', 2], ['Transições 4x4', 3]];
const CORES = ['laranja', 'verde', 'azul', 'amarelo'];

function rng(seed) {
  let a = seed;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function gerarExemplo(hoje = new Date()) {
  const r = rng(19);
  const jogadores = NOMES.map((nome, i) => ({ id: `ex-${i + 1}`, nome, numero: i + 1, foto: null, ativo: true }));
  // Cada jogador tem uma "forma" de base, que muda um pouco de mês para mês.
  const base = jogadores.map(() => 0.3 + r() * 0.4);
  const meses = [monthKey(hoje)];
  for (let i = 0; i < 5; i++) meses.unshift(prevMonthKey(meses[0]));
  const diaHoje = dayKey(hoje);
  const registos = [];
  let n = 0;
  for (const mk of meses) {
    const forma = base.map(b => Math.min(0.85, Math.max(0.15, b + (r() - 0.5) * 0.3)));
    const [y, m] = mk.split('-').map(Number);
    const diasNoMes = new Date(Date.UTC(y, m, 0)).getUTCDate();
    // Treinos às terças, quartas e sextas.
    for (let d = 1; d <= diasNoMes; d++) {
      const data = new Date(Date.UTC(y, m - 1, d, 18, 30));
      const dk = `${mk}-${String(d).padStart(2, '0')}`;
      if (![2, 3, 5].includes(data.getUTCDay()) || dk > diaHoje) continue;
      const presentes = jogadores.filter(() => r() > 0.12);
      const nEx = 3 + Math.floor(r() * 2);
      for (let k = 0; k < nEx; k++) {
        const [nome, pts] = EXERCICIOS[Math.floor(r() * EXERCICIOS.length)];
        // Equipas de 2 cores; a vencedora é escolhida pela forma média.
        const mistura = [...presentes].sort(() => r() - 0.5);
        const metade = Math.ceil(mistura.length / 2);
        const eqs = [mistura.slice(0, metade), mistura.slice(metade)];
        const peso = eqs.map(e => e.reduce((s, j) => s + forma[Number(j.id.slice(3)) - 1], 0) / (e.length || 1));
        const venc = r() < peso[0] / (peso[0] + peso[1]) ? 0 : 1;
        const cor = CORES[(k + d) % CORES.length];
        registos.push({
          id: `exr-${++n}`, tipo: 'exercicio', nome, anulado: false, treinador_id: null,
          criado_em: new Date(data.getTime() + k * 900e3).toISOString(),
          entradas: eqs[venc].map(j => ({ j: j.id, p: pts, l: 1, c: cor })),
        });
      }
    }
  }
  return { jogadores, registos, meses };
}
