-- Blind mode: when on, visitors only see their own stickers fully —
-- everyone else's are visually blurred in the UI. Admins and the
-- author of a given sticker always see it unblurred. Toggling is
-- broadcast via the existing useRealtimeBoard subscription.
--
-- New boards default to blind = true (per the M12 spec). Boards that
-- already exist at migration time are flipped to false so running
-- sessions keep their current behavior.

alter table public.boards
    add column is_blind boolean not null default true;

update public.boards
    set is_blind = false
    where created_at < now();
