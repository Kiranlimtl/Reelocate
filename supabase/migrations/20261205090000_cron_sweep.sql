-- Every minute, POST /reels/process (design decision 5). Picks up anything the submit kick missed.
-- Needs two Vault secrets, created once by hand so the key never lands in git (see docs/backend.md):
--   select vault.create_secret('https://<ref>.supabase.co', 'project_url');
--   select vault.create_secret('<legacy service_role JWT>', 'service_role_key');
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule('process-reels', '* * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/reels/process',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000 -- a batch of 5 can take a while; don't drop the connection mid-batch
  );
$$);
