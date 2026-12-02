const request = require('supertest');
const app = require('../../src/app');
const { Fragment } = require('../../src/model/fragment');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';

describe('DELETE /v1/fragments/:id', () => {
  afterEach(() => jest.restoreAllMocks());

  async function createFragment() {
    const res = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'text/plain')
      .send('Hello S3!');
    expect(res.statusCode).toBe(201);
    return res.body.fragment;
  }

  test('unauthenticated requests are denied', async () => {
    await request(app).delete('/v1/fragments/missing').expect(401);
  });

  test('incorrect credentials are denied', async () => {
    await request(app).delete('/v1/fragments/missing').auth(username, 'wrong').expect(401);
  });

  test('the owner can delete both metadata and data', async () => {
    const fragment = await createFragment();
    const res = await request(app)
      .delete(`/v1/fragments/${fragment.id}`)
      .auth(username, password);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
    await expect(Fragment.byId(fragment.ownerId, fragment.id)).rejects.toMatchObject({
      code: 'FRAGMENT_NOT_FOUND',
    });
    expect(await new Fragment(fragment).getData()).toBeUndefined();
    await request(app).get(`/v1/fragments/${fragment.id}`).auth(username, password).expect(404);
    await request(app).delete(`/v1/fragments/${fragment.id}`).auth(username, password).expect(404);
  });

  test('nonexistent fragments return 404', async () => {
    const res = await request(app).delete('/v1/fragments/missing').auth(username, password);
    expect(res.statusCode).toBe(404);
    expect(res.body.error.code).toBe(404);
  });

  test('another authenticated user cannot delete the fragment', async () => {
    const fragment = await createFragment();
    await request(app)
      .delete(`/v1/fragments/${fragment.id}`)
      .auth('test-user2@fragments-testing', 'test-password2')
      .expect(404);
    const res = await request(app).get(`/v1/fragments/${fragment.id}`).auth(username, password);
    expect(res.statusCode).toBe(200);
    expect(res.text).toBe('Hello S3!');
  });

  test('unexpected metadata lookup errors return 500', async () => {
    jest.spyOn(Fragment, 'byId').mockRejectedValueOnce(new Error('Storage unavailable'));
    const res = await request(app).delete('/v1/fragments/missing').auth(username, password);
    expect(res.statusCode).toBe(500);
    expect(res.body.error.code).toBe(500);
  });

  test('unexpected deletion errors return 500 and preserve the fragment', async () => {
    const fragment = await createFragment();
    jest.spyOn(Fragment, 'delete').mockRejectedValueOnce(new Error('S3 unavailable'));
    const res = await request(app).delete(`/v1/fragments/${fragment.id}`).auth(username, password);
    expect(res.statusCode).toBe(500);
    expect(res.body.error.code).toBe(500);
    await request(app).get(`/v1/fragments/${fragment.id}`).auth(username, password).expect(200);
  });
});
