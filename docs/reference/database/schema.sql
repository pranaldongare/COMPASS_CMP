--
-- PostgreSQL database dump
--

\restrict Lzs287Ji83KzuZoSHY29Zz6eO0vYwNVQbjWz70ry1pxEDJxvfp2bs9scGIVcIo7

-- Dumped from database version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


--
-- Name: action_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.action_type AS ENUM (
    'checkbox_click',
    'button_press',
    'signature'
);


--
-- Name: approval_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.approval_type AS ENUM (
    'security',
    'legal',
    'other',
    'knox'
);


--
-- Name: asset_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.asset_type AS ENUM (
    'image',
    'video',
    'audio',
    'sensor',
    'document',
    'other'
);


--
-- Name: batch_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.batch_status AS ENUM (
    'received',
    'validating',
    'accepted',
    'partial',
    'rejected'
);


--
-- Name: change_class; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.change_class AS ENUM (
    'material',
    'superficial'
);


--
-- Name: disposition; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.disposition AS ENUM (
    'active',
    'redacted',
    'erased',
    'quarantined'
);


--
-- Name: erasure_trigger; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.erasure_trigger AS ENUM (
    'withdrawal',
    'purpose_served',
    'period_elapsed',
    'inactivity'
);


--
-- Name: exchange_mode; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.exchange_mode AS ENUM (
    'file_export',
    'file_import',
    'manual_upload',
    'api'
);


--
-- Name: export_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.export_type AS ENUM (
    'collection_pack',
    'consented_list',
    'project_export',
    'dct_consented_list'
);


--
-- Name: TYPE export_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TYPE public.export_type IS 'project_export is the only reachable value. collection_pack and consented_list are retained because export_log rows name them, and an export is a disclosure record: rewriting what it says was disclosed would falsify the table that exists to be trusted.';


--
-- Name: language_code; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.language_code AS ENUM (
    'english',
    'hindi',
    'marathi',
    'tamil',
    'telugu',
    'kannada',
    'bengali',
    'gujarati'
);


--
-- Name: lapse_behaviour; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.lapse_behaviour AS ENUM (
    'quarantine',
    'erase',
    'none'
);


--
-- Name: lawful_basis; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.lawful_basis AS ENUM (
    'consent_s6',
    'legitimate_use_s7'
);


--
-- Name: link_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.link_status AS ENUM (
    'active',
    'expired',
    'revoked'
);


--
-- Name: nomination_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.nomination_status AS ENUM (
    'pending',
    'active',
    'declined',
    'revoked'
);


--
-- Name: notice_audience; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.notice_audience AS ENUM (
    'data_subject',
    'employee',
    'ex_employee',
    'others'
);


--
-- Name: TYPE notice_audience; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TYPE public.notice_audience IS 'Who a notice is written for. Deliberately separate from person_type: that records what somebody *is*, this records who a document *addresses*, and the two answer different questions even where the words overlap.';


--
-- Name: notice_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.notice_status AS ENUM (
    'draft',
    'approved',
    'published',
    'superseded'
);


--
-- Name: person_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.person_type AS ENUM (
    'external',
    'employee',
    'ex_employee',
    'vendor',
    'candidate',
    'visitor'
);


--
-- Name: processor_request_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.processor_request_status AS ENUM (
    'pending',
    'approved',
    'rejected'
);


--
-- Name: TYPE processor_request_status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TYPE public.processor_request_status IS 'Where a project-to-processor link stands. Only ''approved'' counts as one of the project''s processors - a pending one is a request, not a collector.';


--
-- Name: processor_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.processor_type AS ENUM (
    'lab',
    'tool',
    'other'
);


--
-- Name: project_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.project_status AS ENUM (
    'in_draft',
    'under_process',
    'pending_approval',
    'approved',
    'closed'
);


--
-- Name: TYPE project_status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TYPE public.project_status IS 'in_draft covers assembly and revision. under_process is retained for historical rows in project_status_history and is unreachable: no transition names it. See cmp.domain.projects.state_machine.';


--
-- Name: purpose_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.purpose_status AS ENUM (
    'draft',
    'pending_approval',
    'active',
    'retired'
);


--
-- Name: record_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.record_status AS ENUM (
    'active',
    'suspended',
    'terminated'
);


--
-- Name: retention_basis; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.retention_basis AS ENUM (
    'statutory',
    'contractual',
    'business_policy'
);


--
-- Name: rights_holder_source; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rights_holder_source AS ENUM (
    'export_line',
    'asset_consent',
    'manual',
    'activity_processor',
    'project_owner'
);


--
-- Name: rights_item_state; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rights_item_state AS ENUM (
    'proposed',
    'decided',
    'instructed',
    'applied'
);


--
-- Name: rights_request_channel; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rights_request_channel AS ENUM (
    'portal',
    'public_form',
    'staff_logged',
    'nominee'
);


--
-- Name: rights_request_outcome; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rights_request_outcome AS ENUM (
    'complete',
    'partial',
    'no_records',
    'refused',
    'not_verified',
    'reclassified_withdrawal',
    'upheld',
    'not_upheld'
);


--
-- Name: rights_request_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rights_request_status AS ENUM (
    'received',
    'in_progress',
    'awaiting_holders',
    'collating',
    'closed'
);


--
-- Name: rights_request_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rights_request_type AS ENUM (
    'access',
    'correction',
    'erasure',
    'grievance'
);


--
-- Name: rights_scope_decision; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rights_scope_decision AS ENUM (
    'erase',
    'redact',
    'retain',
    'quarantine'
);


--
-- Name: rights_ticket_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rights_ticket_status AS ENUM (
    'pending',
    'issued',
    'escalated',
    'returned',
    'unreturned',
    'withdrawn'
);


--
-- Name: rights_trigger_event; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rights_trigger_event AS ENUM (
    'death',
    'incapacity'
);


--
-- Name: rights_verification_method; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rights_verification_method AS ENUM (
    'session',
    'code',
    'manual'
);


--
-- Name: rights_verification_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rights_verification_status AS ENUM (
    'pending',
    'verified',
    'failed'
);


--
-- Name: s7_clause; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.s7_clause AS ENUM (
    's7_a_voluntary',
    's7_i_employment',
    's7_other'
);


--
-- Name: source_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.source_role AS ENUM (
    'identity',
    'collection',
    'both'
);


--
-- Name: subject_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.subject_role AS ENUM (
    'consented',
    'incidental',
    'unidentified'
);


--
-- Name: user_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.user_role AS ENUM (
    'dpo',
    'dco',
    'rnd_user',
    'admin',
    'data_subject',
    'dco_admin',
    'rco',
    'breach_holder',
    'legal',
    'hr_user',
    'management'
);


--
-- Name: user_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.user_status AS ENUM (
    'pending',
    'active',
    'suspended',
    'deactivated'
);


