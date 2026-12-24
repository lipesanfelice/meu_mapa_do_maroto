-- Mapa da Casa: etiquetas dos cômodos e idade da presença.
-- Rode depois de 20261224130000_casa_compartilhada.sql.

-- ---- Etiquetas -------------------------------------------------------------
-- O segredo vai no QR code ou na NFC de cada cômodo. Fica legível para o dono,
-- que precisa poder imprimir de novo. Sozinho não abre nada: só vale para quem
-- já é membro da casa.

create table public.etiquetas (
  casa_id uuid not null references public.casas (id) on delete cascade,
  comodo_id text not null check (char_length(comodo_id) between 1 and 64),
  segredo text not null unique,
  primary key (casa_id, comodo_id)
);

revoke all on public.etiquetas from anon, authenticated;
grant select on public.etiquetas to authenticated;
alter table public.etiquetas enable row level security;
create policy "o dono ve as etiquetas" on public.etiquetas
  for select to authenticated using (privado.sou_dono(casa_id));

-- 122 bits sorteados em 22 letras: curto, para o QR ficar fácil de ler e o link
-- caber na etiqueta NFC mais barata.
create function privado.segredo_curto() returns text
language sql volatile set search_path = '' as $$
  select translate(encode(uuid_send(gen_random_uuid()), 'base64'), '+/=', '-_');
$$;

create function privado.comodo_existe(casa uuid, comodo text) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.plantas p, jsonb_array_elements(p.dados -> 'comodos') c
    where p.casa_id = casa and c ->> 'id' = comodo
  );
$$;

