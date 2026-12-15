const response = require('../utils/ApiResponse');
const wrap = fn => async (req, res, next) => { try { const data = await fn(req); response(res, 200, 'Request completed successfully', data); } catch (e) { next(e); } };
exports.issue = service => wrap(async req => {
  const result = await service.issue(req.user.organization, req.body);
  return result.certificate;
});
exports.list = service => wrap(req => service.list(req.user.organization, req.query));
exports.stats = service => wrap(req => service.stats(req.user.organization));
exports.get = service => wrap(req => service.get(req.user.organization, req.params.id));
exports.verify = service => wrap(req => service.verify(req.user.organization, req.params.id));
exports.revoke = service => wrap(async req => ({ certificate: await service.revoke(req.user.organization, req.params.id) }));
exports.byStudent = service => wrap(req => service.byStudent(req.user.organization, req.params.studentId));
