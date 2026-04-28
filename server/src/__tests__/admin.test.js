const request = require('supertest');
const app = require('../index');
const pool = require('../db/pool');

let adminToken;
let userToken;
let editionId;
let categoryId;
let nomineeId;

beforeAll(async () => {
  await pool.query('DELETE FROM users WHERE email LIKE $1', ['test_admin_%@test.com']);

  await request(app).post('/auth/register').send({ email: 'test_admin_user@test.com', password: 'senha123' });
  const userLogin = await request(app).post('/auth/login').send({ email: 'test_admin_user@test.com', password: 'senha123' });
  userToken = userLogin.body.accessToken;

  await request(app).post('/auth/register').send({ email: 'test_admin_admin@test.com', password: 'senha123' });
  await pool.query("UPDATE users SET role = 'admin' WHERE email = $1", ['test_admin_admin@test.com']);
  const adminLogin = await request(app).post('/auth/login').send({ email: 'test_admin_admin@test.com', password: 'senha123' });
  adminToken = adminLogin.body.accessToken;
});

afterAll(async () => {
  if (nomineeId) await pool.query('DELETE FROM nominees WHERE id = $1', [nomineeId]);
  if (categoryId) await pool.query('DELETE FROM categories WHERE id = $1', [categoryId]);
  if (editionId) await pool.query('DELETE FROM editions WHERE id = $1', [editionId]);
  await pool.query('DELETE FROM users WHERE email LIKE $1', ['test_admin_%@test.com']);
});

describe('Autorização admin', () => {
  it('rejeita usuário comum em rotas /admin', async () => {
    const res = await request(app)
      .post('/admin/editions')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ year: 9990 });
    expect(res.status).toBe(403);
  });
});

describe('CRUD Edições', () => {
  it('POST /admin/editions — cria edição', async () => {
    const res = await request(app)
      .post('/admin/editions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ year: 8884, voting_closes_at: '2030-01-01T00:00:00Z' });
    expect(res.status).toBe(201);
    expect(res.body.year).toBe(8884);
    editionId = res.body.id;
  });

  it('POST /admin/editions — rejeita ano ausente', async () => {
    const res = await request(app)
      .post('/admin/editions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it('PUT /admin/editions/:id — atualiza edição', async () => {
    const res = await request(app)
      .put(`/admin/editions/${editionId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ voting_closes_at: '2031-01-01T00:00:00Z' });
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(editionId);
  });

  it('POST /admin/editions/:id/close-voting — encerra votação', async () => {
    const res = await request(app)
      .post(`/admin/editions/${editionId}/close-voting`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(new Date(res.body.voting_closes_at).getTime()).toBeLessThanOrEqual(Date.now() + 1000);
  });

  it('POST /admin/editions/:id/reveal-results — revela resultados', async () => {
    const res = await request(app)
      .post(`/admin/editions/${editionId}/reveal-results`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.results_visible).toBe(true);
  });

  it('PUT /admin/editions/:id — retorna 404 para edição inexistente', async () => {
    const res = await request(app)
      .put('/admin/editions/999999')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ voting_closes_at: null });
    expect(res.status).toBe(404);
  });
});

describe('CRUD Categorias', () => {
  it('POST /admin/editions/:id/categories — cria categoria', async () => {
    const res = await request(app)
      .post(`/admin/editions/${editionId}/categories`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Melhor Indie' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Melhor Indie');
    categoryId = res.body.id;
  });

  it('POST /admin/editions/:id/categories — rejeita nome ausente', async () => {
    const res = await request(app)
      .post(`/admin/editions/${editionId}/categories`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it('POST /admin/editions/:id/categories — retorna 404 para edição inexistente', async () => {
    const res = await request(app)
      .post('/admin/editions/999999/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Cat X' });
    expect(res.status).toBe(404);
  });
});

describe('CRUD Indicados', () => {
  it('POST /admin/categories/:id/nominees — cria indicado', async () => {
    const res = await request(app)
      .post(`/admin/categories/${categoryId}/nominees`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Jogo Indie', company: 'Studio X', winner: false });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Jogo Indie');
    nomineeId = res.body.id;
  });

  it('POST /admin/categories/:id/nominees — rejeita nome ausente', async () => {
    const res = await request(app)
      .post(`/admin/categories/${categoryId}/nominees`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it('DELETE /admin/nominees/:id — remove indicado', async () => {
    const res = await request(app)
      .delete(`/admin/nominees/${nomineeId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    nomineeId = null;
  });

  it('DELETE /admin/nominees/:id — retorna 404 para indicado inexistente', async () => {
    const res = await request(app)
      .delete('/admin/nominees/999999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  it('DELETE /admin/categories/:id — remove categoria', async () => {
    const res = await request(app)
      .delete(`/admin/categories/${categoryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    categoryId = null;
  });
});

describe('DELETE /admin/editions/:id', () => {
  it('remove edição', async () => {
    const res = await request(app)
      .delete(`/admin/editions/${editionId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    editionId = null;
  });

  it('retorna 404 para edição inexistente', async () => {
    const res = await request(app)
      .delete('/admin/editions/999999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });
});
