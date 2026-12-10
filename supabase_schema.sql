-- ============================================================================
-- RECLAIM — BMSCE Lost & Found
-- Complete Supabase PostgreSQL Schema, RLS Policies & Storage Setup
-- Paste and run this entire script in Supabase Dashboard -> SQL Editor
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Profiles (linked 1-to-1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  member_type text not null default 'Student',
  department text not null default '',
  usn text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now()
);

-- Helper to check admin role without RLS recursion
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Automatically create a profile row when a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_role text;
begin
  if lower(coalesce(new.email, '')) in ('surajsah.ci25@bmsce.ac.in', 'manishg.ci25@bmsce.ac.in') then
    assigned_role := 'admin';
  else
    assigned_role := 'user';
  end if;

  insert into public.profiles (id, full_name, email, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    assigned_role
  )
  on conflict (id) do update
    set role = excluded.role;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Categories & Locations
create table if not exists public.categories (
  id text primary key,
  name text not null
);

insert into public.categories (id, name) values
  ('cat_phones', 'Phones & Electronics'),
  ('cat_bags', 'Bags & Backpacks'),
  ('cat_ids', 'ID Cards & Wallets'),
  ('cat_books', 'Books & Stationery'),
  ('cat_keys', 'Keys'),
  ('cat_clothing', 'Clothing & Accessories'),
  ('cat_watches', 'Watches & Jewellery'),
  ('cat_sports', 'Sports Equipment'),
  ('cat_lab', 'Lab & Technical Equipment'),
  ('cat_other', 'Other')
on conflict (id) do nothing;

create table if not exists public.locations (
  id text primary key,
  name text not null
);

insert into public.locations (id, name) values
  ('loc_gate', 'Main Gate'),
  ('loc_library', 'Central Library'),
  ('loc_canteen', 'Canteen / Food Court'),
  ('loc_auditorium', 'Auditorium'),
  ('loc_classrooms', 'Classrooms & Corridors'),
  ('loc_labs', 'Laboratories'),
  ('loc_sports', 'Sports Ground'),
  ('loc_parking', 'Parking Area'),
  ('loc_bus', 'Bus Bay'),
  ('loc_hostel', 'Hostel Premises'),
  ('loc_admin', 'Admin Block'),
  ('loc_other', 'Other / Not sure')
on conflict (id) do nothing;

-- 3. Items
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  report_type text not null check (report_type in ('lost', 'found')),
  title text not null,
  category_id text not null references public.categories(id),
  location_id text not null references public.locations(id),
  description text not null,
  occurred_at timestamptz not null default now(),
  image_url text not null default '',
  contact_preference text not null default 'Through RECLAIM only',
  custody_location text not null default '',
  private_details text not null default '',
  admin_note text not null default '',
  status text not null default 'active' check (
    status in ('pending_review', 'changes_requested', 'active', 'rejected', 'claim_pending', 'handover_pending', 'recovered', 'removed')
  ),
  report_code text not null unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reporter_name text not null default '',
  created_at timestamptz not null default now()
);

-- 4. Claims
create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  item_title text not null,
  claimant_id uuid not null references public.profiles(id) on delete cascade,
  claimant_name text not null,
  claimant_email text not null,
  ownership_details text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled', 'handed_over')),
  admin_feedback text not null default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- 5. Handovers (6-digit codes valid for 30 mins)
