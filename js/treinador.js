// MODO TREINADOR (telemóvel). Usado no campo, com uma mão.
// Fluxo: no início do treino cria-se a lista de exercícios; cada exercício tem as SUAS equipas
// (um exercício novo copia as do anterior). No fim de cada exercício toca-se em quem ganhou.
import { CORES, corPorId, rotuloLugar } from './cores.js';
import { calcularRanking } from './ranking.js';
import { CHAVE_TREINO, planoDeHoje, grupos } from './plano.js';
import { prepararFoto, nomeDoFicheiro } from './foto.js';
import { dayKey, monthKey, prevMonthKey, monthName, esc, iniciais, nomeCurto, corAvatar, uuid, horaHM, reduzMovimento } from './util.js';

const AUTH_KEY = 'rk-auth', OUTBOX_KEY = 'rk-outbox', PLANO_KEY = 'rk-plano', PONTOS_KEY = 'rk-pontos', ULTIMO_KEY = 'rk-ultimo-treino';
const ANULAR_MS = 2 * 60e3;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_FOLHA = 'cubic-bezier(0.32, 0.72, 0, 1)';

const I = {
  treino: '<path d="M4 6h16M4 12h10M4 18h7"/><path d="m15 17 2 2 4-4"/>',
  hoje: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  plantel: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.5 14.6c1.6.6 2.7 2.1 3 4.4"/>',
  mais: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
  menos: '<path d="M6 12h12"/>',
  somar: '<path d="M12 6v12M6 12h12"/>',
  fora: '<circle cx="12" cy="12" r="8"/><path d="m6.5 6.5 11 11"/>',
  lixo: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  camara: '<path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4z"/><circle cx="12" cy="13.2" r="3.3"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
};
const icon = (n, s = 22) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

