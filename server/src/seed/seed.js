require('dotenv').config();
const pool = require('../db/pool');
const parseCSV = require('./parseCSV');

async function seed() {
  const rows = parseCSV();
  console.log(`Parsed ${rows.length} rows from CSV.`);

  const editionCache = {};
  const categoryCache = {};

  for (const row of rows) {
    // Upsert edition
    if (!editionCache[row.year]) {
      const res = await pool.query(
        `INSERT INTO editions (year) VALUES ($1)
         ON CONFLICT (year) DO UPDATE SET year = EXCLUDED.year
         RETURNING id`,
        [row.year]
      );
      editionCache[row.year] = res.rows[0].id;
    }
    const editionId = editionCache[row.year];

    // Upsert category
    const catKey = `${editionId}__${row.category}`;
    if (!categoryCache[catKey]) {
      const res = await pool.query(
        `INSERT INTO categories (edition_id, name) VALUES ($1, $2)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [editionId, row.category]
      );
      if (res.rows.length > 0) {
        categoryCache[catKey] = res.rows[0].id;
      } else {
        const existing = await pool.query(
          `SELECT id FROM categories WHERE edition_id = $1 AND name = $2`,
          [editionId, row.category]
        );
        categoryCache[catKey] = existing.rows[0].id;
      }
    }
    const categoryId = categoryCache[catKey];

    // Upsert nominee
    await pool.query(
      `INSERT INTO nominees (category_id, name, company, winner) VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING`,
      [categoryId, row.nominee, row.company, row.winner]
    );
  }

  console.log('Seed complete.');
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
