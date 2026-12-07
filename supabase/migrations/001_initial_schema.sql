-- ============================================================================
-- Ocean Agenda — Schema Inicial (Supabase Free Tier / Postgres + RLS)
-- Salas 2, 3 e 4 | Mentorias Prof. Artur & Prof. Gisele (13:30 - 15:30)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Tipos Enumerados
do $$ begin
  create type user_role as enum ('founder', 'residente', 'mentorado', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type resource_type as enum ('sala', 'mentoria');
exception when duplicate_object then null; end $$;

do $$ begin
  create type booking_status as enum ('approved', 'pending', 'rejected', 'cancelled');
exception when duplicate_object then null; end $$;

-- 2. Perfis de Usuário
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text unique not null,
  startup_or_project text default '',
  role user_role not null default 'mentorado',
  created_at timestamptz not null default now()
);

-- 3. Recursos Reserváveis (Salas + Mentores)
create table if not exists public.resources (
  id text primary key,
  name text not null,
  type resource_type not null,
  description text not null default '',
  capacity int,
  active boolean not null default true
);

-- 4. Reservas (blocos de 30 minutos)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  booking_date date not null,
  start_time time not null,
  end_time time not null,
  booking_type resource_type not null,
  resource_ids text[] not null,
  title text not null,
  justification text default '',
  status booking_status not null default 'pending',
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  rejection_reason text default '',
  created_at timestamptz not null default now(),
  constraint chk_non_empty_resources check (coalesce(array_length(resource_ids, 1), 0) >= 1)
);

create index if not exists idx_bookings_date_status on public.bookings (booking_date, status);
create index if not exists idx_bookings_user on public.bookings (user_id);

-- 5. Função & Trigger de Regras de Negócio e Conflitos
create or replace function public.enforce_booking_rules()
returns trigger
language plpgsql
security definer
as $$
declare
  v_role user_role;
  v_conflict_count int;
  v_rid text;
begin
  -- Validar bloco exato de 30 minutos alinhado em :00 ou :30
  if extract(minute from new.start_time) not in (0, 30) or extract(second from new.start_time) <> 0 then
    raise exception 'Horário de início deve ser múltiplo de 30 minutos (:00 ou :30).';
  end if;

  if new.booking_type = 'sala' then
    if new.end_time <> (new.start_time + interval '30 minutes')
       and new.end_time <> (new.start_time + interval '60 minutes') then
      raise exception 'Salas permitem reservas de 30 minutos ou 1 hora.';
    end if;
  elsif new.end_time <> (new.start_time + interval '30 minutes') then
    raise exception 'Mentorias devem ter duração exata de 30 minutos.';
  end if;

  -- Validar recursos conforme tipo
  if new.booking_type = 'sala' then
    if array_length(new.resource_ids, 1) <> 1 then
      raise exception 'Reserva de sala deve selecionar exatamente 1 sala.';
    end if;
    if not (new.resource_ids[1] = any(array['sala-2', 'sala-3', 'sala-4'])) then
      raise exception 'Sala inválida. Permitidas: Sala 2, Sala 3 ou Sala 4.';
    end if;
    if new.start_time < '08:00'::time or new.end_time > '19:00'::time then
      raise exception 'Salas disponíveis apenas entre 08:00 e 19:00.';
    end if;
  elsif new.booking_type = 'mentoria' then
    if extract(dow from new.booking_date) <> 1 then
      raise exception 'Mentorias com Prof. Artur e Prof. Gisele ocorrem apenas às segundas-feiras.';
    end if;
    if new.start_time < '13:30'::time or new.end_time > '16:30'::time then
      raise exception 'Mentorias ocorrem exclusivamente entre 13:30 e 16:30.';
    end if;
    foreach v_rid in array new.resource_ids loop
      if not (v_rid = any(array['mentoria-artur', 'mentoria-gisele'])) then
        raise exception 'Mentor inválido: %', v_rid;
      end if;
    end loop;
  end if;

  -- Buscar perfil do solicitante
  select role into v_role from public.profiles where id = new.user_id;
  if v_role is null then
    raise exception 'Perfil de usuário não encontrado.';
  end if;

  -- Aprovação automática para Founder/Admin vs On Approve com justificativa
  if tg_op = 'INSERT' then
    if v_role in ('founder', 'admin') then
      new.status := 'approved';
      new.reviewed_at := now();
    else
      if length(trim(coalesce(new.justification, ''))) < 10 then
        raise exception 'Residentes e mentorados devem informar uma justificativa (mín. 10 caracteres).';
      end if;
      new.status := 'pending';
    end if;
  end if;

  -- Prevenir double-booking para reservas ativas (approved ou pending)
  if new.status in ('approved', 'pending') then
    select count(*) into v_conflict_count
    from public.bookings b
    where b.id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
      and b.booking_date = new.booking_date
      and b.status in ('approved', 'pending')
      and b.start_time < new.end_time
      and b.end_time > new.start_time
      and b.resource_ids && new.resource_ids;

    if v_conflict_count > 0 then
      raise exception 'Conflito de horário: este recurso já está reservado ou aguardando aprovação neste bloco.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_booking_rules on public.bookings;
create trigger trg_enforce_booking_rules
  before insert or update on public.bookings
  for each row execute function public.enforce_booking_rules();

-- 6. Trigger para criar profile automaticamente no signup do Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, startup_or_project, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'startup_or_project', ''),
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'mentorado')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 7. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.resources enable row level security;
alter table public.bookings enable row level security;

-- Helper: verificar se usuário autenticado é admin (Daniel)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Políticas de profiles
drop policy if exists "Perfis visíveis para usuários autenticados" on public.profiles;
create policy "Perfis visíveis para usuários autenticados"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Usuário atualiza apenas seu próprio nome e projeto" on public.profiles;
create policy "Usuário atualiza apenas seu próprio nome e projeto"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.profiles where id = auth.uid())
  );

-- Políticas de resources
drop policy if exists "Recursos visíveis para todos autenticados" on public.resources;
create policy "Recursos visíveis para todos autenticados"
  on public.resources for select
  to authenticated
  using (true);

-- Políticas de bookings
drop policy if exists "Reservas visíveis para calendário e painel" on public.bookings;
create policy "Reservas visíveis para calendário e painel"
  on public.bookings for select
  to authenticated
  using (
    status in ('approved', 'pending')
    or user_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "Usuário cria reserva apenas em seu nome" on public.bookings;
create policy "Usuário cria reserva apenas em seu nome"
  on public.bookings for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Dono pode cancelar ou Admin pode aprovar/rejeitar" on public.bookings;
create policy "Dono pode cancelar ou Admin pode aprovar/rejeitar"
  on public.bookings for update
  to authenticated
  using (
    user_id = auth.uid() or public.is_admin()
  )
  with check (
    public.is_admin()
    or (user_id = auth.uid() and status = 'cancelled')
  );
