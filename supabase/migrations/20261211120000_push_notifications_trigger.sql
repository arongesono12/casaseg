-- Push para cada notificación nueva.
--
-- Todas las funciones que avisan al usuario (mensajes, acuerdos, contratos,
-- pagos, alertas de vivienda) insertan en public.notifications. Un trigger
-- AFTER INSERT llama por pg_net a la Edge Function send-push-notification con
-- solo el id; la función relee la fila, respeta user_settings y envía por Expo.
--
-- La llamada se autentica con un secreto aleatorio guardado en Supabase Vault.
-- La Edge Function lo valida con push_webhook_secret_valid(), que solo puede
-- ejecutar el service role. Así el secreto no queda escrito en el código.

create extension if not exists pg_net;

-- 1. Secreto compartido (se genera una sola vez).
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'push_webhook_secret') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'push_webhook_secret',
      'Autentica las llamadas del trigger notifications_send_push a send-push-notification.'
    );
  end if;
end;
$$;

-- 2. Validación del secreto para la Edge Function (solo service_role).
create or replace function public.push_webhook_secret_valid(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select decrypted_secret = p_secret
       from vault.decrypted_secrets
      where name = 'push_webhook_secret'
      limit 1),
    false
  ) and length(coalesce(p_secret, '')) > 0;
$$;

revoke all on function public.push_webhook_secret_valid(text) from public, anon, authenticated;
grant execute on function public.push_webhook_secret_valid(text) to service_role;

-- 3. Trigger: encola la llamada HTTP. Nunca bloquea ni hace fallar el insert.
create or replace function private.enqueue_push_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  select decrypted_secret into v_secret
    from vault.decrypted_secrets
   where name = 'push_webhook_secret'
   limit 1;

  if v_secret is null then
    return new;
  end if;

  perform net.http_post(
    url := 'https://oxyvtdmlkkirsjntttod.supabase.co/functions/v1/send-push-notification',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-casaseg-push-secret', v_secret
    ),
    body := jsonb_build_object('notificationId', new.id),
    timeout_milliseconds := 10000
  );
  return new;
exception when others then
  -- Un fallo del push no puede impedir que la notificación se guarde.
  raise warning 'enqueue_push_notification: %', sqlerrm;
  return new;
end;
$$;

revoke all on function private.enqueue_push_notification() from public, anon, authenticated;

drop trigger if exists notifications_send_push on public.notifications;
create trigger notifications_send_push
  after insert on public.notifications
  for each row
  execute function private.enqueue_push_notification();
