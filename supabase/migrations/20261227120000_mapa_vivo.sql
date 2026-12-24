-- Mapa da Casa: a cidade do céu e os animais da casa.
--
-- Rode depois de 20261226120000_correio.sql. Como no correio, nenhuma tabela
-- daqui é lida ou escrita direto pelo app: tudo passa pelas funções abaixo.

-- ---- Tabelas ---------------------------------------------------------------

-- A cidade, para o céu do mapa. Uma casa decimal dá uns 11 km: nunca o endereço.
create table public.ceus (
  casa_id uuid primary key references public.casas (id) on delete cascade,
  cidade text not null check (char_length(btrim(cidade)) between 1 and 80),
  latitude numeric(4, 1) not null check (latitude between -90 and 90),
  longitude numeric(4, 1) not null check (longitude between -180 and 180)
);

-- Enfeites do mapa. Não há aqui quem pôs o animal em um cômodo: contaria o que
-- fez alguém que está invisível.
create table public.animais (
  id uuid primary key,
  casa_id uuid not null references public.casas (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 16),
  especie text not null check (especie in ('gato', 'cachorro', 'coelho', 'passaro', 'tartaruga', 'roedor')),
  tinta text not null check (tinta in ('sepia', 'lacre', 'azinhavre', 'anil', 'ocre', 'amora')),
  -- null: passeia sozinho, e cada aparelho calcula por onde. Senão, posto à mão.
  comodo_id text check (char_length(comodo_id) between 1 and 64),
  posto_em timestamptz,
  criado_em timestamptz not null default now(),
  check ((comodo_id is null) = (posto_em is null))
);
create index animais_por_casa on public.animais (casa_id);

revoke all on public.ceus, public.animais from anon, authenticated;
alter table public.ceus enable row level security;
alter table public.animais enable row level security;

-- ---- Ler -------------------------------------------------------------------

create function public.ler_enfeites(p_casa uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.sou_membro(p_casa) then raise exception 'sem_acesso'; end if;
  return jsonb_build_object(
    'cidade', (
      select jsonb_build_object('nome', c.cidade, 'latitude', c.latitude, 'longitude', c.longitude)
      from public.ceus c where c.casa_id = p_casa
    ),
    'animais', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'nome', a.nome, 'especie', a.especie, 'tinta', a.tinta, 'comodo_id', a.comodo_id,
        'posto_ha', floor(extract(epoch from now() - a.posto_em))
      ) order by a.criado_em, a.id)
      from public.animais a where a.casa_id = p_casa
    ), '[]')
  );
end $$;

-- ---- Céu: só quem cuida da casa --------------------------------------------

-- Sem cidade, apaga: o céu volta a seguir só o relógio do aparelho.
create function public.mudar_cidade(p_casa uuid, p_cidade text, p_latitude numeric, p_longitude numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_dono(p_casa) then raise exception 'so_o_dono'; end if;
  if p_cidade is null then
    delete from public.ceus where casa_id = p_casa;
  else
    if char_length(btrim(p_cidade)) not between 1 and 80 or p_latitude is null or p_longitude is null
       or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then
      raise exception 'cidade_invalida';
    end if;
    insert into public.ceus (casa_id, cidade, latitude, longitude)
      values (p_casa, btrim(p_cidade), round(p_latitude, 1), round(p_longitude, 1))
      on conflict (casa_id) do update
        set cidade = excluded.cidade, latitude = excluded.latitude, longitude = excluded.longitude;
  end if;
  perform privado.avisar(p_casa, 'enfeites');
end $$;

-- ---- Animais: qualquer morador ---------------------------------------------

-- Cria ou muda. O app sorteia o id: repetir o pedido não cria outro.
create function public.guardar_animal(p_id uuid, p_casa uuid, p_nome text, p_especie text, p_tinta text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_membro(p_casa) then raise exception 'sem_acesso'; end if;
  if p_nome is null or char_length(btrim(p_nome)) not between 1 and 16 then raise exception 'texto_invalido'; end if;
  perform privado.um_por_vez(p_casa);
  update public.animais set nome = btrim(p_nome), especie = p_especie, tinta = p_tinta
    where id = p_id and casa_id = p_casa;
  if not found then
    if (select count(*) from public.animais where casa_id = p_casa) >= 8 then raise exception 'animais_demais'; end if;
    insert into public.animais (id, casa_id, nome, especie, tinta) values (p_id, p_casa, btrim(p_nome), p_especie, p_tinta);
  end if;
  perform privado.avisar(p_casa, 'enfeites');
end $$;

-- Põe em um cômodo, ou deixa passear (null).
create function public.por_animal(p_id uuid, p_comodo text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  casa uuid := (select a.casa_id from public.animais a where a.id = p_id);
begin
  -- Animal que não existe e animal de outra casa dão a mesma resposta.
  if casa is null or not privado.sou_membro(casa) then raise exception 'animal_sumiu'; end if;
  if p_comodo is not null and not privado.comodo_existe(casa, p_comodo) then raise exception 'comodo_apagado'; end if;
  update public.animais set comodo_id = p_comodo, posto_em = case when p_comodo is not null then now() end where id = p_id;
  perform privado.avisar(casa, 'enfeites');
end $$;

create function public.tirar_animal(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  casa uuid := (select a.casa_id from public.animais a where a.id = p_id);
begin
  if casa is null or not privado.sou_membro(casa) then raise exception 'animal_sumiu'; end if;
  delete from public.animais where id = p_id;
  perform privado.avisar(casa, 'enfeites');
end $$;

revoke all on function
  public.ler_enfeites(uuid), public.mudar_cidade(uuid, text, numeric, numeric),
  public.guardar_animal(uuid, uuid, text, text, text), public.por_animal(uuid, text), public.tirar_animal(uuid)
  from public, anon, authenticated;
grant execute on function
  public.ler_enfeites(uuid), public.mudar_cidade(uuid, text, numeric, numeric),
  public.guardar_animal(uuid, uuid, text, text, text), public.por_animal(uuid, text), public.tirar_animal(uuid)
  to authenticated;
