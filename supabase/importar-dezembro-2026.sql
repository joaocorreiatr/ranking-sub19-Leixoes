-- ============================================================================
-- Importar o plantel e as pontuações de dezembro de 2026 (folha "Pontuações Treinos").
-- Correr no SQL Editor do Supabase DEPOIS do schema.sql. Pode correr-se mais de uma vez:
-- não duplica jogadores (pelo nome) nem os pontos (cada jogador tem um registo fixo).
-- A folha só tem o total do mês, por isso entra como um ajuste por jogador, a 1 de dezembro.
-- ============================================================================
with dados(nome, pontos) as (values
  ('Afonso Sousa', 12),
  ('Giovanni', 11),
  ('Filipe Fonseca', 3),
  ('David Lourenço', 18),
  ('Martim Barbosa', 20),
  ('Hugo Leite', 16.5),
  ('Duarte Fernandes', 23),
  ('Afonso Monteiro', 13),
  ('Diogo Moreira', 14),
  ('Duarte Pereira', 13),
  ('Martim Sousa', 23),
  ('Rodrigo Silva', 15),
  ('Martim Silva', 11),
  ('Salvador Silva', 18.5),
  ('Juninho Quenda', 10),
  ('Diego Porras', 13.5),
  ('Guilherme Correia', 16.5),
  ('Silvino Quenda', 15),
  ('Francisco Magalhães', 17),
  ('Dinis Marques', 16),
  ('Gustavo Pereira', 16),
  ('Santiago Fernandes', 14),
  ('Igor Pires', 18),
  ('João Curado', 13),
  ('Daniel da Costa', 16)
),
novos as (
  insert into jogadores (nome)
  select d.nome from dados d
  where not exists (select 1 from jogadores j where lower(j.nome) = lower(d.nome))
  returning id, nome
),
todos as (
  select j.id, j.nome from jogadores j join dados d on lower(d.nome) = lower(j.nome)
  union
  select id, nome from novos
)
insert into registos (id, criado_em, tipo, nome, entradas)
select md5('ini-2026-12-' || lower(t.nome))::uuid,
       timestamptz '2026-12-01 12:00:00+00',
       'ajuste',
       'Pontuação de dezembro (folha de cálculo)',
       jsonb_build_array(jsonb_build_object('j', t.id, 'p', d.pontos, 'l', null, 'c', null))
from todos t join dados d on lower(d.nome) = lower(t.nome)
where d.pontos <> 0
on conflict (id) do nothing;
