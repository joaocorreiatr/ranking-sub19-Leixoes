// Sons curtos gerados com Web Audio (sem ficheiros). O browser só deixa tocar
// som depois de um primeiro toque no ecrã: chamar desbloquear() nesse toque.
let ctx;

export function desbloquear() {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
}

function nota(freq, t0, dur, { tipo = 'triangle', vol = 0.22 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

/** Apito curto + arpejo ascendente. */
export function somPontos() {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  nota(2100, t, 0.09, { tipo: 'square', vol: 0.06 });
  nota(2100, t + 0.11, 0.16, { tipo: 'square', vol: 0.06 });
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => nota(f, t + 0.32 + i * 0.075, 0.42));
}

/** Novo líder: arpejo mais longo e brilhante. */
export function somLider() {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => nota(f, t + i * 0.09, 0.6, { vol: 0.2 }));
  nota(1567.98, t + 0.42, 0.9, { tipo: 'sine', vol: 0.12 });
}
