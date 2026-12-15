'use strict';
const jwt = require('jsonwebtoken');
const ApiError = require('../utils/ApiError');

const allowedRoles = new Map([
  ['Org1', 'university_admin'],
  ['Org2', 'employer']
]);

module.exports = function authenticate(secret, configuredUsers = []) {
  const usersByUsername = new Map(configuredUsers.map(user => [user.username, user]));

  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(header);
    if (!match) return next(new ApiError(401, 'Authentication required', 'AUTH_REQUIRED'));

    try {
      const payload = jwt.verify(match[1], secret, { algorithms: ['HS256'] });
      const configuredUser = usersByUsername.get(payload.username);
      const expectedRole = allowedRoles.get(payload.organization);
      const validClaims = typeof payload.sub === 'string' &&
        payload.sub === payload.username &&
        typeof payload.username === 'string' &&
        ['Org1', 'Org2'].includes(payload.organization) &&
        payload.role === expectedRole &&
        configuredUser &&
        configuredUser.organization === payload.organization &&
        configuredUser.mspId === payload.mspId &&
        configuredUser.role === payload.role;

      if (!validClaims) throw new Error('Invalid token claims');

      req.user = {
        id: payload.sub,
        username: payload.username,
        organization: configuredUser.organization,
        mspId: configuredUser.mspId,
        role: configuredUser.role
      };
      return next();
    } catch {
      return next(new ApiError(401, 'Invalid or expired token', 'INVALID_TOKEN'));
    }
  };
};
