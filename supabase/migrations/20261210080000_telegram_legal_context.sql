create table if not exists public.telegram_context (
  telegram_chat_id bigint primary key,
  user_id uuid references auth.users(id) on delete cascade,
  document_title text not null,
  source text,
  source_url text,
  provision_label text not null,
  provision_number integer,
  source_text text not null,
  updated_at timestamptz not null default now()
);

alter table public.telegram_context enable row level security;

-- The Telegram Edge Function uses the service role after verifying the chat link.
-- No browser client policy is granted, so one Telegram user cannot read another user's context.
revoke all on public.telegram_context from anon, authenticated;
