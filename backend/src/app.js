'use strict';
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const ApiError = require('./utils/ApiError');
const corsOptions = require('./config/cors');
const { globalLimiter } = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');
const AuthService = require('./services/auth.service');
const FabricService = require('./services/fabric.service');
const { CertificateService } = require('./services/certificate.service');
const authController = require('./controllers/auth.controller');
const certificateController = require('./controllers/certificate.controller');
const healthController = require('./controllers/health.controller');
const authRoutes = require('./routes/auth.routes');
const certificateRoutes = require('./routes/certificate.routes');
const authenticateFactory = require('./middleware/authenticate');

function createApp(config, dependencies = {}) {
  const app = express();
  const auth = dependencies.auth || new AuthService(config);
  const fabric = dependencies.fabric || new FabricService(config.fabric);
  const certificates = dependencies.certificates || new CertificateService(fabric);
  const authenticate = authenticateFactory(config.jwtSecret, config.demoUsers);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors(corsOptions(config.frontendUrl)));
  app.use(express.json({ limit: '1mb', strict: true }));
  app.use(globalLimiter);

  app.get('/api/health', healthController.health);
  app.get('/api/health/fabric', async (req, res) => {
    const statuses = {};
    for (const org of ['Org1', 'Org2']) {
      try { await fabric.evaluate(org, 'Ping'); statuses[org] = 'up'; }
      catch { statuses[org] = 'down'; }
    }
    const up = Object.values(statuses).every(v => v === 'up');
    res.status(up ? 200 : 503).json({ success: up, data: { status: up ? 'ready' : 'degraded', organizations: statuses } });
  });
  app.use('/api/auth', authRoutes({ ...authController, login: authController.login(auth) }, authenticate));
  app.use('/api/certificates', certificateRoutes({
    issue: certificateController.issue(certificates),
    list: certificateController.list(certificates),
    get: certificateController.get(certificates),
    verify: certificateController.verify(certificates),
    revoke: certificateController.revoke(certificates),
    stats: certificateController.stats(certificates),
    byStudent: certificateController.byStudent(certificates)
  }, authenticate));

  app.use((req, res, next) => next(new ApiError(404, 'Route not found', 'ROUTE_NOT_FOUND')));
  app.use(errorHandler);
  app.locals.fabricService = fabric;
  return app;
}
module.exports = { createApp };
