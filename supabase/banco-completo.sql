-- Mapa da Casa: o banco inteiro, para um projeto NOVO do Supabase.
-- Copie tudo, cole no SQL Editor e toque em Run, uma vez só.
-- Já tinha rodado algum arquivo da pasta migrations? Então não use este.
-- Feito por scripts/juntar-sql.mjs: não mude aqui.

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

-- Mapa da Casa: corujas (recados), sino da casa, selos nos cômodos e notificações.
-- Rode depois de 20261225120000_presenca_e_etiquetas.sql.
--
-- Nenhuma destas tabelas é lida direto pelo app: tudo passa por função, porque o
-- que cada um pode ver depende da linha. Quem está invisível não aparece como
-- autor de sino nem de selo, e a leitura de uma coruja só é contada a quem a
-- mandou depois que a pessoa volta a se mostrar.

-- ---- Tabelas ---------------------------------------------------------------

-- Só quem mandou e quem recebeu. Some depois de 7 dias.
create table public.recados (
  id uuid primary key,
  casa_id uuid not null references public.casas (id) on delete cascade,
  de uuid not null references public.membros (id) on delete cascade,
  para uuid not null references public.membros (id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 140),
  enviado_em timestamptz not null default now(),
  -- O que quem mandou vê. Com a pessoa invisível, ficam vazios.
  entregue_em timestamptz,
  lido_em timestamptz,
  -- O que só quem recebeu sabe.
  aberto boolean not null default false,
  -- Vai dentro da notificação, para o aparelho confirmar a entrega com o app fechado.
  recibo uuid not null unique default gen_random_uuid(),
  notificado boolean not null default false,
  check (de <> para)
);
create index recados_recebidos on public.recados (para, enviado_em);
create index recados_enviados on public.recados (de, enviado_em);
create index recados_por_casa on public.recados (casa_id, enviado_em);

-- O sino toca para todos. Some depois de 24 horas.
create table public.avisos (
  id uuid primary key,
  casa_id uuid not null references public.casas (id) on delete cascade,
  de uuid not null references public.membros (id) on delete cascade,
  -- Tocado por alguém que estava invisível: o nome nunca aparece.
  anonimo boolean not null,
  texto text not null check (char_length(btrim(texto)) between 1 and 80),
  tocado_em timestamptz not null default now(),
  notificado boolean not null default false
);
create index avisos_por_casa on public.avisos (casa_id, tocado_em);
create index avisos_por_autor on public.avisos (de, tocado_em);

-- No máximo um selo por cômodo. Sem histórico.
create table public.selos (
  casa_id uuid not null references public.casas (id) on delete cascade,
  comodo_id text not null check (char_length(comodo_id) between 1 and 64),
  tipo text not null check (tipo in ('dormindo', 'reuniao', 'nao_perturbe')),
  de uuid not null references public.membros (id) on delete cascade,
  anonimo boolean not null,
  expira_em timestamptz not null,
  primary key (casa_id, comodo_id)
);
create index selos_por_autor on public.selos (de);

-- Os aparelhos em que a pessoa ligou as notificações. O endereço é um segredo:
-- quem o tem consegue mandar notificações para lá. Só aceita os serviços dos
-- navegadores, para ninguém fazer o servidor chamar um endereço qualquer.
create table public.aparelhos (
  endereco text primary key check (
    char_length(endereco) <= 1000
    and endereco ~ '^https://([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/'
  ),
  user_id uuid not null references auth.users (id) on delete cascade,
  chave text not null check (chave ~ '^[A-Za-z0-9_-]{80,100}$'),
  segredo text not null check (segredo ~ '^[A-Za-z0-9_-]{16,40}$'),
  quer_coruja boolean not null default true,
  quer_sino boolean not null default true,
  silencio_ate timestamptz,
  visto_em timestamptz not null default now()
);
create index aparelhos_por_pessoa on public.aparelhos (user_id);

-- As chaves com que o servidor assina as notificações. A função "avisar" cria o
-- par na primeira vez, para ninguém precisar copiar segredos à mão.
create table public.chaves_de_aviso (
  unica boolean primary key default true check (unica),
  publica text not null,
  privada text not null
);

revoke all on public.recados, public.avisos, public.selos, public.aparelhos, public.chaves_de_aviso from anon, authenticated;
alter table public.recados enable row level security;
alter table public.avisos enable row level security;
alter table public.selos enable row level security;
alter table public.aparelhos enable row level security;
alter table public.chaves_de_aviso enable row level security;
grant select, insert on public.chaves_de_aviso to service_role;

-- ---- Peças -----------------------------------------------------------------

create function privado.eu_em(casa uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.membros m where m.casa_id = casa and m.user_id = (select auth.uid());
$$;

create function privado.esta_invisivel(membro uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.invisivel from public.presencas p where p.membro_id = membro), true);
$$;

