'use strict';
const db = require('../database/connection');
const h = require('./helpers');
const fields = ['id', 'nome', 'categoria', 'preco', 'estoque', 'ativo'];

function payload(body, partial = false) {
  h.object(body);
  const result = {};
  const validators = {
    nome: v => h.text(v, 'nome', 80), categoria: v => h.text(v, 'categoria', 30),
    preco: h.money, estoque: v => h.integer(v, 'estoque'), ativo: h.boolean
  };
  for (const [key, validate] of Object.entries(validators)) {
    if (Object.hasOwn(body, key)) result[key] = validate(body[key]);
    else if (!partial && key !== 'ativo') h.fail(400, `${key} é obrigatório.`);
  }
  if (!partial && !Object.hasOwn(result, 'ativo')) result.ativo = true;
  if (partial && !Object.keys(result).length) h.fail(400, 'Informe ao menos um campo de produto.');
  return result;
}

exports.listar = async (req, res) => {
  try {
    const query = db('produtos').select(fields).orderBy('id');
    if (req.query.categoria !== undefined) query.where('categoria', h.text(req.query.categoria, 'categoria', 30));
    if (req.query.ativo !== undefined) {
      if (!['true', 'false'].includes(req.query.ativo)) h.fail(400, 'Filtro ativo deve ser true ou false.');
      query.where('ativo', req.query.ativo === 'true');
    }
    res.json((await query).map(h.product));
  } catch (error) { h.handle(error, res); }
};
exports.buscar = async (req, res) => {
  try {
    const row = await db('produtos').select(fields).where({ id: h.id(req.params.id) }).first();
    if (!row) h.fail(404, 'Produto não encontrado.');
    res.json(h.product(row));
  } catch (error) { h.handle(error, res); }
};
exports.criar = async (req, res) => {
  try {
    const [id] = await db('produtos').insert(payload(req.body));
    const row = await db('produtos').select(fields).where({ id }).first();
    res.location(`/api/produtos/${id}`).status(201).json(h.product(row));
  } catch (error) { h.handle(error, res); }
};
exports.atualizar = async (req, res) => {
  try {
    const id = h.id(req.params.id);
    const data = payload(req.body, true);
    const changed = await db('produtos').where({ id }).update(data);
    if (!changed) h.fail(404, 'Produto não encontrado.');
    res.json(h.product(await db('produtos').select(fields).where({ id }).first()));
  } catch (error) { h.handle(error, res); }
};
exports.remover = async (req, res) => {
  try {
    const id = h.id(req.params.id);
    await db.transaction(async trx => {
      if (!await trx('produtos').where({ id }).first()) h.fail(404, 'Produto não encontrado.');
      if (await trx('pedidos').where({ produto_id: id }).first()) {
        h.fail(409, 'Produto possui pedidos vinculados e não pode ser excluído.');
      }
      await trx('produtos').where({ id }).del();
    });
    res.status(204).end();
  } catch (error) { h.handle(error, res); }
};
