-- xgames — migration 0003: multiplayer (salas de cinema)
-- Reusa entidades/tags. O SERVIDOR e o juiz; o Realtime so avisa os clientes.
-- Estado da partida vive aqui no Postgres, nunca no navegador.

create extension if not exists pgcrypto;

-- =========================================================
-- salas
-- =========================================================
create table salas (
  id            uuid primary key default gen_random_uuid(),
  codigo        text not null unique,             -- codigo curto tipo 'XKF3'
  jogo_id       text not null default 'cinema' references jogos(id),
  status        text not null default 'aguardando', -- aguardando | jogando | encerrada
  rodada_atual  int  not null default 0,          -- indice da rodada em andamento (1..9)
  rodadas_alvo  int  not null default 9,          -- quantas rodadas VALIDAS ate o fim
  reservas      jsonb not null default '[]',      -- lista ordenada de atorIds (18)
  dono_id       uuid,                             -- sala_jogadores.id do criador
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index idx_salas_codigo on salas (codigo);

-- =========================================================
-- jogadores da sala (apelido, sem cadastro; id anonimo por baixo)
-- =========================================================
create table sala_jogadores (
  id         uuid primary key default gen_random_uuid(),
  sala_id    uuid not null references salas(id) on delete cascade,
  apelido    text not null,
  pontos     int  not null default 0,
  visto_em   timestamptz not null default now(),  -- heartbeat: >15s = inativo
  criado_em  timestamptz not null default now()
);
create index idx_sala_jogadores_sala on sala_jogadores (sala_id);

-- =========================================================
-- rodadas (uma por ator mostrado; pulada nao conta pro alvo)
-- =========================================================
create table sala_rodadas (
  id           uuid primary key default gen_random_uuid(),
  sala_id      uuid not null references salas(id) on delete cascade,
  indice       int  not null,                     -- 1,2,3... ordem de exibicao
  ator_id      uuid not null references entidades(id),
  status       text not null default 'ativa',     -- ativa | vencida | pulada
  vencedor_id  uuid references sala_jogadores(id),
  pulos        jsonb not null default '[]',       -- ids de quem apertou pular
  criado_em    timestamptz not null default now(),
  resolvido_em timestamptz,
  unique (sala_id, indice)
);
create index idx_sala_rodadas_sala on sala_rodadas (sala_id, indice);

-- =========================================================
-- RLS: leitura publica do estado da sala (todos na sala veem);
-- escrita SO via funcoes SECURITY DEFINER (o servidor-juiz). Sem policy de
-- insert/update direto => cliente nao altera pontos na marra.
-- =========================================================
alter table salas          enable row level security;
alter table sala_jogadores enable row level security;
alter table sala_rodadas   enable row level security;

create policy leitura_publica on salas          for select using (true);
create policy leitura_publica on sala_jogadores for select using (true);
create policy leitura_publica on sala_rodadas   for select using (true);

-- Realtime: habilite replicacao nestas tabelas no painel do Supabase
-- (Database > Replication) ou:
alter publication supabase_realtime add table salas;
alter publication supabase_realtime add table sala_jogadores;
alter publication supabase_realtime add table sala_rodadas;
