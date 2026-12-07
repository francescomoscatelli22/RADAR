-- Radar: parte "social" (mi piace, commenti, ricondivisioni, profili pubblici).
-- Da incollare nel "SQL Editor" di Supabase, una volta sola, DOPO schema.sql e auth.sql.
--
-- Sicurezza: come per i contenuti, RLS attiva e NESSUNA regola pubblica.
-- Legge e scrive solo il server di Radar (chiave "service role"), che controlla
-- chi è l'utente prima di ogni azione (rotte /api/social, /api/comments, /api/me).

-- Il nome che gli altri vedono accanto ai commenti (lo aggiorna il server a ogni azione).
create table if not exists profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  name       text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists likes (
  user_id    uuid not null references auth.users(id) on delete cascade,
  item_id    uuid not null references items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index if not exists likes_item_idx on likes (item_id);
create index if not exists likes_user_idx on likes (user_id, created_at desc);

create table if not exists reposts (
  user_id    uuid not null references auth.users(id) on delete cascade,
  item_id    uuid not null references items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index if not exists reposts_item_idx on reposts (item_id);
create index if not exists reposts_user_idx on reposts (user_id, created_at desc);

create table if not exists comments (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references items(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists comments_item_idx on comments (item_id, created_at);
create index if not exists comments_user_idx on comments (user_id, created_at desc);

-- Contatori di più segnali in una sola richiesta (e se chi guarda ha già messo mi piace / ricondiviso).
create or replace function item_social(ids uuid[], viewer uuid)
returns table (item_id uuid, likes int, comments int, reposts int, liked boolean, reposted boolean)
language sql stable as $$
  select i.id,
    (select count(*)::int from likes l where l.item_id = i.id),
    (select count(*)::int from comments c where c.item_id = i.id),
    (select count(*)::int from reposts r where r.item_id = i.id),
    coalesce((select true from likes l where l.item_id = i.id and l.user_id = viewer), false),
    coalesce((select true from reposts r where r.item_id = i.id and r.user_id = viewer), false)
  from unnest(ids) as i(id);
$$;

alter table profiles enable row level security;
alter table likes    enable row level security;
alter table reposts  enable row level security;
alter table comments enable row level security;

grant usage on schema public to service_role;
grant all on table profiles, likes, reposts, comments to service_role;
grant execute on function item_social(uuid[], uuid) to service_role;
