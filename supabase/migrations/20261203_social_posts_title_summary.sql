-- Add structured post heading (title) and short summary columns to social_posts
alter table public.social_posts
  add column if not exists title text,
  add column if not exists summary text;
