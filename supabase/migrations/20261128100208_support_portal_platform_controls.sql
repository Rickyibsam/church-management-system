create table if not exists public.platform_church_controls (
  church_id uuid primary key references public.churches(id) on delete cascade,
  access_status text not null default 'active' check (access_status in ('active','suspended')),
  plan_name text not null default 'Free',
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0),
  currency_code char(3) not null default 'PKR',
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly','yearly','free')),
  next_billing_date date,
  admin_notes text,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.platform_support_messages (
  id uuid primary key default gen_random_uuid(),
  church_id uuid references public.churches(id) on delete cascade,
  sender_user_id uuid references auth.users(id) on delete set null,
  sender_label text not null default 'Church User',
  direction text not null check (direction in ('inbound','outbound')),
  message_kind text not null default 'text' check (message_kind in ('text','voice','system','demo_request')),
  body text,
  attachment_path text,
  attachment_name text,
  attachment_mime_type text,
  attachment_size_bytes bigint,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create table if not exists public.platform_login_screen_settings (
  id uuid primary key default gen_random_uuid(),
  church_id uuid references public.churches(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint platform_login_screen_settings_scope_unique unique nulls not distinct (church_id)
);

create table if not exists public.platform_module_catalog (
  module_key text primary key,
  label text not null,
  group_name text not null default 'General',
  icon_name text not null default 'LayoutDashboard',
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.platform_church_modules (
  church_id uuid not null references public.churches(id) on delete cascade,
  module_key text not null references public.platform_module_catalog(module_key) on delete cascade,
  is_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  primary key (church_id,module_key)
);

alter table public.platform_church_controls enable row level security;
alter table public.platform_support_messages enable row level security;
alter table public.platform_login_screen_settings enable row level security;
alter table public.platform_module_catalog enable row level security;
alter table public.platform_church_modules enable row level security;

drop policy if exists "Church members can read active module catalog" on public.platform_module_catalog;
create policy "Church members can read active module catalog"
on public.platform_module_catalog for select to authenticated using (is_active = true);

drop policy if exists "Church members can read own module assignments" on public.platform_church_modules;
create policy "Church members can read own module assignments"
on public.platform_church_modules for select to authenticated
using (exists (
  select 1 from public.church_members cm
  where cm.church_id = platform_church_modules.church_id
    and cm.user_id = (select auth.uid())
    and cm.status = 'active'
));

revoke all on table public.platform_church_controls, public.platform_support_messages,
  public.platform_login_screen_settings from anon, authenticated;
grant all on table public.platform_church_controls, public.platform_support_messages,
  public.platform_login_screen_settings to service_role;

revoke all on table public.platform_module_catalog, public.platform_church_modules from anon;
grant select on table public.platform_module_catalog, public.platform_church_modules to authenticated;
grant all on table public.platform_module_catalog, public.platform_church_modules to service_role;

insert into public.platform_module_catalog(module_key,label,group_name,icon_name,is_active,sort_order)
values
('dashboard','Dashboard','Overview','LayoutDashboard',true,10),
('churches','Churches & Branches','Administration','Church',true,20),
('team','Users & Permissions','Administration','ShieldCheck',true,30),
('members','Members','People','Users',true,40),
('families','Family Register','People','HeartHandshake',true,50),
('certificates','Certificates & Registers','Records','FileBadge',true,60),
('documents','Document Review','Records','FolderLock',true,70),
('attendance','Attendance','Operations','ClipboardList',true,80),
('ministries','Ministries & Teams','People','Users',true,90),
('events','Events & Services','Operations','CalendarDays',true,100),
('pastoral','Pastoral Care','Care','HeartHandshake',true,110),
('finance','Finance & Accounts','Finance','Wallet',true,120),
('donations','Donations','Finance','Banknote',true,130),
('donationTypes','Donation Types','Finance','Tags',true,140),
('assets','Assets & Inventory','Operations','Package',true,150),
('reports','Reports','Insights','FileText',true,160),
('settings','Settings','Administration','Settings',true,170),
('support','Support Inbox','Support','MessageCircle',true,180)
on conflict(module_key) do update set
 label=excluded.label,group_name=excluded.group_name,icon_name=excluded.icon_name,
 is_active=excluded.is_active,sort_order=excluded.sort_order,updated_at=now();

insert into public.platform_login_screen_settings(church_id,settings)
values(null,'{}'::jsonb)
on conflict (church_id) do nothing;
