# Cantina ULBRA API

**Disciplina:** Desenvolvimento Back-End - AP2.

**Autor:**

Isaac Brasil Batista

API para gerenciar produtos e pedidos da cantina, com controle transacional de estoque
e relatórios de vendas. Tecnologias: **Node.js, Express, Knex.js e SQLite3**.

## Instalação e execução

Requisito: Node.js 20 ou superior e npm. Execute dentro desta pasta:

```sh
npm install
npx knex migrate:latest
npx knex seed:run
npm start
```

Endereço padrão: `http://localhost:3001`. A variável `PORT` muda a porta; `DB_FILE`
permite escolher outro arquivo de banco. O padrão é `src/database/cantina.sqlite3`.
Use Ctrl+C para encerrar. O banco persiste entre reinícios.

Também estão disponíveis `npm run migrate` e `npm run seed`.
**Atenção:** o seed limpa produtos e pedidos antes de inserir os dados de demonstração.
Não o execute em um banco com dados que deseja preservar.

```sh
npm test
```

Os testes usam um banco SQLite exclusivo em memória. Não alteram o banco de uso normal.
Verificam CRUD, validações, R1-R5, seed repetível, paginação, joins, agregações, datas,
integridade no banco, disputa de estoque, rollback após falha forçada e migrations reversíveis.

## Estrutura

```text
cantina-ulbra-api/
├── src/
│   ├── controllers/
│   │   ├── helpers.js
│   │   ├── produtosController.js
│   │   ├── pedidosController.js
│   │   └── relatoriosController.js
│   ├── routes/
│   │   ├── produtosRoutes.js
│   │   ├── pedidosRoutes.js
│   │   └── relatoriosRoutes.js
│   ├── database/
│   │   ├── migrations/001_criar_tabelas.js
│   │   ├── seeds/001_dados_iniciais.js
│   │   └── connection.js
│   └── server.js
├── test/api.test.js
├── knexfile.js
├── .gitignore
├── package.json
└── README.md
```

Os arquivos em `routes` contêm apenas o roteamento com `express.Router()`.
`server.js` configura JSON, prefixos e middlewares de erro; as regras ficam nos controllers.
Cada endpoint possui try/catch e resposta controlada para falhas inesperadas.

## Banco e seed

`produtos`: ID autoincremental, nome único até 80 caracteres, categoria até 30,
preço decimal(8,2), estoque inteiro não negativo e ativo com padrão true.

`pedidos`: ID autoincremental, aluno até 100 caracteres, produto obrigatório por chave
estrangeira, quantidade inteira mínima 1, valor_total decimal(8,2) e timestamps automáticos.
A chave estrangeira usa `ON DELETE RESTRICT` e `PRAGMA foreign_keys = ON` é habilitado
em toda conexão. CHECKs também protegem quantidades e estoque diretamente no banco.

SQLite não impõe a escala de DECIMAL como bancos de tipagem rígida; por isso a API
valida até duas casas decimais e faz a multiplicação usando centavos inteiros.
Valores monetários são números JSON, por exemplo `7.5` equivale a R$ 7,50.

O seed cria seis produtos em Bebidas e Lanches e cinco pedidos entre 01 e 05/03/2026.
Os pedidos do seed também debitam estoque. Rodar o seed novamente restaura exatamente
o mesmo conjunto, sem duplicações.

| ID | Produto | Preço | Estoque após seed | Ativo |
| --- | --- | --- | --- | --- |
| 1 | Café expresso | 5.00 | 48 | true |
| 2 | Suco natural | 7.50 | 29 | true |
| 3 | Água mineral | 3.00 | 56 | true |
| 4 | Pão de queijo | 4.00 | 37 | true |
| 5 | Sanduíche natural | 10.00 | 18 | true |
| 6 | Bolo de chocolate | 6.00 | 15 | false |

## Todos os endpoints

Base: `http://localhost:3001`. Envie corpos com `Content-Type: application/json`.
Exemplos resumem objetos com timestamps; os IDs novos dependem dos dados existentes.

