-- 1.12.2026 — "לא רלוונטי ל-CRM".
--     node scripts/run-sql.mjs supabase/crm.sql
--
-- כשמסמנים ליד כ"טופל" המערכת שואלת אם הוא הוזן ב-CRM. שתי תשובות: "הוזן" (crm_entered)
-- או "לא רלוונטי" (crm_not_relevant) — ליד שאין מה להזין עליו. בלי העמודה הזו ליד כזה
-- נראה לנצח כמו ליד שעוד מחכה להזנה. השניים אינם דולקים יחד; הממשק מכבה את האחד כשמדליקים את השני.
alter table public.leads add column if not exists crm_not_relevant boolean not null default false;
