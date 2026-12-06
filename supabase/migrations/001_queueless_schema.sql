-- ============================================================================
-- QUEUELESS — Supabase PostgreSQL Schema, RLS Policies, RPCs & Realtime Setup
-- Run this complete script in your Supabase Dashboard -> SQL Editor -> Run.
-- ============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Tables
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 100),
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'org_admin', 'staff', 'platform_admin')),
  org_id text,
  branch_id text,
  assigned_counter_id text,
  assigned_service_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- PII-isolated table (only owner or platform_admin can read/write)
CREATE TABLE IF NOT EXISTS public.user_private_info (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 200),
  phone text NOT NULL DEFAULT '' CHECK (char_length(phone) <= 32),
  email_verified boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.organizations (
  id text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  category text NOT NULL CHECK (category IN ('Healthcare', 'Banking', 'Education', 'Government', 'Hospitality', 'Diagnostics')),
  city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 80),
  address text NOT NULL CHECK (char_length(address) BETWEEN 4 AND 200),
  owner_id uuid NOT NULL REFERENCES public.profiles(id),
  active_counters integer NOT NULL DEFAULT 1 CHECK (active_counters >= 0 AND active_counters <= 500),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.branches (
  id text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  org_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 80),
  address text NOT NULL CHECK (char_length(address) BETWEEN 4 AND 200),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.services (
  id text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  org_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  category text NOT NULL CHECK (char_length(category) BETWEEN 2 AND 80),
  prefix text NOT NULL CHECK (char_length(prefix) BETWEEN 1 AND 6),
  avg_duration_min integer NOT NULL DEFAULT 6 CHECK (avg_duration_min BETWEEN 1 AND 240),
  active_counters integer NOT NULL DEFAULT 1 CHECK (active_counters BETWEEN 0 AND 200),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.counters (
  id text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  org_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  service_id text NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  staff_uid uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  staff_name text,
  status text NOT NULL DEFAULT 'Online' CHECK (status IN ('Online', 'Busy', 'Paused', 'Offline')),
  current_token_id text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.staff_members (
  uid uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  org_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 100),
  counter_id text NOT NULL,
  service_id text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  served_count integer NOT NULL DEFAULT 0 CHECK (served_count >= 0),
  avg_service_min numeric(6,2) NOT NULL DEFAULT 6.0 CHECK (avg_service_min >= 0 AND avg_service_min <= 240),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, uid)
);

