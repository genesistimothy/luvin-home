-- The /contact form has separate Email and Phone fields. Until now the phone number was
-- appended to the message text; store it in its own column instead.
-- Additive and nullable: code that does not know about the column keeps working.
-- Existing rows keep phone = null (the only existing inquiry has no phone number).
alter table public.inquiries add column if not exists phone text;
