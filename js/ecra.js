// ECRÃ DE EXPOSIÇÃO (Surface 3) — três ecrãs em rotação, 10 s cada:
//   1. Exercício: a equipa que ganhou o último exercício + o treino de hoje
//   2. Grelha: todos os jogadores
//   3. Top 3 + resto
// Um resultado novo salta logo para o ecrã 1. Palco fixo de 1280×853 escalado.
import { calcularRanking, vencedorMes } from './ranking.js';
import { CONFIG } from './config.js';
import { corPorId, rotuloLugar } from './cores.js';
import { CHAVE_TREINO, planoDeHoje, grupos } from './plano.js';
import { desbloquear, somPontos, somLider } from './som.js';
import { dayKey, monthKey, prevMonthKey, monthName, monthOnly, esc, iniciais, nomeCurto, corAvatar, horaHM, reduzMovimento } from './util.js';

const W = 1280, H = 853;
const DUR = 10000;                 // tempo de cada ecrã
const DUR_FILA = 5000;             // com resultados em espera, cada um fica 5 s
const RECENTE_MS = 10 * 60e3;      // resultados mais antigos não são "novos"
const TELAS = [
  { id: 'ex', nome: 'Exercício' },
  { id: 'grelha', nome: 'Grelha' },
  { id: 'top', nome: 'Top 3' },
];
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const fmt = new Intl.NumberFormat('pt-PT');

const SETA_C = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5 9 8.5H1z" fill="currentColor"/></svg>';
const SETA_B = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 8.5 1 1.5h8z" fill="currentColor"/></svg>';
const ICON_ECRA = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';

