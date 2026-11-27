import { useSearchParams } from 'react-router-dom';
import { DashboardExecutor } from '@/components/dashboard/executor/DashboardExecutor';
import { DashboardCoordenacao } from '@/components/dashboard/coordenacao/DashboardCoordenacao';
import { DashboardExecutiva } from '@/components/dashboard/executiva/DashboardExecutiva';
import { DashboardReferencia } from '@/components/dashboard/referencia/DashboardReferencia';
import { AppLayout } from '@/components/layout/AppLayout';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { usePermissions } from '@/hooks/usePermissions';

/**
 * O Dashboard e as quatro visões:
 *  - Geral (padrão de todos): a tela da referência. Quem coordena e os sócios veem o workspace; quem executa vê
 *    as próprias demandas ou o próprio setor;
 *  - Executiva (?visao=executiva, só sócios): caixa, resultado, carteira de clientes e decisões;
 *  - Time (?visao=time): tendência, pessoas, tempo por etapa, retrabalho e capacidade;
 *  - Meu desempenho (?visao=meu): só os cards da pessoa.
 */
export default function DashboardV2() {
  const permissoes = usePermissions();
  const { loading } = useWorkspace();
  const [params] = useSearchParams();
  const gestao = permissoes.canViewCoordination;
  const visao = params.get('visao');

  // Enquanto o papel não carrega, nada de piscar a visão errada.
  if (loading) {
    return (
      <AppLayout>
        <div className="mx-auto w-full max-w-[1240px] px-4 pt-8 sm:px-8">
          <div className="h-8 w-56 animate-pulse rounded-lg bg-muted" />
        </div>
      </AppLayout>
    );
  }

  if (visao === 'meu') {
    return (
      <AppLayout>
        <DashboardExecutor podeVerGeral={gestao} pessoaId={gestao ? params.get('pessoa') ?? undefined : undefined} />
      </AppLayout>
    );
  }

  if (gestao && visao === 'time') {
    return (
      <AppLayout>
        <DashboardCoordenacao />
      </AppLayout>
    );
  }

  if (visao === 'executiva' && permissoes.canViewPartners) {
    return (
      <AppLayout>
        <DashboardExecutiva />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <DashboardReferencia />
    </AppLayout>
  );
}
