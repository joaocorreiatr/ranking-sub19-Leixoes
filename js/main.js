// Entrada: escolhe entre ecrã de exposição (#/ecra) e modo treinador (#/treinador).
import { backend } from './backend/index.js';

const app = document.getElementById('app');
const MODO_KEY = 'rk-modo';

function escolher() {
  app.className = 'rk';
  app.innerHTML = `
    <main class="inicio">
      <header class="inicio-faixa">
        <h1>Ranking Sub-19</h1>
        <p>Leixões Sport Club</p>
      </header>
      <div class="inicio-corpo">
        <a class="inicio-opcao" href="#/ecra" data-modo="ecra">
          <strong>Ecrã de exposição</strong><span>Para o Surface: os três ecrãs em rotação.</span><i aria-hidden="true">→</i>
        </a>
        <a class="inicio-opcao" href="#/treinador" data-modo="treinador">
          <strong>Treinador</strong><span>Para o telemóvel: exercícios, equipas e resultados.</span><i aria-hidden="true">→</i>
        </a>
        <p class="inicio-nota etq">Este aparelho lembra-se da escolha</p>
      </div>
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
