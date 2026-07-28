-- Corrige pular(): "return query" em plpgsql ACUMULA linhas, nao encerra a
-- funcao. Quando o consenso fechava, a funcao devolvia duas linhas
-- ([{pulou:true},{pulou:false}]) porque a execucao seguia ate o return final.
-- Um "return;" apos cada return query resolve.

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
    return;                                -- sem isso, cai no return final e devolve 2 linhas
  end if;
  return query select false;
end $$;
