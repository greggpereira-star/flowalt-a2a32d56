// Visao geral do Dashboard: regras puras, sem rede nem React, para poderem ser testadas.
import { addDays, format, startOfDay } from 'date-fns';
import { ehEncerrado } from '@/lib/metrics/definicoes';
import type { OperationalAlert } from '@/lib/dashboard/dashboard-types';

export interface CardDoPainel {
  id: string;
  status: string;
  space_id: string | null;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
}

/** Quantos cards estavam atrasados num instante passado: ja existiam, o prazo tinha vencido e ainda nao estavam concluidos. */
export function atrasadosEm(cards: CardDoPainel[], instante: Date): number {
  const t = instante.getTime();
  return cards.filter(c => {
    if (!c.due_date || new Date(c.created_at).getTime() > t || new Date(c.due_date).getTime() >= t) return false;
    if (!ehEncerrado(c)) return true;
    // encerrado hoje, mas so depois do instante: naquele momento ainda estava aberto
    return !!c.completed_at && new Date(c.completed_at).getTime() > t;
  }).length;
}

export interface Apontamento {
  started_at: string | null;
  duration_seconds: number | null;
  is_running: boolean | null;
  user_id?: string | null;
}

export interface DiaDeHoras {
  dia: string;
  horas: number;
  pessoas: number;
}

/** Todos os dias da janela (inclusive os zerados), no fuso do navegador. O cronometro em andamento conta ate agora. */
export function serieDeHoras(apontamentos: Apontamento[], inicio: Date, fim: Date, agora: Date): DiaDeHoras[] {
  const dias = new Map<string, { seg: number; quem: Set<string> }>();
  for (let d = startOfDay(inicio); d <= fim; d = addDays(d, 1)) dias.set(format(d, 'yyyy-MM-dd'), { seg: 0, quem: new Set() });
  apontamentos.forEach(a => {
    if (!a.started_at) return;
    const alvo = dias.get(format(new Date(a.started_at), 'yyyy-MM-dd'));
    if (!alvo) return;
    alvo.seg += a.is_running ? Math.max(0, (agora.getTime() - new Date(a.started_at).getTime()) / 1000) : (a.duration_seconds ?? 0);
    if (a.user_id) alvo.quem.add(a.user_id);
  });
  return [...dias.entries()].map(([dia, v]) => ({ dia, horas: Math.round((v.seg / 3600) * 10) / 10, pessoas: v.quem.size }));
}

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

/** Ate 3 alertas: vencem hoje, criticos e aprovacoes. So entra o que tem contagem maior que zero. */
export function alertasImediatos(e: { vencemHoje: number; criticos: number; aprovacoesMinhas: number; emRevisao: number }): OperationalAlert[] {
  const r: OperationalAlert[] = [];
  if (e.vencemHoje > 0) {
    r.push({ id: 'vencem-hoje', severity: 'critical', title: `${e.vencemHoje} ${plural(e.vencemHoje, 'card vence', 'cards vencem')} hoje`, description: 'Requerem sua atenção', route: '/tasks?filter=due-soon' });
  }
  if (e.criticos > 0) {
    r.push({ id: 'criticos', severity: 'warning', title: `${e.criticos} ${plural(e.criticos, 'card crítico', 'cards críticos')}`, description: 'Atrasados há 3 dias ou mais', route: '/tasks?filter=overdue' });
  }
  if (e.aprovacoesMinhas > 0) {
    r.push({ id: 'aprovacoes', severity: 'info', title: `${e.aprovacoesMinhas} ${plural(e.aprovacoesMinhas, 'aprovação pendente', 'aprovações pendentes')}`, description: 'Aguardando sua revisão', route: '/approvals' });
  } else if (e.emRevisao > 0) {
    r.push({ id: 'revisao', severity: 'info', title: `${e.emRevisao} ${plural(e.emRevisao, 'card em revisão', 'cards em revisão')}`, description: 'Aguardando avaliação', route: '/tasks?status=review' });
  }
  return r.slice(0, 3);
}

