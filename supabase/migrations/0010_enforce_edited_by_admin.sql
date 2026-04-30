-- Enforce stickers.edited_by_admin server-side so the column cannot be
-- set or cleared by clients directly. Without this, the existing stickers
-- UPDATE policy lets authors update their own rows including the flag,
-- making the UI signal user-spoofable.
--
-- The trigger derives the flag from the authenticated identity at update
-- time, only on content edits (title or description). Position changes,
-- category moves, and recolors preserve the existing flag.

create or replace function public.set_edited_by_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    -- Only re-derive on content edits; drag/move/recolor preserves the flag.
    if NEW.title is distinct from OLD.title
       or NEW.description is distinct from OLD.description then
        if auth.uid() is null then
            -- Unauthenticated; RLS should already block, preserve as fallback.
            NEW.edited_by_admin := OLD.edited_by_admin;
        elsif auth.uid() = NEW.author_id then
            -- Author re-editing their own sticker clears the flag.
            NEW.edited_by_admin := false;
        elsif public.is_board_admin(NEW.board_id) then
            -- Admin editing someone else's sticker sets the flag.
            NEW.edited_by_admin := true;
        else
            -- RLS should have blocked this; preserve as a final fallback.
            NEW.edited_by_admin := OLD.edited_by_admin;
        end if;
    else
        NEW.edited_by_admin := OLD.edited_by_admin;
    end if;
    return NEW;
end;
$$;

create trigger stickers_set_edited_by_admin
    before update on public.stickers
    for each row execute function public.set_edited_by_admin();
