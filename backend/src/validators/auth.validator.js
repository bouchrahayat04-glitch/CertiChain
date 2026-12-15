'use strict';
const ApiError = require('../utils/ApiError');
exports.login = req => {
  const body = req.body || {};
  if (typeof body.username !== 'string' || !body.username.trim() || body.username.length > 120 ||
      typeof body.password !== 'string' || !body.password || body.password.length > 256) {
    throw new ApiError(400, 'A valid username and password are required', 'VALIDATION_ERROR');
  }
};
