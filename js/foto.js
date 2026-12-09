// Reduz uma foto a 256x256 (recorte central) e devolve um data URL leve.
export async function prepararFoto(ficheiro, lado = 256) {
  const url = URL.createObjectURL(ficheiro);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Imagem inválida')); i.src = url;
    });
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    // Recorte ligeiramente acima do centro: em fotos de corpo/rosto, a cara fica mais em cima.
    const sx = (img.naturalWidth - s) / 2;
    const sy = Math.max(0, (img.naturalHeight - s) * 0.3);
    const c = document.createElement('canvas'); c.width = c.height = lado;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, sx, sy, s, s, 0, 0, lado, lado);
    let out = c.toDataURL('image/webp', 0.82);
    if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', 0.85); // Safari
    return out;
  } finally { URL.revokeObjectURL(url); }
}

/** "10 - João Silva.jpg" → { numero: 10, nome: "João Silva" } */
export function nomeDoFicheiro(nomeFicheiro) {
  let base = nomeFicheiro.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
  let numero = null;
  const m = base.match(/^(\d{1,2})\s*[-–.]?\s+(.*)$/);
  if (m) { numero = Number(m[1]); base = m[2]; }
  base = base.replace(/\s*-\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return { numero, nome: base };
}
