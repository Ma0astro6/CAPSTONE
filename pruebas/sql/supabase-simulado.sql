-- Supabase simulado: roles de la API, esquema extensions y Storage, para probar los SQL sin la base real.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
END $$;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
CREATE SCHEMA extensions; CREATE EXTENSION pgcrypto SCHEMA extensions;
GRANT USAGE ON SCHEMA extensions TO anon, authenticated;
CREATE SCHEMA storage; GRANT USAGE ON SCHEMA storage TO anon, authenticated;
CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean DEFAULT false);
CREATE TABLE storage.objects (id serial PRIMARY KEY, bucket_id text, name text);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON storage.objects TO anon, authenticated; GRANT USAGE ON SEQUENCE storage.objects_id_seq TO anon, authenticated;
GRANT SELECT ON storage.buckets TO anon, authenticated;
CREATE POLICY "trabajadores insert" ON storage.objects FOR INSERT TO anon WITH CHECK (bucket_id = 'trabajadores');
CREATE POLICY "trabajadores select" ON storage.objects FOR SELECT TO anon USING (bucket_id = 'trabajadores');
CREATE POLICY "otro bucket" ON storage.objects FOR SELECT TO anon USING (bucket_id = 'otro');
