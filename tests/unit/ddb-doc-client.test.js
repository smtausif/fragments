jest.mock('@aws-sdk/client-dynamodb', () => ({ DynamoDBClient: jest.fn() }));
jest.mock('@aws-sdk/lib-dynamodb', () => ({
  DynamoDBDocumentClient: { from: jest.fn(() => ({ send: jest.fn() })) },
}));

describe('DynamoDB document client configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    for (const name of [
      'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN',
      'AWS_DYNAMODB_ENDPOINT_URL',
    ]) {
      delete process.env[name];
    }
    process.env.AWS_REGION = 'us-east-1';
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  function loadClient() {
    const documentClient = require('../../src/model/data/aws/ddbDocClient');
    const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
    const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');
    expect(DynamoDBDocumentClient.from).toHaveBeenCalledWith(DynamoDBClient.mock.instances[0]);
    expect(documentClient).toBe(DynamoDBDocumentClient.from.mock.results[0].value);
    return DynamoDBClient.mock.calls[0][0];
  }

  test('uses the configured region and default credential chain without explicit credentials', () => {
    expect(loadClient()).toEqual({ region: 'us-east-1', endpoint: undefined, credentials: undefined });
  });

  test('supports a local endpoint and explicit credentials', () => {
    process.env.AWS_DYNAMODB_ENDPOINT_URL = 'http://localhost:8000';
    process.env.AWS_ACCESS_KEY_ID = 'test';
    process.env.AWS_SECRET_ACCESS_KEY = 'test';
    expect(loadClient()).toEqual({
      region: 'us-east-1', endpoint: 'http://localhost:8000',
      credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
    });
  });

  test('includes session tokens for temporary credentials', () => {
    process.env.AWS_ACCESS_KEY_ID = 'test';
    process.env.AWS_SECRET_ACCESS_KEY = 'test';
    process.env.AWS_SESSION_TOKEN = 'test-session';
    expect(loadClient().credentials).toEqual({
      accessKeyId: 'test', secretAccessKey: 'test', sessionToken: 'test-session',
    });
  });

  test('leaves credential resolution to the SDK for incomplete explicit credentials', () => {
    process.env.AWS_ACCESS_KEY_ID = 'test';
    expect(loadClient().credentials).toBeUndefined();
  });
});
