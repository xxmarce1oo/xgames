-- xgames — migration 0006: funcoes-juiz do multiplayer
-- Toda regra que da ponto vive AQUI, no servidor. O cliente so chama via rpc.
-- SECURITY DEFINER = roda com privilegio, ignora RLS de escrita.
--
-- PRE-REQUISITO: as tabelas salas, sala_jogadores e sala_rodadas precisam
-- existir antes desta migration (nenhuma migration anterior as cria).

-- gera codigo curto unico (4 chars, sem 0/O/1/I pra nao confundir)
create or replace function gerar_codigo_sala() returns text
language plpgsql as $$
declare
  alfabeto text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  cod text;
  i int;
begin
  loop
    cod := '';
    for i in 1..4 loop
      cod := cod || substr(alfabeto, 1 + floor(random()*length(alfabeto))::int, 1);
    end loop;
    exit when not exists (select 1 from salas where codigo = cod and status <> 'encerrada');
  end loop;
  return cod;
end $$;

-- ============ criar sala ============
-- sorteia 18 atores do pool, cria a sala e o dono. Retorna sala_id, codigo, jogador_id.
create or replace function criar_sala(p_apelido text)
returns table(sala_id uuid, codigo text, jogador_id uuid)
language plpgsql security definer set search_path = public as $$
declare
  v_sala uuid; v_cod text; v_jog uuid; v_reservas jsonb;
begin
  select coalesce(jsonb_agg(id), '[]'::jsonb) into v_reservas
  from (
    select id from entidades
    where tipo='ator' and no_pool=true
    order by random() limit 18
  ) s;

  if jsonb_array_length(v_reservas) < 9 then
    raise exception 'Pool de atores insuficiente para uma partida.';
  end if;

  v_cod := gerar_codigo_sala();
  insert into salas (codigo, reservas) values (v_cod, v_reservas) returning id into v_sala;
  insert into sala_jogadores (sala_id, apelido) values (v_sala, p_apelido) returning id into v_jog;
  update salas set dono_id = v_jog where id = v_sala;

  return query select v_sala, v_cod, v_jog;
end $$;

-- ============ entrar na sala ============
create or replace function entrar_sala(p_codigo text, p_apelido text)
returns table(sala_id uuid, jogador_id uuid)
language plpgsql security definer set search_path = public as $$
declare v_sala uuid; v_status text; v_qtd int; v_jog uuid;
begin
  select id, status into v_sala, v_status from salas
    where codigo = upper(p_codigo) and status <> 'encerrada';
  if v_sala is null then raise exception 'Sala nao encontrada.'; end if;
  if v_status <> 'aguardando' then raise exception 'A partida ja comecou.'; end if;

  select count(*) into v_qtd from sala_jogadores where sala_id = v_sala;
  if v_qtd >= 4 then raise exception 'Sala cheia (max 4).'; end if;

  insert into sala_jogadores (sala_id, apelido) values (v_sala, p_apelido) returning id into v_jog;
  return query select v_sala, v_jog;
end $$;

