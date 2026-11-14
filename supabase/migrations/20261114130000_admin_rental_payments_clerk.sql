-- Alinea las dos RPC de pagos administrativos de Vite con la identidad Clerk de Expo.
-- app_uid() conserva compatibilidad con los JWT heredados de Supabase Auth.

-- Visibilidad administrativa de los pagos inquilino -> propietario.
--
-- La tabla public.rental_payment_orders ya permitia lectura a admin y
-- superadmin por RLS, pero no existia ningun listado agregado: el frontend solo
-- consultaba ordenes del propio usuario o de un contrato concreto. Estas dos
-- funciones pagina y resume el circuito completo desde PostgreSQL, igual que
-- list_platform_users / list_platform_administrators.
--
-- Alcance por rol: el superadmin ve toda la plataforma; un admin normal ve solo
-- las ordenes de viviendas cuyo assigned_admin_id es el suyo, que es el mismo
-- criterio que ya aplica fetchAdminRentalTransactions sobre rental_payment_events.

CREATE OR REPLACE FUNCTION public.list_rental_payments_admin(
  p_page integer DEFAULT 0,
  p_page_size integer DEFAULT 25,
  p_search text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_owner_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  contract_id uuid,
  contract_number text,
  property_id uuid,
  property_title text,
  property_location text,
  owner_id uuid,
  owner_name text,
  owner_email text,
  tenant_id uuid,
  tenant_name text,
  tenant_email text,
  tenant_phone text,
  payment_method text,
  status text,
  amount numeric,
  currency text,
  service_fee_amount numeric,
  cleaning_fee_amount numeric,
  tax_amount numeric,
  security_deposit_amount numeric,
  total_due numeric,
  payment_reference text,
  provider_reference text,
  proof_status text,
  completed_at timestamptz,
  created_at timestamptz,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT
    o.id,
    o.contract_id,
    c.contract_number,
    o.property_id,
    p.title,
    p.location,
    o.owner_id,
    owner_user.name,
    owner_user.email,
    o.tenant_id,
    tenant_user.name,
    tenant_user.email,
    tenant_user.phone,
    o.payment_method,
    o.status,
    o.amount,
    o.currency,
    COALESCE(o.service_fee_amount, 0),
    COALESCE(o.cleaning_fee_amount, 0),
    COALESCE(o.tax_amount, 0),
    COALESCE(o.security_deposit_amount, 0),
    COALESCE(o.total_due, o.amount),
    o.payment_reference,
    o.provider_reference,
    (
      SELECT b.status
      FROM public.bank_transfer_proofs AS b
      WHERE b.payment_order_id = o.id
      ORDER BY b.created_at DESC
      LIMIT 1
    ),
    o.completed_at,
    o.created_at,
    count(*) OVER () AS total_count
  FROM public.rental_payment_orders AS o
  LEFT JOIN public.lease_contracts AS c ON c.id = o.contract_id
  LEFT JOIN public.properties AS p ON p.id = o.property_id
  LEFT JOIN public.users AS owner_user ON owner_user.id = o.owner_id
  LEFT JOIN public.users AS tenant_user ON tenant_user.id = o.tenant_id
  WHERE public.is_admin_or_superadmin((SELECT public.app_uid()))
    AND (
      public.is_superadmin((SELECT public.app_uid()))
      OR p.assigned_admin_id = (SELECT public.app_uid())
    )
    AND (p_owner_id IS NULL OR o.owner_id = p_owner_id)
    AND (NULLIF(trim(p_status), '') IS NULL OR o.status = trim(p_status))
    AND (
      NULLIF(trim(p_search), '') IS NULL
      OR p.title ILIKE '%' || trim(p_search) || '%'
      OR p.location ILIKE '%' || trim(p_search) || '%'
      OR tenant_user.name ILIKE '%' || trim(p_search) || '%'
      OR tenant_user.email ILIKE '%' || trim(p_search) || '%'
      OR owner_user.name ILIKE '%' || trim(p_search) || '%'
      OR owner_user.email ILIKE '%' || trim(p_search) || '%'
      OR o.payment_reference ILIKE '%' || trim(p_search) || '%'
      OR o.provider_reference ILIKE '%' || trim(p_search) || '%'
      OR c.contract_number ILIKE '%' || trim(p_search) || '%'
    )
  ORDER BY o.created_at DESC
  LIMIT LEAST(GREATEST(p_page_size, 1), 100)
  OFFSET GREATEST(p_page, 0) * LEAST(GREATEST(p_page_size, 1), 100)
$$;

-- Totales del mismo conjunto que devuelve el listado, para las tarjetas de KPI.
CREATE OR REPLACE FUNCTION public.get_rental_payments_admin_summary(
  p_owner_id uuid DEFAULT NULL
)
RETURNS TABLE (
  total_orders bigint,
  completed_orders bigint,
  pending_orders bigint,
  failed_orders bigint,
  collected_amount numeric,
  pending_amount numeric,
  paying_tenants bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT
    count(*),
    count(*) FILTER (WHERE o.status = 'completed'),
    count(*) FILTER (WHERE o.status IN ('pending', 'awaiting_review', 'processing')),
    count(*) FILTER (WHERE o.status IN ('failed', 'cancelled', 'expired')),
    COALESCE(sum(COALESCE(o.total_due, o.amount)) FILTER (WHERE o.status = 'completed'), 0),
    COALESCE(sum(COALESCE(o.total_due, o.amount)) FILTER (WHERE o.status IN ('pending', 'awaiting_review', 'processing')), 0),
    count(DISTINCT o.tenant_id) FILTER (WHERE o.status = 'completed')
  FROM public.rental_payment_orders AS o
  LEFT JOIN public.properties AS p ON p.id = o.property_id
  WHERE public.is_admin_or_superadmin((SELECT public.app_uid()))
    AND (
      public.is_superadmin((SELECT public.app_uid()))
      OR p.assigned_admin_id = (SELECT public.app_uid())
    )
    AND (p_owner_id IS NULL OR o.owner_id = p_owner_id)
$$;

REVOKE ALL ON FUNCTION public.list_rental_payments_admin(integer, integer, text, text, uuid)
  FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_rental_payments_admin_summary(uuid)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_rental_payments_admin(integer, integer, text, text, uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_rental_payments_admin_summary(uuid)
  TO authenticated;

COMMENT ON FUNCTION public.list_rental_payments_admin(integer, integer, text, text, uuid) IS
  'Pagina los pagos de inquilinos a propietarios para admin (su cartera) y superadmin (toda la plataforma).';
COMMENT ON FUNCTION public.get_rental_payments_admin_summary(uuid) IS
  'Totales de cobro del circuito inquilino-propietario con el mismo alcance por rol que list_rental_payments_admin.';

NOTIFY pgrst, 'reload schema';
