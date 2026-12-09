// ECRÃ DE EXPOSIÇÃO (Surface 3) — estilo Scrolltide: um ecrã é uma resposta.
// Pergunta que responde: "Quem lidera o ranking deste mês, e quem está a ganhar pontos hoje?"
// Palco fixo de 1280×853 (o Surface a 150 %) escalado para caber. Só se anima transform e opacity.
import { calcularRanking, vencedorMes } from './ranking.js';
import { CONFIG } from './config.js';
import { corPorId, rotuloLugar } from './cores.js';
import { desbloquear, somPontos, somLider } from './som.js';
import {
  dayKey, monthKey, prevMonthKey, monthName, monthOnly, esc, iniciais, nomeCurto, corAvatar,
  sleep, reduzMovimento, horaHM, UX_EASE, UX_POP, UX_STATE,
} from './util.js';

const W = 1280, H = 853;
const AREA = { x: 24, y: 210, w: 1232, h: 619 };
const TROCA_MS = 20000;
const RECENTE_MS = 10 * 60e3;
const fmt = new Intl.NumberFormat('pt-PT');

const SETA_CIMA = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2 11 10H1z" fill="currentColor"/></svg>';
const SETA_BAIXO = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 10 1 2h10z" fill="currentColor"/></svg>';
const ICON_ECRA = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';