--
-- Name: cmp_activity_version_coherent(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_activity_version_coherent() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  rnd int := (SELECT office_id FROM office WHERE office_code = 'rnd');
  v_status varchar(12);
  v_category int;
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.template_version_id IS NOT DISTINCT FROM OLD.template_version_id
     AND NEW.category_id IS NOT DISTINCT FROM OLD.category_id THEN
    RETURN NEW;
  END IF;
  IF NEW.office_id = rnd THEN
    IF NEW.category_id IS NOT NULL OR NEW.template_version_id IS NOT NULL
       OR NEW.activity_description IS NOT NULL THEN
      RAISE EXCEPTION 'project: an R&D project names no category, version or description'
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.category_id IS NULL OR NEW.template_version_id IS NULL THEN
    RAISE EXCEPTION 'project: an activity names its category and template version'
      USING ERRCODE = 'check_violation';
  END IF;
  SELECT v.status, t.category_id INTO v_status, v_category
    FROM template_version v JOIN notice_template t ON t.template_id = v.template_id
   WHERE v.version_id = NEW.template_version_id;
  IF v_status IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'project: an activity is made from an approved template version'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_category IS DISTINCT FROM NEW.category_id THEN
    RAISE EXCEPTION 'project: the version''s template belongs to another category'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_append_only(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_append_only() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  RAISE EXCEPTION
    USING MESSAGE = format('%s is append-only: %s is refused', TG_TABLE_NAME, TG_OP),
          ERRCODE = '42501',
          HINT    = 'Record a new row that supersedes the old one.';
END;
$$;


--
-- Name: cmp_audit_chain(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_audit_chain() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  prev_hash text;
  payload   text;
BEGIN
  -- Serialise chain construction. Two concurrent inserts that both read the same
  -- predecessor would produce two rows claiming the same position, and the chain
  -- would verify against neither.
  PERFORM pg_advisory_xact_lock(hashtext('cmp_audit_chain'));

  -- The position is drawn here, inside the lock - not by a column default, which
  -- would draw it before the wait. Rows are chained in the order the lock was
  -- granted, so that is the order their ids must have. Whatever the statement
  -- supplied for log_id is discarded.
  NEW.log_id := nextval(pg_get_serial_sequence('audit_log', 'log_id'));

  SELECT detail_json ->> '_hash' INTO prev_hash
  FROM audit_log ORDER BY log_id DESC LIMIT 1;

  payload := concat_ws('|',
    NEW.event_type,
    coalesce(NEW.actor_user_id::text, ''),
    coalesce(NEW.subject_user_id::text, ''),
    NEW.entity_type,
    NEW.entity_id::text,
    to_char(NEW.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.USOF'),
    coalesce(NEW.detail_json - '_hash' - '_prev', '{}'::jsonb)::text
  );

  NEW.detail_json := coalesce(NEW.detail_json, '{}'::jsonb)
    || jsonb_build_object(
         '_prev', prev_hash,
         '_hash', encode(digest(concat_ws('|', coalesce(prev_hash, ''), payload), 'sha256'), 'hex')
       );
  RETURN NEW;
END;
$$;


--
-- Name: cmp_audit_verify(bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_audit_verify(from_log_id bigint DEFAULT 0) RETURNS TABLE(log_id bigint, log_uuid uuid, occurred_at timestamp with time zone, reason text)
    LANGUAGE plpgsql STABLE
    AS $$
DECLARE
  r          record;
  prev_hash  text;
  payload    text;
  expected   text;
  seeded     boolean := false;
BEGIN
  FOR r IN
    SELECT * FROM audit_log a WHERE a.log_id >= from_log_id ORDER BY a.log_id
  LOOP
    IF NOT seeded THEN
      prev_hash := r.detail_json ->> '_prev';
      seeded := true;
    END IF;

    IF (r.detail_json ->> '_prev') IS DISTINCT FROM prev_hash THEN
      log_id := r.log_id; log_uuid := r.log_uuid; occurred_at := r.occurred_at;
      reason := 'predecessor hash does not match the previous row';
      RETURN NEXT;
      RETURN;
    END IF;

    payload := concat_ws('|',
      r.event_type,
      coalesce(r.actor_user_id::text, ''),
      coalesce(r.subject_user_id::text, ''),
      r.entity_type,
      r.entity_id::text,
      to_char(r.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.USOF'),
      coalesce(r.detail_json - '_hash' - '_prev', '{}'::jsonb)::text
    );
    expected := encode(
      digest(concat_ws('|', coalesce(prev_hash, ''), payload), 'sha256'), 'hex');

    IF (r.detail_json ->> '_hash') IS DISTINCT FROM expected THEN
      log_id := r.log_id; log_uuid := r.log_uuid; occurred_at := r.occurred_at;
      reason := 'row content does not match its recorded hash';
      RETURN NEXT;
      RETURN;
    END IF;

    prev_hash := expected;
  END LOOP;
END;
$$;


--
-- Name: cmp_breach_board_recipient_read_only(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_breach_board_recipient_read_only() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'an entry on the board list is never deleted'
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.recipient_id IS DISTINCT FROM OLD.recipient_id
     OR NEW.recipient_uuid IS DISTINCT FROM OLD.recipient_uuid
     OR NEW.full_name IS DISTINCT FROM OLD.full_name
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.email_hash IS DISTINCT FROM OLD.email_hash
     OR NEW.added_by IS DISTINCT FROM OLD.added_by
     OR NEW.added_at IS DISTINCT FROM OLD.added_at
     OR NEW.one_off IS DISTINCT FROM OLD.one_off THEN
    RAISE EXCEPTION 'only the removal and the mark of a board list entry may change'
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD.removed_at IS NOT NULL AND (NEW.removed_at IS DISTINCT FROM OLD.removed_at
                                     OR NEW.removed_by IS DISTINCT FROM OLD.removed_by) THEN
    RAISE EXCEPTION 'an entry taken off the board list stays off'
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.mandatory IS DISTINCT FROM OLD.mandatory AND NEW.mandatory IS DISTINCT FROM (
       SELECT e.kind = 'mandatory' FROM breach_board_recipient_event e
        WHERE e.recipient_id = NEW.recipient_id
        ORDER BY e.event_id DESC LIMIT 1) THEN
    RAISE EXCEPTION 'a board list entry''s mark changes only with the event that records it'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_breach_notice_frozen(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_breach_notice_frozen() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'breach notices are never deleted' USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD.approved_at IS NOT NULL THEN
    RAISE EXCEPTION 'an approved breach notice does not change; write a new version'
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.notice_id IS DISTINCT FROM OLD.notice_id
     OR NEW.notice_uuid IS DISTINCT FROM OLD.notice_uuid
     OR NEW.breach_id IS DISTINCT FROM OLD.breach_id
     OR NEW.version IS DISTINCT FROM OLD.version
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'only the words and the approval of a draft may change'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_breach_obligation_event_cites_determination(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_breach_obligation_event_cites_determination() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.kind IN ('not_applicable', 'reinstated') AND NEW.determination_id IS NULL
     AND NOT EXISTS (SELECT 1 FROM breach_obligation
                      WHERE obligation_id = NEW.obligation_id AND kind = 'cert_in') THEN
    RAISE EXCEPTION 'a duty validation sets aside or brings back cites the determination that did it'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_breach_office_moves(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_breach_office_moves() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.office_id IS NOT DISTINCT FROM OLD.office_id THEN
    RETURN NEW;
  END IF;
  IF NEW.office_id IS NOT NULL
     AND NEW.transferred_from_office_id = OLD.office_id
     AND NEW.transferred_at IS DISTINCT FROM OLD.transferred_at
     AND NEW.transferred_at IS NOT NULL
     AND NEW.transferred_by IS NOT NULL
     AND NEW.transfer_reason IS NOT NULL THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION
    USING MESSAGE = 'A breach changes office only by a reassignment',
          ERRCODE = '42501';
END;
$$;


--
-- Name: cmp_breach_org_board_reported_to(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_breach_org_board_reported_to() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.kind = 'completed' AND NEW.reported_to IS NULL AND EXISTS (
       SELECT 1 FROM breach_obligation
        WHERE obligation_id = NEW.obligation_id AND kind = 'org_board') THEN
    RAISE EXCEPTION 'a report to the organisation''s board records whom it was made to'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_breach_report_addressee_no_late_names(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_breach_report_addressee_no_late_names() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM breach_report r
              WHERE r.report_id = NEW.report_id AND r.finalised_at IS NOT NULL) THEN
    RAISE EXCEPTION 'a finalised report goes to whom it went; write a new version'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_breach_report_frozen(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_breach_report_frozen() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  filing text[] := ARRAY['filed_at', 'filed_reference', 'filed_by', 'filed_recorded_at'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'breach reports are never deleted' USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD.filed_at IS NOT NULL THEN
    RAISE EXCEPTION 'a filed report does not change' USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD.finalised_at IS NOT NULL
     AND (to_jsonb(NEW) - filing) IS DISTINCT FROM (to_jsonb(OLD) - filing) THEN
    RAISE EXCEPTION 'a finalised report does not change; write a new version'
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.report_id IS DISTINCT FROM OLD.report_id
     OR NEW.report_uuid IS DISTINCT FROM OLD.report_uuid
     OR NEW.breach_id IS DISTINCT FROM OLD.breach_id
     OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.version IS DISTINCT FROM OLD.version
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'only the state of a report may change' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_breach_report_section_frozen(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_breach_report_section_frozen() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'a report''s sections are never deleted' USING ERRCODE = 'restrict_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM breach_report r
              WHERE r.report_id = OLD.report_id AND r.finalised_at IS NOT NULL) THEN
    RAISE EXCEPTION 'a finalised report does not change; write a new version'
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.report_id IS DISTINCT FROM OLD.report_id
     OR NEW.section_key IS DISTINCT FROM OLD.section_key
     OR NEW.ordinal IS DISTINCT FROM OLD.ordinal THEN
    RAISE EXCEPTION 'only the words of a section may change' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_breach_report_section_no_late_words(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_breach_report_section_no_late_words() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM breach_report r
              WHERE r.report_id = NEW.report_id AND r.finalised_at IS NOT NULL) THEN
    RAISE EXCEPTION 'a finalised report does not change; write a new version'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_breach_status_only(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_breach_status_only() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  moves text[] := ARRAY['status', 'office_id', 'transferred_from_office_id',
                        'transferred_at', 'transferred_by', 'transfer_reason'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'breach rows are never deleted' USING ERRCODE = 'restrict_violation';
  END IF;
  IF (to_jsonb(NEW) - moves) IS DISTINCT FROM (to_jsonb(OLD) - moves)
     OR (NEW.office_id IS NOT DISTINCT FROM OLD.office_id
         AND (to_jsonb(NEW) - 'status') IS DISTINCT FROM (to_jsonb(OLD) - 'status'))
     OR (NEW.office_id IS DISTINCT FROM OLD.office_id
         AND NEW.status IS DISTINCT FROM OLD.status) THEN
    RAISE EXCEPTION 'only the status of a breach may change' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_breach_temporary_access_end_once(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_breach_temporary_access_end_once() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'temporary access is never deleted' USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.access_id IS DISTINCT FROM OLD.access_id
     OR NEW.access_uuid IS DISTINCT FROM OLD.access_uuid
     OR NEW.breach_id IS DISTINCT FROM OLD.breach_id
     OR NEW.holder_id IS DISTINCT FROM OLD.holder_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.ticket_id IS DISTINCT FROM OLD.ticket_id
     OR NEW.account_created IS DISTINCT FROM OLD.account_created
     OR NEW.previous_role IS DISTINCT FROM OLD.previous_role
     OR NEW.granted_by IS DISTINCT FROM OLD.granted_by
     OR NEW.granted_at IS DISTINCT FROM OLD.granted_at
     OR OLD.ended_at IS NOT NULL THEN
    RAISE EXCEPTION 'a grant of temporary access is written once and ended once'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_breach_ticket_read_only(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_breach_ticket_read_only() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'breach tickets are never deleted' USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.ticket_id IS DISTINCT FROM OLD.ticket_id
     OR NEW.ticket_uuid IS DISTINCT FROM OLD.ticket_uuid
     OR NEW.breach_id IS DISTINCT FROM OLD.breach_id
     OR NEW.holder_user_id IS DISTINCT FROM OLD.holder_user_id
     OR NEW.assigned_by IS DISTINCT FROM OLD.assigned_by
     OR NEW.parent_ticket_id IS DISTINCT FROM OLD.parent_ticket_id
     OR NEW.instruction IS DISTINCT FROM OLD.instruction
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'only the read markers and the date of a breach ticket may change'
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.answer_by IS DISTINCT FROM OLD.answer_by AND (
       NEW.answer_by IS NULL OR NEW.answer_by IS DISTINCT FROM (
         SELECT e.date_after FROM breach_ticket_event e
          WHERE e.ticket_id = NEW.ticket_id AND e.kind = 'date_changed'
          ORDER BY e.event_id DESC LIMIT 1)) THEN
    RAISE EXCEPTION 'a breach ticket''s date changes only with the event that records it'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_consent_coherent(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_consent_coherent() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  lang_notice int;
  lang_hash   text;
  lnk_notice  int;
  n_status    notice_status;
BEGIN
  SELECT nl.notice_id, nl.content_hash INTO lang_notice, lang_hash
  FROM notice_language nl WHERE nl.notice_language_id = NEW.notice_language_id;

  IF lang_notice IS DISTINCT FROM NEW.notice_id THEN
    RAISE EXCEPTION USING
      MESSAGE = 'notice_language belongs to a different notice', ERRCODE = '23514';
  END IF;

  IF NEW.notice_content_hash IS DISTINCT FROM lang_hash THEN
    RAISE EXCEPTION USING
      MESSAGE = 'notice_content_hash must be the hash of the text served (INV-4)',
      ERRCODE = '23514';
  END IF;

  SELECT cl.notice_id INTO lnk_notice FROM consent_link cl WHERE cl.link_id = NEW.link_id;
  IF lnk_notice IS DISTINCT FROM NEW.notice_id THEN
    RAISE EXCEPTION USING
      MESSAGE = 'consent link belongs to a different notice', ERRCODE = '23514';
  END IF;

  SELECT status INTO n_status FROM notice WHERE notice_id = NEW.notice_id;
  IF n_status NOT IN ('published', 'superseded') THEN
    RAISE EXCEPTION USING
      MESSAGE = 'Consent cannot be recorded against an unpublished notice (s.5(1))',
      ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: cmp_contact_belongs_to_one_person(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_contact_belongs_to_one_person() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.secondary_email_hash IS NOT NULL AND EXISTS (
       SELECT 1 FROM auth_user u
        WHERE u.id <> NEW.id AND u.email_hash = NEW.secondary_email_hash) THEN
    RAISE EXCEPTION 'that address belongs to another account'
      USING ERRCODE = 'unique_violation';
  END IF;
  IF NEW.email_hash IS NOT NULL AND EXISTS (
       SELECT 1 FROM auth_user u
        WHERE u.id <> NEW.id AND u.secondary_email_hash = NEW.email_hash) THEN
    RAISE EXCEPTION 'that address belongs to another account'
      USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: cmp_delegators_of(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_delegators_of(p_user_id integer) RETURNS TABLE(delegator_user_id integer)
    LANGUAGE sql STABLE
    AS $$
  SELECT d.delegator_user_id
    FROM delegation d
   WHERE d.delegate_user_id = p_user_id
     AND d.revoked_at IS NULL
     AND d.starts_at <= now()
     AND (d.ends_at IS NULL OR d.ends_at > now());
$$;


--
-- Name: FUNCTION cmp_delegators_of(p_user_id integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.cmp_delegators_of(p_user_id integer) IS 'The people this user is currently covering for. "Active" is defined here once - not revoked, started, not ended - so a second definition cannot drift from it.';


--
-- Name: cmp_grant_in_notice(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_grant_in_notice() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  ok boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM consent_artefact ca
    JOIN notice_purpose np ON np.notice_id = ca.notice_id
    WHERE ca.consent_id = NEW.consent_id AND np.purpose_id = NEW.purpose_id
  ) INTO ok;
  IF NOT ok THEN
    RAISE EXCEPTION USING
      MESSAGE = 'Purpose is not part of the notice this consent was given against',
      ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_hr_notice_purposes_in_version(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_hr_notice_purposes_in_version() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  v int := (SELECT template_version_id FROM notice WHERE notice_id = NEW.notice_id);
BEGIN
  IF v IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM template_version_purpose
        WHERE version_id = v AND purpose_id = NEW.purpose_id) THEN
    RAISE EXCEPTION 'notice_purpose: the purpose is not on the notice''s template version'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_incident_report_outcome_once(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_incident_report_outcome_once() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  outcome text[] := ARRAY['breach_id', 'claimed_by', 'claimed_at',
                          'dismissed_by', 'dismissed_at', 'dismissal_reason'];
  erasure text[] := ARRAY['reporter_name', 'reporter_email', 'reporter_email_hash',
                          'reporter_erased_at', 'reporter_erased_by', 'reporter_erased_request_id'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'incident reports are never deleted' USING ERRCODE = 'restrict_violation';
  END IF;
  -- A dismissed report's reporter is erased once, under a rights request: the
  -- name, the address and its index go, and nothing else moves.
  IF OLD.dismissed_at IS NOT NULL AND OLD.reporter_erased_at IS NULL
     AND NEW.reporter_erased_at IS NOT NULL THEN
    IF NEW.reporter_name IS NOT NULL OR NEW.reporter_email IS NOT NULL
       OR NEW.reporter_email_hash IS NOT NULL
       OR (to_jsonb(NEW) - erasure) IS DISTINCT FROM (to_jsonb(OLD) - erasure) THEN
      RAISE EXCEPTION 'erasing a reporter blanks their name and address and changes nothing else'
        USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.claimed_at IS NOT NULL OR OLD.dismissed_at IS NOT NULL THEN
    RAISE EXCEPTION 'an incident report has its outcome' USING ERRCODE = 'restrict_violation';
  END IF;
  IF (to_jsonb(NEW) - outcome) IS DISTINCT FROM (to_jsonb(OLD) - outcome) THEN
    RAISE EXCEPTION 'only the outcome of an incident report may change'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_is_minor(date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_is_minor(until date) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
  SELECT CASE WHEN until IS NULL THEN NULL ELSE until > CURRENT_DATE END;
$$;


--
-- Name: cmp_legal_hold_release_only(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_legal_hold_release_only() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'legal_hold rows are never deleted' USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD.released_at IS NOT NULL THEN
    RAISE EXCEPTION 'a released hold does not change' USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.hold_id IS DISTINCT FROM OLD.hold_id
     OR NEW.hold_uuid IS DISTINCT FROM OLD.hold_uuid
     OR NEW.asset_id IS DISTINCT FROM OLD.asset_id
     OR NEW.subject_user_id IS DISTINCT FROM OLD.subject_user_id
     OR NEW.reason IS DISTINCT FROM OLD.reason
     OR NEW.placed_by IS DISTINCT FROM OLD.placed_by
     OR NEW.placed_at IS DISTINCT FROM OLD.placed_at THEN
    RAISE EXCEPTION 'only the release of a hold may be recorded' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_link_coherent(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_link_coherent() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  notice_project int;
  site_project   int;
  proj_status    project_status;
BEGIN
  SELECT project_id INTO notice_project FROM notice      WHERE notice_id = NEW.notice_id;
  SELECT project_id INTO site_project   FROM project_site WHERE site_id  = NEW.site_id;

  IF notice_project IS DISTINCT FROM site_project THEN
    RAISE EXCEPTION USING
      MESSAGE = 'Consent link site and notice belong to different projects',
      ERRCODE = '23514';
  END IF;

  SELECT project_status INTO proj_status FROM project WHERE project_id = notice_project;
  IF proj_status <> 'approved' THEN
    RAISE EXCEPTION USING
      MESSAGE = 'A consent link may only exist for a project in approved',
      ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: cmp_link_use_count_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_link_use_count_guard() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.max_uses IS NOT NULL AND NEW.use_count > NEW.max_uses THEN
    RAISE EXCEPTION USING
      MESSAGE = 'Consent link use cap exceeded', ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_next_number(regclass, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_next_number(seq regclass, width integer DEFAULT 4) RETURNS text
    LANGUAGE sql
    AS $$
  SELECT lpad(n::text, greatest(width, length(n::text)), '0') FROM nextval(seq) AS n
$$;


--
-- Name: FUNCTION cmp_next_number(seq regclass, width integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.cmp_next_number(seq regclass, width integer) IS 'The next value of a sequence, padded with zeros to at least the width, never cut to it';


--
-- Name: cmp_nominee_needs_mobile(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_nominee_needs_mobile() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.nominee_mobile IS NULL THEN
    RAISE EXCEPTION 'a nominee needs a mobile'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'nomination_mobile_required';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_notice_freeze(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_notice_freeze() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF OLD.status = 'published' THEN
    -- superseded is the one permitted transition out of published: a new version
    -- replaces this one, and this row records that it was replaced.
    IF NEW.status = 'superseded'
       AND NEW.notice_code       = OLD.notice_code
       AND NEW.version           = OLD.version
       AND NEW.withdraw_url      = OLD.withdraw_url
       AND NEW.exercise_rights_url = OLD.exercise_rights_url
       AND NEW.board_complaint_url = OLD.board_complaint_url
       AND NEW.dpo_contact       = OLD.dpo_contact
       AND NEW.recipients_text   IS NOT DISTINCT FROM OLD.recipients_text
       AND NEW.published_at      IS NOT DISTINCT FROM OLD.published_at THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION
      USING MESSAGE = 'A published notice is immutable; publish a new version instead',
            ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_notice_language_freeze(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_notice_language_freeze() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  parent_status notice_status;
BEGIN
  SELECT status INTO parent_status FROM notice WHERE notice_id = OLD.notice_id;
  IF parent_status IN ('published', 'superseded')
     AND (NEW.rendered_text <> OLD.rendered_text
          OR NEW.content_hash <> OLD.content_hash) THEN
    RAISE EXCEPTION
      USING MESSAGE = 'The text a data subject was shown cannot be edited (INV-4)',
            ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_notice_purpose_freeze(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_notice_purpose_freeze() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  target_notice int;
  parent_status notice_status;
BEGIN
  target_notice := CASE TG_OP WHEN 'DELETE' THEN OLD.notice_id ELSE NEW.notice_id END;
  SELECT status INTO parent_status FROM notice WHERE notice_id = target_notice;
  IF parent_status IN ('published', 'superseded') THEN
    RAISE EXCEPTION
      USING MESSAGE = 'Purposes cannot change on a published notice; publish a new version',
            ERRCODE = '42501';
  END IF;
  RETURN CASE TG_OP WHEN 'DELETE' THEN OLD ELSE NEW END;
END;
$$;


--
-- Name: cmp_office_from_parent(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_office_from_parent() RETURNS trigger
    LANGUAGE plpgsql
    AS $_$
DECLARE
  parent_office int;
BEGIN
  EXECUTE format('SELECT office_id FROM %I WHERE %I = $1', TG_ARGV[0], TG_ARGV[2])
    INTO parent_office USING (to_jsonb(NEW) ->> TG_ARGV[1])::int;
  IF parent_office IS NULL THEN
    RAISE EXCEPTION '%: its % is not one this session can see', TG_TABLE_NAME, TG_ARGV[0]
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF NEW.office_id IS NULL THEN
    NEW.office_id := parent_office;
  ELSIF NEW.office_id <> parent_office THEN
    RAISE EXCEPTION '%: its office must be its %''s', TG_TABLE_NAME, TG_ARGV[0]
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$_$;


--
-- Name: cmp_office_is_fixed(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_office_is_fixed() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.office_id IS DISTINCT FROM OLD.office_id THEN
    RAISE EXCEPTION '%: a record''s office never changes', TG_TABLE_NAME
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_office_visible(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_office_visible(candidate integer) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
  SELECT current_setting('app.office', true) = 'all' OR candidate = (SELECT o.office_id FROM office o WHERE o.office_code = current_setting('app.office', true))
$$;


--
-- Name: FUNCTION cmp_office_visible(candidate integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.cmp_office_visible(candidate integer) IS 'True when a row of this office is visible to the session''s app.office (ADR 0032)';


--
-- Name: cmp_person_is_minor(date, timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_person_is_minor(until date, adult_confirmed timestamp with time zone) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
  SELECT CASE
    WHEN until IS NOT NULL THEN cmp_is_minor(until)
    WHEN adult_confirmed IS NOT NULL THEN false
    ELSE NULL
  END;
$$;


--
-- Name: FUNCTION cmp_person_is_minor(until date, adult_confirmed timestamp with time zone); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.cmp_person_is_minor(until date, adult_confirmed timestamp with time zone) IS 'Section 9 for a person: their date of birth where held, else their confirmation of being 18 or over, else NULL (unknown, not adult).';


--
-- Name: cmp_primary_site_dco(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_primary_site_dco(p_project_id integer) RETURNS integer
    LANGUAGE sql STABLE
    AS $$
  SELECT coalesce(s.dco_override_user_id, d.owner_user_id)
    FROM project_site s
    LEFT JOIN data_source d ON d.source_id = s.source_id
   WHERE s.site_id = cmp_primary_site_id(p_project_id);
$$;


--
-- Name: FUNCTION cmp_primary_site_dco(p_project_id integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.cmp_primary_site_dco(p_project_id integer) IS 'The DCO a project routes to. Derived from cmp_primary_site_id so the two can never name different sites.';


--
-- Name: cmp_primary_site_id(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_primary_site_id(p_project_id integer) RETURNS integer
    LANGUAGE sql STABLE
    AS $$
  SELECT s.site_id
    FROM project_site s
    LEFT JOIN data_source d ON d.source_id = s.source_id
   WHERE s.project_id = p_project_id
     AND s.status = 'active'
     AND coalesce(s.dco_override_user_id, d.owner_user_id) IS NOT NULL
   ORDER BY s.site_id
   LIMIT 1;
$$;


--
-- Name: FUNCTION cmp_primary_site_id(p_project_id integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.cmp_primary_site_id(p_project_id integer) IS 'A project''s primary site: the earliest-registered active site that has an owner. The tie-break is site_id rather than a flag, because a flag is a thing somebody has to set and will forget.';


--
-- Name: cmp_restricted_country_lift_only(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_restricted_country_lift_only() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'restricted_country rows are never deleted' USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD.lifted_at IS NOT NULL THEN
    RAISE EXCEPTION 'a lifted restriction does not change' USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.country_id IS DISTINCT FROM OLD.country_id
     OR NEW.country_uuid IS DISTINCT FROM OLD.country_uuid
     OR NEW.country_code IS DISTINCT FROM OLD.country_code
     OR NEW.notification_ref IS DISTINCT FROM OLD.notification_ref
     OR NEW.listed_by IS DISTINCT FROM OLD.listed_by
     OR NEW.listed_at IS DISTINCT FROM OLD.listed_at THEN
    RAISE EXCEPTION 'only the lifting of a restriction may be recorded' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_rights_request_office_moves(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_rights_request_office_moves() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.office_id IS NOT DISTINCT FROM OLD.office_id THEN
    RETURN NEW;
  END IF;
  -- A claim: out of the shared intake, with who and when.
  IF OLD.office_id IS NULL AND NEW.office_id IS NOT NULL
     AND NEW.claimed_at IS NOT NULL AND NEW.claimed_by IS NOT NULL
     AND OLD.claimed_at IS NULL THEN
    RETURN NEW;
  END IF;
  -- A transfer: from one office to another, with a new stamp and its reason.
  IF OLD.office_id IS NOT NULL AND NEW.office_id IS NOT NULL
     AND NEW.transferred_from_office_id = OLD.office_id
     AND NEW.transferred_at IS DISTINCT FROM OLD.transferred_at
     AND NEW.transferred_at IS NOT NULL
     AND NEW.transferred_by IS NOT NULL
     AND NEW.transfer_reason IS NOT NULL THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION
    USING MESSAGE = 'A rights request changes office only by a claim or a transfer',
          ERRCODE = '42501';
END;
$$;


--
-- Name: cmp_site_owner_changed(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_site_owner_changed() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  affected int;
  owner    int;
BEGIN
  affected := COALESCE(NEW.project_id, OLD.project_id);
  owner := cmp_primary_site_dco(affected);

  -- Sites decide only when they have an opinion.
  --
  -- A NULL here means no active site has an owner yet, and that is not the same
  -- as "nobody owns this project". A project can be assigned before any site
  -- exists, and adding an unowned site to it must not quietly orphan it - an
  -- orphaned project is invisible to every DCO, which is a worse failure than a
  -- slightly stale owner and a much quieter one.
  --
  -- The consequence, stated so it is a decision rather than an oversight:
  -- un-assigning the last owned site leaves the project where it was. The
  -- person stays accountable until somebody else takes a site on it.
  IF owner IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  UPDATE project
     SET dco_user_id = owner,
         updated_at  = now()
   WHERE project_id = affected
     AND dco_user_id IS DISTINCT FROM owner;

  RETURN COALESCE(NEW, OLD);
END;
$$;


--
-- Name: FUNCTION cmp_site_owner_changed(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.cmp_site_owner_changed() IS 'Re-derives project.dco_user_id when a site is added, reassigned, deactivated or removed. This is what makes "move the site and the project follows" true rather than merely intended.';


--
-- Name: cmp_source_owner_changed(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_source_owner_changed() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  affected int;
  owner    int;
BEGIN
  FOR affected IN
    SELECT DISTINCT s.project_id FROM project_site s WHERE s.source_id = NEW.source_id
  LOOP
    owner := cmp_primary_site_dco(affected);

    IF owner IS NOT NULL THEN
      UPDATE project
         SET dco_user_id = owner, updated_at = now()
       WHERE project_id = affected
         AND dco_user_id IS DISTINCT FROM owner;

    ELSIF OLD.owner_user_id IS NOT NULL THEN
      -- Somebody has just stopped being accountable for this source, and no
      -- other source deployed on the project has an owner either.
      --
      -- The site trigger treats a NULL owner as "no opinion" and leaves the
      -- project where it was, because adding a site nobody runs yet must not
      -- orphan a project. This is a different thing wearing the same NULL: an
      -- explicit relinquishment. Leaving the name on the project would read as
      -- current, and an answer that reads as current is worse than none.
      --
      -- Only where they were the one holding it. A project assigned directly to
      -- somebody else is not theirs to vacate.
      UPDATE project
         SET dco_user_id = NULL, updated_at = now()
       WHERE project_id = affected
         AND dco_user_id = OLD.owner_user_id;
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;


--
-- Name: FUNCTION cmp_source_owner_changed(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.cmp_source_owner_changed() IS 'Re-routes every project collecting from a source when that source changes hands. The site-level trigger from 0005 covers sites moving between projects; this covers the source moving between people.';


--
-- Name: cmp_subject_needs_mobile(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_subject_needs_mobile() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.role = 'data_subject' AND NEW.mobile IS NULL THEN
    RAISE EXCEPTION 'a data principal needs a mobile'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'auth_user_subject_mobile_required';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_template_category_fits(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_template_category_fits() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  rnd int := (SELECT office_id FROM office WHERE office_code = 'rnd');
  category_office int;
BEGIN
  IF NEW.office_id = rnd THEN
    IF NEW.category_id IS NOT NULL THEN
      RAISE EXCEPTION 'notice_template: a DPO office template has no category'
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.category_id IS NULL THEN
    RAISE EXCEPTION 'notice_template: a Legal office template names its category'
      USING ERRCODE = 'check_violation';
  END IF;
  SELECT office_id INTO category_office FROM hr_category WHERE category_id = NEW.category_id;
  IF category_office IS DISTINCT FROM NEW.office_id THEN
    RAISE EXCEPTION 'notice_template: its category belongs to another office'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_template_version_freeze(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_template_version_freeze() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF OLD.status = 'draft' THEN
    RETURN NEW;
  END IF;
  IF OLD.status = 'approved' AND NEW.status = 'retired'
     AND NEW.template_id = OLD.template_id
     AND NEW.version = OLD.version
     AND NEW.reconsent_required = OLD.reconsent_required
     AND NEW.slot_guidance IS NOT DISTINCT FROM OLD.slot_guidance
     AND NEW.slot_max_length = OLD.slot_max_length
     AND NEW.withdraw_url = OLD.withdraw_url
     AND NEW.exercise_rights_url = OLD.exercise_rights_url
     AND NEW.board_complaint_url = OLD.board_complaint_url
     AND NEW.dpo_contact = OLD.dpo_contact
     AND NEW.applicable_to IS NOT DISTINCT FROM OLD.applicable_to
     AND NEW.approved_by = OLD.approved_by
     AND NEW.approved_at = OLD.approved_at THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION
    USING MESSAGE = 'An approved template version is frozen; open the next version instead',
          ERRCODE = '42501';
END;
$$;


--
-- Name: cmp_template_version_of_category(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_template_version_of_category() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM notice_template t
                  WHERE t.template_id = NEW.template_id AND t.category_id IS NOT NULL) THEN
    RAISE EXCEPTION 'template_version: a DPO office template is not versioned (ADR 0028)'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: cmp_template_version_part_freeze(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_template_version_part_freeze() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  target int := CASE TG_OP WHEN 'DELETE' THEN OLD.version_id ELSE NEW.version_id END;
  parent varchar(12);
BEGIN
  SELECT status INTO parent FROM template_version WHERE version_id = target;
  IF parent IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION
      USING MESSAGE = 'An approved template version is frozen; open the next version instead',
            ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.version_id <> OLD.version_id THEN
    RAISE EXCEPTION
      USING MESSAGE = 'A version''s text or purpose does not move to another version',
            ERRCODE = '42501';
  END IF;
  RETURN CASE TG_OP WHEN 'DELETE' THEN OLD ELSE NEW END;
END;
$$;


--
-- Name: cmp_touch_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cmp_touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: alembic_version; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alembic_version (
    version_num character varying(32) NOT NULL
);


--
-- Name: analytics_setting; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.analytics_setting (
    setting_id integer DEFAULT 1 NOT NULL,
    small_number_threshold integer DEFAULT 1 NOT NULL,
    updated_by integer,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT analytics_setting_setting_id_check CHECK ((setting_id = 1)),
    CONSTRAINT analytics_setting_small_number_threshold_check CHECK (((small_number_threshold >= 1) AND (small_number_threshold <= 100)))
);


--
-- Name: analytics_target; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.analytics_target (
    metric_key character varying(64) NOT NULL,
    target numeric NOT NULL,
    amber numeric,
    updated_by integer NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE analytics_target; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.analytics_target IS 'The administrator''s target and amber line for a metric; none: the catalogue default';


--
-- Name: asset_consent; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.asset_consent (
    asset_consent_id integer NOT NULL,
    asset_id integer NOT NULL,
    consent_id integer,
    subject_role public.subject_role NOT NULL,
    disposition public.disposition,
    disposition_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT consent_matches_role CHECK ((((subject_role = 'consented'::public.subject_role) AND (consent_id IS NOT NULL)) OR ((subject_role <> 'consented'::public.subject_role) AND (consent_id IS NULL))))
);

ALTER TABLE ONLY public.asset_consent FORCE ROW LEVEL SECURITY;


--
-- Name: asset_consent_asset_consent_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.asset_consent_asset_consent_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: asset_consent_asset_consent_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.asset_consent_asset_consent_id_seq OWNED BY public.asset_consent.asset_consent_id;


--
-- Name: audit_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_log (
    log_id bigint NOT NULL,
    log_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    event_type character varying(80) NOT NULL,
    actor_user_id integer,
    subject_user_id integer,
    entity_type character varying(60) NOT NULL,
    entity_id integer NOT NULL,
    occurred_at timestamp with time zone DEFAULT now() NOT NULL,
    detail_json jsonb
);


--
-- Name: audit_log_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_log_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_log_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.audit_log_log_id_seq OWNED BY public.audit_log.log_id;


--
-- Name: auth_user; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_user (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    username text,
    full_name text NOT NULL,
    email text,
    mobile text,
    organization_id text,
    role public.user_role DEFAULT 'data_subject'::public.user_role NOT NULL,
    person_type public.person_type,
    status public.user_status DEFAULT 'pending'::public.user_status NOT NULL,
    registered_via_link_id integer,
    password_hash character varying(255),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    dob text,
    mobile_verified_at timestamp with time zone,
    email_verified_at timestamp with time zone,
    secondary_email text,
    secondary_email_verified_at timestamp with time zone,
    email_hash text,
    secondary_email_hash text,
    mobile_hash text,
    username_hash text,
    organization_id_hash text,
    minor_until date,
    full_name_ngrams text[],
    office_id integer,
    employment_status text,
    employment_checked_at timestamp with time zone,
    adult_confirmed_at timestamp with time zone,
    CONSTRAINT auth_user_email_indexed CHECK (((email IS NULL) OR (email_hash IS NOT NULL))),
    CONSTRAINT auth_user_employment_status CHECK (((employment_status IS NULL) OR (employment_status = ANY (ARRAY['active'::text, 'inactive'::text])))),
    CONSTRAINT auth_user_mobile_indexed CHECK (((mobile IS NULL) OR (mobile_hash IS NOT NULL))),
    CONSTRAINT auth_user_office_by_role CHECK (((office_id IS NOT NULL) = (role = ANY (ARRAY['dpo'::public.user_role, 'legal'::public.user_role, 'rnd_user'::public.user_role, 'dco'::public.user_role, 'rco'::public.user_role, 'dco_admin'::public.user_role, 'hr_user'::public.user_role])))),
    CONSTRAINT auth_user_organization_id_indexed CHECK (((organization_id IS NULL) OR (organization_id_hash IS NOT NULL))),
    CONSTRAINT auth_user_secondary_email_differs CHECK (((secondary_email_hash IS NULL) OR (email_hash IS NULL) OR (secondary_email_hash <> email_hash))),
    CONSTRAINT auth_user_secondary_email_indexed CHECK (((secondary_email IS NULL) OR (secondary_email_hash IS NOT NULL))),
    CONSTRAINT auth_user_staff_email_required CHECK (((role = 'data_subject'::public.user_role) OR (email IS NOT NULL))),
    CONSTRAINT auth_user_username_indexed CHECK (((username IS NULL) OR (username_hash IS NOT NULL)))
);


--
-- Name: COLUMN auth_user.full_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.auth_user.full_name IS 'Sealed by the key service on write; the portals decrypt. Length is bounded by the API, not the column';


--
-- Name: COLUMN auth_user.dob; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.auth_user.dob IS 'Date of birth, sealed by the key service; text because ciphertext is not a date. The s.9 test reads minor_until';


--
-- Name: COLUMN auth_user.secondary_email; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.auth_user.secondary_email IS 'A second address the person added themselves; signs them in only once a code sent to it has come back';


--
-- Name: COLUMN auth_user.secondary_email_verified_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.auth_user.secondary_email_verified_at IS 'When a code sent to secondary_email came back; NULL means it never has';


--
-- Name: COLUMN auth_user.minor_until; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.auth_user.minor_until IS 'The date this person stops being a child under s.9: date of birth plus eighteen years. Kept in the clear so the test stays a comparison; dob itself is sealed';


--
-- Name: COLUMN auth_user.office_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.auth_user.office_id IS 'The office this account works in; NULL for the administrator, a data principal and a breach-only login';


--
-- Name: COLUMN auth_user.employment_status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.auth_user.employment_status IS 'What VerifyEmail last said of the account''s company address: active or inactive; NULL - never asked, or the last call failed';


--
-- Name: COLUMN auth_user.adult_confirmed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.auth_user.adult_confirmed_at IS 'When the person confirmed they are 18 or over (sign-up, a consent link, or the portal at sign-in); NULL until they do. A date of birth, where held, still decides first (cmp_person_is_minor).';


--
-- Name: auth_user_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.auth_user_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: auth_user_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.auth_user_id_seq OWNED BY public.auth_user.id;


--
-- Name: breach; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach (
    breach_id integer NOT NULL,
    breach_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    reference character varying(24) NOT NULL,
    title text NOT NULL,
    detected_at timestamp with time zone NOT NULL,
    began_at timestamp with time zone,
    location_kind character varying(12) NOT NULL,
    location_processor_id integer,
    location_source_id integer,
    location_detail text,
    status character varying(8) DEFAULT 'open'::character varying NOT NULL,
    recorded_by integer NOT NULL,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    origin text,
    discovery text,
    affected_systems text,
    incident_details text,
    impact_scale text,
    countries_involved text,
    data_nature text,
    subject_types text,
    entities_involved text,
    third_parties text,
    cyber_attack character varying(8),
    office_id integer NOT NULL,
    transferred_from_office_id integer,
    transferred_at timestamp with time zone,
    transferred_by integer,
    transfer_reason text,
    CONSTRAINT breach_began_before_detected CHECK (((began_at IS NULL) OR (began_at <= detected_at))),
    CONSTRAINT breach_cyber_attack CHECK (((cyber_attack)::text = ANY ((ARRAY['yes'::character varying, 'no'::character varying, 'unknown'::character varying])::text[]))),
    CONSTRAINT breach_location_kind CHECK (((location_kind)::text = ANY ((ARRAY['platform'::character varying, 'processor'::character varying, 'data_source'::character varying, 'other'::character varying])::text[]))),
    CONSTRAINT breach_location_named CHECK (((((location_kind)::text = 'processor'::text) = (location_processor_id IS NOT NULL)) AND (((location_kind)::text = 'data_source'::text) = (location_source_id IS NOT NULL)))),
    CONSTRAINT breach_status CHECK (((status)::text = ANY ((ARRAY['open'::character varying, 'closed'::character varying])::text[]))),
    CONSTRAINT breach_transfer_whole CHECK ((((transferred_from_office_id IS NULL) = (transferred_at IS NULL)) AND ((transferred_at IS NULL) = (transferred_by IS NULL)) AND ((transferred_at IS NULL) = (transfer_reason IS NULL))))
);

ALTER TABLE ONLY public.breach FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach IS 'A suspected or confirmed personal data breach (s.8(6), Rule 7). Only status changes; see breach_status_history';


--
-- Name: COLUMN breach.reference; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.reference IS 'The incident reference, INC-YYYY-NNNN, quoted from logging onwards. A row logged before 0038 carries the BR- string it was given. The breach reference is in breach_recording';


--
-- Name: COLUMN breach.detected_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.detected_at IS 'When it was first noticed, as entered by the DPO. Anchors the CERT-In clock';


--
-- Name: COLUMN breach.origin; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.origin IS 'As logged; optional; sealed (FREE_TEXT)';


--
-- Name: COLUMN breach.discovery; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.discovery IS 'As logged; optional; sealed (FREE_TEXT)';


--
-- Name: COLUMN breach.affected_systems; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.affected_systems IS 'As logged; optional; sealed (FREE_TEXT)';


--
-- Name: COLUMN breach.incident_details; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.incident_details IS 'As logged; optional; sealed (FREE_TEXT)';


--
-- Name: COLUMN breach.impact_scale; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.impact_scale IS 'As logged; optional; sealed (FREE_TEXT)';


--
-- Name: COLUMN breach.countries_involved; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.countries_involved IS 'As logged; optional; sealed (FREE_TEXT)';


--
-- Name: COLUMN breach.data_nature; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.data_nature IS 'As logged; optional; sealed (FREE_TEXT)';


--
-- Name: COLUMN breach.subject_types; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.subject_types IS 'As logged; optional; sealed (FREE_TEXT)';


--
-- Name: COLUMN breach.entities_involved; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.entities_involved IS 'As logged; optional; sealed (FREE_TEXT)';


--
-- Name: COLUMN breach.third_parties; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.third_parties IS 'As logged; optional; sealed (FREE_TEXT)';


--
-- Name: COLUMN breach.cyber_attack; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.cyber_attack IS 'As logged: yes, no or unknown. Yes made it reportable to CERT-In';


--
-- Name: COLUMN breach.transferred_from_office_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.transferred_from_office_id IS 'The office the last reassignment took it from';


--
-- Name: COLUMN breach.transferred_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.transferred_at IS 'When it was last reassigned to this office';


--
-- Name: COLUMN breach.transferred_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.transferred_by IS 'Who reassigned it';


--
-- Name: COLUMN breach.transfer_reason; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach.transfer_reason IS 'Why the last reassignment moved it to this office; sealed, FREE_TEXT';


--
-- Name: breach_affected; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_affected (
    affected_id integer NOT NULL,
    affected_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer NOT NULL,
    revision_id integer NOT NULL,
    auth_user_id integer NOT NULL,
    found_by character varying(12) NOT NULL,
    evidence jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT breach_affected_found_by CHECK (((found_by)::text = ANY ((ARRAY['processor'::character varying, 'data_source'::character varying, 'platform'::character varying, 'dpo'::character varying, 'upload'::character varying, 'project'::character varying])::text[])))
);

ALTER TABLE ONLY public.breach_affected FORCE ROW LEVEL SECURITY;


--
-- Name: breach_affected_affected_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_affected_affected_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_affected_affected_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_affected_affected_id_seq OWNED BY public.breach_affected.affected_id;


--
-- Name: breach_affected_revision; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_affected_revision (
    revision_id integer NOT NULL,
    revision_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer NOT NULL,
    revision integer NOT NULL,
    scopes jsonb DEFAULT '[]'::jsonb NOT NULL,
    derived integer NOT NULL,
    added_by_hand integer NOT NULL,
    excluded integer NOT NULL,
    newly_listed integer NOT NULL,
    note text,
    confirmed_by integer NOT NULL,
    confirmed_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT breach_affected_revision_counts CHECK (((derived >= 0) AND (added_by_hand >= 0) AND (excluded >= 0) AND (newly_listed >= 0))),
    CONSTRAINT breach_affected_revision_scopes_list CHECK ((jsonb_typeof(scopes) = 'array'::text))
);

ALTER TABLE ONLY public.breach_affected_revision FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_affected_revision; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_affected_revision IS 'One confirmation of who a breach touched, to the best of current knowledge (Rule 7(1), S3-02)';


--
-- Name: breach_affected_revision_revision_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_affected_revision_revision_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_affected_revision_revision_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_affected_revision_revision_id_seq OWNED BY public.breach_affected_revision.revision_id;


--
-- Name: breach_assessment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_assessment (
    assessment_id integer NOT NULL,
    assessment_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer NOT NULL,
    revision integer NOT NULL,
    began_at timestamp with time zone,
    nature_extent text,
    likely_impact text,
    consequences text,
    categories jsonb DEFAULT '[]'::jsonb NOT NULL,
    circumstances text,
    mitigation text,
    protective_steps text,
    caused_by_findings text,
    remedial_measures text,
    contact_point text,
    revised_by integer NOT NULL,
    revised_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT breach_assessment_categories_list CHECK ((jsonb_typeof(categories) = 'array'::text))
);

ALTER TABLE ONLY public.breach_assessment FORCE ROW LEVEL SECURITY;


--
-- Name: breach_assessment_assessment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_assessment_assessment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_assessment_assessment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_assessment_assessment_id_seq OWNED BY public.breach_assessment.assessment_id;


--
-- Name: breach_attachment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_attachment (
    attachment_id integer NOT NULL,
    attachment_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer NOT NULL,
    kind character varying(12) NOT NULL,
    note text,
    file_name text NOT NULL,
    storage_ref text NOT NULL,
    sha256 character(64) NOT NULL,
    size_bytes integer NOT NULL,
    content_type character varying(120) NOT NULL,
    added_by integer NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    report_id integer,
    CONSTRAINT breach_attachment_kind CHECK (((kind)::text = ANY ((ARRAY['email'::character varying, 'proof'::character varying, 'chat'::character varying, 'other'::character varying, 'approval'::character varying, 'sent_mail'::character varying])::text[]))),
    CONSTRAINT breach_attachment_proves_a_report CHECK ((((kind)::text = ANY ((ARRAY['approval'::character varying, 'sent_mail'::character varying])::text[])) = (report_id IS NOT NULL))),
    CONSTRAINT breach_attachment_size CHECK ((size_bytes > 0))
);

ALTER TABLE ONLY public.breach_attachment FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_attachment; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_attachment IS 'A file kept with an incident as evidence: an email, a proof, a chat. Append-only; never replaced or removed';


--
-- Name: COLUMN breach_attachment.note; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_attachment.note IS 'What it is, in a few words. Optional; sealed (FREE_TEXT)';


--
-- Name: COLUMN breach_attachment.file_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_attachment.file_name IS 'The name it was uploaded with. Sealed (FILE_NAME)';


--
-- Name: COLUMN breach_attachment.sha256; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_attachment.sha256 IS 'The hash of the file as uploaded; a download carries it beside the hash of what was read';


--
-- Name: COLUMN breach_attachment.report_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_attachment.report_id IS 'The report this proves: its internal approval, or that it was sent';


--
-- Name: breach_attachment_attachment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_attachment_attachment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_attachment_attachment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_attachment_attachment_id_seq OWNED BY public.breach_attachment.attachment_id;


--
-- Name: breach_board_recipient; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_board_recipient (
    recipient_id integer NOT NULL,
    recipient_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    full_name text,
    email text NOT NULL,
    email_hash text NOT NULL,
    added_by integer NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    removed_by integer,
    removed_at timestamp with time zone,
    one_off boolean DEFAULT false NOT NULL,
    mandatory boolean DEFAULT false NOT NULL,
    CONSTRAINT breach_board_recipient_mandatory_is_listed CHECK (((NOT mandatory) OR (removed_at IS NULL))),
    CONSTRAINT breach_board_recipient_one_off_stays CHECK (((NOT one_off) OR ((removed_at IS NULL) AND (NOT mandatory)))),
    CONSTRAINT breach_board_recipient_removal_whole CHECK (((removed_by IS NULL) = (removed_at IS NULL)))
);


--
-- Name: TABLE breach_board_recipient; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_board_recipient IS 'The organisation''s board: where its reports are mailed. Taken off, never deleted';


--
-- Name: COLUMN breach_board_recipient.full_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_board_recipient.full_name IS 'Optional. Sealed (NAME)';


--
-- Name: COLUMN breach_board_recipient.email; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_board_recipient.email IS 'Sealed (EMAIL); email_hash is its blind index';


--
-- Name: COLUMN breach_board_recipient.one_off; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_board_recipient.one_off IS 'Added by the sender for one report alone. Never on the list: the list, its uniqueness and Breach settings read only rows where this is false';


--
-- Name: COLUMN breach_board_recipient.mandatory; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_board_recipient.mandatory IS 'Goes with every report finalised while set; cannot be taken off the list while set; changes only with a breach_board_recipient_event';


--
-- Name: breach_board_recipient_event; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_board_recipient_event (
    event_id integer NOT NULL,
    recipient_id integer NOT NULL,
    kind character varying(10) NOT NULL,
    recorded_by integer NOT NULL,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT breach_board_recipient_event_kind CHECK (((kind)::text = ANY ((ARRAY['mandatory'::character varying, 'optional'::character varying])::text[])))
);


--
-- Name: TABLE breach_board_recipient_event; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_board_recipient_event IS 'Each time an entry on the organisation''s board list was made mandatory, or optional again: who and when. Append-only';


--
-- Name: breach_board_recipient_event_event_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_board_recipient_event_event_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_board_recipient_event_event_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_board_recipient_event_event_id_seq OWNED BY public.breach_board_recipient_event.event_id;


--
-- Name: breach_board_recipient_recipient_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_board_recipient_recipient_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_board_recipient_recipient_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_board_recipient_recipient_id_seq OWNED BY public.breach_board_recipient.recipient_id;


--
-- Name: breach_breach_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_breach_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_breach_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_breach_id_seq OWNED BY public.breach.breach_id;


--
-- Name: breach_contact; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_contact (
    contact_id integer NOT NULL,
    contact_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer NOT NULL,
    upload_id integer NOT NULL,
    full_name text,
    email text,
    mobile text,
    email_hash text,
    mobile_hash text,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT breach_contact_reachable CHECK (((email IS NOT NULL) OR (mobile IS NOT NULL)))
);

ALTER TABLE ONLY public.breach_contact FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_contact; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_contact IS 'Somebody a breach touched who has no account, from an uploaded list. Only ever added to';


--
-- Name: COLUMN breach_contact.full_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_contact.full_name IS 'Sealed (NAME)';


--
-- Name: COLUMN breach_contact.email; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_contact.email IS 'Sealed (EMAIL); email_hash is its blind index';


--
-- Name: COLUMN breach_contact.mobile; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_contact.mobile IS 'Sealed (MOBILE); mobile_hash is its blind index';


--
-- Name: breach_contact_contact_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_contact_contact_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_contact_contact_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_contact_contact_id_seq OWNED BY public.breach_contact.contact_id;


--
-- Name: breach_determination; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_determination (
    determination_id integer NOT NULL,
    determination_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer NOT NULL,
    outcome character varying(8) NOT NULL,
    reasoning text NOT NULL,
    became_aware_at timestamp with time zone,
    determined_by integer NOT NULL,
    determined_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT breach_determination_aware_when_yes CHECK ((((outcome)::text = 'yes'::text) = (became_aware_at IS NOT NULL))),
    CONSTRAINT breach_determination_outcome CHECK (((outcome)::text = ANY ((ARRAY['pending'::character varying, 'yes'::character varying, 'no'::character varying])::text[])))
);

ALTER TABLE ONLY public.breach_determination FORCE ROW LEVEL SECURITY;


--
-- Name: breach_determination_determination_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_determination_determination_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_determination_determination_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_determination_determination_id_seq OWNED BY public.breach_determination.determination_id;


--
-- Name: breach_escalation_recipient; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_escalation_recipient (
    recipient_id integer NOT NULL,
    recipient_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    full_name text,
    email text NOT NULL,
    email_hash text NOT NULL,
    added_by integer NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    removed_by integer,
    removed_at timestamp with time zone,
    CONSTRAINT breach_escalation_recipient_removal_whole CHECK (((removed_by IS NULL) = (removed_at IS NULL)))
);


--
-- Name: TABLE breach_escalation_recipient; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_escalation_recipient IS 'Management told when a report from the public link waits unclaimed for half an hour. Apart from the organisation''s board';


--
-- Name: COLUMN breach_escalation_recipient.full_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_escalation_recipient.full_name IS 'Sealed (NAME)';


--
-- Name: COLUMN breach_escalation_recipient.email; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_escalation_recipient.email IS 'Sealed (EMAIL)';


--
-- Name: COLUMN breach_escalation_recipient.email_hash; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_escalation_recipient.email_hash IS 'Blind index of the address: listed once';


--
-- Name: COLUMN breach_escalation_recipient.removed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_escalation_recipient.removed_at IS 'When it was taken off the list; the row is kept';


--
-- Name: breach_escalation_recipient_recipient_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_escalation_recipient_recipient_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_escalation_recipient_recipient_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_escalation_recipient_recipient_id_seq OWNED BY public.breach_escalation_recipient.recipient_id;


--
-- Name: breach_incident_ref_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_incident_ref_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_notice; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_notice (
    notice_id integer NOT NULL,
    notice_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer NOT NULL,
    version integer NOT NULL,
    what_happened text,
    consequences text,
    measures text,
    protective_steps text,
    contact text,
    created_by integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    approved_by integer,
    approved_at timestamp with time zone,
    CONSTRAINT breach_notice_approval_attributed CHECK (((approved_at IS NULL) = (approved_by IS NULL))),
    CONSTRAINT breach_notice_complete CHECK (((approved_at IS NULL) OR ((what_happened IS NOT NULL) AND (consequences IS NOT NULL) AND (measures IS NOT NULL) AND (protective_steps IS NOT NULL) AND (contact IS NOT NULL))))
);

ALTER TABLE ONLY public.breach_notice FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_notice; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_notice IS 'A version of the words sent to the people a breach touched (Rule 7(1)). Frozen once approved';


--
-- Name: breach_notice_delivery; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_notice_delivery (
    delivery_id integer NOT NULL,
    delivery_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    notice_id integer NOT NULL,
    auth_user_id integer,
    channel character varying(8) NOT NULL,
    attempt integer NOT NULL,
    status character varying(10) NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    contact_id integer,
    CONSTRAINT breach_notice_delivery_attempt CHECK ((attempt >= 1)),
    CONSTRAINT breach_notice_delivery_channel CHECK (((channel)::text = ANY ((ARRAY['portal'::character varying, 'email'::character varying, 'sms'::character varying])::text[]))),
    CONSTRAINT breach_notice_delivery_one_recipient CHECK ((num_nonnulls(auth_user_id, contact_id) = 1)),
    CONSTRAINT breach_notice_delivery_portal_at_once CHECK ((((channel)::text <> 'portal'::text) OR ((status)::text = 'delivered'::text))),
    CONSTRAINT breach_notice_delivery_portal_is_an_account CHECK ((((channel)::text <> 'portal'::text) OR (auth_user_id IS NOT NULL))),
    CONSTRAINT breach_notice_delivery_status CHECK (((status)::text = ANY ((ARRAY['queued'::character varying, 'delivered'::character varying, 'failed'::character varying])::text[])))
);

ALTER TABLE ONLY public.breach_notice_delivery FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_notice_delivery; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_notice_delivery IS 'The account of notices to principals, per version, person and channel (Rule 7(2)(b)(vi))';


--
-- Name: breach_notice_delivery_delivery_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_notice_delivery_delivery_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_notice_delivery_delivery_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_notice_delivery_delivery_id_seq OWNED BY public.breach_notice_delivery.delivery_id;


--
-- Name: breach_notice_notice_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_notice_notice_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_notice_notice_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_notice_notice_id_seq OWNED BY public.breach_notice.notice_id;


--
-- Name: breach_obligation; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_obligation (
    obligation_id integer NOT NULL,
    obligation_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer NOT NULL,
    kind character varying(20) NOT NULL,
    due_at timestamp with time zone,
    anchored_at timestamp with time zone,
    determination_id integer,
    created_by integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT breach_obligation_kind CHECK (((kind)::text = ANY ((ARRAY['cert_in'::character varying, 'board_intimation'::character varying, 'board_report'::character varying, 'principals'::character varying, 'org_board'::character varying])::text[])))
);

ALTER TABLE ONLY public.breach_obligation FORCE ROW LEVEL SECURITY;


--
-- Name: breach_obligation_event; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_obligation_event (
    event_id integer NOT NULL,
    event_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    obligation_id integer NOT NULL,
    kind character varying(16) NOT NULL,
    occurred_at timestamp with time zone,
    reference character varying(200),
    note text,
    due_at timestamp with time zone,
    anchored_at timestamp with time zone,
    requested_at timestamp with time zone,
    determination_id integer,
    recorded_by integer,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    reported_to text,
    CONSTRAINT breach_obligation_event_completed_when CHECK ((((kind)::text <> 'completed'::text) OR (occurred_at IS NOT NULL))),
    CONSTRAINT breach_obligation_event_extension CHECK ((((kind)::text <> 'extended'::text) OR ((due_at IS NOT NULL) AND (requested_at IS NOT NULL)))),
    CONSTRAINT breach_obligation_event_kind CHECK (((kind)::text = ANY ((ARRAY['completed'::character varying, 'not_applicable'::character varying, 'reinstated'::character varying, 'extended'::character varying, 'reopened'::character varying])::text[])))
);

ALTER TABLE ONLY public.breach_obligation_event FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN breach_obligation_event.determination_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_obligation_event.determination_id IS 'The determination that set the duty aside or brought it back. Required on not_applicable and reinstated events by trg_breach_obligation_event_cites_determination, except on a cert_in duty, which validation never moves';


--
-- Name: COLUMN breach_obligation_event.reported_to; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_obligation_event.reported_to IS 'Whom the organisation''s board was told through, on a completion of the org_board duty. Sealed (FREE_TEXT); required for that duty by trg_breach_org_board_reported_to';


--
-- Name: breach_obligation_event_event_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_obligation_event_event_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_obligation_event_event_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_obligation_event_event_id_seq OWNED BY public.breach_obligation_event.event_id;


--
-- Name: breach_obligation_obligation_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_obligation_obligation_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_obligation_obligation_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_obligation_obligation_id_seq OWNED BY public.breach_obligation.obligation_id;


--
-- Name: breach_recording; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_recording (
    recording_id integer NOT NULL,
    recording_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer NOT NULL,
    reference character varying(24) NOT NULL,
    determination_id integer NOT NULL,
    recorded_by integer NOT NULL,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.breach_recording FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_recording; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_recording IS 'An incident recorded as a personal data breach, by the first determination of yes. One per breach; never withdrawn (ADR 0022)';


--
-- Name: COLUMN breach_recording.reference; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_recording.reference IS 'The breach reference, BR-YYYY-NNNN, from breach_ref_seq: what principals and the Board are given. BR numbers count recorded breaches only';


--
-- Name: COLUMN breach_recording.determination_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_recording.determination_id IS 'The determination of yes that recorded it. A later no sets the DPDP duties aside and leaves this row';


--
-- Name: COLUMN breach_recording.recorded_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_recording.recorded_by IS 'Who made that determination';


--
-- Name: COLUMN breach_recording.recorded_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_recording.recorded_at IS 'When it was recorded: the moment of that determination';


--
-- Name: breach_recording_recording_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_recording_recording_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_recording_recording_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_recording_recording_id_seq OWNED BY public.breach_recording.recording_id;


--
-- Name: breach_ref_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_ref_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_report; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_report (
    report_id integer NOT NULL,
    report_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer NOT NULL,
    kind character varying(16) NOT NULL,
    version integer NOT NULL,
    created_by integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    finalised_by integer,
    finalised_at timestamp with time zone,
    filed_at timestamp with time zone,
    filed_reference character varying(200),
    filed_by integer,
    filed_recorded_at timestamp with time zone,
    CONSTRAINT breach_report_board_is_not_filed CHECK ((((kind)::text <> 'org_board'::text) OR (filed_at IS NULL))),
    CONSTRAINT breach_report_filed_after_finalised CHECK (((filed_at IS NULL) OR (finalised_at IS NOT NULL))),
    CONSTRAINT breach_report_filed_whole CHECK ((((filed_at IS NULL) = (filed_by IS NULL)) AND ((filed_at IS NULL) = (filed_recorded_at IS NULL)))),
    CONSTRAINT breach_report_finalised_whole CHECK (((finalised_at IS NULL) = (finalised_by IS NULL))),
    CONSTRAINT breach_report_kind CHECK (((kind)::text = ANY ((ARRAY['org_board'::character varying, 'board_intimation'::character varying, 'cert_in'::character varying, 'board_report'::character varying, 'closure'::character varying])::text[])))
);

ALTER TABLE ONLY public.breach_report FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_report; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_report IS 'A version of a report on a breach. Frozen once finalised, which mails the organisation''s board';


--
-- Name: COLUMN breach_report.filed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_report.filed_at IS 'When a person sent it to the regulator, as entered. The platform never sends it there';


--
-- Name: COLUMN breach_report.filed_reference; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_report.filed_reference IS 'What the regulator returned';


--
-- Name: breach_report_addressee; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_report_addressee (
    addressee_id integer NOT NULL,
    report_id integer NOT NULL,
    recipient_id integer NOT NULL,
    mandatory boolean DEFAULT false NOT NULL
);

ALTER TABLE ONLY public.breach_report_addressee FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_report_addressee; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_report_addressee IS 'Who one version of a report is addressed to, as the sender chose them when finalising: entries on the list and one-off addresses. Written before the version is frozen, never after';


--
-- Name: COLUMN breach_report_addressee.mandatory; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_report_addressee.mandatory IS 'Whether the entry was mandatory when the version was finalised';


--
-- Name: breach_report_addressee_addressee_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_report_addressee_addressee_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_report_addressee_addressee_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_report_addressee_addressee_id_seq OWNED BY public.breach_report_addressee.addressee_id;


--
-- Name: breach_report_delivery; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_report_delivery (
    delivery_id integer NOT NULL,
    delivery_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    report_id integer NOT NULL,
    recipient_id integer NOT NULL,
    attempt integer NOT NULL,
    status character varying(10) NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT breach_report_delivery_attempt CHECK ((attempt >= 1)),
    CONSTRAINT breach_report_delivery_status CHECK (((status)::text = ANY ((ARRAY['queued'::character varying, 'delivered'::character varying, 'failed'::character varying])::text[])))
);

ALTER TABLE ONLY public.breach_report_delivery FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_report_delivery; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_report_delivery IS 'The account of what was mailed to the organisation''s board, per report and address';


--
-- Name: breach_report_delivery_delivery_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_report_delivery_delivery_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_report_delivery_delivery_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_report_delivery_delivery_id_seq OWNED BY public.breach_report_delivery.delivery_id;


--
-- Name: breach_report_report_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_report_report_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_report_report_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_report_report_id_seq OWNED BY public.breach_report.report_id;


--
-- Name: breach_report_section; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_report_section (
    section_id integer NOT NULL,
    report_id integer NOT NULL,
    ordinal smallint NOT NULL,
    section_key character varying(32) NOT NULL,
    body text
);

ALTER TABLE ONLY public.breach_report_section FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_report_section; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_report_section IS 'A report''s words, a section at a time. Frozen with the report';


--
-- Name: COLUMN breach_report_section.body; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_report_section.body IS 'Sealed (FREE_TEXT). NULL where nothing is written, so completeness reads through the seal';


--
-- Name: breach_report_section_section_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_report_section_section_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_report_section_section_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_report_section_section_id_seq OWNED BY public.breach_report_section.section_id;


--
-- Name: breach_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_settings (
    settings_id smallint DEFAULT 1 NOT NULL,
    intake_roles text[] DEFAULT ARRAY['dpo'::text, 'legal'::text] NOT NULL,
    updated_by integer,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT breach_settings_one_row CHECK ((settings_id = 1))
);


--
-- Name: TABLE breach_settings; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_settings IS 'One row: how the office has set the breach workflow up';


--
-- Name: COLUMN breach_settings.intake_roles; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_settings.intake_roles IS 'Roles whose active accounts are mailed when a report arrives through the public link';


--
-- Name: breach_status_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_status_history (
    history_id integer NOT NULL,
    breach_id integer NOT NULL,
    from_status character varying(8),
    to_status character varying(8) NOT NULL,
    reason text,
    changed_by integer NOT NULL,
    changed_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.breach_status_history FORCE ROW LEVEL SECURITY;


--
-- Name: breach_status_history_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_status_history_history_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_status_history_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_status_history_history_id_seq OWNED BY public.breach_status_history.history_id;


--
-- Name: breach_temporary_access; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_temporary_access (
    access_id integer NOT NULL,
    access_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer,
    user_id integer NOT NULL,
    ticket_id integer,
    account_created boolean NOT NULL,
    previous_role public.user_role,
    granted_by integer NOT NULL,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    ended_at timestamp with time zone,
    ended_by integer,
    end_cause character varying(24),
    holder_id integer,
    CONSTRAINT breach_temporary_access_cause CHECK (((end_cause IS NULL) OR ((end_cause)::text = ANY ((ARRAY['breach_closed'::character varying, 'ticket_withdrawn'::character varying, 'account_deactivated'::character varying, 'request_closed'::character varying, 'reassigned'::character varying])::text[])))),
    CONSTRAINT breach_temporary_access_ended CHECK (((ended_at IS NULL) = (end_cause IS NULL))),
    CONSTRAINT temporary_access_for_one_ticket CHECK ((((breach_id IS NOT NULL) AND (ticket_id IS NOT NULL) AND (holder_id IS NULL)) OR ((breach_id IS NULL) AND (ticket_id IS NULL) AND (holder_id IS NOT NULL))))
);


--
-- Name: TABLE breach_temporary_access; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_temporary_access IS 'A temporary login: one grant of the breach_holder role for one breach (S3-09) or, since 0049, one rights ticket. Ends once; never deleted';


--
-- Name: COLUMN breach_temporary_access.previous_role; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_temporary_access.previous_role IS 'The role the account held before the grant, for an account that already existed; NULL for one made for the breach';


--
-- Name: COLUMN breach_temporary_access.end_cause; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_temporary_access.end_cause IS 'breach_closed, request_closed, ticket_withdrawn, reassigned or account_deactivated';


--
-- Name: breach_temporary_access_access_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_temporary_access_access_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_temporary_access_access_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_temporary_access_access_id_seq OWNED BY public.breach_temporary_access.access_id;


--
-- Name: breach_ticket; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_ticket (
    ticket_id integer NOT NULL,
    ticket_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer NOT NULL,
    holder_user_id integer NOT NULL,
    assigned_by integer NOT NULL,
    parent_ticket_id integer,
    instruction text NOT NULL,
    answer_by date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    office_read_at timestamp with time zone,
    holder_read_at timestamp with time zone
);

ALTER TABLE ONLY public.breach_ticket FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_ticket; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_ticket IS 'A breach ticket: one person asked to act on one breach (S3-08, ADR 0023). Only the read markers change';


--
-- Name: COLUMN breach_ticket.instruction; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_ticket.instruction IS 'What the ticket opened with: the DPO''s instruction, or the adding colleague''s note. Sealed (FREE_TEXT)';


--
-- Name: COLUMN breach_ticket.answer_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_ticket.answer_by IS 'Optional date the holder is asked to answer by (BD-20). Shown to both sides; counted on the DPO''s dashboard';


--
-- Name: breach_ticket_event; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_ticket_event (
    event_id integer NOT NULL,
    event_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket_id integer NOT NULL,
    kind character varying(12) NOT NULL,
    outcome character varying(8),
    summary text,
    reason text,
    actor_user_id integer NOT NULL,
    occurred_at timestamp with time zone DEFAULT now() NOT NULL,
    date_before date,
    date_after date,
    CONSTRAINT breach_ticket_event_date CHECK ((((kind)::text = 'date_changed'::text) = (date_after IS NOT NULL))),
    CONSTRAINT breach_ticket_event_kind CHECK (((kind)::text = ANY ((ARRAY['returned'::character varying, 'sent_back'::character varying, 'closed'::character varying, 'withdrawn'::character varying, 'reopened'::character varying, 'date_changed'::character varying])::text[]))),
    CONSTRAINT breach_ticket_event_outcome CHECK (((((kind)::text = 'returned'::text) = (outcome IS NOT NULL)) AND ((outcome IS NULL) OR ((outcome)::text = ANY ((ARRAY['done'::character varying, 'partial'::character varying, 'failed'::character varying])::text[]))))),
    CONSTRAINT breach_ticket_event_reason CHECK ((((kind)::text <> ALL ((ARRAY['sent_back'::character varying, 'withdrawn'::character varying, 'reopened'::character varying, 'date_changed'::character varying])::text[])) OR (reason IS NOT NULL))),
    CONSTRAINT breach_ticket_event_summary CHECK ((((kind)::text <> 'returned'::text) OR (summary IS NOT NULL)))
);

ALTER TABLE ONLY public.breach_ticket_event FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_ticket_event; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_ticket_event IS 'What happened to a breach ticket after it was assigned. Append-only; its state is read by folding these';


--
-- Name: COLUMN breach_ticket_event.summary; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_ticket_event.summary IS 'The holder''s account of what was done, with a return. Sealed (FREE_TEXT)';


--
-- Name: COLUMN breach_ticket_event.reason; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_ticket_event.reason IS 'Why the DPO sent it back, withdrew or reopened it. Sealed (FREE_TEXT)';


--
-- Name: COLUMN breach_ticket_event.date_before; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_ticket_event.date_before IS 'On a date_changed event: the date it replaced, or NULL if there was none';


--
-- Name: COLUMN breach_ticket_event.date_after; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_ticket_event.date_after IS 'On a date_changed event: the new date';


--
-- Name: breach_ticket_event_event_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_ticket_event_event_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_ticket_event_event_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_ticket_event_event_id_seq OWNED BY public.breach_ticket_event.event_id;


--
-- Name: breach_ticket_message; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_ticket_message (
    message_id integer NOT NULL,
    message_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket_id integer NOT NULL,
    author_user_id integer,
    author_side character varying(10) NOT NULL,
    kind character varying(12) DEFAULT 'message'::character varying NOT NULL,
    body text NOT NULL,
    evidence_ref text,
    evidence_hash text,
    evidence_name text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT breach_ticket_message_kind CHECK (((kind)::text = ANY ((ARRAY['instruction'::character varying, 'message'::character varying, 'return'::character varying, 'status'::character varying])::text[]))),
    CONSTRAINT breach_ticket_message_side CHECK (((author_side)::text = ANY ((ARRAY['office'::character varying, 'holder'::character varying, 'system'::character varying])::text[])))
);

ALTER TABLE ONLY public.breach_ticket_message FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_ticket_message; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_ticket_message IS 'A breach ticket''s thread. Append-only by trigger and grant; body and evidence_name sealed';


--
-- Name: breach_ticket_message_message_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_ticket_message_message_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_ticket_message_message_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_ticket_message_message_id_seq OWNED BY public.breach_ticket_message.message_id;


--
-- Name: breach_ticket_ticket_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_ticket_ticket_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_ticket_ticket_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_ticket_ticket_id_seq OWNED BY public.breach_ticket.ticket_id;


--
-- Name: breach_upload; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breach_upload (
    upload_id integer NOT NULL,
    upload_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    breach_id integer NOT NULL,
    kind character varying(10) NOT NULL,
    file_name text NOT NULL,
    sha256 character(64) NOT NULL,
    rows_read integer NOT NULL,
    matched_people integer NOT NULL,
    new_contacts integer NOT NULL,
    already_listed integer NOT NULL,
    unreadable integer NOT NULL,
    untraceable integer DEFAULT 0 NOT NULL,
    added_by integer NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT breach_upload_counts CHECK (((rows_read >= 0) AND (matched_people >= 0) AND (new_contacts >= 0) AND (already_listed >= 0) AND (unreadable >= 0) AND (untraceable >= 0))),
    CONSTRAINT breach_upload_kind CHECK (((kind)::text = ANY ((ARRAY['contacts'::character varying, 'assets'::character varying, 'typed'::character varying])::text[])))
);

ALTER TABLE ONLY public.breach_upload FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE breach_upload; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breach_upload IS 'A list of the people a breach touched, or of its assets, as sent to us. The file is not kept';


--
-- Name: COLUMN breach_upload.file_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.breach_upload.file_name IS 'The name it was uploaded with. Sealed (FILE_NAME)';


--
-- Name: breach_upload_upload_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.breach_upload_upload_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: breach_upload_upload_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.breach_upload_upload_id_seq OWNED BY public.breach_upload.upload_id;


--
-- Name: category_processor; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.category_processor (
    category_processor_id integer NOT NULL,
    category_processor_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    category_id integer NOT NULL,
    processor_id integer NOT NULL,
    processor_role character varying(12) NOT NULL,
    respondent_user_id integer,
    added_by integer NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    removed_at timestamp with time zone,
    removed_by integer,
    CONSTRAINT category_processor_removed CHECK (((removed_at IS NULL) = (removed_by IS NULL))),
    CONSTRAINT category_processor_role CHECK (((processor_role)::text = ANY ((ARRAY['hrms'::character varying, 'database'::character varying, 'vendor'::character varying])::text[])))
);

ALTER TABLE ONLY public.category_processor FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE category_processor; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.category_processor IS 'A processor holding data collected under a category, with the account that answers for it; removed by date, never deleted';


--
-- Name: COLUMN category_processor.respondent_user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.category_processor.respondent_user_id IS 'Who answers for this processor on the category''s requests and withdrawals; NULL means the activity''s HR PoC';


--
-- Name: category_processor_category_processor_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.category_processor_category_processor_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: category_processor_category_processor_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.category_processor_category_processor_id_seq OWNED BY public.category_processor.category_processor_id;


--
-- Name: collection; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.collection (
    collection_id integer NOT NULL,
    collection_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    source_id integer NOT NULL,
    source_collection_ref character varying(120) NOT NULL,
    project_id integer NOT NULL,
    site_id integer,
    batch_id integer NOT NULL,
    agent_ref character varying(120),
    collected_on date NOT NULL,
    declared_asset_count integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.collection FORCE ROW LEVEL SECURITY;


--
-- Name: collection_collection_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.collection_collection_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: collection_collection_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.collection_collection_id_seq OWNED BY public.collection.collection_id;


--
-- Name: collection_owner_processor; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.collection_owner_processor (
    user_id integer NOT NULL,
    processor_id integer NOT NULL,
    assigned_by integer,
    assigned_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE collection_owner_processor; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.collection_owner_processor IS 'The processors a DCO or an RCO collects for; they see and register data sources under these only (0050)';


--
-- Name: COLUMN collection_owner_processor.assigned_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.collection_owner_processor.assigned_by IS 'The administrator who assigned it; NULL when derived from source ownership by 0050';


--
-- Name: consent_artefact; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.consent_artefact (
    consent_id integer NOT NULL,
    consent_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    auth_user_id integer NOT NULL,
    notice_id integer NOT NULL,
    notice_language_id integer NOT NULL,
    notice_content_hash text NOT NULL,
    link_id integer NOT NULL,
    served_at timestamp with time zone NOT NULL,
    affirmative_action_at timestamp with time zone NOT NULL,
    action_type public.action_type NOT NULL,
    ip_address text,
    is_withdrawal boolean DEFAULT false NOT NULL,
    supersedes_consent_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT served_before_action CHECK ((served_at <= affirmative_action_at))
);

ALTER TABLE ONLY public.consent_artefact FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN consent_artefact.ip_address; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.consent_artefact.ip_address IS 'The address she consented from, sealed by the key service; text rather than inet because ciphertext is not an address';


--
-- Name: consent_artefact_consent_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.consent_artefact_consent_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: consent_artefact_consent_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.consent_artefact_consent_id_seq OWNED BY public.consent_artefact.consent_id;


--
-- Name: consent_link; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.consent_link (
    link_id integer NOT NULL,
    link_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    notice_id integer NOT NULL,
    site_id integer NOT NULL,
    token character varying(64) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    max_uses integer,
    use_count integer DEFAULT 0 NOT NULL,
    status public.link_status DEFAULT 'active'::public.link_status NOT NULL,
    created_by integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked_by integer,
    revoked_at timestamp with time zone,
    token_sealed bytea,
    office_id integer NOT NULL,
    audience_mode character varying(4) DEFAULT 'otp'::character varying NOT NULL,
    CONSTRAINT consent_link_audience_mode CHECK (((audience_mode)::text = ANY ((ARRAY['sso'::character varying, 'otp'::character varying])::text[])))
);

ALTER TABLE ONLY public.consent_link FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN consent_link.token; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.consent_link.token IS 'Keyed digest of the token, and still the only thing lookups match on. A request presents a token, it is fingerprinted, and this column is compared - token_sealed is never used to authenticate, only to re-display.';


--
-- Name: COLUMN consent_link.token_sealed; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.consent_link.token_sealed IS 'The link token, encrypted under a key derived from the application secret. Lets the URL be shown again to whoever needs to share it. NULL on links minted before 0011, whose tokens were never kept - those stay unrecoverable and the interface says so rather than showing a blank link.';


--
-- Name: COLUMN consent_link.audience_mode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.consent_link.audience_mode IS 'How the link signs a person in: sso through the organisation (employees) or otp by a code (ADR 0034)';


--
-- Name: consent_link_change; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.consent_link_change (
    change_id integer NOT NULL,
    change_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    link_id integer NOT NULL,
    changed_by integer NOT NULL,
    changed_at timestamp with time zone DEFAULT now() NOT NULL,
    renewed boolean DEFAULT false NOT NULL,
    expires_before timestamp with time zone NOT NULL,
    expires_after timestamp with time zone NOT NULL,
    max_uses_before integer,
    max_uses_after integer,
    reason text NOT NULL,
    office_id integer NOT NULL
);

ALTER TABLE ONLY public.consent_link_change FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE consent_link_change; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.consent_link_change IS 'A consent link''s expiry or use limit changed in place, keeping its URL; the reason sealed';


--
-- Name: consent_link_change_change_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.consent_link_change_change_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: consent_link_change_change_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.consent_link_change_change_id_seq OWNED BY public.consent_link_change.change_id;


--
-- Name: consent_link_link_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.consent_link_link_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: consent_link_link_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.consent_link_link_id_seq OWNED BY public.consent_link.link_id;


--
-- Name: consent_purpose_grant; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.consent_purpose_grant (
    grant_id integer NOT NULL,
    consent_id integer NOT NULL,
    purpose_id integer NOT NULL,
    granted boolean NOT NULL
);

ALTER TABLE ONLY public.consent_purpose_grant FORCE ROW LEVEL SECURITY;


--
-- Name: consent_purpose_grant_grant_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.consent_purpose_grant_grant_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: consent_purpose_grant_grant_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.consent_purpose_grant_grant_id_seq OWNED BY public.consent_purpose_grant.grant_id;


--
-- Name: data_asset; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.data_asset (
    asset_id integer NOT NULL,
    asset_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    source_id integer NOT NULL,
    source_asset_ref character varying(160) NOT NULL,
    collection_id integer NOT NULL,
    asset_type public.asset_type NOT NULL,
    storage_ref text,
    has_unmapped_subjects boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.data_asset FORCE ROW LEVEL SECURITY;


--
-- Name: data_asset_asset_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.data_asset_asset_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: data_asset_asset_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.data_asset_asset_id_seq OWNED BY public.data_asset.asset_id;


--
-- Name: data_source; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.data_source (
    source_id integer NOT NULL,
    source_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    source_code character varying(60) NOT NULL,
    name character varying(200) NOT NULL,
    source_role public.source_role NOT NULL,
    exchange_mode public.exchange_mode NOT NULL,
    id_scheme character varying(120),
    processor_id integer,
    site_id integer,
    is_authoritative_for text[] DEFAULT '{}'::text[] NOT NULL,
    status public.record_status DEFAULT 'active'::public.record_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    owner_user_id integer
);


--
-- Name: COLUMN data_source.owner_user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.data_source.owner_user_id IS 'The DCO or RCO accountable for this source. One answer, here, because the same rig serving three projects had its owner recorded three times when this lived on project_site - and nothing stopped those three disagreeing.';


--
-- Name: data_source_code_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.data_source_code_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: data_source_code_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.data_source_code_seq OWNED BY public.data_source.source_code;


--
-- Name: data_source_source_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.data_source_source_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: data_source_source_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.data_source_source_id_seq OWNED BY public.data_source.source_id;


--
-- Name: datavault_check; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datavault_check (
    check_id integer NOT NULL,
    check_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id integer NOT NULL,
    asked_by integer,
    asked_at timestamp with time zone DEFAULT now() NOT NULL,
    outcome text NOT NULL,
    failure text,
    asset_count integer DEFAULT 0 NOT NULL,
    CONSTRAINT datavault_check_failure_whole CHECK (((outcome = 'failed'::text) = (failure IS NOT NULL))),
    CONSTRAINT datavault_check_outcome CHECK ((outcome = ANY (ARRAY['answered'::text, 'failed'::text])))
);

ALTER TABLE ONLY public.datavault_check FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE datavault_check; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.datavault_check IS 'One call to DataVault for a rights request: what it holds of the person';


--
-- Name: COLUMN datavault_check.asked_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_check.asked_by IS 'Who pressed Check in DataVault; NULL: the platform, when holders were found';


--
-- Name: COLUMN datavault_check.failure; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_check.failure IS 'Why it was not answered, as a short code (timeout, status_503, unreadable); never a body';


--
-- Name: datavault_check_asset; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datavault_check_asset (
    row_id integer NOT NULL,
    check_id integer NOT NULL,
    "position" integer NOT NULL,
    asset_ref text NOT NULL,
    consent_ref text,
    project_ref text,
    consent_id integer,
    project_id integer,
    mid text,
    datapath text,
    consent_ref_is_number boolean
);

ALTER TABLE ONLY public.datavault_check_asset FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE datavault_check_asset; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.datavault_check_asset IS 'An asset DataVault listed in answer to a check';


--
-- Name: COLUMN datavault_check_asset.asset_ref; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_check_asset.asset_ref IS 'DataVault''s own identifier for the asset';


--
-- Name: COLUMN datavault_check_asset.consent_ref; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_check_asset.consent_ref IS 'The consent as DataVault named it';


--
-- Name: COLUMN datavault_check_asset.project_ref; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_check_asset.project_ref IS 'The project as DataVault named it';


--
-- Name: COLUMN datavault_check_asset.consent_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_check_asset.consent_id IS 'Our consent, where what DataVault named is one of this person''s; NULL otherwise';


--
-- Name: COLUMN datavault_check_asset.project_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_check_asset.project_id IS 'Our project, where what DataVault named is one; NULL otherwise';


--
-- Name: COLUMN datavault_check_asset.mid; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_check_asset.mid IS 'DataVault''s mid for the asset, as sent';


--
-- Name: COLUMN datavault_check_asset.datapath; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_check_asset.datapath IS 'Where DataVault keeps the asset, as sent';


--
-- Name: COLUMN datavault_check_asset.consent_ref_is_number; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_check_asset.consent_ref_is_number IS 'Whether DataVault gave consent_ref as a JSON number; NULL: checked before this was kept';


--
-- Name: datavault_check_asset_row_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.datavault_check_asset_row_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: datavault_check_asset_row_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.datavault_check_asset_row_id_seq OWNED BY public.datavault_check_asset.row_id;


--
-- Name: datavault_check_check_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.datavault_check_check_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: datavault_check_check_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.datavault_check_check_id_seq OWNED BY public.datavault_check.check_id;


--
-- Name: datavault_connection; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datavault_connection (
    connection_id smallint DEFAULT 1 NOT NULL,
    base_url text,
    api_key_sealed bytea,
    api_key_header text DEFAULT 'X-API-Key'::text NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    updated_by integer,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    erasure_url text,
    id_format text DEFAULT 'numeric'::text NOT NULL,
    consent_changes boolean DEFAULT false NOT NULL,
    consent_changes_after integer,
    consent_changes_since timestamp with time zone,
    CONSTRAINT datavault_connection_changes_have_url CHECK (((NOT consent_changes) OR (erasure_url IS NOT NULL))),
    CONSTRAINT datavault_connection_enabled_has_url CHECK (((NOT enabled) OR (base_url IS NOT NULL))),
    CONSTRAINT datavault_connection_id_format CHECK ((id_format = ANY (ARRAY['numeric'::text, 'uuid'::text]))),
    CONSTRAINT datavault_connection_one_row CHECK ((connection_id = 1))
);


--
-- Name: TABLE datavault_connection; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.datavault_connection IS 'One row: where DataVault is reached and with what key; kept by the administrator';


--
-- Name: COLUMN datavault_connection.base_url; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_connection.base_url IS 'The address the lookup is appended to; NULL: not set up';


--
-- Name: COLUMN datavault_connection.api_key_sealed; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_connection.api_key_sealed IS 'The key DataVault asks for, encrypted with the application key; never served';


--
-- Name: COLUMN datavault_connection.api_key_header; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_connection.api_key_header IS 'The header the key is sent in';


--
-- Name: COLUMN datavault_connection.enabled; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_connection.enabled IS 'Whether the platform may call DataVault at all';


--
-- Name: COLUMN datavault_connection.erasure_url; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_connection.erasure_url IS 'The address /erasures and /consent-changes are appended to; NULL: neither call is made';


--
-- Name: COLUMN datavault_connection.id_format; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_connection.id_format IS 'How a person, a consent and a project are named in every call: numeric (the IDs the console shows) or uuid';


--
-- Name: COLUMN datavault_connection.consent_changes; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_connection.consent_changes IS 'Whether DataVault is told of consent changes by itself';


--
-- Name: COLUMN datavault_connection.consent_changes_after; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_connection.consent_changes_after IS 'The highest consent on record when consent changes were first switched on: none up to it is ever read';


--
-- Name: COLUMN datavault_connection.consent_changes_since; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_connection.consent_changes_since IS 'When consent changes were first switched on: a validity that ran out before it is never reported';


--
-- Name: datavault_consent_change; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datavault_consent_change (
    change_id integer NOT NULL,
    message_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    consent_id integer NOT NULL,
    chain_root_id integer NOT NULL,
    change text NOT NULL,
    action text NOT NULL,
    purposes_granted text[] DEFAULT '{}'::text[] NOT NULL,
    purposes_removed text[] DEFAULT '{}'::text[] NOT NULL,
    effective_at timestamp with time zone NOT NULL,
    queued_at timestamp with time zone DEFAULT now() NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    last_attempt_at timestamp with time zone,
    next_attempt_at timestamp with time zone DEFAULT now() NOT NULL,
    failure text,
    delivered_at timestamp with time zone,
    result text,
    assets_affected integer,
    superseded_at timestamp with time zone,
    CONSTRAINT datavault_consent_change_action CHECK ((action = ANY (ARRAY['restrict'::text, 'lift_restriction'::text]))),
    CONSTRAINT datavault_consent_change_delivery_whole CHECK (((delivered_at IS NULL) = (result IS NULL))),
    CONSTRAINT datavault_consent_change_kind CHECK ((change = ANY (ARRAY['withdrawn'::text, 'partly_withdrawn'::text, 'expired'::text, 'granted_again'::text]))),
    CONSTRAINT datavault_consent_change_result CHECK (((result IS NULL) OR (result = ANY (ARRAY['applied'::text, 'duplicate'::text, 'stale'::text]))))
);

ALTER TABLE ONLY public.datavault_consent_change FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE datavault_consent_change; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.datavault_consent_change IS 'A consent change DataVault is told of: queued first, sent after, retried until it answers';


--
-- Name: COLUMN datavault_consent_change.change_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_consent_change.change_id IS 'Also the message''s sequence: it grows with every message';


--
-- Name: COLUMN datavault_consent_change.consent_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_consent_change.consent_id IS 'The consent in force when it was queued';


--
-- Name: COLUMN datavault_consent_change.chain_root_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_consent_change.chain_root_id IS 'The first consent of the chain - the same person and notice - which names the chain';


--
-- Name: COLUMN datavault_consent_change.purposes_granted; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_consent_change.purposes_granted IS 'Every purpose the assets may be used for after it, by code: the whole state, not a difference';


--
-- Name: COLUMN datavault_consent_change.purposes_removed; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_consent_change.purposes_removed IS 'The purposes it took away, by code';


--
-- Name: COLUMN datavault_consent_change.failure; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_consent_change.failure IS 'Why the last try was not answered, as a short code; NULL once delivered';


--
-- Name: COLUMN datavault_consent_change.result; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_consent_change.result IS 'DataVault''s answer: applied, duplicate or stale - each counts as delivered';


--
-- Name: COLUMN datavault_consent_change.superseded_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_consent_change.superseded_at IS 'Set aside unsent: a later message for the same chain carries the whole state';


--
-- Name: datavault_consent_change_change_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.datavault_consent_change_change_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: datavault_consent_change_change_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.datavault_consent_change_change_id_seq OWNED BY public.datavault_consent_change.change_id;


--
-- Name: datavault_consent_noted; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datavault_consent_noted (
    consent_id integer NOT NULL,
    noted_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.datavault_consent_noted FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE datavault_consent_noted; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.datavault_consent_noted IS 'The consents already read for what DataVault must be told: each is read once';


--
-- Name: datavault_erasure; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datavault_erasure (
    erasure_id integer NOT NULL,
    erasure_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id integer NOT NULL,
    check_id integer NOT NULL,
    id_format text NOT NULL,
    sent_by integer NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL,
    asks integer DEFAULT 0 NOT NULL,
    last_asked_at timestamp with time zone,
    last_asked_by integer,
    answered_at timestamp with time zone,
    failure text,
    CONSTRAINT datavault_erasure_id_format CHECK ((id_format = ANY (ARRAY['numeric'::text, 'uuid'::text])))
);

ALTER TABLE ONLY public.datavault_erasure FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE datavault_erasure; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.datavault_erasure IS 'One instruction to DataVault to erase assets, on an erasure request';


--
-- Name: COLUMN datavault_erasure.erasure_uuid; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_erasure.erasure_uuid IS 'The erasure_id DataVault is given; repeating it asks for the state and starts nothing new';


--
-- Name: COLUMN datavault_erasure.check_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_erasure.check_id IS 'The check whose list of assets it was drawn from';


--
-- Name: COLUMN datavault_erasure.id_format; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_erasure.id_format IS 'How the person and the request were named in it. Fixed once DataVault has answered it, so a repeat says the same';


--
-- Name: COLUMN datavault_erasure.asks; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_erasure.asks IS 'How many times it has been sent, the first included';


--
-- Name: COLUMN datavault_erasure.answered_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_erasure.answered_at IS 'When DataVault last answered it; NULL: not yet';


--
-- Name: COLUMN datavault_erasure.failure; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_erasure.failure IS 'Why the last ask was not answered, as a short code; NULL when it was';


--
-- Name: datavault_erasure_asset; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datavault_erasure_asset (
    row_id integer NOT NULL,
    erasure_id integer NOT NULL,
    "position" integer NOT NULL,
    asset_ref text NOT NULL,
    consent_sent jsonb,
    status text DEFAULT 'unanswered'::text NOT NULL,
    status_at timestamp with time zone,
    completed_at timestamp with time zone,
    reason text,
    CONSTRAINT datavault_erasure_asset_status CHECK ((status = ANY (ARRAY['unanswered'::text, 'pending'::text, 'erased'::text, 'failed'::text, 'not_held'::text])))
);

ALTER TABLE ONLY public.datavault_erasure_asset FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE datavault_erasure_asset; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.datavault_erasure_asset IS 'An asset named in an erasure instruction, and what DataVault last said of it';


--
-- Name: COLUMN datavault_erasure_asset.asset_ref; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_erasure_asset.asset_ref IS 'DataVault''s own identifier for the asset';


--
-- Name: COLUMN datavault_erasure_asset.consent_sent; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_erasure_asset.consent_sent IS 'The consent it was sent with, as DataVault gave it at the check: a JSON number or a JSON text';


--
-- Name: COLUMN datavault_erasure_asset.status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_erasure_asset.status IS 'unanswered until DataVault says: pending, or one of the final erased, failed, not_held';


--
-- Name: COLUMN datavault_erasure_asset.completed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_erasure_asset.completed_at IS 'When DataVault says it was erased';


--
-- Name: COLUMN datavault_erasure_asset.reason; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.datavault_erasure_asset.reason IS 'Why DataVault did not erase it, in its words; the contract asks for no personal data in it';


--
-- Name: datavault_erasure_asset_row_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.datavault_erasure_asset_row_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: datavault_erasure_asset_row_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.datavault_erasure_asset_row_id_seq OWNED BY public.datavault_erasure_asset.row_id;


--
-- Name: datavault_erasure_erasure_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.datavault_erasure_erasure_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: datavault_erasure_erasure_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.datavault_erasure_erasure_id_seq OWNED BY public.datavault_erasure.erasure_id;


--
-- Name: delegation; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.delegation (
    delegation_id integer NOT NULL,
    delegation_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    delegator_user_id integer NOT NULL,
    delegate_user_id integer NOT NULL,
    reason text,
    starts_at timestamp with time zone DEFAULT now() NOT NULL,
    ends_at timestamp with time zone,
    revoked_at timestamp with time zone,
    revoked_by integer,
    created_by integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ends_after_start CHECK (((ends_at IS NULL) OR (ends_at > starts_at))),
    CONSTRAINT not_self CHECK ((delegator_user_id <> delegate_user_id)),
    CONSTRAINT revocation_is_attributed CHECK ((((revoked_at IS NULL) AND (revoked_by IS NULL)) OR ((revoked_at IS NOT NULL) AND (revoked_by IS NOT NULL))))
);


--
-- Name: TABLE delegation; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.delegation IS 'One person covering another''s row access for a period. Grants, never transfers: ownership stays where it is and the access lapses on its own.';


--
-- Name: delegation_delegation_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.delegation_delegation_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: delegation_delegation_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.delegation_delegation_id_seq OWNED BY public.delegation.delegation_id;


--
-- Name: employee_check_connection; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_check_connection (
    connection_id smallint DEFAULT 1 NOT NULL,
    base_url text,
    api_key_sealed bytea,
    api_key_header text DEFAULT 'X-API-Key'::text NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    allow_other_domains boolean DEFAULT true NOT NULL,
    updated_by integer,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT employee_check_connection_enabled_has_url CHECK (((NOT enabled) OR (base_url IS NOT NULL))),
    CONSTRAINT employee_check_connection_one_row CHECK ((connection_id = 1))
);


--
-- Name: TABLE employee_check_connection; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.employee_check_connection IS 'One row: where VerifyEmail is reached and with what key; kept by the administrator';


--
-- Name: COLUMN employee_check_connection.base_url; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.employee_check_connection.base_url IS 'The address /VerifyEmail is appended to; NULL: not set up';


--
-- Name: COLUMN employee_check_connection.api_key_sealed; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.employee_check_connection.api_key_sealed IS 'The key VerifyEmail asks for, encrypted with the application key; never served';


--
-- Name: COLUMN employee_check_connection.allow_other_domains; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.employee_check_connection.allow_other_domains IS 'Staff whose email is on none of the organisation''s domains may sign in to the console unchecked; on for testing, to be switched off before production';


--
-- Name: export_line; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.export_line (
    line_id integer NOT NULL,
    export_id integer NOT NULL,
    auth_user_id integer NOT NULL,
    consent_id integer NOT NULL,
    destination_processor_id integer,
    destination_country character(2)
);

ALTER TABLE ONLY public.export_line FORCE ROW LEVEL SECURITY;


--
-- Name: export_line_line_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.export_line_line_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: export_line_line_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.export_line_line_id_seq OWNED BY public.export_line.line_id;


--
-- Name: export_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.export_log (
    export_id integer NOT NULL,
    export_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id integer NOT NULL,
    site_id integer,
    export_type public.export_type NOT NULL,
    exported_by integer NOT NULL,
    exported_at timestamp with time zone DEFAULT now() NOT NULL,
    row_count integer NOT NULL,
    file_hash text NOT NULL,
    file_ref text,
    transfer_basis jsonb,
    office_id integer NOT NULL
);

ALTER TABLE ONLY public.export_log FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN export_log.site_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.export_log.site_id IS 'The site this export covered, on the per-site exports that predate 0010. NULL on a project export, which covers every site the exporter could see - the rows themselves name their site.';


--
-- Name: COLUMN export_log.file_ref; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.export_log.file_ref IS 'Storage reference of the CSV exactly as generated; NULL for exports that predate 0023';


--
-- Name: COLUMN export_log.transfer_basis; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.export_log.transfer_basis IS 'Each destination of the export, its country, and the ground the transfer rested on (S2-04)';


--
-- Name: export_log_export_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.export_log_export_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: export_log_export_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.export_log_export_id_seq OWNED BY public.export_log.export_id;


--
-- Name: hr_category; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.hr_category (
    category_id integer NOT NULL,
    category_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    office_id integer NOT NULL,
    category_code character varying(24) NOT NULL,
    name character varying(120) NOT NULL,
    description text,
    status character varying(12) DEFAULT 'active'::character varying NOT NULL,
    created_by integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    retired_at timestamp with time zone,
    default_person_type public.person_type,
    CONSTRAINT hr_category_code_shape CHECK (((category_code)::text ~ '^[A-Z][A-Z0-9_]{1,23}$'::text)),
    CONSTRAINT hr_category_retired_at CHECK ((((status)::text = 'retired'::text) = (retired_at IS NOT NULL))),
    CONSTRAINT hr_category_status CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'retired'::character varying])::text[])))
);

ALTER TABLE ONLY public.hr_category FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE hr_category; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.hr_category IS 'A kind of HR activity the Legal office governs (ADR 0033): its templates and the processors that hold its data';


--
-- Name: COLUMN hr_category.category_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hr_category.category_code IS 'Short and stable: WELLNESS, CSR, BGV. Upper case, digits and underscores';


--
-- Name: COLUMN hr_category.default_person_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hr_category.default_person_type IS 'The person type of an account created through one of the category''s links; NULL is external';


--
-- Name: hr_category_category_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.hr_category_category_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: hr_category_category_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.hr_category_category_id_seq OWNED BY public.hr_category.category_id;


--
-- Name: hr_poc_category; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.hr_poc_category (
    assignment_id integer NOT NULL,
    user_id integer NOT NULL,
    category_id integer NOT NULL,
    assigned_by integer NOT NULL,
    assigned_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.hr_poc_category FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE hr_poc_category; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.hr_poc_category IS 'An HR PoC assigned to a category: the categories they may run activities in';


--
-- Name: hr_poc_category_assignment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.hr_poc_category_assignment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: hr_poc_category_assignment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.hr_poc_category_assignment_id_seq OWNED BY public.hr_poc_category.assignment_id;


--
-- Name: import_batch; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.import_batch (
    batch_id integer NOT NULL,
    batch_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    source_id integer NOT NULL,
    project_id integer,
    file_name text NOT NULL,
    file_hash text NOT NULL,
    declared_rows integer NOT NULL,
    accepted_rows integer DEFAULT 0 NOT NULL,
    rejected_rows integer DEFAULT 0 NOT NULL,
    status public.batch_status DEFAULT 'received'::public.batch_status NOT NULL,
    error_report text,
    imported_by integer NOT NULL,
    received_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.import_batch FORCE ROW LEVEL SECURITY;


--
-- Name: import_batch_batch_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.import_batch_batch_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: import_batch_batch_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.import_batch_batch_id_seq OWNED BY public.import_batch.batch_id;


--
-- Name: incident_report; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.incident_report (
    report_id integer NOT NULL,
    report_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    reference character varying(24) NOT NULL,
    reporter_name text,
    reporter_email text,
    title text NOT NULL,
    noticed_at timestamp with time zone,
    origin text,
    discovery text,
    affected_systems text,
    incident_details text,
    impact_scale text,
    countries_involved text,
    data_nature text,
    subject_types text,
    entities_involved text,
    third_parties text,
    cyber_attack character varying(8),
    received_at timestamp with time zone DEFAULT now() NOT NULL,
    breach_id integer,
    claimed_by integer,
    claimed_at timestamp with time zone,
    dismissed_by integer,
    dismissed_at timestamp with time zone,
    dismissal_reason text,
    reporter_email_hash text,
    reporter_erased_at timestamp with time zone,
    reporter_erased_by integer,
    reporter_erased_request_id integer,
    CONSTRAINT incident_report_claim_whole CHECK ((((breach_id IS NULL) = (claimed_by IS NULL)) AND ((claimed_by IS NULL) = (claimed_at IS NULL)))),
    CONSTRAINT incident_report_cyber_attack CHECK (((cyber_attack)::text = ANY ((ARRAY['yes'::character varying, 'no'::character varying, 'unknown'::character varying])::text[]))),
    CONSTRAINT incident_report_dismissal_whole CHECK ((((dismissed_by IS NULL) = (dismissed_at IS NULL)) AND ((dismissed_at IS NULL) = (dismissal_reason IS NULL)))),
    CONSTRAINT incident_report_erased_once_dismissed CHECK (((reporter_erased_at IS NULL) OR (dismissed_at IS NOT NULL))),
    CONSTRAINT incident_report_erasure_whole CHECK ((((reporter_erased_at IS NULL) = (reporter_erased_by IS NULL)) AND ((reporter_erased_at IS NULL) = (reporter_erased_request_id IS NULL)))),
    CONSTRAINT incident_report_one_outcome CHECK (((claimed_at IS NULL) OR (dismissed_at IS NULL))),
    CONSTRAINT incident_report_reporter_until_erased CHECK ((((reporter_erased_at IS NULL) = (reporter_name IS NOT NULL)) AND ((reporter_erased_at IS NULL) = (reporter_email IS NOT NULL)) AND ((reporter_erased_at IS NULL) = (reporter_email_hash IS NOT NULL))))
);


--
-- Name: TABLE incident_report; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.incident_report IS 'An incident reported through the public link, waiting for an office. Both see it until one claims or dismisses it';


--
-- Name: COLUMN incident_report.reference; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.incident_report.reference IS 'INC-YYYY-NNNN, from breach_incident_ref_seq; the incident it becomes keeps it';


--
-- Name: COLUMN incident_report.reporter_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.incident_report.reporter_name IS 'Sealed (NAME). NULL once erased under a rights request, which only a dismissed report allows';


--
-- Name: COLUMN incident_report.reporter_email; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.incident_report.reporter_email IS 'Proved by a code before the report was taken. Sealed (EMAIL); reporter_email_hash is its blind index. NULL once erased';


--
-- Name: COLUMN incident_report.title; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.incident_report.title IS 'Sealed (FREE_TEXT)';


--
-- Name: COLUMN incident_report.dismissal_reason; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.incident_report.dismissal_reason IS 'Why it was not taken up. Sealed (FREE_TEXT)';


--
-- Name: COLUMN incident_report.reporter_email_hash; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.incident_report.reporter_email_hash IS 'index_of(''email'', address), the same index as auth_user.email_hash: how a rights request finds a dismissed report. NULL once erased';


--
-- Name: COLUMN incident_report.reporter_erased_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.incident_report.reporter_erased_at IS 'When the reporter''s name and email were erased, under reporter_erased_request_id, by reporter_erased_by. The number, the words, the reason and who dismissed it stay';


--
-- Name: incident_report_acknowledgement; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.incident_report_acknowledgement (
    acknowledgement_id integer NOT NULL,
    report_id integer NOT NULL,
    sent_by integer NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE incident_report_acknowledgement; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.incident_report_acknowledgement IS 'Each time an officer sent the reporter an acknowledgement of their report: who and when. Append-only';


--
-- Name: incident_report_acknowledgement_acknowledgement_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.incident_report_acknowledgement_acknowledgement_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: incident_report_acknowledgement_acknowledgement_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.incident_report_acknowledgement_acknowledgement_id_seq OWNED BY public.incident_report_acknowledgement.acknowledgement_id;


--
-- Name: incident_report_escalation; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.incident_report_escalation (
    report_id integer NOT NULL,
    escalated_at timestamp with time zone DEFAULT now() NOT NULL,
    addresses integer NOT NULL,
    CONSTRAINT incident_report_escalation_addresses CHECK ((addresses > 0))
);


--
-- Name: TABLE incident_report_escalation; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.incident_report_escalation IS 'A waiting report was escalated to management: once per report, when, and to how many addresses';


--
-- Name: incident_report_report_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.incident_report_report_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: incident_report_report_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.incident_report_report_id_seq OWNED BY public.incident_report.report_id;


--
-- Name: legal_hold; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.legal_hold (
    hold_id integer NOT NULL,
    hold_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    asset_id integer,
    subject_user_id integer,
    reason text NOT NULL,
    placed_by integer NOT NULL,
    placed_at timestamp with time zone DEFAULT now() NOT NULL,
    released_by integer,
    released_at timestamp with time zone,
    office_id integer NOT NULL,
    CONSTRAINT legal_hold_covers_one CHECK (((asset_id IS NULL) <> (subject_user_id IS NULL))),
    CONSTRAINT legal_hold_release_attributed CHECK (((released_at IS NULL) = (released_by IS NULL)))
);

ALTER TABLE ONLY public.legal_hold FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE legal_hold; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.legal_hold IS 'Stops erasure of an asset, or of everything about a person, until released (S2-03)';


--
-- Name: COLUMN legal_hold.office_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.legal_hold.office_id IS 'The office whose hold it is: the asset''s project''s, or the placing officer''s for a person';


--
-- Name: legal_hold_hold_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.legal_hold_hold_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: legal_hold_hold_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.legal_hold_hold_id_seq OWNED BY public.legal_hold.hold_id;


--
-- Name: message_copy; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.message_copy (
    copy_id integer NOT NULL,
    key character varying(64) NOT NULL,
    address text NOT NULL,
    address_hash text NOT NULL,
    added_by integer,
    added_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE message_copy; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.message_copy IS 'Who an email is copied to, per message, as the office chose. Never a message with a code, a link or a principal''s own record';


--
-- Name: COLUMN message_copy.address; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.message_copy.address IS 'Sealed (EMAIL); address_hash is its blind index';


--
-- Name: message_copy_copy_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.message_copy_copy_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: message_copy_copy_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.message_copy_copy_id_seq OWNED BY public.message_copy.copy_id;


--
-- Name: message_template; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.message_template (
    template_id integer NOT NULL,
    key character varying(64) NOT NULL,
    channel character varying(8) NOT NULL,
    subject text,
    body text NOT NULL,
    updated_by integer,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT message_template_body_present CHECK ((length(btrim(body)) > 0)),
    CONSTRAINT message_template_channel CHECK (((channel)::text = ANY ((ARRAY['email'::character varying, 'sms'::character varying])::text[])))
);


--
-- Name: TABLE message_template; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.message_template IS 'Subject and body an administrator or the DPO set for one message junction and channel; absent means the code default';


--
-- Name: message_template_template_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.message_template_template_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: message_template_template_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.message_template_template_id_seq OWNED BY public.message_template.template_id;


--
-- Name: nomination; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nomination (
    nomination_id integer NOT NULL,
    nomination_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    principal_user_id integer NOT NULL,
    nominee_name text NOT NULL,
    rights public.rights_request_type[] NOT NULL,
    status public.nomination_status DEFAULT 'pending'::public.nomination_status NOT NULL,
    accept_token_hash text,
    accept_expires_at timestamp with time zone,
    accepted_at timestamp with time zone,
    declined_at timestamp with time zone,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    nominee_mobile text,
    nominee_email text,
    invoked_at timestamp with time zone,
    invoked_event public.rights_trigger_event,
    invoked_request_id integer,
    nominee_user_id integer,
    nominee_email_hash text,
    nominee_mobile_hash text,
    nominee_name_ngrams text[],
    CONSTRAINT nomination_email_indexed CHECK (((nominee_email IS NULL) OR (nominee_email_hash IS NOT NULL))),
    CONSTRAINT nomination_mobile_indexed CHECK (((nominee_mobile IS NULL) OR (nominee_mobile_hash IS NOT NULL))),
    CONSTRAINT nomination_rights_not_empty CHECK ((cardinality(rights) >= 1)),
    CONSTRAINT nomination_some_contact CHECK (((nominee_mobile IS NOT NULL) OR (nominee_email IS NOT NULL))),
    CONSTRAINT nomination_status_dates CHECK ((((status = 'active'::public.nomination_status) AND (accepted_at IS NOT NULL)) OR ((status = 'declined'::public.nomination_status) AND (declined_at IS NOT NULL)) OR ((status = 'revoked'::public.nomination_status) AND (revoked_at IS NOT NULL)) OR (status = 'pending'::public.nomination_status)))
);


--
-- Name: COLUMN nomination.nominee_user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.nomination.nominee_user_id IS 'The account the nominee accepted with, set at acceptance; NULL for a nomination never accepted, or accepted before this column existed and matching no account';


--
-- Name: nomination_nomination_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.nomination_nomination_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: nomination_nomination_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.nomination_nomination_id_seq OWNED BY public.nomination.nomination_id;


--
-- Name: notice; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notice (
    notice_id integer NOT NULL,
    notice_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    notice_code character varying(80) NOT NULL,
    project_id integer NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    withdraw_url text NOT NULL,
    exercise_rights_url text NOT NULL,
    board_complaint_url text NOT NULL,
    dpo_contact character varying(255) NOT NULL,
    recipients_text text,
    status public.notice_status DEFAULT 'draft'::public.notice_status NOT NULL,
    change_class public.change_class,
    approved_by integer,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    note text,
    applicable_to public.notice_audience,
    template_id integer,
    office_id integer NOT NULL,
    template_version_id integer,
    CONSTRAINT publishable CHECK (((status <> 'published'::public.notice_status) OR ((recipients_text IS NOT NULL) AND (published_at IS NOT NULL))))
);

ALTER TABLE ONLY public.notice FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN notice.note; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.notice.note IS 'A note from the author to whoever collects against this notice. Shown to the DCO and never to the data principal - it is an instruction to the collector, not part of the notice they are given.';


--
-- Name: COLUMN notice.applicable_to; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.notice.applicable_to IS 'Who this notice addresses. Null on notices that predate the column; the publish checklist requires it, so nothing reaches a data principal without it being answered.';


--
-- Name: COLUMN notice.template_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.notice.template_id IS 'The template this notice was made from, if any. The notice is a copy: changing the template changes nothing here';


--
-- Name: notice_language; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notice_language (
    notice_language_id integer NOT NULL,
    notice_language_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    notice_id integer NOT NULL,
    language_code public.language_code NOT NULL,
    rendered_text text NOT NULL,
    content_hash text NOT NULL,
    created_by integer NOT NULL,
    approved_by integer,
    approved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.notice_language FORCE ROW LEVEL SECURITY;


--
-- Name: notice_language_notice_language_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notice_language_notice_language_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notice_language_notice_language_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notice_language_notice_language_id_seq OWNED BY public.notice_language.notice_language_id;


--
-- Name: notice_notice_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notice_notice_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notice_notice_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notice_notice_id_seq OWNED BY public.notice.notice_id;


--
-- Name: notice_purpose; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notice_purpose (
    notice_purpose_id integer NOT NULL,
    notice_id integer NOT NULL,
    purpose_id integer NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    is_mandatory boolean DEFAULT false NOT NULL,
    data_categories_override text[],
    uses_override text,
    overridden_by integer,
    overridden_at timestamp with time zone,
    CONSTRAINT override_categories_not_empty CHECK (((data_categories_override IS NULL) OR (cardinality(data_categories_override) >= 1))),
    CONSTRAINT override_is_attributed CHECK ((((data_categories_override IS NULL) AND (uses_override IS NULL)) OR ((overridden_by IS NOT NULL) AND (overridden_at IS NOT NULL))))
);

ALTER TABLE ONLY public.notice_purpose FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN notice_purpose.data_categories_override; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.notice_purpose.data_categories_override IS 'Rule 3(b)(i) for this notice only. NULL means the purpose''s own list, which is the default and the common case. A value must be a subset of it - a notice may narrow what is collected, never widen it.';


--
-- Name: COLUMN notice_purpose.uses_override; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.notice_purpose.uses_override IS 'Rule 3(b)(ii) for this notice only. NULL means the purpose''s own text.';


--
-- Name: notice_purpose_notice_purpose_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notice_purpose_notice_purpose_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notice_purpose_notice_purpose_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notice_purpose_notice_purpose_id_seq OWNED BY public.notice_purpose.notice_purpose_id;


--
-- Name: notice_template; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notice_template (
    template_id integer NOT NULL,
    template_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    template_code character varying(20) NOT NULL,
    title character varying(200) NOT NULL,
    withdraw_url text NOT NULL,
    exercise_rights_url text NOT NULL,
    board_complaint_url text NOT NULL,
    dpo_contact character varying(255) NOT NULL,
    applicable_to public.notice_audience,
    note text,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_by integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    retired_at timestamp with time zone,
    office_id integer NOT NULL,
    category_id integer,
    CONSTRAINT notice_template_retired_at CHECK ((((status)::text = 'retired'::text) = (retired_at IS NOT NULL))),
    CONSTRAINT notice_template_status CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'retired'::character varying])::text[])))
);

ALTER TABLE ONLY public.notice_template FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE notice_template; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.notice_template IS 'A notice the DPO writes before a project exists. Never served; copied into a project as its draft notice';


--
-- Name: COLUMN notice_template.template_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.notice_template.template_code IS 'The ID the DPO gives an R&D User to attach it, minted by the database';


--
-- Name: COLUMN notice_template.category_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.notice_template.category_id IS 'The category of a Legal office template; NULL for every DPO office template';


--
-- Name: notice_template_code_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notice_template_code_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notice_template_code_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notice_template_code_seq OWNED BY public.notice_template.template_code;


--
-- Name: notice_template_language; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notice_template_language (
    template_language_id integer NOT NULL,
    template_id integer NOT NULL,
    language_code public.language_code NOT NULL,
    rendered_text text NOT NULL,
    updated_by integer NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.notice_template_language FORCE ROW LEVEL SECURITY;


--
-- Name: notice_template_language_template_language_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notice_template_language_template_language_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notice_template_language_template_language_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notice_template_language_template_language_id_seq OWNED BY public.notice_template_language.template_language_id;


--
-- Name: notice_template_purpose; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notice_template_purpose (
    template_purpose_id integer NOT NULL,
    template_id integer NOT NULL,
    purpose_id integer NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    is_mandatory boolean DEFAULT false NOT NULL
);

ALTER TABLE ONLY public.notice_template_purpose FORCE ROW LEVEL SECURITY;


--
-- Name: notice_template_purpose_template_purpose_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notice_template_purpose_template_purpose_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notice_template_purpose_template_purpose_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notice_template_purpose_template_purpose_id_seq OWNED BY public.notice_template_purpose.template_purpose_id;


--
-- Name: notice_template_template_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notice_template_template_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notice_template_template_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notice_template_template_id_seq OWNED BY public.notice_template.template_id;


--
-- Name: office; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.office (
    office_id integer NOT NULL,
    office_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    office_code character varying(12) NOT NULL,
    name character varying(120) NOT NULL,
    contact text,
    grievance_route text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE office; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.office IS 'A governance office: rnd (the DPO office) or hr (the Legal office). Every governance record names one; an officer sees only its own (ADR 0032)';


--
-- Name: COLUMN office.office_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.office.office_code IS 'What app.office holds for a session of this office, and what the policies compare';


--
-- Name: COLUMN office.contact; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.office.contact IS 'The office''s contact, sealed (CONTACT)';


--
-- Name: office_office_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.office_office_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: office_office_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.office_office_id_seq OWNED BY public.office.office_id;


--
-- Name: organisation_domain; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.organisation_domain (
    domain text NOT NULL,
    added_by integer,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT organisation_domain_lower CHECK ((domain = lower(domain))),
    CONSTRAINT organisation_domain_shape CHECK ((domain ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'::text))
);


--
-- Name: TABLE organisation_domain; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.organisation_domain IS 'The organisation''s own email domains: who is checked with VerifyEmail, and who counts as inside the organisation for breach and rights tickets';


--
-- Name: person_type_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.person_type_history (
    history_id integer NOT NULL,
    history_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    auth_user_id integer NOT NULL,
    from_type public.person_type,
    to_type public.person_type NOT NULL,
    reason text,
    changed_by integer NOT NULL,
    changed_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: person_type_history_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.person_type_history_history_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: person_type_history_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.person_type_history_history_id_seq OWNED BY public.person_type_history.history_id;


--
-- Name: portal_address; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.portal_address (
    address_id smallint DEFAULT 1 NOT NULL,
    portal_url text,
    updated_by integer,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT portal_address_is_an_origin CHECK (((portal_url IS NULL) OR (portal_url ~ '^https?://[^/?#@[:space:]]+$'::text))),
    CONSTRAINT portal_address_one_row CHECK ((address_id = 1))
);


--
-- Name: TABLE portal_address; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.portal_address IS 'One row: the address links to the data principal''s portal start with; kept by the administrator';


--
-- Name: COLUMN portal_address.portal_url; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.portal_address.portal_url IS 'Scheme, host and port, no path; NULL: the configured address (PUBLIC_BASE_URL) is used';


--
-- Name: COLUMN portal_address.updated_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.portal_address.updated_by IS 'Who last set it';


--
-- Name: COLUMN portal_address.updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.portal_address.updated_at IS 'When it was last set';


--
-- Name: processor; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.processor (
    processor_id integer NOT NULL,
    processor_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    legal_name character varying(255) NOT NULL,
    type public.processor_type NOT NULL,
    contract_ref character varying(120) NOT NULL,
    security_confirmed_at date NOT NULL,
    status public.record_status DEFAULT 'active'::public.record_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_in_house boolean DEFAULT false NOT NULL,
    location_country character(2),
    CONSTRAINT processor_location_is_iso CHECK (((location_country IS NULL) OR (location_country ~ '^[A-Z]{2}$'::text)))
);


--
-- Name: COLUMN processor.is_in_house; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.processor.is_in_house IS 'Whether this is the organisation collecting for itself. It drives routing: a project collected by a third party goes to a DCO Admin to be assigned, one collected in-house goes back to the R&D owner to assign an RCO. Separate from processor_type, which says what kind of thing a processor is (lab, tool) and not whose it is - a lab can be either.';


--
-- Name: COLUMN processor.location_country; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.processor.location_country IS 'Where the processor is, ISO 3166-1 alpha-2. Unknown is refused at export (S2-04)';


--
-- Name: processor_processor_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.processor_processor_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: processor_processor_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.processor_processor_id_seq OWNED BY public.processor.processor_id;


--
-- Name: processor_respondent; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.processor_respondent (
    respondent_id integer NOT NULL,
    respondent_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    processor_id integer NOT NULL,
    name text NOT NULL,
    contact text NOT NULL,
    user_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    removed_at timestamp with time zone
);


--
-- Name: processor_respondent_respondent_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.processor_respondent_respondent_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: processor_respondent_respondent_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.processor_respondent_respondent_id_seq OWNED BY public.processor_respondent.respondent_id;


--
-- Name: project; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.project (
    project_id integer NOT NULL,
    project_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    project_name character varying(200) NOT NULL,
    internal_project_name character varying(200),
    description text,
    requesting_team character varying(120),
    project_status public.project_status DEFAULT 'in_draft'::public.project_status NOT NULL,
    current_notice_id integer,
    created_by integer NOT NULL,
    dco_user_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    office_id integer NOT NULL,
    category_id integer,
    template_version_id integer,
    activity_description text,
    CONSTRAINT project_description_length CHECK (((activity_description IS NULL) OR (char_length(activity_description) <= 4000)))
);

ALTER TABLE ONLY public.project FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN project.template_version_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.project.template_version_id IS 'An activity''s approved template version (ADR 0033); NULL for every R&D project';


--
-- Name: project_approval; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.project_approval (
    approval_id integer NOT NULL,
    approval_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id integer NOT NULL,
    approval_type public.approval_type NOT NULL,
    reference_no character varying(120) NOT NULL,
    approved_on date NOT NULL,
    proof_file_ref text NOT NULL,
    proof_file_hash text NOT NULL,
    uploaded_by integer NOT NULL,
    uploaded_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.project_approval FORCE ROW LEVEL SECURITY;


--
-- Name: project_approval_approval_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.project_approval_approval_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: project_approval_approval_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.project_approval_approval_id_seq OWNED BY public.project_approval.approval_id;


--
-- Name: project_processor; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.project_processor (
    project_processor_id integer NOT NULL,
    project_id integer NOT NULL,
    processor_id integer NOT NULL,
    added_by integer NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    status public.processor_request_status DEFAULT 'approved'::public.processor_request_status NOT NULL,
    decided_by integer,
    decided_at timestamp with time zone,
    decision_reason text,
    CONSTRAINT processor_decision_is_attributed CHECK (((status = 'pending'::public.processor_request_status) OR (decided_at IS NULL) OR (decided_by IS NOT NULL))),
    CONSTRAINT processor_rejection_has_a_reason CHECK (((status <> 'rejected'::public.processor_request_status) OR ((decided_by IS NOT NULL) AND (decided_at IS NOT NULL) AND (COALESCE(length(TRIM(BOTH FROM decision_reason)), 0) > 0))))
);

ALTER TABLE ONLY public.project_processor FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE project_processor; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.project_processor IS 'Who will collect for this project. Chosen at creation, before any site exists, because who collects is the first decision and the sites follow from it. Many-to-many: a study running at a partner campus and in-house at once is ordinary, not exceptional.';


--
-- Name: COLUMN project_processor.status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.project_processor.status IS 'Added while the project was in draft, or approved as an amendment: ''approved''. Requested against an already-approved project and not yet decided: ''pending''. Refused: ''rejected'', with the reason kept.';


--
-- Name: COLUMN project_processor.decision_reason; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.project_processor.decision_reason IS 'Why the DPO refused. Required on a rejection - "no" without a reason is a decision the R&D User cannot act on, so they ask again and get it again.';


--
-- Name: project_processor_project_processor_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.project_processor_project_processor_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: project_processor_project_processor_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.project_processor_project_processor_id_seq OWNED BY public.project_processor.project_processor_id;


--
-- Name: project_project_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.project_project_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: project_project_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.project_project_id_seq OWNED BY public.project.project_id;


--
-- Name: project_site; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.project_site (
    site_id integer NOT NULL,
    site_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id integer NOT NULL,
    processor_id integer,
    site_label character varying(160) NOT NULL,
    location character varying(200),
    status public.record_status DEFAULT 'active'::public.record_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    source_id integer,
    dco_override_user_id integer,
    dco_override_by integer,
    dco_override_at timestamp with time zone,
    CONSTRAINT site_override_is_attributed CHECK (((dco_override_user_id IS NULL) OR ((dco_override_by IS NOT NULL) AND (dco_override_at IS NOT NULL))))
);

ALTER TABLE ONLY public.project_site FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN project_site.source_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.project_site.source_id IS 'The data source deployed at this site. Ownership is read through it: a site has no owner of its own.';


--
-- Name: COLUMN project_site.dco_override_user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.project_site.dco_override_user_id IS 'Who runs this site on this project, when that is not whoever owns its data source. NULL - the usual case - means the source decides. Setting it changes nothing about the source or about other projects deploying the same source.';


--
-- Name: COLUMN project_site.dco_override_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.project_site.dco_override_by IS 'Who made the exception. An override with no author is an exception nobody can be asked about, which is the state the audit trail exists to prevent.';


--
-- Name: project_site_site_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.project_site_site_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: project_site_site_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.project_site_site_id_seq OWNED BY public.project_site.site_id;


--
-- Name: project_status_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.project_status_history (
    history_id integer NOT NULL,
    history_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id integer NOT NULL,
    from_status public.project_status,
    to_status public.project_status NOT NULL,
    reason text,
    actor_user_id integer NOT NULL,
    occurred_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.project_status_history FORCE ROW LEVEL SECURITY;


--
-- Name: project_status_history_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.project_status_history_history_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: project_status_history_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.project_status_history_history_id_seq OWNED BY public.project_status_history.history_id;


--
-- Name: purpose; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purpose (
    purpose_id integer NOT NULL,
    purpose_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    purpose_code character varying(80) NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    status public.purpose_status DEFAULT 'draft'::public.purpose_status NOT NULL,
    name character varying(200) NOT NULL,
    description text NOT NULL,
    uses text NOT NULL,
    lawful_basis public.lawful_basis NOT NULL,
    s7_clause public.s7_clause,
    data_categories text[] NOT NULL,
    retention_period interval NOT NULL,
    retention_basis public.retention_basis NOT NULL,
    erasure_trigger public.erasure_trigger NOT NULL,
    consent_validity_period interval,
    cross_border_permitted boolean DEFAULT false NOT NULL,
    permitted_for_minors boolean DEFAULT false NOT NULL,
    lapse_behaviour public.lapse_behaviour DEFAULT 'quarantine'::public.lapse_behaviour NOT NULL,
    created_by integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    office_id integer NOT NULL,
    notify_before_erasure boolean DEFAULT true NOT NULL,
    CONSTRAINT categories_not_empty CHECK ((cardinality(data_categories) >= 1)),
    CONSTRAINT s7_clause_required CHECK ((((lawful_basis = 'legitimate_use_s7'::public.lawful_basis) AND (s7_clause IS NOT NULL)) OR ((lawful_basis = 'consent_s6'::public.lawful_basis) AND (s7_clause IS NULL))))
);

ALTER TABLE ONLY public.purpose FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN purpose.notify_before_erasure; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.purpose.notify_before_erasure IS 'Tell each person before data held for this purpose is erased (ADR 0047)';


--
-- Name: purpose_code_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.purpose_code_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: purpose_code_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.purpose_code_seq OWNED BY public.purpose.purpose_code;


--
-- Name: purpose_purpose_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.purpose_purpose_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: purpose_purpose_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.purpose_purpose_id_seq OWNED BY public.purpose.purpose_id;


--
-- Name: report; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.report (
    report_id integer NOT NULL,
    report_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    kind character varying(48) NOT NULL,
    title text NOT NULL,
    params jsonb DEFAULT '{}'::jsonb NOT NULL,
    office_id integer,
    format character varying(8) NOT NULL,
    status character varying(12) DEFAULT 'queued'::character varying NOT NULL,
    file_ref text,
    file_sha256 text,
    file_bytes integer,
    error text,
    requested_by integer,
    requested_role public.user_role NOT NULL,
    schedule_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    ready_at timestamp with time zone,
    CONSTRAINT report_format CHECK (((format)::text = ANY ((ARRAY['pdf'::character varying, 'xlsx'::character varying, 'csv'::character varying])::text[]))),
    CONSTRAINT report_ready_has_a_file CHECK ((((status)::text <> 'ready'::text) OR ((file_ref IS NOT NULL) AND (file_sha256 IS NOT NULL)))),
    CONSTRAINT report_status CHECK (((status)::text = ANY ((ARRAY['queued'::character varying, 'ready'::character varying, 'failed'::character varying])::text[])))
);

ALTER TABLE ONLY public.report FORCE ROW LEVEL SECURITY;


--
-- Name: report_report_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.report_report_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: report_report_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.report_report_id_seq OWNED BY public.report.report_id;


--
-- Name: report_schedule; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.report_schedule (
    schedule_id integer NOT NULL,
    schedule_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    kind character varying(48) NOT NULL,
    title text NOT NULL,
    params jsonb DEFAULT '{}'::jsonb NOT NULL,
    format character varying(8) NOT NULL,
    cadence character varying(12) NOT NULL,
    recipient_roles text[] DEFAULT '{}'::text[] NOT NULL,
    office_id integer,
    active boolean DEFAULT true NOT NULL,
    created_by integer NOT NULL,
    created_role public.user_role NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_run_at timestamp with time zone,
    next_run_at timestamp with time zone NOT NULL,
    CONSTRAINT report_schedule_cadence CHECK (((cadence)::text = ANY ((ARRAY['weekly'::character varying, 'monthly'::character varying, 'quarterly'::character varying])::text[]))),
    CONSTRAINT report_schedule_format CHECK (((format)::text = ANY ((ARRAY['pdf'::character varying, 'xlsx'::character varying, 'csv'::character varying])::text[])))
);

ALTER TABLE ONLY public.report_schedule FORCE ROW LEVEL SECURITY;


--
-- Name: report_schedule_schedule_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.report_schedule_schedule_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: report_schedule_schedule_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.report_schedule_schedule_id_seq OWNED BY public.report_schedule.schedule_id;


--
-- Name: restricted_country; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.restricted_country (
    country_id integer NOT NULL,
    country_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    country_code character(2) NOT NULL,
    notification_ref text NOT NULL,
    listed_by integer NOT NULL,
    listed_at timestamp with time zone DEFAULT now() NOT NULL,
    lifted_by integer,
    lifted_at timestamp with time zone,
    CONSTRAINT restricted_country_is_iso CHECK ((country_code ~ '^[A-Z]{2}$'::text)),
    CONSTRAINT restricted_country_lift_attributed CHECK (((lifted_at IS NULL) = (lifted_by IS NULL))),
    CONSTRAINT restricted_country_not_india CHECK ((country_code <> 'IN'::bpchar))
);


--
-- Name: TABLE restricted_country; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.restricted_country IS 'Countries the Government has notified under s.16 - data, maintained by the Privacy Office';


--
-- Name: restricted_country_country_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.restricted_country_country_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: restricted_country_country_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.restricted_country_country_id_seq OWNED BY public.restricted_country.country_id;


--
-- Name: retention_action; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.retention_action (
    action_id integer NOT NULL,
    action_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    review_id integer NOT NULL,
    kind text NOT NULL,
    processor_id integer,
    respondent_id integer,
    user_id integer,
    channel text NOT NULL,
    label text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    outcome text,
    reason text,
    keep_until date,
    reconsent boolean,
    evidence_name text,
    evidence_ref text,
    evidence_hash text,
    link_token text,
    link_token_sealed bytea,
    link_issued_at timestamp with time zone,
    due_at timestamp with time zone NOT NULL,
    answered_at timestamp with time zone,
    answered_by integer,
    accepted_at timestamp with time zone,
    accepted_by integer,
    sent_back_reason text,
    last_reminded_at timestamp with time zone,
    escalated_at timestamp with time zone,
    office_id integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT retention_action_channel CHECK ((channel = ANY (ARRAY['console'::text, 'link'::text, 'automatic'::text, 'none'::text]))),
    CONSTRAINT retention_action_kept_until CHECK (((outcome IS DISTINCT FROM 'kept'::text) OR (keep_until IS NOT NULL))),
    CONSTRAINT retention_action_kind CHECK ((kind = ANY (ARRAY['owner'::text, 'processor'::text, 'datavault'::text]))),
    CONSTRAINT retention_action_outcome CHECK (((outcome IS NULL) OR (outcome = ANY (ARRAY['erased'::text, 'anonymised'::text, 'kept'::text, 'not_held'::text, 'reviewed'::text])))),
    CONSTRAINT retention_action_reasoned CHECK (((outcome IS NULL) OR (outcome <> ALL (ARRAY['anonymised'::text, 'kept'::text])) OR (reason IS NOT NULL))),
    CONSTRAINT retention_action_status CHECK ((status = ANY (ARRAY['open'::text, 'answered'::text, 'accepted'::text, 'sent_back'::text, 'not_needed'::text])))
);

ALTER TABLE ONLY public.retention_action FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE retention_action; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.retention_action IS 'What one responsible holder is asked to do in a retention review, and what they answered';


--
-- Name: COLUMN retention_action.reason; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.retention_action.reason IS 'Why data was anonymised rather than erased, or kept; sealed';


--
-- Name: COLUMN retention_action.reconsent; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.retention_action.reconsent IS 'Validity, owner only: the project is active and the people may be asked to consent again';


--
-- Name: retention_action_action_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.retention_action_action_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: retention_action_action_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.retention_action_action_id_seq OWNED BY public.retention_action.action_id;


--
-- Name: retention_review; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.retention_review (
    review_id integer NOT NULL,
    review_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    reference text NOT NULL,
    kind text NOT NULL,
    office_id integer NOT NULL,
    project_id integer NOT NULL,
    purpose_id integer NOT NULL,
    cohort date NOT NULL,
    status text DEFAULT 'upcoming'::text NOT NULL,
    reminded_days integer[] DEFAULT ARRAY[]::integer[] NOT NULL,
    reconsent text,
    opened_at timestamp with time zone,
    closed_at timestamp with time zone,
    closed_by integer,
    close_note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT retention_review_closed_whole CHECK (((status = 'closed'::text) = (closed_at IS NOT NULL))),
    CONSTRAINT retention_review_kind CHECK ((kind = ANY (ARRAY['validity'::text, 'retention'::text]))),
    CONSTRAINT retention_review_reconsent CHECK (((reconsent IS NULL) OR (reconsent = ANY (ARRAY['asked'::text, 'confirmed'::text, 'declined'::text, 'sent'::text])))),
    CONSTRAINT retention_review_status CHECK ((status = ANY (ARRAY['upcoming'::text, 'due'::text, 'in_progress'::text, 'closed'::text])))
);

ALTER TABLE ONLY public.retention_review FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE retention_review; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.retention_review IS 'A cohort whose consent validity runs out, or whose data must go, for one project and purpose';


--
-- Name: COLUMN retention_review.cohort; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.retention_review.cohort IS 'The first day of the month the cohort falls due in';


--
-- Name: COLUMN retention_review.reconsent; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.retention_review.reconsent IS 'Validity only: whether the people may be asked to consent again - asked of the owner, confirmed or declined by them, and sent';


--
-- Name: retention_review_person; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.retention_review_person (
    member_id integer NOT NULL,
    review_id integer NOT NULL,
    kind text NOT NULL,
    consent_id integer NOT NULL,
    purpose_id integer NOT NULL,
    auth_user_id integer NOT NULL,
    due_at timestamp with time zone NOT NULL,
    ended_by text NOT NULL,
    state text DEFAULT 'in'::text NOT NULL,
    notified_at timestamp with time zone,
    invited_at timestamp with time zone,
    office_id integer NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT retention_review_person_ended CHECK ((ended_by = ANY (ARRAY['withdrawal'::text, 'validity'::text]))),
    CONSTRAINT retention_review_person_state CHECK ((state = ANY (ARRAY['in'::text, 'held'::text, 'renewed'::text])))
);

ALTER TABLE ONLY public.retention_review_person FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE retention_review_person; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.retention_review_person IS 'A person in a retention review: the consent, when it falls due, and whether a legal hold keeps them out or they consented again';


--
-- Name: retention_review_person_member_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.retention_review_person_member_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: retention_review_person_member_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.retention_review_person_member_id_seq OWNED BY public.retention_review_person.member_id;


--
-- Name: retention_review_review_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.retention_review_review_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: retention_review_review_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.retention_review_review_id_seq OWNED BY public.retention_review.review_id;


--
-- Name: retention_setting; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.retention_setting (
    setting_id smallint DEFAULT 1 NOT NULL,
    reminder_days integer[] DEFAULT ARRAY[90, 30, 7] NOT NULL,
    notice_hours integer DEFAULT 48 NOT NULL,
    action_days integer DEFAULT 30 NOT NULL,
    escalate_after_days integer DEFAULT 14 NOT NULL,
    updated_by integer,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT retention_setting_days CHECK ((((action_days >= 1) AND (action_days <= 365)) AND ((escalate_after_days >= 1) AND (escalate_after_days <= 365)))),
    CONSTRAINT retention_setting_hours CHECK (((notice_hours >= 0) AND (notice_hours <= 720))),
    CONSTRAINT retention_setting_one_row CHECK ((setting_id = 1))
);


--
-- Name: TABLE retention_setting; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.retention_setting IS 'One row: reminders, the notice before erasure, and how long holders have to act';


--
-- Name: rights_item_execution; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rights_item_execution (
    execution_id integer NOT NULL,
    execution_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    item_id integer NOT NULL,
    store character varying(20) NOT NULL,
    status character varying(10) NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    attempted_by integer,
    attempted_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT item_execution_status CHECK (((status)::text = ANY ((ARRAY['done'::character varying, 'waiting'::character varying, 'failed'::character varying, 'held'::character varying])::text[]))),
    CONSTRAINT item_execution_store CHECK (((store)::text = ANY ((ARRAY['holder_copy'::character varying, 'platform_pointer'::character varying, 'legal_hold'::character varying])::text[])))
);

ALTER TABLE ONLY public.rights_item_execution FORCE ROW LEVEL SECURITY;


--
-- Name: rights_item_execution_execution_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rights_item_execution_execution_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rights_item_execution_execution_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.rights_item_execution_execution_id_seq OWNED BY public.rights_item_execution.execution_id;


--
-- Name: rights_request; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rights_request (
    request_id integer NOT NULL,
    request_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    reference character varying(24) NOT NULL,
    request_type public.rights_request_type NOT NULL,
    original_type public.rights_request_type,
    status public.rights_request_status DEFAULT 'received'::public.rights_request_status NOT NULL,
    outcome public.rights_request_outcome,
    channel public.rights_request_channel NOT NULL,
    subject_user_id integer,
    submitted_name text,
    submitted_contact text NOT NULL,
    request_text text NOT NULL,
    received_at timestamp with time zone DEFAULT now() NOT NULL,
    due_at timestamp with time zone NOT NULL,
    acknowledged_at timestamp with time zone,
    verification_method public.rights_verification_method,
    verification_status public.rights_verification_status DEFAULT 'pending'::public.rights_verification_status NOT NULL,
    verified_at timestamp with time zone,
    verified_by integer,
    verification_note text,
    classified_at timestamp with time zone,
    classified_by integer,
    refusal_reason text,
    intent_confirmed_at timestamp with time zone,
    linked_request_id integer,
    nomination_id integer,
    trigger_event public.rights_trigger_event,
    trigger_evidence_ref text,
    trigger_evidence_hash text,
    trigger_evidenced_at timestamp with time zone,
    about_dpo boolean DEFAULT false NOT NULL,
    reviewer_user_id integer,
    escalated_at timestamp with time zone,
    grievance_upheld boolean,
    remedy_text text,
    response_text text,
    response_file_ref text,
    response_file_hash text,
    responded_at timestamp with time zone,
    responded_by integer,
    download_expires_at timestamp with time zone,
    closed_at timestamp with time zone,
    created_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    consent_id integer,
    submitted_contact_hash text,
    submitted_name_ngrams text[],
    office_id integer,
    claimed_at timestamp with time zone,
    claimed_by integer,
    transferred_from_office_id integer,
    transferred_at timestamp with time zone,
    transferred_by integer,
    transfer_reason text,
    holders_derived_at timestamp with time zone,
    CONSTRAINT rights_closed_has_outcome CHECK (((status <> 'closed'::public.rights_request_status) OR (outcome IS NOT NULL))),
    CONSTRAINT rights_due_after_receipt CHECK ((due_at > received_at)),
    CONSTRAINT rights_nominee_has_nomination CHECK (((channel <> 'nominee'::public.rights_request_channel) OR (nomination_id IS NOT NULL))),
    CONSTRAINT rights_refusal_has_reason CHECK (((outcome <> 'refused'::public.rights_request_outcome) OR (refusal_reason IS NOT NULL))),
    CONSTRAINT rights_request_claimed CHECK (((claimed_at IS NULL) = (claimed_by IS NULL))),
    CONSTRAINT rights_request_contact_indexed CHECK (((submitted_contact IS NULL) OR (submitted_contact_hash IS NOT NULL))),
    CONSTRAINT rights_request_transfer_whole CHECK ((((transferred_from_office_id IS NULL) = (transferred_at IS NULL)) AND ((transferred_at IS NULL) = (transferred_by IS NULL)) AND ((transferred_at IS NULL) = (transfer_reason IS NULL)))),
    CONSTRAINT rights_verified_is_attributed CHECK (((verification_status <> 'verified'::public.rights_verification_status) OR ((verified_at IS NOT NULL) AND (verification_method IS NOT NULL))))
);

ALTER TABLE ONLY public.rights_request FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE rights_request; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.rights_request IS 'A data principal''s request under ss.11-14 of the DPDP Act, and its clock. The clock starts on receipt, not on verification.';


--
-- Name: COLUMN rights_request.due_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request.due_at IS 'Copied from the published response period at receipt. A period changed later does not move a request already running.';


--
-- Name: COLUMN rights_request.office_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request.office_id IS 'The office that answers the request; NULL while it is in the shared intake';


--
-- Name: COLUMN rights_request.claimed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request.claimed_at IS 'When an office took the request from the shared intake';


--
-- Name: COLUMN rights_request.transfer_reason; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request.transfer_reason IS 'Why the last transfer moved the request to this office; sealed, FREE_TEXT';


--
-- Name: COLUMN rights_request.holders_derived_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request.holders_derived_at IS 'When the office last read the records for who holds her data; NULL: not yet';


--
-- Name: rights_request_attachment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rights_request_attachment (
    attachment_id integer NOT NULL,
    attachment_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id integer NOT NULL,
    file_name text NOT NULL,
    storage_ref text NOT NULL,
    sha256 character(64) NOT NULL,
    size_bytes integer NOT NULL,
    content_type character varying(120) NOT NULL,
    added_by integer NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT rights_request_attachment_size CHECK ((size_bytes > 0))
);

ALTER TABLE ONLY public.rights_request_attachment FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE rights_request_attachment; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.rights_request_attachment IS 'A file the data principal attached to her request. Append-only; never replaced or removed';


--
-- Name: COLUMN rights_request_attachment.file_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request_attachment.file_name IS 'The name it was uploaded with. Sealed (FILE_NAME)';


--
-- Name: COLUMN rights_request_attachment.sha256; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request_attachment.sha256 IS 'The hash of the file as uploaded; a download carries it beside the hash of what was read';


--
-- Name: rights_request_attachment_attachment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rights_request_attachment_attachment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rights_request_attachment_attachment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.rights_request_attachment_attachment_id_seq OWNED BY public.rights_request_attachment.attachment_id;


--
-- Name: rights_request_holder; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rights_request_holder (
    holder_id integer NOT NULL,
    holder_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id integer NOT NULL,
    processor_id integer,
    label character varying(200) NOT NULL,
    derived_from public.rights_holder_source NOT NULL,
    evidence jsonb DEFAULT '{}'::jsonb NOT NULL,
    confirmed_at timestamp with time zone,
    confirmed_by integer,
    ticket_status public.rights_ticket_status DEFAULT 'pending'::public.rights_ticket_status NOT NULL,
    instruction text,
    responder_name text,
    responder_contact text,
    issued_at timestamp with time zone,
    due_at timestamp with time zone,
    escalated_at timestamp with time zone,
    returned_at timestamp with time zone,
    return_summary text,
    return_evidence_ref text,
    return_evidence_hash text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    respondent_id integer,
    responder_user_id integer,
    channel character varying(10) DEFAULT 'email'::character varying NOT NULL,
    contact_log jsonb DEFAULT '[]'::jsonb NOT NULL,
    brief jsonb,
    office_read_at timestamp with time zone,
    holder_read_at timestamp with time zone,
    return_evidence_name character varying(255),
    last_reminded_at timestamp with time zone,
    reminders_sent integer DEFAULT 0 NOT NULL,
    sent_back_at timestamp with time zone,
    sent_back_reason text,
    sent_back_count integer DEFAULT 0 NOT NULL,
    return_outcome character varying(8),
    accepted_at timestamp with time zone,
    accepted_by integer,
    link_token character varying(64),
    link_token_sealed bytea,
    link_issued_at timestamp with time zone,
    project_id integer,
    CONSTRAINT holder_accepted_is_returned CHECK (((accepted_at IS NULL) OR (ticket_status = 'returned'::public.rights_ticket_status))),
    CONSTRAINT holder_channel CHECK (((channel)::text = ANY ((ARRAY['portal'::character varying, 'email'::character varying])::text[]))),
    CONSTRAINT holder_issued_has_date CHECK (((ticket_status = 'pending'::public.rights_ticket_status) OR (issued_at IS NOT NULL))),
    CONSTRAINT holder_link_whole CHECK ((((link_token IS NULL) = (link_token_sealed IS NULL)) AND ((link_token IS NULL) = (link_issued_at IS NULL)))),
    CONSTRAINT holder_portal_has_account CHECK ((((channel)::text <> 'portal'::text) OR (responder_user_id IS NOT NULL))),
    CONSTRAINT holder_project_is_an_owner CHECK (((project_id IS NOT NULL) = (derived_from = 'project_owner'::public.rights_holder_source))),
    CONSTRAINT holder_return_outcome CHECK (((return_outcome IS NULL) OR ((return_outcome)::text = ANY ((ARRAY['done'::character varying, 'partial'::character varying, 'failed'::character varying])::text[])))),
    CONSTRAINT holder_returned_has_date CHECK (((ticket_status <> 'returned'::public.rights_ticket_status) OR (returned_at IS NOT NULL)))
);

ALTER TABLE ONLY public.rights_request_holder FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN rights_request_holder.return_outcome; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request_holder.return_outcome IS 'What the holder says it did with the ticket: done, partial or failed. NULL is a return from before 0037, read as done';


--
-- Name: COLUMN rights_request_holder.accepted_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request_holder.accepted_at IS 'When the office accepted the returned answer; only an accepted answer counts';


--
-- Name: COLUMN rights_request_holder.link_token; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request_holder.link_token IS 'The portal link''s keyed fingerprint, for an external holder; the token is never stored';


--
-- Name: COLUMN rights_request_holder.link_token_sealed; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request_holder.link_token_sealed IS 'The link token, AES-GCM sealed, so a reminder carries the same link';


--
-- Name: COLUMN rights_request_holder.project_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request_holder.project_id IS 'The project or activity whose owner this holder is (derived_from = project_owner); NULL otherwise';


--
-- Name: rights_request_holder_holder_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rights_request_holder_holder_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rights_request_holder_holder_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.rights_request_holder_holder_id_seq OWNED BY public.rights_request_holder.holder_id;


--
-- Name: rights_request_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rights_request_item (
    item_id integer NOT NULL,
    item_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id integer NOT NULL,
    asset_consent_id integer NOT NULL,
    holder_id integer,
    other_subjects integer DEFAULT 0 NOT NULL,
    state public.rights_item_state DEFAULT 'proposed'::public.rights_item_state NOT NULL,
    decision public.rights_scope_decision,
    basis text,
    retain_until date,
    floor_passed_at timestamp with time zone,
    decided_at timestamp with time zone,
    decided_by integer,
    applied_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    executed_at timestamp with time zone,
    CONSTRAINT item_decided_is_attributed CHECK (((decision IS NULL) OR (decided_at IS NOT NULL))),
    CONSTRAINT item_decision_has_basis CHECK (((decision IS NULL) OR (basis IS NOT NULL))),
    CONSTRAINT item_retain_has_until CHECK (((decision IS DISTINCT FROM 'retain'::public.rights_scope_decision) OR (retain_until IS NOT NULL)))
);

ALTER TABLE ONLY public.rights_request_item FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE rights_request_item; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.rights_request_item IS 'The erasure scope: one row per appearance of the principal in a collected asset. Disposition is applied to asset_consent, never to data_asset.';


--
-- Name: COLUMN rights_request_item.executed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.rights_request_item.executed_at IS 'When every store holding the item was confirmed erased (S2-03). NULL until then, whatever the disposition says';


--
-- Name: rights_request_item_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rights_request_item_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rights_request_item_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.rights_request_item_item_id_seq OWNED BY public.rights_request_item.item_id;


--
-- Name: rights_request_ref_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rights_request_ref_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rights_request_request_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rights_request_request_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rights_request_request_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.rights_request_request_id_seq OWNED BY public.rights_request.request_id;


--
-- Name: rights_response_file; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rights_response_file (
    file_id integer NOT NULL,
    file_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id integer NOT NULL,
    file_ref text NOT NULL,
    file_hash text NOT NULL,
    file_name text NOT NULL,
    size_bytes integer NOT NULL,
    content_type character varying(120),
    uploaded_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.rights_response_file FORCE ROW LEVEL SECURITY;


--
-- Name: rights_response_file_file_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rights_response_file_file_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rights_response_file_file_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.rights_response_file_file_id_seq OWNED BY public.rights_response_file.file_id;


--
-- Name: rights_ticket_message; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rights_ticket_message (
    message_id integer NOT NULL,
    message_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    holder_id integer NOT NULL,
    author_user_id integer,
    author_side character varying(10) NOT NULL,
    kind character varying(20) DEFAULT 'message'::character varying NOT NULL,
    body text NOT NULL,
    evidence_ref text,
    evidence_hash text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    evidence_name text,
    CONSTRAINT ticket_message_kind CHECK (((kind)::text = ANY ((ARRAY['brief'::character varying, 'instruction'::character varying, 'message'::character varying, 'return'::character varying, 'escalation'::character varying, 'status'::character varying])::text[]))),
    CONSTRAINT ticket_message_side CHECK (((author_side)::text = ANY ((ARRAY['office'::character varying, 'holder'::character varying, 'system'::character varying])::text[])))
);

ALTER TABLE ONLY public.rights_ticket_message FORCE ROW LEVEL SECURITY;


--
-- Name: rights_ticket_message_message_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rights_ticket_message_message_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rights_ticket_message_message_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.rights_ticket_message_message_id_seq OWNED BY public.rights_ticket_message.message_id;


--
-- Name: template_version; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.template_version (
    version_id integer NOT NULL,
    version_uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    template_id integer NOT NULL,
    version integer NOT NULL,
    status character varying(12) DEFAULT 'draft'::character varying NOT NULL,
    reconsent_required boolean DEFAULT false NOT NULL,
    slot_guidance text,
    slot_max_length integer DEFAULT 1200 NOT NULL,
    withdraw_url text NOT NULL,
    exercise_rights_url text NOT NULL,
    board_complaint_url text NOT NULL,
    dpo_contact character varying(255) NOT NULL,
    applicable_to public.notice_audience,
    created_by integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    approved_by integer,
    approved_at timestamp with time zone,
    retired_by integer,
    retired_at timestamp with time zone,
    CONSTRAINT template_version_approved CHECK ((((status)::text = 'draft'::text) = (approved_at IS NULL))),
    CONSTRAINT template_version_approver CHECK (((approved_at IS NULL) = (approved_by IS NULL))),
    CONSTRAINT template_version_audience CHECK ((((status)::text = 'draft'::text) OR (applicable_to IS NOT NULL))),
    CONSTRAINT template_version_number CHECK ((version >= 1)),
    CONSTRAINT template_version_retired CHECK ((((status)::text = 'retired'::text) = (retired_at IS NOT NULL))),
    CONSTRAINT template_version_retirer CHECK (((retired_at IS NULL) = (retired_by IS NULL))),
    CONSTRAINT template_version_slot CHECK (((slot_max_length >= 100) AND (slot_max_length <= 4000))),
    CONSTRAINT template_version_status CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'approved'::character varying, 'retired'::character varying])::text[])))
);

ALTER TABLE ONLY public.template_version FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE template_version; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.template_version IS 'A version of a Legal office template: the legal text Legal approves once; frozen when approved (ADR 0033)';


--
-- Name: COLUMN template_version.reconsent_required; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.template_version.reconsent_required IS 'Set by Legal when the change is material: an activity moved to it asks its participants again';


--
-- Name: COLUMN template_version.slot_max_length; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.template_version.slot_max_length IS 'The longest description an activity may write into {description}, in characters';


--
-- Name: template_version_language; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.template_version_language (
    version_language_id integer NOT NULL,
    version_id integer NOT NULL,
    language_code public.language_code NOT NULL,
    locked_text text NOT NULL,
    content_hash text,
    updated_by integer NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.template_version_language FORCE ROW LEVEL SECURITY;


--
-- Name: COLUMN template_version_language.content_hash; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.template_version_language.content_hash IS 'sha256 of locked_text, set when the version is approved; an activity re-checks it before use';


--
-- Name: template_version_language_version_language_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.template_version_language_version_language_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: template_version_language_version_language_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.template_version_language_version_language_id_seq OWNED BY public.template_version_language.version_language_id;


--
-- Name: template_version_purpose; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.template_version_purpose (
    version_purpose_id integer NOT NULL,
    version_id integer NOT NULL,
    purpose_id integer NOT NULL,
    is_mandatory boolean DEFAULT false NOT NULL,
    display_order integer DEFAULT 0 NOT NULL
);

ALTER TABLE ONLY public.template_version_purpose FORCE ROW LEVEL SECURITY;


--
-- Name: template_version_purpose_version_purpose_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.template_version_purpose_version_purpose_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: template_version_purpose_version_purpose_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.template_version_purpose_version_purpose_id_seq OWNED BY public.template_version_purpose.version_purpose_id;


--
-- Name: template_version_version_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.template_version_version_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: template_version_version_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.template_version_version_id_seq OWNED BY public.template_version.version_id;


--
-- Name: v_current_consent; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_current_consent WITH (security_invoker='true') AS
 SELECT consent_id,
    consent_uuid,
    auth_user_id,
    notice_id,
    notice_language_id,
    notice_content_hash,
    link_id,
    served_at,
    affirmative_action_at,
    action_type,
    ip_address,
    is_withdrawal,
    supersedes_consent_id,
    created_at
   FROM public.consent_artefact ca
  WHERE (NOT (EXISTS ( SELECT 1
           FROM public.consent_artefact s
          WHERE (s.supersedes_consent_id = ca.consent_id))));


--
-- Name: VIEW v_current_consent; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON VIEW public.v_current_consent IS 'The head of every consent chain. security_invoker: the caller''s office policies apply (ADR 0032)';


--
-- Name: asset_consent asset_consent_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_consent ALTER COLUMN asset_consent_id SET DEFAULT nextval('public.asset_consent_asset_consent_id_seq'::regclass);


--
-- Name: auth_user id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_user ALTER COLUMN id SET DEFAULT nextval('public.auth_user_id_seq'::regclass);


--
-- Name: breach breach_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach ALTER COLUMN breach_id SET DEFAULT nextval('public.breach_breach_id_seq'::regclass);


--
-- Name: breach_affected affected_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected ALTER COLUMN affected_id SET DEFAULT nextval('public.breach_affected_affected_id_seq'::regclass);


--
-- Name: breach_affected_revision revision_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected_revision ALTER COLUMN revision_id SET DEFAULT nextval('public.breach_affected_revision_revision_id_seq'::regclass);


--
-- Name: breach_assessment assessment_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_assessment ALTER COLUMN assessment_id SET DEFAULT nextval('public.breach_assessment_assessment_id_seq'::regclass);


--
-- Name: breach_attachment attachment_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_attachment ALTER COLUMN attachment_id SET DEFAULT nextval('public.breach_attachment_attachment_id_seq'::regclass);


--
-- Name: breach_board_recipient recipient_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_board_recipient ALTER COLUMN recipient_id SET DEFAULT nextval('public.breach_board_recipient_recipient_id_seq'::regclass);


--
-- Name: breach_board_recipient_event event_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_board_recipient_event ALTER COLUMN event_id SET DEFAULT nextval('public.breach_board_recipient_event_event_id_seq'::regclass);


--
-- Name: breach_contact contact_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_contact ALTER COLUMN contact_id SET DEFAULT nextval('public.breach_contact_contact_id_seq'::regclass);


--
-- Name: breach_determination determination_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_determination ALTER COLUMN determination_id SET DEFAULT nextval('public.breach_determination_determination_id_seq'::regclass);


--
-- Name: breach_escalation_recipient recipient_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_escalation_recipient ALTER COLUMN recipient_id SET DEFAULT nextval('public.breach_escalation_recipient_recipient_id_seq'::regclass);


--
-- Name: breach_notice notice_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice ALTER COLUMN notice_id SET DEFAULT nextval('public.breach_notice_notice_id_seq'::regclass);


--
-- Name: breach_notice_delivery delivery_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice_delivery ALTER COLUMN delivery_id SET DEFAULT nextval('public.breach_notice_delivery_delivery_id_seq'::regclass);


--
-- Name: breach_obligation obligation_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation ALTER COLUMN obligation_id SET DEFAULT nextval('public.breach_obligation_obligation_id_seq'::regclass);


--
-- Name: breach_obligation_event event_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation_event ALTER COLUMN event_id SET DEFAULT nextval('public.breach_obligation_event_event_id_seq'::regclass);


--
-- Name: breach_recording recording_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_recording ALTER COLUMN recording_id SET DEFAULT nextval('public.breach_recording_recording_id_seq'::regclass);


--
-- Name: breach_report report_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report ALTER COLUMN report_id SET DEFAULT nextval('public.breach_report_report_id_seq'::regclass);


--
-- Name: breach_report_addressee addressee_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_addressee ALTER COLUMN addressee_id SET DEFAULT nextval('public.breach_report_addressee_addressee_id_seq'::regclass);


--
-- Name: breach_report_delivery delivery_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_delivery ALTER COLUMN delivery_id SET DEFAULT nextval('public.breach_report_delivery_delivery_id_seq'::regclass);


--
-- Name: breach_report_section section_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_section ALTER COLUMN section_id SET DEFAULT nextval('public.breach_report_section_section_id_seq'::regclass);


--
-- Name: breach_status_history history_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_status_history ALTER COLUMN history_id SET DEFAULT nextval('public.breach_status_history_history_id_seq'::regclass);


--
-- Name: breach_temporary_access access_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_temporary_access ALTER COLUMN access_id SET DEFAULT nextval('public.breach_temporary_access_access_id_seq'::regclass);


--
-- Name: breach_ticket ticket_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket ALTER COLUMN ticket_id SET DEFAULT nextval('public.breach_ticket_ticket_id_seq'::regclass);


--
-- Name: breach_ticket_event event_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket_event ALTER COLUMN event_id SET DEFAULT nextval('public.breach_ticket_event_event_id_seq'::regclass);


--
-- Name: breach_ticket_message message_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket_message ALTER COLUMN message_id SET DEFAULT nextval('public.breach_ticket_message_message_id_seq'::regclass);


--
-- Name: breach_upload upload_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_upload ALTER COLUMN upload_id SET DEFAULT nextval('public.breach_upload_upload_id_seq'::regclass);


--
-- Name: category_processor category_processor_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_processor ALTER COLUMN category_processor_id SET DEFAULT nextval('public.category_processor_category_processor_id_seq'::regclass);


--
-- Name: collection collection_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collection ALTER COLUMN collection_id SET DEFAULT nextval('public.collection_collection_id_seq'::regclass);


--
-- Name: consent_artefact consent_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_artefact ALTER COLUMN consent_id SET DEFAULT nextval('public.consent_artefact_consent_id_seq'::regclass);


--
-- Name: consent_link link_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link ALTER COLUMN link_id SET DEFAULT nextval('public.consent_link_link_id_seq'::regclass);


--
-- Name: consent_link_change change_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link_change ALTER COLUMN change_id SET DEFAULT nextval('public.consent_link_change_change_id_seq'::regclass);


--
-- Name: consent_purpose_grant grant_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_purpose_grant ALTER COLUMN grant_id SET DEFAULT nextval('public.consent_purpose_grant_grant_id_seq'::regclass);


--
-- Name: data_asset asset_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_asset ALTER COLUMN asset_id SET DEFAULT nextval('public.data_asset_asset_id_seq'::regclass);


--
-- Name: data_source source_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_source ALTER COLUMN source_id SET DEFAULT nextval('public.data_source_source_id_seq'::regclass);


--
-- Name: data_source source_code; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_source ALTER COLUMN source_code SET DEFAULT ('SRC-'::text || public.cmp_next_number('public.data_source_code_seq'::regclass));


--
-- Name: datavault_check check_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_check ALTER COLUMN check_id SET DEFAULT nextval('public.datavault_check_check_id_seq'::regclass);


--
-- Name: datavault_check_asset row_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_check_asset ALTER COLUMN row_id SET DEFAULT nextval('public.datavault_check_asset_row_id_seq'::regclass);


--
-- Name: datavault_consent_change change_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_consent_change ALTER COLUMN change_id SET DEFAULT nextval('public.datavault_consent_change_change_id_seq'::regclass);


--
-- Name: datavault_erasure erasure_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_erasure ALTER COLUMN erasure_id SET DEFAULT nextval('public.datavault_erasure_erasure_id_seq'::regclass);


--
-- Name: datavault_erasure_asset row_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_erasure_asset ALTER COLUMN row_id SET DEFAULT nextval('public.datavault_erasure_asset_row_id_seq'::regclass);


--
-- Name: delegation delegation_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delegation ALTER COLUMN delegation_id SET DEFAULT nextval('public.delegation_delegation_id_seq'::regclass);


--
-- Name: export_line line_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_line ALTER COLUMN line_id SET DEFAULT nextval('public.export_line_line_id_seq'::regclass);


--
-- Name: export_log export_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_log ALTER COLUMN export_id SET DEFAULT nextval('public.export_log_export_id_seq'::regclass);


--
-- Name: hr_category category_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hr_category ALTER COLUMN category_id SET DEFAULT nextval('public.hr_category_category_id_seq'::regclass);


--
-- Name: hr_poc_category assignment_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hr_poc_category ALTER COLUMN assignment_id SET DEFAULT nextval('public.hr_poc_category_assignment_id_seq'::regclass);


--
-- Name: import_batch batch_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.import_batch ALTER COLUMN batch_id SET DEFAULT nextval('public.import_batch_batch_id_seq'::regclass);


--
-- Name: incident_report report_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report ALTER COLUMN report_id SET DEFAULT nextval('public.incident_report_report_id_seq'::regclass);


--
-- Name: incident_report_acknowledgement acknowledgement_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report_acknowledgement ALTER COLUMN acknowledgement_id SET DEFAULT nextval('public.incident_report_acknowledgement_acknowledgement_id_seq'::regclass);


--
-- Name: legal_hold hold_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.legal_hold ALTER COLUMN hold_id SET DEFAULT nextval('public.legal_hold_hold_id_seq'::regclass);


--
-- Name: message_copy copy_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_copy ALTER COLUMN copy_id SET DEFAULT nextval('public.message_copy_copy_id_seq'::regclass);


--
-- Name: message_template template_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_template ALTER COLUMN template_id SET DEFAULT nextval('public.message_template_template_id_seq'::regclass);


--
-- Name: nomination nomination_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nomination ALTER COLUMN nomination_id SET DEFAULT nextval('public.nomination_nomination_id_seq'::regclass);


--
-- Name: notice notice_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice ALTER COLUMN notice_id SET DEFAULT nextval('public.notice_notice_id_seq'::regclass);


--
-- Name: notice_language notice_language_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_language ALTER COLUMN notice_language_id SET DEFAULT nextval('public.notice_language_notice_language_id_seq'::regclass);


--
-- Name: notice_purpose notice_purpose_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_purpose ALTER COLUMN notice_purpose_id SET DEFAULT nextval('public.notice_purpose_notice_purpose_id_seq'::regclass);


--
-- Name: notice_template template_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template ALTER COLUMN template_id SET DEFAULT nextval('public.notice_template_template_id_seq'::regclass);


--
-- Name: notice_template template_code; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template ALTER COLUMN template_code SET DEFAULT ('TPL-'::text || public.cmp_next_number('public.notice_template_code_seq'::regclass));


--
-- Name: notice_template_language template_language_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template_language ALTER COLUMN template_language_id SET DEFAULT nextval('public.notice_template_language_template_language_id_seq'::regclass);


--
-- Name: notice_template_purpose template_purpose_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template_purpose ALTER COLUMN template_purpose_id SET DEFAULT nextval('public.notice_template_purpose_template_purpose_id_seq'::regclass);


--
-- Name: office office_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.office ALTER COLUMN office_id SET DEFAULT nextval('public.office_office_id_seq'::regclass);


--
-- Name: person_type_history history_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.person_type_history ALTER COLUMN history_id SET DEFAULT nextval('public.person_type_history_history_id_seq'::regclass);


--
-- Name: processor processor_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processor ALTER COLUMN processor_id SET DEFAULT nextval('public.processor_processor_id_seq'::regclass);


--
-- Name: processor_respondent respondent_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processor_respondent ALTER COLUMN respondent_id SET DEFAULT nextval('public.processor_respondent_respondent_id_seq'::regclass);


--
-- Name: project project_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project ALTER COLUMN project_id SET DEFAULT nextval('public.project_project_id_seq'::regclass);


--
-- Name: project_approval approval_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_approval ALTER COLUMN approval_id SET DEFAULT nextval('public.project_approval_approval_id_seq'::regclass);


--
-- Name: project_processor project_processor_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_processor ALTER COLUMN project_processor_id SET DEFAULT nextval('public.project_processor_project_processor_id_seq'::regclass);


--
-- Name: project_site site_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_site ALTER COLUMN site_id SET DEFAULT nextval('public.project_site_site_id_seq'::regclass);


--
-- Name: project_status_history history_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_status_history ALTER COLUMN history_id SET DEFAULT nextval('public.project_status_history_history_id_seq'::regclass);


--
-- Name: purpose purpose_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purpose ALTER COLUMN purpose_id SET DEFAULT nextval('public.purpose_purpose_id_seq'::regclass);


--
-- Name: purpose purpose_code; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purpose ALTER COLUMN purpose_code SET DEFAULT ('PUR-'::text || public.cmp_next_number('public.purpose_code_seq'::regclass));


--
-- Name: report report_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report ALTER COLUMN report_id SET DEFAULT nextval('public.report_report_id_seq'::regclass);


--
-- Name: report_schedule schedule_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report_schedule ALTER COLUMN schedule_id SET DEFAULT nextval('public.report_schedule_schedule_id_seq'::regclass);


--
-- Name: restricted_country country_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.restricted_country ALTER COLUMN country_id SET DEFAULT nextval('public.restricted_country_country_id_seq'::regclass);


--
-- Name: retention_action action_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_action ALTER COLUMN action_id SET DEFAULT nextval('public.retention_action_action_id_seq'::regclass);


--
-- Name: retention_review review_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review ALTER COLUMN review_id SET DEFAULT nextval('public.retention_review_review_id_seq'::regclass);


--
-- Name: retention_review_person member_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review_person ALTER COLUMN member_id SET DEFAULT nextval('public.retention_review_person_member_id_seq'::regclass);


--
-- Name: rights_item_execution execution_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_item_execution ALTER COLUMN execution_id SET DEFAULT nextval('public.rights_item_execution_execution_id_seq'::regclass);


--
-- Name: rights_request request_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request ALTER COLUMN request_id SET DEFAULT nextval('public.rights_request_request_id_seq'::regclass);


--
-- Name: rights_request_attachment attachment_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_attachment ALTER COLUMN attachment_id SET DEFAULT nextval('public.rights_request_attachment_attachment_id_seq'::regclass);


--
-- Name: rights_request_holder holder_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_holder ALTER COLUMN holder_id SET DEFAULT nextval('public.rights_request_holder_holder_id_seq'::regclass);


--
-- Name: rights_request_item item_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_item ALTER COLUMN item_id SET DEFAULT nextval('public.rights_request_item_item_id_seq'::regclass);


--
-- Name: rights_response_file file_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_response_file ALTER COLUMN file_id SET DEFAULT nextval('public.rights_response_file_file_id_seq'::regclass);


--
-- Name: rights_ticket_message message_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_ticket_message ALTER COLUMN message_id SET DEFAULT nextval('public.rights_ticket_message_message_id_seq'::regclass);


--
-- Name: template_version version_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version ALTER COLUMN version_id SET DEFAULT nextval('public.template_version_version_id_seq'::regclass);


--
-- Name: template_version_language version_language_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version_language ALTER COLUMN version_language_id SET DEFAULT nextval('public.template_version_language_version_language_id_seq'::regclass);


--
-- Name: template_version_purpose version_purpose_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version_purpose ALTER COLUMN version_purpose_id SET DEFAULT nextval('public.template_version_purpose_version_purpose_id_seq'::regclass);


--
-- Name: alembic_version alembic_version_pkc; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alembic_version
    ADD CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num);


--
-- Name: analytics_setting analytics_setting_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.analytics_setting
    ADD CONSTRAINT analytics_setting_pkey PRIMARY KEY (setting_id);


--
-- Name: analytics_target analytics_target_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.analytics_target
    ADD CONSTRAINT analytics_target_pkey PRIMARY KEY (metric_key);


--
-- Name: asset_consent asset_consent_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_consent
    ADD CONSTRAINT asset_consent_pkey PRIMARY KEY (asset_consent_id);


--
-- Name: audit_log audit_log_log_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_log_uuid_key UNIQUE (log_uuid);


--
-- Name: audit_log audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_pkey PRIMARY KEY (log_id);


--
-- Name: auth_user auth_user_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_user
    ADD CONSTRAINT auth_user_pkey PRIMARY KEY (id);


--
-- Name: auth_user auth_user_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_user
    ADD CONSTRAINT auth_user_uuid_key UNIQUE (uuid);


--
-- Name: breach_affected breach_affected_affected_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected
    ADD CONSTRAINT breach_affected_affected_uuid_key UNIQUE (affected_uuid);


--
-- Name: breach_affected breach_affected_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected
    ADD CONSTRAINT breach_affected_once UNIQUE (breach_id, auth_user_id);


--
-- Name: breach_affected breach_affected_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected
    ADD CONSTRAINT breach_affected_pkey PRIMARY KEY (affected_id);


--
-- Name: breach_affected_revision breach_affected_revision_number; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected_revision
    ADD CONSTRAINT breach_affected_revision_number UNIQUE (breach_id, revision);


--
-- Name: breach_affected_revision breach_affected_revision_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected_revision
    ADD CONSTRAINT breach_affected_revision_pkey PRIMARY KEY (revision_id);


--
-- Name: breach_affected_revision breach_affected_revision_revision_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected_revision
    ADD CONSTRAINT breach_affected_revision_revision_uuid_key UNIQUE (revision_uuid);


--
-- Name: breach_assessment breach_assessment_assessment_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_assessment
    ADD CONSTRAINT breach_assessment_assessment_uuid_key UNIQUE (assessment_uuid);


--
-- Name: breach_assessment breach_assessment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_assessment
    ADD CONSTRAINT breach_assessment_pkey PRIMARY KEY (assessment_id);


--
-- Name: breach_assessment breach_assessment_revision; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_assessment
    ADD CONSTRAINT breach_assessment_revision UNIQUE (breach_id, revision);


--
-- Name: breach_attachment breach_attachment_attachment_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_attachment
    ADD CONSTRAINT breach_attachment_attachment_uuid_key UNIQUE (attachment_uuid);


--
-- Name: breach_attachment breach_attachment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_attachment
    ADD CONSTRAINT breach_attachment_pkey PRIMARY KEY (attachment_id);


--
-- Name: breach_board_recipient_event breach_board_recipient_event_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_board_recipient_event
    ADD CONSTRAINT breach_board_recipient_event_pkey PRIMARY KEY (event_id);


--
-- Name: breach_board_recipient breach_board_recipient_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_board_recipient
    ADD CONSTRAINT breach_board_recipient_pkey PRIMARY KEY (recipient_id);


--
-- Name: breach_board_recipient breach_board_recipient_recipient_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_board_recipient
    ADD CONSTRAINT breach_board_recipient_recipient_uuid_key UNIQUE (recipient_uuid);


--
-- Name: breach breach_breach_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach
    ADD CONSTRAINT breach_breach_uuid_key UNIQUE (breach_uuid);


--
-- Name: breach_contact breach_contact_contact_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_contact
    ADD CONSTRAINT breach_contact_contact_uuid_key UNIQUE (contact_uuid);


--
-- Name: breach_contact breach_contact_email_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_contact
    ADD CONSTRAINT breach_contact_email_once UNIQUE (breach_id, email_hash);


--
-- Name: breach_contact breach_contact_mobile_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_contact
    ADD CONSTRAINT breach_contact_mobile_once UNIQUE (breach_id, mobile_hash);


--
-- Name: breach_contact breach_contact_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_contact
    ADD CONSTRAINT breach_contact_pkey PRIMARY KEY (contact_id);


--
-- Name: breach_determination breach_determination_determination_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_determination
    ADD CONSTRAINT breach_determination_determination_uuid_key UNIQUE (determination_uuid);


--
-- Name: breach_determination breach_determination_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_determination
    ADD CONSTRAINT breach_determination_pkey PRIMARY KEY (determination_id);


--
-- Name: breach_escalation_recipient breach_escalation_recipient_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_escalation_recipient
    ADD CONSTRAINT breach_escalation_recipient_pkey PRIMARY KEY (recipient_id);


--
-- Name: breach_escalation_recipient breach_escalation_recipient_recipient_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_escalation_recipient
    ADD CONSTRAINT breach_escalation_recipient_recipient_uuid_key UNIQUE (recipient_uuid);


--
-- Name: breach_notice_delivery breach_notice_delivery_delivery_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice_delivery
    ADD CONSTRAINT breach_notice_delivery_delivery_uuid_key UNIQUE (delivery_uuid);


--
-- Name: breach_notice_delivery breach_notice_delivery_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice_delivery
    ADD CONSTRAINT breach_notice_delivery_once UNIQUE NULLS NOT DISTINCT (notice_id, auth_user_id, contact_id, channel, attempt, status);


--
-- Name: breach_notice_delivery breach_notice_delivery_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice_delivery
    ADD CONSTRAINT breach_notice_delivery_pkey PRIMARY KEY (delivery_id);


--
-- Name: breach_notice breach_notice_notice_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice
    ADD CONSTRAINT breach_notice_notice_uuid_key UNIQUE (notice_uuid);


--
-- Name: breach_notice breach_notice_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice
    ADD CONSTRAINT breach_notice_pkey PRIMARY KEY (notice_id);


--
-- Name: breach_notice breach_notice_version; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice
    ADD CONSTRAINT breach_notice_version UNIQUE (breach_id, version);


--
-- Name: breach_obligation_event breach_obligation_event_event_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation_event
    ADD CONSTRAINT breach_obligation_event_event_uuid_key UNIQUE (event_uuid);


--
-- Name: breach_obligation_event breach_obligation_event_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation_event
    ADD CONSTRAINT breach_obligation_event_pkey PRIMARY KEY (event_id);


--
-- Name: breach_obligation breach_obligation_obligation_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation
    ADD CONSTRAINT breach_obligation_obligation_uuid_key UNIQUE (obligation_uuid);


--
-- Name: breach_obligation breach_obligation_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation
    ADD CONSTRAINT breach_obligation_once UNIQUE (breach_id, kind);


--
-- Name: breach_obligation breach_obligation_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation
    ADD CONSTRAINT breach_obligation_pkey PRIMARY KEY (obligation_id);


--
-- Name: breach breach_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach
    ADD CONSTRAINT breach_pkey PRIMARY KEY (breach_id);


--
-- Name: breach_recording breach_recording_breach_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_recording
    ADD CONSTRAINT breach_recording_breach_id_key UNIQUE (breach_id);


--
-- Name: breach_recording breach_recording_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_recording
    ADD CONSTRAINT breach_recording_pkey PRIMARY KEY (recording_id);


--
-- Name: breach_recording breach_recording_recording_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_recording
    ADD CONSTRAINT breach_recording_recording_uuid_key UNIQUE (recording_uuid);


--
-- Name: breach_recording breach_recording_reference_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_recording
    ADD CONSTRAINT breach_recording_reference_key UNIQUE (reference);


--
-- Name: breach breach_reference_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach
    ADD CONSTRAINT breach_reference_key UNIQUE (reference);


--
-- Name: breach_report_addressee breach_report_addressee_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_addressee
    ADD CONSTRAINT breach_report_addressee_once UNIQUE (report_id, recipient_id);


--
-- Name: breach_report_addressee breach_report_addressee_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_addressee
    ADD CONSTRAINT breach_report_addressee_pkey PRIMARY KEY (addressee_id);


--
-- Name: breach_report_delivery breach_report_delivery_delivery_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_delivery
    ADD CONSTRAINT breach_report_delivery_delivery_uuid_key UNIQUE (delivery_uuid);


--
-- Name: breach_report_delivery breach_report_delivery_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_delivery
    ADD CONSTRAINT breach_report_delivery_once UNIQUE (report_id, recipient_id, attempt, status);


--
-- Name: breach_report_delivery breach_report_delivery_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_delivery
    ADD CONSTRAINT breach_report_delivery_pkey PRIMARY KEY (delivery_id);


--
-- Name: breach_report breach_report_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report
    ADD CONSTRAINT breach_report_pkey PRIMARY KEY (report_id);


--
-- Name: breach_report breach_report_report_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report
    ADD CONSTRAINT breach_report_report_uuid_key UNIQUE (report_uuid);


--
-- Name: breach_report_section breach_report_section_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_section
    ADD CONSTRAINT breach_report_section_once UNIQUE (report_id, section_key);


--
-- Name: breach_report_section breach_report_section_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_section
    ADD CONSTRAINT breach_report_section_pkey PRIMARY KEY (section_id);


--
-- Name: breach_report breach_report_version; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report
    ADD CONSTRAINT breach_report_version UNIQUE (breach_id, kind, version);


--
-- Name: breach_settings breach_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_settings
    ADD CONSTRAINT breach_settings_pkey PRIMARY KEY (settings_id);


--
-- Name: breach_status_history breach_status_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_status_history
    ADD CONSTRAINT breach_status_history_pkey PRIMARY KEY (history_id);


--
-- Name: breach_temporary_access breach_temporary_access_access_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_temporary_access
    ADD CONSTRAINT breach_temporary_access_access_uuid_key UNIQUE (access_uuid);


--
-- Name: breach_temporary_access breach_temporary_access_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_temporary_access
    ADD CONSTRAINT breach_temporary_access_pkey PRIMARY KEY (access_id);


--
-- Name: breach_ticket_event breach_ticket_event_event_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket_event
    ADD CONSTRAINT breach_ticket_event_event_uuid_key UNIQUE (event_uuid);


--
-- Name: breach_ticket_event breach_ticket_event_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket_event
    ADD CONSTRAINT breach_ticket_event_pkey PRIMARY KEY (event_id);


--
-- Name: breach_ticket_message breach_ticket_message_message_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket_message
    ADD CONSTRAINT breach_ticket_message_message_uuid_key UNIQUE (message_uuid);


--
-- Name: breach_ticket_message breach_ticket_message_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket_message
    ADD CONSTRAINT breach_ticket_message_pkey PRIMARY KEY (message_id);


--
-- Name: breach_ticket breach_ticket_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket
    ADD CONSTRAINT breach_ticket_once UNIQUE (breach_id, holder_user_id);


--
-- Name: breach_ticket breach_ticket_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket
    ADD CONSTRAINT breach_ticket_pkey PRIMARY KEY (ticket_id);


--
-- Name: breach_ticket breach_ticket_ticket_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket
    ADD CONSTRAINT breach_ticket_ticket_uuid_key UNIQUE (ticket_uuid);


--
-- Name: breach_upload breach_upload_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_upload
    ADD CONSTRAINT breach_upload_pkey PRIMARY KEY (upload_id);


--
-- Name: breach_upload breach_upload_upload_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_upload
    ADD CONSTRAINT breach_upload_upload_uuid_key UNIQUE (upload_uuid);


--
-- Name: category_processor category_processor_category_processor_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_processor
    ADD CONSTRAINT category_processor_category_processor_uuid_key UNIQUE (category_processor_uuid);


--
-- Name: category_processor category_processor_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_processor
    ADD CONSTRAINT category_processor_pkey PRIMARY KEY (category_processor_id);


--
-- Name: collection collection_collection_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collection
    ADD CONSTRAINT collection_collection_uuid_key UNIQUE (collection_uuid);


--
-- Name: collection_owner_processor collection_owner_processor_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collection_owner_processor
    ADD CONSTRAINT collection_owner_processor_pkey PRIMARY KEY (user_id, processor_id);


--
-- Name: collection collection_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collection
    ADD CONSTRAINT collection_pkey PRIMARY KEY (collection_id);


--
-- Name: collection collection_source_id_source_collection_ref_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collection
    ADD CONSTRAINT collection_source_id_source_collection_ref_key UNIQUE (source_id, source_collection_ref);


--
-- Name: consent_artefact consent_artefact_consent_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_artefact
    ADD CONSTRAINT consent_artefact_consent_uuid_key UNIQUE (consent_uuid);


--
-- Name: consent_artefact consent_artefact_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_artefact
    ADD CONSTRAINT consent_artefact_pkey PRIMARY KEY (consent_id);


--
-- Name: consent_link_change consent_link_change_change_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link_change
    ADD CONSTRAINT consent_link_change_change_uuid_key UNIQUE (change_uuid);


--
-- Name: consent_link_change consent_link_change_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link_change
    ADD CONSTRAINT consent_link_change_pkey PRIMARY KEY (change_id);


--
-- Name: consent_link consent_link_link_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link
    ADD CONSTRAINT consent_link_link_uuid_key UNIQUE (link_uuid);


--
-- Name: consent_link consent_link_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link
    ADD CONSTRAINT consent_link_pkey PRIMARY KEY (link_id);


--
-- Name: consent_link consent_link_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link
    ADD CONSTRAINT consent_link_token_key UNIQUE (token);


--
-- Name: consent_purpose_grant consent_purpose_grant_consent_id_purpose_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_purpose_grant
    ADD CONSTRAINT consent_purpose_grant_consent_id_purpose_id_key UNIQUE (consent_id, purpose_id);


--
-- Name: consent_purpose_grant consent_purpose_grant_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_purpose_grant
    ADD CONSTRAINT consent_purpose_grant_pkey PRIMARY KEY (grant_id);


--
-- Name: data_asset data_asset_asset_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_asset
    ADD CONSTRAINT data_asset_asset_uuid_key UNIQUE (asset_uuid);


--
-- Name: data_asset data_asset_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_asset
    ADD CONSTRAINT data_asset_pkey PRIMARY KEY (asset_id);


--
-- Name: data_asset data_asset_source_id_source_asset_ref_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_asset
    ADD CONSTRAINT data_asset_source_id_source_asset_ref_key UNIQUE (source_id, source_asset_ref);


--
-- Name: data_source data_source_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_source
    ADD CONSTRAINT data_source_pkey PRIMARY KEY (source_id);


--
-- Name: data_source data_source_source_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_source
    ADD CONSTRAINT data_source_source_code_key UNIQUE (source_code);


--
-- Name: data_source data_source_source_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_source
    ADD CONSTRAINT data_source_source_uuid_key UNIQUE (source_uuid);


--
-- Name: datavault_check_asset datavault_check_asset_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_check_asset
    ADD CONSTRAINT datavault_check_asset_pkey PRIMARY KEY (row_id);


--
-- Name: datavault_check datavault_check_check_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_check
    ADD CONSTRAINT datavault_check_check_uuid_key UNIQUE (check_uuid);


--
-- Name: datavault_check datavault_check_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_check
    ADD CONSTRAINT datavault_check_pkey PRIMARY KEY (check_id);


--
-- Name: datavault_connection datavault_connection_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_connection
    ADD CONSTRAINT datavault_connection_pkey PRIMARY KEY (connection_id);


--
-- Name: datavault_consent_change datavault_consent_change_message_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_consent_change
    ADD CONSTRAINT datavault_consent_change_message_uuid_key UNIQUE (message_uuid);


--
-- Name: datavault_consent_change datavault_consent_change_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_consent_change
    ADD CONSTRAINT datavault_consent_change_pkey PRIMARY KEY (change_id);


--
-- Name: datavault_consent_noted datavault_consent_noted_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_consent_noted
    ADD CONSTRAINT datavault_consent_noted_pkey PRIMARY KEY (consent_id);


--
-- Name: datavault_erasure_asset datavault_erasure_asset_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_erasure_asset
    ADD CONSTRAINT datavault_erasure_asset_once UNIQUE (erasure_id, asset_ref);


--
-- Name: datavault_erasure_asset datavault_erasure_asset_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_erasure_asset
    ADD CONSTRAINT datavault_erasure_asset_pkey PRIMARY KEY (row_id);


--
-- Name: datavault_erasure datavault_erasure_erasure_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_erasure
    ADD CONSTRAINT datavault_erasure_erasure_uuid_key UNIQUE (erasure_uuid);


--
-- Name: datavault_erasure datavault_erasure_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_erasure
    ADD CONSTRAINT datavault_erasure_pkey PRIMARY KEY (erasure_id);


--
-- Name: delegation delegation_delegation_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delegation
    ADD CONSTRAINT delegation_delegation_uuid_key UNIQUE (delegation_uuid);


--
-- Name: delegation delegation_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delegation
    ADD CONSTRAINT delegation_pkey PRIMARY KEY (delegation_id);


--
-- Name: employee_check_connection employee_check_connection_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_check_connection
    ADD CONSTRAINT employee_check_connection_pkey PRIMARY KEY (connection_id);


--
-- Name: export_line export_line_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_line
    ADD CONSTRAINT export_line_pkey PRIMARY KEY (line_id);


--
-- Name: export_log export_log_export_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_log
    ADD CONSTRAINT export_log_export_uuid_key UNIQUE (export_uuid);


--
-- Name: export_log export_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_log
    ADD CONSTRAINT export_log_pkey PRIMARY KEY (export_id);


--
-- Name: hr_category hr_category_category_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hr_category
    ADD CONSTRAINT hr_category_category_code_key UNIQUE (category_code);


--
-- Name: hr_category hr_category_category_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hr_category
    ADD CONSTRAINT hr_category_category_uuid_key UNIQUE (category_uuid);


--
-- Name: hr_category hr_category_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hr_category
    ADD CONSTRAINT hr_category_pkey PRIMARY KEY (category_id);


--
-- Name: hr_poc_category hr_poc_category_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hr_poc_category
    ADD CONSTRAINT hr_poc_category_once UNIQUE (user_id, category_id);


--
-- Name: hr_poc_category hr_poc_category_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hr_poc_category
    ADD CONSTRAINT hr_poc_category_pkey PRIMARY KEY (assignment_id);


--
-- Name: import_batch import_batch_batch_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.import_batch
    ADD CONSTRAINT import_batch_batch_uuid_key UNIQUE (batch_uuid);


--
-- Name: import_batch import_batch_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.import_batch
    ADD CONSTRAINT import_batch_pkey PRIMARY KEY (batch_id);


--
-- Name: incident_report_acknowledgement incident_report_acknowledgement_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report_acknowledgement
    ADD CONSTRAINT incident_report_acknowledgement_pkey PRIMARY KEY (acknowledgement_id);


--
-- Name: incident_report incident_report_breach_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report
    ADD CONSTRAINT incident_report_breach_id_key UNIQUE (breach_id);


--
-- Name: incident_report_escalation incident_report_escalation_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report_escalation
    ADD CONSTRAINT incident_report_escalation_pkey PRIMARY KEY (report_id);


--
-- Name: incident_report incident_report_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report
    ADD CONSTRAINT incident_report_pkey PRIMARY KEY (report_id);


--
-- Name: incident_report incident_report_reference_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report
    ADD CONSTRAINT incident_report_reference_key UNIQUE (reference);


--
-- Name: incident_report incident_report_report_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report
    ADD CONSTRAINT incident_report_report_uuid_key UNIQUE (report_uuid);


--
-- Name: legal_hold legal_hold_hold_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.legal_hold
    ADD CONSTRAINT legal_hold_hold_uuid_key UNIQUE (hold_uuid);


--
-- Name: legal_hold legal_hold_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.legal_hold
    ADD CONSTRAINT legal_hold_pkey PRIMARY KEY (hold_id);


--
-- Name: message_copy message_copy_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_copy
    ADD CONSTRAINT message_copy_once UNIQUE (key, address_hash);


--
-- Name: message_copy message_copy_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_copy
    ADD CONSTRAINT message_copy_pkey PRIMARY KEY (copy_id);


--
-- Name: message_template message_template_one_per_channel; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_template
    ADD CONSTRAINT message_template_one_per_channel UNIQUE (key, channel);


--
-- Name: message_template message_template_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_template
    ADD CONSTRAINT message_template_pkey PRIMARY KEY (template_id);


--
-- Name: nomination nomination_nomination_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nomination
    ADD CONSTRAINT nomination_nomination_uuid_key UNIQUE (nomination_uuid);


--
-- Name: nomination nomination_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nomination
    ADD CONSTRAINT nomination_pkey PRIMARY KEY (nomination_id);


--
-- Name: notice_language notice_language_notice_id_language_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_language
    ADD CONSTRAINT notice_language_notice_id_language_code_key UNIQUE (notice_id, language_code);


--
-- Name: notice_language notice_language_notice_language_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_language
    ADD CONSTRAINT notice_language_notice_language_uuid_key UNIQUE (notice_language_uuid);


--
-- Name: notice_language notice_language_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_language
    ADD CONSTRAINT notice_language_pkey PRIMARY KEY (notice_language_id);


--
-- Name: notice notice_notice_code_version_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice
    ADD CONSTRAINT notice_notice_code_version_key UNIQUE (notice_code, version);


--
-- Name: notice notice_notice_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice
    ADD CONSTRAINT notice_notice_uuid_key UNIQUE (notice_uuid);


--
-- Name: notice notice_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice
    ADD CONSTRAINT notice_pkey PRIMARY KEY (notice_id);


--
-- Name: notice_purpose notice_purpose_notice_id_purpose_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_purpose
    ADD CONSTRAINT notice_purpose_notice_id_purpose_id_key UNIQUE (notice_id, purpose_id);


--
-- Name: notice_purpose notice_purpose_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_purpose
    ADD CONSTRAINT notice_purpose_pkey PRIMARY KEY (notice_purpose_id);


--
-- Name: notice_template_language notice_template_language_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template_language
    ADD CONSTRAINT notice_template_language_once UNIQUE (template_id, language_code);


--
-- Name: notice_template_language notice_template_language_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template_language
    ADD CONSTRAINT notice_template_language_pkey PRIMARY KEY (template_language_id);


--
-- Name: notice_template notice_template_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template
    ADD CONSTRAINT notice_template_pkey PRIMARY KEY (template_id);


--
-- Name: notice_template_purpose notice_template_purpose_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template_purpose
    ADD CONSTRAINT notice_template_purpose_once UNIQUE (template_id, purpose_id);


--
-- Name: notice_template_purpose notice_template_purpose_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template_purpose
    ADD CONSTRAINT notice_template_purpose_pkey PRIMARY KEY (template_purpose_id);


--
-- Name: notice_template notice_template_template_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template
    ADD CONSTRAINT notice_template_template_code_key UNIQUE (template_code);


--
-- Name: notice_template notice_template_template_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template
    ADD CONSTRAINT notice_template_template_uuid_key UNIQUE (template_uuid);


--
-- Name: office office_office_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.office
    ADD CONSTRAINT office_office_code_key UNIQUE (office_code);


--
-- Name: office office_office_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.office
    ADD CONSTRAINT office_office_uuid_key UNIQUE (office_uuid);


--
-- Name: office office_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.office
    ADD CONSTRAINT office_pkey PRIMARY KEY (office_id);


--
-- Name: organisation_domain organisation_domain_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organisation_domain
    ADD CONSTRAINT organisation_domain_pkey PRIMARY KEY (domain);


--
-- Name: person_type_history person_type_history_history_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.person_type_history
    ADD CONSTRAINT person_type_history_history_uuid_key UNIQUE (history_uuid);


--
-- Name: person_type_history person_type_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.person_type_history
    ADD CONSTRAINT person_type_history_pkey PRIMARY KEY (history_id);


--
-- Name: portal_address portal_address_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.portal_address
    ADD CONSTRAINT portal_address_pkey PRIMARY KEY (address_id);


--
-- Name: processor processor_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processor
    ADD CONSTRAINT processor_pkey PRIMARY KEY (processor_id);


--
-- Name: processor processor_processor_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processor
    ADD CONSTRAINT processor_processor_uuid_key UNIQUE (processor_uuid);


--
-- Name: processor_respondent processor_respondent_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processor_respondent
    ADD CONSTRAINT processor_respondent_pkey PRIMARY KEY (respondent_id);


--
-- Name: processor_respondent processor_respondent_respondent_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processor_respondent
    ADD CONSTRAINT processor_respondent_respondent_uuid_key UNIQUE (respondent_uuid);


--
-- Name: project_approval project_approval_approval_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_approval
    ADD CONSTRAINT project_approval_approval_uuid_key UNIQUE (approval_uuid);


--
-- Name: project_approval project_approval_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_approval
    ADD CONSTRAINT project_approval_pkey PRIMARY KEY (approval_id);


--
-- Name: project project_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_pkey PRIMARY KEY (project_id);


--
-- Name: project_processor project_processor_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_processor
    ADD CONSTRAINT project_processor_pkey PRIMARY KEY (project_processor_id);


--
-- Name: project_processor project_processor_project_id_processor_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_processor
    ADD CONSTRAINT project_processor_project_id_processor_id_key UNIQUE (project_id, processor_id);


--
-- Name: project project_project_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_project_uuid_key UNIQUE (project_uuid);


--
-- Name: project_site project_site_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_site
    ADD CONSTRAINT project_site_pkey PRIMARY KEY (site_id);


--
-- Name: project_site project_site_site_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_site
    ADD CONSTRAINT project_site_site_uuid_key UNIQUE (site_uuid);


--
-- Name: project_status_history project_status_history_history_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_status_history
    ADD CONSTRAINT project_status_history_history_uuid_key UNIQUE (history_uuid);


--
-- Name: project_status_history project_status_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_status_history
    ADD CONSTRAINT project_status_history_pkey PRIMARY KEY (history_id);


--
-- Name: purpose purpose_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purpose
    ADD CONSTRAINT purpose_pkey PRIMARY KEY (purpose_id);


--
-- Name: purpose purpose_purpose_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purpose
    ADD CONSTRAINT purpose_purpose_code_key UNIQUE (purpose_code);


--
-- Name: purpose purpose_purpose_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purpose
    ADD CONSTRAINT purpose_purpose_uuid_key UNIQUE (purpose_uuid);


--
-- Name: report report_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report
    ADD CONSTRAINT report_pkey PRIMARY KEY (report_id);


--
-- Name: report report_report_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report
    ADD CONSTRAINT report_report_uuid_key UNIQUE (report_uuid);


--
-- Name: report_schedule report_schedule_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report_schedule
    ADD CONSTRAINT report_schedule_pkey PRIMARY KEY (schedule_id);


--
-- Name: report_schedule report_schedule_schedule_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report_schedule
    ADD CONSTRAINT report_schedule_schedule_uuid_key UNIQUE (schedule_uuid);


--
-- Name: restricted_country restricted_country_country_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.restricted_country
    ADD CONSTRAINT restricted_country_country_uuid_key UNIQUE (country_uuid);


--
-- Name: restricted_country restricted_country_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.restricted_country
    ADD CONSTRAINT restricted_country_pkey PRIMARY KEY (country_id);


--
-- Name: retention_action retention_action_action_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_action
    ADD CONSTRAINT retention_action_action_uuid_key UNIQUE (action_uuid);


--
-- Name: retention_action retention_action_link_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_action
    ADD CONSTRAINT retention_action_link_token_key UNIQUE (link_token);


--
-- Name: retention_action retention_action_one; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_action
    ADD CONSTRAINT retention_action_one UNIQUE NULLS NOT DISTINCT (review_id, kind, processor_id);


--
-- Name: retention_action retention_action_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_action
    ADD CONSTRAINT retention_action_pkey PRIMARY KEY (action_id);


--
-- Name: retention_review retention_review_one; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review
    ADD CONSTRAINT retention_review_one UNIQUE (kind, project_id, purpose_id, cohort);


--
-- Name: retention_review_person retention_review_person_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review_person
    ADD CONSTRAINT retention_review_person_once UNIQUE (kind, consent_id, purpose_id);


--
-- Name: retention_review_person retention_review_person_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review_person
    ADD CONSTRAINT retention_review_person_pkey PRIMARY KEY (member_id);


--
-- Name: retention_review retention_review_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review
    ADD CONSTRAINT retention_review_pkey PRIMARY KEY (review_id);


--
-- Name: retention_review retention_review_reference_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review
    ADD CONSTRAINT retention_review_reference_key UNIQUE (reference);


--
-- Name: retention_review retention_review_review_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review
    ADD CONSTRAINT retention_review_review_uuid_key UNIQUE (review_uuid);


--
-- Name: retention_setting retention_setting_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_setting
    ADD CONSTRAINT retention_setting_pkey PRIMARY KEY (setting_id);


--
-- Name: rights_item_execution rights_item_execution_execution_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_item_execution
    ADD CONSTRAINT rights_item_execution_execution_uuid_key UNIQUE (execution_uuid);


--
-- Name: rights_item_execution rights_item_execution_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_item_execution
    ADD CONSTRAINT rights_item_execution_pkey PRIMARY KEY (execution_id);


--
-- Name: rights_request_attachment rights_request_attachment_attachment_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_attachment
    ADD CONSTRAINT rights_request_attachment_attachment_uuid_key UNIQUE (attachment_uuid);


--
-- Name: rights_request_attachment rights_request_attachment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_attachment
    ADD CONSTRAINT rights_request_attachment_pkey PRIMARY KEY (attachment_id);


--
-- Name: rights_request_holder rights_request_holder_holder_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_holder
    ADD CONSTRAINT rights_request_holder_holder_uuid_key UNIQUE (holder_uuid);


--
-- Name: rights_request_holder rights_request_holder_link_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_holder
    ADD CONSTRAINT rights_request_holder_link_token_key UNIQUE (link_token);


--
-- Name: rights_request_holder rights_request_holder_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_holder
    ADD CONSTRAINT rights_request_holder_pkey PRIMARY KEY (holder_id);


--
-- Name: rights_request_item rights_request_item_item_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_item
    ADD CONSTRAINT rights_request_item_item_uuid_key UNIQUE (item_uuid);


--
-- Name: rights_request_item rights_request_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_item
    ADD CONSTRAINT rights_request_item_pkey PRIMARY KEY (item_id);


--
-- Name: rights_request_item rights_request_item_request_id_asset_consent_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_item
    ADD CONSTRAINT rights_request_item_request_id_asset_consent_id_key UNIQUE (request_id, asset_consent_id);


--
-- Name: rights_request rights_request_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_pkey PRIMARY KEY (request_id);


--
-- Name: rights_request rights_request_reference_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_reference_key UNIQUE (reference);


--
-- Name: rights_request rights_request_request_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_request_uuid_key UNIQUE (request_uuid);


--
-- Name: rights_response_file rights_response_file_file_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_response_file
    ADD CONSTRAINT rights_response_file_file_uuid_key UNIQUE (file_uuid);


--
-- Name: rights_response_file rights_response_file_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_response_file
    ADD CONSTRAINT rights_response_file_pkey PRIMARY KEY (file_id);


--
-- Name: rights_ticket_message rights_ticket_message_message_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_ticket_message
    ADD CONSTRAINT rights_ticket_message_message_uuid_key UNIQUE (message_uuid);


--
-- Name: rights_ticket_message rights_ticket_message_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_ticket_message
    ADD CONSTRAINT rights_ticket_message_pkey PRIMARY KEY (message_id);


--
-- Name: template_version_language template_version_language_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version_language
    ADD CONSTRAINT template_version_language_once UNIQUE (version_id, language_code);


--
-- Name: template_version_language template_version_language_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version_language
    ADD CONSTRAINT template_version_language_pkey PRIMARY KEY (version_language_id);


--
-- Name: template_version template_version_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version
    ADD CONSTRAINT template_version_once UNIQUE (template_id, version);


--
-- Name: template_version template_version_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version
    ADD CONSTRAINT template_version_pkey PRIMARY KEY (version_id);


--
-- Name: template_version_purpose template_version_purpose_once; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version_purpose
    ADD CONSTRAINT template_version_purpose_once UNIQUE (version_id, purpose_id);


--
-- Name: template_version_purpose template_version_purpose_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version_purpose
    ADD CONSTRAINT template_version_purpose_pkey PRIMARY KEY (version_purpose_id);


--
-- Name: template_version template_version_version_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version
    ADD CONSTRAINT template_version_version_uuid_key UNIQUE (version_uuid);


--
-- Name: auth_user_email_hash_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX auth_user_email_hash_key ON public.auth_user USING btree (email_hash);


--
-- Name: auth_user_mobile_hash_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX auth_user_mobile_hash_key ON public.auth_user USING btree (mobile_hash);


--
-- Name: auth_user_organization_id_hash_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX auth_user_organization_id_hash_key ON public.auth_user USING btree (organization_id_hash);


--
-- Name: auth_user_secondary_email_hash_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX auth_user_secondary_email_hash_key ON public.auth_user USING btree (secondary_email_hash);


--
-- Name: auth_user_username_hash_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX auth_user_username_hash_key ON public.auth_user USING btree (username_hash);


--
-- Name: breach_temporary_access_open; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX breach_temporary_access_open ON public.breach_temporary_access USING btree (breach_id, user_id) WHERE (ended_at IS NULL);


--
-- Name: category_processor_live; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX category_processor_live ON public.category_processor USING btree (category_id, processor_id) WHERE (removed_at IS NULL);


--
-- Name: idx_approval_project; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_approval_project ON public.project_approval USING btree (project_id, uploaded_at DESC);


--
-- Name: idx_artefact_supersedes; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_artefact_supersedes ON public.consent_artefact USING btree (supersedes_consent_id);


--
-- Name: idx_artefact_user_notice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_artefact_user_notice ON public.consent_artefact USING btree (auth_user_id, notice_id, affirmative_action_at DESC);


--
-- Name: idx_asset_collection; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_asset_collection ON public.data_asset USING btree (collection_id);


--
-- Name: idx_asset_consent_asset; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_asset_consent_asset ON public.asset_consent USING btree (asset_id);


--
-- Name: idx_asset_consent_consent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_asset_consent_consent ON public.asset_consent USING btree (consent_id);


--
-- Name: idx_asset_unmapped; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_asset_unmapped ON public.data_asset USING btree (collection_id) WHERE has_unmapped_subjects;


--
-- Name: idx_audit_actor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_actor ON public.audit_log USING btree (actor_user_id, occurred_at DESC);


--
-- Name: idx_audit_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_entity ON public.audit_log USING btree (entity_type, entity_id);


--
-- Name: idx_audit_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_event ON public.audit_log USING btree (event_type, occurred_at DESC);


--
-- Name: idx_audit_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_subject ON public.audit_log USING btree (subject_user_id, occurred_at DESC);


--
-- Name: idx_auth_user_full_name_ngrams; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_auth_user_full_name_ngrams ON public.auth_user USING gin (full_name_ngrams);


--
-- Name: idx_auth_user_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_auth_user_office ON public.auth_user USING btree (office_id) WHERE (office_id IS NOT NULL);


--
-- Name: idx_batch_project; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_batch_project ON public.import_batch USING btree (project_id, received_at DESC);


--
-- Name: idx_batch_source; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_batch_source ON public.import_batch USING btree (source_id, received_at DESC);


--
-- Name: idx_breach_affected_person; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_affected_person ON public.breach_affected USING btree (auth_user_id);


--
-- Name: idx_breach_affected_revision; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_affected_revision ON public.breach_affected USING btree (revision_id);


--
-- Name: idx_breach_attachment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_attachment ON public.breach_attachment USING btree (breach_id, attachment_id);


--
-- Name: idx_breach_attachment_report; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_attachment_report ON public.breach_attachment USING btree (report_id) WHERE (report_id IS NOT NULL);


--
-- Name: idx_breach_board_recipient_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_board_recipient_event ON public.breach_board_recipient_event USING btree (recipient_id, event_id);


--
-- Name: idx_breach_contact; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_contact ON public.breach_contact USING btree (breach_id, contact_id);


--
-- Name: idx_breach_determination; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_determination ON public.breach_determination USING btree (breach_id, determination_id);


--
-- Name: idx_breach_notice_delivery_contact; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_notice_delivery_contact ON public.breach_notice_delivery USING btree (contact_id) WHERE (contact_id IS NOT NULL);


--
-- Name: idx_breach_notice_delivery_person; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_notice_delivery_person ON public.breach_notice_delivery USING btree (auth_user_id);


--
-- Name: idx_breach_obligation_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_obligation_event ON public.breach_obligation_event USING btree (obligation_id, event_id);


--
-- Name: idx_breach_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_office ON public.breach USING btree (office_id);


--
-- Name: idx_breach_report_delivery; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_report_delivery ON public.breach_report_delivery USING btree (report_id, recipient_id);


--
-- Name: idx_breach_status_history; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_status_history ON public.breach_status_history USING btree (breach_id, history_id);


--
-- Name: idx_breach_temporary_access_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_temporary_access_user ON public.breach_temporary_access USING btree (user_id);


--
-- Name: idx_breach_ticket_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_ticket_event ON public.breach_ticket_event USING btree (ticket_id, event_id);


--
-- Name: idx_breach_ticket_holder; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_ticket_holder ON public.breach_ticket USING btree (holder_user_id);


--
-- Name: idx_breach_ticket_message; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_ticket_message ON public.breach_ticket_message USING btree (ticket_id, message_id);


--
-- Name: idx_breach_upload; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_breach_upload ON public.breach_upload USING btree (breach_id, upload_id);


--
-- Name: idx_category_processor_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_category_processor_category ON public.category_processor USING btree (category_id);


--
-- Name: idx_collection_batch; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_collection_batch ON public.collection USING btree (batch_id);


--
-- Name: idx_collection_owner_processor_processor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_collection_owner_processor_processor ON public.collection_owner_processor USING btree (processor_id);


--
-- Name: idx_collection_project; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_collection_project ON public.collection USING btree (project_id, collected_on DESC);


--
-- Name: idx_consent_link_change_link; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_consent_link_change_link ON public.consent_link_change USING btree (link_id, changed_at);


--
-- Name: idx_consent_link_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_consent_link_office ON public.consent_link USING btree (office_id);


--
-- Name: idx_datavault_check_asset_check; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datavault_check_asset_check ON public.datavault_check_asset USING btree (check_id, "position");


--
-- Name: idx_datavault_check_request; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datavault_check_request ON public.datavault_check USING btree (request_id, check_id DESC);


--
-- Name: idx_datavault_consent_change_chain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datavault_consent_change_chain ON public.datavault_consent_change USING btree (chain_root_id, change_id DESC);


--
-- Name: idx_datavault_consent_change_due; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datavault_consent_change_due ON public.datavault_consent_change USING btree (next_attempt_at) WHERE ((delivered_at IS NULL) AND (superseded_at IS NULL));


--
-- Name: idx_datavault_erasure_asset; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datavault_erasure_asset ON public.datavault_erasure_asset USING btree (erasure_id, "position");


--
-- Name: idx_datavault_erasure_request; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datavault_erasure_request ON public.datavault_erasure USING btree (request_id, erasure_id DESC);


--
-- Name: idx_delegation_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delegation_active ON public.delegation USING btree (delegate_user_id, delegator_user_id) WHERE (revoked_at IS NULL);


--
-- Name: idx_delegation_by_delegator; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delegation_by_delegator ON public.delegation USING btree (delegator_user_id);


--
-- Name: idx_export_line_destination; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_export_line_destination ON public.export_line USING btree (destination_processor_id);


--
-- Name: idx_export_line_export; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_export_line_export ON public.export_line USING btree (export_id);


--
-- Name: idx_export_line_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_export_line_user ON public.export_line USING btree (auth_user_id);


--
-- Name: idx_export_log_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_export_log_office ON public.export_log USING btree (office_id);


--
-- Name: idx_export_project; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_export_project ON public.export_log USING btree (project_id, exported_at DESC);


--
-- Name: idx_grant_consent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_grant_consent ON public.consent_purpose_grant USING btree (consent_id);


--
-- Name: idx_grant_purpose; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_grant_purpose ON public.consent_purpose_grant USING btree (purpose_id) WHERE granted;


--
-- Name: idx_hr_category_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hr_category_office ON public.hr_category USING btree (office_id);


--
-- Name: idx_hr_poc_category_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hr_poc_category_category ON public.hr_poc_category USING btree (category_id);


--
-- Name: idx_incident_report_acknowledgement; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_incident_report_acknowledgement ON public.incident_report_acknowledgement USING btree (report_id, acknowledgement_id);


--
-- Name: idx_incident_report_reporter_email_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_incident_report_reporter_email_hash ON public.incident_report USING btree (reporter_email_hash) WHERE (dismissed_at IS NOT NULL);


--
-- Name: idx_incident_report_waiting; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_incident_report_waiting ON public.incident_report USING btree (received_at) WHERE ((claimed_at IS NULL) AND (dismissed_at IS NULL));


--
-- Name: idx_item_execution_item; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_item_execution_item ON public.rights_item_execution USING btree (item_id, store, execution_id);


--
-- Name: idx_legal_hold_asset; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_legal_hold_asset ON public.legal_hold USING btree (asset_id) WHERE (released_at IS NULL);


--
-- Name: idx_legal_hold_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_legal_hold_office ON public.legal_hold USING btree (office_id);


--
-- Name: idx_legal_hold_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_legal_hold_subject ON public.legal_hold USING btree (subject_user_id) WHERE (released_at IS NULL);


--
-- Name: idx_link_notice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_link_notice ON public.consent_link USING btree (notice_id);


--
-- Name: idx_link_site; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_link_site ON public.consent_link USING btree (site_id) WHERE (status = 'active'::public.link_status);


--
-- Name: idx_message_copy_key; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_message_copy_key ON public.message_copy USING btree (key);


--
-- Name: idx_nomination_nominee_email_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nomination_nominee_email_hash ON public.nomination USING btree (nominee_email_hash);


--
-- Name: idx_nomination_nominee_mobile_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nomination_nominee_mobile_hash ON public.nomination USING btree (nominee_mobile_hash);


--
-- Name: idx_nomination_nominee_name_ngrams; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nomination_nominee_name_ngrams ON public.nomination USING gin (nominee_name_ngrams);


--
-- Name: idx_nomination_principal; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nomination_principal ON public.nomination USING btree (principal_user_id);


--
-- Name: idx_notice_lang_notice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notice_lang_notice ON public.notice_language USING btree (notice_id);


--
-- Name: idx_notice_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notice_office ON public.notice USING btree (office_id);


--
-- Name: idx_notice_project; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notice_project ON public.notice USING btree (project_id, version DESC);


--
-- Name: idx_notice_purpose_notice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notice_purpose_notice ON public.notice_purpose USING btree (notice_id, display_order);


--
-- Name: idx_notice_template; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notice_template ON public.notice USING btree (template_id) WHERE (template_id IS NOT NULL);


--
-- Name: idx_notice_template_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notice_template_category ON public.notice_template USING btree (category_id) WHERE (category_id IS NOT NULL);


--
-- Name: idx_notice_template_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notice_template_office ON public.notice_template USING btree (office_id);


--
-- Name: idx_notice_template_version; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notice_template_version ON public.notice USING btree (template_version_id) WHERE (template_version_id IS NOT NULL);


--
-- Name: idx_processor_respondent_live; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_processor_respondent_live ON public.processor_respondent USING btree (processor_id) WHERE (removed_at IS NULL);


--
-- Name: idx_project_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_project_category ON public.project USING btree (category_id) WHERE (category_id IS NOT NULL);


--
-- Name: idx_project_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_project_created_by ON public.project USING btree (created_by, created_at DESC);


--
-- Name: idx_project_dco; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_project_dco ON public.project USING btree (dco_user_id, created_at DESC);


--
-- Name: idx_project_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_project_office ON public.project USING btree (office_id);


--
-- Name: idx_project_processor_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_project_processor_pending ON public.project_processor USING btree (project_id) WHERE (status = 'pending'::public.processor_request_status);


--
-- Name: idx_project_processor_processor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_project_processor_processor ON public.project_processor USING btree (processor_id);


--
-- Name: idx_project_processor_project; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_project_processor_project ON public.project_processor USING btree (project_id);


--
-- Name: idx_project_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_project_status ON public.project USING btree (project_status, created_at DESC);


--
-- Name: idx_project_template_version; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_project_template_version ON public.project USING btree (template_version_id) WHERE (template_version_id IS NOT NULL);


--
-- Name: idx_ptype_hist_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ptype_hist_user ON public.person_type_history USING btree (auth_user_id, changed_at DESC);


--
-- Name: idx_purpose_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_purpose_office ON public.purpose USING btree (office_id);


--
-- Name: idx_report_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_report_created ON public.report USING btree (created_at DESC);


--
-- Name: idx_report_kind; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_report_kind ON public.report USING btree (kind, created_at DESC);


--
-- Name: idx_report_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_report_office ON public.report USING btree (office_id);


--
-- Name: idx_report_schedule_due; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_report_schedule_due ON public.report_schedule USING btree (next_run_at) WHERE active;


--
-- Name: idx_report_schedule_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_report_schedule_office ON public.report_schedule USING btree (office_id);


--
-- Name: idx_retention_action_review; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_retention_action_review ON public.retention_action USING btree (review_id);


--
-- Name: idx_retention_action_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_retention_action_user ON public.retention_action USING btree (user_id, status);


--
-- Name: idx_retention_review_person_review; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_retention_review_person_review ON public.retention_review_person USING btree (review_id, state);


--
-- Name: idx_retention_review_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_retention_review_status ON public.retention_review USING btree (status, cohort);


--
-- Name: idx_rights_holder_request; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rights_holder_request ON public.rights_request_holder USING btree (request_id);


--
-- Name: idx_rights_holder_responder; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rights_holder_responder ON public.rights_request_holder USING btree (responder_user_id) WHERE (responder_user_id IS NOT NULL);


--
-- Name: idx_rights_item_floor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rights_item_floor ON public.rights_request_item USING btree (retain_until) WHERE ((decision = 'retain'::public.rights_scope_decision) AND (floor_passed_at IS NULL));


--
-- Name: idx_rights_item_request; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rights_item_request ON public.rights_request_item USING btree (request_id);


--
-- Name: idx_rights_request_attachment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rights_request_attachment ON public.rights_request_attachment USING btree (request_id, attachment_id);


--
-- Name: idx_rights_request_contact_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rights_request_contact_hash ON public.rights_request USING btree (submitted_contact_hash);


--
-- Name: idx_rights_request_linked; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rights_request_linked ON public.rights_request USING btree (linked_request_id);


--
-- Name: idx_rights_request_office; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rights_request_office ON public.rights_request USING btree (office_id);


--
-- Name: idx_rights_request_status_due; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rights_request_status_due ON public.rights_request USING btree (status, due_at);


--
-- Name: idx_rights_request_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rights_request_subject ON public.rights_request USING btree (subject_user_id);


--
-- Name: idx_rights_request_submitted_name_ngrams; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rights_request_submitted_name_ngrams ON public.rights_request USING gin (submitted_name_ngrams);


--
-- Name: idx_site_dco_override; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_site_dco_override ON public.project_site USING btree (dco_override_user_id) WHERE (dco_override_user_id IS NOT NULL);


--
-- Name: idx_site_project; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_site_project ON public.project_site USING btree (project_id) WHERE (status = 'active'::public.record_status);


--
-- Name: idx_site_source; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_site_source ON public.project_site USING btree (source_id) WHERE (source_id IS NOT NULL);


--
-- Name: idx_source_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_source_owner ON public.data_source USING btree (owner_user_id) WHERE (owner_user_id IS NOT NULL);


--
-- Name: idx_status_hist_project; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_status_hist_project ON public.project_status_history USING btree (project_id, occurred_at DESC);


--
-- Name: idx_template_version_template; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_template_version_template ON public.template_version USING btree (template_id);


--
-- Name: idx_ticket_message_holder; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ticket_message_holder ON public.rights_ticket_message USING btree (holder_id, message_id);


--
-- Name: idx_user_role_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_role_status ON public.auth_user USING btree (role, status);


--
-- Name: idx_user_via_link; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_via_link ON public.auth_user USING btree (registered_via_link_id);


--
-- Name: nomination_nominee_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX nomination_nominee_user_id_idx ON public.nomination USING btree (nominee_user_id) WHERE (nominee_user_id IS NOT NULL);


--
-- Name: rights_holder_one_per_project; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX rights_holder_one_per_project ON public.rights_request_holder USING btree (request_id, project_id) WHERE (project_id IS NOT NULL);


--
-- Name: rights_request_consent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rights_request_consent_idx ON public.rights_request USING btree (consent_id) WHERE (consent_id IS NOT NULL);


--
-- Name: rights_response_file_request_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rights_response_file_request_idx ON public.rights_response_file USING btree (request_id);


--
-- Name: rights_temporary_access_open; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX rights_temporary_access_open ON public.breach_temporary_access USING btree (holder_id, user_id) WHERE ((ended_at IS NULL) AND (holder_id IS NOT NULL));


--
-- Name: uq_artefact_one_root_per_notice; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_artefact_one_root_per_notice ON public.consent_artefact USING btree (auth_user_id, notice_id) WHERE (supersedes_consent_id IS NULL);


--
-- Name: uq_artefact_supersedes_once; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_artefact_supersedes_once ON public.consent_artefact USING btree (supersedes_consent_id) WHERE (supersedes_consent_id IS NOT NULL);


--
-- Name: uq_breach_board_recipient_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_breach_board_recipient_active ON public.breach_board_recipient USING btree (email_hash) WHERE ((removed_at IS NULL) AND (NOT one_off));


--
-- Name: uq_breach_escalation_recipient_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_breach_escalation_recipient_active ON public.breach_escalation_recipient USING btree (email_hash) WHERE (removed_at IS NULL);


--
-- Name: uq_breach_notice_one_draft; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_breach_notice_one_draft ON public.breach_notice USING btree (breach_id) WHERE (approved_at IS NULL);


--
-- Name: uq_breach_report_one_draft; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_breach_report_one_draft ON public.breach_report USING btree (breach_id, kind) WHERE (finalised_at IS NULL);


--
-- Name: uq_delegation_live; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_delegation_live ON public.delegation USING btree (delegator_user_id, delegate_user_id) WHERE ((revoked_at IS NULL) AND (ends_at IS NULL));


--
-- Name: uq_nomination_live; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_nomination_live ON public.nomination USING btree (principal_user_id) WHERE (status = ANY (ARRAY['pending'::public.nomination_status, 'active'::public.nomination_status]));


--
-- Name: uq_notice_one_published_per_project; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_notice_one_published_per_project ON public.notice USING btree (project_id) WHERE (status = 'published'::public.notice_status);


--
-- Name: INDEX uq_notice_one_published_per_project; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON INDEX public.uq_notice_one_published_per_project IS 'A project collects under one notice at a time; publishing supersedes the rest.';


--
-- Name: uq_processor_respondent_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_processor_respondent_user ON public.processor_respondent USING btree (processor_id, user_id) WHERE ((user_id IS NOT NULL) AND (removed_at IS NULL));


--
-- Name: uq_restricted_country_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_restricted_country_active ON public.restricted_country USING btree (country_code) WHERE (lifted_at IS NULL);


--
-- Name: uq_rights_holder_processor; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_rights_holder_processor ON public.rights_request_holder USING btree (request_id, processor_id) WHERE (processor_id IS NOT NULL);


--
-- Name: project trg_activity_version_coherent; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_activity_version_coherent BEFORE INSERT OR UPDATE OF template_version_id, category_id ON public.project FOR EACH ROW EXECUTE FUNCTION public.cmp_activity_version_coherent();


--
-- Name: project_approval trg_approval_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_approval_append_only BEFORE DELETE OR UPDATE ON public.project_approval FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: audit_log trg_audit_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_append_only BEFORE DELETE OR UPDATE ON public.audit_log FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: audit_log trg_audit_chain; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_chain BEFORE INSERT ON public.audit_log FOR EACH ROW EXECUTE FUNCTION public.cmp_audit_chain();


--
-- Name: auth_user trg_auth_user_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_auth_user_touch BEFORE UPDATE ON public.auth_user FOR EACH ROW EXECUTE FUNCTION public.cmp_touch_updated_at();


--
-- Name: breach_affected trg_breach_affected_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_affected_append_only BEFORE DELETE OR UPDATE ON public.breach_affected FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_affected_revision trg_breach_affected_revision_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_affected_revision_append_only BEFORE DELETE OR UPDATE ON public.breach_affected_revision FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_assessment trg_breach_assessment_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_assessment_append_only BEFORE DELETE OR UPDATE ON public.breach_assessment FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_attachment trg_breach_attachment_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_attachment_append_only BEFORE DELETE OR UPDATE ON public.breach_attachment FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_board_recipient_event trg_breach_board_recipient_event_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_board_recipient_event_append_only BEFORE DELETE OR UPDATE ON public.breach_board_recipient_event FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_board_recipient trg_breach_board_recipient_read_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_board_recipient_read_only BEFORE DELETE OR UPDATE ON public.breach_board_recipient FOR EACH ROW EXECUTE FUNCTION public.cmp_breach_board_recipient_read_only();


--
-- Name: breach_contact trg_breach_contact_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_contact_append_only BEFORE DELETE OR UPDATE ON public.breach_contact FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_determination trg_breach_determination_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_determination_append_only BEFORE DELETE OR UPDATE ON public.breach_determination FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_notice_delivery trg_breach_notice_delivery_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_notice_delivery_append_only BEFORE DELETE OR UPDATE ON public.breach_notice_delivery FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_notice trg_breach_notice_frozen; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_notice_frozen BEFORE DELETE OR UPDATE ON public.breach_notice FOR EACH ROW EXECUTE FUNCTION public.cmp_breach_notice_frozen();


--
-- Name: breach_obligation trg_breach_obligation_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_obligation_append_only BEFORE DELETE OR UPDATE ON public.breach_obligation FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_obligation_event trg_breach_obligation_event_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_obligation_event_append_only BEFORE DELETE OR UPDATE ON public.breach_obligation_event FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_obligation_event trg_breach_obligation_event_cites_determination; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_obligation_event_cites_determination BEFORE INSERT ON public.breach_obligation_event FOR EACH ROW EXECUTE FUNCTION public.cmp_breach_obligation_event_cites_determination();


--
-- Name: breach trg_breach_office_moves; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_office_moves BEFORE UPDATE OF office_id ON public.breach FOR EACH ROW EXECUTE FUNCTION public.cmp_breach_office_moves();


--
-- Name: breach_obligation_event trg_breach_org_board_reported_to; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_org_board_reported_to BEFORE INSERT ON public.breach_obligation_event FOR EACH ROW EXECUTE FUNCTION public.cmp_breach_org_board_reported_to();


--
-- Name: breach_recording trg_breach_recording_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_recording_append_only BEFORE DELETE OR UPDATE ON public.breach_recording FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_report_addressee trg_breach_report_addressee_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_report_addressee_append_only BEFORE DELETE OR UPDATE ON public.breach_report_addressee FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_report_addressee trg_breach_report_addressee_no_late_names; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_report_addressee_no_late_names BEFORE INSERT ON public.breach_report_addressee FOR EACH ROW EXECUTE FUNCTION public.cmp_breach_report_addressee_no_late_names();


--
-- Name: breach_report_delivery trg_breach_report_delivery_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_report_delivery_append_only BEFORE DELETE OR UPDATE ON public.breach_report_delivery FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_report trg_breach_report_frozen; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_report_frozen BEFORE DELETE OR UPDATE ON public.breach_report FOR EACH ROW EXECUTE FUNCTION public.cmp_breach_report_frozen();


--
-- Name: breach_report_section trg_breach_report_section_frozen; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_report_section_frozen BEFORE DELETE OR UPDATE ON public.breach_report_section FOR EACH ROW EXECUTE FUNCTION public.cmp_breach_report_section_frozen();


--
-- Name: breach_report_section trg_breach_report_section_no_late_words; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_report_section_no_late_words BEFORE INSERT ON public.breach_report_section FOR EACH ROW EXECUTE FUNCTION public.cmp_breach_report_section_no_late_words();


--
-- Name: breach_status_history trg_breach_status_history_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_status_history_append_only BEFORE DELETE OR UPDATE ON public.breach_status_history FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach trg_breach_status_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_status_only BEFORE DELETE OR UPDATE ON public.breach FOR EACH ROW EXECUTE FUNCTION public.cmp_breach_status_only();


--
-- Name: breach_temporary_access trg_breach_temporary_access_end_once; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_temporary_access_end_once BEFORE DELETE OR UPDATE ON public.breach_temporary_access FOR EACH ROW EXECUTE FUNCTION public.cmp_breach_temporary_access_end_once();


--
-- Name: breach_ticket_event trg_breach_ticket_event_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_ticket_event_append_only BEFORE DELETE OR UPDATE ON public.breach_ticket_event FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_ticket_message trg_breach_ticket_message_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_ticket_message_append_only BEFORE DELETE OR UPDATE ON public.breach_ticket_message FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: breach_ticket trg_breach_ticket_read_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_ticket_read_only BEFORE DELETE OR UPDATE ON public.breach_ticket FOR EACH ROW EXECUTE FUNCTION public.cmp_breach_ticket_read_only();


--
-- Name: breach_upload trg_breach_upload_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_breach_upload_append_only BEFORE DELETE OR UPDATE ON public.breach_upload FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: consent_artefact trg_consent_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_consent_append_only BEFORE DELETE OR UPDATE ON public.consent_artefact FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: consent_artefact trg_consent_coherent; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_consent_coherent BEFORE INSERT ON public.consent_artefact FOR EACH ROW EXECUTE FUNCTION public.cmp_consent_coherent();


--
-- Name: consent_link trg_consent_link_office_fixed; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_consent_link_office_fixed BEFORE UPDATE OF office_id ON public.consent_link FOR EACH ROW EXECUTE FUNCTION public.cmp_office_is_fixed();


--
-- Name: consent_link trg_consent_link_office_from_parent; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_consent_link_office_from_parent BEFORE INSERT ON public.consent_link FOR EACH ROW EXECUTE FUNCTION public.cmp_office_from_parent('notice', 'notice_id', 'notice_id');


--
-- Name: auth_user trg_contact_belongs_to_one_person; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_contact_belongs_to_one_person BEFORE INSERT OR UPDATE OF email_hash, secondary_email_hash ON public.auth_user FOR EACH ROW EXECUTE FUNCTION public.cmp_contact_belongs_to_one_person();


--
-- Name: export_line trg_export_line_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_export_line_append_only BEFORE DELETE OR UPDATE ON public.export_line FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: export_log trg_export_log_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_export_log_append_only BEFORE DELETE OR UPDATE ON public.export_log FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: export_log trg_export_log_office_fixed; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_export_log_office_fixed BEFORE UPDATE OF office_id ON public.export_log FOR EACH ROW EXECUTE FUNCTION public.cmp_office_is_fixed();


--
-- Name: export_log trg_export_log_office_from_parent; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_export_log_office_from_parent BEFORE INSERT ON public.export_log FOR EACH ROW EXECUTE FUNCTION public.cmp_office_from_parent('project', 'project_id', 'project_id');


--
-- Name: consent_purpose_grant trg_grant_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_grant_append_only BEFORE DELETE OR UPDATE ON public.consent_purpose_grant FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: consent_purpose_grant trg_grant_in_notice; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_grant_in_notice BEFORE INSERT ON public.consent_purpose_grant FOR EACH ROW EXECUTE FUNCTION public.cmp_grant_in_notice();


--
-- Name: hr_category trg_hr_category_office_fixed; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_hr_category_office_fixed BEFORE UPDATE OF office_id ON public.hr_category FOR EACH ROW EXECUTE FUNCTION public.cmp_office_is_fixed();


--
-- Name: hr_category trg_hr_category_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_hr_category_touch BEFORE UPDATE ON public.hr_category FOR EACH ROW EXECUTE FUNCTION public.cmp_touch_updated_at();


--
-- Name: notice_purpose trg_hr_notice_purposes_in_version; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_hr_notice_purposes_in_version BEFORE INSERT ON public.notice_purpose FOR EACH ROW EXECUTE FUNCTION public.cmp_hr_notice_purposes_in_version();


--
-- Name: notice_template trg_hr_template_has_category; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_hr_template_has_category BEFORE INSERT OR UPDATE OF category_id, office_id ON public.notice_template FOR EACH ROW EXECUTE FUNCTION public.cmp_template_category_fits();


--
-- Name: incident_report_acknowledgement trg_incident_report_acknowledgement_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_incident_report_acknowledgement_append_only BEFORE DELETE OR UPDATE ON public.incident_report_acknowledgement FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: incident_report_escalation trg_incident_report_escalation_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_incident_report_escalation_append_only BEFORE DELETE OR UPDATE ON public.incident_report_escalation FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: incident_report trg_incident_report_outcome_once; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_incident_report_outcome_once BEFORE DELETE OR UPDATE ON public.incident_report FOR EACH ROW EXECUTE FUNCTION public.cmp_incident_report_outcome_once();


--
-- Name: rights_item_execution trg_item_execution_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_item_execution_append_only BEFORE DELETE OR UPDATE ON public.rights_item_execution FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: legal_hold trg_legal_hold_office_fixed; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_legal_hold_office_fixed BEFORE UPDATE OF office_id ON public.legal_hold FOR EACH ROW EXECUTE FUNCTION public.cmp_office_is_fixed();


--
-- Name: legal_hold trg_legal_hold_release_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_legal_hold_release_only BEFORE DELETE OR UPDATE ON public.legal_hold FOR EACH ROW EXECUTE FUNCTION public.cmp_legal_hold_release_only();


--
-- Name: consent_link trg_link_coherent; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_link_coherent BEFORE INSERT ON public.consent_link FOR EACH ROW EXECUTE FUNCTION public.cmp_link_coherent();


--
-- Name: consent_link trg_link_use_count_guard; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_link_use_count_guard BEFORE UPDATE ON public.consent_link FOR EACH ROW EXECUTE FUNCTION public.cmp_link_use_count_guard();


--
-- Name: nomination trg_nominee_needs_mobile; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_nominee_needs_mobile BEFORE INSERT ON public.nomination FOR EACH ROW EXECUTE FUNCTION public.cmp_nominee_needs_mobile();


--
-- Name: notice trg_notice_freeze; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notice_freeze BEFORE UPDATE ON public.notice FOR EACH ROW EXECUTE FUNCTION public.cmp_notice_freeze();


--
-- Name: notice_language trg_notice_language_freeze; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notice_language_freeze BEFORE UPDATE ON public.notice_language FOR EACH ROW EXECUTE FUNCTION public.cmp_notice_language_freeze();


--
-- Name: notice_language trg_notice_language_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notice_language_touch BEFORE UPDATE ON public.notice_language FOR EACH ROW EXECUTE FUNCTION public.cmp_touch_updated_at();


--
-- Name: notice trg_notice_office_fixed; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notice_office_fixed BEFORE UPDATE OF office_id ON public.notice FOR EACH ROW EXECUTE FUNCTION public.cmp_office_is_fixed();


--
-- Name: notice trg_notice_office_from_parent; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notice_office_from_parent BEFORE INSERT ON public.notice FOR EACH ROW EXECUTE FUNCTION public.cmp_office_from_parent('project', 'project_id', 'project_id');


--
-- Name: notice_purpose trg_notice_purpose_freeze; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notice_purpose_freeze BEFORE INSERT OR DELETE OR UPDATE ON public.notice_purpose FOR EACH ROW EXECUTE FUNCTION public.cmp_notice_purpose_freeze();


--
-- Name: notice_template trg_notice_template_office_fixed; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notice_template_office_fixed BEFORE UPDATE OF office_id ON public.notice_template FOR EACH ROW EXECUTE FUNCTION public.cmp_office_is_fixed();


--
-- Name: notice trg_notice_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notice_touch BEFORE UPDATE ON public.notice FOR EACH ROW EXECUTE FUNCTION public.cmp_touch_updated_at();


--
-- Name: person_type_history trg_person_type_history_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_person_type_history_append_only BEFORE DELETE OR UPDATE ON public.person_type_history FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: project_status_history trg_project_history_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_project_history_append_only BEFORE DELETE OR UPDATE ON public.project_status_history FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: project trg_project_office_fixed; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_project_office_fixed BEFORE UPDATE OF office_id ON public.project FOR EACH ROW EXECUTE FUNCTION public.cmp_office_is_fixed();


--
-- Name: project trg_project_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_project_touch BEFORE UPDATE ON public.project FOR EACH ROW EXECUTE FUNCTION public.cmp_touch_updated_at();


--
-- Name: purpose trg_purpose_office_fixed; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_purpose_office_fixed BEFORE UPDATE OF office_id ON public.purpose FOR EACH ROW EXECUTE FUNCTION public.cmp_office_is_fixed();


--
-- Name: purpose trg_purpose_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_purpose_touch BEFORE UPDATE ON public.purpose FOR EACH ROW EXECUTE FUNCTION public.cmp_touch_updated_at();


--
-- Name: restricted_country trg_restricted_country_lift_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_restricted_country_lift_only BEFORE DELETE OR UPDATE ON public.restricted_country FOR EACH ROW EXECUTE FUNCTION public.cmp_restricted_country_lift_only();


--
-- Name: rights_request_attachment trg_rights_request_attachment_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_rights_request_attachment_append_only BEFORE DELETE OR UPDATE ON public.rights_request_attachment FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: rights_request trg_rights_request_office_moves; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_rights_request_office_moves BEFORE UPDATE OF office_id ON public.rights_request FOR EACH ROW EXECUTE FUNCTION public.cmp_rights_request_office_moves();


--
-- Name: project_site trg_site_owner; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_site_owner AFTER INSERT OR DELETE OR UPDATE OF source_id, dco_override_user_id, status, project_id ON public.project_site FOR EACH ROW EXECUTE FUNCTION public.cmp_site_owner_changed();


--
-- Name: data_source trg_source_owner; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_source_owner AFTER UPDATE OF owner_user_id ON public.data_source FOR EACH ROW EXECUTE FUNCTION public.cmp_source_owner_changed();


--
-- Name: auth_user trg_subject_needs_mobile; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_subject_needs_mobile BEFORE INSERT ON public.auth_user FOR EACH ROW EXECUTE FUNCTION public.cmp_subject_needs_mobile();


--
-- Name: template_version trg_template_version_freeze; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_template_version_freeze BEFORE UPDATE ON public.template_version FOR EACH ROW EXECUTE FUNCTION public.cmp_template_version_freeze();


--
-- Name: template_version_language trg_template_version_language_freeze; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_template_version_language_freeze BEFORE INSERT OR DELETE OR UPDATE ON public.template_version_language FOR EACH ROW EXECUTE FUNCTION public.cmp_template_version_part_freeze();


--
-- Name: template_version trg_template_version_of_category; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_template_version_of_category BEFORE INSERT ON public.template_version FOR EACH ROW EXECUTE FUNCTION public.cmp_template_version_of_category();


--
-- Name: template_version_purpose trg_template_version_purpose_freeze; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_template_version_purpose_freeze BEFORE INSERT OR DELETE OR UPDATE ON public.template_version_purpose FOR EACH ROW EXECUTE FUNCTION public.cmp_template_version_part_freeze();


--
-- Name: template_version trg_template_version_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_template_version_touch BEFORE UPDATE ON public.template_version FOR EACH ROW EXECUTE FUNCTION public.cmp_touch_updated_at();


--
-- Name: rights_ticket_message trg_ticket_message_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_ticket_message_append_only BEFORE DELETE OR UPDATE ON public.rights_ticket_message FOR EACH STATEMENT EXECUTE FUNCTION public.cmp_append_only();


--
-- Name: analytics_setting analytics_setting_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.analytics_setting
    ADD CONSTRAINT analytics_setting_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.auth_user(id);


--
-- Name: analytics_target analytics_target_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.analytics_target
    ADD CONSTRAINT analytics_target_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.auth_user(id);


--
-- Name: asset_consent asset_consent_asset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_consent
    ADD CONSTRAINT asset_consent_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.data_asset(asset_id);


--
-- Name: asset_consent asset_consent_consent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asset_consent
    ADD CONSTRAINT asset_consent_consent_id_fkey FOREIGN KEY (consent_id) REFERENCES public.consent_artefact(consent_id);


--
-- Name: audit_log audit_log_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.auth_user(id);


--
-- Name: audit_log audit_log_subject_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_subject_user_id_fkey FOREIGN KEY (subject_user_id) REFERENCES public.auth_user(id);


--
-- Name: auth_user auth_user_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_user
    ADD CONSTRAINT auth_user_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: breach_affected breach_affected_auth_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected
    ADD CONSTRAINT breach_affected_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES public.auth_user(id);


--
-- Name: breach_affected breach_affected_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected
    ADD CONSTRAINT breach_affected_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_affected_revision breach_affected_revision_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected_revision
    ADD CONSTRAINT breach_affected_revision_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_affected_revision breach_affected_revision_confirmed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected_revision
    ADD CONSTRAINT breach_affected_revision_confirmed_by_fkey FOREIGN KEY (confirmed_by) REFERENCES public.auth_user(id);


--
-- Name: breach_affected breach_affected_revision_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_affected
    ADD CONSTRAINT breach_affected_revision_id_fkey FOREIGN KEY (revision_id) REFERENCES public.breach_affected_revision(revision_id);


--
-- Name: breach_assessment breach_assessment_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_assessment
    ADD CONSTRAINT breach_assessment_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_assessment breach_assessment_revised_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_assessment
    ADD CONSTRAINT breach_assessment_revised_by_fkey FOREIGN KEY (revised_by) REFERENCES public.auth_user(id);


--
-- Name: breach_attachment breach_attachment_added_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_attachment
    ADD CONSTRAINT breach_attachment_added_by_fkey FOREIGN KEY (added_by) REFERENCES public.auth_user(id);


--
-- Name: breach_attachment breach_attachment_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_attachment
    ADD CONSTRAINT breach_attachment_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_attachment breach_attachment_report_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_attachment
    ADD CONSTRAINT breach_attachment_report_id_fkey FOREIGN KEY (report_id) REFERENCES public.breach_report(report_id);


--
-- Name: breach_board_recipient breach_board_recipient_added_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_board_recipient
    ADD CONSTRAINT breach_board_recipient_added_by_fkey FOREIGN KEY (added_by) REFERENCES public.auth_user(id);


--
-- Name: breach_board_recipient_event breach_board_recipient_event_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_board_recipient_event
    ADD CONSTRAINT breach_board_recipient_event_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES public.breach_board_recipient(recipient_id);


--
-- Name: breach_board_recipient_event breach_board_recipient_event_recorded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_board_recipient_event
    ADD CONSTRAINT breach_board_recipient_event_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.auth_user(id);


--
-- Name: breach_board_recipient breach_board_recipient_removed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_board_recipient
    ADD CONSTRAINT breach_board_recipient_removed_by_fkey FOREIGN KEY (removed_by) REFERENCES public.auth_user(id);


--
-- Name: breach_contact breach_contact_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_contact
    ADD CONSTRAINT breach_contact_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_contact breach_contact_upload_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_contact
    ADD CONSTRAINT breach_contact_upload_id_fkey FOREIGN KEY (upload_id) REFERENCES public.breach_upload(upload_id);


--
-- Name: breach_determination breach_determination_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_determination
    ADD CONSTRAINT breach_determination_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_determination breach_determination_determined_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_determination
    ADD CONSTRAINT breach_determination_determined_by_fkey FOREIGN KEY (determined_by) REFERENCES public.auth_user(id);


--
-- Name: breach_escalation_recipient breach_escalation_recipient_added_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_escalation_recipient
    ADD CONSTRAINT breach_escalation_recipient_added_by_fkey FOREIGN KEY (added_by) REFERENCES public.auth_user(id);


--
-- Name: breach_escalation_recipient breach_escalation_recipient_removed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_escalation_recipient
    ADD CONSTRAINT breach_escalation_recipient_removed_by_fkey FOREIGN KEY (removed_by) REFERENCES public.auth_user(id);


--
-- Name: breach breach_location_processor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach
    ADD CONSTRAINT breach_location_processor_id_fkey FOREIGN KEY (location_processor_id) REFERENCES public.processor(processor_id);


--
-- Name: breach breach_location_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach
    ADD CONSTRAINT breach_location_source_id_fkey FOREIGN KEY (location_source_id) REFERENCES public.data_source(source_id);


--
-- Name: breach_notice breach_notice_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice
    ADD CONSTRAINT breach_notice_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.auth_user(id);


--
-- Name: breach_notice breach_notice_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice
    ADD CONSTRAINT breach_notice_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_notice breach_notice_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice
    ADD CONSTRAINT breach_notice_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: breach_notice_delivery breach_notice_delivery_auth_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice_delivery
    ADD CONSTRAINT breach_notice_delivery_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES public.auth_user(id);


--
-- Name: breach_notice_delivery breach_notice_delivery_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice_delivery
    ADD CONSTRAINT breach_notice_delivery_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.breach_contact(contact_id);


--
-- Name: breach_notice_delivery breach_notice_delivery_notice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_notice_delivery
    ADD CONSTRAINT breach_notice_delivery_notice_id_fkey FOREIGN KEY (notice_id) REFERENCES public.breach_notice(notice_id);


--
-- Name: breach_obligation breach_obligation_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation
    ADD CONSTRAINT breach_obligation_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_obligation breach_obligation_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation
    ADD CONSTRAINT breach_obligation_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: breach_obligation breach_obligation_determination_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation
    ADD CONSTRAINT breach_obligation_determination_id_fkey FOREIGN KEY (determination_id) REFERENCES public.breach_determination(determination_id);


--
-- Name: breach_obligation_event breach_obligation_event_determination_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation_event
    ADD CONSTRAINT breach_obligation_event_determination_id_fkey FOREIGN KEY (determination_id) REFERENCES public.breach_determination(determination_id);


--
-- Name: breach_obligation_event breach_obligation_event_obligation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation_event
    ADD CONSTRAINT breach_obligation_event_obligation_id_fkey FOREIGN KEY (obligation_id) REFERENCES public.breach_obligation(obligation_id);


--
-- Name: breach_obligation_event breach_obligation_event_recorded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_obligation_event
    ADD CONSTRAINT breach_obligation_event_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.auth_user(id);


--
-- Name: breach breach_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach
    ADD CONSTRAINT breach_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: breach breach_recorded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach
    ADD CONSTRAINT breach_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.auth_user(id);


--
-- Name: breach_recording breach_recording_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_recording
    ADD CONSTRAINT breach_recording_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_recording breach_recording_determination_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_recording
    ADD CONSTRAINT breach_recording_determination_id_fkey FOREIGN KEY (determination_id) REFERENCES public.breach_determination(determination_id);


--
-- Name: breach_recording breach_recording_recorded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_recording
    ADD CONSTRAINT breach_recording_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.auth_user(id);


--
-- Name: breach_report_addressee breach_report_addressee_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_addressee
    ADD CONSTRAINT breach_report_addressee_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES public.breach_board_recipient(recipient_id);


--
-- Name: breach_report_addressee breach_report_addressee_report_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_addressee
    ADD CONSTRAINT breach_report_addressee_report_id_fkey FOREIGN KEY (report_id) REFERENCES public.breach_report(report_id);


--
-- Name: breach_report breach_report_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report
    ADD CONSTRAINT breach_report_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_report breach_report_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report
    ADD CONSTRAINT breach_report_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: breach_report_delivery breach_report_delivery_addressed; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_delivery
    ADD CONSTRAINT breach_report_delivery_addressed FOREIGN KEY (report_id, recipient_id) REFERENCES public.breach_report_addressee(report_id, recipient_id);


--
-- Name: breach_report_delivery breach_report_delivery_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_delivery
    ADD CONSTRAINT breach_report_delivery_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES public.breach_board_recipient(recipient_id);


--
-- Name: breach_report_delivery breach_report_delivery_report_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_delivery
    ADD CONSTRAINT breach_report_delivery_report_id_fkey FOREIGN KEY (report_id) REFERENCES public.breach_report(report_id);


--
-- Name: breach_report breach_report_filed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report
    ADD CONSTRAINT breach_report_filed_by_fkey FOREIGN KEY (filed_by) REFERENCES public.auth_user(id);


--
-- Name: breach_report breach_report_finalised_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report
    ADD CONSTRAINT breach_report_finalised_by_fkey FOREIGN KEY (finalised_by) REFERENCES public.auth_user(id);


--
-- Name: breach_report_section breach_report_section_report_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_report_section
    ADD CONSTRAINT breach_report_section_report_id_fkey FOREIGN KEY (report_id) REFERENCES public.breach_report(report_id);


--
-- Name: breach_settings breach_settings_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_settings
    ADD CONSTRAINT breach_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.auth_user(id);


--
-- Name: breach_status_history breach_status_history_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_status_history
    ADD CONSTRAINT breach_status_history_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_status_history breach_status_history_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_status_history
    ADD CONSTRAINT breach_status_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.auth_user(id);


--
-- Name: breach_temporary_access breach_temporary_access_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_temporary_access
    ADD CONSTRAINT breach_temporary_access_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_temporary_access breach_temporary_access_ended_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_temporary_access
    ADD CONSTRAINT breach_temporary_access_ended_by_fkey FOREIGN KEY (ended_by) REFERENCES public.auth_user(id);


--
-- Name: breach_temporary_access breach_temporary_access_granted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_temporary_access
    ADD CONSTRAINT breach_temporary_access_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES public.auth_user(id);


--
-- Name: breach_temporary_access breach_temporary_access_holder_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_temporary_access
    ADD CONSTRAINT breach_temporary_access_holder_id_fkey FOREIGN KEY (holder_id) REFERENCES public.rights_request_holder(holder_id);


--
-- Name: breach_temporary_access breach_temporary_access_ticket_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_temporary_access
    ADD CONSTRAINT breach_temporary_access_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES public.breach_ticket(ticket_id);


--
-- Name: breach_temporary_access breach_temporary_access_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_temporary_access
    ADD CONSTRAINT breach_temporary_access_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.auth_user(id);


--
-- Name: breach_ticket breach_ticket_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket
    ADD CONSTRAINT breach_ticket_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.auth_user(id);


--
-- Name: breach_ticket breach_ticket_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket
    ADD CONSTRAINT breach_ticket_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: breach_ticket_event breach_ticket_event_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket_event
    ADD CONSTRAINT breach_ticket_event_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.auth_user(id);


--
-- Name: breach_ticket_event breach_ticket_event_ticket_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket_event
    ADD CONSTRAINT breach_ticket_event_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES public.breach_ticket(ticket_id);


--
-- Name: breach_ticket breach_ticket_holder_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket
    ADD CONSTRAINT breach_ticket_holder_user_id_fkey FOREIGN KEY (holder_user_id) REFERENCES public.auth_user(id);


--
-- Name: breach_ticket_message breach_ticket_message_author_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket_message
    ADD CONSTRAINT breach_ticket_message_author_user_id_fkey FOREIGN KEY (author_user_id) REFERENCES public.auth_user(id);


--
-- Name: breach_ticket_message breach_ticket_message_ticket_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket_message
    ADD CONSTRAINT breach_ticket_message_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES public.breach_ticket(ticket_id);


--
-- Name: breach_ticket breach_ticket_parent_ticket_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_ticket
    ADD CONSTRAINT breach_ticket_parent_ticket_id_fkey FOREIGN KEY (parent_ticket_id) REFERENCES public.breach_ticket(ticket_id);


--
-- Name: breach breach_transferred_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach
    ADD CONSTRAINT breach_transferred_by_fkey FOREIGN KEY (transferred_by) REFERENCES public.auth_user(id);


--
-- Name: breach breach_transferred_from_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach
    ADD CONSTRAINT breach_transferred_from_office_id_fkey FOREIGN KEY (transferred_from_office_id) REFERENCES public.office(office_id);


--
-- Name: breach_upload breach_upload_added_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_upload
    ADD CONSTRAINT breach_upload_added_by_fkey FOREIGN KEY (added_by) REFERENCES public.auth_user(id);


--
-- Name: breach_upload breach_upload_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breach_upload
    ADD CONSTRAINT breach_upload_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: category_processor category_processor_added_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_processor
    ADD CONSTRAINT category_processor_added_by_fkey FOREIGN KEY (added_by) REFERENCES public.auth_user(id);


--
-- Name: category_processor category_processor_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_processor
    ADD CONSTRAINT category_processor_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.hr_category(category_id);


--
-- Name: category_processor category_processor_processor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_processor
    ADD CONSTRAINT category_processor_processor_id_fkey FOREIGN KEY (processor_id) REFERENCES public.processor(processor_id);


--
-- Name: category_processor category_processor_removed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_processor
    ADD CONSTRAINT category_processor_removed_by_fkey FOREIGN KEY (removed_by) REFERENCES public.auth_user(id);


--
-- Name: category_processor category_processor_respondent_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.category_processor
    ADD CONSTRAINT category_processor_respondent_user_id_fkey FOREIGN KEY (respondent_user_id) REFERENCES public.auth_user(id);


--
-- Name: collection collection_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collection
    ADD CONSTRAINT collection_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.import_batch(batch_id);


--
-- Name: collection_owner_processor collection_owner_processor_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collection_owner_processor
    ADD CONSTRAINT collection_owner_processor_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.auth_user(id);


--
-- Name: collection_owner_processor collection_owner_processor_processor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collection_owner_processor
    ADD CONSTRAINT collection_owner_processor_processor_id_fkey FOREIGN KEY (processor_id) REFERENCES public.processor(processor_id);


--
-- Name: collection_owner_processor collection_owner_processor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collection_owner_processor
    ADD CONSTRAINT collection_owner_processor_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.auth_user(id);


--
-- Name: collection collection_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collection
    ADD CONSTRAINT collection_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);


--
-- Name: collection collection_site_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collection
    ADD CONSTRAINT collection_site_id_fkey FOREIGN KEY (site_id) REFERENCES public.project_site(site_id);


--
-- Name: collection collection_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collection
    ADD CONSTRAINT collection_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.data_source(source_id);


--
-- Name: consent_artefact consent_artefact_auth_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_artefact
    ADD CONSTRAINT consent_artefact_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES public.auth_user(id);


--
-- Name: consent_artefact consent_artefact_link_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_artefact
    ADD CONSTRAINT consent_artefact_link_id_fkey FOREIGN KEY (link_id) REFERENCES public.consent_link(link_id);


--
-- Name: consent_artefact consent_artefact_notice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_artefact
    ADD CONSTRAINT consent_artefact_notice_id_fkey FOREIGN KEY (notice_id) REFERENCES public.notice(notice_id);


--
-- Name: consent_artefact consent_artefact_notice_language_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_artefact
    ADD CONSTRAINT consent_artefact_notice_language_id_fkey FOREIGN KEY (notice_language_id) REFERENCES public.notice_language(notice_language_id);


--
-- Name: consent_artefact consent_artefact_supersedes_consent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_artefact
    ADD CONSTRAINT consent_artefact_supersedes_consent_id_fkey FOREIGN KEY (supersedes_consent_id) REFERENCES public.consent_artefact(consent_id);


--
-- Name: consent_link_change consent_link_change_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link_change
    ADD CONSTRAINT consent_link_change_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.auth_user(id);


--
-- Name: consent_link_change consent_link_change_link_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link_change
    ADD CONSTRAINT consent_link_change_link_id_fkey FOREIGN KEY (link_id) REFERENCES public.consent_link(link_id);


--
-- Name: consent_link_change consent_link_change_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link_change
    ADD CONSTRAINT consent_link_change_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: consent_link consent_link_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link
    ADD CONSTRAINT consent_link_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: consent_link consent_link_notice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link
    ADD CONSTRAINT consent_link_notice_id_fkey FOREIGN KEY (notice_id) REFERENCES public.notice(notice_id);


--
-- Name: consent_link consent_link_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link
    ADD CONSTRAINT consent_link_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: consent_link consent_link_revoked_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link
    ADD CONSTRAINT consent_link_revoked_by_fkey FOREIGN KEY (revoked_by) REFERENCES public.auth_user(id);


--
-- Name: consent_link consent_link_site_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_link
    ADD CONSTRAINT consent_link_site_id_fkey FOREIGN KEY (site_id) REFERENCES public.project_site(site_id);


--
-- Name: consent_purpose_grant consent_purpose_grant_consent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_purpose_grant
    ADD CONSTRAINT consent_purpose_grant_consent_id_fkey FOREIGN KEY (consent_id) REFERENCES public.consent_artefact(consent_id);


--
-- Name: consent_purpose_grant consent_purpose_grant_purpose_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consent_purpose_grant
    ADD CONSTRAINT consent_purpose_grant_purpose_id_fkey FOREIGN KEY (purpose_id) REFERENCES public.purpose(purpose_id);


--
-- Name: data_asset data_asset_collection_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_asset
    ADD CONSTRAINT data_asset_collection_id_fkey FOREIGN KEY (collection_id) REFERENCES public.collection(collection_id);


--
-- Name: data_asset data_asset_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_asset
    ADD CONSTRAINT data_asset_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.data_source(source_id);


--
-- Name: data_source data_source_owner_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_source
    ADD CONSTRAINT data_source_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES public.auth_user(id);


--
-- Name: data_source data_source_processor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_source
    ADD CONSTRAINT data_source_processor_id_fkey FOREIGN KEY (processor_id) REFERENCES public.processor(processor_id);


--
-- Name: datavault_check datavault_check_asked_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_check
    ADD CONSTRAINT datavault_check_asked_by_fkey FOREIGN KEY (asked_by) REFERENCES public.auth_user(id);


--
-- Name: datavault_check_asset datavault_check_asset_check_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_check_asset
    ADD CONSTRAINT datavault_check_asset_check_id_fkey FOREIGN KEY (check_id) REFERENCES public.datavault_check(check_id) ON DELETE CASCADE;


--
-- Name: datavault_check_asset datavault_check_asset_consent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_check_asset
    ADD CONSTRAINT datavault_check_asset_consent_id_fkey FOREIGN KEY (consent_id) REFERENCES public.consent_artefact(consent_id);


--
-- Name: datavault_check_asset datavault_check_asset_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_check_asset
    ADD CONSTRAINT datavault_check_asset_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);


--
-- Name: datavault_check datavault_check_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_check
    ADD CONSTRAINT datavault_check_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.rights_request(request_id) ON DELETE CASCADE;


--
-- Name: datavault_connection datavault_connection_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_connection
    ADD CONSTRAINT datavault_connection_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.auth_user(id);


--
-- Name: datavault_consent_change datavault_consent_change_chain_root_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_consent_change
    ADD CONSTRAINT datavault_consent_change_chain_root_id_fkey FOREIGN KEY (chain_root_id) REFERENCES public.consent_artefact(consent_id);


--
-- Name: datavault_consent_change datavault_consent_change_consent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_consent_change
    ADD CONSTRAINT datavault_consent_change_consent_id_fkey FOREIGN KEY (consent_id) REFERENCES public.consent_artefact(consent_id);


--
-- Name: datavault_consent_noted datavault_consent_noted_consent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_consent_noted
    ADD CONSTRAINT datavault_consent_noted_consent_id_fkey FOREIGN KEY (consent_id) REFERENCES public.consent_artefact(consent_id);


--
-- Name: datavault_erasure_asset datavault_erasure_asset_erasure_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_erasure_asset
    ADD CONSTRAINT datavault_erasure_asset_erasure_id_fkey FOREIGN KEY (erasure_id) REFERENCES public.datavault_erasure(erasure_id) ON DELETE CASCADE;


--
-- Name: datavault_erasure datavault_erasure_check_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_erasure
    ADD CONSTRAINT datavault_erasure_check_id_fkey FOREIGN KEY (check_id) REFERENCES public.datavault_check(check_id) ON DELETE CASCADE;


--
-- Name: datavault_erasure datavault_erasure_last_asked_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_erasure
    ADD CONSTRAINT datavault_erasure_last_asked_by_fkey FOREIGN KEY (last_asked_by) REFERENCES public.auth_user(id);


--
-- Name: datavault_erasure datavault_erasure_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_erasure
    ADD CONSTRAINT datavault_erasure_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.rights_request(request_id) ON DELETE CASCADE;


--
-- Name: datavault_erasure datavault_erasure_sent_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datavault_erasure
    ADD CONSTRAINT datavault_erasure_sent_by_fkey FOREIGN KEY (sent_by) REFERENCES public.auth_user(id);


--
-- Name: delegation delegation_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delegation
    ADD CONSTRAINT delegation_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: delegation delegation_delegate_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delegation
    ADD CONSTRAINT delegation_delegate_user_id_fkey FOREIGN KEY (delegate_user_id) REFERENCES public.auth_user(id);


--
-- Name: delegation delegation_delegator_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delegation
    ADD CONSTRAINT delegation_delegator_user_id_fkey FOREIGN KEY (delegator_user_id) REFERENCES public.auth_user(id);


--
-- Name: delegation delegation_revoked_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delegation
    ADD CONSTRAINT delegation_revoked_by_fkey FOREIGN KEY (revoked_by) REFERENCES public.auth_user(id);


--
-- Name: employee_check_connection employee_check_connection_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_check_connection
    ADD CONSTRAINT employee_check_connection_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.auth_user(id);


--
-- Name: export_line export_line_auth_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_line
    ADD CONSTRAINT export_line_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES public.auth_user(id);


--
-- Name: export_line export_line_consent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_line
    ADD CONSTRAINT export_line_consent_id_fkey FOREIGN KEY (consent_id) REFERENCES public.consent_artefact(consent_id);


--
-- Name: export_line export_line_destination_processor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_line
    ADD CONSTRAINT export_line_destination_processor_id_fkey FOREIGN KEY (destination_processor_id) REFERENCES public.processor(processor_id);


--
-- Name: export_line export_line_export_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_line
    ADD CONSTRAINT export_line_export_id_fkey FOREIGN KEY (export_id) REFERENCES public.export_log(export_id);


--
-- Name: export_log export_log_exported_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_log
    ADD CONSTRAINT export_log_exported_by_fkey FOREIGN KEY (exported_by) REFERENCES public.auth_user(id);


--
-- Name: export_log export_log_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_log
    ADD CONSTRAINT export_log_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: export_log export_log_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_log
    ADD CONSTRAINT export_log_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);


--
-- Name: export_log export_log_site_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_log
    ADD CONSTRAINT export_log_site_id_fkey FOREIGN KEY (site_id) REFERENCES public.project_site(site_id);


--
-- Name: project fk_project_notice; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project
    ADD CONSTRAINT fk_project_notice FOREIGN KEY (current_notice_id) REFERENCES public.notice(notice_id);


--
-- Name: data_source fk_source_site; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_source
    ADD CONSTRAINT fk_source_site FOREIGN KEY (site_id) REFERENCES public.project_site(site_id);


--
-- Name: auth_user fk_user_link; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_user
    ADD CONSTRAINT fk_user_link FOREIGN KEY (registered_via_link_id) REFERENCES public.consent_link(link_id);


--
-- Name: hr_category hr_category_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hr_category
    ADD CONSTRAINT hr_category_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: hr_category hr_category_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hr_category
    ADD CONSTRAINT hr_category_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: hr_poc_category hr_poc_category_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hr_poc_category
    ADD CONSTRAINT hr_poc_category_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.auth_user(id);


--
-- Name: hr_poc_category hr_poc_category_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hr_poc_category
    ADD CONSTRAINT hr_poc_category_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.hr_category(category_id);


--
-- Name: hr_poc_category hr_poc_category_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hr_poc_category
    ADD CONSTRAINT hr_poc_category_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.auth_user(id);


--
-- Name: import_batch import_batch_imported_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.import_batch
    ADD CONSTRAINT import_batch_imported_by_fkey FOREIGN KEY (imported_by) REFERENCES public.auth_user(id);


--
-- Name: import_batch import_batch_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.import_batch
    ADD CONSTRAINT import_batch_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);


--
-- Name: import_batch import_batch_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.import_batch
    ADD CONSTRAINT import_batch_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.data_source(source_id);


--
-- Name: incident_report_acknowledgement incident_report_acknowledgement_report_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report_acknowledgement
    ADD CONSTRAINT incident_report_acknowledgement_report_id_fkey FOREIGN KEY (report_id) REFERENCES public.incident_report(report_id);


--
-- Name: incident_report_acknowledgement incident_report_acknowledgement_sent_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report_acknowledgement
    ADD CONSTRAINT incident_report_acknowledgement_sent_by_fkey FOREIGN KEY (sent_by) REFERENCES public.auth_user(id);


--
-- Name: incident_report incident_report_breach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report
    ADD CONSTRAINT incident_report_breach_id_fkey FOREIGN KEY (breach_id) REFERENCES public.breach(breach_id);


--
-- Name: incident_report incident_report_claimed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report
    ADD CONSTRAINT incident_report_claimed_by_fkey FOREIGN KEY (claimed_by) REFERENCES public.auth_user(id);


--
-- Name: incident_report incident_report_dismissed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report
    ADD CONSTRAINT incident_report_dismissed_by_fkey FOREIGN KEY (dismissed_by) REFERENCES public.auth_user(id);


--
-- Name: incident_report_escalation incident_report_escalation_report_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report_escalation
    ADD CONSTRAINT incident_report_escalation_report_id_fkey FOREIGN KEY (report_id) REFERENCES public.incident_report(report_id);


--
-- Name: incident_report incident_report_reporter_erased_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report
    ADD CONSTRAINT incident_report_reporter_erased_by_fkey FOREIGN KEY (reporter_erased_by) REFERENCES public.auth_user(id);


--
-- Name: incident_report incident_report_reporter_erased_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_report
    ADD CONSTRAINT incident_report_reporter_erased_request_id_fkey FOREIGN KEY (reporter_erased_request_id) REFERENCES public.rights_request(request_id);


--
-- Name: legal_hold legal_hold_asset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.legal_hold
    ADD CONSTRAINT legal_hold_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.data_asset(asset_id);


--
-- Name: legal_hold legal_hold_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.legal_hold
    ADD CONSTRAINT legal_hold_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: legal_hold legal_hold_placed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.legal_hold
    ADD CONSTRAINT legal_hold_placed_by_fkey FOREIGN KEY (placed_by) REFERENCES public.auth_user(id);


--
-- Name: legal_hold legal_hold_released_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.legal_hold
    ADD CONSTRAINT legal_hold_released_by_fkey FOREIGN KEY (released_by) REFERENCES public.auth_user(id);


--
-- Name: legal_hold legal_hold_subject_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.legal_hold
    ADD CONSTRAINT legal_hold_subject_user_id_fkey FOREIGN KEY (subject_user_id) REFERENCES public.auth_user(id);


--
-- Name: message_copy message_copy_added_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_copy
    ADD CONSTRAINT message_copy_added_by_fkey FOREIGN KEY (added_by) REFERENCES public.auth_user(id);


--
-- Name: message_template message_template_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_template
    ADD CONSTRAINT message_template_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.auth_user(id);


--
-- Name: nomination nomination_invoked_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nomination
    ADD CONSTRAINT nomination_invoked_request_id_fkey FOREIGN KEY (invoked_request_id) REFERENCES public.rights_request(request_id);


--
-- Name: nomination nomination_nominee_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nomination
    ADD CONSTRAINT nomination_nominee_user_id_fkey FOREIGN KEY (nominee_user_id) REFERENCES public.auth_user(id);


--
-- Name: nomination nomination_principal_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nomination
    ADD CONSTRAINT nomination_principal_user_id_fkey FOREIGN KEY (principal_user_id) REFERENCES public.auth_user(id);


--
-- Name: notice notice_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice
    ADD CONSTRAINT notice_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.auth_user(id);


--
-- Name: notice_language notice_language_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_language
    ADD CONSTRAINT notice_language_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.auth_user(id);


--
-- Name: notice_language notice_language_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_language
    ADD CONSTRAINT notice_language_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: notice_language notice_language_notice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_language
    ADD CONSTRAINT notice_language_notice_id_fkey FOREIGN KEY (notice_id) REFERENCES public.notice(notice_id);


--
-- Name: notice notice_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice
    ADD CONSTRAINT notice_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: notice notice_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice
    ADD CONSTRAINT notice_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);


--
-- Name: notice_purpose notice_purpose_notice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_purpose
    ADD CONSTRAINT notice_purpose_notice_id_fkey FOREIGN KEY (notice_id) REFERENCES public.notice(notice_id);


--
-- Name: notice_purpose notice_purpose_overridden_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_purpose
    ADD CONSTRAINT notice_purpose_overridden_by_fkey FOREIGN KEY (overridden_by) REFERENCES public.auth_user(id);


--
-- Name: notice_purpose notice_purpose_purpose_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_purpose
    ADD CONSTRAINT notice_purpose_purpose_id_fkey FOREIGN KEY (purpose_id) REFERENCES public.purpose(purpose_id);


--
-- Name: notice_template notice_template_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template
    ADD CONSTRAINT notice_template_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.hr_category(category_id);


--
-- Name: notice_template notice_template_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template
    ADD CONSTRAINT notice_template_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: notice notice_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice
    ADD CONSTRAINT notice_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.notice_template(template_id);


--
-- Name: notice_template_language notice_template_language_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template_language
    ADD CONSTRAINT notice_template_language_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.notice_template(template_id);


--
-- Name: notice_template_language notice_template_language_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template_language
    ADD CONSTRAINT notice_template_language_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.auth_user(id);


--
-- Name: notice_template notice_template_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template
    ADD CONSTRAINT notice_template_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: notice_template_purpose notice_template_purpose_purpose_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template_purpose
    ADD CONSTRAINT notice_template_purpose_purpose_id_fkey FOREIGN KEY (purpose_id) REFERENCES public.purpose(purpose_id);


--
-- Name: notice_template_purpose notice_template_purpose_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice_template_purpose
    ADD CONSTRAINT notice_template_purpose_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.notice_template(template_id);


--
-- Name: notice notice_template_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notice
    ADD CONSTRAINT notice_template_version_id_fkey FOREIGN KEY (template_version_id) REFERENCES public.template_version(version_id);


--
-- Name: organisation_domain organisation_domain_added_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organisation_domain
    ADD CONSTRAINT organisation_domain_added_by_fkey FOREIGN KEY (added_by) REFERENCES public.auth_user(id);


--
-- Name: person_type_history person_type_history_auth_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.person_type_history
    ADD CONSTRAINT person_type_history_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES public.auth_user(id);


--
-- Name: person_type_history person_type_history_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.person_type_history
    ADD CONSTRAINT person_type_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.auth_user(id);


--
-- Name: portal_address portal_address_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.portal_address
    ADD CONSTRAINT portal_address_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.auth_user(id);


--
-- Name: processor_respondent processor_respondent_processor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processor_respondent
    ADD CONSTRAINT processor_respondent_processor_id_fkey FOREIGN KEY (processor_id) REFERENCES public.processor(processor_id);


--
-- Name: processor_respondent processor_respondent_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processor_respondent
    ADD CONSTRAINT processor_respondent_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.auth_user(id);


--
-- Name: project_approval project_approval_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_approval
    ADD CONSTRAINT project_approval_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);


--
-- Name: project_approval project_approval_uploaded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_approval
    ADD CONSTRAINT project_approval_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES public.auth_user(id);


--
-- Name: project project_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.hr_category(category_id);


--
-- Name: project project_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: project project_dco_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_dco_user_id_fkey FOREIGN KEY (dco_user_id) REFERENCES public.auth_user(id);


--
-- Name: project project_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: project_processor project_processor_added_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_processor
    ADD CONSTRAINT project_processor_added_by_fkey FOREIGN KEY (added_by) REFERENCES public.auth_user(id);


--
-- Name: project_processor project_processor_decided_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_processor
    ADD CONSTRAINT project_processor_decided_by_fkey FOREIGN KEY (decided_by) REFERENCES public.auth_user(id);


--
-- Name: project_processor project_processor_processor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_processor
    ADD CONSTRAINT project_processor_processor_id_fkey FOREIGN KEY (processor_id) REFERENCES public.processor(processor_id);


--
-- Name: project_processor project_processor_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_processor
    ADD CONSTRAINT project_processor_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);


--
-- Name: project_site project_site_dco_override_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_site
    ADD CONSTRAINT project_site_dco_override_by_fkey FOREIGN KEY (dco_override_by) REFERENCES public.auth_user(id);


--
-- Name: project_site project_site_dco_override_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_site
    ADD CONSTRAINT project_site_dco_override_user_id_fkey FOREIGN KEY (dco_override_user_id) REFERENCES public.auth_user(id);


--
-- Name: project_site project_site_processor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_site
    ADD CONSTRAINT project_site_processor_id_fkey FOREIGN KEY (processor_id) REFERENCES public.processor(processor_id);


--
-- Name: project_site project_site_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_site
    ADD CONSTRAINT project_site_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);


--
-- Name: project_site project_site_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_site
    ADD CONSTRAINT project_site_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.data_source(source_id);


--
-- Name: project_status_history project_status_history_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_status_history
    ADD CONSTRAINT project_status_history_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.auth_user(id);


--
-- Name: project_status_history project_status_history_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project_status_history
    ADD CONSTRAINT project_status_history_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);


--
-- Name: project project_template_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_template_version_id_fkey FOREIGN KEY (template_version_id) REFERENCES public.template_version(version_id);


--
-- Name: purpose purpose_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purpose
    ADD CONSTRAINT purpose_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: purpose purpose_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purpose
    ADD CONSTRAINT purpose_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: report report_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report
    ADD CONSTRAINT report_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: report report_requested_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report
    ADD CONSTRAINT report_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES public.auth_user(id);


--
-- Name: report_schedule report_schedule_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report_schedule
    ADD CONSTRAINT report_schedule_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: report report_schedule_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report
    ADD CONSTRAINT report_schedule_id_fkey FOREIGN KEY (schedule_id) REFERENCES public.report_schedule(schedule_id) ON DELETE SET NULL;


--
-- Name: report_schedule report_schedule_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report_schedule
    ADD CONSTRAINT report_schedule_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: restricted_country restricted_country_lifted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.restricted_country
    ADD CONSTRAINT restricted_country_lifted_by_fkey FOREIGN KEY (lifted_by) REFERENCES public.auth_user(id);


--
-- Name: restricted_country restricted_country_listed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.restricted_country
    ADD CONSTRAINT restricted_country_listed_by_fkey FOREIGN KEY (listed_by) REFERENCES public.auth_user(id);


--
-- Name: retention_action retention_action_accepted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_action
    ADD CONSTRAINT retention_action_accepted_by_fkey FOREIGN KEY (accepted_by) REFERENCES public.auth_user(id);


--
-- Name: retention_action retention_action_answered_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_action
    ADD CONSTRAINT retention_action_answered_by_fkey FOREIGN KEY (answered_by) REFERENCES public.auth_user(id);


--
-- Name: retention_action retention_action_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_action
    ADD CONSTRAINT retention_action_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: retention_action retention_action_processor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_action
    ADD CONSTRAINT retention_action_processor_id_fkey FOREIGN KEY (processor_id) REFERENCES public.processor(processor_id);


--
-- Name: retention_action retention_action_respondent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_action
    ADD CONSTRAINT retention_action_respondent_id_fkey FOREIGN KEY (respondent_id) REFERENCES public.processor_respondent(respondent_id);


--
-- Name: retention_action retention_action_review_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_action
    ADD CONSTRAINT retention_action_review_id_fkey FOREIGN KEY (review_id) REFERENCES public.retention_review(review_id) ON DELETE CASCADE;


--
-- Name: retention_action retention_action_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_action
    ADD CONSTRAINT retention_action_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.auth_user(id);


--
-- Name: retention_review retention_review_closed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review
    ADD CONSTRAINT retention_review_closed_by_fkey FOREIGN KEY (closed_by) REFERENCES public.auth_user(id);


--
-- Name: retention_review retention_review_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review
    ADD CONSTRAINT retention_review_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: retention_review_person retention_review_person_auth_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review_person
    ADD CONSTRAINT retention_review_person_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES public.auth_user(id);


--
-- Name: retention_review_person retention_review_person_consent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review_person
    ADD CONSTRAINT retention_review_person_consent_id_fkey FOREIGN KEY (consent_id) REFERENCES public.consent_artefact(consent_id);


--
-- Name: retention_review_person retention_review_person_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review_person
    ADD CONSTRAINT retention_review_person_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: retention_review_person retention_review_person_purpose_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review_person
    ADD CONSTRAINT retention_review_person_purpose_id_fkey FOREIGN KEY (purpose_id) REFERENCES public.purpose(purpose_id);


--
-- Name: retention_review_person retention_review_person_review_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review_person
    ADD CONSTRAINT retention_review_person_review_id_fkey FOREIGN KEY (review_id) REFERENCES public.retention_review(review_id) ON DELETE CASCADE;


--
-- Name: retention_review retention_review_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review
    ADD CONSTRAINT retention_review_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);


--
-- Name: retention_review retention_review_purpose_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_review
    ADD CONSTRAINT retention_review_purpose_id_fkey FOREIGN KEY (purpose_id) REFERENCES public.purpose(purpose_id);


--
-- Name: retention_setting retention_setting_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.retention_setting
    ADD CONSTRAINT retention_setting_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.auth_user(id);


--
-- Name: rights_item_execution rights_item_execution_attempted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_item_execution
    ADD CONSTRAINT rights_item_execution_attempted_by_fkey FOREIGN KEY (attempted_by) REFERENCES public.auth_user(id);


--
-- Name: rights_item_execution rights_item_execution_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_item_execution
    ADD CONSTRAINT rights_item_execution_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.rights_request_item(item_id);


--
-- Name: rights_request_attachment rights_request_attachment_added_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_attachment
    ADD CONSTRAINT rights_request_attachment_added_by_fkey FOREIGN KEY (added_by) REFERENCES public.auth_user(id);


--
-- Name: rights_request_attachment rights_request_attachment_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_attachment
    ADD CONSTRAINT rights_request_attachment_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.rights_request(request_id);


--
-- Name: rights_request rights_request_claimed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_claimed_by_fkey FOREIGN KEY (claimed_by) REFERENCES public.auth_user(id);


--
-- Name: rights_request rights_request_classified_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_classified_by_fkey FOREIGN KEY (classified_by) REFERENCES public.auth_user(id);


--
-- Name: rights_request rights_request_consent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_consent_id_fkey FOREIGN KEY (consent_id) REFERENCES public.consent_artefact(consent_id);


--
-- Name: rights_request rights_request_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: rights_request_holder rights_request_holder_accepted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_holder
    ADD CONSTRAINT rights_request_holder_accepted_by_fkey FOREIGN KEY (accepted_by) REFERENCES public.auth_user(id);


--
-- Name: rights_request_holder rights_request_holder_confirmed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_holder
    ADD CONSTRAINT rights_request_holder_confirmed_by_fkey FOREIGN KEY (confirmed_by) REFERENCES public.auth_user(id);


--
-- Name: rights_request_holder rights_request_holder_processor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_holder
    ADD CONSTRAINT rights_request_holder_processor_id_fkey FOREIGN KEY (processor_id) REFERENCES public.processor(processor_id);


--
-- Name: rights_request_holder rights_request_holder_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_holder
    ADD CONSTRAINT rights_request_holder_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);


--
-- Name: rights_request_holder rights_request_holder_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_holder
    ADD CONSTRAINT rights_request_holder_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.rights_request(request_id);


--
-- Name: rights_request_holder rights_request_holder_respondent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_holder
    ADD CONSTRAINT rights_request_holder_respondent_id_fkey FOREIGN KEY (respondent_id) REFERENCES public.processor_respondent(respondent_id);


--
-- Name: rights_request_holder rights_request_holder_responder_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_holder
    ADD CONSTRAINT rights_request_holder_responder_user_id_fkey FOREIGN KEY (responder_user_id) REFERENCES public.auth_user(id);


--
-- Name: rights_request_item rights_request_item_asset_consent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_item
    ADD CONSTRAINT rights_request_item_asset_consent_id_fkey FOREIGN KEY (asset_consent_id) REFERENCES public.asset_consent(asset_consent_id);


--
-- Name: rights_request_item rights_request_item_decided_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_item
    ADD CONSTRAINT rights_request_item_decided_by_fkey FOREIGN KEY (decided_by) REFERENCES public.auth_user(id);


--
-- Name: rights_request_item rights_request_item_holder_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_item
    ADD CONSTRAINT rights_request_item_holder_id_fkey FOREIGN KEY (holder_id) REFERENCES public.rights_request_holder(holder_id);


--
-- Name: rights_request_item rights_request_item_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request_item
    ADD CONSTRAINT rights_request_item_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.rights_request(request_id);


--
-- Name: rights_request rights_request_linked_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_linked_request_id_fkey FOREIGN KEY (linked_request_id) REFERENCES public.rights_request(request_id);


--
-- Name: rights_request rights_request_nomination_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_nomination_id_fkey FOREIGN KEY (nomination_id) REFERENCES public.nomination(nomination_id);


--
-- Name: rights_request rights_request_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_office_id_fkey FOREIGN KEY (office_id) REFERENCES public.office(office_id);


--
-- Name: rights_request rights_request_responded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_responded_by_fkey FOREIGN KEY (responded_by) REFERENCES public.auth_user(id);


--
-- Name: rights_request rights_request_reviewer_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_reviewer_user_id_fkey FOREIGN KEY (reviewer_user_id) REFERENCES public.auth_user(id);


--
-- Name: rights_request rights_request_subject_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_subject_user_id_fkey FOREIGN KEY (subject_user_id) REFERENCES public.auth_user(id);


--
-- Name: rights_request rights_request_transferred_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_transferred_by_fkey FOREIGN KEY (transferred_by) REFERENCES public.auth_user(id);


--
-- Name: rights_request rights_request_transferred_from_office_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_transferred_from_office_id_fkey FOREIGN KEY (transferred_from_office_id) REFERENCES public.office(office_id);


--
-- Name: rights_request rights_request_verified_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_request
    ADD CONSTRAINT rights_request_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES public.auth_user(id);


--
-- Name: rights_response_file rights_response_file_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_response_file
    ADD CONSTRAINT rights_response_file_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.rights_request(request_id);


--
-- Name: rights_response_file rights_response_file_uploaded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_response_file
    ADD CONSTRAINT rights_response_file_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES public.auth_user(id);


--
-- Name: rights_ticket_message rights_ticket_message_author_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_ticket_message
    ADD CONSTRAINT rights_ticket_message_author_user_id_fkey FOREIGN KEY (author_user_id) REFERENCES public.auth_user(id);


--
-- Name: rights_ticket_message rights_ticket_message_holder_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rights_ticket_message
    ADD CONSTRAINT rights_ticket_message_holder_id_fkey FOREIGN KEY (holder_id) REFERENCES public.rights_request_holder(holder_id);


--
-- Name: template_version template_version_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version
    ADD CONSTRAINT template_version_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.auth_user(id);


--
-- Name: template_version template_version_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version
    ADD CONSTRAINT template_version_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.auth_user(id);


--
-- Name: template_version_language template_version_language_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version_language
    ADD CONSTRAINT template_version_language_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.auth_user(id);


--
-- Name: template_version_language template_version_language_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version_language
    ADD CONSTRAINT template_version_language_version_id_fkey FOREIGN KEY (version_id) REFERENCES public.template_version(version_id);


--
-- Name: template_version_purpose template_version_purpose_purpose_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version_purpose
    ADD CONSTRAINT template_version_purpose_purpose_id_fkey FOREIGN KEY (purpose_id) REFERENCES public.purpose(purpose_id);


--
-- Name: template_version_purpose template_version_purpose_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version_purpose
    ADD CONSTRAINT template_version_purpose_version_id_fkey FOREIGN KEY (version_id) REFERENCES public.template_version(version_id);


--
-- Name: template_version template_version_retired_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version
    ADD CONSTRAINT template_version_retired_by_fkey FOREIGN KEY (retired_by) REFERENCES public.auth_user(id);


--
-- Name: template_version template_version_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.template_version
    ADD CONSTRAINT template_version_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.notice_template(template_id);


--
-- Name: asset_consent; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.asset_consent ENABLE ROW LEVEL SECURITY;

--
-- Name: breach; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_affected; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_affected ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_affected_revision; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_affected_revision ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_assessment; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_assessment ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_attachment; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_attachment ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_contact; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_contact ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_determination; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_determination ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_notice; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_notice ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_notice_delivery; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_notice_delivery ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_obligation; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_obligation ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_obligation_event; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_obligation_event ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_recording; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_recording ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_report; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_report ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_report_addressee; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_report_addressee ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_report_delivery; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_report_delivery ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_report_section; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_report_section ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_status_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_status_history ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_ticket; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_ticket ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_ticket_event; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_ticket_event ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_ticket_message; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_ticket_message ENABLE ROW LEVEL SECURITY;

--
-- Name: breach_upload; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breach_upload ENABLE ROW LEVEL SECURITY;

--
-- Name: category_processor; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.category_processor ENABLE ROW LEVEL SECURITY;

--
-- Name: collection; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.collection ENABLE ROW LEVEL SECURITY;

--
-- Name: consent_artefact; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.consent_artefact ENABLE ROW LEVEL SECURITY;

--
-- Name: consent_link; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.consent_link ENABLE ROW LEVEL SECURITY;

--
-- Name: consent_link_change; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.consent_link_change ENABLE ROW LEVEL SECURITY;

--
-- Name: consent_purpose_grant; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.consent_purpose_grant ENABLE ROW LEVEL SECURITY;

--
-- Name: data_asset; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.data_asset ENABLE ROW LEVEL SECURITY;

--
-- Name: datavault_check; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datavault_check ENABLE ROW LEVEL SECURITY;

--
-- Name: datavault_check_asset; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datavault_check_asset ENABLE ROW LEVEL SECURITY;

--
-- Name: datavault_consent_change; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datavault_consent_change ENABLE ROW LEVEL SECURITY;

--
-- Name: datavault_consent_noted; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datavault_consent_noted ENABLE ROW LEVEL SECURITY;

--
-- Name: datavault_erasure; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datavault_erasure ENABLE ROW LEVEL SECURITY;

--
-- Name: datavault_erasure_asset; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datavault_erasure_asset ENABLE ROW LEVEL SECURITY;

--
-- Name: export_line; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.export_line ENABLE ROW LEVEL SECURITY;

--
-- Name: export_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.export_log ENABLE ROW LEVEL SECURITY;

--
-- Name: hr_category; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.hr_category ENABLE ROW LEVEL SECURITY;

--
-- Name: hr_poc_category; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.hr_poc_category ENABLE ROW LEVEL SECURITY;

--
-- Name: import_batch; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.import_batch ENABLE ROW LEVEL SECURITY;

--
-- Name: legal_hold; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.legal_hold ENABLE ROW LEVEL SECURITY;

--
-- Name: notice; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notice ENABLE ROW LEVEL SECURITY;

--
-- Name: notice_language; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notice_language ENABLE ROW LEVEL SECURITY;

--
-- Name: notice_purpose; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notice_purpose ENABLE ROW LEVEL SECURITY;

--
-- Name: notice_template; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notice_template ENABLE ROW LEVEL SECURITY;

--
-- Name: notice_template_language; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notice_template_language ENABLE ROW LEVEL SECURITY;

--
-- Name: notice_template_purpose; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notice_template_purpose ENABLE ROW LEVEL SECURITY;

--
-- Name: asset_consent office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.asset_consent USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.data_asset p
  WHERE (p.asset_id = asset_consent.asset_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.data_asset p
  WHERE (p.asset_id = asset_consent.asset_id)))));


--
-- Name: breach office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: breach_affected office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_affected USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_affected.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_affected.breach_id)))));


--
-- Name: breach_affected_revision office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_affected_revision USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_affected_revision.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_affected_revision.breach_id)))));


--
-- Name: breach_assessment office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_assessment USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_assessment.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_assessment.breach_id)))));


--
-- Name: breach_attachment office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_attachment USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_attachment.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_attachment.breach_id)))));


--
-- Name: breach_contact office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_contact USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_contact.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_contact.breach_id)))));


--
-- Name: breach_determination office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_determination USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_determination.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_determination.breach_id)))));


--
-- Name: breach_notice office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_notice USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_notice.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_notice.breach_id)))));


--
-- Name: breach_notice_delivery office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_notice_delivery USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_notice p
  WHERE (p.notice_id = breach_notice_delivery.notice_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_notice p
  WHERE (p.notice_id = breach_notice_delivery.notice_id)))));


--
-- Name: breach_obligation office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_obligation USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_obligation.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_obligation.breach_id)))));


