// src/auth/cognito.js

const BearerStrategy = require('passport-http-bearer').Strategy;
const { CognitoJwtVerifier } = require('aws-jwt-verify');

const logger = require('../logger');
const authorize = require('./auth-middleware');

const jwtVerifier = CognitoJwtVerifier.create({
  userPoolId: process.env.AWS_COGNITO_POOL_ID,
  clientId: process.env.AWS_COGNITO_CLIENT_ID,
  tokenUse: 'id',
});

logger.info('Configured to use AWS Cognito for Authorization');

jwtVerifier
  .hydrate()
  .then(() => {
    logger.info('Cognito JWKS successfully cached');
  })
  .catch(() => {
    // Auth errors can contain request headers, credentials, or token contents.
    logger.error('Unable to cache Cognito JWKS');
  });

module.exports.strategy = () =>
  new BearerStrategy(async (token, done) => {
    try {
      const user = await jwtVerifier.verify(token);

      logger.debug('Cognito token verified');

      done(null, user.email);
    } catch {
      logger.warn('Cognito token verification failed');

      done(null, false);
    }
  });

module.exports.authenticate = () => authorize('bearer');
