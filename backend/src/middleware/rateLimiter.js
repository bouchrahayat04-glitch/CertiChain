'use strict';
const { rateLimit } = require('express-rate-limit');

const response = {
  success: false,
  message: 'Too many requests; try again later',
  error: { code: 'RATE_LIMITED' }
};

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: response
});

// Login receives a tighter per-IP limit to slow password guessing.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: response
});

module.exports = { globalLimiter, loginLimiter };
