// src/logger.js

// Use `info` as our standard log level if not specified
const sensitiveFields = [
  'token', 'access_token', 'id_token', 'refresh_token',
  'accessToken', 'idToken', 'refreshToken', 'authorization', 'Authorization',
  'password', 'credentials', 'accessKeyId', 'secretAccessKey', 'sessionToken',
  'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN',
];
const options = {
  level: process.env.FRAGMENTS_LOG_LEVEL || 'info',
  redact: {
    // pino-http otherwise logs headers and URLs, which can contain bearer,
    // Basic Auth, cookie, API-key, or query-string credentials.
    paths: [
      'req.headers', 'req.url', 'req.query', 'req.params', 'req.body', 'res.headers',
      ...sensitiveFields,
      ...sensitiveFields.map((field) => `*.${field}`),
    ],
    remove: true,
  },
};

// If we're doing `debug` logging, make the logs easier to read
if (options.level === 'debug') {
  // https://github.com/pinojs/pino-pretty
  options.transport = {
    target: 'pino-pretty',
    options: {
      colorize: true,
    },
  };
}

// Create and export a Pino Logger instance:
// https://getpino.io/#/docs/api?id=logger
module.exports = require('pino')(options);
