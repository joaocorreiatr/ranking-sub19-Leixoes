// Acertar a foto antes de a colar: arrastar para mover, deslizar (ou pinça/roda) para aproximar.
// Guarda um quadrado de 480 px (a app principal e o Surface usam a mesma foto).
const LADO = 480;

export function carregarImagem(ficheiro) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(ficheiro);
    const img = new Image();
    img.onload = () => res({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Este ficheiro não é uma imagem que dê para abrir.')); };
    img.src = url;
  });
}

/**
 * Liga o recorte a um elemento quadrado `janela` com uma <img> lá dentro.
 * Devolve { exportar(), destruir(), definirZoom(z) }.
 */
export function ligarCorte(janela, img, aoMudarZoom) {
  const w = img.naturalWidth, h = img.naturalHeight;
  let V = janela.clientWidth;
  let zoom = 1, tx = 0, ty = 0;
  const escala = () => (V / Math.min(w, h)) * zoom;
  const limitar = () => {
    const s = escala();
    tx = Math.min(0, Math.max(V - w * s, tx));
    ty = Math.min(0, Math.max(V - h * s, ty));
  };
  const aplicar = () => {
    limitar();
    img.style.width = `${w * escala()}px`;
    img.style.height = `${h * escala()}px`;
    img.style.transform = `translate(${tx}px, ${ty}px)`;
  };
  // Começa centrado na horizontal e um pouco acima do meio (as caras costumam estar em cima).
  const s0 = escala();
  tx = (V - w * s0) / 2; ty = (V - h * s0) * 0.25;
  aplicar();

  const zoomEm = (novo, cx = V / 2, cy = V / 2) => {
    novo = Math.min(4, Math.max(1, novo));
    const s1 = escala();
    const px = (cx - tx) / s1, py = (cy - ty) / s1;
    zoom = novo;
    const s2 = escala();
    tx = cx - px * s2; ty = cy - py * s2;
    aplicar(); aoMudarZoom?.(zoom);
  };

  const toques = new Map();
  let ultimaDist = 0;
  const onDown = e => { janela.setPointerCapture(e.pointerId); toques.set(e.pointerId, { x: e.clientX, y: e.clientY }); ultimaDist = 0; };
  const onMove = e => {
    if (!toques.has(e.pointerId)) return;
    const ant = toques.get(e.pointerId);
    toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (toques.size === 1) { tx += e.clientX - ant.x; ty += e.clientY - ant.y; aplicar(); return; }
    const [a, b] = [...toques.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    if (ultimaDist) {
      const r = janela.getBoundingClientRect();
      zoomEm(zoom * (dist / ultimaDist), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    }
    ultimaDist = dist;
  };
  const onUp = e => { toques.delete(e.pointerId); ultimaDist = 0; };
  const onWheel = e => {
    e.preventDefault();
    const r = janela.getBoundingClientRect();
    zoomEm(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08), e.clientX - r.left, e.clientY - r.top);
  };
  const onKey = e => {
    const passo = 12;
    if (e.key === 'ArrowLeft') tx += passo; else if (e.key === 'ArrowRight') tx -= passo;
    else if (e.key === 'ArrowUp') ty += passo; else if (e.key === 'ArrowDown') ty -= passo;
    else if (e.key === '+' || e.key === '=') return zoomEm(zoom * 1.1);
    else if (e.key === '-') return zoomEm(zoom / 1.1);
    else return;
    e.preventDefault(); aplicar();
  };
  const onResize = () => { const r = janela.clientWidth / V; V = janela.clientWidth; tx *= r; ty *= r; aplicar(); };
  janela.addEventListener('pointerdown', onDown);
  janela.addEventListener('pointermove', onMove);
  janela.addEventListener('pointerup', onUp);
  janela.addEventListener('pointercancel', onUp);
  janela.addEventListener('wheel', onWheel, { passive: false });
  janela.addEventListener('keydown', onKey);
  addEventListener('resize', onResize);

  return {
    definirZoom: z => zoomEm(z),
    exportar() {
      const s = escala();
      const c = document.createElement('canvas'); c.width = c.height = LADO;
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, -tx / s, -ty / s, V / s, V / s, 0, 0, LADO, LADO);
      let out = c.toDataURL('image/webp', 0.84);
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', 0.86); // Safari
      return out;
    },
    destruir() {
      removeEventListener('resize', onResize);
    },
  };
}
