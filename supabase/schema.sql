-- ============================================================================
-- Ranking Sub-19 · Leixões SC — base de dados Supabase
-- Colar TUDO no "SQL Editor" do Supabase e carregar em "Run". Pode correr-se de novo.
--
-- Segurança:
--   • Qualquer pessoa com o link pode LER (decisão: "link secreto chega").
--   • ESCREVER só através das funções abaixo, que exigem treinador + PIN.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Tabelas ----------
create table if not exists public.jogadores (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null,
  numero     int,
  foto       text,                      -- imagem 256x256 em data URL (WebP/JPEG, ~15 KB)
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);

create table if not exists public.treinadores (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null,
  pin_hash   text not null,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);

-- Cada exercício ganho (ou ajuste manual) é um registo com a lista de quem pontuou.
-- entradas = [{ "j": id_jogador, "p": pontos, "l": lugar (1,2,3; 0=empate), "c": cor_equipa }]
create table if not exists public.registos (
  id           uuid primary key,           -- gerado no telemóvel (evita duplicados)
  criado_em    timestamptz not null default now(),
  treinador_id uuid references public.treinadores(id),
  tipo         text not null check (tipo in ('exercicio','ajuste')),
  nome         text,
  entradas     jsonb not null,
  anulado      boolean not null default false,
  anulado_em   timestamptz,
  anulado_por  uuid references public.treinadores(id)
);
create index if not exists registos_criado_em on public.registos (criado_em);

