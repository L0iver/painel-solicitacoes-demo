import fs from 'node:fs';
import path from 'node:path';

export const REGIMES = ['Puro', 'Híbrido', 'A definir'];
export const STATUS = ['Pendente', 'Em análise', 'Concluído'];

const SEED = [
  {
    empresa: 'Empresa Alfa Ltda',
    regime: 'Puro',
    status: 'Pendente',
    responsavel: 'Ana Demo',
    prazo: '2026-12-20',
    observacao: 'Termo de cancelamento pendente de conferência.',
  },
  {
    empresa: 'Comércio Beta ME',
    regime: 'Híbrido',
    status: 'Em análise',
    responsavel: 'Bruno Exemplo',
    prazo: '2026-12-22',
    observacao: 'Aguardando documento complementar do cliente fictício.',
  },
  {
    empresa: 'Serviços Gama EIRELI',
    regime: 'A definir',
    status: 'Pendente',
    responsavel: 'Ana Demo',
    prazo: '2026-12-28',
    observacao: 'Regime tributário precisa ser confirmado.',
  },
  {
    empresa: 'Indústria Delta S/A',
    regime: 'Puro',
    status: 'Concluído',
    responsavel: 'Carla Modelo',
    prazo: '2026-12-10',
    observacao: 'Solicitação concluída na demo.',
  },
  {
    empresa: 'Distribuidora Épsilon Ltda',
    regime: 'Híbrido',
    status: 'Em análise',
    responsavel: 'Bruno Exemplo',
    prazo: '2027-01-05',
    observacao: 'Revisão final em andamento.',
  },
];

function agoraIso() {
  return new Date().toISOString();
}

function copiar(item) {
  return { ...item };
}

export function criarRepositorio(arquivo = null) {
  let estado;

  if (arquivo && fs.existsSync(arquivo)) {
    const conteudo = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    estado = {
      sequencia: Number(conteudo.sequencia) || 0,
      itens: Array.isArray(conteudo.itens) ? conteudo.itens : [],
    };
  } else {
    estado = { sequencia: SEED.length, itens: [] };
    SEED.forEach((dados, indice) => {
      const id = indice + 1;
      const criadoEm = agoraIso();
      estado.itens.push({
        id,
        protocolo: `SOL-${String(id).padStart(4, '0')}`,
        ...dados,
        criadoEm,
        atualizadoEm: criadoEm,
      });
    });
  }

  function salvar() {
    if (!arquivo) return;
    fs.mkdirSync(path.dirname(arquivo), { recursive: true });
    fs.writeFileSync(arquivo, JSON.stringify(estado, null, 2), 'utf8');
  }

  salvar();

  return {
    listar({ status, regime, busca } = {}) {
      const termo = (busca || '').trim().toLocaleLowerCase('pt-BR');
      return estado.itens
        .filter((item) => (status ? item.status === status : true))
        .filter((item) => (regime ? item.regime === regime : true))
        .filter((item) => {
          if (!termo) return true;
          const alvo = `${item.protocolo} ${item.empresa} ${item.responsavel} ${item.observacao}`;
          return alvo.toLocaleLowerCase('pt-BR').includes(termo);
        })
        .sort((a, b) => b.id - a.id)
        .map(copiar);
    },

    buscar(id) {
      const item = estado.itens.find((registro) => registro.id === id);
      return item ? copiar(item) : null;
    },

    criar(dados) {
      const id = estado.sequencia + 1;
      estado.sequencia = id;
      const criadoEm = agoraIso();
      const item = {
        id,
        protocolo: `SOL-${String(id).padStart(4, '0')}`,
        empresa: dados.empresa,
        regime: dados.regime,
        status: dados.status,
        responsavel: dados.responsavel,
        prazo: dados.prazo,
        observacao: dados.observacao,
        criadoEm,
        atualizadoEm: criadoEm,
      };
      estado.itens.push(item);
      salvar();
      return copiar(item);
    },

    atualizar(id, alteracoes) {
      const item = estado.itens.find((registro) => registro.id === id);
      if (!item) return null;
      for (const campo of ['empresa', 'regime', 'status', 'responsavel', 'prazo', 'observacao']) {
        if (alteracoes[campo] !== undefined) item[campo] = alteracoes[campo];
      }
      item.atualizadoEm = agoraIso();
      salvar();
      return copiar(item);
    },

    remover(id) {
      const indice = estado.itens.findIndex((registro) => registro.id === id);
      if (indice === -1) return false;
      estado.itens.splice(indice, 1);
      salvar();
      return true;
    },

    resumo() {
      const contar = (status) => estado.itens.filter((item) => item.status === status).length;
      return {
        total: estado.itens.length,
        pendentes: contar('Pendente'),
        emAnalise: contar('Em análise'),
        concluidas: contar('Concluído'),
      };
    },
  };
}
