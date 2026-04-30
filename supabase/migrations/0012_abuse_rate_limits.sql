-- Abuse hardening — Layer 1: per-user write rate limits.
--
-- Prevents an authed actor (including anonymous Supabase sessions) from
-- looping `insert` on boards / stickers / reactions to bloat the DB.
-- Limits are enforced via BEFORE INSERT triggers that count the current
-- actor's recent rows and raise a clear PostgrestError. The frontend's
-- errorMessage helper already surfaces .message from PostgrestError, so
-- users see e.g. "rate limit: max 60 stickers per minute" in a toast.
--
-- Layer 2 (Cloudflare Turnstile on the create-board form) is tracked in
-- PLAN.md as a separate milestone — it's the right defense against an
-- attacker that rotates anonymous sessions to bypass per-user limits.

-- ---------------------------------------------------------------
-- Supporting indexes — keep count queries fast as tables grow.
-- ---------------------------------------------------------------
create index if not exists boards_created_by_created_at_idx
    on public.boards (created_by, created_at);
create index if not exists stickers_author_created_at_idx
    on public.stickers (author_id, created_at);
create index if not exists reactions_user_created_at_idx
    on public.reactions (user_id, created_at);

-- ---------------------------------------------------------------
-- Boards: ≤ 10 per hour and ≤ 50 per day per created_by.
-- ---------------------------------------------------------------
create or replace function public.enforce_board_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    last_hour int;
    last_day int;
begin
    if new.created_by is null then
        return new;
    end if;
    select count(*) into last_hour
        from public.boards
        where created_by = new.created_by
          and created_at > now() - interval '1 hour';
    if last_hour >= 10 then
        raise exception 'rate limit: max 10 boards per hour';
    end if;
    select count(*) into last_day
        from public.boards
        where created_by = new.created_by
          and created_at > now() - interval '1 day';
    if last_day >= 50 then
        raise exception 'rate limit: max 50 boards per day';
    end if;
    return new;
end;
$$;

create trigger boards_rate_limit
    before insert on public.boards
    for each row execute function public.enforce_board_rate_limit();

-- ---------------------------------------------------------------
-- Stickers: ≤ 60 per minute per author_id, plus a hard cap of
-- ≤ 1000 stickers per board to stop single-board bloat.
-- ---------------------------------------------------------------
create or replace function public.enforce_sticker_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    last_minute int;
    board_total int;
begin
    if new.author_id is not null then
        select count(*) into last_minute
            from public.stickers
            where author_id = new.author_id
              and created_at > now() - interval '1 minute';
        if last_minute >= 60 then
            raise exception 'rate limit: max 60 stickers per minute';
        end if;
    end if;
    select count(*) into board_total
        from public.stickers
        where board_id = new.board_id;
    if board_total >= 1000 then
        raise exception 'board capacity reached: max 1000 stickers per board';
    end if;
    return new;
end;
$$;

create trigger stickers_rate_limit
    before insert on public.stickers
    for each row execute function public.enforce_sticker_rate_limit();

-- ---------------------------------------------------------------
-- Reactions: ≤ 120 per minute per user_id.
-- ---------------------------------------------------------------
create or replace function public.enforce_reaction_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    last_minute int;
begin
    select count(*) into last_minute
        from public.reactions
        where user_id = new.user_id
          and created_at > now() - interval '1 minute';
    if last_minute >= 120 then
        raise exception 'rate limit: max 120 reactions per minute';
    end if;
    return new;
end;
$$;

create trigger reactions_rate_limit
    before insert on public.reactions
    for each row execute function public.enforce_reaction_rate_limit();