--
-- Name: breach_obligation_event office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_obligation_event USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_obligation p
  WHERE (p.obligation_id = breach_obligation_event.obligation_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_obligation p
  WHERE (p.obligation_id = breach_obligation_event.obligation_id)))));


--
-- Name: breach_recording office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_recording USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_recording.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_recording.breach_id)))));


--
-- Name: breach_report office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_report USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_report.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_report.breach_id)))));


--
-- Name: breach_report_addressee office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_report_addressee USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_report p
  WHERE (p.report_id = breach_report_addressee.report_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_report p
  WHERE (p.report_id = breach_report_addressee.report_id)))));


--
-- Name: breach_report_delivery office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_report_delivery USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_report p
  WHERE (p.report_id = breach_report_delivery.report_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_report p
  WHERE (p.report_id = breach_report_delivery.report_id)))));


--
-- Name: breach_report_section office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_report_section USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_report p
  WHERE (p.report_id = breach_report_section.report_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_report p
  WHERE (p.report_id = breach_report_section.report_id)))));


--
-- Name: breach_status_history office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_status_history USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_status_history.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_status_history.breach_id)))));


--
-- Name: breach_ticket office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_ticket USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_ticket.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_ticket.breach_id)))));


--
-- Name: breach_ticket_event office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_ticket_event USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_ticket p
  WHERE (p.ticket_id = breach_ticket_event.ticket_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_ticket p
  WHERE (p.ticket_id = breach_ticket_event.ticket_id)))));


