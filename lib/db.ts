import postgres from "postgres";

const url =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  "";

declare global {
  // eslint-disable-next-line no-var
  var __sql: ReturnType<typeof postgres> | undefined;
  // eslint-disable-next-line no-var
  var __schemaReady: Promise<void> | undefined;
}

function makeClient() {
  if (!url) {
    throw new Error(
      "Falta DATABASE_URL. En Vercel: Storage → Create Database → Neon y conéctala al proyecto."
    );
  }
  const isLocal = /localhost|127\.0\.0\.1/.test(url);
  return postgres(url, {
    transform: postgres.camel,
    prepare: false,
    max: isLocal ? 5 : 3,
    idle_timeout: 20,
    ssl: isLocal ? false : "require",
    // Las fechas (tipo date) se manejan como texto "YYYY-MM-DD" para evitar corrimientos de zona horaria
    types: {
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
    },
  });
}

export function getSql() {
  if (!global.__sql) global.__sql = makeClient();
  return global.__sql;
}

const SCHEMA = `
create table if not exists users (
  id text primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null default 'EQUIPO',
  created_at timestamptz not null default now()
);
create table if not exists brands (
  id text primary key,
  name text not null,
  slug text not null unique,
  color text not null default '#f5a524',
  website text not null default '',
  voice text not null default '',
  rules text not null default '',
  banned_words text not null default '',
  default_commission real not null default 10,
  webhook_key text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists products (
  id text primary key,
  brand_id text not null references brands(id) on delete cascade,
  name text not null,
  price integer not null default 0,
  url text not null default '',
  benefits text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists creators (
  id text primary key,
  brand_id text not null references brands(id) on delete cascade,
  name text not null,
  whatsapp text not null default '',
  city text not null default '',
  instagram text not null default '',
  tiktok text not null default '',
  rate integer not null default 0,
  stage text not null default 'PROSPECTO',
  contract_signed boolean not null default false,
  contract_url text not null default '',
  product_id text references products(id) on delete set null,
  product_sent_at date,
  tracking_number text not null default '',
  due_date date,
  delivered_at date,
  video_url text not null default '',
  notes text not null default '',
  videos_per_month integer not null default 4,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists activities (
  id text primary key,
  creator_id text not null references creators(id) on delete cascade,
  text text not null,
  author text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists monthly_plans (
  id text primary key,
  brand_id text not null references brands(id) on delete cascade,
  month text not null,
  sales_goal integer not null default 0,
  sales_per_video real not null default 5,
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (brand_id, month)
);
create table if not exists scripts (
  id text primary key,
  brand_id text not null references brands(id) on delete cascade,
  product_id text references products(id) on delete set null,
  creator_id text references creators(id) on delete set null,
  title text not null,
  angle text not null default '',
  hook text not null default '',
  body text not null default '',
  cta text not null default '',
  status text not null default 'BORRADOR',
  month text not null default '',
  week integer not null default 0,
  feedback text not null default '',
  video_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists affiliates (
  id text primary key,
  brand_id text not null references brands(id) on delete cascade,
  name text not null,
  whatsapp text not null default '',
  email text not null default '',
  code text not null unique,
  portal_token text not null unique,
  commission_pct real not null default 10,
  status text not null default 'ACTIVO',
  created_at timestamptz not null default now()
);
create table if not exists clicks (
  id bigserial primary key,
  affiliate_id text not null references affiliates(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists clicks_aff_idx on clicks(affiliate_id, created_at);
create table if not exists sales (
  id text primary key,
  brand_id text not null references brands(id) on delete cascade,
  affiliate_id text references affiliates(id) on delete set null,
  creator_id text references creators(id) on delete set null,
  order_ref text not null default '',
  amount integer not null default 0,
  status text not null default 'PENDIENTE',
  commission integer not null default 0,
  paid boolean not null default false,
  date date not null default current_date,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists sales_brand_idx on sales(brand_id, date);
create table if not exists bonuses (
  id text primary key,
  affiliate_id text not null references affiliates(id) on delete cascade,
  amount integer not null,
  reason text not null default '',
  paid boolean not null default false,
  date date not null default current_date
);
`;

/** Crea las tablas la primera vez (idempotente). */
export async function db() {
  const sql = getSql();
  if (!global.__schemaReady) {
    global.__schemaReady = sql
      .begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(731100)`;
        await tx.unsafe(SCHEMA);
      })
      .then(() => undefined)
      .catch((e) => {
      global.__schemaReady = undefined;
      throw e;
    });
  }
  await global.__schemaReady;
  return sql;
}

export function newId() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 20);
}
