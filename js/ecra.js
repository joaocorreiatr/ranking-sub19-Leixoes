// ECRÃ DE EXPOSIÇÃO (Surface 3).
// Palco fixo de 1280×853 (o Surface a 150 %) escalado para caber em qualquer ecrã.
// Animações: só transform e opacity (o Atom do Surface 3 é fraco).
import { calcularRanking, vencedorMes } from './ranking.js';
import { corPorId, rotuloLugar } from './cores.js';
import { desbloquear, somPontos, somLider } from './som.js';
import {
  dayKey, monthKey, prevMonthKey, monthName, monthOnly, esc, iniciais, nomeCurto, corAvatar,
  sleep, reduzMovimento, EASE_OUT, EASE_IN_OUT, horaHM,
} from './util.js';

const W = 1280, H = 853;
const AREA = { x: 24, y: 108, w: 1232, h: 729 };
const TROCA_MS = 20000;           // alternância entre layouts
const RECENTE_MS = 10 * 60e3;     // registos mais antigos não são celebrados

const SETA_CIMA = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2.5 10.5 9h-9z" fill="currentColor"/></svg>';
const SETA_BAIXO = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 9.5 1.5 3h9z" fill="currentColor"/></svg>';
const COROA = '<svg viewBox="0 0 40 28" aria-hidden="true"><path d="M3 9l9 7 8-13 8 13 9-7-4 17H7z" fill="currentColor"/></svg>';
const ICON_ECRA = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';

