const Board = require('../models/Board');
const User = require('../models/User');
const { hashPassword, verifyPassword, signToken } = require('../utils/auth');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

const register = async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!name || name.length > 80) {
    return res.status(400).json({ message: 'Enter your name (up to 80 characters)' });
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return res.status(400).json({ message: 'Enter a valid email address' });
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 200) {
    return res.status(400).json({ message: `Use a password of at least ${MIN_PASSWORD_LENGTH} characters` });
  }
  if (await User.exists({ email })) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  const isFirstUser = (await User.estimatedDocumentCount()) === 0;
  const user = await User.create({ name, email, passwordHash: await hashPassword(password) });

  // Boards made before accounts existed have no owner. The first instructor
  // to sign up on this server takes them over so they don't disappear.
  if (isFirstUser) {
    await Board.updateMany({ owner: null }, { $set: { owner: user._id } }, { timestamps: false });
  }

  res.status(201).json({ token: signToken(user._id), user: user.toPublic() });
};

const login = async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  const user = email ? await User.findOne({ email }).select('+passwordHash') : null;
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Incorrect email or password' });
  }
  res.status(200).json({ token: signToken(user._id), user: user.toPublic() });
};

const me = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(401).json({ message: 'Please log in to continue' });
  }
  res.status(200).json({ user: user.toPublic() });
};

module.exports = { register, login, me };
