'use strict';

exports.up = async function (knex) {
  await knex.schema.createTable('produtos', table => {
    table.increments('id');
    table.string('nome', 80).notNullable().unique();
    table.string('categoria', 30).notNullable();
    table.decimal('preco', 8, 2).notNullable();
    table.integer('estoque').notNullable();
    table.boolean('ativo').notNullable().defaultTo(true);
    table.check('length(trim(nome)) BETWEEN 1 AND 80');
    table.check('length(trim(categoria)) BETWEEN 1 AND 30');
    table.check('preco >= 0 AND preco <= 999999.99');
    table.check("estoque >= 0 AND typeof(estoque) = 'integer'");
    table.check('ativo IN (0, 1)');
  });
  await knex.schema.createTable('pedidos', table => {
    table.increments('id');
    table.string('aluno_nome', 100).notNullable();
    table.integer('produto_id').unsigned().notNullable()
      .references('id').inTable('produtos').onDelete('RESTRICT');
    table.integer('quantidade').notNullable();
    table.decimal('valor_total', 8, 2).notNullable();
    table.timestamps(true, true);
    table.check('length(trim(aluno_nome)) BETWEEN 1 AND 100');
    table.check("quantidade >= 1 AND typeof(quantidade) = 'integer'");
    table.check('valor_total >= 0 AND valor_total <= 999999.99');
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('pedidos');
  await knex.schema.dropTableIfExists('produtos');
};
