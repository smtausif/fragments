// tests/unit/health.test.js

const request = require('supertest');

const app = require('../../src/app');

describe('GET /', () => {
  test('should return HTTP 200 response', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
  });

  test('should return Cache-Control: no-cache header', async () => {
    const res = await request(app).get('/');
    expect(res.headers['cache-control']).toEqual('no-cache');
  });

  test('should return status: "ok" in response', async () => {
    const res = await request(app).get('/');
    expect(res.body.status).toEqual('ok');
  });

  test('should return version, githubUrl, and author in response', async () => {
    const res = await request(app).get('/');
    expect(res.body).toEqual(
      expect.objectContaining({
        version: expect.any(String),
        githubUrl: expect.any(String),
        author: expect.any(String),
      })
    );
  });
});

describe('404 Handler', () => {
  test('should return HTTP 404 response', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.statusCode).toBe(404);
  });

  test('should return status: "error" in response', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.body.status).toBe('error');
  });

  test('should return error details in response', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.body.error).toEqual(
      expect.objectContaining({
        code: 404,
        message: expect.any(String),
      })
    );
  });
});
