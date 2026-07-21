-- Phase 0 bootstrap migration: proves the migration pipeline end-to-end
-- against a real Postgres instance before any application schema exists.
-- Enables extensions every later module will need:
--   pgcrypto — gen_random_uuid() for UUID v7-adjacent generation helpers
--   pg_trgm  — trigram indexes for search (architecture.md §6, §8.6)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
