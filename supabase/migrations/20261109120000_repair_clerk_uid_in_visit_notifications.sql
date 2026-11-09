-- La propuesta de visita inserta public.notifications. El trigger
-- enrich_notification_actor, creado después de la migración a Clerk, llamaba
-- otra vez a auth.uid(): el sub "user_..." no es un UUID y abortaba el acuerdo.
-- También reparamos los demás helpers del 19 de octubre para que el mismo
-- fallo no reaparezca en otras acciones autenticadas.

do $$
declare
  fn record;
begin
  for fn in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.prokind = 'f'
      and p.prosrc ilike '%auth.uid()%'
  loop
    execute replace(pg_get_functiondef(fn.oid), 'auth.uid()', 'public.app_uid()');
  end loop;
end;
$$;

-- El WHEN se evalúa antes de invocar la función del trigger, por lo que
-- reemplazar solo cuerpos de funciones no corrige este segundo cast.
drop trigger if exists notify_superadmins_of_record_change_update on public.users;
create trigger notify_superadmins_of_record_change_update
  after update on public.users
  for each row
  when (
    public.app_uid() is not null
    or (
      old.role is not distinct from new.role
      and old.owner_type is not distinct from new.owner_type
      and old.status is not distinct from new.status
      and old.owner_assigned_plan_type is not distinct from new.owner_assigned_plan_type
    )
  )
  execute function public.notify_superadmins_of_record_change();

-- Falla temprano si una función de aplicación aún intenta convertir el sub
-- de Clerk a UUID. La definición del trigger anterior queda bajo revisión.
do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.prokind = 'f'
      and p.prosrc ilike '%auth.uid()%'
  ) then
    raise exception 'Quedan funciones de la aplicación que usan auth.uid()';
  end if;
end;
$$;
