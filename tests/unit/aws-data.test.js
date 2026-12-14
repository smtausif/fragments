const { Readable } = require('stream');
const { PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { PutCommand, GetCommand, QueryCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');

jest.mock('../../src/model/data/aws/s3Client', () => ({ send: jest.fn() }));
jest.mock('../../src/model/data/aws/ddbDocClient', () => ({ send: jest.fn() }));

const s3Client = require('../../src/model/data/aws/s3Client');
const ddbDocClient = require('../../src/model/data/aws/ddbDocClient');
const data = require('../../src/model/data/aws');

describe('AWS fragment data storage', () => {
  const originalBucket = process.env.AWS_S3_BUCKET_NAME;
  const originalTable = process.env.AWS_DYNAMODB_TABLE_NAME;

  beforeEach(() => {
    process.env.AWS_S3_BUCKET_NAME = 'local-test-bucket';
    process.env.AWS_DYNAMODB_TABLE_NAME = 'local-test-table';
    s3Client.send.mockReset();
    ddbDocClient.send.mockReset().mockResolvedValue({});
  });

  afterAll(() => {
    if (originalTable === undefined) {
      delete process.env.AWS_DYNAMODB_TABLE_NAME;
    } else {
      process.env.AWS_DYNAMODB_TABLE_NAME = originalTable;
    }
    if (originalBucket === undefined) {
      delete process.env.AWS_S3_BUCKET_NAME;
    } else {
      process.env.AWS_S3_BUCKET_NAME = originalBucket;
    }
  });

  test('writes the buffer to the configured bucket under ownerId/id', async () => {
    const body = Buffer.from('Hello S3!');
    await data.writeFragmentData('owner', 'id', body);
    const command = s3Client.send.mock.calls[0][0];
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toEqual({ Bucket: 'local-test-bucket', Key: 'owner/id', Body: body });
  });

  test('reads all stream chunks into a Buffer', async () => {
    s3Client.send.mockResolvedValueOnce({ Body: Readable.from([Buffer.from('Hello '), Buffer.from('S3!')]) });
    const result = await data.readFragmentData('owner', 'id');
    expect(result).toEqual(Buffer.from('Hello S3!'));
    const command = s3Client.send.mock.calls[0][0];
    expect(command).toBeInstanceOf(GetObjectCommand);
    expect(command.input).toEqual({ Bucket: 'local-test-bucket', Key: 'owner/id' });
  });

  test('deletes the S3 object and its metadata', async () => {
    await data.deleteFragment('owner', 'id');
    const command = s3Client.send.mock.calls[0][0];
    expect(command).toBeInstanceOf(DeleteObjectCommand);
    expect(command.input).toEqual({ Bucket: 'local-test-bucket', Key: 'owner/id' });
    const metadataCommand = ddbDocClient.send.mock.calls[0][0];
    expect(metadataCommand).toBeInstanceOf(DeleteCommand);
    expect(metadataCommand.input).toEqual({
      TableName: 'local-test-table', Key: { ownerId: 'owner', id: 'id' },
    });
    expect(s3Client.send.mock.invocationCallOrder[0])
      .toBeLessThan(ddbDocClient.send.mock.invocationCallOrder[0]);
  });

  test('retains metadata if S3 deletion fails and preserves the original error', async () => {
    const cause = new Error('S3 unavailable');
    s3Client.send.mockRejectedValueOnce(cause);
    await expect(data.deleteFragment('owner', 'retained')).rejects.toMatchObject({ cause });
    expect(ddbDocClient.send).not.toHaveBeenCalled();
  });

  test('reports DynamoDB deletion errors with their cause', async () => {
    const cause = new Error('DynamoDB unavailable');
    ddbDocClient.send.mockRejectedValueOnce(cause);
    await expect(data.deleteFragment('owner', 'id')).rejects.toMatchObject({ cause });
    expect(s3Client.send).toHaveBeenCalledTimes(1);
  });

  test('writes fragment instances as plain metadata objects', async () => {
    class Metadata {
      constructor() {
        this.ownerId = 'owner';
        this.id = 'id';
        this.type = 'text/plain';
        this.size = 5;
      }
    }
    const fragment = new Metadata();
    await data.writeFragment(fragment);
    const command = ddbDocClient.send.mock.calls[0][0];
    expect(command).toBeInstanceOf(PutCommand);
    expect(command.input).toEqual({ TableName: 'local-test-table', Item: { ...fragment } });
    expect(Object.getPrototypeOf(command.input.Item)).toBe(Object.prototype);
  });

  test.each(['owner-a', 'owner-b'])('reads metadata using the owner and fragment keys: %s', async (ownerId) => {
    const fragment = { ownerId, id: 'shared-id', type: 'text/plain' };
    ddbDocClient.send.mockResolvedValueOnce({ Item: fragment });
    expect(await data.readFragment(ownerId, 'shared-id')).toEqual(fragment);
    const command = ddbDocClient.send.mock.calls[0][0];
    expect(command).toBeInstanceOf(GetCommand);
    expect(command.input).toEqual({
      TableName: 'local-test-table', Key: { ownerId, id: 'shared-id' }, ConsistentRead: true,
    });
  });

  test('returns undefined for missing metadata', async () => {
    expect(await data.readFragment('owner', 'missing')).toBeUndefined();
  });

  test.each([false, true])('queries all pages for one owner with expand=%s', async (expand) => {
    const first = { ownerId: 'owner', id: 'first', type: 'text/plain' };
    const second = { ownerId: 'owner', id: 'second', type: 'application/json' };
    const cursor = { ownerId: 'owner', id: 'first' };
    ddbDocClient.send
      .mockResolvedValueOnce({ Items: [first], LastEvaluatedKey: cursor })
      .mockResolvedValueOnce({ Items: [second] });
    expect(await data.listFragments('owner', expand))
      .toEqual(expand ? [first, second] : ['first', 'second']);
    expect(ddbDocClient.send).toHaveBeenCalledTimes(2);
    const firstCommand = ddbDocClient.send.mock.calls[0][0];
    expect(firstCommand).toBeInstanceOf(QueryCommand);
    expect(firstCommand.input).toEqual({
      TableName: 'local-test-table',
      KeyConditionExpression: 'ownerId = :ownerId',
      ExpressionAttributeValues: { ':ownerId': 'owner' },
      ConsistentRead: true,
    });
    expect(ddbDocClient.send.mock.calls[1][0].input)
      .toEqual({ ...firstCommand.input, ExclusiveStartKey: cursor });
  });

  test('returns an empty list for an owner without fragments', async () => {
    expect(await data.listFragments('empty-owner')).toEqual([]);
  });

  test.each(['writeFragment', 'readFragment', 'listFragments'])('%s propagates DynamoDB failures', async (operation) => {
    const cause = new Error('DynamoDB unavailable');
    ddbDocClient.send.mockRejectedValueOnce(cause);
    const args = operation === 'writeFragment' ? [{ ownerId: 'owner', id: 'id' }] : ['owner', 'id'];
    await expect(data[operation](...args)).rejects.toBe(cause);
  });

  test('preserves upload errors as the cause', async () => {
    const cause = new Error('Upload failed');
    s3Client.send.mockRejectedValueOnce(cause);
    await expect(data.writeFragmentData('owner', 'id', Buffer.from('data'))).rejects.toMatchObject({ cause });
  });

  test('preserves stream errors as the cause', async () => {
    const cause = new Error('Stream failed');
    const stream = new Readable({ read() { this.destroy(cause); } });
    s3Client.send.mockResolvedValueOnce({ Body: stream });
    await expect(data.readFragmentData('owner', 'id')).rejects.toMatchObject({ cause });
  });
});
