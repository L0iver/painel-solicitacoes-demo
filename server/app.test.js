import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { criarApp } from './app.js';

let servidor;
let baseUrl;
let hub;

async function requisitar(caminho, opcoes = {}) {
  const resposta = await fetch(`${baseUrl}${caminho}`, {
    ...opcoes,
    headers: { 'Content-Type': 'application/json', ...(opcoes.headers || {}) },
  });
  let corpo = null;
  if (resposta.status !== 204) {
    try {
      corpo = await resposta.json();
    } catch {
      corpo = null;
    }
  }
  return { status: resposta.status, corpo, headers: resposta.headers };
}

before(async () => {
  const criado = criarApp({ arquivoDados: null, servirDist: false });
  hub = criado.hub;
  servidor = criado.app.listen(0, '127.0.0.1');
  await new Promise((resolve) => servidor.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${servidor.address().port}`;
});

after(async () => {
  hub.fecharTodos();
  await new Promise((resolve) => servidor.close(resolve));
});

test('health e resumo inicial com dados fictícios', async () => {
  const health = await requisitar('/api/health');
  assert.equal(health.status, 200);
  assert.deepEqual(health.corpo, { status: 'ok' });

  const resumo = await requisitar('/api/resumo');
  assert.equal(resumo.status, 200);
  assert.equal(resumo.corpo.total, 5);
  assert.equal(resumo.corpo.pendentes, 2);
  assert.equal(resumo.corpo.emAnalise, 2);
  assert.equal(resumo.corpo.concluidas, 1);
});

test('lista, filtra e busca solicitações', async () => {
  const lista = await requisitar('/api/solicitacoes');
  assert.equal(lista.status, 200);
  assert.equal(lista.corpo.length, 5);
  assert.equal(lista.corpo[0].protocolo, 'SOL-0005');

  const pendentes = await requisitar('/api/solicitacoes?status=Pendente');
  assert.equal(pendentes.corpo.length, 2);

  const puras = await requisitar('/api/solicitacoes?regime=Puro');
  assert.equal(puras.corpo.length, 2);

  const busca = await requisitar('/api/solicitacoes?busca=delta');
  assert.equal(busca.corpo.length, 1);
  assert.equal(busca.corpo[0].empresa, 'Indústria Delta S/A');
});

test('cria solicitação válida e rejeita inválidas', async () => {
  const criada = await requisitar('/api/solicitacoes', {
    method: 'POST',
    body: JSON.stringify({
      empresa: 'Empresa Zeta Ltda',
      regime: 'Puro',
      responsavel: 'Lucas Teste',
      prazo: '2027-01-10',
      observacao: 'Registro criado no teste.',
    }),
  });
  assert.equal(criada.status, 201);
  assert.equal(criada.corpo.id, 6);
  assert.equal(criada.corpo.protocolo, 'SOL-0006');
  assert.equal(criada.corpo.status, 'Pendente');

  const resumo = await requisitar('/api/resumo');
  assert.equal(resumo.corpo.total, 6);
  assert.equal(resumo.corpo.pendentes, 3);

  const semEmpresa = await requisitar('/api/solicitacoes', {
    method: 'POST',
    body: JSON.stringify({ responsavel: 'Alguém' }),
  });
  assert.equal(semEmpresa.status, 422);
  assert.ok(semEmpresa.corpo.campos.empresa);

  const regimeInvalido = await requisitar('/api/solicitacoes', {
    method: 'POST',
    body: JSON.stringify({
      empresa: 'X',
      responsavel: 'Y',
      regime: 'Simples',
    }),
  });
  assert.equal(regimeInvalido.status, 422);
  assert.ok(regimeInvalido.corpo.campos.regime);

  const campoExtra = await requisitar('/api/solicitacoes', {
    method: 'POST',
    body: JSON.stringify({
      empresa: 'X',
      responsavel: 'Y',
      token: 'nao-permitido',
    }),
  });
  assert.equal(campoExtra.status, 422);
  assert.ok(campoExtra.corpo.campos.token);

  const prazoInvalido = await requisitar('/api/solicitacoes', {
    method: 'POST',
    body: JSON.stringify({
      empresa: 'X',
      responsavel: 'Y',
      prazo: '2027-02-31',
    }),
  });
  assert.equal(prazoInvalido.status, 422);
  assert.ok(prazoInvalido.corpo.campos.prazo);
});

test('atualiza status parcialmente e trata erros', async () => {
  const atualizada = await requisitar('/api/solicitacoes/1', {
    method: 'PATCH',
    body: JSON.stringify({ status: 'Concluído' }),
  });
  assert.equal(atualizada.status, 200);
  assert.equal(atualizada.corpo.status, 'Concluído');
  assert.equal(atualizada.corpo.empresa, 'Empresa Alfa Ltda');

  const invalida = await requisitar('/api/solicitacoes/1', {
    method: 'PATCH',
    body: JSON.stringify({ status: 'Cancelado' }),
  });
  assert.equal(invalida.status, 422);
  assert.ok(invalida.corpo.campos.status);

  const inexistente = await requisitar('/api/solicitacoes/999', {
    method: 'PATCH',
    body: JSON.stringify({ status: 'Pendente' }),
  });
  assert.equal(inexistente.status, 404);
});

test('remove solicitação', async () => {
  const removida = await requisitar('/api/solicitacoes/5', { method: 'DELETE' });
  assert.equal(removida.status, 204);

  const denovo = await requisitar('/api/solicitacoes/5', { method: 'DELETE' });
  assert.equal(denovo.status, 404);

  const lista = await requisitar('/api/solicitacoes');
  assert.equal(lista.corpo.length, 5);
});

test('SSE envia evento inicial e notifica alterações', async () => {
  const controller = new AbortController();
  const sinal = AbortSignal.any
    ? AbortSignal.any([controller.signal, AbortSignal.timeout(4000)])
    : controller.signal;

  const resposta = await fetch(`${baseUrl}/api/eventos`, { signal: sinal });
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('content-type') || '', /text\/event-stream/);

  const reader = resposta.body.getReader();
  const decoder = new TextDecoder();
  let recebido = '';

  const primeira = await reader.read();
  recebido += decoder.decode(primeira.value, { stream: true });
  assert.match(recebido, /retry: 3000/);

  await fetch(`${baseUrl}/api/solicitacoes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ empresa: 'SSE Demo', responsavel: 'Teste' }),
  });

  while (!recebido.includes('event: atualizacao')) {
    const { value, done } = await reader.read();
    if (done) break;
    recebido += decoder.decode(value, { stream: true });
  }
  assert.match(recebido, /event: atualizacao/);
  assert.match(recebido, /criada/);

  controller.abort();
});

test('JSON inválido retorna 400', async () => {
  const resposta = await fetch(`${baseUrl}/api/solicitacoes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{invalido',
  });
  assert.equal(resposta.status, 400);
  const corpo = await resposta.json();
  assert.equal(corpo.erro, 'JSON inválido');
});
