export type Regime = 'Puro' | 'Híbrido' | 'A definir';
export type StatusSolicitacao = 'Pendente' | 'Em análise' | 'Concluído';

export interface Solicitacao {
  id: number;
  protocolo: string;
  empresa: string;
  regime: Regime;
  status: StatusSolicitacao;
  responsavel: string;
  prazo: string;
  observacao: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface NovaSolicitacao {
  empresa: string;
  regime: Regime;
  status: StatusSolicitacao;
  responsavel: string;
  prazo: string;
  observacao: string;
}

export interface Resumo {
  total: number;
  pendentes: number;
  emAnalise: number;
  concluidas: number;
}

export interface Filtros {
  status?: string;
  regime?: string;
  busca?: string;
}

export const REGIMES: Regime[] = ['Puro', 'Híbrido', 'A definir'];
export const STATUS: StatusSolicitacao[] = ['Pendente', 'Em análise', 'Concluído'];
