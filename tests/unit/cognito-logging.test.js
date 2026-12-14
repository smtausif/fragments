jest.mock('aws-jwt-verify', () => ({ CognitoJwtVerifier: { create: jest.fn() } }));
jest.mock('../../src/logger', () => ({
  info: jest.fn(), debug: jest.fn(), warn: jest.fn(), error: jest.fn(),
}));
jest.mock('../../src/auth/auth-middleware', () => jest.fn(() => 'bearer-middleware'));

const token = 'synthetic-header.synthetic-payload.synthetic-signature';
const password = 'synthetic-password-never-log';
const accessKey = 'synthetic-access-key-never-log';

function sensitiveError() {
  return Object.assign(new Error(`Bearer ${token}; password=${password}; accessKey=${accessKey}`), {
    token,
    headers: { authorization: `Bearer ${token}` },
    credentials: { password, accessKeyId: accessKey },
  });
}

function expectNoSensitiveLogs(logger) {
  const output = JSON.stringify(Object.values(logger).flatMap((method) => method.mock.calls));
  for (const value of [token, password, accessKey, 'Bearer ']) expect(output).not.toContain(value);
}

beforeEach(() => jest.resetModules());

function load(hydrate = Promise.resolve()) {
  const { CognitoJwtVerifier } = require('aws-jwt-verify');
  const verifier = { hydrate: jest.fn(() => hydrate), verify: jest.fn() };
  CognitoJwtVerifier.create.mockReturnValue(verifier);
  const auth = require('../../src/auth/cognito');
  return { auth, verifier, logger: require('../../src/logger') };
}

test('verification failure logs neither the raw token nor sensitive error contents', async () => {
  const { auth, verifier, logger } = load();
  verifier.verify.mockRejectedValueOnce(sensitiveError());
  const done = jest.fn();
  await auth.strategy()._verify(token, done);
  expect(verifier.verify).toHaveBeenCalledWith(token);
  expect(done).toHaveBeenCalledWith(null, false);
  expect(logger.warn).toHaveBeenCalledWith('Cognito token verification failed');
  expectNoSensitiveLogs(logger);
});

test('successful verification preserves authentication without logging raw claims or credentials', async () => {
  const { auth, verifier, logger } = load();
  const email = 'synthetic-user@example.test';
  verifier.verify.mockResolvedValueOnce({ email, token, password, credentials: { accessKey } });
  const done = jest.fn();
  await auth.strategy()._verify(token, done);
  expect(done).toHaveBeenCalledWith(null, email);
  expect(logger.debug).toHaveBeenCalledWith('Cognito token verified');
  expectNoSensitiveLogs(logger);
  expect(JSON.stringify(logger.debug.mock.calls)).not.toContain(email);
});

test('JWKS hydration errors log no exception messages, stacks, headers or credentials', async () => {
  const { logger } = load(Promise.reject(sensitiveError()));
  await Promise.resolve();
  await Promise.resolve();
  expect(logger.error).toHaveBeenCalledWith('Unable to cache Cognito JWKS');
  expectNoSensitiveLogs(logger);
});

test('successful JWKS hydration and bearer middleware remain configured', async () => {
  const { auth, logger } = load();
  await Promise.resolve();
  expect(logger.info).toHaveBeenCalledWith('Cognito JWKS successfully cached');
  expect(auth.authenticate()).toBe('bearer-middleware');
  expect(require('../../src/auth/auth-middleware')).toHaveBeenCalledWith('bearer');
});