-- Dois pedidos da mesma pessoa ao mesmo tempo não passam juntos pelo limite.
create function privado.um_por_vez(chave uuid) returns void
language sql volatile set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended(chave::text, 7));
$$;

create function privado.varrer(casa uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.recados where casa_id = casa and enviado_em < now() - interval '7 days';
  delete from public.avisos where casa_id = casa and tocado_em < now() - interval '24 hours';
  delete from public.selos where casa_id = casa and expira_em <= now();
end $$;

-- "membro:<uuid>": o canal de uma pessoa só. Uma coruja não pode avisar a casa
-- inteira de que alguém escreveu a alguém.
create function privado.membro_do_canal(canal text) returns uuid
language sql immutable set search_path = '' as $$
  select case when canal ~ '^membro:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then substr(canal, 8)::uuid end;
$$;

create function privado.avisar_membro(membro uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, 'correio', 'membro:' || membro, true);
end $$;

create policy "cada um escuta o seu correio" on realtime.messages
  for select to authenticated using (
    realtime.messages.extension = 'broadcast'
    and privado.sou_eu(privado.membro_do_canal((select realtime.topic())))
  );

-- ---- Corujas ---------------------------------------------------------------

-- O app sorteia o id: repetir o pedido, quando só a resposta se perdeu, não manda outra.
create function public.mandar_coruja(p_id uuid, p_para uuid, p_texto text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  casa uuid;
  eu uuid;
  recado text := btrim(p_texto);
begin
  select m.casa_id, privado.eu_em(m.casa_id) into casa, eu from public.membros m where m.id = p_para;
  if eu is null then raise exception 'sem_acesso'; end if;
  if eu = p_para then raise exception 'coruja_para_si'; end if;
  if recado is null or char_length(recado) not between 1 and 140 then raise exception 'texto_invalido'; end if;
  perform privado.um_por_vez(eu);
  if exists (select 1 from public.recados r where r.id = p_id and r.de = eu) then return; end if;
  if (select count(*) from public.recados r where r.de = eu and r.para = p_para and r.enviado_em > now() - interval '1 minute') >= 5
     or (select count(*) from public.recados r where r.de = eu and r.enviado_em > now() - interval '1 hour') >= 60 then
    raise exception 'coruja_cansada';
  end if;
  if exists (
    select 1 from public.recados r
    where r.de = eu and r.para = p_para and r.enviado_em > now() - interval '1 minute' and lower(r.texto) = lower(recado)
  ) then raise exception 'recado_repetido'; end if;
  perform privado.varrer(casa);
  insert into public.recados (id, casa_id, de, para, texto) values (p_id, casa, eu, p_para, recado);
  perform privado.avisar_membro(p_para);
end $$;

create function public.abrir_coruja(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.recados;
begin
  select * into r from public.recados q where q.id = p_id and privado.sou_eu(q.para) for update;
  if not found then raise exception 'coruja_perdida'; end if;
  if r.aberto then return; end if;
  update public.recados q set aberto = true,
    entregue_em = case when privado.esta_invisivel(r.para) then q.entregue_em else coalesce(q.entregue_em, now()) end,
    lido_em = case when privado.esta_invisivel(r.para) then null else now() end
    where q.id = p_id;
  if not privado.esta_invisivel(r.para) then perform privado.avisar_membro(r.de); end if;
end $$;

-- ---- Sino ------------------------------------------------------------------

create function public.tocar_sino(p_id uuid, p_casa uuid, p_texto text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := privado.eu_em(p_casa);
  aviso text := btrim(p_texto);
begin
  if eu is null then raise exception 'sem_acesso'; end if;
  if aviso is null or char_length(aviso) not between 1 and 80 then raise exception 'texto_invalido'; end if;
  -- Pela casa, e não pela pessoa: dois moradores chamando para o jantar juntos contam como um.
  perform privado.um_por_vez(p_casa);
  if exists (select 1 from public.avisos a where a.id = p_id and a.de = eu) then return; end if;
  if exists (
    select 1 from public.avisos a
    where a.casa_id = p_casa and a.tocado_em > now() - interval '5 minutes' and lower(a.texto) = lower(aviso)
  ) then raise exception 'aviso_repetido'; end if;
  if exists (select 1 from public.avisos a where a.de = eu and a.tocado_em > now() - interval '1 minute')
     or (select count(*) from public.avisos a where a.de = eu and a.tocado_em > now() - interval '1 hour') >= 10
     or (select count(*) from public.avisos a where a.casa_id = p_casa and a.tocado_em > now() - interval '1 hour') >= 30 then
    raise exception 'sino_cansado';
  end if;
  perform privado.varrer(p_casa);
  insert into public.avisos (id, casa_id, de, anonimo, texto) values (p_id, p_casa, eu, privado.esta_invisivel(eu), aviso);
  perform privado.avisar(p_casa, 'correio');
end $$;

-- ---- Selos -----------------------------------------------------------------

create function public.selar_comodo(p_casa uuid, p_comodo text, p_tipo text, p_minutos integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := privado.eu_em(p_casa);
begin
  if eu is null then raise exception 'sem_acesso'; end if;
  if p_tipo is null or p_tipo not in ('dormindo', 'reuniao', 'nao_perturbe') then raise exception 'selo_invalido'; end if;
  if p_minutos is null or p_minutos not between 5 and 1440 then raise exception 'prazo_invalido'; end if;
  if p_comodo is null or not privado.comodo_existe(p_casa, p_comodo) then raise exception 'comodo_apagado'; end if;
  perform privado.um_por_vez(p_casa);
  if exists (
    select 1 from public.selos s
    where s.casa_id = p_casa and s.comodo_id = p_comodo and s.expira_em > now() and s.de <> eu and not privado.sou_dono(p_casa)
  ) then raise exception 'comodo_selado'; end if;
  perform privado.varrer(p_casa);
  insert into public.selos (casa_id, comodo_id, tipo, de, anonimo, expira_em)
    values (p_casa, p_comodo, p_tipo, eu, privado.esta_invisivel(eu), now() + make_interval(mins => p_minutos))
    on conflict (casa_id, comodo_id) do update
      set tipo = excluded.tipo, de = excluded.de, anonimo = excluded.anonimo, expira_em = excluded.expira_em;
  perform privado.avisar(p_casa, 'correio');
end $$;

create function public.tirar_selo(p_casa uuid, p_comodo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_membro(p_casa) then raise exception 'sem_acesso'; end if;
  delete from public.selos s
    where s.casa_id = p_casa and s.comodo_id = p_comodo and (privado.sou_eu(s.de) or privado.sou_dono(p_casa));
  if found then perform privado.avisar(p_casa, 'correio');
  elsif exists (select 1 from public.selos s where s.casa_id = p_casa and s.comodo_id = p_comodo and s.expira_em > now()) then
    raise exception 'comodo_selado';
  end if;
end $$;

-- ---- Ler tudo --------------------------------------------------------------

-- Uma leitura só, que também confirma a entrega. As idades vêm em segundos,
-- pelo relógio do banco, como nas presenças.
create function public.ler_correio(p_casa uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := privado.eu_em(p_casa);
  remetente uuid;
begin
  if eu is null then raise exception 'sem_acesso'; end if;
  perform privado.varrer(p_casa);
  -- Quem acabou de voltar a se mostrar conta agora o que leu escondido: a hora
  -- que aparece é a da volta, e não a da leitura.
  if not privado.esta_invisivel(eu) then
    for remetente in
      with mudou as (
        update public.recados r set
          entregue_em = coalesce(r.entregue_em, now()),
          lido_em = case when r.aberto then coalesce(r.lido_em, now()) end
        where r.para = eu and (r.entregue_em is null or (r.aberto and r.lido_em is null))
        returning r.de
      )
      select distinct de from mudou
    loop
      perform privado.avisar_membro(remetente);
    end loop;
  end if;

  return jsonb_build_object(
    'recados', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'de', r.de, 'para', r.para, 'texto', r.texto, 'aberto', r.para = eu and r.aberto,
        'ha', floor(extract(epoch from now() - r.enviado_em)),
        'entregue_ha', case when r.de = eu then floor(extract(epoch from now() - r.entregue_em)) end,
        'lido_ha', case when r.de = eu then floor(extract(epoch from now() - r.lido_em)) end
      ) order by r.enviado_em desc)
      from (
        select * from public.recados q where q.casa_id = p_casa and eu in (q.de, q.para) order by q.enviado_em desc limit 200
      ) r
    ), '[]'),
    'avisos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'texto', a.texto, 'ha', floor(extract(epoch from now() - a.tocado_em)),
        'de', case when a.de = eu or not (a.anonimo or privado.esta_invisivel(a.de)) then a.de end
      ) order by a.tocado_em desc)
      from public.avisos a where a.casa_id = p_casa
    ), '[]'),
    'selos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'comodo_id', s.comodo_id, 'tipo', s.tipo, 'resta', ceil(extract(epoch from s.expira_em - now())),
        'de', case when s.de = eu or not (s.anonimo or privado.esta_invisivel(s.de)) then s.de end
      ))
      from public.selos s where s.casa_id = p_casa
    ), '[]')
  );
