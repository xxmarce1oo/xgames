-- Ajusta reports (ja criada por 0005) para cobrir o caso "o filme nem aparece
-- na busca". Nesse caso nao ha filme selecionavel, entao filme_id fica nulo e
-- filme_titulo guarda o texto que o jogador digitou.
--
-- Tambem corrige a busca: ver 0003busca_filmes.sql (ordena por votos antes do
-- limite, senao filmes muito conhecidos eram cortados).

alter table reports
  add column if not exists motivo text not null default 'recusado';

alter table reports
  drop constraint if exists reports_motivo_check;

alter table reports
  add constraint reports_motivo_check check (motivo in ('recusado', 'ausente'));

-- 'ausente' nao tem id de filme pra guardar.
alter table reports alter column filme_id drop not null;

-- Reaplica a busca ordenada (0003 foi atualizada).
create or replace function public.buscar_filmes(q text)
returns table (valor text)
language sql
stable
security definer
set search_path = public, extensions
as $$
  -- distinct roda no passo de fora: com "select distinct" o Postgres exige que
  -- a expressao do order by esteja na lista de selecao, e ela nao pode entrar
  -- (returns table(valor text) so admite uma coluna).
  select f.valor from (
    select distinct t.valor, (split_part(t.valor, '::', 3))::int as votos
    from tags t
    where t.categoria = 'filme'
      and unaccent(t.valor) ilike unaccent('%' || q || '%')
    order by votos desc nulls last
    limit 60
  ) f;
$$;

-- Painel: o que arrumar primeiro.
-- select e.nome, r.motivo, r.filme_titulo, count(*) as vezes
-- from reports r join entidades e on e.id = r.entidade_id
-- group by e.nome, r.motivo, r.filme_titulo
-- order by vezes desc;
