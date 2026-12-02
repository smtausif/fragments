const { Readable } = require('stream');
const { PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');

jest.mock('../../src/model/data/aws/s3Client', () => ({ send: jest.fn() }));

const s3Client = require('../../src/model/data/aws/s3Client');
const data = require('../../src/model/data/aws');

describe('AWS fragment data storage', () => {
  const originalBucket = process.env.AWS_S3_BUCKET_NAME;

  beforeEach(() => {
    process.env.AWS_S3_BUCKET_NAME = 'local-test-bucket';
    s3Client.send.mockReset();
  });

  afterAll(() => {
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
    await data.writeFragment({ ownerId: 'owner', id: 'id' });
    await data.deleteFragment('owner', 'id');
    const command = s3Client.send.mock.calls[0][0];
    expect(command).toBeInstanceOf(DeleteObjectCommand);
    expect(command.input).toEqual({ Bucket: 'local-test-bucket', Key: 'owner/id' });
    expect(await data.readFragment('owner', 'id')).toBeUndefined();
  });

  test('retains metadata if S3 deletion fails and preserves the original error', async () => {
    await data.writeFragment({ ownerId: 'owner', id: 'retained' });
    const cause = new Error('S3 unavailable');
    s3Client.send.mockRejectedValueOnce(cause);
    await expect(data.deleteFragment('owner', 'retained')).rejects.toMatchObject({ cause });
    expect(await data.readFragment('owner', 'retained')).toEqual({ ownerId: 'owner', id: 'retained' });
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
