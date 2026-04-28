const request = require('supertest');
const app = require('../index');
const pool = require('../db/pool');

beforeAll(async () => {
  await pool.query('DELETE FROM votes');
  await pool.query('DELETE FROM users WHERE email LIKE $1', ['test_%@test.com']);
});

afterAll(async () => {
  await pool.query('DELETE FROM refresh_tokens WHERE user_id IN (SELECT id FROM users WHERE email LIKE $1)', ['test_%@test.com']);
  await pool.query('DELETE FROM users WHERE email LIKE $1', ['test_%@test.com']);
});

describe('Auth', () => {
  const email = 'test_auth@test.com';
  const password = 'senha123';

  it('POST /auth/register — cria usuário', async () => {
    const res = await request(app).post('/auth/register').send({ email, password });
    expect(res.status).toBe(201);
    expect(res.body.email).toBe(email);
    expect(res.body.role).toBe('user');
    expect(res.body.password_hash).toBeUndefined();
  });

  it('POST /auth/register — rejeita email duplicado', async () => {
    const res = await request(app).post('/auth/register').send({ email, password });
    expect(res.status).toBe(409);
  });

  it('POST /auth/login — retorna accessToken', async () => {
    const res = await request(app).post('/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
  });

  it('POST /auth/login — rejeita senha errada', async () => {
    const res = await request(app).post('/auth/login').send({ email, password: 'errada123' });
    expect(res.status).toBe(401);
  });

  it('GET /editions — requer autenticação', async () => {
    const res = await request(app).get('/editions');
    expect(res.status).toBe(401);
  });

  it('POST /admin/editions — rejeita usuário comum', async () => {
    const loginRes = await request(app).post('/auth/login').send({ email, password });
    const token = loginRes.body.accessToken;
    const res = await request(app)
      .post('/admin/editions')
      .set('Authorization', `Bearer ${token}`)
      .send({ year: 9999 });
    expect(res.status).toBe(403);
  });
});
