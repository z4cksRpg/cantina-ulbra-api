'use strict';
const router = require('express').Router();
const controller = require('../controllers/produtosController');
router.get('/', controller.listar);
router.get('/:id', controller.buscar);
router.post('/', controller.criar);
router.put('/:id', controller.atualizar);
router.delete('/:id', controller.remover);
module.exports = router;
