const passport = require('passport');

const authorize = require('../../src/auth/auth-middleware');

describe('auth middleware', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('returns 500 when authentication produces an error', () => {
    const error = new Error('authentication failed');

    jest.spyOn(passport, 'authenticate').mockImplementation(
      () => () => {
        const callback = passport.authenticate.mock.calls[0][2];
        callback(error);
      }
    );

    const req = {};
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    authorize('http')(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'error',
      })
    );
  });

  test('returns 401 when no authenticated email is provided', () => {
    jest.spyOn(passport, 'authenticate').mockImplementation(
      (strategy, options, callback) => () => {
        callback(null, false);
      }
    );

    const req = {};
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    authorize('http')(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  test('hashes authenticated email and calls next', () => {
    jest.spyOn(passport, 'authenticate').mockImplementation(
      (strategy, options, callback) => () => {
        callback(null, 'test@example.com');
      }
    );

    const req = {};
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    authorize('http')(req, res, next);

    expect(req.user).toBeDefined();
    expect(typeof req.user).toBe('string');
    expect(next).toHaveBeenCalledWith();
  });
});