-- ============ heartbeat ============
create or replace function ping_sala(p_jogador uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update sala_jogadores set visto_em = now() where id = p_jogador;
end $$;

-- helper: jogadores ativos (visto nos ultimos 15s)
create or replace function ativos_na_sala(p_sala uuid) returns int
language sql stable as $$
  select count(*)::int from sala_jogadores
  where sala_id = p_sala and visto_em > now() - interval '15 seconds';
$$;

-- helper: abre a proxima rodada valida a partir da reserva, pulando indices ja usados
create or replace function abrir_proxima_rodada(p_sala uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_reservas jsonb; v_usados int; v_prox_idx int; v_ator uuid; v_validas int;
begin
  select reservas into v_reservas from salas where id = p_sala;
  select count(*) into v_usados from sala_rodadas where sala_id = p_sala;

  -- rodadas vencidas ja contam pro alvo; se atingiu, encerra
  select count(*) into v_validas from sala_rodadas where sala_id = p_sala and status='vencida';
  if v_validas >= (select rodadas_alvo from salas where id = p_sala) then
    update salas set status='encerrada', rodada_atual=0, atualizado_em=now() where id = p_sala;
    return;
  end if;

  if v_usados >= jsonb_array_length(v_reservas) then
    update salas set status='encerrada', atualizado_em=now() where id = p_sala; -- acabou a reserva
    return;
  end if;

  v_ator := (v_reservas ->> v_usados)::uuid;   -- proximo da reserva (0-based)
  v_prox_idx := v_usados + 1;
  insert into sala_rodadas (sala_id, indice, ator_id) values (p_sala, v_prox_idx, v_ator);
  update salas set rodada_atual = v_prox_idx, atualizado_em = now() where id = p_sala;
end $$;

-- ============ comecar partida (so o dono, min 2) ============
create or replace function comecar_sala(p_sala uuid, p_jogador uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_dono uuid; v_qtd int;
begin
  select dono_id into v_dono from salas where id = p_sala;
  if v_dono is null or v_dono <> p_jogador then raise exception 'So o dono inicia.'; end if;
  select count(*) into v_qtd from sala_jogadores where sala_id = p_sala;
  if v_qtd < 2 then raise exception 'Precisa de pelo menos 2 jogadores.'; end if;

  update salas set status='jogando' where id = p_sala;
  perform abrir_proxima_rodada(p_sala);
end $$;

-- ============ PALPITE (o juiz do "primeiro") ============
-- Valida por id de filme e trava a rodada com lock. O 1o acerto que gravar vence.
create or replace function palpitar(p_sala uuid, p_jogador uuid, p_rodada_idx int, p_filme_id bigint)
returns table(correto boolean, ja_resolvida boolean)
language plpgsql security definer set search_path = public as $$
declare v_rodada sala_rodadas%rowtype; v_ok boolean;
begin
  -- trava a linha da rodada: serializa os palpites concorrentes
  select * into v_rodada from sala_rodadas
    where sala_id = p_sala and indice = p_rodada_idx for update;
  if v_rodada.id is null then raise exception 'Rodada inexistente.'; end if;

  if v_rodada.status <> 'ativa' then
    return query select false, true;  -- alguem ja resolveu; chegou tarde
    return;
  end if;

  -- o filme pertence ao ator da rodada?
  select exists(
    select 1 from tags
    where entidade_id = v_rodada.ator_id
      and categoria = 'filme'
      and split_part(valor, '::', 1) = p_filme_id::text
  ) into v_ok;

  if v_ok then
    update sala_rodadas
      set status='vencida', vencedor_id=p_jogador, resolvido_em=now()
      where id = v_rodada.id;
    update sala_jogadores set pontos = pontos + 1 where id = p_jogador;
    perform abrir_proxima_rodada(p_sala);
    return query select true, false;
  else
    return query select false, false;  -- errou, pode tentar de novo
  end if;
end $$;

-- ============ PULAR (consenso dos ATIVOS) ============
create or replace function pular(p_sala uuid, p_jogador uuid, p_rodada_idx int, p_desfazer boolean default false)
returns table(pulou boolean)
language plpgsql security definer set search_path = public as $$
declare v_rodada sala_rodadas%rowtype; v_pulos jsonb; v_ativos int; v_qtd_pulos int;
begin
  select * into v_rodada from sala_rodadas
    where sala_id = p_sala and indice = p_rodada_idx for update;
  if v_rodada.id is null or v_rodada.status <> 'ativa' then
    return query select false; return;
  end if;

  v_pulos := v_rodada.pulos;
  if p_desfazer then
    v_pulos := (select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements_text(v_pulos) x
                where x <> p_jogador::text);
  else
    if not (v_pulos @> to_jsonb(p_jogador::text)) then
      v_pulos := v_pulos || to_jsonb(p_jogador::text);
    end if;
  end if;
  update sala_rodadas set pulos = v_pulos where id = v_rodada.id;

  -- todos os ativos apertaram pular?
  v_ativos := ativos_na_sala(p_sala);
  v_qtd_pulos := jsonb_array_length(v_pulos);
  if v_ativos > 0 and v_qtd_pulos >= v_ativos then
    update sala_rodadas set status='pulada', resolvido_em=now() where id = v_rodada.id;
    perform abrir_proxima_rodada(p_sala);  -- entra outro ator no lugar (reserva)
    return query select true;
  end if;
  return query select false;
end $$;
