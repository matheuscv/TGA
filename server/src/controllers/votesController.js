const pool = require('../db/pool');
const { ValidationError, ForbiddenError, NotFoundError, ConflictError } = require('../utils/errors');

async function castVote(req, res, next) {
  try {
    const { category_id, nominee_id } = req.body;
    if (!category_id || !nominee_id) throw new ValidationError('category_id e nominee_id são obrigatórios');

    const cat = await pool.query(
      'SELECT c.id, e.voting_closes_at FROM categories c JOIN editions e ON e.id = c.edition_id WHERE c.id = $1',
      [category_id]
    );
    if (!cat.rows[0]) throw new NotFoundError('Categoria não encontrada');

    const { voting_closes_at } = cat.rows[0];
    if (voting_closes_at && new Date(voting_closes_at) < new Date()) {
      throw new ForbiddenError('Votação encerrada para esta edição');
    }

    const nominee = await pool.query(
      'SELECT id FROM nominees WHERE id = $1 AND category_id = $2',
      [nominee_id, category_id]
    );
    if (!nominee.rows[0]) throw new NotFoundError('Indicado não encontrado nesta categoria');

    try {
      const result = await pool.query(
        'INSERT INTO votes (user_id, category_id, nominee_id) VALUES ($1, $2, $3) RETURNING *',
        [req.user.id, category_id, nominee_id]
      );
      res.status(201).json(result.rows[0]);
    } catch (err) {
      if (err.code === '23505') throw new ConflictError('Você já votou nesta categoria');
      throw err;
    }
  } catch (err) {
    next(err);
  }
}

async function getUserVotes(req, res, next) {
  try {
    const result = await pool.query(
      'SELECT id, category_id, nominee_id, created_at FROM votes WHERE user_id = $1',
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
}

module.exports = { castVote, getUserVotes };
