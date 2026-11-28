'use strict';

exports.seed = async function (knex) {
  await knex.transaction(async trx => {
    // Filhos antes dos pais para respeitar a chave estrangeira; seed repetível.
    await trx('pedidos').del();
    await trx('produtos').del();
    await trx('produtos').insert([
      { id: 1, nome: 'Café expresso', categoria: 'Bebidas', preco: 5, estoque: 50, ativo: true },
      { id: 2, nome: 'Suco natural', categoria: 'Bebidas', preco: 7.5, estoque: 30, ativo: true },
      { id: 3, nome: 'Água mineral', categoria: 'Bebidas', preco: 3, estoque: 60, ativo: true },
      { id: 4, nome: 'Pão de queijo', categoria: 'Lanches', preco: 4, estoque: 40, ativo: true },
      { id: 5, nome: 'Sanduíche natural', categoria: 'Lanches', preco: 10, estoque: 20, ativo: true },
      { id: 6, nome: 'Bolo de chocolate', categoria: 'Lanches', preco: 6, estoque: 15, ativo: false }
    ]);
    const pedidos = [
      { id: 1, aluno_nome: 'Ana', produto_id: 1, quantidade: 2, data: '2026-03-01 09:00:00' },
      { id: 2, aluno_nome: 'Bruno', produto_id: 4, quantidade: 3, data: '2026-03-02 10:00:00' },
      { id: 3, aluno_nome: 'Carla', produto_id: 2, quantidade: 1, data: '2026-03-03 11:00:00' },
      { id: 4, aluno_nome: 'Diego', produto_id: 5, quantidade: 2, data: '2026-03-04 12:00:00' },
      { id: 5, aluno_nome: 'Ana', produto_id: 3, quantidade: 4, data: '2026-03-05 13:00:00' }
    ];
    for (const { data, ...pedido } of pedidos) {
      const produto = await trx('produtos').where({ id: pedido.produto_id }).first();
      await trx('pedidos').insert({
        ...pedido, valor_total: Math.round(produto.preco * 100) * pedido.quantidade / 100,
        created_at: data, updated_at: data
      });
      await trx('produtos').where({ id: produto.id }).decrement('estoque', pedido.quantidade);
    }
  });
};
