import { useState, type FormEvent } from 'react';

import { criarSolicitacao } from './api';
import { REGIMES, STATUS, type NovaSolicitacao, type Regime, type StatusSolicitacao } from './types';

const VAZIO: NovaSolicitacao = {
  empresa: '',
  regime: 'A definir',
  status: 'Pendente',
  responsavel: '',
  prazo: '',
  observacao: '',
};

interface Props {
  aoCriar: () => void;
  aoCancelar: () => void;
}

export function FormSolicitacao({ aoCriar, aoCancelar }: Props) {
  const [dados, setDados] = useState<NovaSolicitacao>(VAZIO);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  function atualizar<K extends keyof NovaSolicitacao>(campo: K, valor: NovaSolicitacao[K]) {
    setDados((atual) => ({ ...atual, [campo]: valor }));
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setErro('');
    try {
      await criarSolicitacao(dados);
      setDados(VAZIO);
      aoCriar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Erro ao criar solicitação');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="card form-card" onSubmit={enviar}>
      <div className="form-card__topo">
        <div>
          <h2>Nova solicitação</h2>
          <p className="texto-suave">Os dados abaixo são fictícios e ficam salvos no servidor local.</p>
        </div>
        <button type="button" className="botao botao--fantasma" onClick={aoCancelar}>
          Fechar
        </button>
      </div>

      {erro && <p className="alerta alerta--erro">{erro}</p>}

      <div className="form-grid">
        <label className="campo campo--largo">
          <span>Empresa *</span>
          <input
            required
            maxLength={120}
            value={dados.empresa}
            placeholder="Ex.: Empresa Exemplo Ltda"
            onChange={(e) => atualizar('empresa', e.target.value)}
          />
        </label>

        <label className="campo">
          <span>Responsável *</span>
          <input
            required
            maxLength={80}
            value={dados.responsavel}
            placeholder="Nome do responsável"
            onChange={(e) => atualizar('responsavel', e.target.value)}
          />
        </label>

        <label className="campo">
          <span>Regime</span>
          <select
            value={dados.regime}
            onChange={(e) => atualizar('regime', e.target.value as Regime)}
          >
            {REGIMES.map((regime) => (
              <option key={regime}>{regime}</option>
            ))}
          </select>
        </label>

        <label className="campo">
          <span>Status inicial</span>
          <select
            value={dados.status}
            onChange={(e) => atualizar('status', e.target.value as StatusSolicitacao)}
          >
            {STATUS.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>

        <label className="campo">
          <span>Prazo</span>
          <input
            type="date"
            value={dados.prazo}
            onChange={(e) => atualizar('prazo', e.target.value)}
          />
        </label>

        <label className="campo campo--largo">
          <span>Observação</span>
          <textarea
            rows={3}
            maxLength={500}
            value={dados.observacao}
            placeholder="Detalhe opcional da solicitação"
            onChange={(e) => atualizar('observacao', e.target.value)}
          />
        </label>
      </div>

      <div className="form-acoes">
        <button type="submit" className="botao botao--primario" disabled={enviando}>
          {enviando ? 'Salvando...' : 'Salvar solicitação'}
        </button>
        <button type="button" className="botao botao--fantasma" onClick={aoCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
