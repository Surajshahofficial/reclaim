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
  exact_spot text not null default '',
  verification_question text not null default '',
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
drop policy if exists "Profiles readable by authenticated users" on public.profiles;
create policy "Profiles readable by authenticated users" on public.profiles
  for select using (auth.uid() = id or public.is_admin());
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

-- Categories, Locations, Settings (public read, admin write)
drop policy if exists "Public read categories" on public.categories;
create policy "Public read categories" on public.categories for select using (true);
drop policy if exists "Public read locations" on public.locations;
create policy "Public read locations" on public.locations for select using (true);
drop policy if exists "Public read settings" on public.settings;
create policy "Public read settings" on public.settings for select using (true);
drop policy if exists "Admin update settings" on public.settings;
create policy "Admin update settings" on public.settings for update using (public.is_admin());

-- Items
drop policy if exists "Public read non-removed items" on public.items;
create policy "Public read non-removed items" on public.items
  for select using (status <> 'removed' or public.is_admin());
drop policy if exists "Authenticated insert items" on public.items;
create policy "Authenticated insert items" on public.items
  for insert with check (auth.uid() = user_id or public.is_admin());
drop policy if exists "Owner or admin update items" on public.items;
create policy "Owner or admin update items" on public.items
  for update using (auth.uid() = user_id or public.is_admin());
drop policy if exists "Owner or admin delete items" on public.items;
create policy "Owner or admin delete items" on public.items
  for delete using (auth.uid() = user_id or public.is_admin());

-- Claims (claimant, listing owner, or admin can read/update)
drop policy if exists "Claimant or admin read claims" on public.claims;
create policy "Claimant or admin read claims" on public.claims
  for select using (
    auth.uid() = claimant_id
    or public.is_admin()
    or exists (select 1 from public.items i where i.id = item_id and i.user_id = auth.uid())
  );
drop policy if exists "Authenticated insert claims" on public.claims;
create policy "Authenticated insert claims" on public.claims
  for insert with check (auth.uid() = claimant_id);
drop policy if exists "Claimant cancel or admin update claims" on public.claims;
create policy "Claimant cancel or admin update claims" on public.claims
  for update using (
    auth.uid() = claimant_id
    or public.is_admin()
    or exists (select 1 from public.items i where i.id = item_id and i.user_id = auth.uid())
  );

-- Handovers (claimant, listing owner, or admin can read; listing owner or admin can insert)
drop policy if exists "Claimant or admin read handovers" on public.handovers;
create policy "Claimant or admin read handovers" on public.handovers
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.claims c where c.id = claim_id and c.claimant_id = auth.uid()
    )
    or exists (
      select 1 from public.items i where i.id = item_id and i.user_id = auth.uid()
    )
  );
drop policy if exists "Admin insert handovers" on public.handovers;
create policy "Admin insert handovers" on public.handovers
  for insert with check (
    public.is_admin()
    or exists (
      select 1 from public.items i where i.id = item_id and i.user_id = auth.uid()
    )
  );

-- Messages (only participants can read/send)
drop policy if exists "Participants read own messages" on public.messages;
create policy "Participants read own messages" on public.messages
  for select using (auth.uid() = sender_id or auth.uid() = recipient_id);
drop policy if exists "Authenticated send messages" on public.messages;
create policy "Authenticated send messages" on public.messages
  for insert with check (auth.uid() = sender_id);
drop policy if exists "Recipient marks read" on public.messages;
create policy "Recipient marks read" on public.messages
  for update using (auth.uid() = recipient_id);

-- Abuse Reports
drop policy if exists "Authenticated create abuse report" on public.abuse_reports;
create policy "Authenticated create abuse report" on public.abuse_reports
  for insert with check (auth.uid() = reporter_id);
drop policy if exists "Admin read abuse reports" on public.abuse_reports;
create policy "Admin read abuse reports" on public.abuse_reports
  for select using (public.is_admin());
drop policy if exists "Admin update abuse reports" on public.abuse_reports;
create policy "Admin update abuse reports" on public.abuse_reports
  for update using (public.is_admin());

-- Notifications
drop policy if exists "User reads own notifications" on public.notifications;
create policy "User reads own notifications" on public.notifications
  for select using (auth.uid() = user_id);
drop policy if exists "Authenticated insert notifications" on public.notifications;
create policy "Authenticated insert notifications" on public.notifications
  for insert with check (auth.role() = 'authenticated');
drop policy if exists "User marks own notifications read" on public.notifications;
create policy "User marks own notifications read" on public.notifications
  for update using (auth.uid() = user_id);

