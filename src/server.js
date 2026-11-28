'use strict';
const express = require('express');
const db = require('./database/connection');
const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use('/api/produtos', require('./routes/produtosRoutes'));
app.use('/api/pedidos', require('./routes/pedidosRoutes'));
app.use('/api/relatorios', require('./routes/relatoriosRoutes'));
app.use((req, res) => res.status(404).json({ erro: 'Rota ou método não encontrado.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });
  if (error.type === 'entity.too.large') return res.status(400).json({ erro: 'Corpo excede o limite de 1 MB.' });
  console.error(error);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

if (require.main === module) {
  const port = Number(process.env.PORT || 3001);
  const server = app.listen(port, () => console.log(`Cantina ULBRA em http://localhost:${port}`));
  const stop = () => server.close(() => db.destroy().then(() => process.exit(0)));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
module.exports = app;
