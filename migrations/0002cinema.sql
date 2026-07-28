-- Registra o jogo 'cinema' no hub.
insert into jogos (id, nome, icone, ativo)
values ('cinema', 'Cite um Filme', 'ti-movie', true)
on conflict (id) do update
  set nome = excluded.nome,
      icone = excluded.icone,
      ativo = excluded.ativo;

-- O pool de atores precisa estar marcado para o sorteio funcionar.
-- Exige um mínimo de filmes indexados para a rodada ser justa.
update entidades e
set no_pool = true
where e.tipo = 'ator'
  and (
    select count(*) from tags t
    where t.entidade_id = e.id and t.categoria = 'filme'
  ) >= 5;
