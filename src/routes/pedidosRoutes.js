'use strict';
const router = require('express').Router();
const controller = require('../controllers/pedidosController');
router.get('/', controller.listar);
router.get('/:id', controller.buscar);
router.post('/', controller.criar);
router.delete('/:id', controller.remover);
module.exports = router;
