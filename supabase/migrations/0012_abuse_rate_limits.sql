-- Abuse hardening — Layer 1: per-user write rate limits.
--
-- Prevents an authed actor (including anonymous Supabase sessions) from
-- looping `insert` on boards / stickers / reactions to bloat the DB.
-- Limits are enforced via BEFORE INSERT triggers that count the current
-- actor's recent rows and raise a clear PostgrestError. The frontend's
-- errorMessage helper already surfaces .message from PostgrestError, so
-- users see e.g. "rate limit: max 60 stickers per minute" in a toast.
--
-- Hardening applied to defeat trivial bypasses:
--   * `new.created_at := now()` — ignore any client-supplied timestamp
--     so a spoofed old created_at can't dodge the recent-window count.
--   * Identity comes from `auth.uid()`, not the row's created_by /
--     author_id / user_id columns — decoupled from any future RLS
--     regression that might allow inserting rows under another actor.
--   * `pg_advisory_xact_lock` keyed per-actor serializes concurrent
--     inserts from the same user so two requests can't both observe
--     "count = N - 1" and slip past the threshold.
--   * Idempotent (drop trigger + create or replace function) so this
--     migration can be re-applied safely.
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
-- Make the columns the limiter keys on immutable post-INSERT.
-- Without this, RLS UPDATE policies let admins (or authors for
-- their own stickers) backdate created_at to drop a row out of the
-- count window, or rewrite created_by / author_id / user_id so the
-- row is no longer attributed to the spammer. Either move bypasses
-- the rate limit.
--
-- A column-level REVOKE on these columns is a no-op in Supabase:
-- the `authenticated` role holds UPDATE via a table-level grant,
-- and PostgreSQL only treats column-level REVOKE as effective when
-- the matching column-level GRANT exists. A BEFORE UPDATE trigger
-- that resets these columns to their OLD values is more robust:
-- it works regardless of how grants evolve, fires on every update
-- path, and SECURITY DEFINER lets it run with full privileges.
-- ---------------------------------------------------------------

drop trigger if exists boards_freeze_audit_columns on public.boards;
create or replace function public.boards_freeze_audit_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    return new;
end;
$$;
create trigger boards_freeze_audit_columns
    before update on public.boards
    for each row execute function public.boards_freeze_audit_columns();

drop trigger if exists stickers_freeze_audit_columns on public.stickers;
create or replace function public.stickers_freeze_audit_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    new.created_at := old.created_at;
    new.author_id  := old.author_id;
    return new;
end;
$$;
create trigger stickers_freeze_audit_columns
    before update on public.stickers
    for each row execute function public.stickers_freeze_audit_columns();

drop trigger if exists reactions_freeze_audit_columns on public.reactions;
create or replace function public.reactions_freeze_audit_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    new.created_at := old.created_at;
    new.user_id    := old.user_id;
    return new;
end;
$$;
create trigger reactions_freeze_audit_columns
    before update on public.reactions
    for each row execute function public.reactions_freeze_audit_columns();

-- ---------------------------------------------------------------
-- Boards: ≤ 10 per hour and ≤ 50 per day per authenticated actor.
-- ---------------------------------------------------------------
drop trigger if exists boards_rate_limit on public.boards;

create or replace function public.enforce_board_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    actor uuid := auth.uid();
    last_hour int;
    last_day int;
begin
    -- Skip enforcement for service-role / trusted server inserts.
    if actor is null then
        return new;
    end if;
    -- Server-stamp created_at so a spoofed value can't fall outside
    -- the count window and effectively bypass the limit.
    new.created_at := now();
    -- Serialize concurrent inserts from this actor so two requests
    -- can't both see "count = N - 1" and slip past the threshold.
    perform pg_advisory_xact_lock(
        hashtext('boards_rate_limit:' || actor::text)::bigint
    );
    select count(*) into last_hour
        from public.boards
        where created_by = actor
          and created_at > now() - interval '1 hour';
    if last_hour >= 10 then
        raise exception 'rate limit: max 10 boards per hour';
    end if;
    select count(*) into last_day
        from public.boards
        where created_by = actor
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
-- Stickers: ≤ 60 per minute per authenticated actor, plus a hard
-- cap of ≤ 1000 stickers per board to stop single-board bloat.
-- ---------------------------------------------------------------
drop trigger if exists stickers_rate_limit on public.stickers;

create or replace function public.enforce_sticker_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    actor uuid := auth.uid();
    last_minute int;
    board_total int;
begin
    if actor is not null then
        new.created_at := now();
        perform pg_advisory_xact_lock(
            hashtext('stickers_rate_limit:' || actor::text)::bigint
        );
        select count(*) into last_minute
            from public.stickers
            where author_id = actor
              and created_at > now() - interval '1 minute';
        if last_minute >= 60 then
            raise exception 'rate limit: max 60 stickers per minute';
        end if;
    end if;
    -- Per-board lock so two concurrent inserts on the same board
    -- can't both observe count = 999 and both slip past the cap.
    perform pg_advisory_xact_lock(
        hashtext('stickers_per_board_cap:' || new.board_id::text)::bigint
    );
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
-- Reactions: ≤ 120 per minute per authenticated actor.
-- ---------------------------------------------------------------
drop trigger if exists reactions_rate_limit on public.reactions;

create or replace function public.enforce_reaction_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    actor uuid := auth.uid();
    last_minute int;
begin
    if actor is null then
        return new;
    end if;
    new.created_at := now();
    perform pg_advisory_xact_lock(
        hashtext('reactions_rate_limit:' || actor::text)::bigint
    );
    select count(*) into last_minute
        from public.reactions
        where user_id = actor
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
