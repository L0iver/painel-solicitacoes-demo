import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import express from 'express';

import { criarRepositorio, REGIMES, STATUS } from './repository.js';
import { criarHubSSE } from './sse.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

const CAMPOS_PERMITIDOS = new Set([
  'empresa',
  'regime',
  'status',
  'responsavel',
  'prazo',
  'observacao',
]);

function validarCampoTexto(erros, campo, valor, { obrigatorio, max }) {
  if (typeof valor !== 'string') {
    erros[campo] = 'Deve ser um texto';
    return;
  }
  const limpo = valor.trim();
  if (obrigatorio && !limpo) {
    erros[campo] = 'Campo obrigatório';
    return;
  }
  if (limpo.length > max) {
    erros[campo] = `Máximo de ${max} caracteres`;
  }
}

function validarPrazo(erros, valor) {
  if (valor === undefined || valor === null || valor === '') return;
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    erros.prazo = 'Use o formato AAAA-MM-DD';
    return;
  }
  const [ano, mes, dia] = valor.split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (
    data.getUTCFullYear() !== ano ||
    data.getUTCMonth() !== mes - 1 ||
    data.getUTCDate() !== dia
  ) {
    erros.prazo = 'Data inválida';
  }
}

function validarPayload(corpo, { parcial }) {
  const erros = {};
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) {
    return { erros: { corpo: 'Envie um objeto JSON' }, dados: null };
  }
  for (const chave of Object.keys(corpo)) {
    if (!CAMPOS_PERMITIDOS.has(chave)) {
      erros[chave] = 'Campo não permitido';
    }
  }

  if (!parcial || corpo.empresa !== undefined) {
    validarCampoTexto(erros, 'empresa', corpo.empresa, { obrigatorio: true, max: 120 });
  }
  if (!parcial || corpo.responsavel !== undefined) {
    validarCampoTexto(erros, 'responsavel', corpo.responsavel, {
      obrigatorio: true,
      max: 80,
    });
  }
  if (!parcial || corpo.regime !== undefined) {
    const regime = corpo.regime ?? 'A definir';
    if (!REGIMES.includes(regime)) {
      erros.regime = `Use um destes: ${REGIMES.join(', ')}`;
    }
  }
  if (!parcial || corpo.status !== undefined) {
    const status = corpo.status ?? 'Pendente';
    if (!STATUS.includes(status)) {
      erros.status = `Use um destes: ${STATUS.join(', ')}`;
    }
  }
  if (corpo.prazo !== undefined) validarPrazo(erros, corpo.prazo);
  if (corpo.observacao !== undefined && corpo.observacao !== null) {
    validarCampoTexto(erros, 'observacao', corpo.observacao, {
      obrigatorio: false,
      max: 500,
    });
  }

  if (Object.keys(erros).length > 0) return { erros, dados: null };

  if (parcial) {
    const dados = { ...corpo };
    for (const campo of ['empresa', 'responsavel', 'observacao']) {
      if (typeof dados[campo] === 'string') dados[campo] = dados[campo].trim();
    }
    if (dados.observacao === null) dados.observacao = '';
    return { erros, dados };
  }

  return {
    erros,
    dados: {
      empresa: corpo.empresa.trim(),
      regime: corpo.regime ?? 'A definir',
      status: corpo.status ?? 'Pendente',
      responsavel: corpo.responsavel.trim(),
      prazo: corpo.prazo ?? '',
      observacao: (corpo.observacao ?? '').trim(),
    },
  };
}

export function criarApp({ arquivoDados = null, servirDist = true } = {}) {
  const repo = criarRepositorio(arquivoDados);
  const hub = criarHubSSE();
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '50kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/resumo', (_req, res) => {
    res.json(repo.resumo());
  });

  app.get('/api/solicitacoes', (req, res) => {
    const { status, regime, busca } = req.query;
    res.json(
      repo.listar({
        status: typeof status === 'string' ? status : undefined,
        regime: typeof regime === 'string' ? regime : undefined,
        busca: typeof busca === 'string' ? busca : undefined,
      })
    );
  });

  app.post('/api/solicitacoes', (req, res) => {
    const { erros, dados } = validarPayload(req.body, { parcial: false });
    if (Object.keys(erros).length > 0) {
      return res.status(422).json({ erro: 'Dados inválidos', campos: erros });
    }
    const item = repo.criar(dados);
    hub.notificar('criada', item);
    return res.status(201).json(item);
  });

  app.patch('/api/solicitacoes/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(404).json({ erro: 'Solicitação não encontrada' });
    }
    if (!repo.buscar(id)) {
      return res.status(404).json({ erro: 'Solicitação não encontrada' });
    }
    const { erros, dados } = validarPayload(req.body, { parcial: true });
    if (Object.keys(erros).length > 0) {
      return res.status(422).json({ erro: 'Dados inválidos', campos: erros });
    }
    if (Object.keys(dados).length === 0) {
      return res.status(422).json({ erro: 'Nenhum campo para atualizar' });
    }
    const atualizado = repo.atualizar(id, dados);
    hub.notificar('atualizada', atualizado);
    return res.json(atualizado);
  });

  app.delete('/api/solicitacoes/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1 || !repo.remover(id)) {
      return res.status(404).json({ erro: 'Solicitação não encontrada' });
    }
    hub.notificar('removida', { id });
    return res.status(204).end();
  });

  app.get('/api/eventos', (req, res) => {
    hub.conectar(req, res);
  });

  if (servirDist && fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/')) {
        return res.sendFile(path.join(DIST_DIR, 'index.html'));
      }
      return next();
    });
  }

  app.use((_req, res) => {
    res.status(404).json({ erro: 'Rota não encontrada' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ erro: 'JSON inválido' });
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ erro: 'Payload muito grande' });
    }
    console.error(err);
    return res.status(500).json({ erro: 'Erro interno' });
  });

  return { app, repo, hub };
}
