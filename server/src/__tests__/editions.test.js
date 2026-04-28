const request = require('supertest');
const app = require('../index');
const pool = require('../db/pool');

let token;
let editionId;
let categoryId;
let nomineeId;

beforeAll(async () => {
  await pool.query('DELETE FROM votes');
  await pool.query('DELETE FROM users WHERE email LIKE $1', ['test_editions_%@test.com']);

  await request(app).post('/auth/register').send({ email: 'test_editions_user@test.com', password: 'senha123' });
  const loginRes = await request(app).post('/auth/login').send({ email: 'test_editions_user@test.com', password: 'senha123' });
  token = loginRes.body.accessToken;

  const edition = await pool.query(
    "INSERT INTO editions (year, voting_closes_at, results_visible) VALUES (8881, NOW() + INTERVAL '7 days', false) RETURNING id"
  );
  editionId = edition.rows[0].id;

  const category = await pool.query(
    'INSERT INTO categories (edition_id, name) VALUES ($1, $2) RETURNING id',
    [editionId, 'Melhor Jogo do Ano']
  );
  categoryId = category.rows[0].id;

  const nominee = await pool.query(
    'INSERT INTO nominees (category_id, name, company, winner) VALUES ($1, $2, $3, $4) RETURNING id',
    [categoryId, 'Jogo Teste', 'Empresa Teste', true]
  );
  nomineeId = nominee.rows[0].id;
});

afterAll(async () => {
  await pool.query('DELETE FROM nominees WHERE id = $1', [nomineeId]);
  await pool.query('DELETE FROM categories WHERE id = $1', [categoryId]);
  await pool.query('DELETE FROM editions WHERE id = $1', [editionId]);
  await pool.query('DELETE FROM users WHERE email LIKE $1', ['test_editions_%@test.com']);
});

describe('GET /editions', () => {
  it('requer autenticação', async () => {
    const res = await request(app).get('/editions');
    expect(res.status).toBe(401);
  });

  it('retorna lista de edições', async () => {
    const res = await request(app).get('/editions').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const edition = res.body.find((e) => e.id === editionId);
    expect(edition).toBeDefined();
    expect(edition.status).toBe('Votação aberta');
  });
});

describe('GET /editions/:id/categories', () => {
  it('retorna categorias da edição', async () => {
    const res = await request(app)
      .get(`/editions/${editionId}/categories`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.edition.id).toBe(editionId);
    expect(Array.isArray(res.body.categories)).toBe(true);
    expect(res.body.categories[0].name).toBe('Melhor Jogo do Ano');
    expect(res.body.categories[0].nominee_count).toBe(1);
  });

  it('retorna 404 para edição inexistente', async () => {
    const res = await request(app)
      .get('/editions/999999/categories')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});

describe('GET /editions/:id/categories/:catId', () => {
  it('retorna indicados da categoria', async () => {
    const res = await request(app)
      .get(`/editions/${editionId}/categories/${categoryId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.category.id).toBe(categoryId);
    expect(Array.isArray(res.body.nominees)).toBe(true);
    expect(res.body.nominees[0].name).toBe('Jogo Teste');
  });

  it('retorna 404 para categoria inexistente', async () => {
    const res = await request(app)
      .get(`/editions/${editionId}/categories/999999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});

describe('GET /editions/:id/results', () => {
  it('retorna 403 quando results_visible = false', async () => {
    const res = await request(app)
      .get(`/editions/${editionId}/results`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('retorna resultados quando results_visible = true', async () => {
    await pool.query('UPDATE editions SET results_visible = true WHERE id = $1', [editionId]);

    const res = await request(app)
      .get(`/editions/${editionId}/results`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.edition.id).toBe(editionId);
    expect(Array.isArray(res.body.categories)).toBe(true);
    expect(res.body.categories[0].nominees[0].vote_percentage).toBeDefined();

    await pool.query('UPDATE editions SET results_visible = false WHERE id = $1', [editionId]);
  });

  it('retorna 404 para edição inexistente', async () => {
    const res = await request(app)
      .get('/editions/999999/results')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});
