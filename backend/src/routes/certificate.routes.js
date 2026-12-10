const express = require('express');
const validate = require('../middleware/validate');
const v = require('../validators/certificate.validator');
const { org1Only } = require('../middleware/authorize');

// Create a fresh router for every app instance. A module-level router would
// retain handlers bound to previous test/app instances.
module.exports = (c, authenticate) => {
  const router = express.Router();
  router.use(authenticate);
  router.post('/', org1Only, validate(v.issue), c.issue);
  router.get('/', c.list);
  router.get('/stats', c.stats);
  router.get('/student/:studentId', validate(v.studentId), c.byStudent);
  router.get('/:id/verify', validate(v.id), c.verify);
  router.patch('/:id/revoke', org1Only, validate(v.id), c.revoke);
  router.get('/:id', validate(v.id), c.get);
  return router;
};
