const request = require('supertest');
const app = require('../../src/app');

describe('GET /v1/fragments/:id', () => {
    test('unauthenticated requests are denied', () =>
        request(app).get('/v1/fragents/123').expect(401));

    test('incorrect credentials are denied', () =>
        request(app)
            .get('/v1/fragments/123')
            .auth('invalid@emgail.com', 'incorrect_password')
            .expect(401));
    
    test('authenticated user can get an existing fragment by id', async() => {
        const postRes = await request(app)
            .post('/v1/fragments')
            .auth('test-user1@fragments-testing.com', 'test-password1')
            .set('Content-Type', 'text/plain')
            .send('hello world');

        expect(postRes.statusCode).toBe(201);

        const id = postRes.body.fragment.id;

        const getRes = await request(app)
            .get(`/v1/fragments/${id}`)
            .auth('test-user1@fragments-testing.com', 'test-password1');

        expect(getRes.statusCode).toBe(200);
        expect(getRes.headers['content-type']).toMatch(/text\/plain/);
    });

    test('return 404 for a fragment that does not exist', async () => {
        const res = await request(app)
            .get('/v1/fragments/does-not-exist')
            .auth('test-user1@fragments-testing.com', 'test-password1');

        expect(res.statusCode).toBe(404);
        expect(res.body.status).toBe('error');
    });
});