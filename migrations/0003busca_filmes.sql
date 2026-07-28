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
  select distinct t.valor
  from tags t
  where t.categoria = 'filme'
    and unaccent(t.valor) ilike unaccent('%' || q || '%')
  limit 30;
$$;

revoke all on function public.buscar_filmes(text) from public;
grant execute on function public.buscar_filmes(text) to anon, authenticated, service_role;
