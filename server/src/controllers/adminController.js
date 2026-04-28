const pool = require('../db/pool');
const { NotFoundError, ValidationError } = require('../utils/errors');

// Editions
async function createEdition(req, res, next) {
  try {
    const { year, voting_closes_at } = req.body;
    if (!year) throw new ValidationError('Ano é obrigatório');
    const result = await pool.query(
      'INSERT INTO editions (year, voting_closes_at) VALUES ($1, $2) RETURNING *',
      [year, voting_closes_at || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function updateEdition(req, res, next) {
  try {
    const { id } = req.params;
    const { voting_closes_at, results_visible } = req.body;
    const result = await pool.query(
      `UPDATE editions SET
         voting_closes_at = COALESCE($1, voting_closes_at),
         results_visible = COALESCE($2, results_visible)
       WHERE id = $3 RETURNING *`,
      [voting_closes_at ?? null, results_visible ?? null, id]
    );
    if (!result.rows[0]) throw new NotFoundError('Edição não encontrada');
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function deleteEdition(req, res, next) {
  try {
    const result = await pool.query('DELETE FROM editions WHERE id = $1 RETURNING id', [req.params.id]);
    if (!result.rows[0]) throw new NotFoundError('Edição não encontrada');
    res.json({ message: 'Edição removida' });
  } catch (err) {
    next(err);
  }
}

async function closeVoting(req, res, next) {
  try {
    const result = await pool.query(
      'UPDATE editions SET voting_closes_at = NOW() WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (!result.rows[0]) throw new NotFoundError('Edição não encontrada');
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function revealResults(req, res, next) {
  try {
    const result = await pool.query(
      'UPDATE editions SET results_visible = TRUE WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (!result.rows[0]) throw new NotFoundError('Edição não encontrada');
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

// Categories
async function createCategory(req, res, next) {
  try {
    const { id } = req.params;
    const { name } = req.body;
    if (!name) throw new ValidationError('Nome é obrigatório');
    const edition = await pool.query('SELECT id FROM editions WHERE id = $1', [id]);
    if (!edition.rows[0]) throw new NotFoundError('Edição não encontrada');
    const result = await pool.query(
      'INSERT INTO categories (edition_id, name) VALUES ($1, $2) RETURNING *',
      [id, name]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function deleteCategory(req, res, next) {
  try {
    const result = await pool.query('DELETE FROM categories WHERE id = $1 RETURNING id', [req.params.id]);
    if (!result.rows[0]) throw new NotFoundError('Categoria não encontrada');
    res.json({ message: 'Categoria removida' });
  } catch (err) {
    next(err);
  }
}

// Nominees
async function createNominee(req, res, next) {
  try {
    const { id } = req.params;
    const { name, company, winner } = req.body;
    if (!name) throw new ValidationError('Nome é obrigatório');
    const cat = await pool.query('SELECT id FROM categories WHERE id = $1', [id]);
    if (!cat.rows[0]) throw new NotFoundError('Categoria não encontrada');
    const result = await pool.query(
      'INSERT INTO nominees (category_id, name, company, winner) VALUES ($1, $2, $3, $4) RETURNING *',
      [id, name, company || null, winner ?? false]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
}

async function deleteNominee(req, res, next) {
  try {
    const result = await pool.query('DELETE FROM nominees WHERE id = $1 RETURNING id', [req.params.id]);
    if (!result.rows[0]) throw new NotFoundError('Indicado não encontrado');
    res.json({ message: 'Indicado removido' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createEdition, updateEdition, deleteEdition, closeVoting, revealResults,
  createCategory, deleteCategory,
  createNominee, deleteNominee,
};
