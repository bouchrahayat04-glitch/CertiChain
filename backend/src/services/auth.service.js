const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const ApiError = require('../utils/ApiError');
class AuthService {
  constructor(config) {
    this.secret = config.jwtSecret; this.expiresIn = config.jwtExpiresIn;
    this.users = config.demoUsers.map(({ password, ...u }) => ({ ...u, passwordHash: bcrypt.hashSync(password, 12) }));
    this.dummyHash = bcrypt.hashSync('constant-time-dummy-password', 12);
  }
  async login(username, password) {
    const user = this.users.find(u => u.username === username);
    const hash = user?.passwordHash || this.dummyHash;
    if (!(await bcrypt.compare(password, hash)) || !user)
      throw new ApiError(401, 'Invalid username or password', 'INVALID_CREDENTIALS');
    const publicUser = { id: user.username, username: user.username, organization: user.organization, mspId: user.mspId, role: user.role };
    const token = jwt.sign({ username: publicUser.username, organization: publicUser.organization, mspId: publicUser.mspId, role: publicUser.role }, this.secret, { subject: publicUser.id, expiresIn: this.expiresIn });
    return { token, user: publicUser };
  }
}
module.exports = AuthService;
