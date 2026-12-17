import { useCallback, useEffect, useState } from 'react';

import {
  atualizarStatus,
  excluirSolicitacao,
  listarSolicitacoes,
  obterResumo,
} from './api';
import { FormSolicitacao } from './FormSolicitacao';
import {
  REGIMES,
  STATUS,
  type Filtros,
  type Resumo,
  type Solicitacao,
  type StatusSolicitacao,
} from './types';

const RESUMO_INICIAL: Resumo = { total: 0, pendentes: 0, emAnalise: 0, concluidas: 0 };

function formatarData(dataIso: string): string {
  if (!dataIso) return '—';
  const [ano, mes, dia] = dataIso.split('-');
  if (!ano || !mes || !dia) return dataIso;
  return `${dia}/${mes}/${ano}`;
}

function classeStatus(status: StatusSolicitacao): string {
  return `status status--${status
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .toLowerCase()}`;
}

export default function App() {
  const [solicitacoes, setSolicitacoes] = useState<Solicitacao[]>([]);
  const [resumo, setResumo] = useState<Resumo>(RESUMO_INICIAL);
  const [filtros, setFiltros] = useState<Filtros>({ status: '', regime: '', busca: '' });
  const [mostrarForm, setMostrarForm] = useState(false);
  const [conectado, setConectado] = useState(false);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    try {
      const [lista, res] = await Promise.all([listarSolicitacoes(filtros), obterResumo()]);
      setSolicitacoes(lista);
      setResumo(res);
      setErro('');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Falha ao carregar dados');
    } finally {
      setCarregando(false);
    }
  }, [filtros]);

  useEffect(() => {
    setCarregando(true);
    void carregar();
  }, [carregar]);

  useEffect(() => {
    const eventos = new EventSource('/api/eventos');
    eventos.onopen = () => setConectado(true);
    eventos.onerror = () => setConectado(false);
    eventos.addEventListener('atualizacao', () => {
      void carregar();
    });
    return () => eventos.close();
  }, [carregar]);

  function atualizarFiltro<K extends keyof Filtros>(campo: K, valor: Filtros[K]) {
    setFiltros((atual) => ({ ...atual, [campo]: valor }));
  }

  async function alterarStatus(id: number, status: StatusSolicitacao) {
    try {
      const atualizada = await atualizarStatus(id, status);
      setSolicitacoes((atual) =>
        atual.map((item) => (item.id === id ? atualizada : item))
      );
      setResumo(await obterResumo());
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Erro ao atualizar status');
    }
  }

  async function remover(item: Solicitacao) {
    if (!window.confirm(`Excluir a solicitação ${item.protocolo} de ${item.empresa}?`)) return;
    try {
      await excluirSolicitacao(item.id);
      setSolicitacoes((atual) => atual.filter((registro) => registro.id !== item.id));
      setResumo(await obterResumo());
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Erro ao excluir solicitação');
    }
  }

  const temFiltro = Boolean(filtros.status || filtros.regime || filtros.busca);

  return (
    <main className="pagina">
      <header className="cabecalho">
        <div>
          <p className="etiqueta">Projeto de portfólio · dados fictícios</p>
          <h1>Painel de Solicitações</h1>
          <p className="texto-suave">
            React + TypeScript + Node/Express + SSE. Atualização em tempo real entre abas.
          </p>
        </div>
        <div className="cabecalho__acoes">
          <span className={`conexao ${conectado ? 'conexao--ativa' : 'conexao--offline'}`}>
            <span className="conexao__ponto" />
            {conectado ? 'Tempo real conectado' : 'Reconectando...'}
          </span>
          <button
            type="button"
            className="botao botao--primario"
            onClick={() => setMostrarForm((valor) => !valor)}
          >
            {mostrarForm ? 'Fechar formulário' : '+ Nova solicitação'}
          </button>
        </div>
      </header>

      {erro && <p className="alerta alerta--erro">{erro}</p>}

      {mostrarForm && (
        <FormSolicitacao
          aoCriar={() => {
            setMostrarForm(false);
            void carregar();
          }}
          aoCancelar={() => setMostrarForm(false)}
        />
      )}

      <section className="resumo" aria-label="Resumo das solicitações">
        <article className="card resumo__item">
          <span className="resumo__rotulo">Total</span>
          <strong>{resumo.total}</strong>
        </article>
        <article className="card resumo__item resumo__item--pendente">
          <span className="resumo__rotulo">Pendentes</span>
          <strong>{resumo.pendentes}</strong>
        </article>
        <article className="card resumo__item resumo__item--analise">
          <span className="resumo__rotulo">Em análise</span>
          <strong>{resumo.emAnalise}</strong>
        </article>
        <article className="card resumo__item resumo__item--concluido">
          <span className="resumo__rotulo">Concluídas</span>
          <strong>{resumo.concluidas}</strong>
        </article>
      </section>

      <section className="card">
        <div className="filtros">
          <label className="campo campo--busca">
            <span>Buscar</span>
            <input
              type="search"
              value={filtros.busca ?? ''}
              placeholder="Protocolo, empresa, responsável..."
              onChange={(e) => atualizarFiltro('busca', e.target.value)}
            />
          </label>
          <label className="campo">
            <span>Status</span>
            <select
              value={filtros.status ?? ''}
              onChange={(e) => atualizarFiltro('status', e.target.value)}
            >
              <option value="">Todos</option>
              {STATUS.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Regime</span>
            <select
              value={filtros.regime ?? ''}
              onChange={(e) => atualizarFiltro('regime', e.target.value)}
            >
              <option value="">Todos</option>
              {REGIMES.map((regime) => (
                <option key={regime}>{regime}</option>
              ))}
            </select>
          </label>
          {temFiltro && (
            <button
              type="button"
              className="botao botao--fantasma filtros__limpar"
              onClick={() => setFiltros({ status: '', regime: '', busca: '' })}
            >
              Limpar filtros
            </button>
          )}
        </div>

        <div className="tabela-wrapper">
          <table className="tabela">
            <thead>
              <tr>
                <th>Protocolo</th>
                <th>Empresa</th>
                <th>Regime</th>
                <th>Responsável</th>
                <th>Prazo</th>
                <th>Status</th>
                <th aria-label="Ações" />
              </tr>
            </thead>
            <tbody>
              {solicitacoes.map((item) => (
                <tr key={item.id}>
                  <td className="mono">{item.protocolo}</td>
                  <td>
                    <strong>{item.empresa}</strong>
                    {item.observacao && <p className="observacao">{item.observacao}</p>}
                  </td>
                  <td>
                    <span className="tag">{item.regime}</span>
                  </td>
                  <td>{item.responsavel}</td>
                  <td>{formatarData(item.prazo)}</td>
                  <td>
                    <select
                      aria-label={`Status de ${item.protocolo}`}
                      className={classeStatus(item.status)}
                      value={item.status}
                      onChange={(e) =>
                        void alterarStatus(item.id, e.target.value as StatusSolicitacao)
                      }
                    >
                      {STATUS.map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  </td>
                  <td className="acoes">
                    <button
                      type="button"
                      className="botao botao--perigo"
                      title="Excluir solicitação"
                      onClick={() => void remover(item)}
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))}
              {!carregando && solicitacoes.length === 0 && (
                <tr>
                  <td colSpan={7} className="vazio">
                    Nenhuma solicitação encontrada com os filtros atuais.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="rodape">
        Projeto de demonstração — nenhum dado real de cliente é utilizado.
      </footer>
    </main>
  );
}