| Método | Rota | Descrição e exemplo de requisição | Exemplo de resposta |
| --- | --- | --- | --- |
| GET | `/api/produtos` | Lista; filtros opcionais `?categoria=Bebidas&ativo=true` | 200: `[{"id":1,"nome":"Café expresso","categoria":"Bebidas","preco":5,"estoque":48,"ativo":true}, ...]` |
| GET | `/api/produtos/:id` | Busca; ex.: `/api/produtos/1` | 200: `{"id":1,"nome":"Café expresso","categoria":"Bebidas","preco":5,"estoque":48,"ativo":true}` |
| POST | `/api/produtos` | `{"nome":"Tapioca","categoria":"Lanches","preco":8.5,"estoque":10}` | 201: `{"id":7,"nome":"Tapioca","categoria":"Lanches","preco":8.5,"estoque":10,"ativo":true}` |
| PUT | `/api/produtos/:id` | Ex.: `/api/produtos/7`, corpo `{"ativo":false}` | 200: `{"id":7,"nome":"Tapioca","categoria":"Lanches","preco":8.5,"estoque":10,"ativo":false}` |
| DELETE | `/api/produtos/:id` | Ex.: `/api/produtos/7`, sem pedidos vinculados | 204: corpo vazio |
| GET | `/api/pedidos` | Ex.: `?limit=1&offset=0&aluno_nome=Ana` | 200: `{"data":[{"id":1,"aluno_nome":"Ana","produto_id":1,"quantidade":2,"valor_total":10,"created_at":"2026-03-01 09:00:00","updated_at":"2026-03-01 09:00:00"}],"total":2,"limit":1,"offset":0}` |
| GET | `/api/pedidos/:id` | Ex.: `/api/pedidos/1`; join traz produto_nome | 200: `{"id":1,"aluno_nome":"Ana","produto_id":1,"quantidade":2,"valor_total":10,"created_at":"2026-03-01 09:00:00","updated_at":"2026-03-01 09:00:00","produto_nome":"Café expresso"}` |
| POST | `/api/pedidos` | `{"aluno_nome":"Eva","produto_id":1,"quantidade":2,"valor_total":0.01}` | 201: pedido com `valor_total: 10`, ID e timestamps gerados; estoque de 1 reduz em 2 |
| DELETE | `/api/pedidos/:id` | Ex.: `/api/pedidos/1`; cancela e devolve 2 ao estoque | 204: corpo vazio |
| GET | `/api/relatorios/vendas-por-categoria` | Sem corpo | 200: `[{"categoria":"Bebidas","total_vendido":29.5,"quantidade_itens":7,"quantidade_pedidos":3},{"categoria":"Lanches","total_vendido":32,"quantidade_itens":5,"quantidade_pedidos":2}]` |
| GET | `/api/relatorios/top-produtos` | Sem corpo; até cinco, ordenados por unidades vendidas | 200: `[{"id":3,"nome":"Água mineral","quantidade_vendida":4,"total_vendido":12}, ...]` |
| GET | `/api/relatorios/faturamento` | `?data_inicio=2026-03-01&data_fim=2026-03-05` | 200: `{"data_inicio":"2026-03-01","data_fim":"2026-03-05","faturamento":61.5}` |

Os relatórios acima consideram o banco logo após o seed, antes das alterações dos exemplos.
`quantidade_itens` soma unidades; `quantidade_pedidos` conta registros de pedidos.
O top usa quantidade vendida e desempata pelo ID; produtos sem vendas não aparecem.
Cancelamentos removem o pedido e deixam de compor os relatórios, como prevê o enunciado.

### Filtros, atualização e validação

- Listagem de pedidos sempre aplica `limit` e `offset`; padrões: 10 e 0. `limit`: 1 a 100.
- `aluno_nome` busca parcialmente pelo nome; `categoria` usa correspondência exata.
- `ativo` na query aceita `true` ou `false`; no corpo aceita apenas booleanos JSON.
- PUT permite atualizar um ou mais campos de produto, incluindo ativo; campos ausentes são preservados.
- Nome e categoria não podem ser vazios; estoque não pode ser negativo ou fracionário.
- Preço entre 0 e 999999.99, com até duas casas decimais. Quantidade mínima: 1, inteira.
- Datas devem ser válidas em `AAAA-MM-DD`; o período inclui o dia final inteiro.
- Timestamp padrão do SQLite usa UTC. O filtro de faturamento também considera dias UTC.
- Campos adicionais não são persistidos. `valor_total` enviado pelo cliente é sempre ignorado.

| Status | Quando é usado | Exemplo |
| --- | --- | --- |
| 200 | Leitura ou atualização | Objeto, lista ou relatório |
| 201 | Criação | Objeto criado e header Location |
| 204 | Exclusão | Sem corpo |
| 400 | Dados ou filtros inválidos; produto inativo | `{"erro":"Produto inativo não pode ser vendido."}` |
| 404 | Recurso, produto do pedido ou rota inexistente | `{"erro":"Produto não encontrado."}` |
| 409 | Estoque insuficiente, nome duplicado ou produto com histórico | `{"erro":"Estoque insuficiente."}` |
| 500 | Falha inesperada, com detalhes apenas no console | `{"erro":"Erro interno do servidor."}` |

