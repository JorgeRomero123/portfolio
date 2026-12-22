-- Blend In (/blend-in): one row per game room.
-- Run this once in the Supabase SQL Editor. Safe to run again.
--
-- `state` holds the whole game, secrets included, so only the API routes (service role key) may
-- read it: RLS on, no policies. Rooms untouched for 24 hours are deleted when a new one is created.

create table if not exists blend_in_rooms (
  code       text        primary key check (code ~ '^[A-Z]{5}$'),
  state      jsonb       not null,
  version    integer     not null,
  updated_at timestamptz not null default now()
);

create index if not exists blend_in_rooms_updated_idx on blend_in_rooms (updated_at);

alter table blend_in_rooms enable row level security;