--
-- Name: breach_ticket_message office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_ticket_message USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_ticket p
  WHERE (p.ticket_id = breach_ticket_message.ticket_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach_ticket p
  WHERE (p.ticket_id = breach_ticket_message.ticket_id)))));


--
-- Name: breach_upload office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.breach_upload USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_upload.breach_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.breach p
  WHERE (p.breach_id = breach_upload.breach_id)))));


--
-- Name: category_processor office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.category_processor USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.hr_category p
  WHERE (p.category_id = category_processor.category_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.hr_category p
  WHERE (p.category_id = category_processor.category_id)))));


--
-- Name: collection office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.collection USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.project p
  WHERE (p.project_id = collection.project_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.project p
  WHERE (p.project_id = collection.project_id)))));


--
-- Name: consent_artefact office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.consent_artefact USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.consent_link p
  WHERE (p.link_id = consent_artefact.link_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.consent_link p
  WHERE (p.link_id = consent_artefact.link_id)))));


--
-- Name: consent_link office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.consent_link USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: consent_link_change office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.consent_link_change USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: consent_purpose_grant office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.consent_purpose_grant USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.consent_artefact p
  WHERE (p.consent_id = consent_purpose_grant.consent_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.consent_artefact p
  WHERE (p.consent_id = consent_purpose_grant.consent_id)))));


