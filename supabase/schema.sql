-- Youth Chat — Complete Supabase Schema with RLS & Realtime
-- Run this once in Supabase Dashboard -> SQL Editor.

create table if not exists public.chat_users (
  id text primary key,
  name text not null check (char_length(name) between 1 and 60),
  phone text,
  email text,
  avatar_url text,
  cover_url text,
  avatar_color text not null default '#1877f2',
  bio text not null default '' check (char_length(bio) <= 240),
  location text not null default '' check (char_length(location) <= 80),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table if not exists public.social_posts (
  id text primary key,
  author_id text not null references public.chat_users(id) on delete cascade,
  author_name text not null,
  author_avatar_url text,
  author_color text not null default '#1877f2',
  body text not null default '' check (char_length(body) <= 5000),
  image_url text,
  feeling text,
  category text not null default 'feed' check (category in ('feed', 'marketplace', 'watch')),
  price text,
  privacy text not null default 'public' check (privacy in ('public', 'friends')),
  liked_by text[] not null default '{}',
  shares_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create index if not exists idx_social_posts_created on public.social_posts (created_at desc);

create table if not exists public.social_comments (
  id text primary key,
  post_id text not null references public.social_posts(id) on delete cascade,
  author_id text not null references public.chat_users(id) on delete cascade,
  author_name text not null,
  author_avatar_url text,
  author_color text not null default '#1877f2',
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_social_comments_post on public.social_comments (post_id, created_at asc);

create table if not exists public.social_stories (
  id text primary key,
  author_id text not null references public.chat_users(id) on delete cascade,
  author_name text not null,
  author_avatar_url text,
  author_color text not null default '#1877f2',
  text text not null default '' check (char_length(text) <= 280),
  image_url text,
  bg_gradient text not null default 'linear-gradient(135deg, #1877f2 0%, #0a4fa3 100%)',
  created_at timestamptz not null default now()
);

create index if not exists idx_social_stories_created on public.social_stories (created_at desc);

create table if not exists public.social_notifications (
  id text primary key,
  recipient_id text not null references public.chat_users(id) on delete cascade,
  actor_id text not null,
  actor_name text not null,
  actor_avatar_url text,
  actor_color text not null default '#1877f2',
  kind text not null check (kind in ('like', 'comment', 'message')),
  message text not null,
  target_id text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_social_notifications_recipient on public.social_notifications (recipient_id, created_at desc);

create table if not exists public.chat_rooms (
  id text primary key,
  slug text not null unique check (char_length(slug) between 1 and 64),
  name text not null check (char_length(name) between 1 and 48),
  description text not null default '' check (char_length(description) <= 160),
  kind text not null check (kind in ('channel', 'dm')),
  member_ids text[] not null default '{}',
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id text primary key,
  room_id text not null references public.chat_rooms(id) on delete cascade,
  sender_id text not null,
  sender_name text not null,
  sender_color text not null default '#1877f2',
  body text not null check (char_length(body) <= 4000),
  reply_to_id text,
  reply_to_author text,
  reply_to_preview text,
  attachment_url text,
  attachment_name text,
  reactions jsonb not null default '{}'::jsonb,
  edited_at timestamptz,
  deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_room on public.chat_messages (room_id, created_at asc);

-- Enable Row Level Security
alter table public.chat_users enable row level security;
alter table public.social_posts enable row level security;
alter table public.social_comments enable row level security;
alter table public.social_stories enable row level security;
alter table public.social_notifications enable row level security;
alter table public.chat_rooms enable row level security;
alter table public.chat_messages enable row level security;

-- Policies for authenticated client access
drop policy if exists "users_select" on public.chat_users;
create policy "users_select" on public.chat_users for select to authenticated using (true);
drop policy if exists "users_insert_own" on public.chat_users;
create policy "users_insert_own" on public.chat_users for insert to authenticated with check (auth.uid()::text = id);
drop policy if exists "users_update_own" on public.chat_users;
create policy "users_update_own" on public.chat_users for update to authenticated using (auth.uid()::text = id);

drop policy if exists "posts_select" on public.social_posts;
create policy "posts_select" on public.social_posts for select to authenticated using (true);
drop policy if exists "posts_insert_own" on public.social_posts;
create policy "posts_insert_own" on public.social_posts for insert to authenticated with check (auth.uid()::text = author_id);
drop policy if exists "posts_update_auth" on public.social_posts;
create policy "posts_update_auth" on public.social_posts for update to authenticated using (true);
drop policy if exists "posts_delete_own" on public.social_posts;
create policy "posts_delete_own" on public.social_posts for delete to authenticated using (auth.uid()::text = author_id);

drop policy if exists "comments_select" on public.social_comments;
create policy "comments_select" on public.social_comments for select to authenticated using (true);
drop policy if exists "comments_insert_own" on public.social_comments;
create policy "comments_insert_own" on public.social_comments for insert to authenticated with check (auth.uid()::text = author_id);
drop policy if exists "comments_delete_own" on public.social_comments;
create policy "comments_delete_own" on public.social_comments for delete to authenticated using (auth.uid()::text = author_id);

drop policy if exists "stories_select" on public.social_stories;
create policy "stories_select" on public.social_stories for select to authenticated using (true);
drop policy if exists "stories_insert_own" on public.social_stories;
create policy "stories_insert_own" on public.social_stories for insert to authenticated with check (auth.uid()::text = author_id);
drop policy if exists "stories_delete_own" on public.social_stories;
create policy "stories_delete_own" on public.social_stories for delete to authenticated using (auth.uid()::text = author_id);

drop policy if exists "notifs_select_own" on public.social_notifications;
create policy "notifs_select_own" on public.social_notifications for select to authenticated using (auth.uid()::text = recipient_id);
drop policy if exists "notifs_insert_actor" on public.social_notifications;
create policy "notifs_insert_actor" on public.social_notifications for insert to authenticated with check (auth.uid()::text = actor_id);
drop policy if exists "notifs_update_own" on public.social_notifications;
create policy "notifs_update_own" on public.social_notifications for update to authenticated using (auth.uid()::text = recipient_id);

drop policy if exists "rooms_select" on public.chat_rooms;
create policy "rooms_select" on public.chat_rooms for select to authenticated using (kind = 'channel' or auth.uid()::text = any(member_ids));
drop policy if exists "rooms_insert" on public.chat_rooms;
create policy "rooms_insert" on public.chat_rooms for insert to authenticated with check (true);

drop policy if exists "messages_select" on public.chat_messages;
create policy "messages_select" on public.chat_messages for select to authenticated using (
  exists (
    select 1 from public.chat_rooms r
    where r.id = room_id and (r.kind = 'channel' or auth.uid()::text = any(r.member_ids))
  )
);
drop policy if exists "messages_insert" on public.chat_messages;
create policy "messages_insert" on public.chat_messages for insert to authenticated with check (
  auth.uid()::text = sender_id and exists (
    select 1 from public.chat_rooms r
    where r.id = room_id and (r.kind = 'channel' or auth.uid()::text = any(r.member_ids))
  )
);
drop policy if exists "messages_update_own" on public.chat_messages;
create policy "messages_update_own" on public.chat_messages for update to authenticated using (auth.uid()::text = sender_id);
drop policy if exists "messages_delete_own" on public.chat_messages;
create policy "messages_delete_own" on public.chat_messages for delete to authenticated using (auth.uid()::text = sender_id);

-- Starter community group chats
insert into public.chat_rooms (id, slug, name, description, kind, member_ids, created_by)
values
  ('general', 'general', 'Youth Chat Lounge', 'Hang out, share updates, and meet everyone in Youth Chat.', 'channel', '{}', 'system'),
  ('announcements', 'announcements', 'Announcements', 'Community updates and featured highlights.', 'channel', '{}', 'system'),
  ('study-help', 'study-help', 'Study & Tech', 'Share notes, questions, and helpful links.', 'channel', '{}', 'system')
on conflict (id) do nothing;

-- Enable Supabase Realtime on tables
alter publication supabase_realtime add table public.social_posts;
alter publication supabase_realtime add table public.social_comments;
alter publication supabase_realtime add table public.social_stories;
alter publication supabase_realtime add table public.social_notifications;
alter publication supabase_realtime add table public.chat_rooms;
alter publication supabase_realtime add table public.chat_messages;

-- Public Storage bucket for post/profile/story/chat photos
insert into storage.buckets (id, name, public)
values ('youth-chat-media', 'youth-chat-media', true)
on conflict (id) do nothing;

drop policy if exists "media_public_read" on storage.objects;
create policy "media_public_read" on storage.objects for select using (bucket_id = 'youth-chat-media');
drop policy if exists "media_auth_upload" on storage.objects;
create policy "media_auth_upload" on storage.objects for insert to authenticated with check (bucket_id = 'youth-chat-media');
