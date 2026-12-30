// Plantel e pontuações reais, vindos da folha "Pontuações Treinos" (dezembro de 2026).
// Usados para arrancar o modo demonstração e no script supabase/importar-dezembro-2026.sql.
// Os pontos de dezembro entram como um "ajuste" por jogador (a folha só tem o total do mês).
export const MES_IMPORTADO = '2026-12';
export const ORIGEM = 'Pontuação de dezembro (folha de cálculo)';

export const PLANTEL = [
  ['Afonso Sousa', 12],
  ['Giovanni', 11],
  ['Filipe Fonseca', 3],
  ['David Lourenço', 18],
  ['Martim Barbosa', 20],
  ['Hugo Leite', 16.5],
  ['Duarte Fernandes', 23],
  ['Afonso Monteiro', 13],
  ['Diogo Moreira', 14],
  ['Duarte Pereira', 13],
  ['Martim Sousa', 23],
  ['Rodrigo Silva', 15],
  ['Martim Silva', 11],
  ['Salvador Silva', 18.5],
  ['Juninho Quenda', 10],
  ['Diego Porras', 13.5],
  ['Guilherme Correia', 16.5],
  ['Silvino Quenda', 15],
  ['Francisco Magalhães', 17],
  ['Dinis Marques', 16],
  ['Gustavo Pereira', 16],
  ['Santiago Fernandes', 14],
  ['Igor Pires', 18],
  ['João Curado', 13],
  ['Daniel da Costa', 16],
].map(([nome, pontos], i) => ({ id: `jog-${String(i + 1).padStart(2, '0')}`, nome, pontos }));
