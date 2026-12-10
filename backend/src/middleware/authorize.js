const ApiError = require('../utils/ApiError');
exports.org1Only = (req, res, next) => req.user?.organization === 'Org1'
  ? next() : next(new ApiError(403, 'Only the university organization can perform this operation', 'FORBIDDEN'));
