import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError, wrap } from '../utils/errors.js';
import User from '../models/User.js';
import Admin from '../models/Admin.js';

// User and admin tokens are signed with a different `role` claim and are accepted
// only by their own middleware, so a customer token can never reach admin APIs.
export const signToken = (id, role) =>
  jwt.sign({ sub: String(id), role }, env.jwtSecret, { expiresIn: role === 'admin' ? '12h' : '7d' });

function readToken(req, role) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) throw new AppError(401, 'Please log in');
  let payload;
  try {
    payload = jwt.verify(header.slice(7), env.jwtSecret);
  } catch {
    throw new AppError(401, 'Session expired, please log in again');
  }
  if (payload.role !== role) throw new AppError(403, 'You are not allowed to access this resource');
  return payload;
}

export const requireUser = wrap(async (req, res, next) => {
  const payload = readToken(req, 'user');
  const user = await User.findById(payload.sub);
  if (!user) throw new AppError(401, 'Account not found');
  if (user.status !== 'Active') throw new AppError(403, 'Your account has been deactivated');
  req.user = user;
  next();
});

export const requireAdmin = wrap(async (req, res, next) => {
  const payload = readToken(req, 'admin');
  const admin = await Admin.findById(payload.sub);
  if (!admin) throw new AppError(401, 'Admin not found');
  req.admin = admin;
  next();
});
