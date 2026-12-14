const request = require('supertest');
const app = require('../../src/app');
const { Fragment } = require('../../src/model/fragment');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';

afterEach(() => jest.restoreAllMocks());

async function create() {
  const res = await request(app).post('/v1/fragments').auth(username, password)
    .set('Content-Type', 'text/plain; charset=utf-8').send('original');
  expect(res.statusCode).toBe(201);
  return res.body.fragment;
}

test.each([null, [username, 'wrong']])('PUT denies missing or invalid authentication: %s', async (auth) => {
  const req = request(app).put('/v1/fragments/missing').set('Content-Type', 'text/plain').send('new');
  if (auth) req.auth(...auth);
  await req.expect(401);
});

test('PUT replaces the entire fragment, preserving identity and declared type', async () => {
  const original = await create();
  const res = await request(app).put(`/v1/fragments/${original.id}`).auth(username, password)
    .set('Content-Type', original.type).send('café 😀');
  expect(res.statusCode).toBe(200);
  expect(res.body.fragment).toEqual({ ...original, size: Buffer.byteLength('café 😀'), updated: expect.any(String) });
  const data = await request(app).get(`/v1/fragments/${original.id}`).auth(username, password);
  expect(data.text).toBe('café 😀');
  expect(data.headers['content-type']).toBe(original.type);
});

test('PUT rejects mismatched and unsupported media types', async () => {
  const original = await create();
  for (const [type, status] of [['application/json', 400], ['text/xml', 415]]) {
    await request(app).put(`/v1/fragments/${original.id}`).auth(username, password)
      .set('Content-Type', type).send('{}').expect(status);
  }
  expect((await new Fragment(original).getData()).toString()).toBe('original');
});

test('PUT returns 404 for missing and cross-user fragments', async () => {
  const original = await create();
  await request(app).put('/v1/fragments/missing').auth(username, password)
    .set('Content-Type', original.type).send('new').expect(404);
  await request(app).put(`/v1/fragments/${original.id}`)
    .auth('test-user2@fragments-testing', 'test-password2')
    .set('Content-Type', original.type).send('new').expect(404);
  expect((await new Fragment(original).getData()).toString()).toBe('original');
});

test.each(['', '/metadata'])('GET %s returns 500 for metadata storage failures', async (suffix) => {
  jest.spyOn(Fragment, 'byId').mockRejectedValueOnce(new Error('database down'));
  await request(app).get(`/v1/fragments/id${suffix}`).auth(username, password).expect(500);
});

test('GET listing reports unexpected storage failures as 500', async () => {
  jest.spyOn(Fragment, 'byUser').mockRejectedValueOnce(new Error('database down'));
  await request(app).get('/v1/fragments').auth(username, password).expect(500);
});