end $$;

-- Quem fica invisível, ou volta, muda o nome nos avisos e selos que já existem.
create function privado.ao_mudar_invisivel() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.selos s where s.de = new.membro_id)
     or exists (select 1 from public.avisos a where a.de = new.membro_id) then
    perform privado.avisar((select m.casa_id from public.membros m where m.id = new.membro_id), 'correio');
  end if;
  return null;
end $$;
create trigger ao_mudar_invisivel after update of invisivel on public.presencas
  for each row when (old.invisivel is distinct from new.invisivel) execute function privado.ao_mudar_invisivel();

-- ---- Notificações: o que o app pede ----------------------------------------

create function public.ligar_aparelho(
  p_endereco text, p_chave text, p_segredo text, p_coruja boolean, p_sino boolean, p_silencio integer default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
begin
  if eu is null then raise exception 'sem_login'; end if;
  -- `p_silencio`: por mais quantos segundos ficar em silêncio.
  insert into public.aparelhos (endereco, user_id, chave, segredo, quer_coruja, quer_sino, silencio_ate)
    values (p_endereco, eu, p_chave, p_segredo, coalesce(p_coruja, true), coalesce(p_sino, true),
      case when p_silencio > 0 then now() + make_interval(secs => least(p_silencio, 604800)) end)
    -- O mesmo aparelho com outra conta: passa a ser só da nova.
    on conflict (endereco) do update set user_id = eu, chave = excluded.chave, segredo = excluded.segredo,
      quer_coruja = excluded.quer_coruja, quer_sino = excluded.quer_sino, silencio_ate = excluded.silencio_ate, visto_em = now();
  delete from public.aparelhos a where a.user_id = eu and a.endereco not in (
    select b.endereco from public.aparelhos b where b.user_id = eu order by b.visto_em desc limit 10
  );
end $$;

create function public.desligar_aparelho(p_endereco text) returns void
language sql security definer set search_path = '' as $$
  delete from public.aparelhos where endereco = p_endereco and user_id = (select auth.uid());
$$;

-- ---- Notificações: só a função "avisar", com a chave secreta ----------------

-- Para onde mandar um aviso. Cada um sai uma vez só, e apenas a pedido de quem o
-- escreveu, logo depois de escrever.
create function public.pegar_envios(p_autor uuid, p_id uuid)
returns table (endereco text, chave text, segredo text, tipo text, casa text, autor text, texto text, recibo uuid)
language plpgsql security definer set search_path = '' as $$
begin
  update public.recados r set notificado = true
    where r.id = p_id and not r.notificado and not r.aberto and r.enviado_em > now() - interval '10 minutes'
      and exists (select 1 from public.membros m where m.id = r.de and m.user_id = p_autor);
  if found then
    -- Sem o texto: a notificação aparece na tela bloqueada, e ler é abrir a carta.
    return query
      select a.endereco, a.chave, a.segredo, 'coruja', c.nome, dele.nome, null::text, r.recibo
      from public.recados r
      join public.casas c on c.id = r.casa_id
      join public.membros dele on dele.id = r.de
      join public.membros meu on meu.id = r.para
      join public.aparelhos a on a.user_id = meu.user_id
      where r.id = p_id and a.quer_coruja and (a.silencio_ate is null or a.silencio_ate <= now());
    return;
  end if;
  update public.avisos v set notificado = true
    where v.id = p_id and not v.notificado and v.tocado_em > now() - interval '10 minutes'
      and exists (select 1 from public.membros m where m.id = v.de and m.user_id = p_autor);
  if found then
    return query
      select a.endereco, a.chave, a.segredo, 'sino', c.nome,
        case when v.anonimo or privado.esta_invisivel(v.de) then null else dele.nome end, v.texto, null::uuid
      from public.avisos v
      join public.casas c on c.id = v.casa_id
      join public.membros dele on dele.id = v.de
      join public.membros m on m.casa_id = v.casa_id and m.id <> v.de
      join public.aparelhos a on a.user_id = m.user_id
      where v.id = p_id and a.quer_sino and (a.silencio_ate is null or a.silencio_ate <= now());
  end if;
end $$;

create function public.confirmar_entrega(p_recibo uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  remetente uuid;
begin
  update public.recados r set entregue_em = now()
    where r.recibo = p_recibo and r.entregue_em is null and not privado.esta_invisivel(r.para)
    returning r.de into remetente;
  if remetente is not null then perform privado.avisar_membro(remetente); end if;
end $$;

-- O navegador respondeu que esse endereço não existe mais.
create function public.esquecer_aparelho(p_endereco text) returns void
language sql security definer set search_path = '' as $$
  delete from public.aparelhos where endereco = p_endereco;
$$;

-- ---- Permissões das funções ------------------------------------------------

revoke all on function
  public.mandar_coruja(uuid, uuid, text), public.abrir_coruja(uuid), public.tocar_sino(uuid, uuid, text),
  public.selar_comodo(uuid, text, text, integer), public.tirar_selo(uuid, text), public.ler_correio(uuid),
  public.ligar_aparelho(text, text, text, boolean, boolean, integer), public.desligar_aparelho(text),
  public.pegar_envios(uuid, uuid), public.confirmar_entrega(uuid), public.esquecer_aparelho(text),
  privado.eu_em(uuid), privado.esta_invisivel(uuid), privado.um_por_vez(uuid), privado.varrer(uuid),
  privado.membro_do_canal(text), privado.avisar_membro(uuid), privado.ao_mudar_invisivel()
  from public, anon, authenticated;
grant execute on function
  public.mandar_coruja(uuid, uuid, text), public.abrir_coruja(uuid), public.tocar_sino(uuid, uuid, text),
  public.selar_comodo(uuid, text, text, integer), public.tirar_selo(uuid, text), public.ler_correio(uuid),
  public.ligar_aparelho(text, text, text, boolean, boolean, integer), public.desligar_aparelho(text),
  privado.membro_do_canal(text)
  to authenticated;
grant execute on function
  public.pegar_envios(uuid, uuid), public.confirmar_entrega(uuid), public.esquecer_aparelho(text)
  to service_role;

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

-- Mapa da Casa: modo quadro, visitas e temas de época.
-- Rode depois de 20261227120000_mapa_vivo.sql.
--
-- Quem olha de fora (o quadro na parede, uma visita) não tem conta e não vira
-- morador: nenhuma regra das outras tabelas vale para ele. Tem só um segredo,
-- guardado no aparelho, que abre UMA função de leitura, `ler_de_fora`. Tudo o
-- que ele pode ver está escrito nela.

-- ---- Tabelas ---------------------------------------------------------------

-- O link que o dono manda. O do quadro vale 1 hora e serve uma vez; o de visita
-- vale até a visita acabar, para quantas pessoas vierem juntas.
create table public.links_de_fora (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  tipo text not null check (tipo in ('quadro', 'visita')),
  -- Só do quadro: "Tablet da cozinha". A visita diz o próprio nome ao entrar.
  nome text check (char_length(btrim(nome)) between 1 and 24),
  resumo bytea not null unique,
  expira_em timestamptz not null,
  check ((tipo = 'quadro') = (nome is not null))
);
create index links_de_fora_por_casa on public.links_de_fora (casa_id);

-- Cada aparelho que olha de fora. O quadro vale até o dono desligar; a visita
-- acaba sozinha, na hora marcada no link. Sem histórico.
create table public.olhares (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  -- Cancelar o link encerra as visitas que entraram por ele.
  link_id uuid references public.links_de_fora (id) on delete cascade,
  tipo text not null check (tipo in ('quadro', 'visita')),
  nome text not null check (char_length(btrim(nome)) between 1 and 24),
  tinta text check (tinta in ('sepia', 'lacre', 'azinhavre', 'anil', 'ocre', 'amora')),
  pegada text check (pegada in ('pe', 'bota', 'tenis', 'salto', 'pata', 'ave')),
  -- O aparelho sorteia o segredo; aqui fica só o resumo.
  resumo bytea not null unique,
  expira_em timestamptz,
  visto_em timestamptz not null default now(),
  comodo_id text check (char_length(comodo_id) between 1 and 64),
  comodo_em timestamptz,
  check ((tipo = 'quadro') = (expira_em is null)),
  check (tipo = 'quadro' or (tinta is not null and pegada is not null)),
  check (tipo = 'visita' or comodo_id is null),
  check ((comodo_id is null) = (comodo_em is null))
);
create index olhares_por_casa on public.olhares (casa_id);
create index olhares_por_link on public.olhares (link_id);

-- Sem linha: o tema segue o calendário.
create table public.epocas (
  casa_id uuid primary key references public.casas (id) on delete cascade,
  tema text not null check (tema in ('nenhum', 'natal'))
);

revoke all on public.links_de_fora, public.olhares, public.epocas from anon, authenticated;
alter table public.links_de_fora enable row level security;
alter table public.olhares enable row level security;
alter table public.epocas enable row level security;

-- ---- Peças -----------------------------------------------------------------

create function privado.resumo_de(segredo text) returns bytea
language sql immutable set search_path = '' as $$ select sha256(convert_to(segredo, 'UTF8')) $$;

-- Um aviso da casa chega também a quem olha de fora, cada um no seu canal e sem
-- nem o assunto: só "mudou alguma coisa".
create or replace function privado.avisar(casa uuid, assunto text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, assunto, 'casa:' || casa, true);
  perform realtime.send('{}'::jsonb, 'mudou', 'olhar:' || o.id, true)
    from public.olhares o where o.casa_id = casa and (o.expira_em is null or o.expira_em > now());
end $$;

create function privado.varrer_visitas(casa uuid) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.olhares where casa_id = casa and expira_em <= now();
  delete from public.links_de_fora where casa_id = casa and expira_em <= now();
$$;

-- O canal de um olhar só abre para quem sabe o id dele, que `ler_de_fora` conta
-- apenas ao próprio aparelho e ao pessoal da casa.
create function privado.olhar_aberto(canal text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.olhares o where 'olhar:' || o.id = canal and (o.expira_em is null or o.expira_em > now())
  );
$$;
grant usage on schema privado to anon;
create policy "quem olha de fora escuta o proprio canal" on realtime.messages
  for select to anon, authenticated using (
    realtime.messages.extension = 'broadcast' and privado.olhar_aberto((select realtime.topic()))
  );

-- ---- O que o dono pede -----------------------------------------------------

-- Devolve o segredo do link, que não fica guardado em lugar nenhum.
create function public.criar_link_de_fora(p_casa uuid, p_tipo text, p_nome text default null, p_horas integer default 1) returns text
language plpgsql security definer set search_path = '' as $$
declare
  segredo text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not privado.sou_dono(p_casa) then raise exception 'so_o_dono'; end if;
  if p_tipo is null or p_tipo not in ('quadro', 'visita') then raise exception 'convite_invalido'; end if;
  if p_tipo = 'quadro' and (p_nome is null or char_length(btrim(p_nome)) not between 1 and 24) then raise exception 'texto_invalido'; end if;
  if p_tipo = 'visita' and (p_horas is null or p_horas not between 1 and 168) then raise exception 'prazo_invalido'; end if;
  perform privado.um_por_vez(p_casa);
  perform privado.varrer_visitas(p_casa);
  if (select count(*) from public.links_de_fora l where l.casa_id = p_casa) >= 10 then raise exception 'links_demais'; end if;
  insert into public.links_de_fora (casa_id, tipo, nome, resumo, expira_em) values (
    p_casa, p_tipo, case when p_tipo = 'quadro' then btrim(p_nome) end, privado.resumo_de(segredo),
    now() + make_interval(hours => case when p_tipo = 'quadro' then 1 else p_horas end)
  );
  perform privado.avisar(p_casa, 'portaria');
  return segredo;
end $$;

-- Cancela o link; se for de visita, as visitas dele acabam junto.
create function public.cancelar_link_de_fora(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  casa uuid := (select l.casa_id from public.links_de_fora l where l.id = p_id);
begin
  if casa is null then return; end if;
  if not privado.sou_dono(casa) then raise exception 'so_o_dono'; end if;
  delete from public.links_de_fora where id = p_id;
  perform privado.avisar(casa, 'portaria');
end $$;

create function public.encerrar_olhar(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  casa uuid := (select o.casa_id from public.olhares o where o.id = p_id);
begin
  if casa is null then return; end if;
  if not privado.sou_dono(casa) then raise exception 'so_o_dono'; end if;
  delete from public.olhares where id = p_id;
  perform privado.avisar(casa, 'portaria');
end $$;

create function public.mudar_tema(p_casa uuid, p_tema text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_dono(p_casa) then raise exception 'so_o_dono'; end if;
  if p_tema is null then
    delete from public.epocas where casa_id = p_casa;
  else
    insert into public.epocas (casa_id, tema) values (p_casa, p_tema)
      on conflict (casa_id) do update set tema = excluded.tema;
  end if;
  perform privado.avisar(p_casa, 'portaria');
end $$;

-- Quem desliga o aparelho perde o acesso no mesmo instante: o aviso vai antes de
-- a linha sumir, e a leitura que ele provoca já não acha nada.
create function privado.ao_encerrar_olhar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, 'mudou', 'olhar:' || old.id, true);
  return null;
end $$;
create trigger ao_encerrar_olhar after delete on public.olhares
  for each row execute function privado.ao_encerrar_olhar();

-- Como nos convites: quem foi removido não pode voltar por outro caminho. Se quem
-- sai é o dono, os quadros também caem, porque podem estar em aparelhos dele.
create function privado.ao_sair_fechar_portas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.papel = 'dono' or old.user_id is distinct from auth.uid() then
    delete from public.links_de_fora where casa_id = old.casa_id;
    delete from public.olhares where casa_id = old.casa_id and (tipo = 'visita' or old.papel = 'dono');
  end if;
  return null;
end $$;
create trigger ao_sair_fechar_portas after delete on public.membros
  for each row execute function privado.ao_sair_fechar_portas();

-- ---- O que todo morador vê -------------------------------------------------

-- Quem mora na casa sabe quem está olhando, e por qual quadro. Os links abertos,
-- só o dono.
create function public.ler_portaria(p_casa uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_membro(p_casa) then raise exception 'sem_acesso'; end if;
  perform privado.varrer_visitas(p_casa);
  return jsonb_build_object(
    'tema', (select e.tema from public.epocas e where e.casa_id = p_casa),
    'visitas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'nome', o.nome, 'tinta', o.tinta, 'pegada', o.pegada, 'comodo_id', o.comodo_id,
        'comodo_ha', floor(extract(epoch from now() - o.comodo_em)), 'resta', ceil(extract(epoch from o.expira_em - now()))
      ) order by o.nome, o.id)
      from public.olhares o where o.casa_id = p_casa and o.tipo = 'visita'
    ), '[]'),
    'quadros', coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'visto_ha', floor(extract(epoch from now() - o.visto_em)))
        order by o.nome, o.id)
      from public.olhares o where o.casa_id = p_casa and o.tipo = 'quadro'
    ), '[]'),
    'links', case when privado.sou_dono(p_casa) then coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'tipo', l.tipo, 'nome', l.nome, 'resta', ceil(extract(epoch from l.expira_em - now())))
        order by l.expira_em)
      from public.links_de_fora l where l.casa_id = p_casa
    ), '[]') else '[]' end
  );
