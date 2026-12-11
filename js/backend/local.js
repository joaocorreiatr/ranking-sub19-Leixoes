// Backend de DEMONSTRAÇÃO: guarda tudo no browser (localStorage) e sincroniza
// separadores abertos no mesmo computador (BroadcastChannel).
// Serve para experimentar a app sem contas: abrir o ecrã num separador e o treinador noutro.
import { uuid, monthKey, prevMonthKey, dayKey } from '../util.js';
import { CORES } from '../cores.js';

const KEY = 'rk-demo-db-v1';
const NOMES = [
  'Rodrigo Ferreira', 'Tiago Moreira', 'Diogo Carvalho', 'Gonçalo Pinto', 'Afonso Teixeira',
  'Martim Sousa', 'Duarte Ribeiro', 'Tomás Lopes', 'Rafael Monteiro', 'Francisco Neves',
  'Gustavo Barros', 'Simão Rocha', 'Lourenço Matos', 'Henrique Cardoso', 'Vasco Mendes',
  'Bernardo Pires', 'Salvador Costa', 'Leonardo Antunes', 'Miguel Fonseca', 'André Soares',
  'Pedro Correia', 'Rúben Azevedo', 'João Faria', 'Dinis Vieira', 'Guilherme Nunes',
];

function seed() {
  const jogadores = NOMES.map((nome, i) => ({ id: uuid(), nome, numero: i + 1, foto: null, ativo: true }));
  const treinadores = [{ id: uuid(), nome: 'Mister', pin: '1234', ativo: true }];
  const registos = [];
  const agora = new Date();
  const rnd = mulberry(7);
  // Mês anterior: alguns treinos para haver "Jogador do mês".
  const mk = monthKey(agora), pmk = prevMonthKey(mk);
  const dias = [];
  for (let d = 3; d <= 27; d += 3) dias.push(new Date(`${pmk}-${String(d).padStart(2, '0')}T19:00:00Z`));
  const hojeDia = Number(dayKey(agora).slice(8));
  for (let d = 2; d < hojeDia; d += 2) dias.push(new Date(`${mk}-${String(d).padStart(2, '0')}T19:00:00Z`));
  for (const dia of dias) {
    for (let k = 0; k < 4; k++) {
      const vencedores = jogadores.filter(() => rnd() < 0.42);
      registos.push({
        id: uuid(), criado_em: new Date(dia.getTime() + k * 900e3).toISOString(), tipo: 'exercicio',
        nome: ['Rondo 5x2', 'Jogo reduzido', 'Finalização', 'Posse 7x7'][k], anulado: false,
        treinador_id: treinadores[0].id,
        entradas: vencedores.map(j => ({ j: j.id, p: [3, 3, 5, 2][k], l: 1, c: CORES[k].id })),
      });
    }
  }
  return {
    jogadores, treinadores, registos,
    estado: {},
    exercicios: [{ nome: 'Rondo 5x2', pontos: 3 }, { nome: 'Jogo reduzido', pontos: 3 }, { nome: 'Finalização', pontos: 5 }, { nome: 'Posse 7x7', pontos: 2 }],
  };
}

