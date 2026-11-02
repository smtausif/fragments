// tests/unit/get.test.js

const request = require('supertest');

const app = require('../../src/app');
const { Fragment } = require('../../src/model/fragment');
const hash = require('../../src/hash');

describe('GET /v1/fragments', () => {
  // If the request is missing the Authorization header, it should be forbidden
  test('unauthenticated requests are denied', () => request(app).get('/v1/fragments').expect(401));

  // If the wrong username/password pair are used, it should be forbidden
  test('incorrect credentials are denied', () =>
    request(app).get('/v1/fragments').auth('invalid@email.com', 'incorrect_password').expect(401));

  // Using a valid username/password pair should give a success result with a .fragments array
  test('authenticated users get a fragments array', async () => {
    const res = await request(app)
      .get('/v1/fragments')
      .auth('test-user1@fragments-testing.com', 'test-password1');

    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(Array.isArray(res.body.fragments)).toBe(true);
  });

  describe('listing saved fragments', () => {
    let fragment;
    let otherFragment;

    beforeAll(async () => {
      fragment = new Fragment({
        ownerId: hash('test-user1@fragments-testing.com'),
        type: 'text/plain',
      });
      await fragment.setData(Buffer.from('hello world'));

      otherFragment = new Fragment({
        ownerId: hash('test-user2@fragments-testing'),
        type: 'text/plain',
      });
      await otherFragment.setData(Buffer.from('another user'));
    });

    afterAll(async () => {
      await Fragment.delete(fragment.ownerId, fragment.id);
      await Fragment.delete(otherFragment.ownerId, otherFragment.id);
    });

    test.each(['', '?expand=0', '?expand=true', '?expand=', '?expand=1&expand=1'])(
      'authenticated users get only their fragment IDs with query "%s"',
      async (query) => {
        const res = await request(app)
          .get(`/v1/fragments${query}`)
          .auth('test-user1@fragments-testing.com', 'test-password1');

        expect(res.statusCode).toBe(200);
        expect(res.body).toEqual({ status: 'ok', fragments: [fragment.id] });
      }
    );

    test("expand=1 returns only the authenticated user's full fragment metadata", async () => {
      const res = await request(app)
        .get('/v1/fragments?expand=1')
        .auth('test-user1@fragments-testing.com', 'test-password1');

      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual({
        status: 'ok',
        fragments: [
          {
            id: fragment.id,
            ownerId: fragment.ownerId,
            created: fragment.created,
            updated: fragment.updated,
            type: 'text/plain',
            size: 11,
          },
        ],
      });
    });
  });
});
