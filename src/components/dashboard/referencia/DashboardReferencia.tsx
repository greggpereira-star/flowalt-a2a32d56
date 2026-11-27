import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { differenceInMinutes, subDays } from 'date-fns';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { QuickActionMenu } from '@/components/dashboard/QuickActionMenu';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useDashboardData } from '@/hooks/dashboard/useDashboardData';
import { useEscopoDoMembro } from '@/hooks/dashboard/useEscopoDoMembro';
import type { Escopo, ModoDeEscopo } from '@/lib/dashboard/escopo';
import { OPCOES_PERIODO, useDashboardFilters } from '@/hooks/dashboard/useDashboardFilters';
import { usePermissions } from '@/hooks/usePermissions';
import { getEventTypeStyle } from '@/lib/agenda/eventTypes';
import { selecionarPrioridadeDoDia } from '@/lib/dashboard/dashboard-priority';
import { alertasImediatos, atrasadosEm, serieDeHoras, type CardDoPainel } from '@/lib/dashboard/geral-metrics';
import { cn } from '@/lib/utils';
import { IndicadoresDoTopo } from './IndicadoresDoTopo';
import { PainelDeHoje, type EventoDeHoje } from './PainelDeHoje';
import { DistribuicaoPorStatus, HorasPorDia } from './Graficos';
import { CardsAtrasados, GargalosPorEspaco, SaudeDosClientes } from './BlocosDeBaixo';

/** Enquanto o recorte da pessoa nao chega, nada entra na conta (em vez de piscar o workspace inteiro). */
const NADA: Escopo = { modo: 'minhas', usuarioId: '', meusCards: new Set(), espacos: new Set() };

/**
 * Visao geral do workspace, na composicao da referencia: cinco indicadores, o painel de hoje, horas e status,
 * e a faixa de saude dos clientes, atrasados e gargalos. Todos os numeros saem do banco; o que nao tem dado diz isso.
 */
