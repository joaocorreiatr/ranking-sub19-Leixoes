// MODO TREINADOR (telemóvel). Pensado para usar com uma mão, no campo.
import { CORES, corPorId, rotuloLugar } from './cores.js';
import { calcularRanking } from './ranking.js';
import { prepararFoto, nomeDoFicheiro } from './foto.js';
import {
  dayKey, monthKey, prevMonthKey, monthName, esc, iniciais, nomeCurto, corAvatar, uuid, horaHM,
  reduzMovimento, EASE_OUT,
} from './util.js';

const AUTH_KEY = 'rk-auth', OUTBOX_KEY = 'rk-outbox', PONTOS_KEY = 'rk-pontos';
const ANULAR_MS = 2 * 60e3;
const EASE_DRAWER = 'cubic-bezier(0.32, 0.72, 0, 1)';

const I = {
  registar: '<path d="M12 5v14M5 12h14"/>',
  hoje: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  plantel: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.5 14.6c1.6.6 2.7 2.1 3 4.4"/>',
  mais: '<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
  menos: '<path d="M5 12h14"/>',
  fora: '<circle cx="12" cy="12" r="8"/><path d="m6.5 6.5 11 11"/>',
  limpar: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5"/>',
  camara: '<path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4z"/><circle cx="12" cy="13.2" r="3.3"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
};
const icon = (n, s = 22) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

