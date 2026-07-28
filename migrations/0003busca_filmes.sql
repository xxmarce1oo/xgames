-- Busca de filmes insensível a acento e a maiúscula/minúscula.
-- O cliente JS não consegue chamar unaccent() dentro de .ilike(), então a
-- comparação acontece aqui, nos dois lados.
create extension if not exists unaccent;

-- unaccent() é STABLE por padrão; marcar a função como stable permite indexar depois.
create or replace function public.buscar_filmes(q text)
returns table (valor text)
language sql
stable
security definer
set search_path = public, extensions
as $$
  -- Ordena por votos ANTES de cortar: sem isso o limite decapita os filmes
  -- mais conhecidos (ex.: "vinganca" casa 48 linhas e "V de Vingança" ficava de fora).
  -- O distinct roda no passo de fora porque "select distinct" exige que a
  -- expressao do order by esteja na lista de selecao, e ela nao pode entrar aqui.
  select f.valor from (
    select distinct t.valor, (split_part(t.valor, '::', 3))::int as votos
    from tags t
    where t.categoria = 'filme'
      and unaccent(t.valor) ilike unaccent('%' || q || '%')
    order by votos desc nulls last
    limit 60
  ) f;
$$;

revoke all on function public.buscar_filmes(text) from public;
grant execute on function public.buscar_filmes(text) to anon, authenticated, service_role;