function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class LocalBackend {
  constructor() {
    this.modo = 'demo';
    this.cbs = new Set();
    this.statusCbs = new Set();
    this.canal = 'BroadcastChannel' in window ? new BroadcastChannel('rk-demo') : null;
    this.canal && (this.canal.onmessage = ev => this.#emit(ev.data, false));
    window.addEventListener('storage', ev => { if (ev.key === KEY && !this.canal) this.#emit({ tabela: '*' }, false); });
  }
  async init() { if (!localStorage.getItem(KEY)) this.#save(seed()); }
  #db() { return JSON.parse(localStorage.getItem(KEY)); }
  #save(db) { localStorage.setItem(KEY, JSON.stringify(db)); }
  #emit(ev, broadcast = true) {
    for (const cb of this.cbs) cb(ev);
    if (broadcast && this.canal) this.canal.postMessage(ev);
  }
  #auth(db, auth) {
    const t = db.treinadores.find(t => t.id === auth?.id && t.ativo);
    if (!t || t.pin !== auth.pin) { const e = new Error('PIN inválido'); e.auth = true; throw e; }
    return t;
  }
  async #lat() { await new Promise(r => setTimeout(r, 120)); }

  onChange(cb) { this.cbs.add(cb); return () => this.cbs.delete(cb); }
  onStatus(cb) { this.statusCbs.add(cb); cb('online'); return () => this.statusCbs.delete(cb); }

  async listarTreinadores() { return this.#db().treinadores.filter(t => t.ativo).map(({ id, nome }) => ({ id, nome })); }
  async criarPrimeiroTreinador(nome, pin) {
    const db = this.#db(); if (db.treinadores.length) throw new Error('Já existe um treinador.');
    if (!/^[0-9]{4,6}$/.test(pin)) throw new Error('O PIN tem de ter 4 a 6 números.');
    const t = { id: uuid(), nome, pin, ativo: true }; db.treinadores.push(t); this.#save(db); return t.id;
  }
  async login(id, pin) { await this.#lat(); this.#auth(this.#db(), { id, pin }); return true; }
  async criarTreinador(auth, nome, pin) {
    const db = this.#db(); this.#auth(db, auth);
    if (!/^[0-9]{4,6}$/.test(pin)) throw new Error('O PIN tem de ter 4 a 6 números.');
    db.treinadores.push({ id: uuid(), nome, pin, ativo: true }); this.#save(db);
  }
  async getJogadores() { return this.#db().jogadores; }
  async getRegistosMeses(meses) { const s = new Set(meses); return this.#db().registos.filter(r => s.has(monthKey(r.criado_em))); }
  async getEstado(chave) { return this.#db().estado[chave] ?? null; }
  async getExercicios() { return this.#db().exercicios; }

  async registar(auth, reg) {
    await this.#lat();
    const db = this.#db(); const t = this.#auth(db, auth);
    if (db.registos.some(r => r.id === reg.id)) return; // idempotente
    const agora = Date.now();
    const quando = Math.max(agora - 6 * 3600e3, Math.min(agora, new Date(reg.criado_em || agora).getTime()));
    const row = { ...reg, criado_em: new Date(quando).toISOString(), treinador_id: t.id, anulado: false };
    db.registos.push(row);
    if (reg.tipo === 'exercicio' && reg.nome) {
      const p = Math.max(...reg.entradas.map(e => e.p));
      db.exercicios = [{ nome: reg.nome, pontos: p }, ...db.exercicios.filter(x => x.nome.toLowerCase() !== reg.nome.toLowerCase())];
    }
    this.#save(db);
    this.#emit({ tabela: 'registos', tipo: 'INSERT', row });
  }
  async anular(auth, id) {
    await this.#lat();
    const db = this.#db(); const t = this.#auth(db, auth);
    const r = db.registos.find(r => r.id === id); if (!r || r.anulado) return;
    Object.assign(r, { anulado: true, anulado_em: new Date().toISOString(), anulado_por: t.id });
    this.#save(db);
    this.#emit({ tabela: 'registos', tipo: 'UPDATE', row: r });
  }
  async setEstado(auth, chave, valor) {
    const db = this.#db(); this.#auth(db, auth);
    db.estado[chave] = valor; this.#save(db);
    this.#emit({ tabela: 'estado', tipo: 'UPDATE', row: { chave, valor } });
  }
  async guardarJogador(auth, j) {
    const db = this.#db(); this.#auth(db, auth);
    if (!String(j.nome || '').trim()) throw new Error('O nome não pode ficar vazio.');
    j = { ...j, nome: String(j.nome).trim() };
    let row;
    if (j.id) { row = db.jogadores.find(x => x.id === j.id); Object.assign(row, j); }
    else { row = { ...j, id: uuid(), ativo: j.ativo ?? true }; db.jogadores.push(row); }
    this.#save(db);
    this.#emit({ tabela: 'jogadores', tipo: j.id ? 'UPDATE' : 'INSERT', row });
    return row;
  }
  async eliminarJogador(auth, id) {
    const db = this.#db(); this.#auth(db, auth);
    db.jogadores = db.jogadores.filter(j => j.id !== id); this.#save(db);
    this.#emit({ tabela: 'jogadores', tipo: 'DELETE', row: { id } });
  }
  async alterarPin(auth, novo) {
    if (!/^[0-9]{4,6}$/.test(novo)) throw new Error('O PIN tem de ter 4 a 6 números.');
    const db = this.#db(); const t = this.#auth(db, auth); t.pin = novo; this.#save(db);
  }
  async removerTreinador(auth, alvo) {
    const db = this.#db(); const t = this.#auth(db, auth);
    if (alvo === t.id) throw new Error('Não podes remover-te a ti próprio.');
    if (db.treinadores.filter(x => x.ativo).length <= 1) throw new Error('Tem de ficar pelo menos um treinador.');
    const x = db.treinadores.find(x => x.id === alvo); if (x) x.ativo = false; this.#save(db);
  }
  /** Só na demo: apagar dados e voltar ao início. */
  repor() { localStorage.removeItem(KEY); }
}
