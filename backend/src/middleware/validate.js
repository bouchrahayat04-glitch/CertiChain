const ApiError = require('../utils/ApiError');
module.exports = (validator) => (req, res, next) => {
  try { validator(req); next(); } catch (err) { next(err instanceof ApiError ? err : new ApiError(400, err.message, 'VALIDATION_ERROR')); }
};