end $$;

-- ---- Quem olha de fora -----------------------------------------------------
-- Estas funções abrem sem login. Cada uma exige um segredo de 244 bits.

-- null: link errado, cancelado ou vencido. Não diz qual dos três.
create function public.ver_link_de_fora(p_segredo text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('tipo', l.tipo, 'casa', c.nome, 'nome', l.nome, 'resta', ceil(extract(epoch from l.expira_em - now())))
  from public.links_de_fora l join public.casas c on c.id = l.casa_id
  where l.resumo = privado.resumo_de(p_segredo) and l.expira_em > now();
$$;

-- Troca o link por um acesso deste aparelho. `p_segredo` nasce no aparelho: se a
-- resposta se perder, repetir o pedido não gasta outro link nem cria outra visita.
create function public.entrar_de_fora(p_link text, p_segredo text, p_nome text default null, p_tinta text default null, p_pegada text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  link public.links_de_fora;
  eu bytea := privado.resumo_de(p_segredo);
begin
  if p_segredo is null or char_length(p_segredo) not between 32 and 128 then raise exception 'convite_invalido'; end if;
  if exists (select 1 from public.olhares o where o.resumo = eu and (o.expira_em is null or o.expira_em > now())) then return; end if;
  select * into link from public.links_de_fora l
    where l.resumo = privado.resumo_de(p_link) and l.expira_em > now() for update;
  if not found then raise exception 'convite_invalido'; end if;
  perform privado.um_por_vez(link.casa_id);
  if link.tipo = 'quadro' then
    if (select count(*) from public.olhares o where o.casa_id = link.casa_id and o.tipo = 'quadro') >= 5 then raise exception 'quadros_demais'; end if;
    insert into public.olhares (casa_id, tipo, nome, resumo) values (link.casa_id, 'quadro', link.nome, eu);
    delete from public.links_de_fora where id = link.id;
  else
    if p_nome is null or char_length(btrim(p_nome)) not between 1 and 24 then raise exception 'texto_invalido'; end if;
    if (select count(*) from public.olhares o where o.casa_id = link.casa_id and o.tipo = 'visita' and o.expira_em > now()) >= 20 then
      raise exception 'visitas_demais';
    end if;
    insert into public.olhares (casa_id, link_id, tipo, nome, tinta, pegada, resumo, expira_em)
      values (link.casa_id, link.id, 'visita', btrim(p_nome), p_tinta, p_pegada, eu, link.expira_em);
  end if;
  perform privado.avisar(link.casa_id, 'portaria');
end $$;

-- Tudo o que se vê de fora. Quem está invisível, ou sem informação, não vem nem
-- com o nome: não dá para saber que falta alguém. Nada de corujas, sino, convites,
-- papéis nem quem pôs o quê.
--
-- Uma visita vê menos que o quadro: só quem está em casa agora. Que não há ninguém
-- em casa, ou há quanto tempo, não se conta a quem tem um link.
create function public.ler_de_fora(p_segredo text, p_versao integer default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  eu public.olhares;
  e_visita boolean;
  recente timestamptz := now() - interval '30 minutes';
begin
  select * into eu from public.olhares o
    where o.resumo = privado.resumo_de(p_segredo) and (o.expira_em is null or o.expira_em > now());
  if not found then raise exception 'olhar_encerrado'; end if;
  e_visita := eu.tipo = 'visita';
  -- Uma escrita por minuto basta para o dono saber que o quadro está vivo.
  if eu.visto_em < now() - interval '1 minute' then update public.olhares set visto_em = now() where id = eu.id; end if;

  return jsonb_build_object(
    'eu', jsonb_build_object('id', eu.id, 'tipo', eu.tipo, 'nome', eu.nome, 'tinta', eu.tinta, 'pegada', eu.pegada,
      'resta', ceil(extract(epoch from eu.expira_em - now()))),
    'casa', (select c.nome from public.casas c where c.id = eu.casa_id),
    -- A planta é grande e quase nunca muda: só vai se a versão for outra.
    'planta', (select jsonb_build_object('versao', p.versao, 'dados', case when p.versao is distinct from p_versao then p.dados end)
      from public.plantas p where p.casa_id = eu.casa_id),
    'pessoas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'nome', m.nome, 'tinta', m.tinta, 'pegada', m.pegada, 'situacao', p.situacao,
        'comodo_id', case when not e_visita or p.comodo_em > recente then p.comodo_id end,
        'visto_ha', floor(extract(epoch from now() - p.visto_em)),
        'comodo_ha', case when not e_visita or p.comodo_em > recente then floor(extract(epoch from now() - p.comodo_em)) end
      ) order by m.entrou_em, m.id)
      from public.membros m join public.presencas p on p.membro_id = m.id
      where m.casa_id = eu.casa_id and not p.invisivel and p.situacao <> 'desconhecida'
        and (not e_visita or (p.situacao = 'em_casa' and p.visto_em > recente))
    ), '[]'),
    'visitas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'nome', o.nome, 'tinta', o.tinta, 'pegada', o.pegada, 'comodo_id', o.comodo_id,
        'comodo_ha', floor(extract(epoch from now() - o.comodo_em))
      ) order by o.nome, o.id)
      from public.olhares o
      where o.casa_id = eu.casa_id and o.tipo = 'visita' and o.expira_em > now()
        and (o.id = eu.id or o.comodo_em > recente)
    ), '[]'),
    'selos', coalesce((
      select jsonb_agg(jsonb_build_object('comodo_id', s.comodo_id, 'tipo', s.tipo, 'resta', ceil(extract(epoch from s.expira_em - now()))))
      from public.selos s where s.casa_id = eu.casa_id and s.expira_em > now()
    ), '[]'),
    'cidade', (select jsonb_build_object('nome', c.cidade, 'latitude', c.latitude, 'longitude', c.longitude)
      from public.ceus c where c.casa_id = eu.casa_id),
    'animais', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'nome', a.nome, 'especie', a.especie, 'tinta', a.tinta, 'comodo_id', a.comodo_id,
        'posto_ha', floor(extract(epoch from now() - a.posto_em))
      ) order by a.criado_em, a.id)
      from public.animais a where a.casa_id = eu.casa_id
    ), '[]'),
    'tema', (select e.tema from public.epocas e where e.casa_id = eu.casa_id)
  );
