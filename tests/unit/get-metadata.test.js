
const request = require('supertest');
const app = require('../../src/app');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';

describe('GET /v1/fragments/:id/metadata', () => {
  test('unauthenticated requests are denied', () =>
    request(app)
      .get('/v1/fragments/test-id/metadata')
      .expect(401));

  test('incorrect credentials are denied', () =>
    request(app)
      .get('/v1/fragments/test-id/metadata')
      .auth('invalid@email.com', 'incorrect_password')
      .expect(401));

  test('authenticated user can retrieve fragment metadata', async () => {
    const created = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'text/plain')
      .send('Hello Assignment 2');

    expect(created.statusCode).toBe(201);

    const id = created.body.fragment.id;

    const res = await request(app)
      .get(`/v1/fragments/${id}/metadata`)
      .auth(username, password);

    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');

    expect(res.body.fragment.id).toBe(id);
    expect(res.body.fragment.ownerId).toBeDefined();
    expect(res.body.fragment.type).toBe('text/plain');
    expect(res.body.fragment.size).toBe(18);
    expect(res.body.fragment.created).toBeDefined();
    expect(res.body.fragment.updated).toBeDefined();
  });

  test('nonexistent fragment returns 404', async () => {
    const res = await request(app)
      .get('/v1/fragments/nonexistent-id/metadata')
      .auth(username, password);

    expect(res.statusCode).toBe(404);
    expect(res.body.status).toBe('error');
  });

  test('users cannot retrieve another users fragment metadata', async () => {
    const created = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'text/plain')
      .send('private data');

    const id = created.body.fragment.id;

    const res = await request(app)
      .get(`/v1/fragments/${id}/metadata`)
      .auth('test-user2@fragments-testing', 'test-password2');

    expect(res.statusCode).toBe(404);
  });
});
