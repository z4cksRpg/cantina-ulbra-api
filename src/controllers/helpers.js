'use strict';

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function fail(status, message) { throw new HttpError(status, message); }
function id(value) {
  if (!/^[1-9]\d*$/.test(String(value)) || !Number.isSafeInteger(Number(value))) {
    fail(400, 'ID deve ser um inteiro positivo.');
  }
  return Number(value);
}
function object(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Envie um objeto JSON.');
}
function text(value, field, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    fail(400, `${field} é obrigatório e deve ter de 1 a ${max} caracteres.`);
  }
  return value.trim();
}
function boolean(value) {
  if (value !== true && value !== false) fail(400, 'ativo deve ser true ou false.');
  return value;
}
function money(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 999999.99 ||
      Math.abs(value * 100 - Math.round(value * 100)) > 0.000001) {
    fail(400, 'preco deve ser um número entre 0 e 999999.99 com até duas casas decimais.');
  }
  return Math.round(value * 100) / 100;
}
function integer(value, field, min = 0) {
  if (!Number.isSafeInteger(value) || value < min) fail(400, `${field} deve ser inteiro e no mínimo ${min}.`);
  return value;
}
function product(row) { return row ? { ...row, preco: Number(row.preco), ativo: Boolean(row.ativo) } : row; }
function handle(error, res) {
  if (error.status) return res.status(error.status).json({ erro: error.message });
  if (error.code === 'SQLITE_CONSTRAINT' && /UNIQUE/.test(error.message)) {
    return res.status(409).json({ erro: 'Já existe um produto com esse nome.' });
  }
  if (error.code === 'SQLITE_CONSTRAINT' && /FOREIGN KEY/.test(error.message)) {
    return res.status(409).json({ erro: 'Operação impedida por um registro vinculado.' });
  }
  console.error(error);
  return res.status(500).json({ erro: 'Erro interno do servidor.' });
}
module.exports = { fail, id, object, text, boolean, money, integer, product, handle };
