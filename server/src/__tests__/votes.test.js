const request = require('supertest');
const app = require('../index');
const pool = require('../db/pool');

let token;
let userId;
let editionId;
let categoryId;
let nomineeId;

beforeAll(async () => {
  await pool.query('DELETE FROM users WHERE email LIKE $1', ['test_votes_%@test.com']);

  await request(app).post('/auth/register').send({ email: 'test_votes_user@test.com', password: 'senha123' });
  const loginRes = await request(app).post('/auth/login').send({ email: 'test_votes_user@test.com', password: 'senha123' });
  token = loginRes.body.accessToken;
  userId = loginRes.body.user.id;

  const edition = await pool.query(
    "INSERT INTO editions (year, voting_closes_at, results_visible) VALUES (8882, NOW() + INTERVAL '7 days', false) RETURNING id"
  );
  editionId = edition.rows[0].id;

  const category = await pool.query(
    'INSERT INTO categories (edition_id, name) VALUES ($1, $2) RETURNING id',
    [editionId, 'Melhor Narrativa']
  );
  categoryId = category.rows[0].id;

  const nominee = await pool.query(
    'INSERT INTO nominees (category_id, name, company) VALUES ($1, $2, $3) RETURNING id',
    [categoryId, 'Jogo Narrativo', 'Studio Teste']
  );
  nomineeId = nominee.rows[0].id;
});

afterAll(async () => {
  await pool.query('DELETE FROM votes WHERE user_id = $1', [userId]);
  await pool.query('DELETE FROM nominees WHERE category_id = $1', [categoryId]);
  await pool.query('DELETE FROM categories WHERE id = $1', [categoryId]);
  await pool.query('DELETE FROM editions WHERE id = $1', [editionId]);
  await pool.query('DELETE FROM users WHERE email LIKE $1', ['test_votes_%@test.com']);
});

describe('POST /votes', () => {
  it('registra voto com sucesso', async () => {
    const res = await request(app)
      .post('/votes')
      .set('Authorization', `Bearer ${token}`)
      .send({ category_id: categoryId, nominee_id: nomineeId });
    expect(res.status).toBe(201);
    expect(res.body.category_id).toBe(categoryId);
    expect(res.body.nominee_id).toBe(nomineeId);
  });

  it('rejeita voto duplicado na mesma categoria', async () => {
    const res = await request(app)
      .post('/votes')
      .set('Authorization', `Bearer ${token}`)
      .send({ category_id: categoryId, nominee_id: nomineeId });
    expect(res.status).toBe(409);
  });

  it('rejeita voto com campos ausentes', async () => {
    const res = await request(app)
      .post('/votes')
      .set('Authorization', `Bearer ${token}`)
      .send({ category_id: categoryId });
    expect(res.status).toBe(400);
  });

  it('rejeita voto quando votação está encerrada', async () => {
    const closedEdition = await pool.query(
      "INSERT INTO editions (year, voting_closes_at) VALUES (8883, NOW() - INTERVAL '1 hour') RETURNING id"
    );
    const closedCat = await pool.query(
      'INSERT INTO categories (edition_id, name) VALUES ($1, $2) RETURNING id',
      [closedEdition.rows[0].id, 'Cat Fechada']
    );
    const closedNominee = await pool.query(
      'INSERT INTO nominees (category_id, name) VALUES ($1, $2) RETURNING id',
      [closedCat.rows[0].id, 'Indicado Fechado']
    );

    const res = await request(app)
      .post('/votes')
      .set('Authorization', `Bearer ${token}`)
      .send({ category_id: closedCat.rows[0].id, nominee_id: closedNominee.rows[0].id });
    expect(res.status).toBe(403);

    await pool.query('DELETE FROM nominees WHERE id = $1', [closedNominee.rows[0].id]);
    await pool.query('DELETE FROM categories WHERE id = $1', [closedCat.rows[0].id]);
    await pool.query('DELETE FROM editions WHERE id = $1', [closedEdition.rows[0].id]);
  });

  it('rejeita indicado que não pertence à categoria', async () => {
    const otherCat = await pool.query(
      'INSERT INTO categories (edition_id, name) VALUES ($1, $2) RETURNING id',
      [editionId, 'Outra Categoria']
    );
    const otherNominee = await pool.query(
      'INSERT INTO nominees (category_id, name) VALUES ($1, $2) RETURNING id',
      [otherCat.rows[0].id, 'Outro Indicado']
    );

    const res = await request(app)
      .post('/votes')
      .set('Authorization', `Bearer ${token}`)
      .send({ category_id: categoryId, nominee_id: otherNominee.rows[0].id });
    expect(res.status).toBe(404);

    await pool.query('DELETE FROM nominees WHERE id = $1', [otherNominee.rows[0].id]);
    await pool.query('DELETE FROM categories WHERE id = $1', [otherCat.rows[0].id]);
  });
});

describe('GET /votes/me', () => {
  it('retorna votos do usuário autenticado', async () => {
    const res = await request(app)
      .get('/votes/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.some((v) => v.category_id === categoryId)).toBe(true);
  });

  it('requer autenticação', async () => {
    const res = await request(app).get('/votes/me');
    expect(res.status).toBe(401);
  });
});
