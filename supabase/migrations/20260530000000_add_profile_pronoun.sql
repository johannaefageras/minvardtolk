-- Lägg till valfritt pronomen på profilen (hon/han/hen/annat, validering sker i appen).
-- Repots första migration: schema.sql är källa för nya databaser, migrationer
-- uppdaterar redan utrullade.
alter table public.profiles add column if not exists pronoun text;

comment on column public.profiles.pronoun is 'Valfritt pronomen (hon/han/hen/annat). Validering i applikationen. NULL = inget angivet.';