function fotoHTML(j, cls = 'av') {
  return j?.foto
    ? `<img class="${cls}" src="${esc(j.foto)}" alt="" decoding="async" loading="lazy">`
    : `<span class="${cls} av-ini" style="background:${corAvatar(j?.id || '')}" aria-hidden="true">${esc(iniciais(j?.nome))}</span>`;
}
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export async function montar(raiz, be) {
  raiz.className = 'rk';
  document.body.className = 'pagina-treinador';
  const limpeza = [];
  let destruido = false;

  // ===================== LOGIN =====================
  let auth = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
  let treinadores = await be.listarTreinadores();
  if (auth && !treinadores.some(t => t.id === auth.id)) auth = null;
  if (!auth) await ecraLogin();
  if (destruido) return;
  await iniciarApp();
  return { destruir() { destruido = true; limpeza.forEach(f => f()); } };

  function ecraLogin() {
    return new Promise(resolve => {
      const desenhar = () => {
        if (!treinadores.length) {
          raiz.innerHTML = `
            <main class="login">
              <header class="login-faixa"><h1>Primeiro acesso</h1><p>Ranking Sub-19 · Leixões SC</p></header>
              <form class="login-corpo form" id="f">
                <p class="dica">Cria o primeiro treinador. Os adjuntos acrescentam-se depois em “Mais”.</p>
                <label>Nome<input name="nome" required autocomplete="name" placeholder="ex.: Mister Rui"></label>
                <label>PIN (4 a 6 números)<input name="pin" required inputmode="numeric" pattern="[0-9]{4,6}" autocomplete="new-password" type="password"></label>
                <label>Repetir PIN<input name="pin2" required inputmode="numeric" pattern="[0-9]{4,6}" type="password"></label>
                <p class="erro" id="erro" hidden></p>
                <button class="btn prim grande">Criar e entrar</button>
              </form>
            </main>`;
          raiz.querySelector('#f').addEventListener('submit', async e => {
            e.preventDefault();
            const f = new FormData(e.target), erro = raiz.querySelector('#erro');
            if (f.get('pin') !== f.get('pin2')) { erro.textContent = 'Os PIN não coincidem.'; erro.hidden = false; return; }
            try {
              const nome = String(f.get('nome')).trim();
              const id = await be.criarPrimeiroTreinador(nome, String(f.get('pin')));
              auth = { id, nome, pin: String(f.get('pin')) };
              localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
              treinadores = await be.listarTreinadores();
              resolve();
            } catch (err) { erro.textContent = err.message; erro.hidden = false; }
          });
          return;
        }
        raiz.innerHTML = `
          <main class="login">
            <header class="login-faixa"><h1>Quem és?</h1><p>Ranking Sub-19 · Leixões SC</p></header>
            <div class="login-corpo">
              <div class="lista-treinadores">
                ${treinadores.map(t => `<button class="treinador-btn" data-id="${t.id}"><span class="av av-ini" style="background:${corAvatar(t.id)}">${esc(iniciais(t.nome))}</span><span>${esc(t.nome)}</span><i aria-hidden="true">›</i></button>`).join('')}
              </div>
              ${be.modo === 'demo' ? '<p class="dica">Demonstração: o PIN do “Mister” é <b class="num-t">1234</b>.</p>' : ''}
              <a class="link" href="#/">Mudar de modo</a>
            </div>
          </main>`;
        raiz.querySelectorAll('.treinador-btn').forEach(b => b.addEventListener('click', () => pedirPin(treinadores.find(t => t.id === b.dataset.id))));
      };
      const pedirPin = t => {
        let pin = '';
        raiz.innerHTML = `
          <main class="login">
            <header class="login-faixa"><button class="voltar" id="voltar">← Voltar</button><h1>${esc(t.nome)}</h1><p>Introduz o teu PIN</p></header>
            <div class="login-corpo pin">
              <div class="pin-pontos" id="pontos" aria-live="polite"></div>
              <p class="erro" id="erro" hidden></p>
              <div class="teclado">
                ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}
                <button data-k="apagar" aria-label="Apagar">⌫</button><button data-k="0">0</button><button data-k="ok" class="ok">Entrar</button>
              </div>
            </div>
          </main>`;
        const pontos = raiz.querySelector('#pontos'), erro = raiz.querySelector('#erro');
        const mostrar = () => { pontos.innerHTML = Array.from({ length: Math.max(4, pin.length) }, (_, i) => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join(''); };
        mostrar();
        const tentar = async () => {
          if (pin.length < 4) { erro.textContent = 'O PIN tem pelo menos 4 números.'; erro.hidden = false; return; }
          try {
            await be.login(t.id, pin);
            auth = { id: t.id, nome: t.nome, pin };
            localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
            resolve();
          } catch (e) {
            erro.textContent = e.auth ? 'PIN errado.' : 'Sem ligação. Tenta de novo.'; erro.hidden = false;
            pin = ''; mostrar();
            if (!reduzMovimento()) pontos.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 240, easing: 'ease-in-out' });
          }
        };
        raiz.querySelector('#voltar').addEventListener('click', desenhar);
        raiz.querySelector('.teclado').addEventListener('click', e => {
          const k = e.target.closest('button')?.dataset.k; if (!k) return;
          erro.hidden = true;
          if (k === 'apagar') pin = pin.slice(0, -1);
          else if (k === 'ok') return tentar();
          else if (pin.length < 6) pin += k;
          mostrar();
          if (pin.length === 6) tentar();
        });
      };
      desenhar();
    });
  }

  // ===================== APP =====================
  async function iniciarApp() {
    let jogadores = new Map((await be.getJogadores()).map(j => [j.id, j]));
    let registos = new Map((await be.getRegistosMeses([monthKey()])).map(r => [r.id, r]));
    let exercicios = await be.getExercicios();
    let outbox = JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]');
    // Plano: o do servidor, a não ser que este telemóvel tenha alterações por enviar.
    const local = JSON.parse(localStorage.getItem(PLANO_KEY) || 'null');
    let planoPendente = !!(local && local.pendente && local.plano?.dia === dayKey());
    const estadoServ = planoPendente ? null : await be.getEstado(CHAVE_TREINO).catch(() => local?.plano);
    let plano = planoPendente ? planoDeHoje(local.plano) : planoDeHoje(estadoServ);
    // O último treino de outro dia, para se poder repetir os exercícios e as equipas.
    const ultimoTreino = [estadoServ, local?.plano, JSON.parse(localStorage.getItem(ULTIMO_KEY) || 'null')]
      .find(v => v && v.dia && v.dia !== dayKey() && v.exercicios?.length) || null;
    const diaApp = dayKey();
    let ligado = true;
    let aba = 'treino';
    let pincel = CORES[0].id;
    const res = novoResultado();

    function novoResultado() {
      return { modo: 'vitoria', vencedor: null, empate: new Set(), pontosEmpate: null, lugares: {}, pontosLug: null, individuais: new Set() };
    }

    raiz.innerHTML = `
      <div class="app">
        <header class="barra">
          <div class="barra-tit">
            <strong>Ranking Sub-19</strong>
            <span>${esc(auth.nome)}${be.modo === 'demo' ? ' · demonstração' : ''}</span>
          </div>
          <span class="rede" id="rede"><i></i><span></span></span>
        </header>
        <main class="conteudo" id="conteudo"></main>
        <div class="desfazer" id="desfazer" hidden></div>
        <div class="toast" id="toast" role="status" hidden></div>
        <nav class="abas" id="abas">
          ${[['treino', 'Treino'], ['hoje', 'Hoje'], ['plantel', 'Plantel'], ['mais', 'Mais']].map(([k, t]) => `<button data-aba="${k}">${icon(k)}<span>${t}</span></button>`).join('')}
        </nav>
      </div>`;
    const $ = id => raiz.querySelector('#' + id);
    const conteudo = $('conteudo');

    // ---------- UI: toast, folha, stepper ----------
    let toastT;
    function toast(txt, tipo = '') {
      const t = $('toast'); t.textContent = txt; t.className = `toast ${tipo}`; t.hidden = false;
      t.animate(reduzMovimento() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translate(-50%, -8px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 220, easing: EASE, fill: 'both' });
      clearTimeout(toastT);
      toastT = setTimeout(() => t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' }).finished.then(() => { t.hidden = true; }), 2600);
    }
    function folha(html, aoMontar) {
      const fundo = document.createElement('div');
      fundo.className = 'folha-fundo';
      fundo.innerHTML = `<div class="folha" role="dialog" aria-modal="true"><button class="folha-x" aria-label="Fechar">${icon('fechar', 20)}</button>${html}</div>`;
      raiz.append(fundo);
      const f = fundo.querySelector('.folha'), reduz = reduzMovimento();
      fundo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: EASE });
      f.animate(reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 320, easing: EASE_FOLHA });
      const fechar = async () => {
        fundo.style.pointerEvents = 'none';
        f.animate(reduz ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 200, easing: EASE, fill: 'forwards' });
        await fundo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished;
        fundo.remove();
      };
      fundo.addEventListener('click', e => { if (e.target === fundo || e.target.closest('.folha-x')) fechar(); });
      aoMontar?.(f, fechar);
      return fechar;
    }
    const stepperHTML = (nome, valor, { min = 0, max = 50 } = {}) => `
      <div class="stepper" data-step="${nome}" data-min="${min}" data-max="${max}">
        <button type="button" data-d="-1" aria-label="Menos">${icon('menos', 20)}</button>
        <output class="num-t">${valor}</output>
        <button type="button" data-d="1" aria-label="Mais">${icon('somar', 20)}</button>
      </div>`;
    function ligarSteppers(el, aoMudar) {
      el.querySelectorAll('.stepper').forEach(s => s.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        const o = s.querySelector('output');
        const v = Math.max(Number(s.dataset.min), Math.min(Number(s.dataset.max), Number(o.textContent) + Number(b.dataset.d)));
        o.textContent = v; aoMudar(s.dataset.step, v);
      }));
    }

    // ---------- Rede, fila de envio e plano ----------
    function mostrarRede() {
      const r = $('rede'), pend = outbox.length + (planoPendente ? 1 : 0);
      r.className = `rede ${!ligado ? 'off' : pend ? 'pend' : 'on'}`;
      r.querySelector('span').textContent = !ligado ? 'Sem rede' : pend ? 'A enviar…' : 'Ligado';
    }
    const guardarOutbox = () => { localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox)); mostrarRede(); };

    let aEnviar = false, retryT;
    async function enviar() {
      if (aEnviar) return;
      aEnviar = true; clearTimeout(retryT);
      try {
        while (outbox.length) {
          const op = outbox[0];
          try {
            if (op.op === 'registar') await be.registar(auth, op.reg);
            else if (op.op === 'anular') await be.anular(auth, op.id);
            outbox.shift(); guardarOutbox();
            if (op.op === 'registar') { const r = registos.get(op.reg.id); if (r) delete r.pendente; }
          } catch (e) {
            if (e.auth) { toast('O teu PIN deixou de ser válido. Entra de novo.', 'erro'); sair(); return; }
            if (e.rede) { ligado = false; mostrarRede(); retryT = setTimeout(enviar, 5000); return; }
            toast(`Erro ao gravar: ${e.message}`, 'erro');
            outbox.shift(); guardarOutbox();
          }
        }
        if (planoPendente) {
          try { await be.setEstado(auth, CHAVE_TREINO, plano); planoPendente = false; localStorage.setItem(PLANO_KEY, JSON.stringify({ plano, pendente: false })); }
          catch (e) {
            if (e.auth) { sair(); return; }
            ligado = false; retryT = setTimeout(enviar, 5000); mostrarRede(); return;
          }
        }
        ligado = true; mostrarRede();
        if (aba === 'hoje') desenhar();
      } finally { aEnviar = false; }
    }
    let planoT;
    function guardarPlano() {
      plano.dia = dayKey();
      planoPendente = true;
      localStorage.setItem(PLANO_KEY, JSON.stringify({ plano, pendente: true }));
      if (plano.exercicios.length) localStorage.setItem(ULTIMO_KEY, JSON.stringify(plano));
      mostrarRede();
      clearTimeout(planoT);
      planoT = setTimeout(enviar, 500);
    }
    const aoOnline = () => { ligado = true; mostrarRede(); enviar(); };
    addEventListener('online', aoOnline); limpeza.push(() => removeEventListener('online', aoOnline));
    limpeza.push(be.onStatus(s => { if (s === 'offline') ligado = false; else if (s === 'online') { ligado = true; enviar(); } mostrarRede(); }));

    // ---------- Tempo real ----------
    limpeza.push(be.onChange(async ev => {
      if (ev.tabela === '*') {
        jogadores = new Map((await be.getJogadores()).map(j => [j.id, j]));
        for (const r of await be.getRegistosMeses([monthKey()])) registos.set(r.id, r);
        if (!planoPendente) plano = planoDeHoje(await be.getEstado(CHAVE_TREINO));
        desenhar(); return;
      }
      if (ev.tabela === 'registos' && ev.row) { registos.set(ev.row.id, ev.row); if (aba === 'hoje' || aba === 'treino') desenhar(); }
      if (ev.tabela === 'jogadores' && ev.row?.id) {
        if (ev.tipo === 'DELETE') jogadores.delete(ev.row.id); else jogadores.set(ev.row.id, ev.row);
        if (aba !== 'mais' && !raiz.querySelector('.folha-fundo')) desenhar();
      }
      if (ev.tabela === 'estado' && ev.row?.chave === CHAVE_TREINO && !planoPendente) {
        const atual = plano.atual;
        plano = planoDeHoje(ev.row.valor);
        if (plano.exercicios.some(e => e.id === atual)) plano.atual = atual; // cada treinador fica no exercício que está a ver
        if (aba === 'treino') desenhar();
      }
    }));

    // ---------- Navegação ----------
    $('abas').addEventListener('click', e => {
      const b = e.target.closest('[data-aba]'); if (!b) return;
      aba = b.dataset.aba; desenhar(); scrollTo(0, 0);
    });
    function desenhar() {
      raiz.querySelectorAll('[data-aba]').forEach(b => b.classList.toggle('ativa', b.dataset.aba === aba));
      ({ treino: desenharTreino, hoje: desenharHoje, plantel: desenharPlantel, mais: desenharMais })[aba]();
      raiz.querySelector('.app').classList.toggle('com-acao', !!conteudo.querySelector('.acao'));
      mostrarRede();
    }

    // ---------- Ajudas do plano ----------
    const ativos = () => [...jogadores.values()].filter(j => j.ativo).sort((a, b) => (a.numero ?? 999) - (b.numero ?? 999) || a.nome.localeCompare(b.nome, 'pt'));
    const foraSet = () => new Set(plano.fora || []);
    const exAtual = () => plano.exercicios.find(e => e.id === plano.atual) || null;
    const registoDe = ex => (ex?.registo ? registos.get(ex.registo) : null);
    const feito = ex => { const r = registoDe(ex); return !!(r && !r.anulado); };
    const membros = (ex, cor) => { const f = foraSet(); return ativos().filter(j => ex.equipas[j.id] === cor && !f.has(j.id)); };
    const coresUsadas = ex => CORES.filter(c => membros(ex, c.id).length);
    const pontosPadrao = () => Number(localStorage.getItem(PONTOS_KEY)) || 3;

    function novoExercicio() {
      const ant = plano.exercicios[plano.exercicios.length - 1];
      const ex = { id: uuid(), nome: '', pontos: ant?.pontos ?? pontosPadrao(), equipas: { ...(ant?.equipas || {}) }, registo: null };
      plano.exercicios.push(ex);
      plano.atual = ex.id;
      Object.assign(res, novoResultado());
      guardarPlano();
      return ex;
    }

    // ===================== TREINO =====================
    function entradas(ex) {
      if (!ex) return [];
      const p = ex.pontos, out = [];
      const pe = res.pontosEmpate ?? Math.ceil(p / 2);
      const pl = res.pontosLug ?? { 1: p, 2: Math.max(1, Math.round(p / 2)), 3: 1 };
      if (res.modo === 'vitoria' && res.vencedor) for (const j of membros(ex, res.vencedor)) out.push({ j: j.id, p, l: 1, c: res.vencedor });
      if (res.modo === 'empate' && pe > 0) for (const c of res.empate) for (const j of membros(ex, c)) out.push({ j: j.id, p: pe, l: 0, c });
      if (res.modo === 'lugares') for (const [c, l] of Object.entries(res.lugares)) {
        const pts = pl[l]; if (!pts) continue;
        for (const j of membros(ex, c)) out.push({ j: j.id, p: pts, l: Number(l), c });
      }
      if (res.modo === 'individual') for (const id of res.individuais) if (jogadores.has(id) && !foraSet().has(id)) out.push({ j: id, p, l: 1, c: null });
      return out;
    }
    function resumo(es) {
      if (!es.length) return '';
      const g = new Map();
      for (const e of es) { const k = `${e.c}|${e.p}`; g.set(k, { c: e.c, p: e.p, n: (g.get(k)?.n || 0) + 1 }); }
      return [...g.values()].map(x => `${x.c ? corPorId(x.c).nome : 'Individual'} +${x.p} · ${x.n} ${x.n === 1 ? 'jogador' : 'jogadores'}`).join('  ·  ');
    }
    function resumoRegisto(r) {
      return grupos(r.entradas).filter(g => g.p > 0).map(g => `${g.c ? corPorId(g.c).nome : (g.ids.length === 1 ? nomeCurto(jogadores.get(g.ids[0])?.nome || '') : 'Individual')}${g.l === 0 ? ' (empate)' : g.l > 1 ? ` (${rotuloLugar(g.l)})` : ''} +${g.p}`).join(' · ');
    }

    function desenharTreino() {
      const ex = exAtual() || plano.exercicios[plano.exercicios.length - 1] || null;
      if (ex && plano.atual !== ex.id) plano.atual = ex.id;
      const idx = ex ? plano.exercicios.indexOf(ex) : -1;
      const jaFeito = ex && feito(ex);
      const es = jaFeito ? [] : entradas(ex);
      conteudo.innerHTML = `
        <section class="bloco">
          <div class="bloco-tit"><h2>Exercícios de hoje</h2><span class="etq">${plano.exercicios.filter(feito).length}/${plano.exercicios.length} jogados</span></div>
          <div class="ex-tabs" id="exTabs">
            ${plano.exercicios.map((e, i) => {
              const r = registoDe(e), ok = r && !r.anulado;
              const g = ok ? grupos(r.entradas).filter(x => x.p > 0)[0] : null;
              return `<button class="ex-tab ${e.id === ex?.id ? 'sel' : ''} ${ok ? 'feito' : ''}" data-ex="${e.id}">
                <span class="ex-tab-n">${i + 1}</span>
                <span class="ex-tab-txt"><strong>${esc(e.nome || `Exercício ${i + 1}`)}</strong><span>${ok ? `<i class="dot" style="background:${g?.c ? corPorId(g.c).cor : '#888'}"></i>${g?.c ? corPorId(g.c).nome : 'Feito'} +${g?.p ?? ''}` : `${e.pontos} pts`}</span></span>
              </button>`;
            }).join('')}
            <button class="ex-tab novo" id="novoEx">${icon('somar', 18)}<span>Novo</span></button>
          </div>
        </section>
        ${!ex ? `
          <section class="bloco vazio-grande">
            <h2>Prepara o treino</h2>
            <p>Cria os exercícios de hoje e, em cada um, as equipas. Um exercício novo começa com as equipas do anterior.</p>
            <button class="btn prim grande" id="primeiroEx">${icon('somar', 20)}Criar o primeiro exercício</button>
            ${ultimoTreino ? `<button class="btn grande" id="repetirTreino">${icon('copiar', 20)}Repetir treino de ${ultimoTreino.dia.slice(8, 10)}/${ultimoTreino.dia.slice(5, 7)}</button>
            <p class="dica">${ultimoTreino.exercicios.length} ${ultimoTreino.exercicios.length === 1 ? 'exercício' : 'exercícios'}, com as mesmas equipas e pontos. Depois podes mudar o que quiseres.</p>` : ''}
          </section>` : `
          <section class="bloco cartao ex-ed">
            <div class="ex-ed-cab">
              <span class="ex-ed-ordem">
                <button class="btn-ic" id="moverEsq" aria-label="Passar para antes" ${idx === 0 ? 'disabled' : ''}>‹</button>
                <span class="etq">Exercício ${idx + 1}</span>
                <button class="btn-ic" id="moverDir" aria-label="Passar para depois" ${idx === plano.exercicios.length - 1 ? 'disabled' : ''}>›</button>
              </span>
              ${jaFeito ? '<span class="pill verde">Resultado registado</span>' : `<button class="btn-txt perigo" id="apagarEx">${icon('lixo', 18)}Apagar</button>`}
            </div>
            <input id="nomeEx" class="campo" list="exs" placeholder="Nome do exercício (opcional)" value="${esc(ex.nome)}" autocomplete="off" enterkeyhint="done" ${jaFeito ? 'disabled' : ''}>
            <datalist id="exs">${exercicios.map(x => `<option value="${esc(x.nome)}">`).join('')}</datalist>
            <div class="linha-pts"><span>Pontos por vitória</span>${jaFeito ? `<output class="num-t">${ex.pontos}</output>` : stepperHTML('pontos', ex.pontos, { min: 1 })}</div>
          </section>

          <section class="bloco">
            <div class="bloco-tit"><h2>Equipas</h2>
              ${jaFeito ? '' : `<div class="bloco-acoes">${idx > 0 ? `<button class="btn-txt" id="copiar">${icon('copiar', 18)}Copiar anterior</button>` : ''}<button class="btn-txt" id="limpar">${icon('lixo', 18)}Limpar</button></div>`}
            </div>
            ${jaFeito ? '<p class="dica">Com o resultado registado, as equipas ficam fechadas. Para as alterar, anula o resultado.</p>' : `
              <div class="pinceis" id="pinceis">
                ${CORES.map(c => `<button class="pincel ${pincel === c.id ? 'sel' : ''}" data-p="${c.id}" style="--c:${c.cor}"><i></i>${c.nome}<b>${membros(ex, c.id).length}</b></button>`).join('')}
                <button class="pincel fora ${pincel === 'fora' ? 'sel' : ''}" data-p="fora">${icon('fora', 16)}Não treina<b>${foraSet().size}</b></button>
              </div>
              <p class="dica">Escolhe a cor e toca nos jogadores. Tocar outra vez tira-o da equipa. “Não treina” vale para o treino todo.</p>`}
            <div class="grelha-jog ${jaFeito ? 'fechada' : ''}" id="grelha">
              ${ativos().map(j => cartaoJog(ex, j)).join('') || '<p class="vazio">Ainda não há jogadores. Adiciona-os em “Plantel”.</p>'}
            </div>
          </section>

          <section class="bloco">
            <h2>Resultado</h2>
            ${jaFeito ? resultadoFeito(ex) : `
              <div class="segmentos" id="modos">
                ${[['vitoria', 'Vitória'], ['empate', 'Empate'], ['lugares', 'Lugares'], ['individual', 'Individual']].map(([k, t]) => `<button data-m="${k}" class="${res.modo === k ? 'sel' : ''}">${t}</button>`).join('')}
              </div>
              <div id="resultado">${resultadoHTML(ex)}</div>`}
          </section>
          ${jaFeito ? '' : `
            <div class="espaco-acao"></div>
            <div class="acao">
              <span class="acao-resumo" id="acaoResumo">${es.length ? esc(resumo(es)) : 'Escolhe quem ganhou'}</span>
              <button class="btn prim grande troca" id="registar" ${es.length ? '' : 'disabled'}><span class="lbl lbl-a">Registar</span><span class="lbl lbl-b" aria-hidden="true">✓ Registado</span></button>
            </div>`}`}`;

      $('exTabs').addEventListener('click', e => {
        const b = e.target.closest('[data-ex]'); if (!b) return;
        if (plano.atual !== b.dataset.ex) { plano.atual = b.dataset.ex; Object.assign(res, novoResultado()); localStorage.setItem(PLANO_KEY, JSON.stringify({ plano, pendente: planoPendente })); }
        desenhar();
      });
      $('novoEx').addEventListener('click', () => { novoExercicio(); desenhar(); rolarParaTab(); });
      $('primeiroEx')?.addEventListener('click', () => { novoExercicio(); desenhar(); });
      $('repetirTreino')?.addEventListener('click', () => {
        plano.exercicios = ultimoTreino.exercicios.map(e => ({ id: uuid(), nome: e.nome || '', pontos: e.pontos || pontosPadrao(), equipas: { ...(e.equipas || {}) }, registo: null }));
        plano.atual = plano.exercicios[0].id; plano.fora = [];
        Object.assign(res, novoResultado());
        guardarPlano(); desenhar();
        toast(`${plano.exercicios.length} exercícios copiados: confirma as equipas`, 'ok');
      });
      if (!ex) return;
      rolarParaTab();
      const mover = d => {
        const l = plano.exercicios, j = idx + d;
        if (j < 0 || j >= l.length) return;
        [l[idx], l[j]] = [l[j], l[idx]];
        guardarPlano(); desenhar();
      };
      $('moverEsq').addEventListener('click', () => mover(-1));
      $('moverDir').addEventListener('click', () => mover(1));
      if (jaFeito) {
        $('anularRes')?.addEventListener('click', () => {
          if (confirm(`Anular o resultado do exercício ${idx + 1}? Os pontos são retirados.`)) anular(ex.registo);
        });
        return;
      }
      $('apagarEx').addEventListener('click', () => {
        if (!confirm(`Apagar o exercício ${idx + 1}${ex.nome ? ` (“${ex.nome}”)` : ''}?`)) return;
        plano.exercicios = plano.exercicios.filter(x => x.id !== ex.id);
        plano.atual = plano.exercicios[Math.min(idx, plano.exercicios.length - 1)]?.id || null;
        guardarPlano(); desenhar();
      });
      $('nomeEx').addEventListener('input', e => {
        ex.nome = e.target.value;
        const t = exercicios.find(x => norm(x.nome) === norm(ex.nome));
        if (t && t.pontos !== ex.pontos) { ex.pontos = t.pontos; conteudo.querySelector('[data-step="pontos"] output').textContent = t.pontos; atualizarResultado(ex); }
        guardarPlano();
        const tab = conteudo.querySelector(`[data-ex="${ex.id}"] strong`); if (tab) tab.textContent = ex.nome || `Exercício ${idx + 1}`;
      });
      ligarSteppers(conteudo.querySelector('.ex-ed'), (_, v) => {
        ex.pontos = v; localStorage.setItem(PONTOS_KEY, v);
        res.pontosEmpate = null; res.pontosLug = null;
        guardarPlano(); atualizarResultado(ex);
        const tab = conteudo.querySelector(`[data-ex="${ex.id}"] .ex-tab-txt span`); if (tab) tab.textContent = `${v} pts`;
      });
      $('copiar')?.addEventListener('click', () => {
        const ant = plano.exercicios[idx - 1]; if (!ant) return;
        ex.equipas = { ...ant.equipas }; res.vencedor = null; res.empate.clear(); res.lugares = {};
        guardarPlano(); desenhar(); toast('Equipas copiadas do exercício anterior');
      });
      $('limpar').addEventListener('click', () => {
        if (!Object.keys(ex.equipas).length) return;
        if (!confirm('Tirar todos os jogadores das equipas deste exercício?')) return;
        ex.equipas = {}; Object.assign(res, novoResultado()); guardarPlano(); desenhar();
      });
      $('pinceis').addEventListener('click', e => {
        const b = e.target.closest('[data-p]'); if (!b) return;
        pincel = b.dataset.p;
        $('pinceis').querySelectorAll('.pincel').forEach(x => x.classList.toggle('sel', x === b));
      });
      $('grelha').addEventListener('click', e => {
        const c = e.target.closest('[data-j]'); if (!c) return;
        const id = c.dataset.j;
        if (pincel === 'fora') {
          const f = foraSet();
          if (f.has(id)) f.delete(id); else f.add(id);
          plano.fora = [...f];
        } else if (ex.equipas[id] === pincel) delete ex.equipas[id];
        else { ex.equipas[id] = pincel; plano.fora = (plano.fora || []).filter(x => x !== id); }
        guardarPlano();
        c.outerHTML = cartaoJog(ex, jogadores.get(id));
        $('pinceis').querySelectorAll('.pincel').forEach(b => { b.querySelector('b').textContent = b.dataset.p === 'fora' ? foraSet().size : membros(ex, b.dataset.p).length; });
        if (res.vencedor && !membros(ex, res.vencedor).length) res.vencedor = null;
        atualizarResultado(ex);
      });
      $('modos').addEventListener('click', e => {
        const b = e.target.closest('[data-m]'); if (!b) return;
        res.modo = b.dataset.m;
        $('modos').querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
        atualizarResultado(ex);
      });
      ligarResultado(ex);
      $('registar').addEventListener('click', () => registar(ex));
    }

    function rolarParaTab() {
      const t = conteudo.querySelector('.ex-tab.sel');
      if (t) t.parentElement.scrollLeft = t.offsetLeft - 14;
    }

    function cartaoJog(ex, j) {
      const c = ex.equipas[j.id], cor = c ? corPorId(c) : null, f = foraSet().has(j.id);
      return `<button class="jog ${f ? 'fora' : ''} ${cor && !f ? 'com-cor' : ''}" data-j="${j.id}" ${cor ? `style="--c:${cor.cor}"` : ''} aria-label="${esc(j.nome)}${cor && !f ? `, equipa ${cor.nome}` : ''}${f ? ', não treina' : ''}">
        <span class="jog-ft">${fotoHTML(j, 'av')}</span>
        <span class="jog-nome">${esc(nomeCurto(j.nome))}</span>
        ${j.numero != null ? `<span class="jog-num">${j.numero}</span>` : ''}
        ${f ? '<span class="jog-tag">Não treina</span>' : cor ? `<span class="jog-tag cor"><i class="dot" style="background:${cor.cor}"></i>${cor.nome}</span>` : ''}
      </button>`;
    }

    function resultadoFeito(ex) {
      const r = registoDe(ex);
      return `<div class="res-feito cartao">
        <p class="res-feito-txt">${esc(resumoRegisto(r))}</p>
        <p class="dica">${horaHM(r.criado_em)}${r.pendente ? ' · por enviar' : ''}</p>
        <button class="btn perigo" id="anularRes">Anular resultado</button>
      </div>`;
    }

    function resultadoHTML(ex) {
      const usadas = coresUsadas(ex);
      const semEquipas = '<p class="vazio">Forma primeiro as equipas acima.</p>';
      const pilha = cor => {
        const ms = membros(ex, cor), n = ms.length;
        return `<span class="pilha">${ms.slice(0, 5).map(j => fotoHTML(j, 'av mini')).join('')}${n > 5 ? `<span class="av mini pilha-mais">+${n - 5}</span>` : ''}</span>`;
      };
      const eqBtn = (c, attr, sel, rotulo) => `
        <button class="eq ${sel ? 'sel' : ''}" ${attr}="${c.id}" style="--c:${c.cor}" aria-pressed="${sel}">
          <span class="eq-nome"><i class="dot" style="background:${c.cor}"></i>${c.nome}</span>
          <span class="eq-n">${membros(ex, c.id).length} jogadores</span>
          ${pilha(c.id)}
          ${sel ? `<span class="eq-sel">${icon('ok', 16)}${rotulo}</span>` : ''}
        </button>`;
      if (res.modo === 'vitoria') {
        if (!usadas.length) return semEquipas;
        return `<p class="dica">Toca na equipa que ganhou (+${ex.pontos} a cada jogador).</p><div class="equipas-res">${usadas.map(c => eqBtn(c, 'data-v', res.vencedor === c.id, 'Ganhou')).join('')}</div>`;
      }
      if (res.modo === 'empate') {
        if (!usadas.length) return semEquipas;
        return `<p class="dica">Normalmente um empate não dá pontos: nesse caso não registes nada. Se der, marca as equipas empatadas.</p>
          <div class="equipas-res">${usadas.map(c => eqBtn(c, 'data-e', res.empate.has(c.id), 'Empatou')).join('')}</div>
          <div class="linha-pts"><span>Pontos por jogador</span>${stepperHTML('empate', res.pontosEmpate ?? Math.ceil(ex.pontos / 2))}</div>`;
      }
      if (res.modo === 'lugares') {
        if (!usadas.length) return semEquipas;
        const pl = res.pontosLug ?? { 1: ex.pontos, 2: Math.max(1, Math.round(ex.pontos / 2)), 3: 1 };
        return `<p class="dica">Para exercícios com várias equipas: escolhe o lugar de cada uma.</p>
          <div class="lugares">${usadas.map(c => `
            <div class="lugar-linha"><span class="lugar-cor"><i class="dot" style="background:${c.cor}"></i>${c.nome}</span>
              <div class="lugar-ops" data-c="${c.id}">${[1, 2, 3].map(l => `<button data-l="${l}" class="${Number(res.lugares[c.id]) === l ? 'sel' : ''}">${l}.º</button>`).join('')}</div>
            </div>`).join('')}</div>
          ${[1, 2, 3].map(l => `<div class="linha-pts"><span>Pontos do ${l}.º</span>${stepperHTML(`l${l}`, pl[l])}</div>`).join('')}`;
      }
      const js = ativos().filter(j => !foraSet().has(j.id));
      return `<p class="dica">Toca nos jogadores que ganharam (+${ex.pontos} cada).</p>
        <div class="chips-jog">${js.map(j => `<button class="chip-jog ${res.individuais.has(j.id) ? 'sel' : ''}" data-i="${j.id}">${fotoHTML(j, 'av mini')}${esc(nomeCurto(j.nome))}</button>`).join('')}</div>`;
    }
    function atualizarResumo(ex) {
      const es = entradas(ex);
      const r = $('acaoResumo'), b = $('registar');
      if (r) r.textContent = es.length ? resumo(es) : 'Escolhe quem ganhou';
      if (b) b.disabled = !es.length;
    }
    function atualizarResultado(ex) {
      const r = $('resultado'); if (!r) return;
      r.innerHTML = resultadoHTML(ex);
      ligarResultado(ex);
      atualizarResumo(ex);
    }
    function ligarResultado(ex) {
      const r = $('resultado'); if (!r) return;
      r.onclick = e => {
        const v = e.target.closest('[data-v]'), em = e.target.closest('[data-e]'), l = e.target.closest('[data-l]'), i = e.target.closest('[data-i]');
        if (v) res.vencedor = res.vencedor === v.dataset.v ? null : v.dataset.v;
        else if (em) res.empate.has(em.dataset.e) ? res.empate.delete(em.dataset.e) : res.empate.add(em.dataset.e);
        else if (l) {
          const c = l.parentElement.dataset.c;
          if (Number(res.lugares[c]) === Number(l.dataset.l)) delete res.lugares[c]; else res.lugares[c] = Number(l.dataset.l);
        } else if (i) res.individuais.has(i.dataset.i) ? res.individuais.delete(i.dataset.i) : res.individuais.add(i.dataset.i);
        else return;
        atualizarResultado(ex);
      };
      ligarSteppers(r, (k, v) => {
        if (k === 'empate') res.pontosEmpate = v;
        else { res.pontosLug ??= { 1: ex.pontos, 2: Math.max(1, Math.round(ex.pontos / 2)), 3: 1 }; res.pontosLug[Number(k.slice(1))] = v; }
        atualizarResumo(ex);
      });
    }

    function registar(ex) {
      const es = entradas(ex); if (!es.length) return;
      const reg = { id: uuid(), tipo: 'exercicio', nome: ex.nome.trim() || `Exercício ${plano.exercicios.indexOf(ex) + 1}`, entradas: es, criado_em: new Date().toISOString() };
      registos.set(reg.id, { ...reg, anulado: false, pendente: true, treinador_id: auth.id });
      outbox.push({ op: 'registar', reg }); guardarOutbox();
      ex.registo = reg.id;
      if (ex.nome.trim() && !exercicios.some(x => norm(x.nome) === norm(ex.nome))) exercicios.unshift({ nome: ex.nome.trim(), pontos: ex.pontos });
      // Passa ao próximo exercício por jogar, se houver.
      const i = plano.exercicios.indexOf(ex);
      const prox = plano.exercicios.slice(i + 1).find(x => !feito(x));
      if (prox) plano.atual = prox.id;
      Object.assign(res, novoResultado());
      guardarPlano(); enviar();
      mostrarDesfazer(reg.id, `Exercício ${i + 1} · ${resumo(es)}${prox ? ` · a seguir: exercício ${plano.exercicios.indexOf(prox) + 1}` : ''}`);
      desenhar();
      if (!prox) {
        const b = $('registar');
        if (b) { b.classList.add('feito'); setTimeout(() => $('registar')?.classList.remove('feito'), 1600); }
      }
    }

    function mostrarDesfazer(id, txt) {
      const d = $('desfazer');
      d.innerHTML = `<span><b>Registado</b> ${esc(txt)}</span><button class="btn" id="anularUltimo">Anular</button>`;
      d.hidden = false;
      d.animate(reduzMovimento() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
      d.querySelector('#anularUltimo').addEventListener('click', () => { anular(id); esconderDesfazer(); });
      clearTimeout(mostrarDesfazer.t);
      mostrarDesfazer.t = setTimeout(esconderDesfazer, ANULAR_MS);
    }
    async function esconderDesfazer() {
      const d = $('desfazer'); if (!d || d.hidden) return;
      await d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).finished;
      d.hidden = true;
    }

    function anular(id) {
      const r = registos.get(id); if (!r || r.anulado) return;
      const i = outbox.findIndex(o => o.op === 'registar' && o.reg.id === id);
      if (i >= 0 && !(i === 0 && aEnviar)) { outbox.splice(i, 1); guardarOutbox(); registos.delete(id); }
      else { r.anulado = true; outbox.push({ op: 'anular', id }); guardarOutbox(); }
      const ex = plano.exercicios.find(e => e.registo === id);
      if (ex) { ex.registo = null; plano.atual = ex.id; guardarPlano(); }
      enviar();
      esconderDesfazer();
      toast('Resultado anulado');
      desenhar();
    }

    // ===================== HOJE =====================
    function desenharHoje() {
      const hoje = [...registos.values()].filter(r => dayKey(r.criado_em) === dayKey()).sort((a, b) => b.criado_em.localeCompare(a.criado_em));
      const rk = calcularRanking([...jogadores.values()], [...registos.values()]);
      const top = rk.filter(x => x.hoje > 0).sort((a, b) => b.hoje - a.hoje || a.pos - b.pos);
      const nomeT = id => treinadores.find(t => t.id === id)?.nome || '';
      conteudo.innerHTML = `
        <section class="bloco">
          <h2>Resultados de hoje</h2>
          ${hoje.length ? `<ul class="lista-reg">${hoje.map(r => {
            const gs = grupos(r.entradas);
            return `<li class="reg ${r.anulado ? 'anulado' : ''}">
              <div class="reg-topo"><time class="num-t">${horaHM(r.criado_em)}</time><strong>${esc(r.nome || (r.tipo === 'ajuste' ? 'Ajuste manual' : 'Exercício'))}</strong>
                ${r.pendente ? '<span class="pill ambar">Por enviar</span>' : ''}${r.anulado ? '<span class="pill">Anulado</span>' : ''}</div>
              <div class="reg-grupos">${gs.map(g => {
                const c = corPorId(g.c);
                const quem = g.c ? c.nome : (g.ids.length === 1 ? esc(nomeCurto(jogadores.get(g.ids[0])?.nome || '')) : 'Individual');
                return `<span class="grp">${g.c ? `<i class="dot" style="background:${c.cor}"></i>` : ''}${quem}${g.l === 0 ? ' (empate)' : g.l > 1 ? ` (${rotuloLugar(g.l)})` : ''} <b class="${g.p < 0 ? 'neg' : ''}">${g.p > 0 ? '+' : '−'}${Math.abs(g.p)}</b>${g.ids.length > 1 ? ` ×${g.ids.length}` : ''}</span>`;
              }).join('')}</div>
              <div class="reg-rodape"><span>${esc(nomeT(r.treinador_id))}</span>${r.anulado ? '' : `<button class="btn-txt perigo" data-anular="${r.id}">Anular</button>`}</div>
            </li>`;
          }).join('')}</ul>` : '<p class="vazio">Ainda não há resultados hoje.</p>'}
        </section>
        <section class="bloco">
          <h2>Pontos de hoje</h2>
          ${top.length ? `<ol class="lista-pts">${top.map(x => `<li>${fotoHTML(jogadores.get(x.id), 'av mini')}<span class="lp-nome">${esc(x.nome)}</span><b class="num-t">+${x.hoje}</b><small>${x.pos}.º no mês</small></li>`).join('')}</ol>` : '<p class="vazio">Ninguém pontuou ainda.</p>'}
        </section>`;
      conteudo.querySelectorAll('[data-anular]').forEach(b => b.addEventListener('click', () => {
        const r = registos.get(b.dataset.anular);
        if (confirm(`Anular “${r.nome || 'registo'}” das ${horaHM(r.criado_em)}? Os pontos são retirados.`)) anular(r.id);
      }));
    }

    // ===================== PLANTEL =====================
    function desenharPlantel() {
      const todos = [...jogadores.values()].sort((a, b) => (b.ativo - a.ativo) || (a.numero ?? 999) - (b.numero ?? 999) || a.nome.localeCompare(b.nome, 'pt'));
      conteudo.innerHTML = `
        <section class="bloco">
          <div class="bloco-tit"><h2>Plantel</h2><span class="etq">${todos.filter(j => j.ativo).length} ativos</span></div>
          <div class="botoes-linha">
            <button class="btn prim" id="novo">${icon('somar', 18)}Adicionar</button>
            <label class="btn">${icon('camara', 18)}Importar fotos<input type="file" accept="image/*" multiple id="impFotos" hidden></label>
            <button class="btn" id="impNomes">Colar nomes</button>
          </div>
          <p class="dica">Importar fotos: o nome de cada ficheiro é o nome do jogador (ex.: <code>10 - João Silva.jpg</code>). Se o jogador já existir, só muda a foto.</p>
          <p class="progresso-imp" id="prog" hidden></p>
          <ul class="lista-plantel">${todos.map(j => `
            <li><button class="pl ${j.ativo ? '' : 'inativo'}" data-j="${j.id}">${fotoHTML(j)}<span class="pl-nome">${esc(j.nome)}</span>${j.numero != null ? `<span class="pl-num num-t">${j.numero}</span>` : ''}${j.ativo ? '' : '<span class="pill">Inativo</span>'}</button></li>`).join('')}
          </ul>
        </section>`;
      $('novo').addEventListener('click', () => editarJogador(null));
      conteudo.querySelector('.lista-plantel').addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (b) editarJogador(jogadores.get(b.dataset.j)); });
      $('impFotos').addEventListener('change', e => importarFotos([...e.target.files]));
      $('impNomes').addEventListener('click', importarNomes);
    }
    async function guardarJ(j) {
      const row = await be.guardarJogador(auth, j);
      if (row) jogadores.set(row.id, row);
      return row;
    }
    function editarJogador(j) {
      const d = { ...(j || { nome: '', numero: null, foto: null, ativo: true }) };
      folha(`
        <h2>${j ? 'Editar jogador' : 'Novo jogador'}</h2>
        <form class="form" id="fj">
          <label class="foto-edit">
            <span id="prev">${fotoHTML(d.id ? d : { ...d, id: 'novo' }, 'av grande')}</span>
            <span class="btn" id="fFotoBtn">${icon('camara', 18)}${d.foto ? 'Mudar foto' : 'Escolher foto'}</span>
            <input type="file" accept="image/*" id="fFoto" hidden>
          </label>
          <button type="button" class="btn-txt perigo" id="semFoto" ${d.foto ? '' : 'hidden'}>Remover foto</button>
          <label>Nome<input name="nome" required value="${esc(d.nome)}" autocomplete="off"></label>
          <label>Número (opcional)<input name="numero" inputmode="numeric" pattern="[0-9]*" value="${d.numero ?? ''}"></label>
          ${j ? `<label class="interruptor"><input type="checkbox" name="ativo" ${d.ativo ? 'checked' : ''}><span>Entra no ranking</span></label>` : ''}
          <p class="erro" id="erroJ" hidden></p>
          <button class="btn prim grande">Guardar</button>
          ${j ? `<div class="zona-perigo">
            <p class="dica">Se o jogador saiu do plantel, desliga “Entra no ranking”: o histórico fica intacto. Eliminar apaga o jogador de vez.</p>
            <button type="button" class="btn perigo" id="eliminarJ">${icon('lixo', 18)}Eliminar jogador</button>
          </div>` : ''}
        </form>`, (f, fechar) => {
        const mostrarFoto = () => {
          f.querySelector('#prev').innerHTML = fotoHTML({ ...d, id: d.id || 'novo' }, 'av grande');
          f.querySelector('#semFoto').hidden = !d.foto;
          f.querySelector('#fFotoBtn').lastChild.textContent = d.foto ? 'Mudar foto' : 'Escolher foto';
        };
        f.querySelector('#fFoto').addEventListener('change', async e => {
          const file = e.target.files[0]; if (!file) return;
          try { d.foto = await prepararFoto(file); mostrarFoto(); }
          catch { toast('Não foi possível ler a imagem.', 'erro'); }
          e.target.value = '';
        });
        f.querySelector('#semFoto').addEventListener('click', () => { d.foto = null; mostrarFoto(); });
        f.querySelector('#eliminarJ')?.addEventListener('click', async () => {
          const rk = calcularRanking([...jogadores.values()], [...registos.values()]).find(x => x.id === j.id);
          const aviso = rk && rk.total ? `\n\nTem ${rk.total} pontos este mês: deixam de contar no ranking e no histórico.` : '';
          if (!confirm(`Eliminar ${j.nome} de vez?${aviso}\n\nIsto não se pode desfazer.`)) return;
          try {
            await be.eliminarJogador(auth, j.id);
            jogadores.delete(j.id);
            // Tira-o das equipas do treino de hoje.
            let mudou = false;
            for (const ex of plano.exercicios) if (ex.equipas[j.id]) { delete ex.equipas[j.id]; mudou = true; }
            if ((plano.fora || []).includes(j.id)) { plano.fora = plano.fora.filter(x => x !== j.id); mudou = true; }
            res.individuais.delete(j.id);
            if (mudou) guardarPlano();
            fechar(); toast(`${nomeCurto(j.nome)} eliminado`); desenhar();
          } catch (err) {
            const er = f.querySelector('#erroJ'); er.textContent = err.rede ? 'Sem ligação. Tenta de novo.' : err.message; er.hidden = false;
          }
        });
        f.querySelector('#fj').addEventListener('submit', async e => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const nome = String(fd.get('nome')).replace(/\s+/g, ' ').trim();
          const er = f.querySelector('#erroJ');
          if (!nome) { er.textContent = 'Escreve o nome do jogador.'; er.hidden = false; return; }
          const igual = [...jogadores.values()].find(x => x.id !== j?.id && norm(x.nome) === norm(nome));
          if (igual && !confirm(`Já existe um jogador chamado “${igual.nome}”. Guardar na mesma?`)) return;
          const btn = e.target.querySelector('button.prim'); btn.disabled = true;
          try {
            await guardarJ({ id: j?.id, nome, numero: fd.get('numero') ? Number(fd.get('numero')) : null, foto: d.foto, ativo: j ? fd.get('ativo') === 'on' : true });
            fechar(); toast('Guardado ✓', 'ok'); desenhar();
          } catch (err) {
            const er = f.querySelector('#erroJ'); er.textContent = err.rede ? 'Sem ligação. Tenta de novo.' : err.message; er.hidden = false; btn.disabled = false;
          }
        });
      });
    }
    async function importarFotos(files) {
      const prog = $('prog'); prog.hidden = false;
      let ok = 0, novos = 0;
      for (const [i, file] of files.entries()) {
        prog.textContent = `A importar ${i + 1} de ${files.length}…`;
        try {
          const { nome, numero } = nomeDoFicheiro(file.name);
          const foto = await prepararFoto(file);
          const ex = [...jogadores.values()].find(j => norm(j.nome) === norm(nome));
          if (ex) await guardarJ({ ...ex, foto, numero: ex.numero ?? numero });
          else { await guardarJ({ nome, numero, foto, ativo: true }); novos++; }
          ok++;
        } catch (e) { console.warn(file.name, e); }
      }
      prog.textContent = `${ok} de ${files.length} fotos importadas (${novos} ${novos === 1 ? 'jogador novo' : 'jogadores novos'}).`;
      setTimeout(desenhar, 1800);
    }
    function importarNomes() {
      folha(`
        <h2>Colar nomes</h2>
        <p class="dica">Um jogador por linha. Opcional: número antes do nome (ex.: <code>10 João Silva</code>).</p>
        <form class="form" id="fn">
          <textarea name="nomes" rows="10" placeholder="1 Rodrigo Ferreira&#10;2 Tiago Moreira"></textarea>
          <button class="btn prim grande">Adicionar</button>
        </form>`, (f, fechar) => {
        f.querySelector('#fn').addEventListener('submit', async e => {
          e.preventDefault();
          const linhas = String(new FormData(e.target).get('nomes')).split('\n').map(s => s.trim()).filter(Boolean);
          const btn = e.target.querySelector('button'); btn.disabled = true;
          let n = 0;
          for (const l of linhas) {
            const { nome, numero } = nomeDoFicheiro(`${l}.x`);
            if (!nome || [...jogadores.values()].some(j => norm(j.nome) === norm(nome))) continue;
            try { await guardarJ({ nome, numero, foto: null, ativo: true }); n++; } catch (err) { toast(err.message, 'erro'); break; }
          }
          fechar(); toast(`${n} ${n === 1 ? 'jogador adicionado' : 'jogadores adicionados'}`, 'ok'); desenhar();
        });
      });
    }

    // ===================== MAIS =====================
    function desenharMais() {
      conteudo.innerHTML = `
        <section class="bloco">
          <h2>Ajuste manual de pontos</h2>
          <p class="dica">Para corrigir um erro. Fica registado como “ajuste”.</p>
          <form class="form cartao" id="fa">
            <label>Jogador<select name="j" required><option value="">Escolher…</option>${ativos().map(j => `<option value="${j.id}">${esc(j.nome)}</option>`).join('')}</select></label>
            <div class="linha-pts"><span>Pontos (pode ser negativo)</span>${stepperHTML('aj', 1, { min: -50 })}</div>
            <label>Motivo (opcional)<input name="motivo" placeholder="ex.: correção do treino de terça"></label>
            <button class="btn prim">Aplicar ajuste</button>
          </form>
        </section>
        <section class="bloco">
          <h2>Histórico</h2>
          <select id="mesH" class="campo">${Array.from({ length: 12 }, (_, i) => { let m = monthKey(); for (let k = 0; k < i; k++) m = prevMonthKey(m); return `<option value="${m}">${monthName(m)}</option>`; }).join('')}</select>
          <div id="hist"><p class="vazio">A carregar…</p></div>
          <button class="btn" id="exportar" hidden>Exportar para Excel (CSV)</button>
        </section>
        <section class="bloco">
          <h2>Treinadores</h2>
          <ul class="lista-simples">${treinadores.map(t => `<li><span class="ls-nome">${esc(t.nome)}</span>${t.id === auth.id ? '<span class="pill">Tu</span>' : treinadores.length > 1 ? `<button class="btn-txt perigo" data-remover="${t.id}">Remover</button>` : ''}</li>`).join('')}</ul>
          <div class="botoes-linha">
            <button class="btn" id="novoT">${icon('somar', 18)}Adicionar treinador</button>
            <button class="btn" id="mudarPin">Mudar o meu PIN</button>
          </div>
        </section>
        <section class="bloco">
          <h2>Aparelho</h2>
          <div class="botoes-col">
            <a class="btn" href="#/ecra">Abrir o ecrã de exposição aqui</a>
            <a class="btn" href="#/">Mudar de modo</a>
            ${be.modo === 'demo' ? '<button class="btn" id="repor">Repor dados de demonstração</button>' : ''}
            <button class="btn perigo" id="sair">Terminar sessão (${esc(auth.nome)})</button>
          </div>
        </section>`;
      let aj = 1;
      ligarSteppers($('fa'), (_, v) => { aj = v; });
      $('fa').addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const j = fd.get('j'); if (!j || !aj) return;
        const reg = { id: uuid(), tipo: 'ajuste', nome: String(fd.get('motivo') || '').trim() || 'Ajuste manual', entradas: [{ j, p: aj, l: null, c: null }], criado_em: new Date().toISOString() };
        registos.set(reg.id, { ...reg, anulado: false, pendente: true, treinador_id: auth.id });
        outbox.push({ op: 'registar', reg }); guardarOutbox(); enviar();
        mostrarDesfazer(reg.id, `${nomeCurto(jogadores.get(j).nome)} ${aj > 0 ? '+' : '−'}${Math.abs(aj)}`);
        e.target.reset(); aj = 1; $('fa').querySelector('output').textContent = 1;
        toast('Ajuste aplicado ✓', 'ok');
      });
      const carregarHist = async () => {
        const mk = $('mesH').value, h = $('hist');
        h.innerHTML = '<p class="vazio">A carregar…</p>';
        try {
          const rs = mk === monthKey() ? [...registos.values()] : await be.getRegistosMeses([mk]);
          const todos = [...jogadores.values()].map(j => ({ ...j, ativo: true }));
          const rk = calcularRanking(todos, rs, { mes: mk, dia: '0000-00-00' }).filter(x => x.total > 0);
          $('exportar').hidden = !rk.length;
          $('exportar').onclick = () => exportarCSV(mk, rk);
          h.innerHTML = rk.length ? `<ol class="lista-pts">${rk.map(x => `<li><span class="lp-pos num-t">${x.pos}.º</span>${fotoHTML(jogadores.get(x.id), 'av mini')}<span class="lp-nome">${esc(x.nome)}</span><b class="num-t neutro">${x.total}</b><small>${x.vitorias} vit.</small></li>`).join('')}</ol>` : '<p class="vazio">Sem pontos neste mês.</p>';
        } catch { h.innerHTML = '<p class="vazio">Sem ligação.</p>'; $('exportar').hidden = true; }
      };
      $('mesH').addEventListener('change', carregarHist); carregarHist();
      $('novoT').addEventListener('click', () => folha(`
        <h2>Novo treinador</h2>
        <form class="form" id="ft">
          <label>Nome<input name="nome" required></label>
          <label>PIN (4 a 6 números)<input name="pin" required inputmode="numeric" pattern="[0-9]{4,6}" type="password" autocomplete="new-password"></label>
          <p class="erro" id="erroT" hidden></p>
          <button class="btn prim grande">Criar</button>
        </form>`, (f, fechar) => {
        f.querySelector('#ft').addEventListener('submit', async e => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await be.criarTreinador(auth, String(fd.get('nome')).trim(), String(fd.get('pin')));
            treinadores = await be.listarTreinadores(); fechar(); toast('Treinador criado ✓', 'ok'); desenhar();
          } catch (err) { const er = f.querySelector('#erroT'); er.textContent = err.message; er.hidden = false; }
        });
      }));
      conteudo.querySelectorAll('[data-remover]').forEach(b => b.addEventListener('click', async () => {
        const t = treinadores.find(x => x.id === b.dataset.remover);
        if (!t || !confirm(`Remover ${t.nome}? Deixa de conseguir entrar. Os resultados que registou ficam.`)) return;
        try { await be.removerTreinador(auth, t.id); treinadores = await be.listarTreinadores(); toast(`${t.nome} removido`); desenhar(); }
        catch (err) { toast(err.rede ? 'Sem ligação. Tenta de novo.' : err.message, 'erro'); }
      }));
      $('mudarPin').addEventListener('click', () => folha(`
        <h2>Mudar o meu PIN</h2>
        <form class="form" id="fp">
          <label>PIN novo (4 a 6 números)<input name="pin" required inputmode="numeric" pattern="[0-9]{4,6}" type="password" autocomplete="new-password"></label>
          <label>Repetir PIN novo<input name="pin2" required inputmode="numeric" pattern="[0-9]{4,6}" type="password" autocomplete="new-password"></label>
          <p class="erro" id="erroP" hidden></p>
          <button class="btn prim grande">Guardar PIN</button>
        </form>`, (f, fechar) => {
        f.querySelector('#fp').addEventListener('submit', async e => {
          e.preventDefault();
          const fd = new FormData(e.target), er = f.querySelector('#erroP');
          const novo = String(fd.get('pin'));
          if (novo !== String(fd.get('pin2'))) { er.textContent = 'Os PIN não coincidem.'; er.hidden = false; return; }
          try {
            await be.alterarPin(auth, novo);
            auth.pin = novo; localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
            fechar(); toast('PIN alterado ✓', 'ok');
          } catch (err) { er.textContent = err.rede ? 'Sem ligação. Tenta de novo.' : err.message; er.hidden = false; }
        });
      }));
      $('repor')?.addEventListener('click', () => {
        if (!confirm('Apagar os dados de demonstração e recomeçar?')) return;
        be.repor(); [AUTH_KEY, OUTBOX_KEY, PLANO_KEY, ULTIMO_KEY].forEach(k => localStorage.removeItem(k)); location.reload();
      });
      $('sair').addEventListener('click', () => { if (confirm('Terminar sessão neste aparelho?')) sair(); });
    }

    function exportarCSV(mk, rk) {
      // Ponto e vírgula + BOM: abre bem no Excel em português.
      const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const linhas = [['Posição', 'Nome', 'Número', 'Pontos', 'Exercícios ganhos'].map(q).join(';'),
        ...rk.map(x => [x.pos, x.nome, x.numero ?? '', x.total, x.vitorias].map(q).join(';'))];
      const blob = new Blob(['\ufeff' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `ranking-sub19-${mk}.csv`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }

    // Telemóvel aberto de um dia para o outro: recarrega para começar o treino novo.
    const verDia = () => { if (dayKey() !== diaApp && !raiz.querySelector('.folha-fundo')) location.reload(); };
    const aoVisivel = () => { if (document.visibilityState === 'visible') verDia(); };
    document.addEventListener('visibilitychange', aoVisivel);
    const tDia = setInterval(verDia, 60e3);
    limpeza.push(() => { document.removeEventListener('visibilitychange', aoVisivel); clearInterval(tDia); });

    function sair() { localStorage.removeItem(AUTH_KEY); location.reload(); }

    desenhar();
    enviar();
  }
}