export interface EspacoDoPainel {
  id: string;
  name: string;
  icon?: string | null;
  color?: string | null;
  is_archived?: boolean | null;
  is_system?: boolean | null;
}

export interface LinhaDeGargalo {
  id: string;
  nome: string;
  icone: string | null;
  cor: string | null;
  atrasados: number;
  /** Largura da barra, relativa ao espaco com mais atrasos (0 a 100). */
  pct: number;
}

/** Espacos ordenados por atrasos (os zerados tambem aparecem) e a frase de concentracao. */
export function gargalosPorEspaco(espacos: EspacoDoPainel[], atrasadosPorEspaco: Map<string, number>, limite = 5): { linhas: LinhaDeGargalo[]; insight: { nome: string; pct: number } | null } {
  const visiveis = espacos.filter(e => !e.is_archived && (!e.is_system || (atrasadosPorEspaco.get(e.id) ?? 0) > 0));
  const maior = Math.max(0, ...visiveis.map(e => atrasadosPorEspaco.get(e.id) ?? 0));
  const total = visiveis.reduce((s, e) => s + (atrasadosPorEspaco.get(e.id) ?? 0), 0);
  const ordenadas = visiveis
    .map(e => {
      const n = atrasadosPorEspaco.get(e.id) ?? 0;
      return { id: e.id, nome: e.name, icone: e.icon ?? null, cor: e.color ?? null, atrasados: n, pct: maior > 0 ? Math.round((n / maior) * 100) : 0 };
    })
    .sort((a, b) => b.atrasados - a.atrasados || a.nome.localeCompare(b.nome, 'pt-BR'));
  const topo = ordenadas[0];
  return { linhas: ordenadas.slice(0, limite), insight: topo && total > 0 && topo.atrasados > 0 ? { nome: topo.nome, pct: Math.round((topo.atrasados / total) * 100) } : null };
}

export type EstadoDoCliente = 'healthy' | 'attention' | 'critical' | 'loss';

export interface ClienteDoPainel {
  id: string;
  nome: string;
  score: number;
  estado: EstadoDoCliente;
  logo?: string | null;
  cor?: string | null;
}

/** Contagem por semaforo, score medio e ate 3 clientes para mostrar: o melhor, um em atencao e o pior; completa com os de menor score. */
export function resumoDeClientes(clientes: ClienteDoPainel[]) {
  const saudaveis = clientes.filter(c => c.estado === 'healthy');
  const atencao = clientes.filter(c => c.estado === 'attention');
  const criticos = clientes.filter(c => c.estado === 'critical' || c.estado === 'loss');
  const media = clientes.length ? Math.round(clientes.reduce((s, c) => s + c.score, 0) / clientes.length) : 0;
  const porScore = [...clientes].sort((a, b) => a.score - b.score);
  const escolhidos: ClienteDoPainel[] = [];
  const incluir = (c?: ClienteDoPainel) => {
    if (c && !escolhidos.some(x => x.id === c.id)) escolhidos.push(c);
  };
  incluir([...saudaveis].sort((a, b) => b.score - a.score)[0]);
  incluir([...atencao].sort((a, b) => a.score - b.score)[0]);
  incluir([...criticos].sort((a, b) => a.score - b.score)[0]);
  porScore.forEach(c => escolhidos.length < 3 && incluir(c));
  return { saudaveis: saudaveis.length, atencao: atencao.length, criticos: criticos.length, media, destaques: escolhidos.slice(0, 3) };
}

/** "Venceu hoje" / "Venceu há 1 dia" / "Venceu há 7 dias" */
export function rotuloDeVencimento(diasDeAtraso: number): string {
  if (diasDeAtraso <= 0) return 'Venceu hoje';
  return `Venceu há ${diasDeAtraso} ${plural(diasDeAtraso, 'dia', 'dias')}`;
}