end $$;

-- A única coisa que uma visita muda: onde ela mesma aparece. Sem cômodo, sai do mapa.
create function public.marcar_visita(p_segredo text, p_comodo text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  eu public.olhares;
begin
  select * into eu from public.olhares o
    where o.resumo = privado.resumo_de(p_segredo) and o.tipo = 'visita' and o.expira_em > now() for update;
  if not found then raise exception 'olhar_encerrado'; end if;
  if p_comodo is not null and not privado.comodo_existe(eu.casa_id, p_comodo) then raise exception 'comodo_apagado'; end if;
  -- Toques repetidos não viram uma chuva de avisos nos aparelhos da casa.
  if p_comodo is not distinct from eu.comodo_id and (p_comodo is null or eu.comodo_em > now() - interval '20 seconds') then return; end if;
  update public.olhares set comodo_id = p_comodo, comodo_em = case when p_comodo is not null then now() end where id = eu.id;
  perform privado.avisar(eu.casa_id, 'portaria');
end $$;

-- O próprio aparelho vai embora: apaga o acesso, e não só a cópia do segredo.
create function public.sair_de_fora(p_segredo text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  casa uuid;
begin
  delete from public.olhares where resumo = privado.resumo_de(p_segredo) returning casa_id into casa;
  if casa is not null then perform privado.avisar(casa, 'portaria'); end if;
end $$;

-- ---- Permissões das funções ------------------------------------------------

revoke all on function
  public.criar_link_de_fora(uuid, text, text, integer), public.cancelar_link_de_fora(uuid), public.encerrar_olhar(uuid),
  public.mudar_tema(uuid, text), public.ler_portaria(uuid), public.ver_link_de_fora(text),
  public.entrar_de_fora(text, text, text, text, text), public.ler_de_fora(text, integer),
  public.marcar_visita(text, text), public.sair_de_fora(text),
  privado.resumo_de(text), privado.varrer_visitas(uuid), privado.olhar_aberto(text), privado.avisar(uuid, text),
  privado.ao_encerrar_olhar(), privado.ao_sair_fechar_portas()
  from public, anon, authenticated;
grant execute on function
  public.criar_link_de_fora(uuid, text, text, integer), public.cancelar_link_de_fora(uuid), public.encerrar_olhar(uuid),
  public.mudar_tema(uuid, text), public.ler_portaria(uuid)
  to authenticated;
-- As únicas portas sem login.
grant execute on function
  public.ver_link_de_fora(text), public.entrar_de_fora(text, text, text, text, text), public.ler_de_fora(text, integer),
  public.marcar_visita(text, text), public.sair_de_fora(text), privado.olhar_aberto(text)
  to anon, authenticated;
