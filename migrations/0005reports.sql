-- Reports de filme recusado: o jogador diz "esse filme É desse ator" quando
-- o palpite foi negado. Serve pra achar buraco no ETL (o TMDB só traz os
-- créditos principais, então elenco secundário fica de fora).

create table reports (
  id            uuid primary key default gen_random_uuid(),
  jogo_id       text not null references jogos(id) on delete cascade,
  entidade_id   uuid not null references entidades(id) on delete cascade,
  -- 'recusado': palpite negado.  'ausente': o filme nem aparece na busca.
  motivo        text not null default 'recusado'
                check (motivo in ('recusado', 'ausente')),
  filme_id      int,                         -- id TMDB; null quando 'ausente'
  filme_titulo  text not null,               -- desnormalizado, ou o texto digitado
  criado_em     timestamptz not null default now()
);

-- Um mesmo par ator/filme reportado por muita gente = provável falha real do ETL.
create index idx_reports_par on reports (entidade_id, filme_id);

alter table reports enable row level security;

-- Anônimo pode reportar (o cinema é jogado sem login), mas não pode ler:
-- sem policy de select, só a service_role enxerga.
create policy report_insert_publico on reports
  for insert with check (true);

grant insert on reports to anon, authenticated;

-- Painel: o que reclamar primeiro.
-- select e.nome, r.filme_titulo, count(*) as vezes
-- from reports r join entidades e on e.id = r.entidade_id
-- group by e.nome, r.filme_titulo
-- order by vezes desc;
