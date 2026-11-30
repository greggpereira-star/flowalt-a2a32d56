// Filtros do quadro (regra pura, testada). Quem e responsavel por um card esta em `card_members`; `cards.owner_id` e um
// campo antigo, vazio nos cards em aberto. Filtrar so por ele esvaziava o quadro inteiro.
import { endOfDay, endOfWeek, isSameDay, startOfDay, startOfWeek } from 'date-fns';
import type { FilterQuery } from '@/hooks/useCardFilters';
import { ehAtrasado } from '@/lib/metrics/definicoes';

export interface CardFiltravel {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  urgency?: string | null;
  due_date?: string | null;
  completed_at?: string | null;
  client_id?: string | null;
  owner_id?: string | null;
  created_by?: string | null;
  briefing_completed?: boolean | null;
}

/** Dados de outras tabelas. Enquanto um deles nao chega (undefined), o filtro que depende dele nao se aplica. */
export interface DadosDoFiltro {
  /** card -> responsaveis (card_members). */
  responsaveis?: Map<string, Set<string>>;
  /** card -> pessoas com item de checklist atribuido. */
  itensDeChecklist?: Map<string, Set<string>>;
  comChecklist?: Set<string>;
  bloqueados?: Set<string>;
}

export function agruparPorCard(linhas: { card_id: string | null; pessoa: string | null }[]): Map<string, Set<string>> {
  const m = new Map<string, Set<string>>();
  linhas.forEach(({ card_id, pessoa }) => {
    if (!card_id || !pessoa) return;
    if (!m.has(card_id)) m.set(card_id, new Set());
    m.get(card_id)!.add(pessoa);
  });
  return m;
}

const temAlguem = (grupo: Set<string> | undefined, pessoas: string[]) => !!grupo && pessoas.some(p => grupo.has(p));

/** Responsavel: esta no card (card_members) ou e o dono dos cards antigos. */
export function ehResponsavel(c: CardFiltravel, pessoas: string[], d: DadosDoFiltro): boolean {
  return temAlguem(d.responsaveis?.get(c.id), pessoas) || (!!c.owner_id && pessoas.includes(c.owner_id));
}

/** Envolvido: responsavel, quem criou ou quem tem item de checklist no card. */
export function estaEnvolvido(c: CardFiltravel, pessoas: string[], d: DadosDoFiltro): boolean {
  return ehResponsavel(c, pessoas, d) || (!!c.created_by && pessoas.includes(c.created_by)) || temAlguem(d.itensDeChecklist?.get(c.id), pessoas);
}

function noPrazoEscolhido(c: CardFiltravel, tempo: NonNullable<FilterQuery['time']>, agora: Date): boolean {
  if (tempo.due === 'none') return !c.due_date;
  if (!c.due_date) return false;
  const vence = new Date(c.due_date);
  switch (tempo.due) {
    case 'today':
      return isSameDay(vence, agora);
    case 'week':
      return vence >= startOfWeek(agora, { weekStartsOn: 1 }) && vence <= endOfWeek(agora, { weekStartsOn: 1 });
    case 'overdue':
      return ehAtrasado(c as Parameters<typeof ehAtrasado>[0], agora);
    case 'range':
      return (!tempo.due_from || vence >= startOfDay(new Date(tempo.due_from))) && (!tempo.due_to || vence <= endOfDay(new Date(tempo.due_to)));
    default:
      return true;
  }
}

export function filtrarCards<T extends CardFiltravel>(cards: T[], q: FilterQuery, d: DadosDoFiltro = {}, agora: Date = new Date()): T[] {
  const busca = q.search?.toLowerCase();
  const status = q.status?.card_status;
  const urgencias: string[] | undefined = q.priority?.urgency;
  const responsavel = q.people?.assignee;
  const envolvido = q.people?.involved;
  const clientes = q.context?.client_id;

  return cards.filter(c => {
    if (busca && !c.title.toLowerCase().includes(busca) && !c.description?.toLowerCase().includes(busca)) return false;
    if (status?.length && !status.includes(c.status)) return false;
    if (urgencias?.length && !urgencias.includes(c.urgency ?? '')) return false;
    if (responsavel?.length && d.responsaveis && !ehResponsavel(c, responsavel, d)) return false;
    if (envolvido?.length && d.responsaveis && d.itensDeChecklist && !estaEnvolvido(c, envolvido, d)) return false;
    if (clientes?.length && !(c.client_id && clientes.includes(c.client_id))) return false;
    if (q.quality?.briefing_pending && c.briefing_completed) return false;
    if (q.quality?.no_checklist && d.comChecklist?.has(c.id)) return false;
    if (q.status?.blocked_only && d.bloqueados && !d.bloqueados.has(c.id)) return false;
    if (q.status?.done_only && !(c.completed_at || c.status === 'delivered')) return false;
    if (q.time?.due && !noPrazoEscolhido(c, q.time, agora)) return false;
    return true;
  });
}
