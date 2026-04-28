const pool = require('../db/pool');
const { hashPassword, comparePassword } = require('../utils/password');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { ValidationError, AuthError, ConflictError } = require('../utils/errors');

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000,
  secure: process.env.NODE_ENV === 'production',
};

async function register(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) throw new ValidationError('Email e senha são obrigatórios');
    if (password.length < 8) throw new ValidationError('Senha deve ter no mínimo 8 caracteres');

    const exists = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (exists.rows.length > 0) throw new ConflictError('Email já cadastrado');

    const password_hash = await hashPassword(password);
    const result = await pool.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, role',
      [email, password_hash]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) throw new ValidationError('Email e senha são obrigatórios');

    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];
    if (!user) throw new AuthError('Credenciais inválidas');

    const valid = await comparePassword(password, user.password_hash);
    if (!valid) throw new AuthError('Credenciais inválidas');

    const payload = { id: user.id, email: user.email, role: user.role };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    await pool.query(
      'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, NOW() + INTERVAL \'7 days\')',
      [user.id, refreshToken]
    );

    res.cookie('refreshToken', refreshToken, COOKIE_OPTS);
    res.json({ accessToken, user: { id: user.id, email: user.email, role: user.role } });
  } catch (err) {
    next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) throw new AuthError('Refresh token ausente');

    const payload = verifyRefreshToken(token);

    const stored = await pool.query(
      'SELECT id FROM refresh_tokens WHERE token = $1 AND expires_at > NOW()',
      [token]
    );
    if (!stored.rows[0]) throw new AuthError('Refresh token inválido ou expirado');

    const result = await pool.query('SELECT id, email, role FROM users WHERE id = $1', [payload.id]);
    if (!result.rows[0]) throw new AuthError('Usuário não encontrado');

    const user = result.rows[0];
    const accessToken = signAccessToken({ id: user.id, email: user.email, role: user.role });
    res.json({ accessToken });
  } catch (err) {
    next(new AuthError('Refresh token inválido ou expirado'));
  }
}

async function logout(req, res) {
  const token = req.cookies?.refreshToken;
  if (token) {
    await pool.query('DELETE FROM refresh_tokens WHERE token = $1', [token]);
  }
  res.clearCookie('refreshToken', { httpOnly: true, sameSite: 'strict' });
  res.json({ message: 'Logout realizado' });
}

module.exports = { register, login, refresh, logout };
