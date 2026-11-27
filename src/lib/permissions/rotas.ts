// Telas de gestao: quem pode abrir cada uma. O menu, a busca e as rotas usam esta mesma lista.
// Isto e a camada de tela; quem protege o dado e o banco (RLS).
import type { Permissions } from '@/hooks/usePermissions';

export type PermissaoDeRota = 'canViewCoordination' | 'canViewCommercial' | 'canViewFinancial';

export const ROTAS_DE_GESTAO: Record<string, PermissaoDeRota> = {
  '/coordination': 'canViewCoordination',
  '/analytics': 'canViewCoordination',
  '/people-analytics': 'canViewCoordination',
  '/regras': 'canViewCoordination',
  '/altcontrol': 'canViewCommercial',
  '/financial': 'canViewFinancial',
};

export function podeAcessar(rota: string, permissoes: Pick<Permissions, PermissaoDeRota>): boolean {
  const exigida = ROTAS_DE_GESTAO[rota];
  return exigida ? permissoes[exigida] : true;
}
