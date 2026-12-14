describe('environment-based storage selection', () => {
  const originalRegion = process.env.AWS_REGION;

  afterEach(() => {
    if (originalRegion === undefined) {
      delete process.env.AWS_REGION;
    } else {
      process.env.AWS_REGION = originalRegion;
    }
    jest.resetModules();
  });

  test('selects the standalone memory adapter without AWS_REGION', () => {
    delete process.env.AWS_REGION;
    jest.isolateModules(() => {
      expect(require('../../src/model/data')).toBe(require('../../src/model/data/memory'));
    });
  });

  test('selects the AWS adapter when AWS_REGION is set', () => {
    process.env.AWS_REGION = 'us-east-1';
    jest.isolateModules(() => {
      expect(require('../../src/model/data')).toBe(require('../../src/model/data/aws'));
    });
  });
});
