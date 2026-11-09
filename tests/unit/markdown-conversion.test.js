
const request = require('supertest');
const app = require('../../src/app');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';

describe('Markdown fragment conversion', () => {
  let fragmentId;

  beforeAll(async () => {
    const res = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'text/markdown')
      .send('# Hello Markdown');

    expect(res.statusCode).toBe(201);
    fragmentId = res.body.fragment.id;
  });

  test('returns original Markdown when requested', async () => {
    const res = await request(app)
      .get(`/v1/fragments/${fragmentId}`)
      .auth(username, password)
      .set('Accept', 'text/markdown');

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/markdown/);
    expect(res.text).toBe('# Hello Markdown');
  });

  test('converts Markdown to HTML using Accept header', async () => {
    const res = await request(app)
      .get(`/v1/fragments/${fragmentId}`)
      .auth(username, password)
      .set('Accept', 'text/html');

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('<h1>Hello Markdown</h1>');
  });

  test('converts Markdown to HTML using .html extension', async () => {
    const res = await request(app)
      .get(`/v1/fragments/${fragmentId}.html`)
      .auth(username, password);

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('<h1>Hello Markdown</h1>');
  });

  test('returns 406 for unsupported Accept type', async () => {
    const res = await request(app)
      .get(`/v1/fragments/${fragmentId}`)
      .auth(username, password)
      .set('Accept', 'image/png');

    expect(res.statusCode).toBe(406);
  });

  test('returns original Markdown with wildcard Accept', async () => {
    const res = await request(app)
      .get(`/v1/fragments/${fragmentId}`)
      .auth(username, password)
      .set('Accept', '*/*');

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/markdown/);
    expect(res.text).toBe('# Hello Markdown');
  });

  test('returns 404 for nonexistent .html fragment', async () => {
    const res = await request(app)
      .get('/v1/fragments/nonexistent-id.html')
      .auth(username, password);

    expect(res.statusCode).toBe(404);
  });
});

describe('Unsupported HTML conversion', () => {
  test('returns 415 when requesting .html for JSON fragment', async () => {
    const created = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ message: 'hello' }));

    expect(created.statusCode).toBe(201);

    const res = await request(app)
      .get(`/v1/fragments/${created.body.fragment.id}.html`)
      .auth(username, password);

    expect(res.statusCode).toBe(415);
  });
});
