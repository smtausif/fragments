describe('auth/index', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };

    delete process.env.AWS_COGNITO_POOL_ID;
    delete process.env.AWS_COGNITO_CLIENT_ID;
    delete process.env.HTPASSWD_FILE;

    process.env.NODE_ENV = 'test';
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test('throws if both Cognito and Basic Auth are configured', () => {
    process.env.AWS_COGNITO_POOL_ID = 'pool';
    process.env.AWS_COGNITO_CLIENT_ID = 'client';
    process.env.HTPASSWD_FILE = '.htpasswd';

    expect(() => require('../../src/auth')).toThrow(
      'env contains configuration for both AWS Cognito and HTTP Basic Auth'
    );
  });

  test('uses Basic Auth when HTPASSWD_FILE is configured', () => {
    process.env.HTPASSWD_FILE = '.htpasswd';

    const auth = require('../../src/auth');

    expect(auth.strategy).toBeDefined();
    expect(auth.authenticate).toBeDefined();
  });

  test('throws when Basic Auth module has no HTPASSWD_FILE', () => {
    delete process.env.HTPASSWD_FILE;

    expect(() => require('../../src/auth/basic-auth')).toThrow(
      'missing expected env var: HTPASSWD_FILE'
    );
  });

  test('throws when no authentication configuration is provided', () => {
    expect(() => require('../../src/auth')).toThrow(
      'missing env vars: no authorization configuration found'
    );
  });

  test('throws when Basic Auth is used in production', () => {
    process.env.HTPASSWD_FILE = '.htpasswd';
    process.env.NODE_ENV = 'production';

    expect(() => require('../../src/auth')).toThrow(
      'missing env vars: no authorization configuration found'
    );
  });

  test('uses Cognito when Cognito environment variables are configured', () => {
    process.env.AWS_COGNITO_POOL_ID = 'pool';
    process.env.AWS_COGNITO_CLIENT_ID = 'client';

    jest.doMock('../../src/auth/cognito', () => ({
      strategy: jest.fn(),
      authenticate: jest.fn(),
    }));

    const auth = require('../../src/auth');

    expect(auth.strategy).toBeDefined();
    expect(auth.authenticate).toBeDefined();
  });
});