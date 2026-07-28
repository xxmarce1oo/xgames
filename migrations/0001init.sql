-- xgames — migration inicial (0001_init)
-- Nucleo agnostico de jogo: jogos, entidades, tags, puzzles, partidas
-- + camada de audiencia (comeca vazia, ativada por fora quando escalar)
--
-- Regra de escrita: o ETL e a geracao de puzzle rodam com a service_role key,
-- que ignora RLS. O app cliente (anon/authenticated) so LE conteudo e mexe
-- nas proprias partidas. Nunca exponha a service_role no front.

-- =========================================================
-- extensoes
-- =========================================================
create extension if not exists "pgcrypto";   -- gen_random_uuid()

-- =========================================================
-- helper: mantem atualizado_em em dia
-- =========================================================
create or replace function set_atualizado_em()
returns trigger language plpgsql as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

-- =========================================================
-- registro de jogos (o hub le daqui)
-- =========================================================
create table jogos (
  id         text primary key,              -- 'poeltl', 'grid'
  nome       text not null,
  icone      text,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);

-- =========================================================
-- entidades (jogador, filme, musico...)
-- =========================================================
create table entidades (
  id            uuid primary key default gen_random_uuid(),
  tipo          text not null,              -- 'jogador'
  nome          text not null,
  foto_url      text,
  ref_externa   text,                       -- id na API de origem (dedupe do ETL)
  relevancia    numeric not null default 0,
  no_pool       boolean not null default false,
  meta          jsonb   not null default '{}',
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index idx_entidades_tipo on entidades (tipo);
create index idx_entidades_pool on entidades (tipo) where no_pool;              -- sorteio do dia
create unique index uq_entidades_ref on entidades (tipo, ref_externa)
  where ref_externa is not null;                                               -- idempotencia do ETL

create trigger trg_entidades_upd
  before update on entidades
  for each row execute function set_atualizado_em();

-- =========================================================
-- tags (atributos multi-categoria — coracao da validacao)
-- =========================================================
create table tags (
  id          uuid primary key default gen_random_uuid(),
  entidade_id uuid not null references entidades(id) on delete cascade,
  categoria   text not null,   -- 'time','nacao','posicao','liga','confederacao'...
  valor       text not null
);

create unique index uq_tags        on tags (entidade_id, categoria, valor);
create index        idx_tags_busca on tags (categoria, valor);   -- valida celula/atributo
create index        idx_tags_ent   on tags (entidade_id);

-- =========================================================
-- puzzles (um por jogo, por dia)
-- =========================================================
create table puzzles (
  id        uuid primary key default gen_random_uuid(),
  jogo_id   text not null references jogos(id),
  data      date not null,
  config    jsonb not null,   -- poeltl: {"alvo":"<uuid>"} | grid: {"linhas":[...],"colunas":[...]}
  criado_em timestamptz not null default now()
);

create unique index uq_puzzle_dia      on puzzles (jogo_id, data);
create index        idx_puzzles_recente on puzzles (jogo_id, data desc);

-- =========================================================
-- partidas (uma tentativa de um usuario num puzzle)
-- =========================================================
create table partidas (
  id            uuid primary key default gen_random_uuid(),
  puzzle_id     uuid not null references puzzles(id)  on delete cascade,
  usuario_id    uuid not null references auth.users(id) on delete cascade,
  resultado     jsonb not null default '{}',  -- palpites, cores, historico
  tentativas    int   not null default 0,
  acertou       boolean not null default false,
  pontos        int   not null default 0,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create unique index uq_partida_usuario on partidas (puzzle_id, usuario_id);  -- 1 por dia
create index        idx_partidas_user  on partidas (usuario_id);

create trigger trg_partidas_upd
  before update on partidas
  for each row execute function set_atualizado_em();

-- =========================================================
-- audiencia (camada de afinidade — vazia por padrao)
-- Sem linha em audiencia_boost => score 100% global e neutro.
-- =========================================================
create table audiencias (
  id   text primary key,   -- 'global'
  nome text not null
);

create table audiencia_boost (
  audiencia_id  text    not null references audiencias(id) on delete cascade,
  tag_categoria text    not null,
  tag_valor     text    not null,
  fator         numeric not null default 1.0,
  primary key (audiencia_id, tag_categoria, tag_valor)
);

-- =========================================================
-- seeds
-- =========================================================
insert into audiencias (id, nome) values ('global', 'Global')
  on conflict do nothing;

insert into jogos (id, nome, icone) values
  ('poeltl', 'Adivinha o Jogador', 'ti-user-question')
  on conflict do nothing;

-- =========================================================
-- RLS — conteudo publico p/ leitura, partidas privadas por dono
-- =========================================================
alter table jogos           enable row level security;
alter table entidades       enable row level security;
alter table tags            enable row level security;
alter table puzzles         enable row level security;
alter table partidas        enable row level security;
alter table audiencias      enable row level security;
alter table audiencia_boost enable row level security;

create policy leitura_publica on jogos           for select using (true);
create policy leitura_publica on entidades       for select using (true);
create policy leitura_publica on tags            for select using (true);
create policy leitura_publica on puzzles         for select using (true);
create policy leitura_publica on audiencias      for select using (true);
create policy leitura_publica on audiencia_boost for select using (true);

create policy partida_dona_select on partidas
  for select using (auth.uid() = usuario_id);
create policy partida_dona_insert on partidas
  for insert with check (auth.uid() = usuario_id);
create policy partida_dona_update on partidas
  for update using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);