--
-- Name: data_asset office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.data_asset USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.collection p
  WHERE (p.collection_id = data_asset.collection_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.collection p
  WHERE (p.collection_id = data_asset.collection_id)))));


--
-- Name: datavault_check office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.datavault_check USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request p
  WHERE (p.request_id = datavault_check.request_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request p
  WHERE (p.request_id = datavault_check.request_id)))));


--
-- Name: datavault_check_asset office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.datavault_check_asset USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.datavault_check p
  WHERE (p.check_id = datavault_check_asset.check_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.datavault_check p
  WHERE (p.check_id = datavault_check_asset.check_id)))));


--
-- Name: datavault_consent_change office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.datavault_consent_change USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.consent_artefact p
  WHERE (p.consent_id = datavault_consent_change.consent_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.consent_artefact p
  WHERE (p.consent_id = datavault_consent_change.consent_id)))));


--
-- Name: datavault_consent_noted office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.datavault_consent_noted USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.consent_artefact p
  WHERE (p.consent_id = datavault_consent_noted.consent_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.consent_artefact p
  WHERE (p.consent_id = datavault_consent_noted.consent_id)))));


--
-- Name: datavault_erasure office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.datavault_erasure USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request p
  WHERE (p.request_id = datavault_erasure.request_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request p
  WHERE (p.request_id = datavault_erasure.request_id)))));


