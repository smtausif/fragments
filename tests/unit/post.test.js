
const request = require('supertest');
const app = require('../../src/app');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';

describe('POST /v1/fragments', () => {
  test('unauthenticated requests are denied', () =>
    request(app)
      .post('/v1/fragments')
      .set('Content-Type', 'text/plain')
      .send('hello')
      .expect(401));

  test('incorrect credentials are denied', () =>
    request(app)
      .post('/v1/fragments')
      .auth('invalid@email.com', 'incorrect_password')
      .set('Content-Type', 'text/plain')
      .send('hello')
      .expect(401));

  test('authenticated users can create a text/plain fragment', async () => {
    const res = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'text/plain')
      .send('hello world');

    expect(res.statusCode).toBe(201);
    expect(res.body.status).toBe('ok');
    expect(res.body.fragment).toBeDefined();

    expect(res.body.fragment.id).toBeDefined();
    expect(res.body.fragment.ownerId).toBeDefined();
    expect(res.body.fragment.created).toBeDefined();
    expect(res.body.fragment.updated).toBeDefined();
    expect(res.body.fragment.type).toBe('text/plain');
    expect(res.body.fragment.size).toBe(11);

    expect(res.headers.location).toBeDefined();
    expect(res.headers.location).toContain(
      `/v1/fragments/${res.body.fragment.id}`
    );
  });

  test('authenticated users can create an application/json fragment', async () => {
    const data = JSON.stringify({ message: 'hello' });

    const res = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'application/json')
      .send(data);

    expect(res.statusCode).toBe(201);
    expect(res.body.status).toBe('ok');
    expect(res.body.fragment.type).toBe('application/json');
    expect(res.body.fragment.size).toBe(Buffer.byteLength(data));

    expect(res.headers.location).toContain(
      `/v1/fragments/${res.body.fragment.id}`
    );
  });

  test('authenticated users can create a Markdown fragment', async () => {
    const data = '# Hello Markdown';

    const res = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'text/markdown')
      .send(data);

    expect(res.statusCode).toBe(201);
    expect(res.body.fragment.type).toBe('text/markdown');
    expect(res.body.fragment.size).toBe(Buffer.byteLength(data));
    expect(res.headers.location).toContain(
      `/v1/fragments/${res.body.fragment.id}`
    );
  });

  test('authenticated users can create other text fragments', async () => {
    const res = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'text/html')
      .send('<p>Hello</p>');

    expect(res.statusCode).toBe(201);
    expect(res.body.fragment.type).toBe('text/html');
  });

  test('unsupported Content-Type is rejected', async () => {
    const res = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.from([137, 80, 78, 71]));

    expect(res.statusCode).toBe(415);
    expect(res.body.status).toBe('error');
  });

  test.each([
    'text/csv', 'application/yaml', 'image/png', 'image/jpeg',
    'image/webp', 'image/avif', 'image/gif',
  ])('accepts %s and preserves its raw bytes', async (type) => {
    const bytes = Buffer.from([0, 1, 127, 128, 255]);
    const res = await request(app).post('/v1/fragments').auth(username, password)
      .set('Content-Type', type).send(bytes);
    expect(res.statusCode).toBe(201);
    expect(res.body.fragment.type).toBe(type);
    expect(res.body.fragment.size).toBe(bytes.length);
    const { Fragment } = require('../../src/model/fragment');
    expect(await new Fragment(res.body.fragment).getData()).toEqual(bytes);
  });
});