### Exemplos cURL

Execute em Git Bash ou outro terminal com suporte a aspas simples. Também é possível
importar os comandos no Postman ou Thunder Client. Comece com o seed recém-executado.

```sh
curl -i 'http://localhost:3001/api/produtos?categoria=Bebidas&ativo=true'
curl -i http://localhost:3001/api/produtos/1
curl -i -X POST http://localhost:3001/api/produtos -H 'Content-Type: application/json' -d '{"nome":"Tapioca","categoria":"Lanches","preco":8.5,"estoque":10}'
curl -i -X PUT http://localhost:3001/api/produtos/7 -H 'Content-Type: application/json' -d '{"ativo":false}'
curl -i -X DELETE http://localhost:3001/api/produtos/7
curl -i 'http://localhost:3001/api/pedidos?limit=2&offset=0&aluno_nome=Ana'
curl -i http://localhost:3001/api/pedidos/1
curl -i -X POST http://localhost:3001/api/pedidos -H 'Content-Type: application/json' -d '{"aluno_nome":"Eva","produto_id":1,"quantidade":2,"valor_total":0.01}'
curl -i -X DELETE http://localhost:3001/api/pedidos/6
curl -i http://localhost:3001/api/relatorios/vendas-por-categoria
curl -i http://localhost:3001/api/relatorios/top-produtos
curl -i 'http://localhost:3001/api/relatorios/faturamento?data_inicio=2026-03-01&data_fim=2026-03-05'
```

Exemplos de erro:

```sh
curl -i -X POST http://localhost:3001/api/pedidos -H 'Content-Type: application/json' -d '{"aluno_nome":"Eva","produto_id":1,"quantidade":999}'
curl -i -X POST http://localhost:3001/api/pedidos -H 'Content-Type: application/json' -d '{"aluno_nome":"Eva","produto_id":6,"quantidade":1}'
curl -i -X DELETE http://localhost:3001/api/produtos/1
```

Retornos esperados: 409 por estoque insuficiente, 400 por produto inativo e 409 por
produto com histórico, respectivamente.

## Regras de negócio e transações do Knex

**R1:** em `pedidosController.criar`, o preço é consultado no banco. A API multiplica
o preço em centavos pela quantidade e grava o total calculado. O corpo do cliente não
controla esse valor. Alterações futuras de preço não reescrevem pedidos anteriores.

**R2 e R4:** dentro de `db.transaction`, a API verifica a existência do produto,
se está ativo e se há estoque. Um UPDATE condicionado a `estoque >= quantidade`
debita a quantidade. Não há venda de produto inativo ou com saldo insuficiente.

**R3, criação:** o débito do estoque e o INSERT do pedido pertencem à mesma transação.
Se o INSERT falhar depois do débito, o Knex desfaz a alteração de estoque.
O callback de `db.transaction(async trx => ...)` confirma somente quando termina
sem exceção; uma exceção causa rollback. Todas as consultas desse bloco usam `trx`.

**R3, cancelamento:** buscar o pedido, removê-lo e devolver sua quantidade ao estoque
também ocorre em uma transação. Uma segunda exclusão recebe 404 e não duplica a devolução.

**R5:** a exclusão de produto verifica pedidos vinculados em transação e retorna 409.
Além da regra na API, a chave estrangeira RESTRICT bloqueia exclusões diretas no banco.

O pool SQLite usa uma conexão, serializando as transações deste processo.
O teste de disputa de estoque envia duas vendas simultâneas e confirma que o saldo
não fica negativo. Não há SQL montado com entrada do usuário: o Knex usa parâmetros.
Os PRAGMAs são instruções fixas de configuração. Relatórios usam campos explícitos,
joins, `groupBy`, `sum`, `count` e `whereBetween`.

## Entrega e versionamento

1. Confira a identificação do autor neste README.
2. Crie um repositório GitHub público, ou libere acesso ao professor.
3. Versione o conteúdo desta pasta. Não envie node_modules, banco SQLite ou .env.
4. Entregue o **link direto do repositório** no campo da atividade.

Exemplo de comandos após criar um repositório vazio no GitHub, substituindo SEU_USUARIO:

```sh
git init
git add .
git commit -m "Implementa API da cantina com estoque e relatórios"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/cantina-ulbra-api.git
git push -u origin main
```

Um ZIP é útil para transportar os arquivos, mas a entrega exigida pelo professor é
o link do repositório, não o arquivo compactado.


