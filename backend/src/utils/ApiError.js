class ApiError extends Error {
  constructor(status, message, code = 'INTERNAL_ERROR') {
    super(message); this.status = status; this.code = code;
    Error.captureStackTrace?.(this, this.constructor);
  }
}
module.exports = ApiError;
