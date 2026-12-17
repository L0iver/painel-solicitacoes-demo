import type {
  Filtros,
  NovaSolicitacao,
  Resumo,
  Solicitacao,
  StatusSolicitacao,
} from './types';

async function tratar<T>(resposta: Response): Promise<T> {
  if (!resposta.ok) {
    let mensagem = `Erro ${resposta.status} na requisição`;
    try {
      const corpo = (await resposta.json()) as { erro?: string; detail?: string };
      if (corpo?.erro) mensagem = corpo.erro;
      if (corpo?.detail) mensagem = corpo.detail;
    } catch {
      // mantém a mensagem genérica
    }
    throw new Error(mensagem);
  }
  if (resposta.status === 204) return undefined as T;
  return (await resposta.json()) as T;
}

export async function listarSolicitacoes(filtros: Filtros = {}): Promise<Solicitacao[]> {
  const params = new URLSearchParams();
  if (filtros.status) params.set('status', filtros.status);
  if (filtros.regime) params.set('regime', filtros.regime);
  if (filtros.busca) params.set('busca', filtros.busca);
  const query = params.toString();
  const resposta = await fetch(`/api/solicitacoes${query ? `?${query}` : ''}`);
  return tratar<Solicitacao[]>(resposta);
}

export async function obterResumo(): Promise<Resumo> {
  const resposta = await fetch('/api/resumo');
  return tratar<Resumo>(resposta);
}

export async function criarSolicitacao(dados: NovaSolicitacao): Promise<Solicitacao> {
  const resposta = await fetch('/api/solicitacoes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
  return tratar<Solicitacao>(resposta);
}

export async function atualizarStatus(
  id: number,
  status: StatusSolicitacao
): Promise<Solicitacao> {
  const resposta = await fetch(`/api/solicitacoes/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  return tratar<Solicitacao>(resposta);
}

export async function excluirSolicitacao(id: number): Promise<void> {
  const resposta = await fetch(`/api/solicitacoes/${id}`, { method: 'DELETE' });
  await tratar<void>(resposta);
}