-- Audit Logs
drop policy if exists "Admin reads audit logs" on public.audit_logs;
create policy "Admin reads audit logs" on public.audit_logs
  for select using (public.is_admin());
drop policy if exists "Authenticated inserts audit logs" on public.audit_logs;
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

-- Backfill profiles for any users created before this schema was run
insert into public.profiles (id, full_name, email, role)
select
  id,
  coalesce(raw_user_meta_data->>'full_name', split_part(email, '@', 1)),
  coalesce(email, ''),
  case
    when lower(coalesce(email, '')) in ('surajsah.ci25@bmsce.ac.in', 'manishg.ci25@bmsce.ac.in') then 'admin'
    else 'user'
  end
from auth.users
on conflict (id) do update
  set role = case
    when lower(coalesce(excluded.email, '')) in ('surajsah.ci25@bmsce.ac.in', 'manishg.ci25@bmsce.ac.in') then 'admin'
    else public.profiles.role
  end;

-- Seed the 8 featured campus items into public.items (if an admin profile exists)
insert into public.items (
  report_type, title, category_id, location_id, description, occurred_at,
  image_url, contact_preference, custody_location, private_details,
  status, report_code, user_id, reporter_name
)
select
  v.report_type, v.title, v.category_id, v.location_id, v.description, now() - (v.days_ago || ' days')::interval,
  v.image_url, 'Through RECLAIM only', v.custody_location, v.private_details,
  'active', v.report_code, p.id, coalesce(nullif(p.full_name, ''), 'Campus Admin')
from (
  values
    ('lost',  'Nothing Phone (3a) White',              'cat_phones',   'loc_canteen',    'White transparent-back Nothing Phone with glyph lights. Last seen near the Canteen juice counter.', 0, 'assets/items/nothing-phone.jpg', '', '', 'RC-NP3A1'),
    ('found', 'Black Frame Prescription Eyeglasses',   'cat_clothing', 'loc_auditorium', 'Black rectangular eyeglasses with silver side detailing found in the 3rd row of the Auditorium.', 1, 'assets/items/eyeglasses.jpg', 'Admin Block Lost & Found Counter', 'Silver cross emblem on temple hinge.', 'RC-EG4K2'),
    ('found', 'SS Custom Cricket Bat (Blue Grip)',     'cat_sports',   'loc_sports',     'English willow SS Custom cricket bat with a bright blue grip left near the Sports Ground pavilion.', 1, 'assets/items/cricket-bat.jpg', 'Sports Department Office', 'Small black tape patch near the bottom of the handle.', 'RC-SS8B7'),
    ('found', 'Student ID Card on Red Lanyard',        'cat_ids',      'loc_gate',       'Found a student ID card in a clear holder with a bright red lanyard near the Main Gate walkway.', 2, 'assets/items/id-card.jpg', 'Main Gate Security Cabin', 'Admission number 6457 printed on front.', 'RC-ID6L9'),
    ('lost',  'Mi 10000mAh Matte Grey Power Bank',     'cat_phones',   'loc_library',    'Slim dark grey Xiaomi Mi power bank left plugged in near the Central Library reading desks.', 2, 'assets/items/power-bank.jpg', '', '', 'RC-MI5P3'),
    ('lost',  'Casio fx-991ES PLUS Scientific Calculator', 'cat_lab',  'loc_classrooms', 'Black Casio fx-991ES PLUS (2nd edition) calculator misplaced after morning lecture in PJ Block.', 3, 'assets/items/calculator.jpg', '', '', 'RC-CS9E4'),
    ('found', 'Navy Blue American Tourister Backpack', 'cat_bags',     'loc_bus',        'Navy blue American Tourister backpack with silver geometric stripes found near the Bus Bay.', 3, 'assets/items/backpack.jpg', 'Admin Block Lost & Found Counter', 'Contains a spiral notebook and USB-C cable inside front zip.', 'RC-AT2N8'),
    ('found', 'Campus Electronics / Gear Item',        'cat_other',    'loc_labs',       'Found unattended near the Laboratories corridor and handed over to the campus lost property desk.', 4, 'assets/items/item-8.avif', 'Admin Block Lost & Found Counter', 'Handed in at evening lab closing.', 'RC-LB7T5')
) as v(report_type, title, category_id, location_id, description, days_ago, image_url, custody_location, private_details, report_code)
cross join lateral (
  select id, full_name from public.profiles where role = 'admin' order by created_at asc limit 1
) p
on conflict (report_code) do nothing;

notify pgrst, 'reload schema';

-- Safe column upgrades if public.items already existed
alter table public.items add column if not exists exact_spot text not null default '';
alter table public.items add column if not exists verification_question text not null default '';
notify pgrst, 'reload schema';