export async function montar(raiz, be) {
  document.body.className = 'pagina-ecra';
  raiz.innerHTML = `
    <div class="ecra">
      <div class="palco sem-anim" id="palco">
        <header class="topo">
          <div class="marca">
            <img class="emblema" src="assets/emblema.png" alt="" onerror="this.onerror=null;this.src='icons/icon.svg'">
            <div class="marca-txt">
              <h1>Ranking Sub-19</h1>
              <p id="mes"></p>
            </div>
          </div>
          <div class="jm" id="jm" hidden></div>
          <div class="topo-dir">
            <span class="ligacao" id="ligacao" hidden><i></i>Sem ligação, a tentar…</span>
            ${be.modo === 'demo' ? '<span class="demo">Demonstração</span>' : ''}
            <time class="relogio" id="relogio"></time>
          </div>
          <div class="progresso"><i id="progresso"></i></div>
        </header>
        <section class="layout" id="layA"></section>
        <section class="layout" id="layB" style="opacity:0;visibility:hidden"></section>
        <div class="aviso" id="aviso" hidden></div>
        <button class="btn-ecra" id="btnEcra" aria-label="Ecrã inteiro">${ICON_ECRA}</button>
      </div>
      <button class="arranque" id="arranque">
        <span class="arranque-titulo">Tocar para começar</span>
        <span class="arranque-sub">Ativa o ecrã inteiro e o som</span>
      </button>
    </div>`;

  const $ = id => raiz.querySelector('#' + id);
  const palco = $('palco');

  // ---------- Estado ----------
  let mes = monthKey(), dia = dayKey();
  let jogadores = new Map((await be.getJogadores()).map(j => [j.id, j]));
  let registos = new Map((await be.getRegistosMeses([mes, prevMonthKey(mes)])).map(r => [r.id, r]));
  let ranking = [];
  const layouts = {
    A: { el: $('layA'), itens: new Map(), calc: calcA },
    B: { el: $('layB'), itens: new Map(), calc: calcB },
  };
  let ativo = 'A';
  let ocupado = false, ultimoMarco = Date.now();
  const fila = [];
  const temporizadores = [];

  // ---------- Escala do palco ----------
  function escalar() {
    const s = Math.min(innerWidth / W, innerHeight / H);
    palco.style.transform = `translate(${(innerWidth - W * s) / 2}px, ${(innerHeight - H * s) / 2}px) scale(${s})`;
  }
  escalar();
  addEventListener('resize', escalar);

  // ---------- Cabeçalho ----------
  function atualizarCabecalho() {
    $('mes').textContent = monthName(mes);
    const pm = prevMonthKey(mes);
    const v = vencedorMes([...jogadores.values()], [...registos.values()], pm);
    const jm = $('jm');
    jm.hidden = !v;
    if (v) {
      jm.innerHTML = `${fotoHTML(v, 'jm-foto')}<div class="jm-txt"><span>Jogador de ${monthOnly(pm)}</span><strong>${esc(nomeCurto(v.nome))}</strong></div><b class="jm-pts">${v.total}<small>pts</small></b>`;
    }
  }
  const relogio = () => { $('relogio').textContent = horaHM(new Date()); };
  relogio();

  // ---------- Layouts (posições absolutas no palco) ----------
  function calcA(lista) {
    const slots = [], max = lista[0]?.total || 0;
    // Pódio clássico: 2.º | 1.º | 3.º — o 1.º mais alto.
    const podW = 444, colGap = 10, colW = (podW - 2 * colGap) / 3, fundo = AREA.y + AREA.h;
    const coluna = [1, 0, 2], topo = [0, 116, 176];
    lista.slice(0, 3).forEach((x, i) => {
      const y = AREA.y + topo[i];
      slots.push({ x: AREA.x + coluna[i] * (colW + colGap), y, w: colW, h: fundo - y, id: x.id, kind: `p${i + 1}`, x2: x, max });
    });
    const resto = lista.slice(3);
    if (resto.length) {
      const lx = AREA.x + podW + 24, lw = AREA.x + AREA.w - lx, cGap = 14, rowGap = 8;
      const cols = resto.length > 8 ? 2 : 1;
      const colWl = (lw - (cols - 1) * cGap) / cols;
      const linhas = Math.ceil(resto.length / cols);
      const rowH = Math.min(68, (AREA.h - (linhas - 1) * rowGap) / linhas);
      resto.forEach((x, i) => {
        const c = Math.floor(i / linhas), r = i % linhas;
        slots.push({ x: lx + c * (colWl + cGap), y: AREA.y + r * (rowH + rowGap), w: colWl, h: rowH, id: x.id, kind: 'lin', x2: x, max });
      });
    }
    return slots;
  }
  function calcB(lista) {
    const n = lista.length;
    const cols = n <= 12 ? 4 : n <= 25 ? 5 : n <= 36 ? 6 : 7;
    const linhas = Math.max(1, Math.ceil(n / cols)), gap = 12;
    const cw = (AREA.w - (cols - 1) * gap) / cols;
    const ch = Math.min(150, (AREA.h - (linhas - 1) * gap) / linhas);
    return lista.map((x, i) => ({
      x: AREA.x + (i % cols) * (cw + gap), y: AREA.y + Math.floor(i / cols) * (ch + gap), w: cw, h: ch,
      id: x.id, kind: 'cart', x2: x, max: lista[0]?.total || 0,
    }));
  }

  function fotoHTML(j, cls = 'foto') {
    return j.foto
      ? `<img class="${cls}" src="${esc(j.foto)}" alt="" decoding="async">`
      : `<span class="${cls} ini" style="background:${corAvatar(j.id)}">${esc(iniciais(j.nome))}</span>`;
  }
  function setaHTML(d) {
    if (d > 0) return `<span class="seta sobe">${SETA_CIMA}${d}</span>`;
    if (d < 0) return `<span class="seta desce">${SETA_BAIXO}${-d}</span>`;
    return '';
  }

  const ehPodio = k => k === 'p1' || k === 'p2' || k === 'p3';
  function criarItem(kind) {
    const el = document.createElement('div');
    el.className = `item ${kind}${ehPodio(kind) ? ' pod' : ''}`;
    el.innerHTML = ehPodio(kind) ? `
      ${kind === 'p1' ? `<span class="halo"></span><span class="coroa">${COROA}</span>` : ''}
      <span class="foto-w"><span class="foto-c"></span>${kind === 'p1' ? '<i class="reflexo"></i>' : ''}</span>
      <span class="info"><span class="nome"></span><span class="hoje"></span></span>
      <span class="degrau"><span class="flash"></span><span class="pos"></span><span class="total"><b>0</b><small>pts</small></span><span class="seta-c"></span></span>`
      : `
      <span class="flash"></span>
      <span class="pos"></span>
      <span class="seta-c"></span>
      <span class="foto-c"></span>
      <span class="info"><span class="nome"></span><span class="hoje"></span></span>
      <span class="total"><b>0</b><small>pts</small></span>
      <span class="barra-pts"><i></i></span>`;
    el._v = { total: 0 };
    return el;
  }

  function atualizarItem(el, s, animar) {
    const x = s.x2, v = el._v;
    if (v.pos !== x.pos) { el.querySelector('.pos').textContent = x.pos; v.pos = x.pos; }
    el.dataset.medalha = x.pos <= 3 ? x.pos : '';
    if (v.delta !== x.delta) { el.querySelector('.seta-c').innerHTML = setaHTML(x.delta); v.delta = x.delta; }
    if (v.foto !== (x.foto || '') || v.nome !== x.nome) {
      el.querySelector('.foto-c').innerHTML = fotoHTML(x); v.foto = x.foto || '';
    }
    if (v.nome !== x.nome) { el.querySelector('.nome').textContent = nomeCurto(x.nome); v.nome = x.nome; }
    const bi = el.querySelector('.barra-pts i');
    if (bi) bi.style.transform = `scaleX(${s.max > 0 ? Math.max(0.015, x.total / s.max) : 0})`;
    if (v.hoje !== x.hoje) {
      const h = el.querySelector('.hoje');
      h.textContent = x.hoje ? `+${x.hoje} hoje` : '';
      h.classList.toggle('vazio', !x.hoje);
      v.hoje = x.hoje;
    }
    el.classList.toggle('sem-meta', !x.hoje && !x.delta);
    const b = el.querySelector('.total b');
    if (v.total !== x.total) {
      if (animar) contar(b, v.total, x.total); else b.textContent = x.total;
      v.total = x.total;
    }
  }

  // Contagem dos pontos (ease-out, ~0,9 s).
  function contar(el, de, para, dur = 900) {
    const t0 = performance.now(), id = (el._cnt = (el._cnt || 0) + 1);
    const passo = t => {
      if (el._cnt !== id) return;
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(de + (para - de) * e);
      if (k < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  function render(nome, lista, { animar = false, ganhos = null } = {}) {
    const L = layouts[nome], slots = L.calc(lista), reduz = reduzMovimento();
    const antigosPorId = new Map();
    for (const el of L.itens.values()) antigosPorId.set(el.dataset.id, el);
    const vistos = new Set();
    for (const s of slots) {
      const key = `${s.kind}:${s.id}`; vistos.add(key);
      let el = L.itens.get(key);
      const alvo = `translate(${s.x}px, ${s.y}px)`;
      if (!el) {
        el = criarItem(s.kind); el.dataset.id = s.id; L.itens.set(key, el);
        el.style.width = `${s.w}px`; el.style.height = `${s.h}px`;
        const velho = antigosPorId.get(s.id);
        if (animar && velho?._pos) {
          // Muda de tipo (ex.: lista → pódio): nasce no sítio do antigo e desliza.
          const p = velho._pos;
          el.style.transition = 'none';
          el.style.opacity = '0';
          el.style.transform = reduz ? alvo : `translate(${p.x + p.w / 2 - s.w / 2}px, ${p.y + p.h / 2 - s.h / 2}px)`;
          L.el.append(el); el.offsetWidth; // aplicar posição inicial
          el.style.transition = '';
        } else {
          el.style.transform = alvo;
          if (animar) { el.style.transition = 'none'; el.style.opacity = '0'; L.el.append(el); el.offsetWidth; el.style.transition = ''; }
          else L.el.append(el);
        }
        atualizarItem(el, s, false);
        el._v.total = s.x2.total;
      } else {
        const mudou = el._pos && (el._pos.x !== s.x || el._pos.y !== s.y);
        if (animar && reduz && mudou) el.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 300, easing: EASE_OUT });
        atualizarItem(el, s, animar);
      }
      el.style.width = `${s.w}px`; el.style.height = `${s.h}px`;
      el.style.transform = alvo;
      el.style.opacity = '1';
      el.style.zIndex = el._pos && s.y < el._pos.y ? '2' : '1'; // quem sobe passa por cima
      el._pos = s;
    }
    for (const [key, el] of L.itens) {
      if (vistos.has(key)) continue;
      L.itens.delete(key);
      if (animar) { el.style.opacity = '0'; setTimeout(() => el.remove(), 320); } else el.remove();
    }
    if (animar && ganhos) for (const [id, info] of ganhos) destacar(L, id, info);
  }

  function itemDe(L, id) { for (const el of L.itens.values()) if (el.dataset.id === id) return el; return null; }

  // Flash na cor da equipa + "+3" a subir.
  function destacar(L, id, { p, c }) {
    const el = itemDe(L, id); if (!el) return;
    const cor = corPorId(c);
    const f = el.querySelector('.flash');
    f.style.background = cor.cor;
    f.animate([{ opacity: 0 }, { opacity: 0.38, offset: 0.12 }, { opacity: 0 }], { duration: 1800, easing: 'ease-out' });
    const chip = document.createElement('span');
    chip.className = 'mais'; chip.textContent = `+${p}`;
    el.append(chip);
    const reduz = reduzMovimento();
    chip.animate(reduz
      ? [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }]
      : [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)', offset: 0.18 }, { opacity: 0, transform: 'translateY(-22px)' }],
      { duration: 1500, easing: EASE_OUT, delay: 250, fill: 'both' }).finished.then(() => chip.remove());
  }

  // ---------- Celebração ----------
  function grupos(r) {
    const m = new Map();
    for (const e of r.entradas) {
      const k = `${e.c}|${e.l}|${e.p}`;
      if (!m.has(k)) m.set(k, { c: e.c, l: e.l, p: e.p, ids: [] });
      m.get(k).ids.push(e.j);
    }
    const ordem = l => (l === 1 ? 0 : l === 0 ? 1 : l);
    return [...m.values()].sort((a, b) => ordem(a.l) - ordem(b.l) || b.p - a.p);
  }

  async function celebrar(r, curta) {
    const gs = grupos(r);
    const unico = gs.length === 1;
    const cor = corPorId(gs[0].c);
    const el = document.createElement('div');
    el.className = 'cel';
    const titulo = g => (g.c ? `Equipa ${corPorId(g.c).nome}` : (g.ids.length === 1 ? nomeCurto(jogadores.get(g.ids[0])?.nome || '') : 'Individual'));
    const fotos = g => g.ids.slice(0, 14).map(id => jogadores.get(id)).filter(Boolean)
      .map(j => `<span class="cel-f">${fotoHTML(j)}<em>${esc(nomeCurto(j.nome).split(' ')[0])}</em></span>`).join('');
    el.innerHTML = `
      <div class="cel-fundo"></div>
      <div class="cel-faixa ${unico ? '' : 'multi'}" style="--c:${unico ? cor.cor : '#16161a'};--t:${unico ? cor.texto : '#fff'}">
        <div class="cel-bg2"></div>
        <div class="cel-bg"></div>
        <div class="cel-conteudo">
          <p class="cel-ex cel-a">${esc(r.nome || 'Exercício')}</p>
          ${gs.slice(0, 3).map((g, i) => `
            <div class="cel-linha cel-a ${i ? 'sec' : ''}" style="--cc:${corPorId(g.c).cor};--ct:${corPorId(g.c).texto}">
              ${unico ? '' : '<i class="cel-chip"></i>'}
              <span class="cel-equipa">${esc(titulo(g))}</span>
              ${g.l !== 1 ? `<span class="cel-lugar">${rotuloLugar(g.l)}</span>` : ''}
              <span class="cel-pts">+${g.p}</span>
            </div>
            ${i === 0 || gs.length === 2 ? `<div class="cel-fotos ${i ? 'sec' : ''}">${fotos(g)}</div>` : ''}`).join('')}
        </div>
      </div>`;
    palco.append(el);
    somPontos();

    const reduz = reduzMovimento();
    const segurar = curta ? 900 : 1700;
    const anim = (n, kf, o) => n.animate(kf, { fill: 'both', easing: EASE_OUT, ...o });
    const entra = reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }];
    anim(el.querySelector('.cel-fundo'), [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    const SK = 'skewX(-12deg)';
    const cortina = (n, d) => anim(n, reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translateX(-118%) ${SK}` }, { transform: `translateX(0) ${SK}` }], { duration: 460, delay: d });
    cortina(el.querySelector('.cel-bg2'), 0);
    cortina(el.querySelector('.cel-bg'), 70);
    el.querySelectorAll('.cel-a').forEach((n, i) => anim(n, entra, { duration: 300, delay: 140 + i * 100 }));
    el.querySelectorAll('.cel-pts').forEach((n, i) => anim(n, reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 260 + i * 100 }));
    el.querySelectorAll('.cel-f').forEach((n, i) => anim(n, entra, { duration: 300, delay: 360 + i * 40 }));

    await sleep(420 + segurar);
    // Sai pelo lado oposto: a cortina "passa" e revela a tabela.
    const conteudo = el.querySelector('.cel-conteudo');
    conteudo.animate(reduz ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(32px)' }], { duration: 180, easing: EASE_OUT, fill: 'both' });
    const fora = [{ transform: `translateX(0) ${SK}` }, { transform: `translateX(118%) ${SK}` }];
    if (!reduz) {
      el.querySelector('.cel-bg').animate(fora, { duration: 380, delay: 80, easing: EASE_IN_OUT, fill: 'both' });
      el.querySelector('.cel-bg2').animate(fora, { duration: 380, delay: 140, easing: EASE_IN_OUT, fill: 'both' });
    }
    const sai = el.querySelector('.cel-fundo').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 160, easing: EASE_OUT, fill: 'both' });
    const tudo = el.animate([{ opacity: 1 }, { opacity: reduz ? 0 : 1 }], { duration: 520, fill: 'both' });
    Promise.all([sai.finished, tudo.finished]).then(() => el.remove());
    await sleep(260);
  }

  async function novoLider(id) {
    const L = layouts[ativo], el = itemDe(L, id); if (!el) return;
    somLider();
    const reduz = reduzMovimento();
    const halo = el.querySelector('.halo');
    const brilho = halo || Object.assign(document.createElement('span'), { className: 'brilho' });
    const selo = document.createElement('span'); selo.className = 'selo'; selo.textContent = 'Novo líder';
    if (!halo) el.append(brilho);
    el.append(selo);
    brilho.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0.5 }], { duration: 1600, easing: EASE_OUT, fill: 'forwards' });
    selo.animate(reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translate(-50%, 8px) scale(0.95)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 300, easing: EASE_OUT, fill: 'both' });
    if (!reduz) confetes(el._pos);
    await sleep(2600);
    const a = brilho.animate([{ opacity: 0.5 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
    selo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    await a.finished; if (!halo) brilho.remove(); selo.remove();
  }

  function confetes(p) {
    const cores = ['#f5c542', '#ffffff', '#e10a1e', '#ffe9a8'];
    const cx = p.x + p.w / 2, cy = p.y + Math.min(110, p.h / 3);
    for (let i = 0; i < 36; i++) {
      const c = document.createElement('i');
      c.className = 'confete';
      c.style.background = cores[i % cores.length];
      c.style.left = `${cx}px`; c.style.top = `${cy}px`;
      palco.append(c);
      const ang = (Math.PI * 2 * i) / 36 + Math.random() * 0.4;
      const dist = 90 + Math.random() * 170;
      const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist * 0.7 - 60;
      const rot = (Math.random() * 2 - 1) * 540;
      c.animate([
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(0.33, 0, 0.67, 1)' },
        { transform: `translate(${dx * 1.15}px, ${dy + 240}px) rotate(${rot}deg)`, opacity: 0 },
      ], { duration: 1500 + Math.random() * 500, easing: EASE_OUT, fill: 'both' }).finished.then(() => c.remove());
    }
  }

  async function aviso(txt) {
    const a = $('aviso'); a.textContent = txt; a.hidden = false;
    const reduz = reduzMovimento();
    a.animate(reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translate(-50%, -8px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 200, easing: EASE_OUT, fill: 'both' });
    await sleep(2400);
    await a.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: EASE_OUT, fill: 'both' }).finished;
    a.hidden = true;
  }

  // ---------- Aplicar alterações ----------
  function recalcular() {
    return calcularRanking([...jogadores.values()], [...registos.values()], { mes, dia });
  }
  async function aplicar({ ganhos = null, animar = true } = {}) {
    const antes = ranking[0];
    ranking = recalcular();
    atualizarCabecalho();
    render(ativo, ranking, { animar, ganhos });
    const lider = ranking[0];
    if (animar) await sleep(900);
    if (animar && lider && lider.total > 0 && antes && lider.id !== antes.id && ranking[1]?.total !== lider.total) {
      await novoLider(lider.id);
    }
  }

  async function tratar(ev) {
    if (ev.k === 'novo') {
      const r = ev.r; registos.set(r.id, r);
      const recente = Date.now() - new Date(r.criado_em).getTime() < RECENTE_MS && monthKey(r.criado_em) === mes;
      if (r.anulado || !recente) return aplicar({ animar: false });
      const ganhos = new Map(r.entradas.filter(e => e.p > 0).map(e => [e.j, e]));
      if (r.tipo === 'exercicio') await celebrar(r, fila.length > 1);
      else aviso(`Ajuste de pontos · ${r.entradas.map(e => `${nomeCurto(jogadores.get(e.j)?.nome || '?')} ${e.p > 0 ? '+' : ''}${e.p}`).join(', ')}`);
      await aplicar({ ganhos });
    } else if (ev.k === 'anulado') {
      registos.set(ev.r.id, ev.r);
      aviso(`Registo anulado${ev.r.nome ? ` · ${ev.r.nome}` : ''}`);
      await aplicar();
    } else if (ev.k === 'sync') {
      if (ev.jogadores) jogadores = ev.jogadores;
      if (ev.registos) registos = ev.registos;
      await aplicar({ animar: ev.animar ?? true });
    } else if (ev.k === 'jogador') {
      jogadores.set(ev.row.id, ev.row);
      await aplicar();
    }
  }

  async function processar() {
    if (ocupado) return;
    ocupado = true; pararProgresso();
    try {
      while (fila.length) {
        try { await tratar(fila.shift()); } catch (e) { console.error(e); }
      }
    } finally {
      ocupado = false; ultimoMarco = Date.now(); iniciarProgresso();
    }
  }
  const enfileirar = ev => { fila.push(ev); processar(); };

  // ---------- Tempo real e sincronização ----------
  const mesesValidos = () => new Set([mes, prevMonthKey(mes)]);
  const desligarChange = be.onChange(ev => {
    if (ev.tabela === '*') return sincronizar(true);
    if (ev.tabela === 'registos' && ev.row) {
      const r = ev.row;
      if (!mesesValidos().has(monthKey(r.criado_em))) return;
      const ex = registos.get(r.id);
      if (!ex) enfileirar({ k: 'novo', r });
      else if (r.anulado && !ex.anulado) enfileirar({ k: 'anulado', r });
    } else if (ev.tabela === 'jogadores' && ev.row) enfileirar({ k: 'jogador', row: ev.row });
  });

  let aSincronizar = false;
  async function sincronizar(comJogadores) {
    if (aSincronizar) return; aSincronizar = true;
    try {
      const novos = new Map((await be.getRegistosMeses([mes, prevMonthKey(mes)])).map(r => [r.id, r]));
      const js = comJogadores ? new Map((await be.getJogadores()).map(j => [j.id, j])) : null;
      // Registos recentes que o ecrã ainda não mostrou: celebrar. O resto entra em silêncio.
      const porCelebrar = [];
      for (const r of novos.values()) {
        if (!registos.has(r.id) && !r.anulado && Date.now() - new Date(r.criado_em).getTime() < RECENTE_MS) {
          porCelebrar.push(r); novos.delete(r.id);
        }
      }
      // Registos em fila ainda por mostrar não devem ser apagados pelo sync.
      for (const ev of fila) if (ev.r && !novos.has(ev.r.id)) novos.set(ev.r.id, ev.r);
      const mudou = js || novos.size !== registos.size || [...novos.values()].some(r => registos.get(r.id)?.anulado !== r.anulado);
      if (mudou) enfileirar({ k: 'sync', registos: novos, jogadores: js });
      porCelebrar.sort((a, b) => a.criado_em.localeCompare(b.criado_em)).forEach(r => enfileirar({ k: 'novo', r }));
    } catch (e) { console.warn('Sincronização falhou', e); }
    finally { aSincronizar = false; }
  }

  const desligarStatus = be.onStatus(s => {
    $('ligacao').hidden = s !== 'offline';
  });
  const offline = () => { $('ligacao').hidden = false; };
  const online = () => { $('ligacao').hidden = be.status === 'offline'; sincronizar(true); };
  addEventListener('offline', offline); addEventListener('online', online);

  // ---------- Alternância de layouts ----------
  let progAnim;
  function iniciarProgresso() {
    progAnim?.cancel();
    const falta = Math.max(0, TROCA_MS - (Date.now() - ultimoMarco));
    progAnim = $('progresso').animate([{ transform: `scaleX(${1 - falta / TROCA_MS})` }, { transform: 'scaleX(1)' }], { duration: falta, easing: 'linear', fill: 'both' });
  }
  function pararProgresso() { progAnim?.cancel(); }

  async function trocar() {
    const de = layouts[ativo], para = ativo === 'A' ? 'B' : 'A';
    ativo = para;
    const L = layouts[para], reduz = reduzMovimento();
    palco.classList.add('sem-anim');
    render(para, ranking, { animar: false });
    de.el.getAnimations().forEach(a => a.cancel());
    de.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: EASE_OUT, fill: 'forwards' })
      .finished.then(() => { if (layouts[ativo] !== de) de.el.style.visibility = 'hidden'; });
    de.el.style.opacity = '0';
    L.el.getAnimations().forEach(a => a.cancel());
    L.el.style.opacity = '1'; L.el.style.visibility = 'visible';
    // Entrada em cascata pela ordem do ranking (28 ms entre cartões).
    const ordem = new Map(ranking.map((x, i) => [x.id, i]));
    [...L.itens.values()].sort((a, b) => ordem.get(a.dataset.id) - ordem.get(b.dataset.id)).forEach((el, i) => {
      const p = el._pos, base = `translate(${p.x}px, ${p.y}px)`;
      el.animate(reduz
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: `translate(${p.x}px, ${p.y + 16}px)` }, { opacity: 1, transform: base }],
        { duration: 420, delay: 140 + i * 28, easing: EASE_OUT, fill: 'backwards' });
    });
    requestAnimationFrame(() => requestAnimationFrame(() => palco.classList.remove('sem-anim')));
  }

  // Reflexo de luz no líder, de vez em quando (só no pódio e sem nada a acontecer).
  let ultimoReflexo = Date.now();
  function reflexo() {
    ultimoReflexo = Date.now();
    if (reduzMovimento() || ativo !== 'A') return;
    const r = layouts.A.el.querySelector('.p1 .reflexo');
    r?.animate([{ transform: 'translateX(-160%) skewX(-20deg)' }, { transform: 'translateX(260%) skewX(-20deg)' }], { duration: 1100, easing: EASE_IN_OUT });
  }

  temporizadores.push(setInterval(() => {
    relogio();
    // Viragem do dia ou do mês.
    const d = dayKey();
    if (d !== dia) {
      const mudouMes = monthKey() !== mes;
      dia = d; mes = monthKey();
      if (mudouMes) sincronizar(false); else enfileirar({ k: 'sync', animar: false });
    }
    if (!ocupado && ativo === 'A' && Date.now() - ultimoReflexo > 9000 && Date.now() - ultimoMarco > 4000) reflexo();
    if (!ocupado && Date.now() - ultimoMarco >= TROCA_MS) {
      ultimoMarco = Date.now(); trocar(); iniciarProgresso();
    }
  }, 1000));
  // Rede de segurança: se o tempo real falhar em silêncio, os dados chegam na mesma.
  temporizadores.push(setInterval(() => sincronizar(false), 90e3));
  temporizadores.push(setInterval(() => sincronizar(true), 30 * 60e3));

  // ---------- Arranque, ecrã inteiro, ecrã sempre ligado ----------
  let wakeLock = null;
  async function manterLigado() {
    try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen'); } catch { /* sem suporte */ }
  }
  const visivel = () => { if (document.visibilityState === 'visible') { manterLigado(); sincronizar(false); } };
  document.addEventListener('visibilitychange', visivel);

  const ecraInteiro = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  };
  $('arranque').addEventListener('click', () => {
    desbloquear(); ecraInteiro(); manterLigado();
    const a = $('arranque');
    a.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: EASE_OUT, fill: 'forwards' }).finished.then(() => a.remove());
  });
  const btn = $('btnEcra');
  let esconder;
  const mostrarBtn = () => {
    btn.classList.add('visivel'); clearTimeout(esconder);
    esconder = setTimeout(() => btn.classList.remove('visivel'), 3000);
  };
  btn.addEventListener('click', () => {
    desbloquear();
    if (document.fullscreenElement) document.exitFullscreen(); else ecraInteiro();
  });
  addEventListener('pointermove', mostrarBtn); addEventListener('pointerdown', mostrarBtn);

  // ---------- Primeira pintura (sem animação) ----------
  ranking = recalcular();
  atualizarCabecalho();
  render('A', ranking, { animar: false });
  requestAnimationFrame(() => requestAnimationFrame(() => palco.classList.remove('sem-anim')));
  iniciarProgresso();

  // Para testes e diagnóstico.
  window.__ecra = { fila, estado: () => ({ ativo, ocupado, ranking }), trocar };

  return {
    destruir() {
      desligarChange(); desligarStatus();
      temporizadores.forEach(clearInterval);
      removeEventListener('resize', escalar);
      removeEventListener('offline', offline); removeEventListener('online', online);
      removeEventListener('pointermove', mostrarBtn); removeEventListener('pointerdown', mostrarBtn);
      document.removeEventListener('visibilitychange', visivel);
      wakeLock?.release?.();
    },
  };
}
