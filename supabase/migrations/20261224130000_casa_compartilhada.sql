-- Mapa da Casa: casas compartilhadas, convites e presenças.
--
-- Regra de ouro: quem não é membro de uma casa não lê nada dela. Toda leitura
-- passa pelas políticas de RLS deste arquivo; o tempo real só avisa "mudou",
-- sem conteúdo, e cada aparelho lê de novo por aqui.

create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

-- ---- Tabelas ---------------------------------------------------------------

create table public.casas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(btrim(nome)) between 1 and 40),
  criada_em timestamptz not null default now()
);

create table public.plantas (
  casa_id uuid primary key references public.casas (id) on delete cascade,
  dados jsonb not null check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) < 1000000),
  versao integer not null default 1,
  atualizada_em timestamptz not null default now()
);

create table public.membros (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  papel text not null default 'morador' check (papel in ('dono', 'morador')),
  nome text not null check (char_length(btrim(nome)) between 1 and 24),
  tinta text not null check (tinta in ('sepia', 'lacre', 'azinhavre', 'anil', 'ocre', 'amora')),
  pegada text not null check (pegada in ('pe', 'bota', 'tenis', 'salto', 'pata', 'ave')),
  entrou_em timestamptz not null default now(),
  unique (casa_id, user_id)
);
create index membros_por_usuario on public.membros (user_id);
create unique index um_dono_por_casa on public.membros (casa_id) where papel = 'dono';

-- Uma linha por membro, criada junto com ele. Sem histórico.
create table public.presencas (
  membro_id uuid primary key references public.membros (id) on delete cascade,
  situacao text not null default 'desconhecida' check (situacao in ('em_casa', 'fora', 'desconhecida')),
  comodo_id text check (char_length(comodo_id) <= 64),
  invisivel boolean not null default false,
  desde timestamptz not null default now(),
  check (comodo_id is null or situacao = 'em_casa')
);

create table public.convites (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  -- Só o resumo do segredo: nem quem lê o banco consegue remontar o link.
  resumo bytea not null unique,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null
);
create index convites_por_casa on public.convites (casa_id);

-- ---- Quem é quem -----------------------------------------------------------
-- SECURITY DEFINER para as políticas poderem consultar `membros` sem depender
-- da política de `membros` (que entraria em laço).

create function privado.sou_membro(casa uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m where m.casa_id = casa and m.user_id = (select auth.uid()));
$$;

create function privado.sou_dono(casa uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membros m where m.casa_id = casa and m.user_id = (select auth.uid()) and m.papel = 'dono'
  );
$$;

create function privado.sou_eu(membro uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m where m.id = membro and m.user_id = (select auth.uid()));
$$;

create function privado.mora_comigo(membro uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membros dele join public.membros meu on meu.casa_id = dele.casa_id
    where dele.id = membro and meu.user_id = (select auth.uid())
  );
$$;

-- "casa:<uuid>" → uuid; null para qualquer outro nome de canal.
create function privado.casa_do_canal(canal text) returns uuid
language sql immutable set search_path = '' as $$
  select case when canal ~ '^casa:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then substr(canal, 6)::uuid end;
$$;

-- ---- Permissões ------------------------------------------------------------
-- Primeiro tira tudo, porque projetos antigos do Supabase dão acesso total por
-- padrão; depois concede só o necessário. Visitante sem login (anon): nada.

revoke all on public.casas, public.plantas, public.membros, public.presencas, public.convites from anon, authenticated;

grant select on public.casas, public.plantas, public.membros, public.presencas to authenticated;
grant select (id, casa_id, criado_em, expira_em) on public.convites to authenticated;
grant update (dados) on public.plantas to authenticated;
grant update (nome, tinta, pegada) on public.membros to authenticated;
grant delete on public.membros, public.convites to authenticated;
grant update (situacao, comodo_id, invisivel) on public.presencas to authenticated;

alter table public.casas enable row level security;
alter table public.plantas enable row level security;
alter table public.membros enable row level security;
alter table public.presencas enable row level security;
alter table public.convites enable row level security;

create policy "membros veem a casa" on public.casas
  for select to authenticated using (privado.sou_membro(id));

create policy "membros veem a planta" on public.plantas
  for select to authenticated using (privado.sou_membro(casa_id));
