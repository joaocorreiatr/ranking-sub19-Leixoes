// Cores dos coletes. `texto` é a cor de texto legível sobre `cor`.
export const CORES = [
  { id: 'laranja', nome: 'Laranja', cor: '#ff7a1a', texto: '#1c0d00' },
  { id: 'verde', nome: 'Verde', cor: '#22c55e', texto: '#03210e' },
  { id: 'azul', nome: 'Azul', cor: '#3b82f6', texto: '#ffffff' },
  { id: 'amarelo', nome: 'Amarelo', cor: '#facc15', texto: '#221a00' },
  { id: 'rosa', nome: 'Rosa', cor: '#ec4899', texto: '#ffffff' },
  { id: 'branco', nome: 'Sem colete', cor: '#eeeeee', texto: '#111111' },
];
export const COR_INDIVIDUAL = { id: null, nome: 'Individual', cor: '#e10a1e', texto: '#ffffff' };
export const corPorId = id => CORES.find(c => c.id === id) || COR_INDIVIDUAL;

// Lugar numa entrada: 1, 2, 3 ou 0 (empate).
export function rotuloLugar(l) {
  if (l === 0) return 'Empate';
  if (l === 1) return 'Venceu';
  return `${l}.º lugar`;
}
