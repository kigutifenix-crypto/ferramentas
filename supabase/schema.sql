-- ============================================================
--  CONTROLE DE FERRAMENTAS — Golden Fenix / Shopping das Academias
--  Execute este script no SQL Editor do Supabase (em ordem)
-- ============================================================

-- ── 1. EXTENSÕES ────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ── 2. PERFIS DE USUÁRIOS (admins do sistema) ───────────────
create table if not exists public.profiles (
  id          uuid primary key references auth.users on delete cascade,
  nome        text not null,
  email       text,
  papel       text not null default 'viewer'
              check (papel in ('admin','gestor','viewer')),
  avatar_url  text,
  ativo       boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, nome, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ── 3. SETORES ──────────────────────────────────────────────
create table if not exists public.setores (
  id         uuid primary key default uuid_generate_v4(),
  nome       text not null unique,
  cor        text default '#6366f1',
  created_at timestamptz not null default now()
);

insert into public.setores (nome, cor) values
  ('Manutenção',    '#F59E0B'),
  ('Elétrica',      '#3B82F6'),
  ('Hidráulica',    '#06B6D4'),
  ('Academia',      '#10B981'),
  ('Administrativo','#8B5CF6'),
  ('Limpeza',       '#EC4899')
on conflict (nome) do nothing;

-- ── 4. FUNCIONÁRIOS ─────────────────────────────────────────
create table if not exists public.funcionarios (
  id           uuid primary key default uuid_generate_v4(),
  nome         text not null,
  cargo        text,
  setor_id     uuid references public.setores(id) on delete set null,
  telefone     text,
  matricula    text unique,
  foto_url     text,
  ativo        boolean not null default true,
  observacoes  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ── 5. CATEGORIAS DE FERRAMENTAS ────────────────────────────
create table if not exists public.categorias_ferramentas (
  id         uuid primary key default uuid_generate_v4(),
  nome       text not null unique,
  icone      text default '🔧',
  cor        text default '#F59E0B',
  created_at timestamptz not null default now()
);

insert into public.categorias_ferramentas (nome, icone, cor) values
  ('Mala de Ferramentas',   '🧰', '#F59E0B'),
  ('Parafusadeira',         '🔩', '#3B82F6'),
  ('Furadeira',             '⚙️', '#8B5CF6'),
  ('Chaves e Alicates',     '🔑', '#10B981'),
  ('Equipamento Elétrico',  '⚡', '#EF4444'),
  ('EPI',                   '🪖', '#F97316'),
  ('Equipamento Hidráulico','💧', '#06B6D4'),
  ('Medição e Teste',       '📏', '#EC4899'),
  ('Outros',                '📦', '#6B7280')
on conflict (nome) do nothing;

-- ── 6. FERRAMENTAS / ITENS ──────────────────────────────────
create table if not exists public.ferramentas (
  id                    uuid primary key default uuid_generate_v4(),
  nome                  text not null,
  descricao             text,
  categoria_id          uuid references public.categorias_ferramentas(id) on delete set null,
  codigo                text unique,
  marca                 text,
  modelo                text,
  potencia              text,
  capacidade            text,
  cor                   text,
  estado                text,
  quantidade_total      integer not null default 1 check (quantidade_total >= 0),
  quantidade_disponivel integer not null default 1 check (quantidade_disponivel >= 0),
  estoque_minimo        integer not null default 1,
  valor_unitario        numeric(10,2),
  foto_url              text,
  status                text not null default 'disponivel'
                        check (status in ('disponivel','em_uso','manutencao','perdida','descartada')),
  localizacao           text,
  observacoes           text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- ── 7. ATRIBUIÇÕES ──────────────────────────────────────────
create table if not exists public.atribuicoes (
  id              uuid primary key default uuid_generate_v4(),
  funcionario_id  uuid not null references public.funcionarios(id) on delete cascade,
  ferramenta_id   uuid not null references public.ferramentas(id) on delete cascade,
  quantidade      integer not null default 1 check (quantidade > 0),
  data_atribuicao timestamptz not null default now(),
  observacoes     text,
  unique (funcionario_id, ferramenta_id)
);

-- ── 8. MOVIMENTAÇÕES ────────────────────────────────────────
create table if not exists public.movimentacoes (
  id                     uuid primary key default uuid_generate_v4(),
  tipo                   text not null check (tipo in ('retirada','devolucao','transferencia','descarte','manutencao','retorno_manutencao')),
  ferramenta_id          uuid not null references public.ferramentas(id) on delete restrict,
  funcionario_id         uuid references public.funcionarios(id) on delete set null,
  funcionario_destino_id uuid references public.funcionarios(id) on delete set null,
  quantidade             integer not null default 1 check (quantidade > 0),
  responsavel_id         uuid references public.profiles(id) on delete set null,
  data_movimentacao      timestamptz not null default now(),
  observacoes            text,
  created_at             timestamptz not null default now()
);

-- ── 8.1. INVENTÁRIOS ─────────────────────────────────────────
create table if not exists public.inventarios (
  id              uuid primary key default uuid_generate_v4(),
  funcionario_id  uuid not null references public.funcionarios(id) on delete cascade,
  responsavel_id  uuid references public.profiles(id) on delete set null,
  data_inventario timestamptz not null default now(),
  detalhes        jsonb not null,
  observacoes     text,
  created_at      timestamptz not null default now()
);

-- ── 9. VIEWS ────────────────────────────────────────────────
create or replace view public.v_alertas_estoque as
  select
    f.id, f.nome, f.codigo,
    f.quantidade_disponivel, f.estoque_minimo, f.quantidade_total,
    (f.estoque_minimo - f.quantidade_disponivel) as quantidade_necessaria,
    c.nome  as categoria,
    c.icone as categoria_icone
  from public.ferramentas f
  left join public.categorias_ferramentas c on c.id = f.categoria_id
  where f.quantidade_disponivel <= f.estoque_minimo
    and f.status not in ('descartada','perdida')
  order by (f.estoque_minimo - f.quantidade_disponivel) desc;

create or replace view public.v_dashboard as
  select
    (select count(*) from public.ferramentas where status != 'descartada')                  as total_ferramentas,
    (select count(*) from public.ferramentas where status = 'disponivel')                   as ferramentas_disponiveis,
    (select coalesce(sum(quantidade), 0) from public.atribuicoes)                           as ferramentas_em_uso,
    (select count(*) from public.ferramentas where status = 'manutencao')                   as ferramentas_manutencao,
    (select count(*) from public.ferramentas where status = 'perdida')                      as ferramentas_perdidas,
    (select count(*) from public.funcionarios where ativo = true)                           as total_funcionarios,
    (select count(*) from public.v_alertas_estoque)                                         as alertas_estoque,
    (select coalesce(sum(quantidade_total * coalesce(valor_unitario,0)),0)
       from public.ferramentas where status != 'descartada')                                as valor_total_patrimonio;

-- ── 10. TRIGGERS updated_at ─────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists trg_ferramentas_updated_at  on public.ferramentas;
drop trigger if exists trg_funcionarios_updated_at on public.funcionarios;
drop trigger if exists trg_profiles_updated_at     on public.profiles;

create trigger trg_ferramentas_updated_at  before update on public.ferramentas  for each row execute procedure public.set_updated_at();
create trigger trg_funcionarios_updated_at before update on public.funcionarios for each row execute procedure public.set_updated_at();
create trigger trg_profiles_updated_at     before update on public.profiles     for each row execute procedure public.set_updated_at();

-- ── 11. ROW LEVEL SECURITY ──────────────────────────────────
alter table public.profiles               enable row level security;
alter table public.setores                enable row level security;
alter table public.funcionarios           enable row level security;
alter table public.categorias_ferramentas enable row level security;
alter table public.ferramentas            enable row level security;
alter table public.atribuicoes            enable row level security;
alter table public.movimentacoes          enable row level security;
alter table public.inventarios            enable row level security;

drop policy if exists "select_profiles"      on public.profiles;
drop policy if exists "select_setores"       on public.setores;
drop policy if exists "select_funcionarios"  on public.funcionarios;
drop policy if exists "select_categorias"    on public.categorias_ferramentas;
drop policy if exists "select_ferramentas"   on public.ferramentas;
drop policy if exists "select_atribuicoes"   on public.atribuicoes;
drop policy if exists "select_movimentacoes" on public.movimentacoes;
drop policy if exists "select_inventarios"   on public.inventarios;
drop policy if exists "admin_profiles"       on public.profiles;
drop policy if exists "admin_setores"        on public.setores;
drop policy if exists "admin_funcionarios"   on public.funcionarios;
drop policy if exists "admin_categorias"     on public.categorias_ferramentas;
drop policy if exists "admin_ferramentas"    on public.ferramentas;
drop policy if exists "admin_atribuicoes"    on public.atribuicoes;
drop policy if exists "admin_movimentacoes"  on public.movimentacoes;
drop policy if exists "admin_inventarios"    on public.inventarios;
drop policy if exists "own_profile"          on public.profiles;

-- Funcao auxiliar: le o papel sem acionar RLS
-- security definer = executa como dono da funcao, bypassando o RLS
create or replace function public.get_my_role()
returns text language sql security definer set search_path = public stable as $$
  select papel from public.profiles where id = auth.uid()
$$;

create policy "select_profiles"      on public.profiles               for select using (auth.role() = 'authenticated');
create policy "select_setores"       on public.setores                for select using (auth.role() = 'authenticated');
create policy "select_funcionarios"  on public.funcionarios           for select using (auth.role() = 'authenticated');
create policy "select_categorias"    on public.categorias_ferramentas for select using (auth.role() = 'authenticated');
create policy "select_ferramentas"   on public.ferramentas            for select using (auth.role() = 'authenticated');
create policy "select_atribuicoes"   on public.atribuicoes            for select using (auth.role() = 'authenticated');
create policy "select_movimentacoes" on public.movimentacoes          for select using (auth.role() = 'authenticated');
create policy "select_inventarios"   on public.inventarios            for select using (auth.role() = 'authenticated');

create policy "admin_profiles"      on public.profiles               for all using (public.get_my_role() in ('admin','gestor'));
create policy "admin_setores"       on public.setores                for all using (public.get_my_role() in ('admin','gestor'));
create policy "admin_funcionarios"  on public.funcionarios           for all using (public.get_my_role() in ('admin','gestor'));
create policy "admin_categorias"    on public.categorias_ferramentas for all using (public.get_my_role() in ('admin','gestor'));
create policy "admin_ferramentas"   on public.ferramentas            for all using (public.get_my_role() in ('admin','gestor'));
create policy "admin_atribuicoes"   on public.atribuicoes            for all using (public.get_my_role() in ('admin','gestor'));
create policy "admin_movimentacoes" on public.movimentacoes          for all using (public.get_my_role() in ('admin','gestor'));
create policy "admin_inventarios"   on public.inventarios            for all using (public.get_my_role() in ('admin','gestor'));

-- Qualquer usuario pode atualizar o proprio perfil
create policy "own_profile" on public.profiles for update using (id = auth.uid());

-- ── 12. ÍNDICES ─────────────────────────────────────────────
create index if not exists idx_atribuicoes_funcionario  on public.atribuicoes(funcionario_id);
create index if not exists idx_atribuicoes_ferramenta   on public.atribuicoes(ferramenta_id);
create index if not exists idx_movimentacoes_ferramenta on public.movimentacoes(ferramenta_id);
create index if not exists idx_movimentacoes_funcionario on public.movimentacoes(funcionario_id);
create index if not exists idx_movimentacoes_data       on public.movimentacoes(data_movimentacao desc);
create index if not exists idx_ferramentas_status       on public.ferramentas(status);
create index if not exists idx_ferramentas_categoria    on public.ferramentas(categoria_id);
create index if not exists idx_inventarios_funcionario  on public.inventarios(funcionario_id);
create index if not exists idx_inventarios_data         on public.inventarios(data_inventario desc);