-- Cria as que faltam. As que já existem não mudam: podem estar na parede.
create function public.gerar_etiquetas(p_casa uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_dono(p_casa) then raise exception 'so_o_dono'; end if;
  insert into public.etiquetas (casa_id, comodo_id, segredo)
    select p_casa, c ->> 'id', privado.segredo_curto()
    from public.plantas p, jsonb_array_elements(p.dados -> 'comodos') c
    where p.casa_id = p_casa
    on conflict do nothing;
end $$;

create function public.trocar_etiqueta(p_casa uuid, p_comodo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_dono(p_casa) then raise exception 'so_o_dono'; end if;
  update public.etiquetas set segredo = privado.segredo_curto() where casa_id = p_casa and comodo_id = p_comodo;
end $$;

-- ---- Idade da presença -----------------------------------------------------
-- Só a última leitura, nunca uma lista. `visto_em` é a última notícia da pessoa;
-- `comodo_em`, a última do cômodo (o GPS confirma a casa, mas não o cômodo).

alter table public.presencas
  add column visto_em timestamptz,
  add column comodo_em timestamptz;
update public.presencas set
  visto_em = case when situacao <> 'desconhecida' then desde end,
  comodo_em = case when comodo_id is not null then desde end;
alter table public.presencas drop column desde;

-- A idade em segundos, contada pelo relógio do banco: o do aparelho pode estar errado.
create function public.visto_ha(p public.presencas) returns integer
language sql stable set search_path = '' as $$ select floor(extract(epoch from now() - p.visto_em))::integer $$;
create function public.comodo_ha(p public.presencas) returns integer
language sql stable set search_path = '' as $$ select floor(extract(epoch from now() - p.comodo_em))::integer $$;

-- A situação agora só muda por função, que confere o cômodo e a ordem das leituras.
revoke update on public.presencas from authenticated;
grant update (invisivel) on public.presencas to authenticated;

-- `ha`: quantos segundos atrás a leitura foi feita (ela pode ter esperado a internet).
-- `manter_comodo`: a leitura só sabe que a pessoa está em casa, não em qual cômodo.
create function privado.anotar_presenca(membro uuid, nova text, comodo text, manter_comodo boolean, ha integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  momento timestamptz := now() - make_interval(secs => least(greatest(coalesce(ha, 0), 0), 604800));
begin
  update public.presencas p set
    situacao = nova,
    comodo_id = case
      when nova <> 'em_casa' then null
      when comodo is null and manter_comodo and p.situacao = 'em_casa' then p.comodo_id
      else comodo end,
    comodo_em = case
      when nova <> 'em_casa' then null
      when comodo is not null then momento
      when manter_comodo and p.situacao = 'em_casa' then p.comodo_em end,
    visto_em = momento
  -- Uma leitura atrasada não passa por cima de uma mais nova, de outro aparelho.
  where p.membro_id = membro and (p.visto_em is null or p.visto_em <= momento);
end $$;

create function public.marcar_presenca(
  p_casa uuid, p_situacao text, p_comodo text default null, p_manter_comodo boolean default false, p_ha integer default 0
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := (select m.id from public.membros m where m.casa_id = p_casa and m.user_id = auth.uid());
begin
  if eu is null then raise exception 'sem_acesso'; end if;
  if p_situacao is null or p_situacao not in ('em_casa', 'fora') then raise exception 'situacao_invalida'; end if;
  if p_comodo is not null and not privado.comodo_existe(p_casa, p_comodo) then raise exception 'comodo_apagado'; end if;
  perform privado.anotar_presenca(eu, p_situacao, p_comodo, coalesce(p_manter_comodo, false), p_ha);
end $$;

-- Etiqueta errada, trocada ou de outra casa: a mesma resposta para as três.
create function public.marcar_por_etiqueta(p_segredo text, p_ha integer default 0)
returns table (casa_id uuid, comodo_id text)
language plpgsql security definer set search_path = '' as $$
declare
  achada record;
begin
  select e.casa_id, e.comodo_id, m.id as membro into achada
    from public.etiquetas e join public.membros m on m.casa_id = e.casa_id and m.user_id = auth.uid()
    where e.segredo = p_segredo;
  if achada is null then raise exception 'etiqueta_invalida'; end if;
  if not privado.comodo_existe(achada.casa_id, achada.comodo_id) then raise exception 'comodo_apagado'; end if;
  perform privado.anotar_presenca(achada.membro, 'em_casa', achada.comodo_id, false, p_ha);
  return query select achada.casa_id, achada.comodo_id;
end $$;

create or replace function privado.ao_mudar_presenca() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Ao reaparecer, o que é velho some: senão, "visto por último" contaria aos
  -- outros por onde a pessoa andou enquanto estava invisível.
  if old.invisivel and not new.invisivel then
    if new.visto_em is null or new.visto_em < now() - interval '30 minutes' then
      new.situacao := 'desconhecida';
      new.visto_em := null;
      new.comodo_id := null;
      new.comodo_em := null;
    elsif new.comodo_em < now() - interval '30 minutes' then
      new.comodo_id := null;
      new.comodo_em := null;
    end if;
  end if;
  -- Só avisa se os outros viam antes ou veem agora: quem está invisível anda
  -- pela casa sem gerar nem o aviso de que algo mudou.
  if new is distinct from old and (
    (not old.invisivel and old.situacao <> 'desconhecida') or (not new.invisivel and new.situacao <> 'desconhecida')
  ) then
    perform privado.avisar((select casa_id from public.membros where id = new.membro_id), 'presencas');
  end if;
  return new;
end $$;

-- ---- Permissões das funções ------------------------------------------------

revoke all on function
  public.gerar_etiquetas(uuid), public.trocar_etiqueta(uuid, text), public.visto_ha(public.presencas),
  public.comodo_ha(public.presencas), public.marcar_presenca(uuid, text, text, boolean, integer),
  public.marcar_por_etiqueta(text, integer), privado.segredo_curto(), privado.comodo_existe(uuid, text),
  privado.anotar_presenca(uuid, text, text, boolean, integer)
  from public, anon, authenticated;
grant execute on function
  public.gerar_etiquetas(uuid), public.trocar_etiqueta(uuid, text), public.visto_ha(public.presencas),
  public.comodo_ha(public.presencas), public.marcar_presenca(uuid, text, text, boolean, integer),
  public.marcar_por_etiqueta(text, integer)
  to authenticated;