create policy "o dono desenha a planta" on public.plantas
  for update to authenticated using (privado.sou_dono(casa_id)) with check (privado.sou_dono(casa_id));

create policy "membros se veem" on public.membros
  for select to authenticated using (privado.sou_membro(casa_id));
create policy "cada um muda o proprio perfil" on public.membros
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "cada um sai quando quiser e o dono remove" on public.membros
  for delete to authenticated using (user_id = (select auth.uid()) or privado.sou_dono(casa_id));

-- Invisível e "desconhecida" são iguais para os outros: nos dois casos não vem
-- linha nenhuma. Assim, nem a escolha de ficar invisível aparece.
create policy "presenca: a propria, ou a de quem se mostra" on public.presencas
  for select to authenticated using (
    privado.sou_eu(membro_id)
    or (not invisivel and situacao <> 'desconhecida' and privado.mora_comigo(membro_id))
  );
create policy "cada um diz onde esta" on public.presencas
  for update to authenticated using (privado.sou_eu(membro_id)) with check (privado.sou_eu(membro_id));

create policy "o dono ve os convites" on public.convites
  for select to authenticated using (privado.sou_dono(casa_id));
create policy "o dono cancela convites" on public.convites
  for delete to authenticated using (privado.sou_dono(casa_id));

-- ---- O que o app pode pedir ------------------------------------------------