--
-- Name: datavault_erasure_asset office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.datavault_erasure_asset USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.datavault_erasure p
  WHERE (p.erasure_id = datavault_erasure_asset.erasure_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.datavault_erasure p
  WHERE (p.erasure_id = datavault_erasure_asset.erasure_id)))));


--
-- Name: export_line office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.export_line USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.export_log p
  WHERE (p.export_id = export_line.export_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.export_log p
  WHERE (p.export_id = export_line.export_id)))));


--
-- Name: export_log office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.export_log USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: hr_category office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.hr_category USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: hr_poc_category office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.hr_poc_category USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.hr_category p
  WHERE (p.category_id = hr_poc_category.category_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.hr_category p
  WHERE (p.category_id = hr_poc_category.category_id)))));


--
-- Name: import_batch office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.import_batch USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.project p
  WHERE (p.project_id = import_batch.project_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.project p
  WHERE (p.project_id = import_batch.project_id)))));


--
-- Name: legal_hold office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.legal_hold USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: notice office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.notice USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: notice_language office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.notice_language USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.notice p
  WHERE (p.notice_id = notice_language.notice_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.notice p
  WHERE (p.notice_id = notice_language.notice_id)))));


--
-- Name: notice_purpose office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.notice_purpose USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.notice p
  WHERE (p.notice_id = notice_purpose.notice_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.notice p
  WHERE (p.notice_id = notice_purpose.notice_id)))));


