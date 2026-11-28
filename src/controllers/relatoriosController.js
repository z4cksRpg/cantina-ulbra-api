'use strict';
const db = require('../database/connection');
const h = require('./helpers');
const rounded = number => Math.round(Number(number || 0) * 100) / 100;
function date(value, field) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) h.fail(400, `${field} deve usar AAAA-MM-DD.`);
  const parsed = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) h.fail(400, `${field} inválida.`);
  return value;
}
exports.vendasPorCategoria = async (req, res) => {
  try {
    const rows = await db('pedidos as pe').join('produtos as pr', 'pr.id', 'pe.produto_id')
      .select('pr.categoria').sum({ total_vendido: 'pe.valor_total', quantidade_itens: 'pe.quantidade' })
      .count({ quantidade_pedidos: 'pe.id' }).groupBy('pr.categoria').orderBy('pr.categoria');
    res.json(rows.map(row => ({ ...row, total_vendido: rounded(row.total_vendido) })));
  } catch (error) { h.handle(error, res); }
};
exports.topProdutos = async (req, res) => {
  try {
    const rows = await db('pedidos as pe').join('produtos as pr', 'pr.id', 'pe.produto_id')
      .select('pr.id', 'pr.nome').sum({ quantidade_vendida: 'pe.quantidade', total_vendido: 'pe.valor_total' })
      .groupBy('pr.id', 'pr.nome').orderBy('quantidade_vendida', 'desc').orderBy('pr.id').limit(5);
    res.json(rows.map(row => ({ ...row, total_vendido: rounded(row.total_vendido) })));
  } catch (error) { h.handle(error, res); }
};
exports.faturamento = async (req, res) => {
  try {
    const inicio = date(req.query.data_inicio, 'data_inicio');
    const fim = date(req.query.data_fim, 'data_fim');
    if (inicio > fim) h.fail(400, 'data_inicio deve ser menor ou igual a data_fim.');
    const [row] = await db('pedidos')
      .whereBetween('created_at', [`${inicio} 00:00:00`, `${fim} 23:59:59.999`])
      .sum({ faturamento: 'valor_total' });
    res.json({ data_inicio: inicio, data_fim: fim, faturamento: rounded(row.faturamento) });
  } catch (error) { h.handle(error, res); }
};
