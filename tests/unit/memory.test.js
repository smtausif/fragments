const {
  writeFragment,
  readFragment,
  writeFragmentData,
  readFragmentData,
} = require('../../src/model/data/memory');

describe('memory', () => {
  const fragment = {
    id: '123',
    ownerId: 'abc',
    created: new Date().toISOString(),
    updated: new Date().toISOString(),
    type: 'text/plain',
    size: 0,
  };

  test('writeFragment() and readFragment() work', async () => {
    await writeFragment(fragment);

    const result = await readFragment(fragment.ownerId, fragment.id);

    expect(result).toEqual(fragment);
  });

  test('readFragment() returns undefined for missing fragment', async () => {
    const result = await readFragment('missing-owner', 'missing-id');

    expect(result).toBeUndefined();
  });

  test('writeFragmentData() and readFragmentData() work', async () => {
    const data = Buffer.from('hello world');

    await writeFragmentData(fragment.ownerId, fragment.id, data);

    const result = await readFragmentData(fragment.ownerId, fragment.id);

    expect(result).toEqual(data);
  });

  test('readFragmentData() returns undefined for missing data', async () => {
    const result = await readFragmentData('missing-owner', 'missing-id');

    expect(result).toBeUndefined();
  });
});