export function DashboardReferencia() {
  const { currentWorkspace } = useWorkspace();
  const permissoes = usePermissions();
  const { period, periodId, selecionarPeriodo, agora } = useDashboardFilters('esta_semana');
  // Quem executa ve a mesma tela recortada nas proprias demandas ou no proprio setor. Quem coordena comeca no workspace
  // inteiro e pode usar os mesmos recortes.
  const membro = !permissoes.canViewCoordination;
  const [escolha, setEscolha] = useState<'tudo' | ModoDeEscopo | null>(null);
  const modo = escolha ?? (membro ? 'minhas' : 'tudo');
  const recortado = modo !== 'tudo';
  const recorte = useEscopoDoMembro(recortado, modo === 'setor' ? 'setor' : 'minhas', agora);
  const escopo = useMemo(() => (recorte.escopo ? { ...recorte.escopo, soMinhasHoras: membro } : undefined), [recorte.escopo, membro]);
  const dados = useDashboardData(period, agora, undefined, recortado ? escopo ?? NADA : undefined);
  const carregando = dados.isLoading || recorte.carregando;
  const espacosVisiveis = recortado ? dados.espacos.filter(e => recorte.escopo?.espacos.has(e.id)) : dados.espacos;
  const mostraClientes = permissoes.canViewClientFinancials && !recortado;
  const opcoes: ['tudo' | ModoDeEscopo, string][] = [['minhas', 'Minhas demandas'], ['setor', 'Meu setor']];
  if (!membro) opcoes.unshift(['tudo', 'Workspace']);

  const cards = dados.cards as CardDoPainel[];
  const nomeEspaco = useMemo(() => new Map(dados.espacos.map(e => [e.id, e.name])), [dados.espacos]);
  const espacoDoCard = useMemo(() => new Map(cards.map(c => [c.id, c.space_id])), [cards]);

  const agenda = useMemo<EventoDeHoje[]>(() => {
    const proximoId = dados.agenda.find(e => new Date(e.start_time) >= agora)?.id;
    return dados.agenda.map(e => {
      const minutos = differenceInMinutes(new Date(e.start_time), agora);
      return {
        id: e.id,
        title: e.title,
        startTime: e.start_time,
        durationMinutes: e.end_time ? differenceInMinutes(new Date(e.end_time), new Date(e.start_time)) : null,
        isNext: e.id === proximoId,
        startingSoon: minutos >= 0 && minutos <= 30,
        categoria: (e.space_id && nomeEspaco.get(e.space_id)) || getEventTypeStyle((e as { event_type?: string | null }).event_type).label,
      };
    });
  }, [dados.agenda, agora, nomeEspaco]);
  const proximo = agenda.find(e => e.isNext) ?? null;

  const prioridade = selecionarPrioridadeDoDia({
    overdueCards: dados.overdueCards,
    upcomingDeliveries: dados.upcomingDeliveries,
    nextEvent: proximo ?? undefined,
    pendingApprovals: dados.pendingApprovals,
    approvalOldestHours: dados.approvalOldestHours,
    agora,
  });
  const alertas = alertasImediatos({
    vencemHoje: dados.dueTodayCount,
    criticos: dados.overdueCards.filter(c => c.overdueDays >= 3).length,
    aprovacoesMinhas: dados.pendingApprovals,
    emRevisao: cards.filter(c => c.status === 'review').length,
  });

  const serie = useMemo(
    () => serieDeHoras(dados.apontamentos, new Date(period.start), new Date(period.end), agora),
    [dados.apontamentos, period.start, period.end, agora],
  );
  const atrasadosPorEspaco = useMemo(() => {
    const m = new Map<string, number>();
    dados.overdueCards.forEach(c => {
      const e = espacoDoCard.get(c.cardId);
      if (e) m.set(e, (m.get(e) ?? 0) + 1);
    });
    return m;
  }, [dados.overdueCards, espacoDoCard]);

  const configurada = (currentWorkspace?.settings as { meta_horas_semana?: unknown } | null | undefined)?.meta_horas_semana;
  const metaHoras = typeof configurada === 'number' && configurada > 0 ? configurada : null;

  const visoes = [
    { rotulo: 'Geral', para: '/dashboard', ativa: true, mostra: true },
    { rotulo: 'Executiva', para: '/dashboard?visao=executiva', ativa: false, mostra: permissoes.canViewPartners },
    { rotulo: 'Time', para: '/dashboard?visao=time', ativa: false, mostra: permissoes.canViewCoordination },
    { rotulo: 'Meu desempenho', para: '/dashboard?visao=meu', ativa: false, mostra: true },
  ].filter(v => v.mostra);

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-3 px-4 pb-24 pt-4 sm:px-5 sm:pb-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold leading-tight tracking-tight">Dashboard</h1>
          <p className="truncate text-sm text-muted-foreground">
            {!recortado
              ? `Visão geral do workspace ${currentWorkspace?.name ?? ''}`
              : modo === 'minhas'
                ? 'Suas demandas'
                : recorte.nomesDoSetor.length
                  ? `Seu setor: ${recorte.nomesDoSetor.join(', ')}`
                  : 'Seu setor: nenhum espaço com cards seus nos últimos 90 dias'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="O que mostrar" className="flex items-center gap-0.5 rounded-xl border border-border/60 bg-card p-1 shadow-sm">
            {opcoes.map(([chave, rotulo]) => (
              <button key={chave} type="button" aria-pressed={modo === chave} onClick={() => setEscolha(chave)} className={cn('rounded-lg px-2.5 py-1.5 text-[13px] font-semibold', modo === chave ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                {rotulo}
              </button>
            ))}
          </div>
          <nav aria-label="Visões do Dashboard" className="flex items-center gap-0.5 rounded-xl border border-border/60 bg-card p-1 shadow-sm">
            {visoes.map(v => (
              <Link key={v.rotulo} to={v.para} aria-current={v.ativa ? 'page' : undefined} className={cn('rounded-lg px-2.5 py-1.5 text-[13px] font-semibold', v.ativa ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                {v.rotulo}
              </Link>
            ))}
          </nav>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-10 gap-2 rounded-xl border-border/60 bg-card px-3.5 font-semibold shadow-sm">
                <CalendarDays className="h-4 w-4" aria-hidden /> {period.label} <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {OPCOES_PERIODO.map(op => (
                <DropdownMenuItem key={op.id} onClick={() => selecionarPeriodo(op.id)} className={op.id === periodId ? 'font-semibold' : undefined}>{op.label}</DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <QuickActionMenu />
        </div>
      </header>

      {(dados.error || recorte.erro) && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
          <p className="font-medium text-destructive">Não foi possível carregar alguns indicadores.</p>
          <p className="text-muted-foreground">Os blocos abaixo podem estar incompletos.</p>
        </div>
      )}

      <IndicadoresDoTopo resumo={dados.summary} carregando={carregando} semanaAtual={periodId === 'esta_semana'} atrasadosHa7Dias={atrasadosEm(cards, subDays(agora, 7))} metaHoras={metaHoras} proximo={proximo} horasDoTime={recortado && !membro ? dados.horasDoTime : undefined} soMinhasHoras={membro} />

      <PainelDeHoje agora={agora} prioridade={prioridade} agenda={agenda} entregas={dados.upcomingDeliveries} alertas={alertas} carregando={carregando} destinoAlertas={permissoes.canViewCoordination && !recortado ? '/coordination' : '/tasks?filter=overdue'} />

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,0.86fr)_minmax(0,1fr)]">
        <HorasPorDia serie={serie} carregando={carregando} comPessoas={!membro} />
        <DistribuicaoPorStatus cards={cards} espacos={espacosVisiveis} carregando={carregando} />
      </div>

      <div className={cn('grid grid-cols-1 gap-3 lg:grid-cols-2', mostraClientes ? 'xl:grid-cols-3' : membro ? 'lg:grid-cols-1 xl:grid-cols-1' : 'xl:grid-cols-2')}>
        {mostraClientes && <SaudeDosClientes />}
        <CardsAtrasados cards={dados.overdueCards} espacoDoCard={espacoDoCard} carregando={carregando} />
        {!membro && <GargalosPorEspaco espacos={espacosVisiveis} atrasados={atrasadosPorEspaco} carregando={carregando} verTodos="/coordination" />}
      </div>
    </div>
  );
}
