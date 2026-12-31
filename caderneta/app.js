// CADERNETA SUB-19 — app para jogadores e staff verem a classificação, e para os
// treinadores colarem as fotos dos cromos. Usa os mesmos dados da app principal.
import { backend } from '../js/backend/index.js';
import { monthKey, monthOnly, esc, iniciais, nomeCurto } from '../js/util.js';
import { carregar, classificacao, comPontos, melhorDoMes, evolucao, mesEscolhido } from './dados.js';
import { carregarImagem, ligarCorte } from './cortar.js';
import { fotosAntigas, sugerir, marcarEnviada } from './recuperar.js';
import { prepararFoto, nomeDoFicheiro } from '../js/foto.js';

const AUTH_KEY = 'rk-caderneta-auth';
const app = document.getElementById('app');
const fmt = new Intl.NumberFormat('pt-PT');
const mesCurto = m => monthOnly(m).slice(0, 3);
const mesMin = m => monthOnly(m).toLowerCase();
const reduz = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let be, d;
let auth = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
let jaColou = false;          // o cromo do mês só se "cola" (anima) uma vez por visita
let folhaAberta = null;
let revisao = null;           // fotos à espera de confirmação (recuperadas ou importadas)

// ---------------------------------------------------------------- arranque
(async function iniciar() {
  try {
    be = await backend();
    d = await carregar(be);
    if (auth && !(await be.listarTreinadores()).some(t => t.id === auth.id)) sairSessao(false);
    addEventListener('hashchange', () => desenhar(true));
    be.onChange(aoMudarDados);
    desenhar(true);
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="cd-erro"><p>Não foi possível abrir a caderneta.</p><p>${esc(e.message || e)}</p><button class="cd-btn" onclick="location.reload()">Tentar outra vez</button></div>`;
  }
})();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// Dados novos (um exercício registado, uma foto colada noutro telemóvel): atualiza em silêncio.
let mudT;
function aoMudarDados() {
  clearTimeout(mudT);
  mudT = setTimeout(async () => {
    try { d = await carregar(be); if (!folhaAberta) desenhar(false); } catch { /* tenta na próxima */ }
  }, 700);
}

// ---------------------------------------------------------------- rotas
// #/            classificação do mês mais recente
// #/AAAA-MM     classificação desse mês
// #/jogador/ID/AAAA-MM
// #/fotos       colar fotos (treinadores)
function rota() {
  const p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (p[0] === 'jogador') return { vista: 'jogador', id: decodeURIComponent(p[1] || ''), mes: p[2] };
  if (p[0] === 'fotos') return { vista: 'fotos' };
  if (p[0] === 'rever') return { vista: 'rever' };
  return { vista: 'mes', mes: p[0] };
}

function desenhar(rolarTopo) {
  const r = rota();
  const y = scrollY;
  const mes = mesEscolhido(d, r.mes);
  const j = r.vista === 'jogador' ? d.porId.get(r.id) : null;
  if (r.vista === 'jogador' && !j) { location.replace(`#/${mes}`); return; }
  const gestao = r.vista === 'fotos' || r.vista === 'rever';
  document.title = gestao ? 'Colar fotos | Caderneta Sub-19' : j ? `${j.nome} | Caderneta Sub-19` : `${monthOnly(mes)} | Caderneta Sub-19`;
  app.innerHTML = `
    <div class="cd">
      <header class="cd-topo">
        <a class="cd-marca" href="#/">Caderneta Sub-19</a>
        ${gestao ? '' : '<a class="cd-topo-link" href="#/fotos">Colar fotos</a>'}
      </header>
      ${gestao ? '' : `
        <nav class="cd-paginas" aria-label="Páginas da caderneta (meses)">
          ${d.meses.map((m, i) => `<a href="#/${j ? `jogador/${encodeURIComponent(j.id)}/` : ''}${m}" ${m === mes ? 'aria-current="page"' : ''}><span class="cd-pn">${i + 1}</span>${mesCurto(m)}</a>`).join('')}
        </nav>`}
      <main class="cd-folha">${r.vista === 'rever' ? paginaRever() : r.vista === 'fotos' ? paginaFotos() : j ? paginaJogador(j, mes) : paginaMes(mes)}</main>
      <footer class="cd-rodape">${be.modo === 'demo' ? 'Modo de demonstração: os dados ficam só neste aparelho.' : 'Leixões Sport Club'}</footer>
    </div>`;
  const ativo = app.querySelector('.cd-paginas [aria-current]');
  if (ativo) ativo.parentElement.scrollLeft = ativo.offsetLeft - ativo.parentElement.clientWidth / 2 + ativo.offsetWidth / 2;
  if (r.vista === 'rever') ligarRever(); else if (r.vista === 'fotos') ligarFotos(); else { ligarBrilho(); if (!jaColou) { colar(app.querySelector('.cd-cromo-mes')); jaColou = true; } }
  scrollTo(0, rolarTopo ? 0 : y);
}

// ---------------------------------------------------------------- peças
function foto(j, cls = 'cd-img') {
  return j?.foto
    ? `<img class="${cls}" src="${esc(j.foto)}" alt="" decoding="async">`
    : `<span class="${cls} cd-sem-foto" aria-hidden="true">${esc(iniciais(j?.nome))}</span>`;
}
// Nome no cromo: completo se couber ("Daniel da Costa"), senão primeiro e último.
const nomeCromo = n => (n.length <= 18 ? n : nomeCurto(n));
const ligacaoJog = (x, mes) => `#/jogador/${encodeURIComponent(x.id)}/${mes}`;

// ---------------------------------------------------------------- página do mês
function paginaMes(mes) {
  const lista = classificacao(d, mes);
  const colados = lista.filter(x => x.total > 0);
  const porColar = lista.filter(x => x.total === 0);
  const m = melhorDoMes(d, mes);
  const pag = d.meses.indexOf(mes) + 1;
  const antigas = fotosAntigas(be.modo === 'demo' ? 'rk-demo-db-v2' : null).length;
  return `
    ${antigas ? `<p class="cd-faixa-aviso">Este computador tem ${antigas} ${antigas === 1 ? 'foto guardada que ainda não está' : 'fotos guardadas que ainda não estão'} na nuvem. <a href="#/fotos">Recuperar fotos</a></p>` : ''}
    <div class="cd-cab">
      <h1>Classificação de ${mesMin(mes)}</h1>
      <p>Página ${pag} de ${d.meses.length}. ${colados.length ? `${colados.length} ${colados.length === 1 ? 'cromo colado' : 'cromos colados'}${porColar.length ? `, ${porColar.length} por colar` : ''}.` : ''}${mes === monthKey() ? ' O mês ainda está a decorrer.' : ''}</p>
    </div>
    ${m ? `
      <section class="cd-mes" aria-labelledby="cd-mes-t">
        <h2 id="cd-mes-t" class="cd-mes-t">${colados[1]?.pos === 1 ? `Empatados em 1.º em ${mesMin(mes)}` : `Melhor de ${mesMin(mes)}`}</h2>
        <a class="cd-cromo cd-cromo-mes" href="${ligacaoJog(m, mes)}" aria-label="Ver jogador: ${esc(m.nome)}, 1.º com ${m.total} pontos">
          <span class="cd-brilho" aria-hidden="true"></span>
          <span class="cd-pos">1</span>
          <span class="cd-ft">${foto(m)}</span>
          <span class="cd-faixa"><span class="cd-nome">${esc(m.nome)}</span><span class="cd-pts"><b>${fmt.format(m.total)}</b> pts</span></span>
          ${m.vitorias ? `<span class="cd-extra">${m.vitorias} ${m.vitorias === 1 ? 'exercício ganho' : 'exercícios ganhos'}</span>` : ''}
        </a>
        ${dadosMelhor(mes, m, colados)}
      </section>` : '<p class="cd-vazia">Ainda não há pontos este mês.</p>'}
    ${colados.length > 1 ? `
      <ol class="cd-grelha" aria-label="Restante classificação">
        ${colados.slice(1).map(x => `
          <li><a class="cd-cromo" href="${ligacaoJog(x, mes)}" aria-label="Ver jogador: ${esc(x.nome)}, ${x.pos}.º com ${x.total} pontos">
            <span class="cd-pos">${x.pos}</span>
            <span class="cd-ft">${foto(x)}</span>
            <span class="cd-faixa"><span class="cd-nome">${esc(nomeCromo(x.nome))}</span><span class="cd-pts"><b>${fmt.format(x.total)}</b> pts</span></span>
          </a></li>`).join('')}
      </ol>` : ''}
    ${porColar.length ? `
      <h2 class="cd-sec">Por colar</h2>
      <p class="cd-sec-sub">Ainda sem pontos este mês.</p>
      <ul class="cd-grelha cd-por-colar">
        ${porColar.map(x => `<li><a class="cd-ranhura" href="${ligacaoJog(x, mes)}" aria-label="Ver jogador: ${esc(x.nome)}, sem pontos este mês"><span class="cd-num">${esc(String(x.numero ?? iniciais(x.nome)))}</span><span class="cd-rnome">${esc(nomeCromo(x.nome))}</span></a></li>`).join('')}
      </ul>` : ''}`;
}

function dadosMelhor(mes, m, colados) {
  const seg = colados[1];
  const i = d.meses.indexOf(mes);
  const ant = i > 0 ? comPontos(d, d.meses[i - 1]).find(x => x.id === m.id) : null;
  const dif = seg ? m.total - seg.total : null;
  return `<dl class="cd-mes-dados">
    <div><dt>Pontos</dt><dd>${fmt.format(m.total)}</dd></div>
    ${m.vitorias ? `<div><dt>Exercícios ganhos</dt><dd>${m.vitorias}</dd></div>` : ''}
    ${seg && seg.pos === 1
      ? `<div><dt>Empatado em 1.º com</dt><dd>${esc(colados.filter(x => x.pos === 1 && x.id !== m.id).map(x => nomeCurto(x.nome)).join(', '))}</dd></div>`
      : seg ? `<div><dt>Vantagem para o 2.º</dt><dd>${fmt.format(dif)} ${dif === 1 ? 'ponto' : 'pontos'}</dd></div>` : ''}
    ${i > 0 ? `<div><dt>Em ${mesMin(d.meses[i - 1])}</dt><dd>${ant ? `${ant.pos}.º` : 'Sem pontos'}</dd></div>` : ''}
  </dl>`;
}

// ---------------------------------------------------------------- página do jogador
function paginaJogador(j, mes) {
  const ev = evolucao(d, j.id);
  const doMes = ev.find(e => e.mes === mes);
  const total = ev.reduce((s, e) => s + e.total, 0);
  const vit = ev.reduce((s, e) => s + e.vitorias, 0);
  const melhor = ev.filter(e => e.pos).sort((a, b) => a.pos - b.pos || b.total - a.total)[0];
  return `
    <a class="cd-voltar" href="#/${mes}">Voltar à página de ${mesMin(mes)}</a>
    <div class="cd-jog">
      <div class="cd-cromo cd-cromo-grande">
        <span class="cd-pos">${doMes.pos ?? '–'}</span>
        <span class="cd-ft">${foto(j)}</span>
        <span class="cd-faixa"><span class="cd-nome">${esc(j.nome)}</span><span class="cd-pts"><b>${fmt.format(doMes.total)}</b> pts em ${mesMin(mes)}</span></span>
      </div>
      <div class="cd-jog-txt">
        <h1>${esc(j.nome)}</h1>
        <dl class="cd-dados">
          ${j.numero != null ? `<div><dt>Número</dt><dd>${j.numero}</dd></div>` : ''}
          <div><dt>Posição em ${mesMin(mes)}</dt><dd>${doMes.pos ? `${doMes.pos}.º de ${doMes.de}` : 'Sem pontos'}</dd></div>
          <div><dt>Pontos nos últimos ${d.meses.length} meses</dt><dd>${fmt.format(total)}</dd></div>
          <div><dt>Exercícios ganhos</dt><dd>${fmt.format(vit)}</dd></div>
          ${melhor ? `<div><dt>Melhor mês</dt><dd>${monthOnly(melhor.mes)}, ${melhor.pos}.º</dd></div>` : ''}
        </dl>
        ${auth ? `<a class="cd-btn cd-btn-leve" href="#/fotos">${j.foto ? 'Trocar a foto' : 'Colar a foto'}</a>` : ''}
      </div>
    </div>
    <h2 class="cd-sec">A coleção</h2>
    <p class="cd-sec-sub">Um cromo por mês, com a posição desse mês.</p>
    <ol class="cd-colecao">
      ${ev.map(e => `<li>
        ${e.pos
          ? `<a class="cd-mini" href="#/${e.mes}" aria-label="${monthOnly(e.mes)}: ${e.pos}.º com ${e.total} pontos"><span class="cd-pos">${e.pos}</span><span class="cd-ft">${foto(j)}</span><span class="cd-mini-pts">${fmt.format(e.total)}</span></a>`
          : `<span class="cd-ranhura cd-mini-vazio" aria-label="${monthOnly(e.mes)}: sem pontos"><span class="cd-num">${esc(String(j.numero ?? iniciais(j.nome)))}</span></span>`}
        <span class="cd-mini-mes ${e.mes === mes ? 'cd-atual' : ''}">${mesCurto(e.mes)}</span>
      </li>`).join('')}
    </ol>
    <table class="cd-tabela">
      <caption>Mês a mês</caption>
      <thead><tr><th scope="col">Mês</th><th scope="col">Posição</th><th scope="col">Pontos</th><th scope="col">Ex. ganhos</th></tr></thead>
      <tbody>${ev.map(e => `<tr${e.mes === mes ? ' class="cd-atual"' : ''}><th scope="row">${monthOnly(e.mes)}</th><td>${e.pos ? `${e.pos}.º` : '–'}</td><td>${fmt.format(e.total)}</td><td>${e.vitorias}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th scope="row">Total</th><td></td><td>${fmt.format(total)}</td><td>${vit}</td></tr></tfoot>
    </table>`;
}

// ---------------------------------------------------------------- colar fotos
function paginaFotos() {
  if (!auth) return paginaEntrar();
  const todos = d.jogadores.filter(j => j.ativo).sort((a, b) => (a.numero ?? 999) - (b.numero ?? 999) || a.nome.localeCompare(b.nome, 'pt'));
  const com = todos.filter(j => j.foto).length;
  const antigas = fotosAntigas(be.modo === 'demo' ? 'rk-demo-db-v2' : null);
  return `
    <a class="cd-voltar" href="#/">Voltar à classificação</a>
    <div class="cd-cab">
      <h1>Colar fotos</h1>
      <p>${com} de ${todos.length} ${todos.length === 1 ? 'cromo tem' : 'cromos têm'} foto. Toca num cromo para colar ou trocar a foto.</p>
    </div>
    <div class="cd-progresso" role="progressbar" aria-label="Fotos coladas" aria-valuemin="0" aria-valuemax="${todos.length}" aria-valuenow="${com}"><i style="transform:scaleX(${todos.length ? com / todos.length : 0})"></i></div>
    <p class="cd-sessao">Entraste como ${esc(auth.nome)}. <button class="cd-link" id="sair">Sair</button></p>
    ${antigas.length ? `
      <section class="cd-aviso" aria-labelledby="cd-av-t">
        <h2 id="cd-av-t">Há ${antigas.length} ${antigas.length === 1 ? 'foto guardada' : 'fotos guardadas'} neste computador</h2>
        <p>São de quando a app ainda não estava ligada à nuvem e só se veem aqui. Envia-as para que apareçam em todos os telemóveis.</p>
        <button class="cd-btn" id="recuperar">Recuperar ${antigas.length === 1 ? 'a foto' : `as ${antigas.length} fotos`}</button>
      </section>` : ''}
    <div class="cd-acoes-fotos">
      <label class="cd-btn cd-btn-leve">Importar várias fotos<input type="file" accept="image/*" multiple id="importar" hidden></label>
      <p class="cd-sec-sub">Se o nome de cada ficheiro for o nome do jogador (ex.: <b>Martim Sousa.jpg</b>), a app associa-as sozinha. Confirmas antes de enviar.</p>
    </div>
    ${todos.length ? `<ul class="cd-grelha cd-fotos">
      ${todos.map(j => `<li>
        <button class="${j.foto ? 'cd-cromo cd-cromo-foto' : 'cd-ranhura cd-ranhura-foto'}" data-j="${j.id}" aria-label="${j.foto ? 'Trocar a foto de' : 'Colar a foto de'} ${esc(j.nome)}">
          ${j.foto
            ? `<span class="cd-ft">${foto(j)}</span><span class="cd-faixa"><span class="cd-nome">${esc(nomeCromo(j.nome))}</span><span class="cd-pts">Trocar foto</span></span>`
            : `<span class="cd-num">${esc(String(j.numero ?? iniciais(j.nome)))}</span><span class="cd-rnome">${esc(nomeCromo(j.nome))}</span><span class="cd-colar">Colar foto</span>`}
        </button>
      </li>`).join('')}
    </ul>` : '<p class="cd-vazia">Ainda não há jogadores no plantel. Adiciona-os na app do treinador.</p>'}`;
}

function paginaRever() {
  if (!auth || !revisao) { setTimeout(() => location.replace('#/fotos')); return ''; }
  const js = d.jogadores.filter(j => j.ativo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
  const usados = new Map();
  revisao.itens.forEach(it => { if (it.para) usados.set(it.para, (usados.get(it.para) || 0) + 1); });
  const n = revisao.itens.filter(it => it.para).length;
  return `
    <a class="cd-voltar" href="#/fotos">Voltar a colar fotos</a>
    <div class="cd-cab"><h1>${revisao.titulo}</h1><p>${revisao.texto}</p></div>
    ${revisao.itens.length ? `
      <ol class="cd-rever">
        ${revisao.itens.map((it, i) => {
          const alvo = it.para ? d.porId.get(it.para) : null;
          return `<li class="cd-rv ${it.para ? '' : 'cd-rv-off'}">
            <span class="cd-rv-ft"><img class="cd-img" src="${esc(it.foto)}" alt=""></span>
            <div class="cd-rv-txt">
              <span class="cd-rv-origem">${esc(it.rotulo)}</span>
              <label class="cd-rv-sel">Jogador
                <select data-i="${i}">
                  <option value="">Não usar</option>
                  ${js.map(j => `<option value="${j.id}" ${j.id === it.para ? 'selected' : ''}>${esc(j.nome)}</option>`).join('')}
                </select>
              </label>
              ${alvo?.foto ? '<span class="cd-rv-nota">Já tem foto: vai ser trocada.</span>' : ''}
              ${it.para && usados.get(it.para) > 1 ? '<span class="cd-rv-nota cd-rv-erro">Este jogador está escolhido em mais de uma foto.</span>' : ''}
            </div>
          </li>`;
        }).join('')}
      </ol>
      <div class="cd-rv-fim">
        <p class="cd-erro-txt" id="erroRv" hidden></p>
        <p class="cd-sec-sub" id="progRv" role="status"></p>
        <button class="cd-btn" id="enviar" ${n ? '' : 'disabled'}>${n ? `Enviar ${n} ${n === 1 ? 'foto' : 'fotos'}` : 'Escolhe pelo menos um jogador'}</button>
      </div>` : '<p class="cd-vazia">Não há fotos para enviar.</p>'}`;
}

function ligarRever() {
  if (!revisao) return;
  app.querySelectorAll('.cd-rever select').forEach(s => s.addEventListener('change', () => {
    revisao.itens[Number(s.dataset.i)].para = s.value || null;
    desenhar(false);
  }));
  app.querySelector('#enviar')?.addEventListener('click', async e => {
    const b = e.currentTarget, prog = app.querySelector('#progRv'), er = app.querySelector('#erroRv');
    const lista = revisao.itens.filter(it => it.para);
    const repetidos = lista.map(it => it.para).filter((id, i, a) => a.indexOf(id) !== i);
    if (repetidos.length) { er.textContent = 'Há jogadores escolhidos em mais de uma foto. Corrige antes de enviar.'; er.hidden = false; return; }
    b.disabled = true; app.querySelectorAll('.cd-rever select').forEach(s => { s.disabled = true; });
    let ok = 0;
    for (const it of lista) {
      prog.textContent = `A enviar ${ok + 1} de ${lista.length}…`;
      const j = d.porId.get(it.para);
      try {
        const row = await be.guardarJogador(auth, { id: j.id, nome: j.nome, numero: j.numero ?? null, foto: it.foto, ativo: j.ativo });
        const atual = row || { ...j, foto: it.foto };
        const k = d.jogadores.findIndex(x => x.id === j.id); if (k >= 0) d.jogadores[k] = atual;
        d.porId.set(j.id, atual);
        marcarEnviada(it.foto);
        it.enviada = true; ok++;
      } catch (err) {
        if (err.auth) { sairSessao(true); return; }
        er.textContent = err.rede ? `Sem ligação: ${ok} de ${lista.length} enviadas. Volta a carregar em Enviar para continuar.` : err.message;
        er.hidden = false;
        revisao.itens = revisao.itens.filter(x => !x.enviada);
        b.disabled = false; app.querySelectorAll('.cd-rever select').forEach(s => { s.disabled = false; });
        return;
      }
    }
    d = (await import('./dados.js')).montar(d.jogadores, d.registos, d.meses);
    revisao = null;
    location.hash = '#/fotos';
    setTimeout(() => alertaFeito(ok), 50);
  });
}

function alertaFeito(n) {
  const p = document.createElement('p');
  p.className = 'cd-feito'; p.setAttribute('role', 'status');
  p.textContent = `${n} ${n === 1 ? 'foto enviada' : 'fotos enviadas'}. Já aparecem em todos os telemóveis.`;
  app.querySelector('.cd-cab')?.after(p);
}

function paginaEntrar() {
  return `
    <a class="cd-voltar" href="#/">Voltar à classificação</a>
    <div class="cd-cab"><h1>Colar fotos</h1><p>Só os treinadores colam fotos. Entra com o teu PIN.</p></div>
    <div id="entrar" class="cd-entrar"><p class="cd-sec-sub">A carregar treinadores…</p></div>`;
}

function ligarFotos() {
  if (!auth) return ligarEntrar();
  app.querySelector('#sair').addEventListener('click', () => sairSessao(true));
  app.querySelector('#recuperar')?.addEventListener('click', () => {
    const ativos = d.jogadores.filter(j => j.ativo);
    revisao = {
      titulo: 'Recuperar fotos', texto: 'Estas fotos estavam guardadas neste computador. Confirma a que jogador pertence cada uma e carrega em Enviar.',
      itens: fotosAntigas(be.modo === 'demo' ? 'rk-demo-db-v2' : null).map(f => ({ foto: f.foto, rotulo: f.nome ? `Guardada como “${f.nome}”` : 'Sem nome', para: sugerir(f.nome, ativos) })),
    };
    location.hash = '#/rever';
  });
  app.querySelector('#importar')?.addEventListener('change', async e => {
    const files = [...e.target.files]; if (!files.length) return;
    const lbl = e.target.parentElement; lbl.firstChild.textContent = `A preparar ${files.length} fotos…`;
    const ativos = d.jogadores.filter(j => j.ativo), itens = [];
    for (const f of files) {
      try {
        const { nome } = nomeDoFicheiro(f.name);
        itens.push({ foto: await prepararFoto(f, 480), rotulo: `Ficheiro “${f.name}”`, para: sugerir(nome, ativos) });
      } catch { /* ficheiro que não é imagem: ignora */ }
    }
    revisao = { titulo: 'Importar fotos', texto: 'Confirma a que jogador pertence cada foto e carrega em Enviar. As que não quiseres, deixa em “Não usar”.', itens };
    location.hash = '#/rever';
  });
  app.querySelector('.cd-fotos')?.addEventListener('click', e => {
    const b = e.target.closest('[data-j]'); if (!b) return;
    escolherFoto(d.porId.get(b.dataset.j));
  });
}

async function ligarEntrar() {
  const caixa = app.querySelector('#entrar');
  let lista;
  try { lista = await be.listarTreinadores(); } catch { caixa.innerHTML = '<p class="cd-erro-txt">Sem ligação. Tenta outra vez daqui a pouco.</p>'; return; }
  if (!lista.length) { caixa.innerHTML = '<p class="cd-sec-sub">Ainda não há treinadores. Cria o primeiro na app do treinador.</p>'; return; }
  let escolhido = lista.length === 1 ? lista[0] : null, pin = '';
  const desenharEntrar = () => {
    caixa.innerHTML = !escolhido ? `
      <h2 class="cd-sec">Quem és?</h2>
      <ul class="cd-treinadores">${lista.map(t => `<li><button class="cd-btn cd-btn-leve" data-t="${t.id}">${esc(t.nome)}</button></li>`).join('')}</ul>` : `
      <h2 class="cd-sec">${esc(escolhido.nome)}</h2>
      ${lista.length > 1 ? '<button class="cd-link" id="outro">Não sou eu</button>' : ''}
      <form class="cd-pin" id="fpin">
        <label for="pin">PIN</label>
        <input id="pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,6}" autocomplete="current-password" required value="${pin}">
        <p class="cd-erro-txt" id="erroPin" hidden></p>
        <button class="cd-btn">Entrar</button>
      </form>`;
    caixa.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { escolhido = lista.find(t => t.id === b.dataset.t); desenharEntrar(); caixa.querySelector('#pin')?.focus(); }));
    caixa.querySelector('#outro')?.addEventListener('click', () => { escolhido = null; desenharEntrar(); });
    caixa.querySelector('#fpin')?.addEventListener('submit', async e => {
      e.preventDefault();
      pin = caixa.querySelector('#pin').value.trim();
      const er = caixa.querySelector('#erroPin'), b = e.target.querySelector('button');
      b.disabled = true;
      try {
        await be.login(escolhido.id, pin);
        auth = { id: escolhido.id, nome: escolhido.nome, pin };
        localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
        desenhar(true);
      } catch (err) {
        er.textContent = err.auth ? 'PIN errado.' : 'Sem ligação. Tenta outra vez.'; er.hidden = false; b.disabled = false;
      }
    });
  };
  desenharEntrar();
}

function sairSessao(redesenhar) {
  auth = null; localStorage.removeItem(AUTH_KEY);
  if (redesenhar) desenhar(true);
}

function escolherFoto(j) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  inp.addEventListener('change', async () => { const f = inp.files[0]; if (f) abrirCorte(j, f); });
  inp.click();
}

async function abrirCorte(j, ficheiro) {
  let carregada;
  try { carregada = await carregarImagem(ficheiro); } catch (e) { alert(e.message); return; }
  const fundo = document.createElement('div');
  fundo.className = 'cd-folha-fundo';
  fundo.innerHTML = `
    <div class="cd-sheet" role="dialog" aria-modal="true" aria-labelledby="cd-corte-t">
      <h2 id="cd-corte-t">Foto de ${esc(j.nome)}</h2>
      <p class="cd-sec-sub">Arrasta para pôr a cara dentro do cromo. Usa a barra para aproximar.</p>
      <div class="cd-corte" tabindex="0" aria-label="Foto: arrasta ou usa as setas para acertar">
        <img alt="" draggable="false">
        <span class="cd-corte-guia" aria-hidden="true"></span>
      </div>
      <label class="cd-zoom">Aproximar <input type="range" min="1" max="4" step="0.01" value="1"></label>
      <p class="cd-erro-txt" id="erroFoto" hidden></p>
      <div class="cd-acoes">
        <button class="cd-btn" id="guardar">Colar foto</button>
        <button class="cd-btn cd-btn-leve" id="outra">Escolher outra</button>
        ${j.foto ? '<button class="cd-btn cd-btn-leve cd-perigo" id="tirar">Tirar a foto</button>' : ''}
        <button class="cd-btn cd-btn-leve" id="cancelar">Cancelar</button>
      </div>
    </div>`;
  document.body.append(fundo);
  folhaAberta = fundo;
  const img = fundo.querySelector('img');
  img.src = carregada.url;
  await img.decode().catch(() => {});
  const zoom = fundo.querySelector('input[type=range]');
  const corte = ligarCorte(fundo.querySelector('.cd-corte'), img, z => { zoom.value = z; });
  zoom.addEventListener('input', () => corte.definirZoom(Number(zoom.value)));
  const fechar = () => { corte.destruir(); URL.revokeObjectURL(carregada.url); fundo.remove(); folhaAberta = null; desenhar(false); };
  const gravar = async (novaFoto, botao) => {
    const er = fundo.querySelector('#erroFoto');
    fundo.querySelectorAll('button').forEach(b => { b.disabled = true; });
    botao.textContent = 'A gravar…';
    try {
      const row = await be.guardarJogador(auth, { id: j.id, nome: j.nome, numero: j.numero ?? null, foto: novaFoto, ativo: j.ativo });
      const atual = row || { ...j, foto: novaFoto };
      d.porId.set(j.id, atual);
      const i = d.jogadores.findIndex(x => x.id === j.id); if (i >= 0) d.jogadores[i] = atual;
      d = (await import('./dados.js')).montar(d.jogadores, d.registos, d.meses);
      fechar();
    } catch (err) {
      if (err.auth) { fechar(); sairSessao(true); return; }
      er.textContent = err.rede ? 'Sem ligação. A foto não foi gravada: tenta outra vez.' : err.message; er.hidden = false;
      fundo.querySelectorAll('button').forEach(b => { b.disabled = false; });
      botao.textContent = botao.id === 'tirar' ? 'Tirar a foto' : 'Colar foto';
    }
  };
  fundo.querySelector('#guardar').addEventListener('click', e => gravar(corte.exportar(), e.currentTarget));
  fundo.querySelector('#tirar')?.addEventListener('click', e => { if (confirm(`Tirar a foto de ${j.nome}?`)) gravar(null, e.currentTarget); });
  fundo.querySelector('#outra').addEventListener('click', () => { fechar(); escolherFoto(j); });
  fundo.querySelector('#cancelar').addEventListener('click', fechar);
  fundo.addEventListener('keydown', e => { if (e.key === 'Escape') fechar(); });
  fundo.querySelector('.cd-corte').focus();
}

// ---------------------------------------------------------------- o cromo do mês
// O brilho metalizado segue o dedo ou o rato.
function ligarBrilho() {
  const c = app.querySelector('.cd-cromo-mes'); if (!c) return;
  const mover = e => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
    c.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
  };
  c.addEventListener('pointermove', mover);
  c.addEventListener('pointerdown', mover);
}
// O único momento animado: o cromo do mês é "colado" quando a caderneta abre.
function colar(c) {
  if (!c || reduz()) return;
  c.animate([
    { transform: 'rotate(-5deg) translateY(-14px) scale(1.04)', opacity: 0 },
    { transform: 'rotate(-1deg) translateY(2px) scale(1)', opacity: 1, offset: 0.7 },
    { transform: 'none', opacity: 1 },
  ], { duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards', delay: 120 });
}
