-- Stickerboard schema: boards, categories, stickers, reactions, memberships.
-- Designed for Supabase (Postgres). Run via supabase CLI or SQL editor.

create extension if not exists "pgcrypto";

-- Boards: a shared workspace, joinable by slug.
create table public.boards (
    id          uuid primary key default gen_random_uuid(),
    slug        text not null unique,
    name        text not null,
    is_locked   boolean not null default false,
    created_by  uuid references auth.users (id) on delete set null,
    created_at  timestamptz not null default now()
);

-- Categories: columns within a board.
create table public.categories (
    id          uuid primary key default gen_random_uuid(),
    board_id    uuid not null references public.boards (id) on delete cascade,
    name        text not null,
    color       text not null,
    position    integer not null default 0,
    created_at  timestamptz not null default now()
);
create index categories_board_idx on public.categories (board_id, position);

-- Stickers: ideas placed in categories.
create table public.stickers (
    id           uuid primary key default gen_random_uuid(),
    board_id     uuid not null references public.boards (id) on delete cascade,
    category_id  uuid not null references public.categories (id) on delete cascade,
    title        text not null,
    description  text,
    color        text,
    author_id    uuid references auth.users (id) on delete set null,
    author_name  text not null,
    position     integer not null default 0,
    created_at   timestamptz not null default now(),
    updated_at   timestamptz not null default now()
);
create index stickers_board_idx on public.stickers (board_id);
create index stickers_category_idx on public.stickers (category_id, position);

-- Touch updated_at automatically.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create trigger stickers_set_updated_at
before update on public.stickers
for each row execute function public.set_updated_at();

-- Reactions: 4 types, one per (sticker, user, type).
create type reaction_type as enum ('like', 'love', 'impact', 'clarify');

create table public.reactions (
    id          uuid primary key default gen_random_uuid(),
    sticker_id  uuid not null references public.stickers (id) on delete cascade,
    user_id     uuid not null references auth.users (id) on delete cascade,
    type        reaction_type not null,
    created_at  timestamptz not null default now(),
    unique (sticker_id, user_id, type)
);
create index reactions_sticker_idx on public.reactions (sticker_id);

-- Memberships: who has access to which board, and at what role.
create type board_role as enum ('admin', 'user');

create table public.memberships (
    board_id    uuid not null references public.boards (id) on delete cascade,
    user_id     uuid not null references auth.users (id) on delete cascade,
    role        board_role not null default 'user',
    created_at  timestamptz not null default now(),
    primary key (board_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id);
