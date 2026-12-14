const passport = require('passport');

const authorize = require('../../src/auth/auth-middleware');
const logger = require('../../src/logger');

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

  test('does not log authentication exceptions containing credentials', () => {
    const secret = 'synthetic-auth-credential-never-log';
    const error = Object.assign(new Error(`Authorization: Bearer ${secret}`), {
      credentials: { password: secret },
    });
    const warning = jest.spyOn(logger, 'warn').mockImplementation(() => {});
    jest.spyOn(passport, 'authenticate').mockImplementation(
      (strategy, options, callback) => () => callback(error)
    );
    const next = jest.fn();
    authorize('bearer')({}, {}, next);
    expect(next).toHaveBeenCalled();
    expect(warning).toHaveBeenCalledWith('Error authenticating user');
    expect(JSON.stringify(warning.mock.calls)).not.toContain(secret);
  });

  test('logs only the hashed identity after successful authentication', () => {
    const email = 'synthetic-user@example.test';
    const debug = jest.spyOn(logger, 'debug').mockImplementation(() => {});
    jest.spyOn(passport, 'authenticate').mockImplementation(
      (strategy, options, callback) => () => callback(null, email)
    );
    const req = {};
    const next = jest.fn();
    authorize('bearer')(req, {}, next);
    expect(next).toHaveBeenCalled();
    expect(debug).toHaveBeenCalledWith({ userId: req.user }, 'Authenticated user');
    expect(JSON.stringify(debug.mock.calls)).not.toContain(email);
  });
});
