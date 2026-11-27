-- Dados de gestao nao aparecem para quem nao tem cargo de gestao (pedido de 27/11/2026).
-- Gestao = dono, admin ou coordenador (has_admin_access). Financeiro = can_view_financial (gestao + papel financeiro).
-- So muda regras de acesso. Nada e apagado.
BEGIN;

-- 1) Eventos internos: os de transacao carregam valores. Gravar continua; ler e de gestao/financeiro; alterar e apagar, de gestao.
DROP POLICY domain_events_workspace_access ON public.domain_events;
CREATE POLICY domain_events_insert_membro ON public.domain_events FOR INSERT TO authenticated WITH CHECK (public.is_workspace_member(auth.uid(), workspace_id));
CREATE POLICY domain_events_select_gestao ON public.domain_events FOR SELECT TO authenticated USING (public.can_view_financial(auth.uid(), workspace_id));
CREATE POLICY domain_events_update_gestao ON public.domain_events FOR UPDATE TO authenticated USING (public.has_admin_access(auth.uid(), workspace_id)) WITH CHECK (public.has_admin_access(auth.uid(), workspace_id));
CREATE POLICY domain_events_delete_gestao ON public.domain_events FOR DELETE TO authenticated USING (public.has_admin_access(auth.uid(), workspace_id));

-- 2) Horas: cada um ve as proprias; gestao (politica ja existente) e financeiro veem as do time.
DROP POLICY "Members can view time entries" ON public.time_entries;
CREATE POLICY time_entries_select_financeiro ON public.time_entries FOR SELECT TO authenticated USING (public.has_finance_access(auth.uid(), workspace_id));

-- 3) Uso do sistema por pessoa, retratos de indicadores e registros tecnicos
DROP POLICY "Users can view usage in their workspace" ON public.module_usage;
CREATE POLICY module_usage_select ON public.module_usage FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_admin_access(auth.uid(), workspace_id));
DROP POLICY "Members can view dashboard snapshots" ON public.dashboard_snapshots;
DROP POLICY "Users can view snapshots from their workspace" ON public.dashboard_snapshots;
DROP POLICY "Users can manage snapshots in their workspace" ON public.dashboard_snapshots;
CREATE POLICY dashboard_snapshots_select_gestao ON public.dashboard_snapshots FOR SELECT TO authenticated USING (public.can_view_financial(auth.uid(), workspace_id));
CREATE POLICY dashboard_snapshots_manage_gestao ON public.dashboard_snapshots FOR ALL TO authenticated USING (public.has_admin_access(auth.uid(), workspace_id)) WITH CHECK (public.has_admin_access(auth.uid(), workspace_id));
ALTER POLICY "Users can view logs from their workspace" ON public.application_logs USING (public.has_admin_access(auth.uid(), workspace_id));
ALTER POLICY system_metrics_select_authenticated ON public.system_metrics USING (public.has_admin_access(auth.uid(), workspace_id));

-- 4) Pessoas: cada um ve o que e seu; gestao ve tudo (politicas de gestao ja existentes)
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('collaborator_vacation_balance', 'Members can view vacation balance', 'vacation_balance_select_proprio'),
    ('collaborator_absences', 'Members can view absences', 'absences_select_proprio'),
    ('collaborator_benefits', 'Members can view benefits', 'benefits_select_proprio')) v(tabela, antiga, nova)
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.antiga, r.tabela);
    EXECUTE format($p$CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (
      public.can_view_sensitive_financial(auth.uid(), workspace_id) OR EXISTS (
        SELECT 1 FROM public.collaborator_details cd JOIN public.workspace_members wm ON wm.id = cd.member_id
        WHERE cd.id = %I.collaborator_id AND wm.user_id = auth.uid()))$p$, r.nova, r.tabela, r.tabela);
  END LOOP;
END $$;
ALTER POLICY "Members can view audit" ON public.collaborator_audit USING (public.can_view_sensitive_financial(auth.uid(), workspace_id));

