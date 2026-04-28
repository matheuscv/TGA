const { AppError } = require('../utils/errors');

function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  // PostgreSQL unique violation
  if (err.code === '23505') {
    return res.status(409).json({ error: 'Registro já existe' });
  }
  console.error(err);
  res.status(500).json({ error: 'Erro interno do servidor' });
}

module.exports = errorHandler;
