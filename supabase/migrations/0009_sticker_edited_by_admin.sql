-- Track when an admin has edited someone else's sticker so the UI can
-- surface a subtle "edited by admin" indicator. The flag is maintained
-- by the application layer in updateSticker:
--   * cleared (false) when the original author edits their own sticker
--   * set (true)    when an admin edits a sticker they did not author
-- RLS already permits admins to update any sticker on their board
-- (see "stickers: authors edit own, admins edit any" in 0002_rls.sql),
-- so no policy changes are needed.

alter table public.stickers
    add column edited_by_admin boolean not null default false;
