-- =====================================================================
-- ARROW ATHLETICS — 0006 : séries réellement faites (prévu vs fait)
-- À lancer dans Supabase > SQL Editor (après 0001 → 0005).
-- =====================================================================
-- Pour chaque exercice d'une séance, on garde le détail série par série :
--   [{ "reps": "8", "load": "82.5", "done": true }, ...]
-- Les champs sets / reps / load existants restent le PRÉVU.

alter table public.session_exercises
  add column if not exists set_logs jsonb not null default '[]'::jsonb;
