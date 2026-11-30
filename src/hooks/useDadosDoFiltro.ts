import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useCardMemberAssignments } from '@/hooks/useCardMemberAssignments';
import type { FilterQuery } from '@/hooks/useCardFilters';
import { agruparPorCard, type DadosDoFiltro } from '@/lib/cards/filtrarCards';
import { buscarTudo } from '@/lib/supabase/buscarTudo';

/** Busca, so quando o filtro pede, o que o filtro precisa e nao esta no card. */
export function useDadosDoFiltro(query: FilterQuery) {
  const { currentWorkspace } = useWorkspace();
  const wsId = currentWorkspace?.id;
  const porEnvolvido = !!query.people?.involved?.length;
  const porPessoa = porEnvolvido || !!query.people?.assignee?.length;
  const semChecklist = !!query.quality?.no_checklist;
  const soBloqueados = !!query.status?.blocked_only;

  // O mesmo cache que o quadro ja usa para desenhar os avatares.
  const vinculos = useCardMemberAssignments({ includeInactive: true });

  const checklists = useQuery({
    queryKey: ['filtro-checklists', wsId],
    enabled: !!wsId && (porEnvolvido || semChecklist),
    staleTime: 30_000,
    queryFn: () =>
      buscarTudo<{ card_id: string | null; assignee_id: string | null }>((de, ate) =>
        supabase.from('checklists').select('card_id, assignee_id').order('id').range(de, ate),
      ),
  });

  const bloqueios = useQuery({
    queryKey: ['filtro-bloqueados', wsId],
    enabled: !!wsId && soBloqueados,
    staleTime: 30_000,
    queryFn: async () => {
      // Bloqueado: depende de um card que ainda nao foi entregue.
      const { data: deps, error } = await supabase
        .from('dependencies')
        .select('dependent_card_id, blocking_card_id')
        .eq('workspace_id', wsId!)
        .not('dependent_card_id', 'is', null);
      if (error) throw error;
      const bloqueadores = [...new Set((deps ?? []).map(d => d.blocking_card_id).filter(Boolean))] as string[];
      const concluidos = new Set<string>();
      if (bloqueadores.length) {
        const { data: cards, error: erroCards } = await supabase.from('cards').select('id, status, completed_at').in('id', bloqueadores);
        if (erroCards) throw erroCards;
        (cards ?? []).forEach(c => {
          if (c.completed_at || c.status === 'delivered' || c.status === 'archived') concluidos.add(c.id);
        });
      }
      return (deps ?? []).filter(d => d.blocking_card_id && !concluidos.has(d.blocking_card_id)).map(d => d.dependent_card_id as string);
    },
  });

  const dados = useMemo<DadosDoFiltro>(
    () => ({
      responsaveis: vinculos.data ? agruparPorCard(vinculos.data.map(v => ({ card_id: v.card_id, pessoa: v.user_id }))) : undefined,
      itensDeChecklist: checklists.data ? agruparPorCard(checklists.data.map(c => ({ card_id: c.card_id, pessoa: c.assignee_id }))) : undefined,
      comChecklist: checklists.data ? new Set(checklists.data.map(c => c.card_id as string)) : undefined,
      bloqueados: bloqueios.data ? new Set(bloqueios.data) : undefined,
    }),
    [vinculos.data, checklists.data, bloqueios.data],
  );

  return {
    dados,
    carregando: (porPessoa && vinculos.isLoading) || ((porEnvolvido || semChecklist) && checklists.isLoading) || (soBloqueados && bloqueios.isLoading),
    erro: (porPessoa && vinculos.error) || ((porEnvolvido || semChecklist) && checklists.error) || (soBloqueados && bloqueios.error) || null,
  };
}
