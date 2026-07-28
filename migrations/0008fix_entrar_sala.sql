-- Corrige entrar_sala: erro 42702 "column reference sala_id is ambiguous".
-- O nome da coluna de saida (returns table(sala_id ...)) colide com
-- sala_jogadores.sala_id dentro da funcao. Qualificar a tabela resolve.

create or replace function entrar_sala(p_codigo text, p_apelido text)
returns table(sala_id uuid, jogador_id uuid)
language plpgsql security definer set search_path = public as $$
declare v_sala uuid; v_status text; v_qtd int; v_jog uuid;
begin
  select s.id, s.status into v_sala, v_status from salas s
    where s.codigo = upper(p_codigo) and s.status <> 'encerrada';
  if v_sala is null then raise exception 'Sala nao encontrada.'; end if;
  if v_status <> 'aguardando' then raise exception 'A partida ja comecou.'; end if;

  select count(*) into v_qtd from sala_jogadores sj where sj.sala_id = v_sala;
  if v_qtd >= 4 then raise exception 'Sala cheia (max 4).'; end if;

  insert into sala_jogadores (sala_id, apelido) values (v_sala, p_apelido) returning id into v_jog;
  return query select v_sala, v_jog;
end $$;