export async function montar(raiz, be) {
  raiz.className = 'ux'; raiz.removeAttribute('data-theme');
  document.body.className = 'pagina-ecra';
  raiz.innerHTML = `
    <div class="ecra">
      <div class="palco sem-anim" id="palco">
        <header class="topo">
          <img class="emblema" src="${esc(CONFIG.emblema || 'icons/icon.svg')}" alt="" onerror="this.onerror=null;this.src='icons/icon.svg'">
          <div class="topo-tit">
            <h1>Ranking Sub-19</h1>
            <p class="ux-label">Leixões SC · <span id="mes"></span></p>
          </div>
          <nav class="vistas" aria-label="Vista">
            <span class="vista" data-v="A">Pódio e lista<i></i></span>
            <span class="vista" data-v="B">Grelha<i></i></span>
          </nav>
          <div class="topo-dir">
            <span class="ux-chip" data-tone="warning" id="ligacao" hidden>Sem ligação · a tentar</span>
            ${be.modo === 'demo' ? '<span class="ux-chip ux-sample">Demonstração</span>' : ''}
            <time class="relogio ux-num" id="relogio"></time>
          </div>
        </header>

        <section class="kpis" aria-label="Resumo">
          <article class="ux-card kpi" id="kLider">
            <p class="ux-label">Líder de <span id="kLiderMes"></span></p>
            <div class="kpi-corpo" id="kLiderCorpo"></div>
          </article>
          <article class="ux-card kpi" id="kHoje">
            <p class="ux-label">Pontos hoje</p>
            <div class="kpi-linha">
              <strong class="kpi-num ux-num" id="kHojeN" data-total-of="hoje">0</strong>
              <svg class="spark" id="kSpark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path/></svg>
            </div>
            <p class="kpi-rodape" id="kHojeSub"></p>
          </article>
          <article class="ux-card kpi" id="kEx">
            <p class="ux-label">Exercícios hoje</p>
            <div class="kpi-linha"><strong class="kpi-num ux-num" id="kExN">0</strong></div>
            <p class="kpi-rodape" id="kExSub"></p>
          </article>
          <article class="ux-card kpi" id="kMes">
            <p class="ux-label">Jogador de <span id="kMesNome"></span></p>
            <div class="kpi-corpo" id="kMesCorpo"></div>
          </article>
        </section>

        <section class="layout" id="layA" aria-label="Pódio e lista"></section>
        <section class="layout" id="layB" aria-label="Grelha" style="opacity:0;visibility:hidden"></section>
        <p class="aviso ux-chip" id="aviso" role="status" hidden></p>
        <button class="btn-ecra ux-button" id="btnEcra" aria-label="Ecrã inteiro">${ICON_ECRA}</button>
      </div>
      <button class="arranque" id="arranque">
        <span class="ux-card arranque-card">
          <span class="ux-label">Ecrã de exposição</span>
          <span class="arranque-tit">Tocar para começar</span>
          <span class="arranque-sub">Liga o ecrã inteiro e o som.</span>
        </span>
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

  function escalar() {
    const s = Math.min(innerWidth / W, innerHeight / H);
    palco.style.transform = `translate(${(innerWidth - W * s) / 2}px, ${(innerHeight - H * s) / 2}px) scale(${s})`;
  }
  escalar();
  addEventListener('resize', escalar);

  const relogio = () => { $('relogio').textContent = horaHM(new Date()); };
  relogio();

  // ---------- Utilitários de apresentação ----------
  function fotoHTML(j, cls = 'foto') {
    return j?.foto
      ? `<img class="${cls}" src="${esc(j.foto)}" alt="" decoding="async">`
      : `<span class="${cls} ini" style="background:${corAvatar(j?.id || '')}" aria-hidden="true">${esc(iniciais(j?.nome))}</span>`;
  }
  // Nunca só a cor: seta + número + texto para leitores de ecrã.
  function setaHTML(d) {
    if (d > 0) return `<span class="ux-chip" data-tone="positive" aria-label="Subiu ${d}">${SETA_CIMA}${d}</span>`;
    if (d < 0) return `<span class="ux-chip" aria-label="Desceu ${-d}">${SETA_BAIXO}${-d}</span>`;
    return '';
  }

  // ---------- Indicadores (KPI) ----------
  function registosHoje() {
    return [...registos.values()].filter(r => !r.anulado && dayKey(r.criado_em) === dia).sort((a, b) => a.criado_em.localeCompare(b.criado_em));
  }
  const kpiAnt = {};
  function atualizarKPIs(animar) {
    const lider = ranking[0];
    $('kLiderMes').textContent = monthOnly(mes);
    const chaveLider = lider && lider.total > 0 ? `${lider.id}|${lider.foto ? 1 : 0}` : '';
    if (chaveLider !== kpiAnt.lider) {
      kpiAnt.lider = chaveLider;
      $('kLiderCorpo').innerHTML = chaveLider
        ? `${fotoHTML(lider, 'kpi-foto')}<div class="kpi-quem"><strong>${esc(nomeCurto(lider.nome))}</strong><span class="kpi-num-s ux-num"><b id="kLiderPts" data-v="${lider.total}">${fmt.format(lider.total)}</b> pts</span></div>`
        : '<p class="kpi-vazio">Ainda sem pontos este mês.</p>';
    } else if (chaveLider) {
      const b = $('kLiderPts');
      if (Number(b.dataset.v) !== lider.total) {
        if (animar) contar(b, Number(b.dataset.v), lider.total); else b.textContent = fmt.format(lider.total);
        b.dataset.v = lider.total;
      }
    }

    // Pontos hoje = soma dos "+N hoje" de todos os jogadores (a mesma conta, dois sítios).
    const hoje = ranking.reduce((s, x) => s + x.hoje, 0);
    const n = $('kHojeN');
    const antes = Number(n.dataset.v ?? 0);
    if (animar && antes !== hoje) contar(n, antes, hoje); else n.textContent = fmt.format(hoje);
    n.dataset.v = hoje;
    const rs = registosHoje();
    const comPontos = ranking.filter(x => x.hoje > 0).length;
    $('kHojeSub').textContent = hoje ? `${comPontos} ${comPontos === 1 ? 'jogador pontuou' : 'jogadores pontuaram'}` : 'Ainda ninguém pontuou hoje';
    // Sparkline: pontos acumulados ao longo dos registos de hoje.
    let acc = 0;
    const serie = [0, ...rs.map(r => (acc += r.entradas.reduce((s, e) => s + e.p, 0)))];
    const path = $('kSpark').querySelector('path');
    path.setAttribute('d', serie.length > 1 && acc > 0
      ? serie.map((v, i) => `${i ? 'L' : 'M'}${((i / (serie.length - 1)) * 100).toFixed(2)},${(26 - (v / acc) * 24).toFixed(2)}`).join('')
      : 'M0,26L100,26');

    const ex = rs.filter(r => r.tipo === 'exercicio');
    $('kExN').textContent = ex.length;
    const ult = ex[ex.length - 1];
    $('kExSub').textContent = ult ? `Último: ${ult.nome || 'Exercício'} · ${horaHM(ult.criado_em)}` : 'Nenhum exercício registado';

    const pm = prevMonthKey(mes);
    $('kMesNome').textContent = monthOnly(pm);
    const v = vencedorMes([...jogadores.values()], [...registos.values()], pm);
    const chaveMes = v ? `${v.id}|${v.total}|${v.foto ? 1 : 0}` : '-';
    if (chaveMes !== kpiAnt.mes) {
      kpiAnt.mes = chaveMes;
      $('kMesCorpo').innerHTML = v
        ? `${fotoHTML(v, 'kpi-foto')}<div class="kpi-quem"><strong>${esc(nomeCurto(v.nome))}</strong><span class="kpi-num-s ux-num"><b>${fmt.format(v.total)}</b> pts</span></div>`
        : '<p class="kpi-vazio">Sem dados do mês anterior.</p>';
    }
  }

  // ---------- Layouts (posições absolutas no palco) ----------
  function calcA(lista) {
    const slots = [], max = lista[0]?.total || 0;
    const topW = 376, gap = 12;
    const topH = (AREA.h - 2 * gap) / 3;
    lista.slice(0, 3).forEach((x, i) => slots.push({ x: AREA.x, y: AREA.y + i * (topH + gap), w: topW, h: topH, id: x.id, kind: 'top', x2: x, max }));
    const resto = lista.slice(3);
    if (resto.length) {
      const lx = AREA.x + topW + gap, lw = AREA.x + AREA.w - lx;
      slots.push(...listaSlots(resto, lx, lw, max));
    }
    return slots;
  }
  function listaSlots(resto, lx, lw, max) {
    const cols = resto.length > 9 ? 2 : 1, colGap = 12, rowGap = 6;
    const colW = (lw - (cols - 1) * colGap) / cols;
    const linhas = Math.ceil(resto.length / cols);
    const rowH = Math.min(60, (AREA.h - (linhas - 1) * rowGap) / linhas);
    return resto.map((x, i) => {
      const c = Math.floor(i / linhas), r = i % linhas;
      return { x: lx + c * (colW + colGap), y: AREA.y + r * (rowH + rowGap), w: colW, h: rowH, id: x.id, kind: 'lin', x2: x, max };
    });
  }
  function calcB(lista) {
    const n = lista.length, max = lista[0]?.total || 0;
    const cols = n <= 12 ? 4 : n <= 25 ? 5 : n <= 36 ? 6 : 7;
    const linhas = Math.max(1, Math.ceil(n / cols)), gap = 10;
    const cw = (AREA.w - (cols - 1) * gap) / cols;
    const ch = Math.min(150, (AREA.h - (linhas - 1) * gap) / linhas);
    return lista.map((x, i) => ({
      x: AREA.x + (i % cols) * (cw + gap), y: AREA.y + Math.floor(i / cols) * (ch + gap), w: cw, h: ch,
      id: x.id, kind: 'cart', x2: x, max,
    }));
  }

  const MARKUP = {
    top: `
      <span class="flash"></span>
      <div class="t-cab"><span class="ux-label"><span class="pos"></span>.º lugar</span><span class="seta-c"></span></div>
      <div class="t-corpo">
        <span class="foto-c"></span>
        <div class="t-txt"><span class="nome"></span><span class="vit"></span></div>
      </div>
      <div class="t-pe"><span class="total ux-num"><b>0</b><small>pts</small></span><span class="hoje ux-chip" data-tone="positive" data-part-of="hoje"></span></div>
      <span class="trilho"><i></i></span>`,
    lin: `
      <span class="flash"></span>
      <span class="pos"></span>
      <span class="foto-c"></span>
      <span class="l-txt"><span class="l-linha"><span class="nome"></span><span class="seta-c"></span><span class="hoje ux-chip" data-tone="positive" data-part-of="hoje"></span></span><span class="trilho"><i></i></span></span>
      <span class="total ux-num"><b>0</b></span>`,
    cart: `
      <span class="flash"></span>
      <div class="c-cab"><span class="ux-label">#<span class="pos"></span></span><span class="seta-c"></span></div>
      <div class="c-corpo"><span class="foto-c"></span><span class="nome"></span></div>
      <div class="c-pe"><span class="total ux-num"><b>0</b><small>pts</small></span><span class="hoje ux-chip" data-tone="positive" data-part-of="hoje"></span></div>`,
  };
  function criarItem(kind) {
    const el = document.createElement('div');
    el.className = `item ${kind}`;
    el.innerHTML = MARKUP[kind];
    el._v = { total: 0 };
    return el;
  }

  function atualizarItem(el, s, animar) {
    const x = s.x2, v = el._v;
    if (v.pos !== x.pos) { el.querySelector('.pos').textContent = x.pos; v.pos = x.pos; }
    el.dataset.lider = x.pos === 1 && x.total > 0 ? '1' : '';
    if (v.delta !== x.delta) { el.querySelector('.seta-c').innerHTML = setaHTML(x.delta); v.delta = x.delta; }
    if (v.foto !== (x.foto || '') || v.nome !== x.nome) { el.querySelector('.foto-c').innerHTML = fotoHTML(x); v.foto = x.foto || ''; }
    if (v.nome !== x.nome) { const n = el.querySelector('.nome'); n.textContent = nomeCurto(x.nome); n.title = x.nome; v.nome = x.nome; }
    const vit = el.querySelector('.vit');
    if (vit && v.vit !== x.vitorias) { vit.textContent = `${x.vitorias} ${x.vitorias === 1 ? 'exercício ganho' : 'exercícios ganhos'}`; v.vit = x.vitorias; }
    if (v.hoje !== x.hoje) {
      const h = el.querySelector('.hoje');
      h.textContent = x.hoje ? `+${x.hoje} hoje` : '';
      h.hidden = !x.hoje;
      v.hoje = x.hoje;
    }
    const tr = el.querySelector('.trilho i');
    if (tr) tr.style.transform = `scaleX(${s.max > 0 ? Math.max(0.012, x.total / s.max) : 0})`;
    const b = el.querySelector('.total b');
    if (v.total !== x.total) {
      if (animar) contar(b, v.total, x.total); else b.textContent = fmt.format(x.total);
      v.total = x.total;
    }
  }

  // Contagem (house: ~1,3 s, curva quártica). O valor final fica sempre escrito no fim.
  function contar(el, de, para, dur = 1300) {
    if (reduzMovimento()) { el.textContent = fmt.format(para); return; }
    const t0 = performance.now(), id = (el._cnt = (el._cnt || 0) + 1);
    const passo = t => {
      if (el._cnt !== id) return;
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      el.textContent = fmt.format(Math.round(de + (para - de) * e));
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
        el.style.transition = 'none';
        if (animar) el.style.opacity = '0';
        // Muda de tipo (lista ↔ destaque): nasce no sítio do antigo e desliza.
        el.style.transform = animar && velho?._pos && !reduz
          ? `translate(${velho._pos.x + velho._pos.w / 2 - s.w / 2}px, ${velho._pos.y + velho._pos.h / 2 - s.h / 2}px)`
          : alvo;
        L.el.append(el);
        atualizarItem(el, s, false);
        el.offsetWidth;
        el.style.transition = '';
      } else {
        const mudou = el._pos && (el._pos.x !== s.x || el._pos.y !== s.y);
        if (animar && reduz && mudou) el.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 300, easing: UX_STATE });
        atualizarItem(el, s, animar);
      }
      el.style.width = `${s.w}px`; el.style.height = `${s.h}px`;
      el.style.transform = alvo;
      el.style.opacity = '1';
      el.style.zIndex = el._pos && s.y < el._pos.y ? '2' : '1';
      el._pos = s;
    }
    for (const [key, el] of L.itens) {
      if (vistos.has(key)) continue;
      L.itens.delete(key);
      if (animar) { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); } else el.remove();
    }
    const vazio = L.el.querySelector('.vazio-ecra');
    if (!slots.length && !vazio) L.el.insertAdjacentHTML('beforeend', '<div class="ux-card vazio-ecra"><p class="vazio-tit">Ainda não há jogadores</p><p>Adiciona o plantel no modo treinador, separador “Plantel”.</p></div>');
    else if (slots.length) vazio?.remove();
    if (animar && ganhos) for (const [id, info] of ganhos) destacar(L, id, info);
  }

  function itemDe(L, id) { for (const el of L.itens.values()) if (el.dataset.id === id) return el; return null; }

  // Quem pontuou: fundo positivo que desvanece + chip "+3" com um pequeno pop.
  function destacar(L, id, { p }) {
    const el = itemDe(L, id); if (!el) return;
    el.querySelector('.flash').animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 0 }], { duration: 2000, easing: UX_STATE });
    const chip = document.createElement('span');
    chip.className = 'ux-chip ganho'; chip.dataset.tone = 'positive'; chip.textContent = `+${p}`;
    el.append(chip);
    const reduz = reduzMovimento();
    chip.animate(reduz
      ? [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
      : [{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1)', offset: 0.18 }, { opacity: 1, transform: 'scale(1)', offset: 0.8 }, { opacity: 0, transform: 'scale(1)' }],
      { duration: 1900, delay: 200, easing: UX_POP, fill: 'both' }).finished.then(() => chip.remove());
  }

  // ---------- Celebração: um cartão que responde "quem ganhou e quanto" ----------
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
    const gs = grupos(r).slice(0, 3);
    const titulo = g => (g.c ? `Equipa ${corPorId(g.c).nome}` : (g.ids.length === 1 ? nomeCurto(jogadores.get(g.ids[0])?.nome || '') : 'Individual'));
    const fotos = g => g.ids.slice(0, 14).map(id => jogadores.get(id)).filter(Boolean)
      .map(j => `<li class="cel-f">${fotoHTML(j)}<span>${esc(nomeCurto(j.nome).split(' ')[0])}</span></li>`).join('');
    const nJog = gs.reduce((s, g) => s + g.ids.length, 0);
    const total = gs.reduce((s, g) => s + g.p * g.ids.length, 0);
    const el = document.createElement('div');
    el.className = 'cel';
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <div class="cel-fundo"></div>
      <div class="ux-card cel-card">
        <div class="cel-cab cel-a"><span class="ux-label">Exercício · ${esc(r.nome || 'sem nome')}</span><span class="ux-label">${horaHM(r.criado_em)}</span></div>
        ${gs.map((g, i) => `
          <div class="cel-grupo ${i ? 'sec' : ''}">
            <div class="cel-linha cel-a">
              <span class="cel-equipa"><i class="cel-dot" style="background:${g.c ? corPorId(g.c).cor : 'var(--ux-ink-3)'}"></i>${esc(titulo(g))}</span>
              ${g.l !== 1 ? `<span class="ux-chip">${rotuloLugar(g.l)}</span>` : ''}
              <span class="cel-pts ux-num">+${g.p}<small>pts</small></span>
            </div>
            ${i < 2 ? `<ul class="cel-fotos">${fotos(g)}</ul>` : ''}
          </div>`).join('')}
        <p class="cel-rodape cel-a">${nJog} ${nJog === 1 ? 'jogador' : 'jogadores'} · ${fmt.format(total)} pontos distribuídos</p>
      </div>`;
    palco.append(el);
    somPontos();

    const reduz = reduzMovimento();
    const segurar = curta ? 900 : 1800;
    const ent = reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }];
    el.querySelector('.cel-fundo').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: UX_STATE, fill: 'both' });
    el.querySelector('.cel-card').animate(reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(12px) scale(0.98)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: UX_EASE, fill: 'both' });
    el.querySelectorAll('.cel-a').forEach((n, i) => n.animate(ent, { duration: 400, delay: 80 + i * 70, easing: UX_EASE, fill: 'both' }));
    el.querySelectorAll('.cel-pts').forEach((n, i) => n.animate(reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 450, delay: 180 + i * 90, easing: UX_POP, fill: 'both' }));
    el.querySelectorAll('.cel-f').forEach((n, i) => n.animate(ent, { duration: 400, delay: 260 + i * 40, easing: UX_EASE, fill: 'both' }));

    await sleep(500 + segurar);
    const sai = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: UX_STATE, fill: 'both' });
    if (!reduz) el.querySelector('.cel-card').animate([{ transform: 'none' }, { transform: 'translateY(-6px)' }], { duration: 180, easing: UX_STATE, fill: 'both' });
    await sai.finished;
    el.remove();
  }

  // Novo líder: o cartão "Líder" ganha um selo e contorno no destaque; o 1.º lugar acende.
  async function novoLider() {
    somLider();
    const card = $('kLider'), reduz = reduzMovimento();
    const selo = document.createElement('span');
    selo.className = 'ux-chip selo'; selo.dataset.tone = 'accent'; selo.textContent = 'Novo líder';
    card.append(selo);
    card.classList.add('destaque');
    selo.animate(reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 450, easing: UX_POP, fill: 'both' });
    $('kLiderCorpo').animate(reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: UX_EASE });
    const top = itemDe(layouts[ativo], ranking[0].id);
    top?.querySelector('.flash')?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 0 }], { duration: 2400, easing: UX_STATE });
    await sleep(3200);
    await selo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: UX_STATE, fill: 'both' }).finished;
    selo.remove(); card.classList.remove('destaque');
  }

  async function aviso(txt) {
    const a = $('aviso'); a.textContent = txt; a.hidden = false;
    const reduz = reduzMovimento();
    a.animate(reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translate(-50%, 6px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 300, easing: UX_EASE, fill: 'both' });
    await sleep(2600);
    await a.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: UX_STATE, fill: 'both' }).finished;
    a.hidden = true;
  }

  // ---------- Aplicar alterações ----------
  const recalcular = () => calcularRanking([...jogadores.values()], [...registos.values()], { mes, dia });
  async function aplicar({ ganhos = null, animar = true } = {}) {
    const antes = ranking[0];
    ranking = recalcular();
    $('mes').textContent = monthName(mes);
    render(ativo, ranking, { animar, ganhos });
    const lider = ranking[0];
    const mudouLider = animar && lider && lider.total > 0 && antes && lider.id !== antes.id && ranking[1]?.total !== lider.total;
    atualizarKPIs(animar);
    if (animar) await sleep(1000);
    if (mudouLider) await novoLider();
  }

  async function tratar(ev) {
    if (ev.k === 'novo') {
      const r = ev.r; registos.set(r.id, r);
      const recente = Date.now() - new Date(r.criado_em).getTime() < RECENTE_MS && monthKey(r.criado_em) === mes;
      if (r.anulado || !recente) return aplicar({ animar: false });
      const ganhos = new Map(r.entradas.filter(e => e.p > 0).map(e => [e.j, e]));
      if (r.tipo === 'exercicio') await celebrar(r, fila.length > 1);
      else aviso(`Ajuste de pontos · ${r.entradas.map(e => `${nomeCurto(jogadores.get(e.j)?.nome || '?')} ${e.p > 0 ? '+' : '−'}${Math.abs(e.p)}`).join(', ')}`);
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
      kpiAnt.lider = kpiAnt.mes = null;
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
    } finally { ocupado = false; ultimoMarco = Date.now(); iniciarProgresso(); }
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
      const porCelebrar = [];
      for (const r of novos.values()) {
        if (!registos.has(r.id) && !r.anulado && Date.now() - new Date(r.criado_em).getTime() < RECENTE_MS) { porCelebrar.push(r); novos.delete(r.id); }
      }
      for (const ev of fila) if (ev.r && !novos.has(ev.r.id)) novos.set(ev.r.id, ev.r);
      const mudou = js || novos.size !== registos.size || [...novos.values()].some(r => registos.get(r.id)?.anulado !== r.anulado);
      if (js) kpiAnt.lider = kpiAnt.mes = null;
      if (mudou) enfileirar({ k: 'sync', registos: novos, jogadores: js });
      porCelebrar.sort((a, b) => a.criado_em.localeCompare(b.criado_em)).forEach(r => enfileirar({ k: 'novo', r }));
    } catch (e) { console.warn('Sincronização falhou', e); }
    finally { aSincronizar = false; }
  }

  const desligarStatus = be.onStatus(s => { $('ligacao').hidden = s !== 'offline'; });
  const offline = () => { $('ligacao').hidden = false; };
  const online = () => { $('ligacao').hidden = be.status === 'offline'; sincronizar(true); };
  addEventListener('offline', offline); addEventListener('online', online);

  // ---------- Alternância de vistas ----------
  let progAnim;
  function marcarVista() { raiz.querySelectorAll('.vista').forEach(v => v.classList.toggle('ativa', v.dataset.v === ativo)); }
  function iniciarProgresso() {
    progAnim?.cancel();
    const barra = raiz.querySelector(`.vista[data-v="${ativo}"] i`);
    const falta = Math.max(0, TROCA_MS - (Date.now() - ultimoMarco));
    if (reduzMovimento()) { barra.style.transform = 'scaleX(1)'; return; } // sem movimento contínuo
    progAnim = barra.animate([{ transform: `scaleX(${1 - falta / TROCA_MS})` }, { transform: 'scaleX(1)' }], { duration: falta, easing: 'linear', fill: 'both' });
  }
  function pararProgresso() { progAnim?.cancel(); }

  function trocar() {
    const de = layouts[ativo], para = ativo === 'A' ? 'B' : 'A';
    ativo = para; marcarVista();
    const L = layouts[para], reduz = reduzMovimento();
    palco.classList.add('sem-anim');
    render(para, ranking, { animar: false });
    de.el.getAnimations().forEach(a => a.cancel());
    de.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: UX_STATE, fill: 'forwards' }).finished.then(() => {
      if (layouts[ativo] === de) return;
      de.el.style.visibility = 'hidden';
      de.itens.forEach(el => el.remove()); de.itens.clear(); // a vista escondida não fica no DOM
    });
    de.el.style.opacity = '0';
    L.el.getAnimations().forEach(a => a.cancel());
    L.el.style.opacity = '1'; L.el.style.visibility = 'visible';
    const ordem = new Map(ranking.map((x, i) => [x.id, i]));
    [...L.itens.values()].sort((a, b) => ordem.get(a.dataset.id) - ordem.get(b.dataset.id)).forEach((el, i) => {
      const p = el._pos;
      el.animate(reduz
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: `translate(${p.x}px, ${p.y + 8}px)` }, { opacity: 1, transform: `translate(${p.x}px, ${p.y}px)` }],
        { duration: 400, delay: 120 + i * 20, easing: UX_EASE, fill: 'backwards' });
    });
    requestAnimationFrame(() => requestAnimationFrame(() => palco.classList.remove('sem-anim')));
  }

  temporizadores.push(setInterval(() => {
    relogio();
    const d = dayKey();
    if (d !== dia) {
      const mudouMes = monthKey() !== mes;
      dia = d; mes = monthKey(); kpiAnt.mes = null;
      if (mudouMes) sincronizar(false); else enfileirar({ k: 'sync', animar: false });
    }
    if (!ocupado && Date.now() - ultimoMarco >= TROCA_MS) { ultimoMarco = Date.now(); trocar(); iniciarProgresso(); }
  }, 1000));
  temporizadores.push(setInterval(() => sincronizar(false), 90e3));
  temporizadores.push(setInterval(() => sincronizar(true), 30 * 60e3));

  // ---------- Arranque, ecrã inteiro, ecrã sempre ligado ----------
  let wakeLock = null;
  async function manterLigado() {
    try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen'); } catch { /* sem suporte */ }
  }
  const visivel = () => { if (document.visibilityState === 'visible') { manterLigado(); sincronizar(false); } };
  document.addEventListener('visibilitychange', visivel);
  const ecraInteiro = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); };
  $('arranque').addEventListener('click', () => {
    desbloquear(); ecraInteiro(); manterLigado();
    const a = $('arranque');
    a.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: UX_STATE, fill: 'forwards' }).finished.then(() => a.remove());
  });
  const btn = $('btnEcra');
  let esconder;
  const mostrarBtn = () => { btn.classList.add('visivel'); clearTimeout(esconder); esconder = setTimeout(() => btn.classList.remove('visivel'), 3000); };
  btn.addEventListener('click', () => { desbloquear(); if (document.fullscreenElement) document.exitFullscreen(); else ecraInteiro(); });
  addEventListener('pointermove', mostrarBtn); addEventListener('pointerdown', mostrarBtn);

  // ---------- Primeira pintura (sem animação) ----------
  ranking = recalcular();
  $('mes').textContent = monthName(mes);
  atualizarKPIs(false);
  render('A', ranking, { animar: false });
  marcarVista();
  requestAnimationFrame(() => requestAnimationFrame(() => palco.classList.remove('sem-anim')));
  iniciarProgresso();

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
