-- Gitmapp full-stack örnek şeması: Influencer–marka iş birliği uygulaması (v6.108.0)
-- Supabase SQL düzenleyicisinde çalıştırılabilir. Üretilen uygulamaların <script id="gitmapp-schema">
-- bloğu bu biçimi izler: tablo + RLS açık + rol/sahiplik bazlı politikalar.

do $$ begin create type user_role as enum ('influencer', 'brand', 'admin'); exception when duplicate_object then null; end $$;
do $$ begin create type campaign_status as enum ('draft', 'open', 'closed'); exception when duplicate_object then null; end $$;
do $$ begin create type offer_status as enum ('draft', 'sent', 'accepted', 'rejected', 'completed'); exception when duplicate_object then null; end $$;
do $$ begin create type payment_status as enum ('pending', 'held', 'released', 'refunded'); exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'influencer',
  display_name text not null,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.influencer_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  categories text[] not null default '{}',
  platforms text[] not null default '{}',
  followers integer not null default 0 check (followers >= 0),
  engagement_rate numeric(5,2),
  bio text
);

create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  sector text,
  created_at timestamptz not null default now()
);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  title text not null,
  brief text,
  budget_try integer check (budget_try >= 0),
  deadline date,
  status campaign_status not null default 'draft',
  created_at timestamptz not null default now()
);

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  influencer_id uuid not null references public.profiles(id) on delete cascade,
  price_try integer check (price_try >= 0),
  deliverables_count integer not null default 1,
  status offer_status not null default 'draft',
  created_at timestamptz not null default now(),
  unique (campaign_id, influencer_id)
);

create table if not exists public.deliverables (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers(id) on delete cascade,
  content_url text,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers(id) on delete cascade,
  amount_try integer not null check (amount_try >= 0),
  status payment_status not null default 'pending',
  provider_ref text,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists campaigns_brand_idx on public.campaigns(brand_id);
create index if not exists offers_campaign_idx on public.offers(campaign_id);
create index if not exists offers_influencer_idx on public.offers(influencer_id);

alter table public.profiles enable row level security;
alter table public.influencer_profiles enable row level security;
alter table public.brands enable row level security;
alter table public.campaigns enable row level security;
alter table public.offers enable row level security;
alter table public.deliverables enable row level security;
alter table public.payments enable row level security;
alter table public.messages enable row level security;

-- Yardımcı: teklifin iki tarafından biri mi?
create or replace function public.is_offer_party(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from offers f join campaigns c on c.id = f.campaign_id join brands b on b.id = c.brand_id
    where f.id = o and (f.influencer_id = auth.uid() or b.owner_id = auth.uid())
  );
$$;

create policy "profiller herkese görünür" on public.profiles for select using (auth.role() = 'authenticated');
create policy "kendi profilini yazar" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());

create policy "influencer profilleri görünür" on public.influencer_profiles for select using (auth.role() = 'authenticated');
create policy "kendi influencer profilini yazar" on public.influencer_profiles for all using (id = auth.uid()) with check (id = auth.uid());

create policy "markalar görünür" on public.brands for select using (auth.role() = 'authenticated');
create policy "marka sahibi yazar" on public.brands for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "açık kampanyalar görünür" on public.campaigns for select
  using (status = 'open' or exists (select 1 from brands b where b.id = brand_id and b.owner_id = auth.uid()));
create policy "marka kendi kampanyasını yazar" on public.campaigns for all
  using (exists (select 1 from brands b where b.id = brand_id and b.owner_id = auth.uid()))
  with check (exists (select 1 from brands b where b.id = brand_id and b.owner_id = auth.uid()));

create policy "teklifi taraflar görür" on public.offers for select using (public.is_offer_party(id));
create policy "influencer teklif verir" on public.offers for insert with check (influencer_id = auth.uid());
create policy "taraflar teklifi günceller" on public.offers for update using (public.is_offer_party(id));

create policy "teslimatı taraflar görür" on public.deliverables for select using (public.is_offer_party(offer_id));
create policy "taraflar teslimat yazar" on public.deliverables for all using (public.is_offer_party(offer_id)) with check (public.is_offer_party(offer_id));

-- Ödeme kaydını yalnız sunucu (Edge Function, service role) yazar; taraflar okur.
create policy "ödemeyi taraflar görür" on public.payments for select using (public.is_offer_party(offer_id));

create policy "mesajı taraflar görür" on public.messages for select using (public.is_offer_party(offer_id));
create policy "taraf mesaj yazar" on public.messages for insert with check (sender_id = auth.uid() and public.is_offer_party(offer_id));
