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
