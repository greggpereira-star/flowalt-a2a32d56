-- Seguranca: fecha a exposicao publica encontrada em 27/11/2026.
-- 1) 15 tabelas de backup em public sem RLS, legiveis e gravaveis sem login (uma com hash de senha e tokens de acesso).
--    Passam a ter RLS (sem politica) e nenhum privilegio para anon/logado. NADA e apagado.
-- 2) Funcoes privilegiadas que escreviam ou devolviam dados sem verificar quem chama passam a ser so do servidor.
BEGIN;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    '_backup_attachments_urls_20260810', '_backup_avatar_urls_20260810', '_backup_briefings_20260816', '_backup_cards_teste_20260815',
    '_backup_notif_lidas_20260811', '_backup_notif_orfas_20260811', '_backup_reviewer_user_20260812', '_backup_reviewer_vinculos_20260812',
    '_backup_user_levels_20261002', '_backup_workspace_invites_20261002', '_mig_briefings', 'backup_cards_briefing_flag_20260811',
    'backup_cards_completed_at_20260811', 'backup_client_cards_health_predrop', 'backup_client_health_20260811'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', t);
  END LOOP;
END $$;

-- so o servidor (e os agendamentos) chamam
DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = ANY (ARRAY[
      'add_user_score', 'award_badge', 'update_goal_progress', 'record_metric', 'log_module_usage', 'mark_events_processed',
      'get_unprocessed_events', 'store_idempotent_response', 'get_idempotent_response',
      'create_clients_space_for_workspace', 'get_or_create_marketing_card', 'archive_old_notices',
      'generate_birthday_notices', 'expire_old_invites', 'cleanup_expired_oauth_states', 'run_subscription_check_job',
      'run_warranty_check_job', 'calculate_depreciation', 'calculate_card_kit_cost', 'get_aggregated_metrics',
      'get_user_role_in_workspace', 'get_workspace_plan', 'check_rate_limit'])
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO postgres, service_role', f.sig);
  END LOOP;
END $$;

-- as telas usam estas duas (criar fluxo padrao e arrumar a ordem dos espacos): continuam para quem e do workspace,
-- e deixam de funcionar sem login ou em workspace alheio
ALTER FUNCTION public.create_default_workflow(uuid, uuid) RENAME TO create_default_workflow__impl;
ALTER FUNCTION public.fix_space_order(uuid) RENAME TO fix_space_order__impl;
REVOKE ALL ON FUNCTION public.create_default_workflow__impl(uuid, uuid), public.fix_space_order__impl(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_default_workflow__impl(uuid, uuid), public.fix_space_order__impl(uuid) TO postgres, service_role;

CREATE FUNCTION public.create_default_workflow(p_workspace_id uuid, p_created_by uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  perform public._guarda_acesso(p_workspace_id, 'membro');
  return public.create_default_workflow__impl(p_workspace_id, p_created_by);
end $$;

CREATE FUNCTION public.fix_space_order(p_workspace_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  perform public._guarda_acesso(p_workspace_id, 'membro');
  return public.fix_space_order__impl(p_workspace_id);
end $$;

REVOKE ALL ON FUNCTION public.create_default_workflow(uuid, uuid), public.fix_space_order(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_default_workflow(uuid, uuid), public.fix_space_order(uuid) TO postgres, authenticated, service_role;

-- usada por uma politica de workspace_members: continua para quem esta logado, nunca sem login
REVOKE EXECUTE ON FUNCTION public.get_user_email(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_email(uuid) TO postgres, authenticated, service_role;

-- tela de impostos: passa a respeitar as regras de acesso de quem chama (quem nao ve financeiro nao le a configuracao)
ALTER FUNCTION public.calculate_taxes(uuid, numeric, date) SECURITY INVOKER;
REVOKE EXECUTE ON FUNCTION public.calculate_taxes(uuid, numeric, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.calculate_taxes(uuid, numeric, date) TO postgres, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
