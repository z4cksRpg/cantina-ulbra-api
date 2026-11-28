'use strict';
const db = require('../database/connection');
const h = require('./helpers');
const fields = ['id', 'aluno_nome', 'produto_id', 'quantidade', 'valor_total', 'created_at', 'updated_at'];

function pagination(value, fallback, field, min, max) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) h.fail(400, `${field} deve ser inteiro.`);
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) h.fail(400, `${field} fora do intervalo permitido.`);
  return number;
}
exports.listar = async (req, res) => {
  try {
    const limit = pagination(req.query.limit, 10, 'limit', 1, 100);
    const offset = pagination(req.query.offset, 0, 'offset', 0, Number.MAX_SAFE_INTEGER);
    const query = db('pedidos');
    if (req.query.aluno_nome !== undefined) {
      // whereLike faz binding do valor, inclusive se ele contiver aspas.
      query.whereLike('aluno_nome', `%${h.text(req.query.aluno_nome, 'aluno_nome', 100)}%`);
    }
    const [{ total }] = await query.clone().count({ total: 'id' });
    const data = await query.select(fields).orderBy('id').limit(limit).offset(offset);
    res.json({ data, total: Number(total), limit, offset });
  } catch (error) { h.handle(error, res); }
};
exports.buscar = async (req, res) => {
  try {
    const row = await db('pedidos as pe').join('produtos as pr', 'pr.id', 'pe.produto_id')
      .select([...fields.map(field => `pe.${field}`), 'pr.nome as produto_nome'])
      .where('pe.id', h.id(req.params.id)).first();
    if (!row) h.fail(404, 'Pedido não encontrado.');
    res.json(row);
  } catch (error) { h.handle(error, res); }
};
exports.criar = async (req, res) => {
  try {
    h.object(req.body);
    const aluno_nome = h.text(req.body.aluno_nome, 'aluno_nome', 100);
    const produto_id = h.integer(req.body.produto_id, 'produto_id', 1);
    const quantidade = h.integer(req.body.quantidade, 'quantidade', 1);
    const pedido = await db.transaction(async trx => {
      const produto = await trx('produtos').where({ id: produto_id }).first();
      if (!produto) h.fail(404, 'Produto não encontrado.');
      if (!produto.ativo) h.fail(400, 'Produto inativo não pode ser vendido.');
      if (produto.estoque < quantidade) h.fail(409, 'Estoque insuficiente.');
      // Usa centavos inteiros durante a multiplicação e ignora valor_total do cliente.
      const cents = Math.round(Number(produto.preco) * 100) * quantidade;
      if (!Number.isSafeInteger(cents) || cents > 99999999) h.fail(400, 'Valor total excede o limite de 999999.99.');
      // O predicado evita saldo negativo mesmo se o estoque mudar antes do UPDATE.
      const changed = await trx('produtos').where({ id: produto_id, ativo: true })
        .where('estoque', '>=', quantidade).decrement('estoque', quantidade);
      if (!changed) h.fail(409, 'Estoque indisponível.');
      const [id] = await trx('pedidos').insert({ aluno_nome, produto_id, quantidade, valor_total: cents / 100 });
      return trx('pedidos').select(fields).where({ id }).first();
    });
    res.location(`/api/pedidos/${pedido.id}`).status(201).json(pedido);
  } catch (error) { h.handle(error, res); }
};
exports.remover = async (req, res) => {
  try {
    const id = h.id(req.params.id);
    await db.transaction(async trx => {
      const pedido = await trx('pedidos').where({ id }).first();
      if (!pedido) h.fail(404, 'Pedido não encontrado.');
      await trx('pedidos').where({ id }).del();
      await trx('produtos').where({ id: pedido.produto_id }).increment('estoque', pedido.quantidade);
    });
    res.status(204).end();
  } catch (error) { h.handle(error, res); }
};
