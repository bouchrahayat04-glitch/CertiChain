'use strict';
const ApiError = require('../utils/ApiError');

module.exports = function corsOptions(frontendUrl) {
  const allowed = new Set(String(frontendUrl).split(',').map(value => value.trim()).filter(Boolean));
  return {
    origin(origin, callback) {
      if (!origin || allowed.has(origin)) return callback(null, true);
      return callback(new ApiError(403, 'Origin is not allowed', 'CORS_ORIGIN_DENIED'));
    },
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    optionsSuccessStatus: 204
  };
};
