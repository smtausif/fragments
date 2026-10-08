// tests/unit/app.test.js

const request = require('supertest');

describe('app error handler', () => {
  afterEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  test('returns 500 when a route throws an unexpected error', async () => {
    jest.doMock('../../src/routes', () => {
      const express = require('express');
      const router = express.Router();

      router.get('/test-error', () => {
        throw new Error('test server error');
      });

      return router;
    });

    const app = require('../../src/app');

    const res = await request(app).get('/test-error');

    expect(res.statusCode).toBe(500);
    expect(res.body.status).toBe('error');
    expect(res.body.error).toEqual({
      code: 500,
      message: 'test server error',
    });
  });

  test('uses status code provided by an error', async () => {
    jest.doMock('../../src/routes', () => {
      const express = require('express');
      const router = express.Router();

      router.get('/test-error', (req, res, next) => {
        const err = new Error('bad request');
        err.status = 400;
        next(err);
      });

      return router;
    });

    const app = require('../../src/app');

    const res = await request(app).get('/test-error');

    expect(res.statusCode).toBe(400);
    expect(res.body.status).toBe('error');
    expect(res.body.error).toEqual({
      code: 400,
      message: 'bad request',
    });
  });

  test('uses default message when error has no message', async () => {
    jest.doMock('../../src/routes', () => {
      const express = require('express');
      const router = express.Router();

      router.get('/test-error', (req, res, next) => {
        const err = new Error();
        err.message = '';
        next(err);
      });

      return router;
    });

    const app = require('../../src/app');

    const res = await request(app).get('/test-error');

    expect(res.statusCode).toBe(500);
    expect(res.body.status).toBe('error');
    expect(res.body.error).toEqual({
      code: 500,
      message: 'unable to process request',
    });
  });
});