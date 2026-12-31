// Recuperar as fotos que ficaram guardadas NESTE browser antes de a app estar ligada à nuvem
// (modo demonstração: localStorage "rk-demo-db-…"). Nada é apagado: só se lê e se envia.
const ENVIADAS_KEY = 'rk-fotos-enviadas';

export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

function marca(foto) { // impressão digital curta da imagem, para não a voltar a propor depois de enviada
  let h = 5381;
  for (let i = 0; i < foto.length; i += 7) h = ((h << 5) + h + foto.charCodeAt(i)) >>> 0;
  return `${foto.length}-${h.toString(36)}`;
}
const enviadas = () => new Set(JSON.parse(localStorage.getItem(ENVIADAS_KEY) || '[]'));
export function marcarEnviada(foto) {
  const s = enviadas(); s.add(marca(foto));
  localStorage.setItem(ENVIADAS_KEY, JSON.stringify([...s]));
}

/** Fotos guardadas neste browser (versões dos dados de demonstração), sem repetidas.
 *  `ignorar`: a chave que a app está a usar agora (só em modo demonstração). */
export function fotosAntigas(ignorar = null) {
  const ja = enviadas(), vistas = new Set(), out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith('rk-demo-db') || k === ignorar) continue; // em demonstração, os dados em uso não contam
    let db; try { db = JSON.parse(localStorage.getItem(k)); } catch { continue; }
    for (const j of db?.jogadores || []) {
      if (!j?.foto || !String(j.foto).startsWith('data:image/')) continue;
      const m = marca(j.foto);
      if (vistas.has(m) || ja.has(m)) continue;
      vistas.add(m);
      out.push({ foto: j.foto, nome: j.nome || '', numero: j.numero ?? null, origem: 'este computador' });
    }
  }
  return out;
}

/** Jogador real mais provável para um nome: igual; senão primeiro + último nome; senão só um nome único. */
export function sugerir(nome, jogadores) {
  const n = norm(nome); if (!n) return null;
  const igual = jogadores.find(j => norm(j.nome) === n);
  if (igual) return igual.id;
  const p = n.split(' '), pu = `${p[0]} ${p[p.length - 1]}`;
  const pul = jogadores.filter(j => { const q = norm(j.nome).split(' '); return `${q[0]} ${q[q.length - 1]}` === pu; });
  if (pul.length === 1) return pul[0].id;
  if (p.length === 1) {
    const um = jogadores.filter(j => norm(j.nome).split(' ').includes(p[0]));
    if (um.length === 1) return um[0].id;
  }
  return null;
}
