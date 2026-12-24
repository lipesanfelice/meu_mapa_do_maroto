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
