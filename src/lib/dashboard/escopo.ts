// Recorte do Dashboard para quem executa: "minhas demandas" ou "meu setor". E apresentacao, nao permissao:
// o acesso aos dados continua sendo o do banco (RLS).
import { subDays } from 'date-fns';

export type ModoDeEscopo = 'minhas' | 'setor';

export interface Escopo {
  modo: ModoDeEscopo;
  usuarioId: string;
  /** Cards em que a pessoa e responsavel. */
  meusCards: Set<string>;
  /** Espacos do setor da pessoa. */
  espacos: Set<string>;
  /** Quem nao tem cargo de gestao so ve as proprias horas, inclusive no recorte do setor. */
  soMinhasHoras?: boolean;
}

/** Janela usada para descobrir o setor quando o cadastro nao informa. */
export const DIAS_DO_SETOR = 90;

/**
 * Espacos do setor: o campo "setor" do cadastro, se bater com o nome de um espaco; senao, os espacos onde a pessoa
 * teve cards nos ultimos 90 dias.
 */
export function espacosDoSetor(
  departamento: string | null | undefined,
  espacos: { id: string; name: string }[],
  meusCards: { space_id: string | null; created_at: string }[],
  agora: Date,
): string[] {
  const dep = departamento?.trim().toLocaleLowerCase('pt-BR');
  if (dep) {
    const achados = espacos.filter(e => e.name.trim().toLocaleLowerCase('pt-BR') === dep).map(e => e.id);
    if (achados.length) return achados;
  }
  const desde = subDays(agora, DIAS_DO_SETOR).getTime();
  const existentes = new Set(espacos.map(e => e.id));
  return [...new Set(meusCards.filter(c => c.space_id && existentes.has(c.space_id) && new Date(c.created_at).getTime() >= desde).map(c => c.space_id as string))];
}

export function cardNoEscopo(c: { id: string; space_id: string | null }, e: Escopo): boolean {
  return e.modo === 'minhas' ? e.meusCards.has(c.id) : !!c.space_id && e.espacos.has(c.space_id);
}

/** Horas: as proprias, ou as apontadas em cards do setor. */
export function apontamentoNoEscopo(a: { user_id?: string | null; card_id?: string | null }, e: Escopo, cardsDoSetor: Set<string>): boolean {
  if (e.soMinhasHoras && a.user_id !== e.usuarioId) return false;
  return e.modo === 'minhas' ? a.user_id === e.usuarioId : !!a.card_id && cardsDoSetor.has(a.card_id);
}

/** Agenda: o que e meu (participo ou criei), o que e geral (sem espaco e sem participantes) e, no setor, os eventos dos espacos dele. */
export function eventoNoEscopo(ev: { created_by?: string | null; space_id?: string | null }, participantes: string[], e: Escopo): boolean {
  if (ev.created_by === e.usuarioId || participantes.includes(e.usuarioId)) return true;
  if (!ev.space_id && participantes.length === 0) return true;
  return e.modo === 'setor' && !!ev.space_id && e.espacos.has(ev.space_id);
}