create function public.criar_casa(
  p_id uuid, p_nome text, p_planta jsonb, p_morador text, p_tinta text, p_pegada text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
begin
  if eu is null then raise exception 'sem_login'; end if;
  -- O mesmo pedido repetido (rede que caiu na resposta) não cria outra casa.
  if privado.sou_dono(p_id) then return p_id; end if;
  if (select count(*) from public.membros where user_id = eu) >= 20 then raise exception 'casas_demais'; end if;
  insert into public.casas (id, nome) values (p_id, btrim(p_nome));
  insert into public.plantas (casa_id, dados) values (p_id, p_planta);
  insert into public.membros (casa_id, user_id, papel, nome, tinta, pegada)
    values (p_id, eu, 'dono', btrim(p_morador), p_tinta, p_pegada);
  return p_id;
end $$;

-- Devolve o segredo do link, que não fica guardado em lugar nenhum.
create function public.criar_convite(p_casa uuid, p_horas integer) returns text
language plpgsql security definer set search_path = '' as $$
declare
  segredo text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not privado.sou_dono(p_casa) then raise exception 'so_o_dono'; end if;
  if p_horas is null or p_horas not between 1 and 168 then raise exception 'prazo_invalido'; end if;
  delete from public.convites where casa_id = p_casa and expira_em <= now();
  insert into public.convites (casa_id, resumo, expira_em)
    values (p_casa, sha256(convert_to(segredo, 'UTF8')), now() + make_interval(hours => p_horas));
  return segredo;
end $$;

-- Nenhuma linha: convite errado, cancelado ou vencido. Não diz qual dos três.
create function public.ver_convite(p_segredo text)
returns table (casa_id uuid, casa_nome text, dono_nome text, expira_em timestamptz, ja_moro boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.nome, d.nome, v.expira_em, privado.sou_membro(c.id)
  from public.convites v
  join public.casas c on c.id = v.casa_id
  left join public.membros d on d.casa_id = c.id and d.papel = 'dono'
  where v.resumo = sha256(convert_to(p_segredo, 'UTF8')) and v.expira_em > now() and (select auth.uid()) is not null;
$$;

create function public.aceitar_convite(p_segredo text, p_nome text, p_tinta text, p_pegada text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  casa uuid;
begin
  if eu is null then raise exception 'sem_login'; end if;
  select v.casa_id into casa from public.convites v
    where v.resumo = sha256(convert_to(p_segredo, 'UTF8')) and v.expira_em > now();
  if casa is null then raise exception 'convite_invalido'; end if;
  if privado.sou_membro(casa) then return casa; end if;
  -- Trava a casa para duas entradas ao mesmo tempo não passarem do limite.
  perform 1 from public.casas where id = casa for update;
  if (select count(*) from public.membros m where m.casa_id = casa) >= 30 then raise exception 'casa_cheia'; end if;
  insert into public.membros (casa_id, user_id, nome, tinta, pegada)
    values (casa, eu, btrim(p_nome), p_tinta, p_pegada)
    on conflict on constraint membros_casa_id_user_id_key do nothing;
  return casa;
end $$;

revoke all on function
  public.criar_casa(uuid, text, jsonb, text, text, text), public.criar_convite(uuid, integer),
  public.ver_convite(text), public.aceitar_convite(text, text, text, text)
  from public, anon, authenticated;
grant execute on function
  public.criar_casa(uuid, text, jsonb, text, text, text), public.criar_convite(uuid, integer),
  public.ver_convite(text), public.aceitar_convite(text, text, text, text)
  to authenticated;

-- ---- O que o banco faz sozinho ---------------------------------------------

-- Aviso no canal privado da casa. Vai só o assunto, nunca o conteúdo.
create function privado.avisar(casa uuid, assunto text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, assunto, 'casa:' || casa, true);
end $$;

create function privado.ao_mudar_planta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.versao := old.versao + 1;
  new.atualizada_em := now();
  perform privado.avisar(new.casa_id, 'planta');
  return new;
end $$;
create trigger ao_mudar_planta before update on public.plantas
  for each row execute function privado.ao_mudar_planta();

create function privado.ao_entrar_ou_mudar_membro() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then insert into public.presencas (membro_id) values (new.id); end if;
  perform privado.avisar(new.casa_id, 'membros');
  return null;
end $$;
create trigger ao_entrar_ou_mudar_membro after insert or update on public.membros
  for each row execute function privado.ao_entrar_ou_mudar_membro();

-- Vale para quem sai, para quem é removido e para conta apagada: a casa nunca
-- fica sem dono, e a que ficou sem ninguém é apagada com a planta.
create function privado.ao_sair_membro() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  herdeiro uuid;
begin
  perform 1 from public.casas where id = old.casa_id for update;
  if not found then return null; end if;
  if old.papel = 'dono' then
    select id into herdeiro from public.membros where casa_id = old.casa_id order by entrou_em, id limit 1;
    if herdeiro is null then
      delete from public.casas where id = old.casa_id;
      return null;
    end if;
    update public.membros set papel = 'dono' where id = herdeiro;
  end if;
  -- Quem foi removido não pode voltar por um link que ainda valia.
  if old.papel = 'dono' or old.user_id is distinct from auth.uid() then
    delete from public.convites where casa_id = old.casa_id;
  end if;
  perform privado.avisar(old.casa_id, 'membros');
  return null;
end $$;
create trigger ao_sair_membro after delete on public.membros
  for each row execute function privado.ao_sair_membro();

create function privado.ao_mudar_presenca() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.situacao is distinct from old.situacao or new.comodo_id is distinct from old.comodo_id
     or new.invisivel is distinct from old.invisivel then
    -- Ao reaparecer, "desde" recomeça: não conta há quanto tempo estava lá escondido.
    new.desde := now();
    -- Só avisa se os outros viam antes ou veem agora: quem está invisível anda
    -- pela casa sem gerar nem o aviso de que algo mudou.
    if (not old.invisivel and old.situacao <> 'desconhecida') or (not new.invisivel and new.situacao <> 'desconhecida') then
      perform privado.avisar((select casa_id from public.membros where id = new.membro_id), 'presencas');
    end if;
  end if;
  return new;
end $$;
create trigger ao_mudar_presenca before update on public.presencas
  for each row execute function privado.ao_mudar_presenca();

revoke all on all functions in schema privado from public, anon, authenticated;
grant execute on function
  privado.sou_membro(uuid), privado.sou_dono(uuid), privado.sou_eu(uuid), privado.mora_comigo(uuid),
  privado.casa_do_canal(text)
  to authenticated;

-- ---- Tempo real ------------------------------------------------------------
-- Só membros escutam o canal da casa. Sem política de INSERT, ninguém consegue
-- mandar mensagem pelo app: só o banco avisa.

create policy "membros escutam a casa" on realtime.messages
  for select to authenticated using (
    realtime.messages.extension = 'broadcast'
    and privado.sou_membro(privado.casa_do_canal((select realtime.topic())))
  );
