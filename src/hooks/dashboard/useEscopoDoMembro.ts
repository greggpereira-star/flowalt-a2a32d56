import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { supabase } from '@/integrations/supabase/client';
import { espacosDoSetor, type Escopo, type ModoDeEscopo } from '@/lib/dashboard/escopo';

/** Cards e setor de quem esta logado. `escopo` so existe quando as consultas terminaram, para a tela nunca piscar o workspace inteiro. */
export function useEscopoDoMembro(ativo: boolean, modo: ModoDeEscopo, agora: Date) {
  const { user } = useAuth();
  const { currentWorkspace } = useWorkspace();
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-escopo', currentWorkspace?.id, user?.id],
    enabled: ativo && !!currentWorkspace?.id && !!user?.id,
    staleTime: 60_000,
    queryFn: async () => {
      const ws = currentWorkspace!.id;
      const [vinculos, eu, espacos] = await Promise.all([
        supabase.from('card_members').select('card_id, cards!inner(space_id, created_at, workspace_id)').eq('user_id', user!.id).eq('cards.workspace_id', ws),
        supabase.from('workspace_members').select('department').eq('workspace_id', ws).eq('user_id', user!.id).maybeSingle(),
        supabase.from('spaces').select('id, name').eq('workspace_id', ws),
      ]);
      const erro = vinculos.error || eu.error || espacos.error;
      if (erro) throw erro;
      return {
        meus: (vinculos.data ?? []).map((v: any) => ({ id: v.card_id as string, space_id: v.cards?.space_id ?? null, created_at: v.cards?.created_at as string })),
        departamento: (eu.data as { department?: string | null } | null)?.department ?? null,
        espacos: (espacos.data ?? []) as { id: string; name: string }[],
      };
    },
  });

  const resultado = useMemo(() => {
    if (!data || !user?.id) return { escopo: undefined as Escopo | undefined, nomesDoSetor: [] as string[] };
    const ids = espacosDoSetor(data.departamento, data.espacos, data.meus, agora);
    return {
      escopo: { modo, usuarioId: user.id, meusCards: new Set(data.meus.map(c => c.id)), espacos: new Set(ids) } as Escopo,
      nomesDoSetor: data.espacos.filter(e => ids.includes(e.id)).map(e => e.name),
    };
  }, [data, modo, user?.id, agora]);

  return { ...resultado, carregando: ativo && isLoading, erro: error };
}
