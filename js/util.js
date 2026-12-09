// Utilitários partilhados entre o ecrã e o modo treinador.

export const TZ = 'Europe/Lisbon';

const fmtDia = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const fmtHora = new Intl.DateTimeFormat('pt-PT', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });

export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/** Dia civil em Lisboa: "AAAA-MM-DD". */
export function dayKey(d = new Date()) { return fmtDia.format(new Date(d)); }
/** Mês civil em Lisboa: "AAAA-MM". */
export function monthKey(d = new Date()) { return dayKey(d).slice(0, 7); }
export function prevMonthKey(mk) {
  let [y, m] = mk.split('-').map(Number);
  m -= 1; if (m === 0) { m = 12; y -= 1; }
  return `${y}-${String(m).padStart(2, '0')}`;
}
export function nextMonthKey(mk) {
  let [y, m] = mk.split('-').map(Number);
  m += 1; if (m === 13) { m = 1; y += 1; }
  return `${y}-${String(m).padStart(2, '0')}`;
}
export function monthName(mk) { const [y, m] = mk.split('-').map(Number); return `${MESES[m - 1]} ${y}`; }
export function monthOnly(mk) { return MESES[Number(mk.split('-')[1]) - 1]; }
/** Intervalo UTC com folga de 3 h para cobrir o fuso; o filtro exato faz-se com monthKey(). */
export function monthRangeUTC(mk) {
  const [y, m] = mk.split('-').map(Number);
  return {
    from: new Date(Date.UTC(y, m - 1, 1) - 3 * 3600e3).toISOString(),
    to: new Date(Date.UTC(y, m, 1) + 3 * 3600e3).toISOString(),
  };
}
export function horaHM(d) { return fmtHora.format(new Date(d)); }

export function uuid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ESC[c]); }

export function iniciais(nome) {
  const p = String(nome || '?').trim().split(/\s+/);
  return ((p[0]?.[0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
}
/** Primeiro + último nome, para caber nos cartões. */
export function nomeCurto(nome) {
  const p = String(nome || '').trim().split(/\s+/);
  return p.length <= 2 ? p.join(' ') : `${p[0]} ${p[p.length - 1]}`;
}
/** Cor estável a partir do id, para os avatares sem foto. */
export function corAvatar(id) {
  let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 45% 38%)`;
}

export const sleep = ms => new Promise(r => setTimeout(r, ms));

export const reduzMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Curvas de animação (skill animate). */
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
export const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';

export function pts(n) { return `${n > 0 ? '+' : ''}${n}`; }

/** Curvas da casa (Scrolltide): chegada, pequeno "pop", mudança de estado. */
export const UX_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
export const UX_POP = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
export const UX_STATE = 'cubic-bezier(0.4, 0, 0.2, 1)';