--
-- Name: notice_template office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.notice_template USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: notice_template_language office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.notice_template_language USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.notice_template p
  WHERE (p.template_id = notice_template_language.template_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.notice_template p
  WHERE (p.template_id = notice_template_language.template_id)))));


--
-- Name: notice_template_purpose office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.notice_template_purpose USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.notice_template p
  WHERE (p.template_id = notice_template_purpose.template_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.notice_template p
  WHERE (p.template_id = notice_template_purpose.template_id)))));


--
-- Name: project office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.project USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: project_approval office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.project_approval USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.project p
  WHERE (p.project_id = project_approval.project_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.project p
  WHERE (p.project_id = project_approval.project_id)))));


--
-- Name: project_processor office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.project_processor USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.project p
  WHERE (p.project_id = project_processor.project_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.project p
  WHERE (p.project_id = project_processor.project_id)))));


--
-- Name: project_site office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.project_site USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.project p
  WHERE (p.project_id = project_site.project_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.project p
  WHERE (p.project_id = project_site.project_id)))));


--
-- Name: project_status_history office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.project_status_history USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.project p
  WHERE (p.project_id = project_status_history.project_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.project p
  WHERE (p.project_id = project_status_history.project_id)))));


--
-- Name: purpose office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.purpose USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: report office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.report USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: report_schedule office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.report_schedule USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: retention_action office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.retention_action USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: retention_review office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.retention_review USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: retention_review_person office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.retention_review_person USING (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: rights_item_execution office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.rights_item_execution USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request_item p
  WHERE (p.item_id = rights_item_execution.item_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request_item p
  WHERE (p.item_id = rights_item_execution.item_id)))));


