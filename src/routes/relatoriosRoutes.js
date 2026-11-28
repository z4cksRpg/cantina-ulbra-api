'use strict';
const router = require('express').Router();
const controller = require('../controllers/relatoriosController');
router.get('/vendas-por-categoria', controller.vendasPorCategoria);
router.get('/top-produtos', controller.topProdutos);
router.get('/faturamento', controller.faturamento);
module.exports = router;
