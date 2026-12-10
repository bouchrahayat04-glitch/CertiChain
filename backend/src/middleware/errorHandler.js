'use strict';
const ApiError = require('../utils/ApiError');

module.exports = function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  // body-parser / express.json syntax and size errors.
  if (err instanceof SyntaxError && err.status === 400 && Object.prototype.hasOwnProperty.call(err, 'body')) {
    return res.status(400).json({
      success: false,
      message: 'Request body contains invalid JSON',
      error: { code: 'INVALID_JSON' }
    });
  }
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({
      success: false,
      message: 'Request body is too large',
      error: { code: 'PAYLOAD_TOO_LARGE' }
    });
  }

  const known = err instanceof ApiError;
  const status = known ? err.status : 500;
  const code = known ? err.code : 'INTERNAL_ERROR';
  const message = known ? err.message : 'An unexpected error occurred';

  if (!known || status >= 500) {
    // Keep details in server logs only; never return Fabric paths, peer details,
    // stack traces, or internal exception messages to API clients.
    console.error('[api-error]', { method: req.method, path: req.path, code, message: err.message });
  }

  return res.status(status).json({ success: false, message, error: { code } });
};
