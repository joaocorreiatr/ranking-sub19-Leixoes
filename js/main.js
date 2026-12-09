// Entrada: escolhe entre ecrã de exposição (#/ecra) e modo treinador (#/treinador).
import { backend } from './backend/index.js';

const app = document.getElementById('app');
const MODO_KEY = 'rk-modo';

function escolher() {
  app.className = 'ux'; app.removeAttribute('data-theme');
  app.innerHTML = `
    <main class="inicio">
      <div class="inicio-marca">
        <img src="icons/icon.svg" alt="">
        <div><h1>Ranking Sub-19</h1><p class="ux-label">Leixões Sport Club</p></div>
      </div>
      <a class="inicio-opcao ux-card" href="#/ecra" data-modo="ecra">
        <strong>Ecrã de exposição</strong>
        <span>Para o Surface: a tabela em ecrã inteiro.</span>
      </a>
      <a class="inicio-opcao ux-card" href="#/treinador" data-modo="treinador">
        <strong>Treinador</strong>
        <span>Para o telemóvel: registar os exercícios ganhos.</span>
      </a>
      <p class="inicio-nota ux-label">Este aparelho lembra-se da escolha</p>
    </main>`;
  app.querySelectorAll('[data-modo]').forEach(a => a.addEventListener('click', () => localStorage.setItem(MODO_KEY, a.dataset.modo)));
}

let atual = null;
async function rota() {
  let h = location.hash.replace(/^#\/?/, '');
  if (!h) {
    const lembrado = localStorage.getItem(MODO_KEY);
    if (lembrado && new URLSearchParams(location.search).has('app')) { location.replace(`#/${lembrado}`); return; }
  }
  if (atual?.destruir) atual.destruir();
  atual = null;
  if (h === 'ecra' || h === 'treinador') {
    localStorage.setItem(MODO_KEY, h);
    app.className = ''; app.innerHTML = '<div class="a-carregar">A carregar…</div>';
    try {
      const be = await backend();
      const mod = h === 'ecra' ? await import('./ecra.js') : await import('./treinador.js');
      atual = await mod.montar(app, be);
    } catch (e) {
      console.error(e);
      app.innerHTML = `<div class="a-carregar erro">Não foi possível arrancar: ${String(e.message || e)}<br><button onclick="location.reload()">Tentar de novo</button></div>`;
    }
  } else escolher();
}

window.addEventListener('hashchange', rota);
rota();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
