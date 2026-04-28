const pool = require('../db/pool');
const { NotFoundError, ForbiddenError } = require('../utils/errors');

function deriveStatus(edition) {
  if (edition.results_visible) return 'Resultados disponíveis';
  if (!edition.voting_closes_at || new Date(edition.voting_closes_at) > new Date()) return 'Votação aberta';
  return 'Votação encerrada';
}

async function listEditions(req, res, next) {
  try {
    const result = await pool.query('SELECT * FROM editions ORDER BY year DESC');
    const editions = result.rows.map((e) => ({ ...e, status: deriveStatus(e) }));
    res.json(editions);
  } catch (err) {
    next(err);
  }
}

async function getCategories(req, res, next) {
  try {
    const { id } = req.params;
    const edition = await pool.query('SELECT * FROM editions WHERE id = $1', [id]);
    if (!edition.rows[0]) throw new NotFoundError('Edição não encontrada');

    const result = await pool.query(
      `SELECT c.*, COUNT(n.id)::int AS nominee_count
       FROM categories c
       LEFT JOIN nominees n ON n.category_id = c.id
       WHERE c.edition_id = $1
       GROUP BY c.id
       ORDER BY c.name`,
      [id]
    );
    res.json({ edition: { ...edition.rows[0], status: deriveStatus(edition.rows[0]) }, categories: result.rows });
  } catch (err) {
    next(err);
  }
}

async function getCategoryNominees(req, res, next) {
  try {
    const { id, catId } = req.params;
    const cat = await pool.query(
      'SELECT c.*, e.voting_closes_at, e.results_visible FROM categories c JOIN editions e ON e.id = c.edition_id WHERE c.id = $1 AND c.edition_id = $2',
      [catId, id]
    );
    if (!cat.rows[0]) throw new NotFoundError('Categoria não encontrada');

    const nominees = await pool.query(
      'SELECT id, name, company FROM nominees WHERE category_id = $1 ORDER BY name',
      [catId]
    );
    res.json({ category: cat.rows[0], nominees: nominees.rows });
  } catch (err) {
    next(err);
  }
}

async function getResults(req, res, next) {
  try {
    const { id } = req.params;
    const edition = await pool.query('SELECT * FROM editions WHERE id = $1', [id]);
    if (!edition.rows[0]) throw new NotFoundError('Edição não encontrada');
    if (!edition.rows[0].results_visible) throw new ForbiddenError('Resultados ainda não disponíveis');

    const result = await pool.query(
      `SELECT
         c.id AS category_id,
         c.name AS category_name,
         n.id AS nominee_id,
         n.name AS nominee_name,
         n.company,
         n.winner,
         COUNT(v.id)::int AS vote_count
       FROM categories c
       JOIN nominees n ON n.category_id = c.id
       LEFT JOIN votes v ON v.nominee_id = n.id
       WHERE c.edition_id = $1
       GROUP BY c.id, c.name, n.id, n.name, n.company, n.winner
       ORDER BY c.name, vote_count DESC`,
      [id]
    );

    const byCategory = {};
    for (const row of result.rows) {
      if (!byCategory[row.category_id]) {
        byCategory[row.category_id] = { category_id: row.category_id, category_name: row.category_name, nominees: [] };
      }
      byCategory[row.category_id].nominees.push({
        id: row.nominee_id,
        name: row.nominee_name,
        company: row.company,
        winner: row.winner,
        vote_count: row.vote_count,
      });
    }

    // Compute percentages
    const categories = Object.values(byCategory).map((cat) => {
      const total = cat.nominees.reduce((sum, n) => sum + n.vote_count, 0);
      return {
        ...cat,
        nominees: cat.nominees.map((n) => ({
          ...n,
          vote_percentage: total > 0 ? Math.round((n.vote_count / total) * 100) : 0,
        })),
      };
    });

    res.json({ edition: edition.rows[0], categories });
  } catch (err) {
    next(err);
  }
}

module.exports = { listEditions, getCategories, getCategoryNominees, getResults };
