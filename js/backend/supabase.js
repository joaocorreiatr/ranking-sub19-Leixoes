// Backend na NUVEM (Supabase): leitura pública, escrita via funções com PIN, tempo real.
import { monthRangeUTC, monthKey } from '../util.js';

function carregarScript(src) {
  return new Promise((res, rej) => {
    if (window.supabase) return res();
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('Não foi possível carregar a biblioteca Supabase.'));
    document.head.append(s);
  });
}

/** Erros sem código vêm da rede: o pedido pode ser repetido. */
function erro(e) {
  const err = new Error(e.message || 'Erro');
  err.auth = e.code === '28P01' || /PIN/i.test(e.message || '');
  err.rede = !e.code && !err.auth;
  return err;
}

export class SupabaseBackend {
  constructor(url, key) {
    this.modo = 'nuvem'; this.url = url; this.key = key;
    this.cbs = new Set(); this.statusCbs = new Set(); this.status = 'connecting';
  }

  async init() {
    await carregarScript(new URL('../../vendor/supabase.js', import.meta.url).href);
    this.sb = window.supabase.createClient(this.url, this.key, { auth: { persistSession: false, autoRefreshToken: false } });
    this.#ligar();
    window.addEventListener('online', () => this.#ligar());
  }

  #setStatus(s) {
    const antes = this.status; this.status = s;
    for (const cb of this.statusCbs) cb(s);
    // Depois de uma falha, pedir ao ecrã que volte a sincronizar tudo.
    if (s === 'online' && antes === 'offline') for (const cb of this.cbs) cb({ tabela: '*' });
  }

  #ligar() {
    if (this.canal) { this.sb.removeChannel(this.canal); this.canal = null; }
    const emit = tabela => p => {
      // Num DELETE só vem a chave primária, em p.old.
      for (const cb of this.cbs) cb({ tabela, tipo: p.eventType, row: p.eventType === 'DELETE' ? p.old : p.new });
    };
    this.canal = this.sb.channel('ranking')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'registos' }, emit('registos'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'jogadores' }, emit('jogadores'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'estado' }, emit('estado'))
      .subscribe(st => {
        if (st === 'SUBSCRIBED') this.#setStatus('online');
        else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') {
          this.#setStatus('offline');
          clearTimeout(this.retry);
          this.retry = setTimeout(() => this.#ligar(), 5000);
        }
      });
  }

  onChange(cb) { this.cbs.add(cb); return () => this.cbs.delete(cb); }
  onStatus(cb) { this.statusCbs.add(cb); cb(this.status); return () => this.statusCbs.delete(cb); }

  async #rpc(fn, args) {
    const { data, error } = await this.sb.rpc(fn, args);
    if (error) throw erro(error);
    return data;
  }
  async #sel(q) { const { data, error } = await q; if (error) throw erro(error); return data; }

  listarTreinadores() { return this.#rpc('listar_treinadores'); }
  criarPrimeiroTreinador(nome, pin) { return this.#rpc('criar_primeiro_treinador', { p_nome: nome, p_pin: pin }); }
  login(id, pin) { return this.#rpc('login_treinador', { p_t: id, p_pin: pin }); }
  criarTreinador(auth, nome, pin) { return this.#rpc('criar_treinador', { p_t: auth.id, p_pin: auth.pin, p_nome: nome, p_novo_pin: pin }); }

  getJogadores() { return this.#sel(this.sb.from('jogadores').select('*').order('nome')); }
  async getRegistosMeses(meses) {
    const ord = [...meses].sort();
    const from = monthRangeUTC(ord[0]).from, to = monthRangeUTC(ord[ord.length - 1]).to;
    const rows = await this.#sel(this.sb.from('registos').select('*').gte('criado_em', from).lt('criado_em', to).order('criado_em').limit(10000));
    const s = new Set(meses);
    return rows.filter(r => s.has(monthKey(r.criado_em)));
  }
  async getEstado(chave) {
    const rows = await this.#sel(this.sb.from('estado').select('valor').eq('chave', chave));
    return rows[0]?.valor ?? null;
  }
  getExercicios() { return this.#sel(this.sb.from('exercicios').select('nome,pontos').order('usado_em', { ascending: false }).limit(60)); }

  registar(auth, r) {
    return this.#rpc('registar', { p_t: auth.id, p_pin: auth.pin, p_id: r.id, p_tipo: r.tipo, p_nome: r.nome || null, p_entradas: r.entradas, p_criado_em: r.criado_em });
  }
  eliminarJogador(auth, id) { return this.#rpc('eliminar_jogador', { p_t: auth.id, p_pin: auth.pin, p_id: id }); }
  alterarPin(auth, novo) { return this.#rpc('alterar_pin', { p_t: auth.id, p_pin: auth.pin, p_novo_pin: novo }); }
  removerTreinador(auth, alvo) { return this.#rpc('remover_treinador', { p_t: auth.id, p_pin: auth.pin, p_alvo: alvo }); }
  anular(auth, id) { return this.#rpc('anular', { p_t: auth.id, p_pin: auth.pin, p_id: id }); }
  setEstado(auth, chave, valor) { return this.#rpc('set_estado', { p_t: auth.id, p_pin: auth.pin, p_chave: chave, p_valor: valor }); }
  guardarJogador(auth, j) {
    return this.#rpc('guardar_jogador', {
      p_t: auth.id, p_pin: auth.pin, p_id: j.id || null, p_nome: j.nome, p_numero: j.numero ?? null,
      p_foto: j.foto ?? null, p_ativo: j.ativo ?? true,
    });
  }
}