create table if not exists public.estado (      -- ex.: equipas atuais do treino
  chave         text primary key,
  valor         jsonb,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.exercicios (  -- memória dos nomes de exercícios usados
  nome     text primary key,
  pontos   int not null,
  usado_em timestamptz not null default now()
);

-- ---------- Leitura pública, escrita bloqueada ----------
alter table public.jogadores   enable row level security;
alter table public.treinadores enable row level security;
alter table public.registos    enable row level security;
alter table public.estado      enable row level security;
alter table public.exercicios  enable row level security;

drop policy if exists "ler" on public.jogadores;   create policy "ler" on public.jogadores  for select using (true);
drop policy if exists "ler" on public.registos;    create policy "ler" on public.registos   for select using (true);
drop policy if exists "ler" on public.estado;      create policy "ler" on public.estado     for select using (true);
drop policy if exists "ler" on public.exercicios;  create policy "ler" on public.exercicios for select using (true);
-- treinadores: sem política => ninguém lê diretamente (os PIN ficam protegidos).

-- ---------- Funções ----------
create or replace function public._verificar_pin(p_t uuid, p_pin text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from treinadores where id = p_t and ativo and pin_hash = crypt(p_pin, pin_hash)) then
    perform pg_sleep(0.6);                           -- trava tentativas em série
    raise exception 'PIN inválido' using errcode = '28P01';
  end if;
end $$;
revoke all on function public._verificar_pin(uuid, text) from public, anon, authenticated;

create or replace function public.listar_treinadores()
returns table (id uuid, nome text) language sql security definer set search_path = public as $$
  select id, nome from treinadores where ativo order by nome;
$$;

create or replace function public.criar_primeiro_treinador(p_nome text, p_pin text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare v uuid;
begin
  if exists (select 1 from treinadores) then raise exception 'Já existe um treinador.'; end if;
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'O PIN tem de ter 4 a 6 números.'; end if;
  insert into treinadores (nome, pin_hash) values (p_nome, crypt(p_pin, gen_salt('bf'))) returning id into v;
  return v;
end $$;

create or replace function public.login_treinador(p_t uuid, p_pin text)
returns boolean language plpgsql security definer set search_path = public as $$
begin perform _verificar_pin(p_t, p_pin); return true; end $$;

create or replace function public.criar_treinador(p_t uuid, p_pin text, p_nome text, p_novo_pin text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare v uuid;
begin
  perform _verificar_pin(p_t, p_pin);
  if p_novo_pin !~ '^[0-9]{4,6}$' then raise exception 'O PIN tem de ter 4 a 6 números.'; end if;
  insert into treinadores (nome, pin_hash) values (p_nome, crypt(p_novo_pin, gen_salt('bf'))) returning id into v;
  return v;
end $$;

create or replace function public.registar(
  p_t uuid, p_pin text, p_id uuid, p_tipo text, p_nome text, p_entradas jsonb, p_criado_em timestamptz default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_quando timestamptz;
begin
  perform _verificar_pin(p_t, p_pin);
  if jsonb_typeof(p_entradas) <> 'array' or jsonb_array_length(p_entradas) = 0 then
    raise exception 'Registo sem jogadores.';
  end if;
  -- Hora do telemóvel (registos feitos sem rede), limitada às últimas 6 horas.
  v_quando := greatest(now() - interval '6 hours', least(now(), coalesce(p_criado_em, now())));
  insert into registos (id, criado_em, treinador_id, tipo, nome, entradas)
  values (p_id, v_quando, p_t, p_tipo, nullif(trim(p_nome), ''), p_entradas)
  on conflict (id) do nothing;
  if p_tipo = 'exercicio' and nullif(trim(p_nome), '') is not null then
    insert into exercicios (nome, pontos, usado_em)
    values (trim(p_nome), (select max((e->>'p')::int) from jsonb_array_elements(p_entradas) e), now())
    on conflict (nome) do update set pontos = excluded.pontos, usado_em = now();
  end if;
end $$;

create or replace function public.anular(p_t uuid, p_pin text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _verificar_pin(p_t, p_pin);
  update registos set anulado = true, anulado_em = now(), anulado_por = p_t where id = p_id and not anulado;
end $$;

create or replace function public.set_estado(p_t uuid, p_pin text, p_chave text, p_valor jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _verificar_pin(p_t, p_pin);
  insert into estado (chave, valor, atualizado_em) values (p_chave, p_valor, now())
  on conflict (chave) do update set valor = excluded.valor, atualizado_em = now();
end $$;

create or replace function public.guardar_jogador(
  p_t uuid, p_pin text, p_id uuid, p_nome text, p_numero int, p_foto text, p_ativo boolean)
returns public.jogadores language plpgsql security definer set search_path = public as $$
declare v public.jogadores;
begin
  perform _verificar_pin(p_t, p_pin);
  if coalesce(trim(p_nome), '') = '' then raise exception 'O nome não pode ficar vazio.'; end if;
  if p_id is null then
    insert into jogadores (nome, numero, foto, ativo) values (trim(p_nome), p_numero, p_foto, coalesce(p_ativo, true))
    returning * into v;
  else
    update jogadores set nome = trim(p_nome), numero = p_numero, foto = p_foto, ativo = coalesce(p_ativo, true)
    where id = p_id returning * into v;
  end if;
  return v;
end $$;

create or replace function public.eliminar_jogador(p_t uuid, p_pin text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _verificar_pin(p_t, p_pin);
  delete from jogadores where id = p_id;
  -- Os registos antigos ficam (auditoria); as entradas deste jogador deixam de contar no ranking.
end $$;

create or replace function public.alterar_pin(p_t uuid, p_pin text, p_novo_pin text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  perform _verificar_pin(p_t, p_pin);
  if p_novo_pin !~ '^[0-9]{4,6}$' then raise exception 'O PIN tem de ter 4 a 6 números.'; end if;
  update treinadores set pin_hash = crypt(p_novo_pin, gen_salt('bf')) where id = p_t;
end $$;

create or replace function public.remover_treinador(p_t uuid, p_pin text, p_alvo uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _verificar_pin(p_t, p_pin);
  if p_alvo = p_t then raise exception 'Não podes remover-te a ti próprio.'; end if;
  if (select count(*) from treinadores where ativo) <= 1 then raise exception 'Tem de ficar pelo menos um treinador.'; end if;
  update treinadores set ativo = false where id = p_alvo; -- desativado (os registos dele mantêm o nome)
end $$;

-- Recuperação (só no SQL Editor do Supabase, se ninguém souber o PIN):
--   update treinadores set pin_hash = extensions.crypt('1234', extensions.gen_salt('bf')) where nome = 'NOME';

-- ---------- Permissões explícitas ----------
-- Os projetos Supabase recentes não dão permissões automáticas a tabelas criadas por SQL.
-- Leitura pública (com RLS) só nestas quatro tabelas; treinadores fica fechada.
grant usage on schema public to anon, authenticated;
grant select on public.jogadores, public.registos, public.estado, public.exercicios to anon, authenticated;
revoke all on public.treinadores from anon, authenticated;
revoke insert, update, delete, truncate on public.jogadores, public.registos, public.estado, public.exercicios from anon, authenticated;
grant execute on function
  public.listar_treinadores(), public.criar_primeiro_treinador(text, text), public.login_treinador(uuid, text),
  public.criar_treinador(uuid, text, text, text), public.registar(uuid, text, uuid, text, text, jsonb, timestamptz),
  public.anular(uuid, text, uuid), public.set_estado(uuid, text, text, jsonb),
  public.guardar_jogador(uuid, text, uuid, text, int, text, boolean), public.eliminar_jogador(uuid, text, uuid),
  public.alterar_pin(uuid, text, text), public.remover_treinador(uuid, text, uuid)
  to anon, authenticated;
revoke all on function public._verificar_pin(uuid, text) from public, anon, authenticated;

-- ---------- Tempo real ----------
do $$
declare t text;
begin
  foreach t in array array['registos','jogadores','estado'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
