const sharp = require('sharp');
const YAML = require('yaml');
const { Fragment } = require('../../src/model/fragment');
const { convert, formats, extensions } = require('../../src/model/conversions');

const textCases = [
  ['text/plain', 'Hello é', { 'text/plain': 'Hello é' }],
  ['text/markdown', '**Hello**', {
    'text/markdown': '**Hello**', 'text/html': '<p><strong>Hello</strong></p>\n', 'text/plain': 'Hello',
  }],
  ['text/html', '<p>Hello &amp; <b>world</b></p>', {
    'text/html': '<p>Hello &amp; <b>world</b></p>', 'text/plain': 'Hello & world',
  }],
  ['text/csv', 'name,note\r\nAda,"hello, world"\r\n', {
    'text/csv': 'name,note\r\nAda,"hello, world"\r\n',
    'text/plain': 'name,note\r\nAda,"hello, world"\r\n',
    'application/json': '[{"name":"Ada","note":"hello, world"}]',
  }],
  ['application/json', '{"name":"Ada"}', {
    'application/json': '{"name":"Ada"}', 'application/yaml': 'name: Ada\n', 'text/plain': '{"name":"Ada"}',
  }],
  ['application/yaml', 'name: Ada\n', { 'application/yaml': 'name: Ada\n', 'text/plain': 'name: Ada\n' }],
];

describe('required text conversions', () => {
  for (const [source, text, targets] of textCases) {
    test(`${source} exposes exactly its required formats`, () => {
      expect(new Fragment({ ownerId: 'owner', type: source }).formats).toEqual(Object.keys(targets));
    });
    for (const [target, expected] of Object.entries(targets)) {
      test(`${source} -> ${target} returns the expected Buffer without changing storage`, async () => {
        const fragment = new Fragment({ ownerId: 'conversion-owner', type: `${source}; charset=utf-8` });
        const input = Buffer.from(text);
        await fragment.setData(input);
        const metadata = { ...fragment };
        const result = await convert(await fragment.getData(), fragment.type, target);
        expect(Buffer.isBuffer(result)).toBe(true);
        expect(result.toString()).toBe(expected);
        expect(await fragment.getData()).toEqual(input);
        expect(await Fragment.byId(fragment.ownerId, fragment.id)).toEqual(metadata);
        if (target === 'application/yaml') expect(YAML.parse(result.toString())).toEqual({ name: 'Ada' });
      });
    }
  }

  test('rejects conversions outside the required matrix', async () => {
    await expect(convert(Buffer.from('{}'), 'application/json', 'text/html')).rejects.toThrow('Unsupported conversion');
    await expect(convert(Buffer.from(''), 'text/xml', 'text/plain')).rejects.toThrow('Unsupported conversion');
  });

  test('reports invalid JSON and malformed CSV conversion inputs', async () => {
    await expect(convert(Buffer.from('{'), 'application/json', 'application/yaml')).rejects.toThrow();
    await expect(convert(Buffer.from('a,b\n"unterminated'), 'text/csv', 'application/json')).rejects.toThrow();
  });

  test('decodes the declared source charset and produces UTF-8', async () => {
    const input = Buffer.from('<p>caf\xe9</p>', 'latin1');
    expect((await convert(input, 'text/html; charset=iso-8859-1', 'text/plain')).toString()).toBe('café');
  });

  test('supports exactly the eleven types, including charset parameters', () => {
    expect(Object.keys(formats)).toHaveLength(11);
    for (const type of Object.keys(formats)) {
      expect(Fragment.isSupportedType(type)).toBe(true);
      expect(Fragment.isSupportedType(`${type}; charset=utf-8`)).toBe(true);
    }
    for (const type of ['text/xml', 'image/svg+xml', 'application/xml', 'text', '', undefined]) {
      expect(Fragment.isSupportedType(type)).toBe(false);
    }
    expect(extensions).toMatchObject({ txt: 'text/plain', jpg: 'image/jpeg', yaml: 'application/yaml' });
  });
});

describe('all 25 required image conversions', () => {
  const images = ['png', 'jpeg', 'webp', 'avif', 'gif'];
  const inputs = {};
  beforeAll(async () => {
    for (const format of images) {
      inputs[format] = await sharp({ create: { width: 3, height: 2, channels: 3, background: '#ee8844' } })
        .toFormat(format).toBuffer();
    }
  });

  for (const source of images) {
    for (const target of images) {
      test(`${source} -> ${target} is a readable image and preserves the stored original`, async () => {
        const fragment = new Fragment({ ownerId: 'images', type: `image/${source}` });
        await fragment.setData(inputs[source]);
        const metadata = { ...fragment };
        expect(fragment.formats).toEqual(images.map((format) => `image/${format}`));
        const result = await convert(await fragment.getData(), fragment.type, `image/${target}`);
        const output = await sharp(result).metadata();
        expect(output.format).toBe(target === 'avif' ? 'heif' : target);
        expect(output.width).toBe(3);
        expect(output.height).toBe(2);
        expect(await fragment.getData()).toEqual(inputs[source]);
        expect(await Fragment.byId(fragment.ownerId, fragment.id)).toEqual(metadata);
      });
    }
  }

  test('reports invalid image conversion inputs', async () => {
    await expect(convert(Buffer.from('invalid'), 'image/png', 'image/jpeg')).rejects.toThrow();
  });
});