create table if not exists public.handovers (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  code text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- 6. Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_key text not null,
  item_id uuid not null references public.items(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_name text not null,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  recipient_name text not null,
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 7. Abuse Reports
create table if not exists public.abuse_reports (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  item_title text not null,
  report_code text not null,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reporter_name text not null,
  reason text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

-- 8. Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 9. Audit Logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_name text not null,
  action text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

-- 10. Settings
create table if not exists public.settings (
  id int primary key default 1,
  hero_image_url text not null default '',
  contact_email text not null default 'lostandfound@bmsce.ac.in',
  contact_phone text not null default '+91 80 2662 2130'
);

insert into public.settings (id, hero_image_url, contact_email, contact_phone)
values (1, '', 'lostandfound@bmsce.ac.in', '+91 80 2662 2130')
on conflict (id) do nothing;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.locations enable row level security;
alter table public.items enable row level security;
alter table public.claims enable row level security;
alter table public.handovers enable row level security;
alter table public.messages enable row level security;
alter table public.abuse_reports enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.settings enable row level security;

-- Profiles
create policy "Profiles readable by authenticated users" on public.profiles
  for select using (auth.uid() = id or public.is_admin());
create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

-- Categories, Locations, Settings (public read, admin write)
create policy "Public read categories" on public.categories for select using (true);
create policy "Public read locations" on public.locations for select using (true);
create policy "Public read settings" on public.settings for select using (true);
create policy "Admin update settings" on public.settings for update using (public.is_admin());

-- Items
create policy "Public read non-removed items" on public.items
  for select using (status <> 'removed' or public.is_admin());
create policy "Authenticated insert items" on public.items
  for insert with check (auth.uid() = user_id or public.is_admin());
create policy "Owner or admin update items" on public.items
  for update using (auth.uid() = user_id or public.is_admin());
create policy "Owner or admin delete items" on public.items
  for delete using (auth.uid() = user_id or public.is_admin());

-- Claims
create policy "Claimant or admin read claims" on public.claims
  for select using (auth.uid() = claimant_id or public.is_admin());
create policy "Authenticated insert claims" on public.claims
  for insert with check (auth.uid() = claimant_id);
create policy "Claimant cancel or admin update claims" on public.claims
  for update using (auth.uid() = claimant_id or public.is_admin());

-- Handovers
create policy "Claimant or admin read handovers" on public.handovers
  for select using (
    public.is_admin() or exists (
      select 1 from public.claims c where c.id = claim_id and c.claimant_id = auth.uid()
    )
  );
create policy "Admin insert handovers" on public.handovers
  for insert with check (public.is_admin());

-- Messages (only participants can read/send)
create policy "Participants read own messages" on public.messages
  for select using (auth.uid() = sender_id or auth.uid() = recipient_id);
create policy "Authenticated send messages" on public.messages
  for insert with check (auth.uid() = sender_id);
create policy "Recipient marks read" on public.messages
  for update using (auth.uid() = recipient_id);

-- Abuse Reports
create policy "Authenticated create abuse report" on public.abuse_reports
  for insert with check (auth.uid() = reporter_id);
create policy "Admin read abuse reports" on public.abuse_reports
  for select using (public.is_admin());

-- Notifications
create policy "User reads own notifications" on public.notifications
  for select using (auth.uid() = user_id);
create policy "Authenticated insert notifications" on public.notifications
  for insert with check (auth.role() = 'authenticated');
create policy "User marks own notifications read" on public.notifications
  for update using (auth.uid() = user_id);

-- Audit Logs
create policy "Admin reads audit logs" on public.audit_logs
  for select using (public.is_admin());
create policy "Authenticated inserts audit logs" on public.audit_logs
  for insert with check (auth.role() = 'authenticated');

-- ============================================================================
-- STORAGE BUCKET (item-photos)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('item-photos', 'item-photos', true)
on conflict (id) do nothing;

drop policy if exists "Public read item photos" on storage.objects;
create policy "Public read item photos" on storage.objects
  for select to public using (bucket_id = 'item-photos');

drop policy if exists "Authenticated upload item photos" on storage.objects;
create policy "Authenticated upload item photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'item-photos');

drop policy if exists "Authenticated delete own item photos" on storage.objects;
create policy "Authenticated delete own item photos" on storage.objects
  for delete to authenticated using (bucket_id = 'item-photos' and auth.uid() = owner);

-- ============================================================================
-- PROMOTE ADMIN ACCOUNTS (also auto-assigned on signup by handle_new_user):
-- ============================================================================
insert into public.profiles (id, full_name, email, role)
select
  id,
  coalesce(raw_user_meta_data->>'full_name', split_part(email, '@', 1)),
  email,
  'admin'
from auth.users
where lower(email) in ('surajsah.ci25@bmsce.ac.in', 'manishg.ci25@bmsce.ac.in')
on conflict (id) do update
  set role = 'admin',
      email = excluded.email;