--
-- Name: rights_request office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.rights_request USING (((current_setting('app.office'::text, true) = 'all'::text) OR ((office_id IS NULL) AND (( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))) IS NOT NULL)) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true)))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR ((office_id IS NULL) AND (( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))) IS NOT NULL)) OR (office_id = ( SELECT o.office_id
   FROM public.office o
  WHERE ((o.office_code)::text = current_setting('app.office'::text, true))))));


--
-- Name: rights_request_attachment office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.rights_request_attachment USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request p
  WHERE (p.request_id = rights_request_attachment.request_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request p
  WHERE (p.request_id = rights_request_attachment.request_id)))));


--
-- Name: rights_request_holder office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.rights_request_holder USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request p
  WHERE (p.request_id = rights_request_holder.request_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request p
  WHERE (p.request_id = rights_request_holder.request_id)))));


--
-- Name: rights_request_item office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.rights_request_item USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request p
  WHERE (p.request_id = rights_request_item.request_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request p
  WHERE (p.request_id = rights_request_item.request_id)))));


--
-- Name: rights_response_file office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.rights_response_file USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request p
  WHERE (p.request_id = rights_response_file.request_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request p
  WHERE (p.request_id = rights_response_file.request_id)))));


--
-- Name: rights_ticket_message office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.rights_ticket_message USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request_holder p
  WHERE (p.holder_id = rights_ticket_message.holder_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.rights_request_holder p
  WHERE (p.holder_id = rights_ticket_message.holder_id)))));


--
-- Name: template_version office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.template_version USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.notice_template p
  WHERE (p.template_id = template_version.template_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.notice_template p
  WHERE (p.template_id = template_version.template_id)))));


--
-- Name: template_version_language office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.template_version_language USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.template_version p
  WHERE (p.version_id = template_version_language.version_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.template_version p
  WHERE (p.version_id = template_version_language.version_id)))));


--
-- Name: template_version_purpose office_isolation; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY office_isolation ON public.template_version_purpose USING (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.template_version p
  WHERE (p.version_id = template_version_purpose.version_id))))) WITH CHECK (((current_setting('app.office'::text, true) = 'all'::text) OR (EXISTS ( SELECT 1
   FROM public.template_version p
  WHERE (p.version_id = template_version_purpose.version_id)))));


--
-- Name: project; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.project ENABLE ROW LEVEL SECURITY;

--
-- Name: project_approval; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.project_approval ENABLE ROW LEVEL SECURITY;

--
-- Name: project_processor; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.project_processor ENABLE ROW LEVEL SECURITY;

--
-- Name: project_site; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.project_site ENABLE ROW LEVEL SECURITY;

--
-- Name: project_status_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.project_status_history ENABLE ROW LEVEL SECURITY;

--
-- Name: purpose; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.purpose ENABLE ROW LEVEL SECURITY;

--
-- Name: report; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.report ENABLE ROW LEVEL SECURITY;

--
-- Name: report_schedule; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.report_schedule ENABLE ROW LEVEL SECURITY;

--
-- Name: retention_action; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.retention_action ENABLE ROW LEVEL SECURITY;

--
-- Name: retention_review; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.retention_review ENABLE ROW LEVEL SECURITY;

--
-- Name: retention_review_person; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.retention_review_person ENABLE ROW LEVEL SECURITY;

--
-- Name: rights_item_execution; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rights_item_execution ENABLE ROW LEVEL SECURITY;

--
-- Name: rights_request; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rights_request ENABLE ROW LEVEL SECURITY;

--
-- Name: rights_request_attachment; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rights_request_attachment ENABLE ROW LEVEL SECURITY;

--
-- Name: rights_request_holder; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rights_request_holder ENABLE ROW LEVEL SECURITY;

--
-- Name: rights_request_item; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rights_request_item ENABLE ROW LEVEL SECURITY;

--
-- Name: rights_response_file; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rights_response_file ENABLE ROW LEVEL SECURITY;

--
-- Name: rights_ticket_message; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rights_ticket_message ENABLE ROW LEVEL SECURITY;

--
-- Name: template_version; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.template_version ENABLE ROW LEVEL SECURITY;

--
-- Name: template_version_language; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.template_version_language ENABLE ROW LEVEL SECURITY;

--
-- Name: template_version_purpose; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.template_version_purpose ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

\unrestrict Lzs287Ji83KzuZoSHY29Zz6eO0vYwNVQbjWz70ry1pxEDJxvfp2bs9scGIVcIo7

