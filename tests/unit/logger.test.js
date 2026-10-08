describe('logger', () => {
  const originalLogLevel = process.env.FRAGMENTS_LOG_LEVEL;

  afterEach(() => {
    jest.resetModules();

    if (originalLogLevel) {
      process.env.FRAGMENTS_LOG_LEVEL = originalLogLevel;
    } else {
      delete process.env.FRAGMENTS_LOG_LEVEL;
    }
  });

  test('creates logger using default info level', () => {
    jest.resetModules();
    delete process.env.FRAGMENTS_LOG_LEVEL;

    const logger = require('../../src/logger');

    expect(logger.level).toBe('info');
  });

  test('creates logger using debug level', () => {
    jest.resetModules();
    process.env.FRAGMENTS_LOG_LEVEL = 'debug';

    const logger = require('../../src/logger');

    expect(logger.level).toBe('debug');
  });
});