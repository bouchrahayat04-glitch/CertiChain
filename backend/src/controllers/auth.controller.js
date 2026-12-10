const response = require('../utils/ApiResponse');
exports.login = auth => async (req, res, next) => { try { response(res, 200, 'Login successful', await auth.login(req.body.username, req.body.password)); } catch (e) { next(e); } };
exports.me = (req, res) => response(res, 200, 'Authenticated user', { user: req.user });
