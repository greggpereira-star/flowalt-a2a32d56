import React from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { AlertTriangle, CalendarDays, Clock, LayoutGrid, PlayCircle, Timer, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { getCardStatusLabel } from '@/lib/cards/cardStatusLabels';
import type { DashboardDelta, DashboardSummary } from '@/lib/dashboard/dashboard-types';
import { cn } from '@/lib/utils';

type Tom = 'azul' | 'verde' | 'vermelho' | 'violeta' | 'laranja';

const TONS: Record<Tom, { icone: string; caixa: string }> = {
  azul: { icone: 'bg-primary/10 text-primary', caixa: 'border-border/60 bg-card' },
  verde: { icone: 'bg-emerald-500/10 text-emerald-600', caixa: 'border-border/60 bg-card' },
  vermelho: { icone: 'bg-red-500/10 text-red-600', caixa: 'border-red-500/30 bg-gradient-to-br from-card to-red-500/[0.07]' },
  violeta: { icone: 'bg-violet-500/10 text-violet-600', caixa: 'border-border/60 bg-card' },
  laranja: { icone: 'bg-orange-500/10 text-orange-600', caixa: 'border-orange-500/25 bg-gradient-to-br from-card to-orange-500/[0.07]' },
};

function Indicador({ rotulo, valor, legenda, icone: Icone, tom, para, canto, rodape }: {
  rotulo: string; valor: React.ReactNode; legenda: string; icone: LucideIcon; tom: Tom; para: string; canto?: React.ReactNode; rodape: React.ReactNode;
}) {
  return (
    <Link
      to={para}
      className={cn('flex min-w-0 flex-col overflow-hidden rounded-2xl border shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', TONS[tom].caixa)}
    >
      <span className="flex flex-1 items-start gap-3.5 px-3.5 py-3">
        <span className={cn('hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl sm:flex', TONS[tom].icone)}>
          <Icone className="h-5 w-5" strokeWidth={2} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold">{rotulo}</span>
          <span className={cn('block text-[26px] font-extrabold leading-tight tabular-nums tracking-tight', tom === 'vermelho' && 'text-foreground')}>{valor}</span>
          <span className="block truncate text-xs text-muted-foreground">{legenda}</span>
        </span>
        {canto}
      </span>
      <span className="flex min-h-8 flex-wrap items-center gap-x-1.5 border-t border-border/50 px-3.5 py-1 text-xs text-muted-foreground">{rodape}</span>
    </Link>
  );
}

/** "+12% vs período anterior", verde quando a mudanca e boa e vermelho quando e ruim. */
function Variacao({ delta, sufixo }: { delta?: DashboardDelta; sufixo: string }) {
  if (!delta || delta.absolute === 0) return <span>Sem variação {sufixo}</span>;
  const subiu = delta.absolute > 0;
  const bom = subiu === delta.higherIsBetter;
  const Seta = subiu ? TrendingUp : TrendingDown;
  const texto = delta.percent === null ? `${subiu ? '+' : ''}${delta.absolute}` : `${subiu ? '+' : ''}${delta.percent.toFixed(0)}%`;
  return (
    <>
      <span className={cn('inline-flex items-center gap-1 font-bold', bom ? 'text-emerald-600' : 'text-red-600')}>
        <Seta className="h-3.5 w-3.5" aria-hidden /> {texto}
      </span>
      <span className="truncate">{sufixo}</span>
    </>
  );
}

export function IndicadoresDoTopo({ resumo, carregando, semanaAtual, atrasadosHa7Dias, metaHoras, proximo, horasDoTime, soMinhasHoras }: {
  resumo: DashboardSummary;
  carregando: boolean;
  /** true quando o periodo escolhido e "esta semana" (muda o rotulo das horas). */
  semanaAtual: boolean;
  atrasadosHa7Dias: number;
  /** Meta de horas da semana do workspace; null quando ninguem definiu. */
  metaHoras: number | null;
  proximo?: { title: string; startTime: string } | null;
  /** No recorte de quem coordena, o numero e o do recorte e a barra mostra o time rumo a meta. */
  horasDoTime?: number;
  /** Sem cargo de gestao: so as proprias horas, sem meta nem total do time. */
  soMinhasHoras?: boolean;
}) {
  const grade = 'grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1';
  if (carregando) {
    return (
      <div className={grade}>
        {[0, 1, 2, 3, 4].map(i => (
          <Skeleton key={i} className="h-[116px] rounded-2xl" />
        ))}
      </div>
    );
  }
  const horas = resumo.trackedMinutes / 60;
  const pctProducao = resumo.totalCards > 0 ? Math.round((resumo.productionCards / resumo.totalCards) * 100) : 0;
  const pctMeta = metaHoras ? Math.min(100, Math.round(((horasDoTime ?? horas) / metaHoras) * 100)) : 0;
  const difAtraso = resumo.overdueCards - atrasadosHa7Dias;

  return (
    <div className={grade}>
      <Indicador rotulo="Total de Cards" valor={resumo.totalCards} legenda={`${resumo.completedCards} ${resumo.completedCards === 1 ? 'entregue' : 'entregues'}`} icone={LayoutGrid} tom="azul" para="/tasks"
        rodape={<Variacao delta={resumo.deltas.totalCards} sufixo="criados vs período anterior" />} />
      <Indicador rotulo={getCardStatusLabel('in_progress')} valor={resumo.productionCards} legenda={`${pctProducao}% do total`} icone={PlayCircle} tom="verde" para="/tasks?status=in_progress"
        rodape={<Variacao delta={resumo.deltas.productionCards} sufixo="vs período anterior" />} />
      <Indicador rotulo="Atrasados" valor={resumo.overdueCards} legenda={resumo.overdueCards > 0 ? 'Precisa de atenção' : 'Nenhuma pendência'} icone={Clock} tom={resumo.overdueCards > 0 ? 'vermelho' : 'verde'} para="/tasks?filter=overdue"
        canto={difAtraso > 0 ? <TrendingUp className="h-4 w-4 shrink-0 text-red-600" aria-hidden /> : undefined}
        rodape={
          difAtraso === 0 ? <span>Igual a 7 dias atrás</span> : (
            <>
              <span className={cn('inline-flex items-center gap-1 font-bold', difAtraso > 0 ? 'text-red-600' : 'text-emerald-600')}>
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> {difAtraso > 0 ? '+' : ''}{difAtraso}
              </span>
              <span>vs 7 dias atrás</span>
            </>
          )
        } />
      <Indicador rotulo={semanaAtual ? 'Horas da Semana' : 'Horas do Período'} valor={`${horas.toFixed(1)}h`} legenda="Registradas até agora" icone={Timer} tom="violeta" para="/time"
        rodape={
          soMinhasHoras ? <span>Somente as suas horas</span> : metaHoras && semanaAtual ? (
            <>
              <span className="shrink-0">{horasDoTime == null ? `Meta: ${metaHoras}h/semana` : `Time: meta de ${metaHoras}h`}</span>
              <span className="mx-1 h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                <span className="block h-full rounded-full bg-violet-500" style={{ width: `${pctMeta}%` }} />
              </span>
              <span className="font-bold tabular-nums text-foreground">{pctMeta}%</span>
            </>
          ) : <span>{semanaAtual ? 'Meta semanal não configurada' : 'A meta é semanal'}</span>
        } />
      <Indicador rotulo="Agenda de Hoje" valor={resumo.todayAgendaCount} legenda="Eventos de hoje" icone={CalendarDays} tom="laranja" para="/calendar"
        rodape={proximo ? <span className="truncate">Próxima: <strong className="text-foreground">{format(new Date(proximo.startTime), 'HH:mm')}</strong> · <span className="text-foreground">{proximo.title}</span></span> : <span>Nada mais hoje</span>} />
    </div>
  );
}
