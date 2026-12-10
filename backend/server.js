'use strict';
const { getConfig } = require('./src/config/env');
const { createApp } = require('./src/app');
async function start() {
  const config = getConfig();
  const app = createApp(config);
  const server = app.listen(config.port, () => console.log(`CertiChain API listening on port ${config.port}`));
  const shutdown = async signal => {
    console.log(`${signal} received; shutting down`);
    server.close(async () => { await app.locals.fabricService.close(); process.exit(0); });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  return server;
}
if (require.main === module) start().catch(err => { console.error('Startup failed:', err.message); process.exit(1); });
module.exports = { start };
