// Capture real Pino JSON output without stdout, transports, or HTTP sockets.
jest.mock('pino', () => {
  const actualPino = jest.requireActual('pino');
  const { Writable } = require('stream');
  const createLogger = (options) => {
    const lines = [];
    const stream = new Writable({
      write(chunk, encoding, done) { lines.push(chunk.toString()); done(); },
    });
    const logger = actualPino({ ...options, transport: undefined }, stream);
    logger.capturedLines = lines;
    return logger;
  };
  return Object.assign(createLogger, actualPino);
});

const originalLevel = process.env.FRAGMENTS_LOG_LEVEL;
let logger;

beforeEach(() => {
  jest.resetModules();
  process.env.FRAGMENTS_LOG_LEVEL = 'info';
  logger = require('../../src/logger');
  // Exercise debug output too, while avoiding a pretty-print worker in this test.
  logger.level = 'debug';
});

afterAll(() => {
  if (originalLevel === undefined) delete process.env.FRAGMENTS_LOG_LEVEL;
  else process.env.FRAGMENTS_LOG_LEVEL = originalLevel;
});

test.each([
  'token', 'access_token', 'id_token', 'refresh_token', 'accessToken', 'idToken',
  'refreshToken', 'authorization', 'Authorization', 'password', 'credentials',
  'accessKeyId', 'secretAccessKey', 'sessionToken', 'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN',
])('removes %s from direct and nested structured logs', (field) => {
  const secret = `synthetic-sensitive-${field}`;
  logger.debug({ [field]: secret, context: { [field]: secret }, event: 'safe-event' });
  const output = logger.capturedLines.join('');
  expect(output).not.toContain(secret);
  expect(JSON.parse(output).event).toBe('safe-event');
});

test.each([
  'Bearer synthetic-credential-never-log',
  'Basic c3ludGhldGljLXVzZXI6c3ludGhldGljLXBhc3N3b3Jk',
])('pino-http logs omit credentials from %s and other request metadata', (authorization) => {
  const { EventEmitter } = require('events');
  const middleware = require('pino-http')({ logger });
  const secret = 'synthetic-credential-never-log';
  const req = new EventEmitter();
  Object.assign(req, {
    method: 'GET', url: `/v1/fragments?access_token=${secret}`,
    headers: { authorization, cookie: secret, 'x-api-key': secret },
    query: { access_token: secret }, params: { token: secret },
    body: { access_token: secret, password: secret },
    socket: { remoteAddress: '127.0.0.1', remotePort: 12345 },
  });
  const res = new EventEmitter();
  Object.assign(res, {
    statusCode: 401, headersSent: true, writableEnded: true,
    getHeaders: () => ({ 'set-cookie': secret, authorization: secret }),
  });
  middleware(req, res);
  res.emit('finish');
  const output = logger.capturedLines.join('');
  expect(output).not.toContain(secret);
  expect(output).not.toContain(authorization);
  const record = JSON.parse(output);
  expect(record.req.method).toBe('GET');
  expect(record.res.statusCode).toBe(401);
  expect(record.responseTime).toEqual(expect.any(Number));
  expect(record.req.headers).toBeUndefined();
  expect(record.req.url).toBeUndefined();
  expect(record.req.query).toBeUndefined();
  expect(record.req.params).toBeUndefined();
  expect(record.req.body).toBeUndefined();
  expect(record.res.headers).toBeUndefined();
});