function fotoHTML(j, cls = 'av') {
  return j?.foto
    ? `<img class="${cls}" src="${esc(j.foto)}" alt="" decoding="async" loading="lazy">`
    : `<span class="${cls} av-ini" style="background:${corAvatar(j?.id || '')}">${esc(iniciais(j?.nome))}</span>`;
}
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export async function montar(raiz, be) {
  document.body.className = 'pagina-treinador';
  raiz.className = 'ux'; raiz.dataset.theme = 'light';
  let destruido = false;
  const limpeza = [];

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
              <h1>Primeiro acesso</h1>
              <p class="sub">Cria o primeiro treinador. Depois podes adicionar os adjuntos em “Mais”.</p>
              <form class="cartao form" id="f">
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
              const id = await be.criarPrimeiroTreinador(String(f.get('nome')).trim(), String(f.get('pin')));
              auth = { id, nome: String(f.get('nome')).trim(), pin: String(f.get('pin')) };
              localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
              treinadores = await be.listarTreinadores();
              resolve();
            } catch (err) { erro.textContent = err.message; erro.hidden = false; }
          });
          return;
        }
        raiz.innerHTML = `
          <main class="login">
            <h1>Quem és?</h1>
            <div class="lista-treinadores">
              ${treinadores.map(t => `<button class="cartao treinador-btn" data-id="${t.id}"><span class="av av-ini" style="background:${corAvatar(t.id)}">${esc(iniciais(t.nome))}</span>${esc(t.nome)}</button>`).join('')}
            </div>
            ${be.modo === 'demo' ? '<p class="sub">Demonstração: o PIN do “Mister” é <b>1234</b>.</p>' : ''}
            <a class="link" href="#/">Mudar de modo</a>
          </main>`;
        raiz.querySelectorAll('.treinador-btn').forEach(b => b.addEventListener('click', () => pedirPin(treinadores.find(t => t.id === b.dataset.id))));
      };
      const pedirPin = t => {
        let pin = '';
        raiz.innerHTML = `
          <main class="login">
            <button class="link voltar" id="voltar">← Voltar</button>
            <h1>${esc(t.nome)}</h1>
            <p class="sub">Introduz o teu PIN</p>
            <div class="pin-pontos" id="pontos">${'<i></i>'.repeat(4)}</div>
            <p class="erro" id="erro" hidden></p>
            <div class="teclado">
              ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}
              <button data-k="apagar" aria-label="Apagar">⌫</button><button data-k="0">0</button><button data-k="ok" class="ok">OK</button>
            </div>
          </main>`;
        const pontos = raiz.querySelector('#pontos'), erro = raiz.querySelector('#erro');
        const mostrar = () => { pontos.innerHTML = Array.from({ length: Math.max(4, pin.length) }, (_, i) => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join(''); };
        const tentar = async () => {
          if (pin.length < 4) return;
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
    const eqGuardado = await be.getEstado('equipas');
    let equipas = eqGuardado?.dia === dayKey() ? eqGuardado : { dia: dayKey(), cores: {}, fora: [] };
    let outbox = JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]');
    let ligado = true;
    let aba = 'registar';
    let pincel = 'laranja';
    const ultimo = { id: null, ate: 0, resumo: '' };
    const form = novoForm();

    function novoForm() {
      const p = Number(localStorage.getItem(PONTOS_KEY)) || 3;
      return { nome: '', pontos: p, modo: 'vitoria', vencedor: null, empate: new Set(), pontosEmpate: Math.ceil(p / 2), lugares: {}, pontosLug: { 1: p, 2: Math.max(1, Math.round(p / 2)), 3: 1 }, individuais: new Set() };
    }

    raiz.innerHTML = `
      <div class="app">
        <header class="barra">
          <div>
            <strong>Ranking Sub-19</strong>
            <span class="barra-sub">${esc(auth.nome)}${be.modo === 'demo' ? ' · demonstração' : ''}</span>
          </div>
          <span class="estado-rede" id="rede"><i></i><span></span></span>
        </header>
        <main class="conteudo" id="conteudo"></main>
        <div class="desfazer" id="desfazer" hidden></div>
        <div class="toast" id="toast" hidden></div>
        <nav class="abas" id="abas">
          ${[['registar', 'Registar'], ['hoje', 'Hoje'], ['plantel', 'Plantel'], ['mais', 'Mais']].map(([k, t]) => `<button data-aba="${k}">${icon(k)}<span>${t}</span></button>`).join('')}
        </nav>
      </div>`;
    const $ = id => raiz.querySelector('#' + id);
    const conteudo = $('conteudo');

    // ---------- utilidades de UI ----------
    let toastT;
    function toast(txt, tipo = '') {
      const t = $('toast'); t.textContent = txt; t.className = `toast ${tipo}`; t.hidden = false;
      t.animate(reduzMovimento() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translate(-50%, -8px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 200, easing: EASE_OUT, fill: 'both' });
      clearTimeout(toastT);
      toastT = setTimeout(() => t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: EASE_OUT, fill: 'both' }).finished.then(() => { t.hidden = true; }), 2600);
    }

    function folha(html, aoMontar) {
      const fundo = document.createElement('div');
      fundo.className = 'folha-fundo';
      fundo.innerHTML = `<div class="folha" role="dialog" aria-modal="true"><button class="folha-x" aria-label="Fechar">${icon('fechar', 20)}</button>${html}</div>`;
      raiz.append(fundo); // dentro de .ux, para herdar os tokens
      const f = fundo.querySelector('.folha');
      const reduz = reduzMovimento();
      fundo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: EASE_OUT });
      f.animate(reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 320, easing: EASE_DRAWER });
      const fechar = async () => {
        fundo.style.pointerEvents = 'none';
        f.animate(reduz ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 200, easing: EASE_OUT, fill: 'forwards' });
        await fundo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: EASE_OUT, fill: 'forwards' }).finished;
        fundo.remove();
      };
      fundo.addEventListener('click', e => { if (e.target === fundo || e.target.closest('.folha-x')) fechar(); });
      aoMontar?.(f, fechar);
      return fechar;
    }

    function stepperHTML(nome, valor, { min = 0, max = 50 } = {}) {
      return `<div class="stepper" data-step="${nome}" data-min="${min}" data-max="${max}">
        <button type="button" data-d="-1" aria-label="Menos">${icon('menos', 20)}</button>
        <output>${valor}</output>
        <button type="button" data-d="1" aria-label="Mais">${icon('registar', 20)}</button>
      </div>`;
    }
    function ligarSteppers(el, aoMudar) {
      el.querySelectorAll('.stepper').forEach(s => s.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        const o = s.querySelector('output');
        const v = Math.max(Number(s.dataset.min), Math.min(Number(s.dataset.max), Number(o.textContent) + Number(b.dataset.d)));
        o.textContent = v; aoMudar(s.dataset.step, v);
      }));
    }

    // ---------- rede e fila de envio ----------
    function mostrarRede() {
      const r = $('rede'), pend = outbox.length;
      r.className = `estado-rede ${!ligado ? 'off' : pend ? 'pend' : 'on'}`;
      r.querySelector('span').textContent = !ligado ? 'Sem rede' : pend ? `${pend} por enviar` : 'Ligado';
    }
    const guardarOutbox = () => { localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox)); mostrarRede(); };

    let aEnviar = false, retryT;
    async function enviar() {
      if (aEnviar || !outbox.length) return;
      aEnviar = true; clearTimeout(retryT);
      try {
        while (outbox.length) {
          const op = outbox[0];
          try {
            if (op.op === 'registar') await be.registar(auth, op.reg);
            else if (op.op === 'anular') await be.anular(auth, op.id);
            outbox.shift(); guardarOutbox();
            if (op.op === 'registar') { const r = registos.get(op.reg.id); if (r) { delete r.pendente; } }
          } catch (e) {
            if (e.auth) { toast('O teu PIN deixou de ser válido. Entra de novo.', 'erro'); sair(); return; }
            if (e.rede) { ligado = false; mostrarRede(); retryT = setTimeout(enviar, 5000); return; }
            toast(`Erro ao gravar: ${e.message}`, 'erro');
            outbox.shift(); guardarOutbox();
          }
        }
        ligado = true; mostrarRede();
        if (aba === 'hoje') desenhar();
      } finally { aEnviar = false; }
    }
    const aoOnline = () => { ligado = true; mostrarRede(); enviar(); };
    addEventListener('online', aoOnline); limpeza.push(() => removeEventListener('online', aoOnline));
    limpeza.push(be.onStatus(s => { if (s === 'offline') ligado = false; else if (s === 'online') { ligado = true; enviar(); } mostrarRede(); }));

    // ---------- tempo real ----------
    let equipasSujas = false;
    limpeza.push(be.onChange(async ev => {
      if (ev.tabela === '*') {
        jogadores = new Map((await be.getJogadores()).map(j => [j.id, j]));
        const rs = await be.getRegistosMeses([monthKey()]);
        for (const r of rs) registos.set(r.id, r);
        desenhar(); return;
      }
      if (ev.tabela === 'registos' && ev.row) { registos.set(ev.row.id, ev.row); if (aba === 'hoje') desenhar(); }
      if (ev.tabela === 'jogadores' && ev.row) { jogadores.set(ev.row.id, ev.row); if (aba !== 'mais') desenhar(); }
      if (ev.tabela === 'estado' && ev.row?.chave === 'equipas' && !equipasSujas) {
        equipas = ev.row.valor?.dia === dayKey() ? ev.row.valor : equipas;
        fora = new Set(equipas.fora || []);
        if (aba === 'registar') desenhar();
      }
    }));

    let equipasT;
    function guardarEquipas() {
      equipasSujas = true; clearTimeout(equipasT);
      equipasT = setTimeout(async () => {
        try { await be.setEstado(auth, 'equipas', equipas); } catch { /* fica local; tenta na próxima alteração */ }
        equipasSujas = false;
      }, 600);
    }

    // ---------- navegação ----------
    $('abas').addEventListener('click', e => {
      const b = e.target.closest('[data-aba]'); if (!b) return;
      aba = b.dataset.aba; desenhar(); conteudo.scrollTop = 0; scrollTo(0, 0);
    });
    function desenhar() {
      raiz.querySelectorAll('[data-aba]').forEach(b => b.classList.toggle('ativa', b.dataset.aba === aba));
      raiz.querySelector('.app').classList.toggle('com-acao', aba === 'registar');
      ({ registar: desenharRegistar, hoje: desenharHoje, plantel: desenharPlantel, mais: desenharMais })[aba]();
      mostrarRede();
    }

    const ativos = () => [...jogadores.values()].filter(j => j.ativo).sort((a, b) => (a.numero ?? 999) - (b.numero ?? 999) || a.nome.localeCompare(b.nome, 'pt'));
    let fora = new Set(equipas.fora);
    const corDe = id => equipas.cores[id] || null;
    const membros = cor => ativos().filter(j => corDe(j.id) === cor && !fora.has(j.id));
    const coresUsadas = () => CORES.filter(c => membros(c.id).length);

    // ===================== REGISTAR =====================
    function entradas() {
      const f = form, out = [];
      if (f.modo === 'vitoria' && f.vencedor) for (const j of membros(f.vencedor)) out.push({ j: j.id, p: f.pontos, l: 1, c: f.vencedor });
      if (f.modo === 'empate' && f.pontosEmpate > 0) for (const c of f.empate) for (const j of membros(c)) out.push({ j: j.id, p: f.pontosEmpate, l: 0, c });
      if (f.modo === 'lugares') for (const [c, l] of Object.entries(f.lugares)) {
        const p = f.pontosLug[l]; if (!p) continue;
        for (const j of membros(c)) out.push({ j: j.id, p, l: Number(l), c });
      }
      if (f.modo === 'individual') for (const id of f.individuais) if (jogadores.has(id)) out.push({ j: id, p: f.pontos, l: 1, c: null });
      return out;
    }
    function resumo(es) {
      if (!es.length) return '';
      const g = new Map();
      for (const e of es) { const k = `${e.c}|${e.p}`; g.set(k, { c: e.c, p: e.p, n: (g.get(k)?.n || 0) + 1 }); }
      return [...g.values()].map(x => `${x.c ? corPorId(x.c).nome : 'Individual'} +${x.p} · ${x.n} jog.`).join('  ·  ');
    }

    function desenharRegistar() {
      const js = ativos();
      const usadas = coresUsadas();
      const f = form;
      const es = entradas();
      if (f.modo === 'vitoria' && f.vencedor && !membros(f.vencedor).length) f.vencedor = null;
      conteudo.innerHTML = `
        <section class="sec">
          <div class="sec-tit"><h2>Equipas</h2><button class="btn-txt" id="limpar">${icon('limpar', 18)}Limpar</button></div>
          <div class="pinceis" id="pinceis">
            ${CORES.map(c => `<button class="pincel ${pincel === c.id ? 'sel' : ''}" data-p="${c.id}" style="--c:${c.cor};--t:${c.texto}"><i></i>${c.nome}<b>${membros(c.id).length}</b></button>`).join('')}
            <button class="pincel fora ${pincel === 'fora' ? 'sel' : ''}" data-p="fora">${icon('fora', 16)}Fora hoje<b>${fora.size}</b></button>
          </div>
          <p class="dica">Escolhe uma cor e toca nos jogadores. Tocar de novo tira-os da equipa.</p>
          <div class="grelha-jog" id="grelha">
            ${js.map(j => cartaoJog(j)).join('') || '<p class="vazio">Ainda não há jogadores. Adiciona-os no separador “Plantel”.</p>'}
          </div>
        </section>

        <section class="sec">
          <h2>Exercício</h2>
          <div class="linha-ex">
            <input id="nomeEx" list="exs" placeholder="Nome (opcional)" value="${esc(f.nome)}" autocomplete="off" enterkeyhint="done">
            <datalist id="exs">${exercicios.map(x => `<option value="${esc(x.nome)}">`).join('')}</datalist>
            <div class="pontos-ex"><span>Pontos</span>${stepperHTML('pontos', f.pontos, { min: 1 })}</div>
          </div>
        </section>

        <section class="sec">
          <h2>Resultado</h2>
          <div class="segmentos" id="modos">
            ${[['vitoria', 'Vitória'], ['empate', 'Empate'], ['lugares', 'Lugares'], ['individual', 'Individual']].map(([k, t]) => `<button data-m="${k}" class="${f.modo === k ? 'sel' : ''}">${t}</button>`).join('')}
          </div>
          <div id="resultado">${resultadoHTML(usadas)}</div>
        </section>
        <div class="espaco-acao"></div>
        <div class="acao">
          <span class="acao-resumo">${es.length ? esc(resumo(es)) : 'Escolhe quem ganhou'}</span>
          <button class="btn prim grande troca" id="registar" ${es.length ? '' : 'disabled'}><span class="lbl lbl-a">Registar</span><span class="lbl lbl-b" aria-hidden="true">✓ Registado</span></button>
        </div>`;

      // pincéis
      $('pinceis').addEventListener('click', e => {
        const b = e.target.closest('[data-p]'); if (!b) return;
        pincel = b.dataset.p;
        $('pinceis').querySelectorAll('.pincel').forEach(x => x.classList.toggle('sel', x === b));
      });
      $('limpar').addEventListener('click', () => {
        if (!Object.keys(equipas.cores).length && !fora.size) return;
        if (!confirm('Limpar todas as equipas e os jogadores “fora hoje”?')) return;
        equipas.cores = {}; fora.clear(); equipas.fora = []; guardarEquipas(); desenhar();
      });
      // tocar em jogadores (sem animação: ação muito frequente)
      $('grelha').addEventListener('click', e => {
        const c = e.target.closest('[data-j]'); if (!c) return;
        const id = c.dataset.j;
        if (pincel === 'fora') {
          if (fora.has(id)) fora.delete(id); else { fora.add(id); delete equipas.cores[id]; }
          equipas.fora = [...fora];
        } else {
          if (equipas.cores[id] === pincel) delete equipas.cores[id];
          else { equipas.cores[id] = pincel; fora.delete(id); equipas.fora = [...fora]; }
        }
        equipas.dia = dayKey();
        guardarEquipas();
        c.outerHTML = cartaoJog(jogadores.get(id));
        $('pinceis').querySelectorAll('.pincel').forEach(b => {
          b.querySelector('b').textContent = b.dataset.p === 'fora' ? fora.size : membros(b.dataset.p).length;
        });
        atualizarResultado();
      });
      $('nomeEx').addEventListener('input', e => {
        f.nome = e.target.value;
        const ex = exercicios.find(x => norm(x.nome) === norm(f.nome));
        if (ex && ex.pontos !== f.pontos) { definirPontos(ex.pontos); }
      });
      ligarSteppers(conteudo.querySelector('.linha-ex'), (_, v) => definirPontos(v, false));
      $('modos').addEventListener('click', e => {
        const b = e.target.closest('[data-m]'); if (!b) return;
        f.modo = b.dataset.m;
        $('modos').querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
        atualizarResultado();
      });
      ligarResultado();
      $('registar').addEventListener('click', registar);
    }

    function definirPontos(v, redesenharStepper = true) {
      form.pontos = v;
      form.pontosEmpate = Math.ceil(v / 2);
      form.pontosLug = { 1: v, 2: Math.max(1, Math.round(v / 2)), 3: 1 };
      localStorage.setItem(PONTOS_KEY, v);
      if (redesenharStepper) conteudo.querySelector('[data-step="pontos"] output').textContent = v;
      atualizarResultado();
    }

    function cartaoJog(j) {
      const c = corDe(j.id), cor = c ? corPorId(c) : null, f = fora.has(j.id);
      return `<button class="jog ${f ? 'fora' : ''} ${cor ? 'com-cor' : ''}" data-j="${j.id}" ${cor ? `style="--c:${cor.cor};--t:${cor.texto}"` : ''}>
        ${fotoHTML(j)}
        <span class="jog-nome">${esc(nomeCurto(j.nome))}</span>
        ${j.numero != null ? `<span class="jog-num">${j.numero}</span>` : ''}
        ${f ? '<span class="jog-tag">fora</span>' : ''}
      </button>`;
    }

    function pilha(cor) {
      const ms = membros(cor), n = ms.length;
      return `<span class="pilha">${ms.slice(0, 5).map(j => fotoHTML(j, 'av mini')).join('')}${n > 5 ? `<span class="av mini pilha-mais">+${n - 5}</span>` : ''}</span>`;
    }

    function resultadoHTML(usadas) {
      const f = form;
      const semEquipas = '<p class="vazio">Forma primeiro as equipas acima.</p>';
      if (f.modo === 'vitoria') {
        if (!usadas.length) return semEquipas;
        return `<p class="dica">Toca na equipa que ganhou.</p><div class="equipas-res">${usadas.map(c => `
          <button class="eq ${f.vencedor === c.id ? 'sel' : ''}" data-v="${c.id}" style="--c:${c.cor};--t:${c.texto}">
            <span class="eq-nome">${c.nome}</span><span class="eq-n">${membros(c.id).length} jogadores</span>${pilha(c.id)}
          </button>`).join('')}</div>`;
      }
      if (f.modo === 'empate') {
        if (!usadas.length) return semEquipas;
        return `<p class="dica">Normalmente um empate não dá pontos: nesse caso não registes nada. Se der, marca as equipas empatadas.</p>
          <div class="equipas-res">${usadas.map(c => `
            <button class="eq ${f.empate.has(c.id) ? 'sel' : ''}" data-e="${c.id}" style="--c:${c.cor};--t:${c.texto}">
              <span class="eq-nome">${c.nome}</span><span class="eq-n">${membros(c.id).length} jogadores</span>${pilha(c.id)}
            </button>`).join('')}</div>
          <div class="linha-pts"><span>Pontos por jogador no empate</span>${stepperHTML('empate', f.pontosEmpate)}</div>`;
      }
      if (f.modo === 'lugares') {
        if (!usadas.length) return semEquipas;
        return `<p class="dica">Para exercícios com várias equipas. Escolhe o lugar de cada uma.</p>
          <div class="lugares">${usadas.map(c => `
            <div class="lugar-linha" style="--c:${c.cor}">
              <span class="lugar-cor"><i></i>${c.nome}</span>
              <div class="lugar-ops" data-c="${c.id}">
                ${[1, 2, 3].map(l => `<button data-l="${l}" class="${Number(f.lugares[c.id]) === l ? 'sel' : ''}">${l}.º</button>`).join('')}
              </div>
            </div>`).join('')}</div>
          <div class="linha-pts"><span>Pontos do 1.º</span>${stepperHTML('l1', f.pontosLug[1])}</div>
          <div class="linha-pts"><span>Pontos do 2.º</span>${stepperHTML('l2', f.pontosLug[2])}</div>
          <div class="linha-pts"><span>Pontos do 3.º</span>${stepperHTML('l3', f.pontosLug[3])}</div>`;
      }
      // individual
      const js = ativos().filter(j => !fora.has(j.id));
      return `<p class="dica">Toca nos jogadores que ganharam (+${f.pontos} cada).</p>
        <div class="chips-jog">${js.map(j => `<button class="chip-jog ${f.individuais.has(j.id) ? 'sel' : ''}" data-i="${j.id}">${fotoHTML(j, 'av mini')}${esc(nomeCurto(j.nome))}</button>`).join('')}</div>`;
    }

    function atualizarResultado() {
      const r = $('resultado'); if (!r) return;
      r.innerHTML = resultadoHTML(coresUsadas());
      ligarResultado();
      const es = entradas();
      conteudo.querySelector('.acao-resumo').textContent = es.length ? resumo(es) : 'Escolhe quem ganhou';
      $('registar').disabled = !es.length;
    }
    function ligarResultado() {
      const r = $('resultado'), f = form;
      r.onclick = e => {
        const v = e.target.closest('[data-v]'), em = e.target.closest('[data-e]'), l = e.target.closest('[data-l]'), i = e.target.closest('[data-i]');
        if (v) f.vencedor = f.vencedor === v.dataset.v ? null : v.dataset.v;
        else if (em) f.empate.has(em.dataset.e) ? f.empate.delete(em.dataset.e) : f.empate.add(em.dataset.e);
        else if (l) {
          const c = l.parentElement.dataset.c;
          if (Number(f.lugares[c]) === Number(l.dataset.l)) delete f.lugares[c]; else f.lugares[c] = Number(l.dataset.l);
        } else if (i) f.individuais.has(i.dataset.i) ? f.individuais.delete(i.dataset.i) : f.individuais.add(i.dataset.i);
        else return;
        atualizarResultado();
      };
      ligarSteppers(r, (k, v) => {
        if (k === 'empate') f.pontosEmpate = v;
        else f.pontosLug[Number(k.slice(1))] = v;
        const es = entradas();
        conteudo.querySelector('.acao-resumo').textContent = es.length ? resumo(es) : 'Escolhe quem ganhou';
        $('registar').disabled = !es.length;
      });
    }

    function registar() {
      const es = entradas(); if (!es.length) return;
      const reg = { id: uuid(), tipo: 'exercicio', nome: form.nome.trim() || null, entradas: es, criado_em: new Date().toISOString() };
      registos.set(reg.id, { ...reg, anulado: false, pendente: true, treinador_id: auth.id });
      outbox.push({ op: 'registar', reg }); guardarOutbox(); enviar();
      if (reg.nome && !exercicios.some(x => norm(x.nome) === norm(reg.nome))) exercicios.unshift({ nome: reg.nome, pontos: form.pontos });
      mostrarDesfazer(reg.id, resumo(es));
      // Mantém equipas e pontos; limpa o resultado e o nome.
      Object.assign(form, { nome: '', vencedor: null, empate: new Set(), lugares: {}, individuais: new Set() });
      desenhar();
      const b = $('registar');
      b.classList.add('feito'); b.querySelector('.lbl-b').removeAttribute('aria-hidden');
      setTimeout(() => { const bb = $('registar'); bb?.classList.remove('feito'); bb?.querySelector('.lbl-b')?.setAttribute('aria-hidden', 'true'); }, 1600);
    }

    function mostrarDesfazer(id, txt) {
      Object.assign(ultimo, { id, ate: Date.now() + ANULAR_MS, resumo: txt });
      const d = $('desfazer');
      d.innerHTML = `<span><b>Registado</b> ${esc(txt)}</span><button class="btn sec-btn" id="anularUltimo">Anular</button>`;
      d.hidden = false;
      d.animate(reduzMovimento() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 250, easing: EASE_OUT });
      d.querySelector('#anularUltimo').addEventListener('click', () => { anular(id); esconderDesfazer(); });
      clearTimeout(ultimo.t);
      ultimo.t = setTimeout(esconderDesfazer, ANULAR_MS);
    }
    async function esconderDesfazer() {
      const d = $('desfazer'); if (!d || d.hidden) return;
      await d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: EASE_OUT }).finished;
      d.hidden = true;
    }

    function anular(id) {
      const r = registos.get(id); if (!r || r.anulado) return;
      // Ainda não saiu do telemóvel? Basta tirá-lo da fila.
      const i = outbox.findIndex(o => o.op === 'registar' && o.reg.id === id);
      if (i >= 0 && !(i === 0 && aEnviar)) { outbox.splice(i, 1); guardarOutbox(); registos.delete(id); }
      else { r.anulado = true; outbox.push({ op: 'anular', id }); guardarOutbox(); enviar(); }
      toast('Registo anulado');
      desenhar();
    }

    // ===================== HOJE =====================
    function desenharHoje() {
      const hoje = [...registos.values()].filter(r => dayKey(r.criado_em) === dayKey()).sort((a, b) => b.criado_em.localeCompare(a.criado_em));
      const rk = calcularRanking([...jogadores.values()], [...registos.values()]);
      const top = rk.filter(x => x.hoje > 0).sort((a, b) => b.hoje - a.hoje);
      const nomeT = id => treinadores.find(t => t.id === id)?.nome || '';
      conteudo.innerHTML = `
        <section class="sec">
          <h2>Registos de hoje</h2>
          ${hoje.length ? `<ul class="lista-reg">${hoje.map(r => {
            const gs = new Map();
            for (const e of r.entradas) { const k = `${e.c}|${e.p}|${e.l}`; const g = gs.get(k) || { ...e, n: 0 }; g.n++; gs.set(k, g); }
            return `<li class="reg ${r.anulado ? 'anulado' : ''}">
              <div class="reg-topo"><time>${horaHM(r.criado_em)}</time><strong>${esc(r.nome || (r.tipo === 'ajuste' ? 'Ajuste manual' : 'Exercício'))}</strong>
                ${r.pendente ? '<span class="tag">por enviar</span>' : ''}${r.anulado ? '<span class="tag">anulado</span>' : ''}</div>
              <div class="reg-grupos">${[...gs.values()].map(g => {
                const c = corPorId(g.c);
                return `<span class="grp" style="--c:${c.cor}"><i></i>${g.c ? c.nome : (r.tipo === 'ajuste' ? esc(nomeCurto(jogadores.get(g.j)?.nome || '')) : 'Individual')}${g.l === 0 ? ' (empate)' : g.l > 1 ? ` (${rotuloLugar(g.l)})` : ''} <b>${g.p > 0 ? '+' : ''}${g.p}</b>${g.n > 1 ? ` ×${g.n}` : ''}</span>`;
              }).join('')}</div>
              <div class="reg-rodape"><span>${esc(nomeT(r.treinador_id))}</span>${r.anulado ? '' : `<button class="btn-txt perigo" data-anular="${r.id}">Anular</button>`}</div>
            </li>`;
          }).join('')}</ul>` : '<p class="vazio">Ainda não há registos hoje.</p>'}
        </section>
        <section class="sec">
          <h2>Pontos de hoje</h2>
          ${top.length ? `<ol class="lista-hoje">${top.map(x => `<li>${fotoHTML(jogadores.get(x.id), 'av mini')}<span>${esc(x.nome)}</span><b>+${x.hoje}</b><small>${x.pos}.º no mês</small></li>`).join('')}</ol>` : '<p class="vazio">Ninguém pontuou ainda.</p>'}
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
        <section class="sec">
          <div class="sec-tit"><h2>Plantel <small>${todos.filter(j => j.ativo).length} ativos</small></h2></div>
          <div class="botoes-linha">
            <button class="btn prim" id="novo">Adicionar jogador</button>
            <label class="btn">Importar fotos<input type="file" accept="image/*" multiple id="impFotos" hidden></label>
            <button class="btn" id="impNomes">Colar nomes</button>
          </div>
          <p class="dica">Importar fotos: o nome de cada ficheiro é o nome do jogador (ex.: <code>10 - João Silva.jpg</code>). Se o jogador já existir, só a foto é atualizada.</p>
          <p class="progresso-imp" id="prog" hidden></p>
          <ul class="lista-plantel">${todos.map(j => `
            <li><button class="pl ${j.ativo ? '' : 'inativo'}" data-j="${j.id}">${fotoHTML(j)}<span class="pl-nome">${esc(j.nome)}</span>${j.numero != null ? `<span class="pl-num">${j.numero}</span>` : ''}${j.ativo ? '' : '<span class="tag">inativo</span>'}</button></li>`).join('')}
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
            <span class="foto-prev" id="prev">${fotoHTML(d.id ? d : { ...d, id: 'novo' }, 'av grande')}</span>
            <span class="btn">${icon('camara', 18)}${d.foto ? 'Mudar foto' : 'Escolher foto'}</span>
            <input type="file" accept="image/*" id="fFoto" hidden>
          </label>
          <label>Nome<input name="nome" required value="${esc(d.nome)}" autocomplete="off"></label>
          <label>Número (opcional)<input name="numero" inputmode="numeric" pattern="[0-9]*" value="${d.numero ?? ''}"></label>
          ${j ? `<label class="interruptor"><input type="checkbox" name="ativo" ${d.ativo ? 'checked' : ''}><span>Ativo no ranking</span></label>` : ''}
          <p class="erro" id="erroJ" hidden></p>
          <button class="btn prim grande">Guardar</button>
        </form>`, (f, fechar) => {
        f.querySelector('#fFoto').addEventListener('change', async e => {
          const file = e.target.files[0]; if (!file) return;
          try { d.foto = await prepararFoto(file); f.querySelector('#prev').innerHTML = fotoHTML(d, 'av grande'); }
          catch { toast('Não foi possível ler a imagem.', 'erro'); }
        });
        f.querySelector('#fj').addEventListener('submit', async e => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const btn = e.target.querySelector('button.prim'); btn.disabled = true;
          try {
            await guardarJ({ id: j?.id, nome: String(fd.get('nome')).trim(), numero: fd.get('numero') ? Number(fd.get('numero')) : null, foto: d.foto, ativo: j ? fd.get('ativo') === 'on' : true });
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
      prog.textContent = `${ok} de ${files.length} fotos importadas (${novos} jogadores novos).`;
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
            if ([...jogadores.values()].some(j => norm(j.nome) === norm(nome))) continue;
            try { await guardarJ({ nome, numero, foto: null, ativo: true }); n++; } catch (err) { toast(err.message, 'erro'); break; }
          }
          fechar(); toast(`${n} jogadores adicionados`, 'ok'); desenhar();
        });
      });
    }

    // ===================== MAIS =====================
    function desenharMais() {
      conteudo.innerHTML = `
        <section class="sec">
          <h2>Ajuste manual de pontos</h2>
          <p class="dica">Para corrigir um erro. Fica registado como “ajuste” e aparece no histórico.</p>
          <form class="form cartao" id="fa">
            <label>Jogador<select name="j" required><option value="">Escolher…</option>${ativos().map(j => `<option value="${j.id}">${esc(j.nome)}</option>`).join('')}</select></label>
            <div class="linha-pts"><span>Pontos (pode ser negativo)</span>${stepperHTML('aj', 1, { min: -50 })}</div>
            <label>Motivo (opcional)<input name="motivo" placeholder="ex.: correção do treino de terça"></label>
            <button class="btn prim">Aplicar ajuste</button>
          </form>
        </section>
        <section class="sec">
          <h2>Histórico</h2>
          <select id="mesH">${Array.from({ length: 12 }, (_, i) => { let m = monthKey(); for (let k = 0; k < i; k++) m = prevMonthKey(m); return `<option value="${m}">${monthName(m)}</option>`; }).join('')}</select>
          <div id="hist"><p class="vazio">A carregar…</p></div>
        </section>
        <section class="sec">
          <h2>Treinadores</h2>
          <ul class="lista-simples">${treinadores.map(t => `<li>${esc(t.nome)}${t.id === auth.id ? ' <span class="tag">tu</span>' : ''}</li>`).join('')}</ul>
          <button class="btn" id="novoT">Adicionar treinador</button>
        </section>
        <section class="sec">
          <h2>Aparelho</h2>
          <div class="botoes-col">
            <a class="btn" href="#/ecra">Abrir ecrã de exposição neste aparelho</a>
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
        mostrarDesfazer(reg.id, `${nomeCurto(jogadores.get(j).nome)} ${aj > 0 ? '+' : ''}${aj}`);
        e.target.reset(); toast('Ajuste aplicado ✓', 'ok');
      });
      const carregarHist = async () => {
        const mk = $('mesH').value, h = $('hist');
        h.innerHTML = '<p class="vazio">A carregar…</p>';
        try {
          const rs = mk === monthKey() ? [...registos.values()] : await be.getRegistosMeses([mk]);
          const todos = [...jogadores.values()].map(j => ({ ...j, ativo: true }));
          const rk = calcularRanking(todos, rs, { mes: mk, dia: '0000-00-00' }).filter(x => x.total > 0);
          h.innerHTML = rk.length ? `<ol class="lista-hist">${rk.map(x => `<li><span class="hp">${x.pos}.º</span>${fotoHTML(jogadores.get(x.id), 'av mini')}<span>${esc(x.nome)}</span><b>${x.total}</b><small>${x.vitorias} vit.</small></li>`).join('')}</ol>` : '<p class="vazio">Sem pontos neste mês.</p>';
        } catch { h.innerHTML = '<p class="vazio">Sem ligação.</p>'; }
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
      $('repor')?.addEventListener('click', () => { if (confirm('Apagar os dados de demonstração e recomeçar?')) { be.repor(); localStorage.removeItem(AUTH_KEY); localStorage.removeItem(OUTBOX_KEY); location.reload(); } });
      $('sair').addEventListener('click', () => { if (confirm('Terminar sessão neste aparelho?')) sair(); });
    }

    function sair() {
      localStorage.removeItem(AUTH_KEY);
      location.reload();
    }

    desenhar();
    enviar();
  }
}