-- 5) Financeiro
DROP POLICY "Users can view workspace sync logs" ON public.dda_sync_logs;
DROP POLICY "Members can view financial categories" ON public.financial_categories;
CREATE POLICY financial_categories_select_financeiro ON public.financial_categories FOR SELECT TO authenticated USING (public.can_view_financial(auth.uid(), workspace_id));
DROP POLICY "Users can view tax settings of their workspace" ON public.tax_settings;
CREATE POLICY tax_settings_select_financeiro ON public.tax_settings FOR SELECT TO authenticated USING (public.can_view_financial(auth.uid(), workspace_id));

-- 6) Comercial (AltControl): propostas, contratos, precos e custos so para gestao e financeiro
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['altcontrol_approval_rules', 'altcontrol_approvers', 'altcontrol_contracts', 'altcontrol_cost_params', 'altcontrol_levels', 'altcontrol_services', 'altcontrol_proposals'] LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I USING (public.can_view_financial(auth.uid(), workspace_id))', t || '_select', t);
  END LOOP;
END $$;
ALTER POLICY altcontrol_proposals_insert ON public.altcontrol_proposals WITH CHECK (public.can_view_financial(auth.uid(), workspace_id));

DO $$
DECLARE r record; regra text;
BEGIN
  FOR r IN SELECT p.tablename, p.policyname, p.cmd FROM pg_policies p WHERE p.schemaname = 'public' AND p.policyname = ANY (ARRAY[
    'altcontrol_contract_services_select', 'altcontrol_monthly_hours_select', 'altcontrol_monthly_hours_insert', 'altcontrol_monthly_hours_update',
    'altcontrol_proposal_history_select', 'altcontrol_proposal_history_insert', 'altcontrol_proposal_items_select', 'altcontrol_proposal_items_insert',
    'altcontrol_proposal_items_update', 'altcontrol_proposal_items_delete', 'altcontrol_approval_requests_insert'])
  LOOP
    IF r.tablename IN ('altcontrol_contract_services', 'altcontrol_monthly_hours') THEN
      regra := format('EXISTS (SELECT 1 FROM public.altcontrol_contracts c WHERE c.id = %I.contract_id AND public.can_view_financial(auth.uid(), c.workspace_id))', r.tablename);
    ELSE
      regra := format('EXISTS (SELECT 1 FROM public.altcontrol_proposals x WHERE x.id = %I.proposal_id AND public.can_view_financial(auth.uid(), x.workspace_id))', r.tablename);
    END IF;
    IF r.cmd = 'INSERT' THEN
      EXECUTE format('ALTER POLICY %I ON public.%I WITH CHECK (%s)', r.policyname, r.tablename, regra);
    ELSE
      EXECUTE format('ALTER POLICY %I ON public.%I USING (%s)', r.policyname, r.tablename, regra);
    END IF;
  END LOOP;
END $$;
ALTER POLICY altcontrol_approval_requests_select ON public.altcontrol_approval_requests USING (
  approver_id = auth.uid() OR EXISTS (SELECT 1 FROM public.altcontrol_proposals x WHERE x.id = altcontrol_approval_requests.proposal_id AND public.can_view_financial(auth.uid(), x.workspace_id)));
ALTER POLICY prop_docs_member_all ON public.altcontrol_proposal_docs
  USING (public.can_view_financial(auth.uid(), workspace_id)) WITH CHECK (public.can_view_financial(auth.uid(), workspace_id));
ALTER POLICY prop_doc_events_member_all ON public.altcontrol_proposal_doc_events
  USING (EXISTS (SELECT 1 FROM public.altcontrol_proposal_docs d WHERE d.id = altcontrol_proposal_doc_events.proposal_doc_id AND public.can_view_financial(auth.uid(), d.workspace_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.altcontrol_proposal_docs d WHERE d.id = altcontrol_proposal_doc_events.proposal_doc_id AND public.can_view_financial(auth.uid(), d.workspace_id)));

COMMIT;