CREATE TABLE IF NOT EXISTS public.queues (
  id text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  org_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  service_id text NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  service_name text NOT NULL CHECK (char_length(service_name) BETWEEN 2 AND 120),
  current_serving_number integer NOT NULL DEFAULT 100 CHECK (current_serving_number >= 0),
  next_ticket_number integer NOT NULL DEFAULT 101 CHECK (next_ticket_number >= 1),
  waiting_count integer NOT NULL DEFAULT 0 CHECK (waiting_count >= 0),
  active_counters integer NOT NULL DEFAULT 1 CHECK (active_counters >= 0),
  avg_duration_min integer NOT NULL DEFAULT 6 CHECK (avg_duration_min >= 1),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.queue_tokens (
  id text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  token_code text NOT NULL CHECK (char_length(token_code) BETWEEN 2 AND 24),
  org_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  org_name text NOT NULL,
  branch_id text NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  branch_name text NOT NULL,
  service_id text NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  service_name text NOT NULL,
  customer_uid uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  customer_name text NOT NULL,
  queue_id text NOT NULL REFERENCES public.queues(id) ON DELETE CASCADE,
  ticket_number integer NOT NULL CHECK (ticket_number >= 1),
  position integer NOT NULL CHECK (position >= 0),
  status text NOT NULL DEFAULT 'Waiting' CHECK (status IN ('Waiting', 'Called', 'Serving', 'Completed', 'Cancelled', 'Skipped')),
  estimated_wait_min integer NOT NULL DEFAULT 5 CHECK (estimated_wait_min >= 0),
  counter_id text,
  counter_name text,
  staff_uid uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  skip_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.service_events (
  id text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  org_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id text NOT NULL,
  service_id text NOT NULL,
  token_id text NOT NULL,
  token_code text NOT NULL,
  staff_uid uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  staff_name text NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('Called', 'Serving', 'Completed', 'Skipped', 'Cancelled', 'Transferred')),
  wait_duration_min numeric(8,2) NOT NULL DEFAULT 0 CHECK (wait_duration_min >= 0),
  service_duration_min numeric(8,2) NOT NULL DEFAULT 0 CHECK (service_duration_min >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 400),
  type text NOT NULL CHECK (type IN ('joined', 'called', 'approaching', 'delay', 'completed', 'cancelled')),
  token_id text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.prediction_records (
  id text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  org_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_id text NOT NULL,
  queue_id text NOT NULL,
  customers_ahead integer NOT NULL CHECK (customers_ahead >= 0),
  active_counters integer NOT NULL CHECK (active_counters >= 0),
  predicted_wait_min integer NOT NULL CHECK (predicted_wait_min >= 0),
  actual_wait_min numeric(8,2) CHECK (actual_wait_min IS NULL OR actual_wait_min >= 0),
  model_version text NOT NULL,
  anomaly_flag boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.analytics_snapshots (
  id text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  org_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  date_key text NOT NULL,
  total_served integer NOT NULL DEFAULT 0,
  avg_wait_min numeric(8,2) NOT NULL DEFAULT 0,
  avg_service_min numeric(8,2) NOT NULL DEFAULT 0,
  peak_hour text NOT NULL DEFAULT '11:00',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for fast queue lookups
CREATE INDEX IF NOT EXISTS idx_queue_tokens_queue_status ON public.queue_tokens (queue_id, status, ticket_number);
CREATE INDEX IF NOT EXISTS idx_queue_tokens_customer ON public.queue_tokens (customer_uid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_queue_tokens_org ON public.queue_tokens (org_id, ticket_number);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_events_org ON public.service_events (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_prediction_records_org ON public.prediction_records (org_id, created_at DESC);

-- 3. Security Helper Functions (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (auth.jwt() ->> 'email') = 'mallicktusar2007@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'platform_admin'
    ),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_owner(target_org_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organizations
    WHERE id = target_org_id AND owner_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_staff(target_org_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_members
    WHERE org_id = target_org_id AND uid = auth.uid() AND active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_platform_admin()
    OR public.is_org_owner(target_org_id)
    OR public.is_org_staff(target_org_id);
$$;

-- 4. Auth Trigger: Auto-create profile & isolated PII record on signup
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_name text;
  v_requested_role text;
  v_assigned_role text;
BEGIN
  v_display_name := LEFT(
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''),
      NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
      SPLIT_PART(COALESCE(NEW.email, 'user'), '@', 1)
    ),
    100
  );

  v_requested_role := COALESCE(NEW.raw_user_meta_data ->> 'requested_role', 'customer');

  IF NEW.email = 'mallicktusar2007@gmail.com' THEN
    v_assigned_role := 'platform_admin';
  ELSIF v_requested_role IN ('customer', 'org_admin', 'staff') THEN
    v_assigned_role := v_requested_role;
  ELSE
    v_assigned_role := 'customer';
  END IF;

  INSERT INTO public.profiles (id, display_name, role)
  VALUES (NEW.id, v_display_name, v_assigned_role)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_private_info (user_id, email, phone, email_verified)
  VALUES (NEW.id, COALESCE(NEW.email, ''), COALESCE(NEW.phone, ''), COALESCE(NEW.email_confirmed_at IS NOT NULL, false))
  ON CONFLICT (user_id) DO UPDATE
  SET email = EXCLUDED.email,
      email_verified = EXCLUDED.email_verified,
      updated_at = now();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Prevent non-platform-admins from escalating their own role via direct table update
CREATE OR REPLACE FUNCTION public.guard_profile_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Only platform administrators may modify account roles.';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_role_change ON public.profiles;
CREATE TRIGGER trg_guard_profile_role_change
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_role_change();

-- 5. Transactional Queue RPCs (Concurrency-Safe Row Locking)
CREATE OR REPLACE FUNCTION public.recalculate_queue_positions_internal(p_queue_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_counters integer;
  v_avg_dur integer;
  v_pos integer := 0;
  v_rec RECORD;
BEGIN
  SELECT GREATEST(1, active_counters), GREATEST(1, avg_duration_min)
  INTO v_counters, v_avg_dur
  FROM public.queues
  WHERE id = p_queue_id;

  FOR v_rec IN
    SELECT id FROM public.queue_tokens
    WHERE queue_id = p_queue_id AND status = 'Waiting'
    ORDER BY ticket_number ASC
  LOOP
    v_pos := v_pos + 1;
    UPDATE public.queue_tokens
    SET position = v_pos,
        estimated_wait_min = GREATEST(1, ROUND((v_pos::numeric * v_avg_dur) / v_counters)::integer),
        updated_at = now()
    WHERE id = v_rec.id;
  END LOOP;

  UPDATE public.queues
  SET waiting_count = v_pos,
      updated_at = now()
  WHERE id = p_queue_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_queue_tx(
  p_org_id text,
  p_service_id text
)
RETURNS public.queue_tokens
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_customer_name text;
  v_org public.organizations%ROWTYPE;
  v_service public.services%ROWTYPE;
  v_branch public.branches%ROWTYPE;
  v_queue public.queues%ROWTYPE;
  v_ticket_num integer;
  v_waiting_ahead integer;
  v_pos integer;
  v_est_wait integer;
  v_token_id text;
  v_token_code text;
  v_created public.queue_tokens%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to join a queue.';
  END IF;

  SELECT display_name INTO v_customer_name FROM public.profiles WHERE id = v_uid;
  IF v_customer_name IS NULL THEN
    v_customer_name := 'QUEUELESS Visitor';
  END IF;

  SELECT * INTO v_org FROM public.organizations WHERE id = p_org_id AND is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Organization not found.'; END IF;

  SELECT * INTO v_service FROM public.services WHERE id = p_service_id AND org_id = p_org_id AND is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Service not found.'; END IF;

  SELECT * INTO v_branch FROM public.branches WHERE id = v_service.branch_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Branch not found.'; END IF;

  SELECT * INTO v_queue FROM public.queues WHERE org_id = p_org_id AND service_id = p_service_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Queue not found for service.'; END IF;

  v_ticket_num := v_queue.next_ticket_number;
  SELECT COUNT(*) INTO v_waiting_ahead
  FROM public.queue_tokens
  WHERE queue_id = v_queue.id AND status = 'Waiting';

  v_pos := v_waiting_ahead + 1;
  v_est_wait := GREATEST(1, ROUND((v_pos::numeric * v_service.avg_duration_min) / GREATEST(1, v_queue.active_counters))::integer);
  v_token_id := 'tok_' || LOWER(v_service.prefix) || '_' || v_ticket_num || '_' || SUBSTR(ENCODE(gen_random_bytes(3), 'hex'), 1, 6);
  v_token_code := LEFT(v_service.prefix || '-' || v_ticket_num, 24);

  UPDATE public.queues
  SET next_ticket_number = v_ticket_num + 1,
      waiting_count = v_pos,
      updated_at = now()
  WHERE id = v_queue.id;

  INSERT INTO public.queue_tokens (
    id, token_code, org_id, org_name, branch_id, branch_name,
    service_id, service_name, customer_uid, customer_name,
    queue_id, ticket_number, position, status, estimated_wait_min
  )
  VALUES (
    v_token_id, v_token_code, v_org.id, v_org.name, v_branch.id, v_branch.name,
    v_service.id, v_service.name, v_uid, v_customer_name,
    v_queue.id, v_ticket_num, v_pos, 'Waiting', v_est_wait
  )
  RETURNING * INTO v_created;

  INSERT INTO public.prediction_records (
    id, org_id, service_id, queue_id, customers_ahead, active_counters,
    predicted_wait_min, model_version, anomaly_flag
  )
  VALUES (
    'pred_' || SUBSTR(ENCODE(gen_random_bytes(4), 'hex'), 1, 8),
    v_org.id, v_service.id, v_queue.id, v_pos, GREATEST(1, v_queue.active_counters),
    v_est_wait, 'PostgreSQL Baseline Estimator v1',
    (v_pos >= GREATEST(1, v_queue.active_counters) * 6)
  );

  INSERT INTO public.notifications (id, user_id, title, message, type, token_id)
  VALUES (
    'notif_' || SUBSTR(ENCODE(gen_random_bytes(5), 'hex'), 1, 10),
    v_uid,
    'Token ' || v_token_code || ' Issued',
    'Joined ' || v_service.name || ' at ' || v_org.name || '. Position #' || v_pos || ' · Est. wait ' || v_est_wait || ' min.',
    'joined',
    v_token_id
  );

  RETURN v_created;
END;
$$;

CREATE OR REPLACE FUNCTION public.call_next_token_tx(
  p_org_id text,
  p_queue_id text,
  p_counter_id text DEFAULT NULL
)
RETURNS public.queue_tokens
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_staff_name text;
  v_counter public.counters%ROWTYPE;
  v_next public.queue_tokens%ROWTYPE;
  v_wait_min numeric;
BEGIN
  IF v_uid IS NULL OR NOT public.is_org_member(p_org_id) THEN
    RAISE EXCEPTION 'Unauthorized: organization staff or admin access required.';
  END IF;

  SELECT display_name INTO v_staff_name FROM public.profiles WHERE id = v_uid;

  SELECT * INTO v_next
  FROM public.queue_tokens
  WHERE org_id = p_org_id AND queue_id = p_queue_id AND status = 'Waiting'
  ORDER BY ticket_number ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No customers currently waiting in this queue.';
  END IF;

  IF p_counter_id IS NOT NULL THEN
    SELECT * INTO v_counter FROM public.counters WHERE id = p_counter_id AND org_id = p_org_id;
  END IF;
  IF v_counter.id IS NULL THEN
    SELECT * INTO v_counter FROM public.counters WHERE org_id = p_org_id AND service_id = v_next.service_id LIMIT 1;
  END IF;

  UPDATE public.queue_tokens
  SET status = 'Called',
      position = 0,
      estimated_wait_min = 0,
      counter_id = COALESCE(v_counter.id, 'cnt_1'),
      counter_name = COALESCE(v_counter.name, 'Counter 1'),
      staff_uid = v_uid,
      updated_at = now()
  WHERE id = v_next.id
  RETURNING * INTO v_next;

  UPDATE public.queues
  SET current_serving_number = v_next.ticket_number,
      updated_at = now()
  WHERE id = p_queue_id;

  IF v_counter.id IS NOT NULL THEN
    UPDATE public.counters
    SET status = 'Busy',
        current_token_id = v_next.id,
        updated_at = now()
    WHERE id = v_counter.id;
  END IF;

  PERFORM public.recalculate_queue_positions_internal(p_queue_id);

  v_wait_min := GREATEST(1, ROUND(EXTRACT(EPOCH FROM (now() - v_next.created_at)) / 60.0, 1));

  INSERT INTO public.service_events (
    id, org_id, branch_id, service_id, token_id, token_code,
    staff_uid, staff_name, event_type, wait_duration_min, service_duration_min
  )
  VALUES (
    'ev_' || SUBSTR(ENCODE(gen_random_bytes(5), 'hex'), 1, 10),
    v_next.org_id, v_next.branch_id, v_next.service_id, v_next.id, v_next.token_code,
    v_uid, COALESCE(v_staff_name, 'Staff Operator'), 'Called', v_wait_min, 0
  );

  INSERT INTO public.notifications (id, user_id, title, message, type, token_id)
  VALUES (
    'notif_' || SUBSTR(ENCODE(gen_random_bytes(5), 'hex'), 1, 10),
    v_next.customer_uid,
    'Token ' || v_next.token_code || ' Called!',
    'Please proceed to ' || COALESCE(v_next.counter_name, 'Counter 1') || ' at ' || v_next.org_name || '.',
    'called',
    v_next.id
  );

  RETURN v_next;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_token_status_tx(
  p_token_id text,
  p_new_status text,
  p_skip_reason text DEFAULT NULL,
  p_target_queue_id text DEFAULT NULL
)
RETURNS public.queue_tokens
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_staff_name text;
  v_tok public.queue_tokens%ROWTYPE;
  v_target_q public.queues%ROWTYPE;
  v_old_queue_id text;
  v_wait_min numeric;
  v_service_min numeric;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_tok FROM public.queue_tokens WHERE id = p_token_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Token not found.'; END IF;

  IF v_tok.status IN ('Completed', 'Cancelled', 'Skipped') AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Token is already in terminal state (%).', v_tok.status;
  END IF;

  IF NOT public.is_org_member(v_tok.org_id) THEN
    IF NOT (v_tok.customer_uid = v_uid AND p_new_status = 'Cancelled' AND p_target_queue_id IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized status update.';
    END IF;
  END IF;

  SELECT display_name INTO v_staff_name FROM public.profiles WHERE id = v_uid;

  -- Queue Transfer
  IF p_target_queue_id IS NOT NULL AND p_target_queue_id <> '' THEN
    SELECT * INTO v_target_q FROM public.queues WHERE id = p_target_queue_id AND org_id = v_tok.org_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Target queue not found in organization.'; END IF;

    v_old_queue_id := v_tok.queue_id;
    UPDATE public.queue_tokens
    SET queue_id = v_target_q.id,
        service_id = v_target_q.service_id,
        service_name = v_target_q.service_name,
        status = 'Waiting',
        ticket_number = v_target_q.next_ticket_number,
        updated_at = now()
    WHERE id = v_tok.id
    RETURNING * INTO v_tok;

    UPDATE public.queues SET next_ticket_number = next_ticket_number + 1 WHERE id = v_target_q.id;
    PERFORM public.recalculate_queue_positions_internal(v_old_queue_id);
    PERFORM public.recalculate_queue_positions_internal(v_target_q.id);

    INSERT INTO public.service_events (
      id, org_id, branch_id, service_id, token_id, token_code,
      staff_uid, staff_name, event_type, wait_duration_min, service_duration_min
    )
    VALUES (
      'ev_' || SUBSTR(ENCODE(gen_random_bytes(5), 'hex'), 1, 10),
      v_tok.org_id, v_tok.branch_id, v_tok.service_id, v_tok.id, v_tok.token_code,
      v_uid, COALESCE(v_staff_name, 'Queue Supervisor'), 'Transferred', 0, 0
    );

    RETURN v_tok;
  END IF;

  UPDATE public.queue_tokens
  SET status = p_new_status,
      position = CASE WHEN p_new_status = 'Waiting' THEN v_tok.position ELSE 0 END,
      estimated_wait_min = CASE WHEN p_new_status = 'Waiting' THEN v_tok.estimated_wait_min ELSE 0 END,
      skip_reason = CASE WHEN p_new_status = 'Skipped' THEN LEFT(COALESCE(NULLIF(TRIM(p_skip_reason), ''), 'Absent at counter'), 200) ELSE v_tok.skip_reason END,
      staff_uid = CASE WHEN public.is_org_member(v_tok.org_id) THEN v_uid ELSE v_tok.staff_uid END,
      updated_at = now()
  WHERE id = v_tok.id
  RETURNING * INTO v_tok;

  IF p_new_status = 'Serving' THEN
    UPDATE public.queues SET current_serving_number = v_tok.ticket_number, updated_at = now() WHERE id = v_tok.queue_id;
  END IF;

  IF p_new_status IN ('Completed', 'Cancelled', 'Skipped') THEN
    UPDATE public.counters
    SET status = 'Online', current_token_id = NULL, updated_at = now()
    WHERE current_token_id = v_tok.id;

    v_wait_min := GREATEST(1, ROUND(EXTRACT(EPOCH FROM (now() - v_tok.created_at)) / 60.0, 1));
    v_service_min := CASE WHEN p_new_status = 'Completed' THEN GREATEST(2, LEAST(25, ROUND(v_wait_min * 0.65, 1))) ELSE 0 END;

    IF p_new_status = 'Completed' THEN
      UPDATE public.staff_members
      SET served_count = served_count + 1,
          avg_service_min = ROUND((avg_service_min * 0.8) + (v_service_min * 0.2), 1),
          updated_at = now()
      WHERE org_id = v_tok.org_id AND uid = COALESCE(v_tok.staff_uid, v_uid);

      UPDATE public.prediction_records
      SET actual_wait_min = v_wait_min
      WHERE id = (
        SELECT id FROM public.prediction_records
        WHERE queue_id = v_tok.queue_id AND actual_wait_min IS NULL
        ORDER BY created_at DESC LIMIT 1
      );
    END IF;

    INSERT INTO public.service_events (
      id, org_id, branch_id, service_id, token_id, token_code,
      staff_uid, staff_name, event_type, wait_duration_min, service_duration_min
    )
    VALUES (
      'ev_' || SUBSTR(ENCODE(gen_random_bytes(5), 'hex'), 1, 10),
      v_tok.org_id, v_tok.branch_id, v_tok.service_id, v_tok.id, v_tok.token_code,
      COALESCE(v_tok.staff_uid, v_uid), COALESCE(v_staff_name, 'Operator'), p_new_status, v_wait_min, v_service_min
    );

    INSERT INTO public.notifications (id, user_id, title, message, type, token_id)
    VALUES (
      'notif_' || SUBSTR(ENCODE(gen_random_bytes(5), 'hex'), 1, 10),
      v_tok.customer_uid,
      'Token ' || v_tok.token_code || ' ' || p_new_status,
      CASE
        WHEN p_new_status = 'Completed' THEN 'Your service at ' || v_tok.org_name || ' is complete.'
        WHEN p_new_status = 'Skipped' THEN 'Token ' || v_tok.token_code || ' was skipped.'
        ELSE 'Token ' || v_tok.token_code || ' was cancelled.'
      END,
      CASE WHEN p_new_status = 'Completed' THEN 'completed' ELSE 'cancelled' END,
      v_tok.id
    );
  END IF;

  PERFORM public.recalculate_queue_positions_internal(v_tok.queue_id);
  RETURN v_tok;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_organization_tx(
  p_name text,
  p_category text,
  p_city text,
  p_address text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner_name text;
  v_suffix text := SUBSTR(ENCODE(gen_random_bytes(3), 'hex'), 1, 6);
  v_org_id text;
  v_branch_id text := 'br_main_' || v_suffix;
  v_service_id text := 'svc_gen_' || v_suffix;
  v_queue_id text := 'q_gen_' || v_suffix;
  v_counter_id text := 'cnt_1_' || v_suffix;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT display_name INTO v_owner_name FROM public.profiles WHERE id = v_uid;
  v_org_id := 'org_' || REGEXP_REPLACE(LOWER(LEFT(TRIM(p_name), 24)), '[^a-z0-9]+', '_', 'g') || '_' || v_suffix;

  INSERT INTO public.organizations (id, name, category, city, address, owner_id, active_counters, is_active)
  VALUES (v_org_id, TRIM(p_name), p_category, TRIM(p_city), TRIM(p_address), v_uid, 2, true);

  INSERT INTO public.branches (id, org_id, name, city, address, is_active)
  VALUES (v_branch_id, v_org_id, 'Main Service Desk', TRIM(p_city), TRIM(p_address), true);

  INSERT INTO public.services (id, org_id, branch_id, name, category, prefix, avg_duration_min, active_counters, is_active)
  VALUES (v_service_id, v_org_id, v_branch_id, 'General Service Queue', p_category, 'QL', 7, 2, true);

  INSERT INTO public.queues (id, org_id, branch_id, service_id, service_name, current_serving_number, next_ticket_number, waiting_count, active_counters, avg_duration_min)
  VALUES (v_queue_id, v_org_id, v_branch_id, v_service_id, 'General Service Queue', 100, 101, 0, 2, 7);

  INSERT INTO public.counters (id, org_id, branch_id, name, service_id, staff_uid, staff_name, status)
  VALUES (v_counter_id, v_org_id, v_branch_id, 'Counter 1', v_service_id, v_uid, COALESCE(v_owner_name, 'Admin'), 'Online');

  INSERT INTO public.staff_members (uid, org_id, branch_id, display_name, counter_id, service_id, active, served_count, avg_service_min)
  VALUES (v_uid, v_org_id, v_branch_id, COALESCE(v_owner_name, 'Admin'), v_counter_id, v_service_id, true, 0, 7.0);

  RETURN v_org_id;
END;
$$;

-- 6. Enable Row Level Security (RLS) & Policies
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_private_info ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queue_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prediction_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_snapshots ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_platform_admin());
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_platform_admin())
  WITH CHECK (auth.uid() = id OR public.is_platform_admin());

-- Private PII Info (Strict owner or platform_admin only)
CREATE POLICY "pii_select_own_or_admin" ON public.user_private_info
  FOR SELECT USING (auth.uid() = user_id OR public.is_platform_admin());
CREATE POLICY "pii_update_own_or_admin" ON public.user_private_info
  FOR UPDATE USING (auth.uid() = user_id OR public.is_platform_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_platform_admin());

-- Organizations
CREATE POLICY "orgs_select_active_or_member" ON public.organizations
  FOR SELECT USING (auth.uid() IS NOT NULL AND (is_active = true OR public.is_org_member(id)));
CREATE POLICY "orgs_insert_owner" ON public.organizations
  FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "orgs_update_owner_or_admin" ON public.organizations
  FOR UPDATE USING (public.is_org_owner(id) OR public.is_platform_admin())
  WITH CHECK (public.is_org_owner(id) OR public.is_platform_admin());

-- Branches
CREATE POLICY "branches_select_active_or_member" ON public.branches
  FOR SELECT USING (auth.uid() IS NOT NULL AND (is_active = true OR public.is_org_member(org_id)));
CREATE POLICY "branches_manage_owner_or_admin" ON public.branches
  FOR ALL USING (public.is_org_owner(org_id) OR public.is_platform_admin())
  WITH CHECK (public.is_org_owner(org_id) OR public.is_platform_admin());

-- Services
CREATE POLICY "services_select_active_or_member" ON public.services
  FOR SELECT USING (auth.uid() IS NOT NULL AND (is_active = true OR public.is_org_member(org_id)));
CREATE POLICY "services_manage_owner_or_admin" ON public.services
  FOR ALL USING (public.is_org_owner(org_id) OR public.is_platform_admin())
  WITH CHECK (public.is_org_owner(org_id) OR public.is_platform_admin());

-- Counters (Org Members only)
CREATE POLICY "counters_select_org_member" ON public.counters
  FOR SELECT USING (public.is_org_member(org_id));
CREATE POLICY "counters_update_org_member" ON public.counters
  FOR UPDATE USING (public.is_org_member(org_id))
  WITH CHECK (public.is_org_member(org_id));
CREATE POLICY "counters_insert_delete_owner" ON public.counters
  FOR ALL USING (public.is_org_owner(org_id) OR public.is_platform_admin())
  WITH CHECK (public.is_org_owner(org_id) OR public.is_platform_admin());

-- Staff Members
CREATE POLICY "staff_select_org_member" ON public.staff_members
  FOR SELECT USING (public.is_org_member(org_id));
CREATE POLICY "staff_manage_owner_or_admin" ON public.staff_members
  FOR ALL USING (public.is_org_owner(org_id) OR public.is_platform_admin())
  WITH CHECK (public.is_org_owner(org_id) OR public.is_platform_admin());

-- Queues
CREATE POLICY "queues_select_signed_in" ON public.queues
  FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "queues_manage_owner_or_admin" ON public.queues
  FOR ALL USING (public.is_org_owner(org_id) OR public.is_platform_admin())
  WITH CHECK (public.is_org_owner(org_id) OR public.is_platform_admin());

-- Queue Tokens
CREATE POLICY "tokens_select_owner_or_org_member" ON public.queue_tokens
  FOR SELECT USING (auth.uid() = customer_uid OR public.is_org_member(org_id));
CREATE POLICY "tokens_insert_customer" ON public.queue_tokens
  FOR INSERT WITH CHECK (auth.uid() = customer_uid AND status = 'Waiting');
CREATE POLICY "tokens_update_org_member_or_customer_cancel" ON public.queue_tokens
  FOR UPDATE USING (
    public.is_platform_admin()
    OR (
      status NOT IN ('Completed', 'Cancelled', 'Skipped')
      AND (public.is_org_member(org_id) OR auth.uid() = customer_uid)
    )
  )
  WITH CHECK (
    public.is_platform_admin()
    OR public.is_org_member(org_id)
    OR (auth.uid() = customer_uid AND status = 'Cancelled')
  );

-- Service Events (Immutable log readable by org members)
CREATE POLICY "events_select_org_member" ON public.service_events
  FOR SELECT USING (public.is_org_member(org_id));
CREATE POLICY "events_insert_org_member" ON public.service_events
  FOR INSERT WITH CHECK (public.is_org_member(org_id));

-- Notifications
CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id OR public.is_platform_admin());
CREATE POLICY "notifications_update_read_own" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "notifications_insert_own" ON public.notifications
  FOR INSERT WITH CHECK (auth.uid() = user_id OR public.is_platform_admin());

-- Prediction Records & Analytics
CREATE POLICY "predictions_select_org_member" ON public.prediction_records
  FOR SELECT USING (public.is_org_member(org_id));
CREATE POLICY "predictions_insert_org_member" ON public.prediction_records
  FOR INSERT WITH CHECK (public.is_org_member(org_id));

CREATE POLICY "analytics_select_org_member" ON public.analytics_snapshots
  FOR SELECT USING (public.is_org_member(org_id));
CREATE POLICY "analytics_manage_org_member" ON public.analytics_snapshots
  FOR ALL USING (public.is_org_member(org_id))
  WITH CHECK (public.is_org_member(org_id));

DO $$
DECLARE
  tbl text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;

  FOREACH tbl IN ARRAY ARRAY[
    'organizations',
    'queues',
    'queue_tokens',
    'counters',
    'staff_members',
    'service_events',
    'notifications',
    'prediction_records'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;

-- 8. Optional Demo Organization Seeder RPC (explicitly triggered by user in empty workspace)
CREATE OR REPLACE FUNCTION public.seed_sample_org_tx()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner_name text;
  v_org_id text := 'org_meridian_health';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.organizations WHERE id = v_org_id) THEN
    RETURN v_org_id;
  END IF;

  SELECT display_name INTO v_owner_name FROM public.profiles WHERE id = v_uid;

  INSERT INTO public.organizations (id, name, category, city, address, owner_id, active_counters, is_active)
  VALUES (v_org_id, 'Meridian General Hospital', 'Healthcare', 'San Francisco', '450 Sutter Medical Plaza, Suite 100', v_uid, 4, true);

  INSERT INTO public.branches (id, org_id, name, city, address, is_active)
  VALUES ('br_meridian_main', v_org_id, 'Main Outpatient Wing', 'San Francisco', '450 Sutter Medical Plaza, Floor 1', true);

  INSERT INTO public.services (id, org_id, branch_id, name, category, prefix, avg_duration_min, active_counters, is_active)
  VALUES
    ('svc_outpatient_triage', v_org_id, 'br_meridian_main', 'Outpatient Consultation', 'General Medicine', 'MED', 8, 2, true),
    ('svc_pharmacy_pickup', v_org_id, 'br_meridian_main', 'Prescription Pharmacy Pickup', 'Pharmacy', 'RX', 4, 2, true);

  INSERT INTO public.queues (id, org_id, branch_id, service_id, service_name, current_serving_number, next_ticket_number, waiting_count, active_counters, avg_duration_min)
  VALUES
    ('q_med_outpatient', v_org_id, 'br_meridian_main', 'svc_outpatient_triage', 'Outpatient Consultation', 100, 101, 0, 2, 8),
    ('q_med_pharmacy', v_org_id, 'br_meridian_main', 'svc_pharmacy_pickup', 'Prescription Pharmacy Pickup', 200, 201, 0, 2, 4);

  INSERT INTO public.counters (id, org_id, branch_id, name, service_id, staff_uid, staff_name, status)
  VALUES
    ('cnt_med_1', v_org_id, 'br_meridian_main', 'Counter A1', 'svc_outpatient_triage', v_uid, COALESCE(v_owner_name, 'Org Admin'), 'Online'),
    ('cnt_rx_1', v_org_id, 'br_meridian_main', 'Pharmacy Window 1', 'svc_pharmacy_pickup', v_uid, COALESCE(v_owner_name, 'Org Admin'), 'Online');

  INSERT INTO public.staff_members (uid, org_id, branch_id, display_name, counter_id, service_id, active, served_count, avg_service_min)
  VALUES (v_uid, v_org_id, 'br_meridian_main', COALESCE(v_owner_name, 'Org Admin'), 'cnt_med_1', 'svc_outpatient_triage', true, 0, 8.0);

  RETURN v_org_id;
END;
$$;

