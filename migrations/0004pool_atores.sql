-- score_atores.sql — pool do cinema, ranqueado por FAMA REAL (soma de votos dos filmes)
-- Rode DEPOIS do seed_atores.ts (v4), no SQL Editor do Supabase.
--
-- - relevancia = rank (0..1) da soma de votos dos filmes do ator (fama de verdade, nao hype).
-- - no_pool = true so para quem tem pelo menos 3 filmes jogaveis.

with base as (
  select
    e.id,
    percent_rank() over (order by coalesce((e.meta->>'fama_votos')::numeric, 0)) as p_fama,
    count(t.id) as n_filmes
  from entidades e
  left join tags t on t.entidade_id = e.id and t.categoria = 'filme'
  where e.tipo = 'ator'
  group by e.id
)
update entidades e
set
  relevancia = round(b.p_fama::numeric, 4),
  no_pool    = (b.n_filmes >= 3)
from base b
where b.id = e.id;

-- Conferencia 1: tamanho do pool
select
  count(*) filter (where no_pool)        as no_pool,
  count(*)                                as total
from entidades
where tipo = 'ator';

-- Conferencia 2: os 25 mais famosos (por votos). Devem ser nomes reconheciveis na hora.
select e.nome,
       (e.meta->>'fama_votos') as fama_votos,
       (e.meta->>'n_filmes')   as filmes,
       e.no_pool
from entidades e
where e.tipo = 'ator'
order by (e.meta->>'fama_votos')::numeric desc nulls last
limit 25;