-- Esquema inicial: presentes, fotos, presentes simbólicos, rascunhos,
-- imagens, experiências (buquê) e pedidos (pagamento Pix, fase seguinte).
-- Os donos são identificados pelo id de usuário do Clerk (owner_id).

create table images (
  id          text primary key,
  owner_id    text not null,
  full_url    text not null,
  thumb_url   text not null,
  width       integer not null check (width > 0),
  height      integer not null check (height > 0),
  created_at  timestamptz not null default now()
);
create index images_owner_idx on images (owner_id, created_at);

create table presents (
  id                text primary key,
  owner_id          text not null,
  -- Plano liberado pelo pagamento (null enquanto não houver cobrança).
  plan              text check (plan in ('para-sempre', 'completo')),
  -- 'removed' é usado pela moderação: o link deixa de abrir.
  status            text not null default 'published' check (status in ('published', 'removed')),
  schema_version    integer not null default 1,
  creator_name      text not null,
  recipient_name    text not null,
  relationship_date date not null,
  letter_message    text not null,
  letter_signature  text not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index presents_owner_idx on presents (owner_id, created_at desc);

create table present_photos (
  present_id  text not null references presents (id) on delete cascade,
  id          text not null,
  image_id    text not null references images (id),
  title       text not null default '',
  message     text not null default '',
  position    integer not null,
  primary key (present_id, id)
);
create index present_photos_image_idx on present_photos (image_id);

create table present_gifts (
  present_id  text not null references presents (id) on delete cascade,
  id          text not null,
  type        text not null check (type in ('vale', 'bilhete', 'promessa', 'pista')),
  title       text not null,
  message     text not null default '',
  position    integer not null,
  primary key (present_id, id)
);

-- O conteúdo do rascunho fica em JSON: ele muda a cada tecla e pode estar
-- incompleto. Só a publicação grava as tabelas normalizadas acima.
create table drafts (
  id                    text primary key,
  owner_id              text not null,
  revision              integer not null default 0,
  editor_step           integer not null default 0,
  published_present_id  text references presents (id) on delete set null,
  content               jsonb not null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index drafts_owner_idx on drafts (owner_id, updated_at desc);
-- No máximo um rascunho de edição por presente publicado.
create unique index drafts_owner_present_idx on drafts (owner_id, published_present_id)
  where published_present_id is not null;

create table experiences (
  id              text primary key,
  type            text not null,
  owner_id        text not null,
  status          text not null default 'published' check (status in ('published', 'removed')),
  schema_version  integer not null default 1,
  config          jsonb not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index experiences_owner_idx on experiences (owner_id, created_at desc);

-- Pedidos de pagamento (Pix via Mercado Pago). Usado na fase de pagamento.
create table orders (
  id                   text primary key,
  owner_id             text not null,
  present_id           text references presents (id) on delete set null,
  plan                 text not null check (plan in ('para-sempre', 'completo')),
  amount_cents         integer not null check (amount_cents > 0),
  currency             text not null default 'BRL',
  status               text not null default 'pending'
                         check (status in ('pending', 'paid', 'expired', 'cancelled', 'refunded')),
  provider             text not null default 'mercadopago',
  provider_payment_id  text unique,
  expires_at           timestamptz,
  paid_at              timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index orders_owner_idx on orders (owner_id, created_at desc);