export async function montar(raiz, be) {
  raiz.className = 'rk';
  document.body.className = 'pagina-ecra';
  raiz.innerHTML = `
    <div class="ecra">
      <div class="palco" id="palco">
        <header class="faixa">
          ${CONFIG.emblema ? `<img class="emblema" src="${esc(CONFIG.emblema)}" alt="" onerror="this.remove()">` : ''}
          <div class="faixa-tit">
            <h1>Ranking Sub-19</h1>
            <p>Leixões SC · <span id="mes"></span></p>
          </div>
          <nav class="telas" aria-label="Ecrãs">
            ${TELAS.map((t, i) => `<span class="tela-sep" data-t="${t.id}"><b>${i + 1}</b>${t.nome}<i></i></span>`).join('')}
          </nav>
          <div class="faixa-dir">
            <span class="pill ambar" id="ligacao" hidden>Sem ligação</span>
            ${be.modo === 'demo' ? '<span class="pill faixa-demo">Demonstração</span>' : ''}
            <time class="relogio num" id="relogio"></time>
          </div>
        </header>
        <main class="area" id="area"></main>
        <p class="aviso" id="aviso" role="status" hidden></p>
        <button class="btn-ecra" id="btnEcra" aria-label="Ecrã inteiro">${ICON_ECRA}</button>
      </div>
      <button class="arranque" id="arranque">
        <span class="arranque-card">
          <span class="etq">Ecrã de exposição</span>
          <strong>Tocar para começar</strong>
          <span>Liga o ecrã inteiro e o som.</span>
        </span>
      </button>
    </div>`;

  const $ = id => raiz.querySelector('#' + id);
  const palco = $('palco'), area = $('area');

  // ---------- Estado ----------
  let mes = monthKey(), dia = dayKey();
  let jogadores = new Map((await be.getJogadores()).map(j => [j.id, j]));
  let registos = new Map((await be.getRegistosMeses([mes, prevMonthKey(mes)])).map(r => [r.id, r]));
  let plano = planoDeHoje(await be.getEstado(CHAVE_TREINO));
  let ranking = [];
  let tela = 'ex';
  let foco = null;                 // registo em destaque no ecrã 1 (o mais recente, ou o que está a ser celebrado)
  const porCelebrar = [];          // resultados novos à espera de vez
  let novoLider = null;            // { id, ate }
  const vistoPorTela = { grelha: new Map(), top: new Map() };  // últimos totais mostrados (para a contagem)
  let timer = null, progAnim = null;
  let mostradoEm = 0;              // quando o resultado em destaque começou a ser celebrado
  const temporizadores = [];

  function escalar() {
    const s = Math.min(innerWidth / W, innerHeight / H);
    palco.style.transform = `translate(${(innerWidth - W * s) / 2}px, ${(innerHeight - H * s) / 2}px) scale(${s})`;
  }
  escalar();
  addEventListener('resize', escalar);
  const relogio = () => { $('relogio').textContent = horaHM(new Date()); };
  relogio();

  // ---------- Dados derivados ----------
  const recalcular = () => { ranking = calcularRanking([...jogadores.values()], [...registos.values()], { mes, dia }); };
  const exerciciosHoje = () => [...registos.values()]
    .filter(r => r.tipo === 'exercicio' && !r.anulado && dayKey(r.criado_em) === dia)
    .sort((a, b) => a.criado_em.localeCompare(b.criado_em));
  const ultimoExercicio = () => { const l = exerciciosHoje(); return l[l.length - 1] || null; };
  const recentes = () => {
    const r = foco && Date.now() - new Date(foco.criado_em).getTime() < RECENTE_MS && !foco.anulado ? foco : null;
    return new Set(r ? r.entradas.filter(e => e.p > 0).map(e => e.j) : []);
  };

  // ---------- Peças ----------
  function foto(j, cls = '') {
    return j?.foto
      ? `<img class="ft ${cls}" src="${esc(j.foto)}" alt="" decoding="async">`
      : `<span class="ini ${cls}" style="background:${corAvatar(j?.id || '')}" aria-hidden="true">${esc(iniciais(j?.nome))}</span>`;
  }
  function seta(d) {
    if (d > 0) return `<span class="pill verde" title="Subiu ${d}">${SETA_C}${d}</span>`;
    if (d < 0) return `<span class="pill" title="Desceu ${-d}">${SETA_B}${-d}</span>`;
    return '';
  }
  const hojePill = x => (x.hoje ? `<span class="pill verde">+${x.hoje} hoje</span>` : '');
  const tituloGrupo = g => (g.c ? `Equipa ${corPorId(g.c).nome}` : (g.ids.length === 1 ? nomeCurto(jogadores.get(g.ids[0])?.nome || 'Jogador') : 'Individual'));
  function numeroExercicio(r) {
    const i = plano.exercicios.findIndex(e => e.registo === r.id);
    if (i >= 0) return i + 1;
    return exerciciosHoje().findIndex(x => x.id === r.id) + 1 || null;
  }
  // Pontos com contagem a partir do último valor mostrado neste ecrã.
  function ptsHTML(x, mapa) {
    const de = mapa.has(x.id) ? mapa.get(x.id) : x.total;
    return `<b class="conta" data-de="${de}" data-para="${x.total}">${fmt.format(de)}</b>`;
  }

  // ---------- Ecrã 1: Exercício ----------
  function telaExercicio() {
    const r = foco && !foco.anulado && dayKey(foco.criado_em) === dia ? foco : ultimoExercicio();
    const lista = listaTreino(r);
    if (!r) {
      const prox = plano.exercicios.find(e => !e.registo);
      return `
        <section class="ex">
          <div class="ex-hero ex-vazio ent">
            <p class="etq">Treino de hoje</p>
            <h2 class="cond">Ainda sem resultados</h2>
            <p class="ex-vazio-txt">O vencedor de cada exercício aparece aqui assim que o treinador o registar.</p>
            ${ranking.some(x => x.total > 0) ? `
              <div class="ex-mini">
                <p class="etq">Classificação de ${monthOnly(mes)}</p>
                <ol>${ranking.filter(x => x.total > 0).slice(0, 5).map(x => `<li class="ent"><span class="num">${x.pos}</span><span class="ex-mini-ft">${foto(x)}</span><strong class="cond">${esc(nomeCurto(x.nome))}</strong><b class="num">${fmt.format(x.total)}<small>pts</small></b></li>`).join('')}</ol>
              </div>` : ''}
            ${prox ? `<p class="ex-prox"><span class="etq">A seguir</span><strong class="cond">${esc(prox.nome || 'Exercício 1')}</strong><span class="pill">${prox.pontos} pts</span></p>` : ''}
          </div>
          ${lista}
        </section>`;
    }
    const gs = grupos(r.entradas).filter(g => g.p > 0);
    const g0 = gs[0] || { c: null, l: 1, p: 0, ids: [] };
    const multi = gs.length > 1;
    const cor = multi ? { cor: '#121316', texto: '#ffffff' } : corPorId(g0.c);
    const n = numeroExercicio(r);
    const lider = ranking[0];
    const mostrarLider = novoLider && novoLider.ate > Date.now() && lider && lider.id === novoLider.id;
    const jogs = g0.ids.map(id => jogadores.get(id)).filter(Boolean);
    // Poucos vencedores → fotos maiores; muitos → mais colunas.
    const nj = Math.min(jogs.length, 14);
    const cols = nj <= 4 ? Math.max(nj, 1) : nj <= 6 ? 3 : nj <= 8 ? 4 : Math.ceil(nj / 2);
    const tamFt = nj <= 6 ? 150 : nj <= 10 ? 124 : 100;
    return `
      <section class="ex">
        <div class="ex-hero ent">
          <div class="ex-banda" style="--c:${cor.cor};--t:${cor.texto}">
            <span class="ex-banda-fundo"></span>
            <p class="ex-meta"><span>${n ? `Exercício ${n}` : 'Exercício'}</span><span>${esc(r.nome || 'Sem nome')}</span><span>${horaHM(r.criado_em)}</span></p>
            ${multi ? `
              <ul class="ex-grupos">${gs.slice(0, 3).map(g => `
                <li><i class="dot" style="background:${g.c ? corPorId(g.c).cor : '#888'}"></i><strong class="cond">${esc(tituloGrupo(g))}</strong><span class="ex-lugar">${rotuloLugar(g.l)}</span><b class="num">+${g.p}</b></li>`).join('')}
              </ul>` : `
              <div class="ex-vence">
                <div><span class="ex-venceu">Venceu</span><h2 class="cond">${esc(tituloGrupo(g0))}</h2></div>
                <p class="ex-pts num">+${g0.p}<small>pts</small></p>
              </div>`}
          </div>
          <div class="ex-jogs" style="--cols:${cols};--ft:${tamFt}px">
            ${jogs.slice(0, 14).map(j => `<figure class="ex-j ent"><span class="ex-j-ft">${foto(j)}</span><figcaption class="cond">${esc(nomeCurto(j.nome))}</figcaption></figure>`).join('')}
          </div>
          ${mostrarLider ? `<p class="ex-lider ent"><span class="pill vermelho">Novo líder</span><strong>${esc(lider.nome)}</strong><span class="num">${fmt.format(lider.total)} pts</span></p>` : ''}
        </div>
        ${lista}
      </section>`;
  }

  function listaTreino(destaque) {
    // Exercícios do plano + resultados registados fora do plano, por ordem.
    const linhas = [];
    const usados = new Set();
    plano.exercicios.forEach((e, i) => {
      const r = e.registo ? registos.get(e.registo) : null;
      const ok = r && !r.anulado;
      if (ok) usados.add(r.id);
      linhas.push({ n: i + 1, nome: e.nome || `Exercício ${i + 1}`, pontos: e.pontos, r: ok ? r : null });
    });
    for (const r of exerciciosHoje()) if (!usados.has(r.id)) linhas.push({ n: null, nome: r.nome || 'Exercício', pontos: Math.max(...r.entradas.map(x => x.p)), r });
    const prox = linhas.find(l => !l.r);
    const MAX = 9;
    const corte = Math.max(0, linhas.length - MAX);
    const vis = linhas.slice(corte);
    return `
      <aside class="treino ent">
        <h3 class="etq">Treino de hoje</h3>
        ${linhas.length ? `
          ${corte ? `<p class="treino-mais">+${corte} ${corte === 1 ? 'exercício anterior' : 'exercícios anteriores'}</p>` : ''}
          <ol class="treino-lista">${vis.map(l => {
            const gs = l.r ? grupos(l.r.entradas).filter(g => g.p > 0) : [];
            const g = gs[0];
            const est = l.r ? (destaque && l.r.id === destaque.id ? 'agora' : 'feito') : (l === prox ? 'seguir' : 'por');
            return `<li class="tr ${est}">
              <span class="tr-n num">${l.n ?? '·'}</span>
              <span class="tr-txt"><strong class="cond">${esc(l.nome)}</strong><span>${l.r ? horaHM(l.r.criado_em) : est === 'seguir' ? 'A seguir' : 'Por jogar'} · ${l.pontos} pts</span></span>
              ${g ? `<span class="tr-res"><i class="dot" style="background:${g.c ? corPorId(g.c).cor : '#888'}"></i>${esc(g.c ? corPorId(g.c).nome : (g.ids.length === 1 ? nomeCurto(jogadores.get(g.ids[0])?.nome || '').split(' ')[0] : 'Indiv.'))}${gs.length > 1 ? ` +${gs.length - 1}` : ''}</span>` : '<span class="tr-res tr-nada" aria-label="Sem resultado">—</span>'}
            </li>`;
          }).join('')}</ol>` : '<p class="treino-vazio">O treinador ainda não preparou os exercícios.</p>'}
      </aside>`;
  }

  // ---------- Ecrã 2: Grelha ----------
  function telaGrelha() {
    if (!ranking.length) return semJogadores();
    const n = ranking.length;
    const cols = n <= 12 ? 4 : n <= 25 ? 5 : n <= 36 ? 6 : 7;
    const linhas = Math.ceil(n / cols);
    const rec = recentes(), mapa = vistoPorTela.grelha;
    const lider = novoLider && novoLider.ate > Date.now() ? novoLider.id : null;
    return `
      <section class="grelha" style="--cols:${cols};--linhas:${linhas}">
        ${ranking.map(x => `
          <article class="gc ent ${x.pos <= 3 && x.total > 0 ? `m${x.pos}` : ''} ${rec.has(x.id) ? 'ganhou' : ''}">
            <span class="gc-ft">${foto(x)}</span>
            <div class="gc-cab">
              <span class="gc-pos num">${x.pos}<small>º</small></span>
              <span class="gc-pills">${lider === x.id ? '<span class="pill vermelho">Novo líder</span>' : seta(x.delta)}</span>
            </div>
            <h3 class="gc-nome cond" title="${esc(x.nome)}">${esc(nomeCurto(x.nome))}</h3>
            <div class="gc-pe">
              <span class="gc-pts num">${ptsHTML(x, mapa)}<small>pts</small></span>
              ${hojePill(x)}
            </div>
          </article>`).join('')}
      </section>`;
  }

  // ---------- Ecrã 3: Top 3 + resto ----------
  function telaTop() {
    if (!ranking.length) return semJogadores();
    const rec = recentes(), mapa = vistoPorTela.top;
    const lider = novoLider && novoLider.ate > Date.now() ? novoLider.id : null;
    const top = ranking.slice(0, 3);
    const ordem = [top[1], top[0], top[2]].filter(Boolean);
    const resto = ranking.slice(3);
    const cols = resto.length > 16 ? 3 : resto.length > 6 ? 2 : 1;
    const linhas = Math.max(1, Math.ceil(resto.length / cols));
    return `
      <section class="top ${resto.length ? '' : 'so-top'}">
        <div class="pod">
          ${ordem.map(x => `
            <article class="pc ent m${x.pos} ${x === top[0] ? 'primeiro' : ''} ${rec.has(x.id) ? 'ganhou' : ''}">
              <div class="pc-corpo">
                <span class="pc-ft">${foto(x)}</span>
                <div class="pc-txt">
                  <span class="pc-pos num">${x.pos}<small>º</small></span>
                  <h3 class="pc-nome cond" title="${esc(x.nome)}">${esc(nomeCurto(x.nome))}</h3>
                  <span class="pc-vit">${x.vitorias} ${x.vitorias === 1 ? 'exercício ganho' : 'exercícios ganhos'}</span>
                </div>
              </div>
              <div class="pc-pe">
                <span class="pc-pts num">${ptsHTML(x, mapa)}<small>pts</small></span>
                <span class="pc-pills">${lider === x.id ? '<span class="pill vermelho">Novo líder</span>' : seta(x.delta)}${hojePill(x)}</span>
              </div>
            </article>`).join('')}
        </div>
        ${resto.length ? `
          <ol class="resto" style="--cols:${cols};--linhas:${linhas}">
            ${resto.map(x => `
              <li class="rl ent ${rec.has(x.id) ? 'ganhou' : ''}">
                <span class="rl-pos num">${x.pos}</span>
                <span class="rl-ft">${foto(x)}</span>
                <span class="rl-nome cond" title="${esc(x.nome)}">${esc(nomeCurto(x.nome))}</span>
                <span class="rl-pills">${seta(x.delta)}${x.hoje ? `<span class="pill verde">+${x.hoje}</span>` : ''}</span>
                <span class="rl-pts num">${ptsHTML(x, mapa)}</span>
              </li>`).join('')}
          </ol>` : ''}
      </section>`;
  }

  const semJogadores = () => `
    <section class="sem ent">
      <p class="etq">Plantel vazio</p>
      <h2 class="cond">Ainda não há jogadores</h2>
      <p>Adiciona o plantel no modo treinador, separador “Plantel”.</p>
    </section>`;

  // ---------- Mostrar um ecrã ----------
  function desenhar(id, { entrada = true, celebrar = false } = {}) {
    tela = id;
    raiz.querySelectorAll('.tela-sep').forEach(s => s.classList.toggle('ativa', s.dataset.t === id));
    area.dataset.tela = id;
    area.innerHTML = id === 'ex' ? telaExercicio() : id === 'grelha' ? telaGrelha() : telaTop();
    const reduz = reduzMovimento();
    if (entrada) {
      area.querySelectorAll('.ent').forEach((el, i) => {
        el.animate(reduz ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
          { duration: 450, delay: Math.min(i, 30) * 22, easing: EASE, fill: 'backwards' });
      });
      if (celebrar && !reduz) {
        area.querySelector('.ex-banda-fundo')?.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 600, easing: EASE, fill: 'backwards' });
        area.querySelector('.ex-pts')?.animate([{ opacity: 0, transform: 'scale(0.7)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 500, delay: 250, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'backwards' });
      }
    }
    // Contagem dos pontos que mudaram desde a última vez que este ecrã foi mostrado.
    const mapa = vistoPorTela[id];
    if (mapa) {
      area.querySelectorAll('.conta').forEach(b => {
        const de = Number(b.dataset.de), para = Number(b.dataset.para);
        if (de === para || reduz || !entrada) { b.textContent = fmt.format(para); return; }
        const t0 = performance.now() + 300, dur = 900;
        const passo = t => {
          if (!b.isConnected) return;
          const k = Math.max(0, Math.min(1, (t - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
          b.textContent = fmt.format(Math.round(de + (para - de) * e));
          if (k < 1) requestAnimationFrame(passo);
        };
        requestAnimationFrame(passo);
      });
      for (const x of ranking) mapa.set(x.id, x.total);
    }
  }

  // ---------- Rotação ----------
  function agendar(ms) {
    clearTimeout(timer);
    progAnim?.cancel();
    const barra = raiz.querySelector(`.tela-sep[data-t="${tela}"] i`);
    if (barra && !reduzMovimento()) progAnim = barra.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: ms, easing: 'linear', fill: 'both' });
    else if (barra) barra.style.transform = 'scaleX(1)';
    timer = setTimeout(avancar, ms);
  }
  function avancar() {
    if (porCelebrar.length) return celebrarProximo();
    const i = TELAS.findIndex(t => t.id === tela);
    const prox = TELAS[(i + 1) % TELAS.length].id;
    if (prox === 'ex') foco = null; // de volta ao ecrã 1 em rotação normal: mostra o último resultado
    desenhar(prox);
    agendar(DUR);
  }
  function celebrarProximo() {
    const r = porCelebrar.shift();
    foco = r;
    mostradoEm = Date.now();
    desenhar('ex', { celebrar: true });
    somPontos();
    if (novoLider && novoLider.registo === r.id && novoLider.ate > Date.now()) setTimeout(somLider, 1300);
    agendar(porCelebrar.length ? DUR_FILA : DUR);
  }
  function redesenharSemEntrada() { desenhar(tela, { entrada: false }); }

  // ---------- Aviso discreto ----------
  let avisoT;
  function aviso(txt) {
    const a = $('aviso'); a.textContent = txt; a.hidden = false;
    a.animate(reduzMovimento() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translate(-50%, 8px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 300, easing: EASE, fill: 'both' });
    clearTimeout(avisoT);
    avisoT = setTimeout(() => a.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'both' }).finished.then(() => { a.hidden = true; }), 3000);
  }

  // ---------- Entrada de dados ----------
  function novoRegisto(r) {
    const liderAntes = ranking[0];
    registos.set(r.id, r);
    recalcular();
    const liderDepois = ranking[0];
    if (liderDepois && liderDepois.total > 0 && liderAntes && liderAntes.id !== liderDepois.id && ranking[1]?.total !== liderDepois.total) {
      novoLider = { id: liderDepois.id, ate: Date.now() + RECENTE_MS, registo: r.id };
    }
    const recente = Date.now() - new Date(r.criado_em).getTime() < RECENTE_MS && dayKey(r.criado_em) === dia;
    if (!recente || r.anulado) return redesenharSemEntrada();
    if (r.tipo === 'exercicio') {
      porCelebrar.push(r);
      // Se nada estiver a ser celebrado, mostra já; senão entra na fila (5 s cada).
      const passou = Date.now() - mostradoEm;
      if (tela === 'ex' && foco && passou < DUR_FILA) agendar(DUR_FILA - passou); // espera a sua vez
      else celebrarProximo();
    } else {
      aviso(`Ajuste de pontos · ${r.entradas.map(e => `${nomeCurto(jogadores.get(e.j)?.nome || '?')} ${e.p > 0 ? '+' : '−'}${Math.abs(e.p)}`).join(', ')}`);
      redesenharSemEntrada();
    }
  }

  const desligarChange = be.onChange(ev => {
    if (ev.tabela === '*') return sincronizar(true);
    if (ev.tabela === 'registos' && ev.row) {
      const r = ev.row;
      if (![mes, prevMonthKey(mes)].includes(monthKey(r.criado_em))) return;
      const ex = registos.get(r.id);
      if (!ex) novoRegisto(r);
      else if (r.anulado && !ex.anulado) {
        registos.set(r.id, r); recalcular();
        const i = porCelebrar.findIndex(x => x.id === r.id); if (i >= 0) porCelebrar.splice(i, 1);
        if (foco?.id === r.id) foco = null;
        if (novoLider?.registo === r.id) novoLider = null;
        aviso(`Resultado anulado${r.nome ? ` · ${r.nome}` : ''}`);
        redesenharSemEntrada();
      }
    } else if (ev.tabela === 'jogadores' && ev.row?.id) {
      if (ev.tipo === 'DELETE') jogadores.delete(ev.row.id); else jogadores.set(ev.row.id, ev.row);
      recalcular(); redesenharSemEntrada();
    } else if (ev.tabela === 'estado' && ev.row?.chave === CHAVE_TREINO) {
      plano = planoDeHoje(ev.row.valor);
      if (tela === 'ex') redesenharSemEntrada();
    }
  });

  let aSincronizar = false;
  async function sincronizar(comTudo) {
    if (aSincronizar) return; aSincronizar = true;
    try {
      const rs = await be.getRegistosMeses([mes, prevMonthKey(mes)]);
      const novos = [];
      let mudou = false;
      for (const r of rs) {
        const ex = registos.get(r.id);
        if (!ex) { novos.push(r); continue; }
        if (ex.anulado !== r.anulado) { registos.set(r.id, r); mudou = true; }
      }
      const ids = new Set(rs.map(r => r.id));
      for (const id of [...registos.keys()]) if (!ids.has(id)) { registos.delete(id); mudou = true; }
      if (comTudo) {
        jogadores = new Map((await be.getJogadores()).map(j => [j.id, j]));
        plano = planoDeHoje(await be.getEstado(CHAVE_TREINO));
        mudou = true;
      }
      if (mudou) { recalcular(); redesenharSemEntrada(); }
      novos.sort((a, b) => a.criado_em.localeCompare(b.criado_em)).forEach(novoRegisto);
    } catch (e) { console.warn('Sincronização falhou', e); }
    finally { aSincronizar = false; }
  }

  const desligarStatus = be.onStatus(s => { $('ligacao').hidden = s !== 'offline'; });
  const offline = () => { $('ligacao').hidden = false; };
  const online = () => { $('ligacao').hidden = be.status === 'offline'; sincronizar(true); };
  addEventListener('offline', offline); addEventListener('online', online);

  temporizadores.push(setInterval(() => {
    relogio();
    const d = dayKey();
    if (d !== dia) {
      const mudouMes = monthKey() !== mes;
      dia = d; mes = monthKey(); foco = null; novoLider = null;
      plano = planoDeHoje(plano);
      $('mes').textContent = monthName(mes);
      if (mudouMes) sincronizar(true); else { recalcular(); redesenharSemEntrada(); }
    }
  }, 1000));
  temporizadores.push(setInterval(() => sincronizar(false), 90e3));
  temporizadores.push(setInterval(() => sincronizar(true), 30 * 60e3));

  // ---------- Arranque, ecrã inteiro, ecrã ligado ----------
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
    a.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished.then(() => a.remove());
  });
  const btn = $('btnEcra');
  let esconder;
  const mostrarBtn = () => { btn.classList.add('visivel'); clearTimeout(esconder); esconder = setTimeout(() => btn.classList.remove('visivel'), 3000); };
  btn.addEventListener('click', () => { desbloquear(); if (document.fullscreenElement) document.exitFullscreen(); else ecraInteiro(); });
  addEventListener('pointermove', mostrarBtn); addEventListener('pointerdown', mostrarBtn);

  // ---------- Primeira pintura ----------
  $('mes').textContent = monthName(mes);
  recalcular();
  for (const m of Object.values(vistoPorTela)) for (const x of ranking) m.set(x.id, x.total);
  desenhar('ex');
  agendar(DUR);

  // Para testes e diagnóstico.
  window.__ecra = { estado: () => ({ tela, ranking, fila: porCelebrar.length, foco: foco?.id }), avancar, ir: id => { desenhar(id); agendar(DUR); } };

  return {
    destruir() {
      clearTimeout(timer); clearTimeout(avisoT);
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
