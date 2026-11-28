'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
// Banco exclusivo do teste; não lê nem apaga os dados de uso do aluno.
process.env.DB_FILE = ':memory:';
const db = require('../src/database/connection');
const app = require('../src/server');

test('Cantina: CRUD, regras R1-R5, transações, filtros, seed e relatórios', async t => {
  await db.migrate.latest();
  await db.seed.run();
  await db.seed.run();
  assert.equal((await db('produtos').count({ total: 'id' }).first()).total, 6);
  assert.equal((await db('pedidos').count({ total: 'id' }).first()).total, 5);
  assert.equal((await db('produtos').where({ id: 1 }).first()).estoque, 48);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(async () => { await new Promise(resolve => server.close(resolve)); await db.destroy(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (path, method = 'GET', body) => fetch(base + '/api' + path, {
    method, headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const json = async path => (await request(path)).json();
  assert.equal((await json('/produtos')).length, 6);
  assert.equal((await json('/produtos?categoria=Bebidas&ativo=true')).length, 3);
  assert.equal((await json('/produtos?ativo=false')).length, 1);
  assert.equal((await request('/produtos?ativo=talvez')).status, 400);
  assert.equal((await request('/produtos/999')).status, 404);
  assert.equal((await request('/produtos/abc')).status, 400);
  const novo = { nome: 'Tapioca', categoria: 'Lanches', preco: 8.5, estoque: 3 };
  let response = await request('/produtos', 'POST', novo);
  assert.equal(response.status, 201);
  const produto = await response.json();
  assert.equal(produto.ativo, true);
  assert.equal((await request('/produtos', 'POST', novo)).status, 409);
  for (const body of [{}, { ...novo, estoque: -1 }, { ...novo, preco: 1.999 }, { ...novo, ativo: 'false' }]) {
    assert.equal((await request('/produtos', 'POST', body)).status, 400);
  }
  assert.equal((await request('/produtos/999', 'PUT', { ativo: false })).status, 404);
  assert.equal((await request(`/produtos/${produto.id}`, 'PUT', { ativo: false })).status, 200);
  assert.equal((await request('/pedidos', 'POST', { aluno_nome: 'Teste', produto_id: produto.id, quantidade: 1 })).status, 400);
  await request(`/produtos/${produto.id}`, 'PUT', { ativo: true });
  assert.equal((await request('/pedidos', 'POST', { aluno_nome: 'Teste', produto_id: produto.id, quantidade: 4 })).status, 409);
  assert.equal((await json(`/produtos/${produto.id}`)).estoque, 3);
  assert.equal((await request('/pedidos', 'POST', { aluno_nome: 'Teste', produto_id: 999, quantidade: 1 })).status, 404);
  for (const quantidade of [0, -1, 1.5, '1']) {
    assert.equal((await request('/pedidos', 'POST', { aluno_nome: 'Teste', produto_id: produto.id, quantidade })).status, 400);
  }
  response = await request('/pedidos', 'POST', { aluno_nome: 'Teste', produto_id: produto.id, quantidade: 2, valor_total: 0.01 });
  assert.equal(response.status, 201);
  const pedido = await response.json();
  assert.equal(pedido.valor_total, 17);
  assert.equal((await json(`/produtos/${produto.id}`)).estoque, 1);
  assert.equal((await json(`/pedidos/${pedido.id}`)).produto_nome, 'Tapioca');
  assert.equal((await request(`/produtos/${produto.id}`, 'DELETE')).status, 409);
  await assert.rejects(db('produtos').where({ id: produto.id }).del(), /FOREIGN KEY/);
  assert.equal((await request(`/pedidos/${pedido.id}`, 'DELETE')).status, 204);
  assert.equal((await json(`/produtos/${produto.id}`)).estoque, 3);
  assert.equal((await request(`/pedidos/${pedido.id}`, 'DELETE')).status, 404);
  assert.equal((await json(`/produtos/${produto.id}`)).estoque, 3);

  // Induz falha de INSERT após o débito para verificar rollback de verdade.
  await db.raw("CREATE TRIGGER teste_falha BEFORE INSERT ON pedidos WHEN NEW.aluno_nome = 'Falha teste' BEGIN SELECT RAISE(ABORT, 'falha proposital'); END");
  const originalError = console.error;
  console.error = () => {};
  try {
    assert.equal((await request('/pedidos', 'POST', { aluno_nome: 'Falha teste', produto_id: produto.id, quantidade: 1 })).status, 500);
  } finally { console.error = originalError; await db.raw('DROP TRIGGER teste_falha'); }
  assert.equal((await json(`/produtos/${produto.id}`)).estoque, 3);
  assert.equal((await db('pedidos').where('aluno_nome', 'Falha teste')).length, 0);

  // Dois compradores disputam três unidades: somente uma venda de duas passa.
  const concurrent = await Promise.all([1, 2].map(n => request('/pedidos', 'POST', {
    aluno_nome: `Concorrente ${n}`, produto_id: produto.id, quantidade: 2
  })));
  assert.deepEqual(concurrent.map(r => r.status).sort(), [201, 409]);
  assert.equal((await json(`/produtos/${produto.id}`)).estoque, 1);
  const winner = await concurrent.find(r => r.status === 201).json();
  await request(`/pedidos/${winner.id}`, 'DELETE');
  assert.equal((await request(`/produtos/${produto.id}`, 'DELETE')).status, 204);
  assert.equal((await request(`/produtos/${produto.id}`, 'DELETE')).status, 404);

  const page = await json('/pedidos?limit=1&offset=1&aluno_nome=Ana');
  assert.equal(page.total, 2);
  assert.equal(page.data.length, 1);
  assert.equal(page.data[0].id, 5);
  assert.equal((await request('/pedidos?limit=0')).status, 400);
  assert.equal((await request('/pedidos?offset=-1')).status, 400);
  assert.equal((await json('/pedidos')).limit, 10);
  assert.equal((await json('/pedidos?aluno_nome=%27%20OR%201%3D1--')).total, 0);
  assert.equal((await request('/pedidos/999')).status, 404);
  const categorias = await json('/relatorios/vendas-por-categoria');
  assert.deepEqual(categorias, [
    { categoria: 'Bebidas', total_vendido: 29.5, quantidade_itens: 7, quantidade_pedidos: 3 },
    { categoria: 'Lanches', total_vendido: 32, quantidade_itens: 5, quantidade_pedidos: 2 }
  ]);
  const top = await json('/relatorios/top-produtos');
  assert.equal(top.length, 5);
  assert.equal(top[0].nome, 'Água mineral');
  assert.equal(top[0].quantidade_vendida, 4);
  assert.equal((await json('/relatorios/faturamento?data_inicio=2026-03-01&data_fim=2026-03-05')).faturamento, 61.5);
  assert.equal((await json('/relatorios/faturamento?data_inicio=2026-03-05&data_fim=2026-03-05')).faturamento, 12);
  assert.equal((await json('/relatorios/faturamento?data_inicio=2020-01-01&data_fim=2020-01-01')).faturamento, 0);
  for (const query of ['', '?data_inicio=2026-02-30&data_fim=2026-03-01', '?data_inicio=2026-03-05&data_fim=2026-03-01']) {
    assert.equal((await request('/relatorios/faturamento' + query)).status, 400);
  }
  assert.equal((await fetch(base + '/api/produtos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })).status, 400);
  assert.equal((await request('/inexistente')).status, 404);
  await assert.rejects(db('produtos').insert({ nome: 'Inválido', categoria: 'X', preco: 1, estoque: -1 }), /CHECK/);
  await assert.rejects(db('pedidos').insert({ aluno_nome: 'X', produto_id: 999, quantidade: 1, valor_total: 1 }), /FOREIGN KEY/);
  await db.migrate.rollback();
  await db.migrate.latest();
  assert.deepEqual(await json('/relatorios/vendas-por-categoria'), []);
  assert.deepEqual(await json('/relatorios/top-produtos'), []);
});
