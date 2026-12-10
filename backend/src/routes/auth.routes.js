'use strict';
const express = require('express');
const validate = require('../middleware/validate');
const validator = require('../validators/auth.validator');
const { loginLimiter } = require('../middleware/rateLimiter');

module.exports = (controller, authenticate) => {
  const router = express.Router();
  router.post('/login', loginLimiter, validate(validator.login), controller.login);
  router.get('/me', authenticate, controller.me);
  return router;
};
