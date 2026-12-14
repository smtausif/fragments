// Exercise real model storage and route handlers without opening HTTP sockets.
const sharp = require('sharp');
const { Fragment } = require('../../src/model/fragment');
const { formats, extensions } = require('../../src/model/conversions');
const post = require('../../src/routes/api/post');
const put = require('../../src/routes/api/put');
const get = require('../../src/routes/api/get-by-id');
const metadata = require('../../src/routes/api/get-metadata');
const list = require('../../src/routes/api/get');
const remove = require('../../src/routes/api/delete');

function req(id, headers = {}, body, user = 'handler-owner') {
  return { params: { id }, query: {}, user, body, protocol: 'http', get: (name) => headers[name] };
}

function response() {
  const res = { statusCode: 200, headers: {} };
  res.status = jest.fn((status) => { res.statusCode = status; return res; });
  res.set = jest.fn((name, value) => { res.headers[name] = value; return res; });
  res.vary = jest.fn((name) => { res.headers.Vary = name; return res; });
  res.json = jest.fn((body) => { res.body = body; return res; });
  res.send = jest.fn((body) => { res.body = body; return res; });
  res.end = jest.fn(() => res);
  return res;
}

async function create(type = 'text/plain', text = 'original', ownerId = 'handler-owner') {
  const fragment = new Fragment({ ownerId, type });
  await fragment.setData(Buffer.isBuffer(text) ? text : Buffer.from(text));
  return fragment;
}

afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

describe('POST required media types', () => {
  test.each(Object.keys(formats))('stores %s as a Buffer and returns complete metadata and an absolute location', async (type) => {
    const bytes = Buffer.from('é\u0000data');
    const res = response();
    await post(req(undefined, { 'Content-Type': type, host: 'localhost:8080' }, bytes), res);
    expect(res.statusCode).toBe(201);
    expect(res.body.fragment).toEqual(expect.objectContaining({
      id: expect.any(String), ownerId: 'handler-owner', created: expect.any(String),
      updated: expect.any(String), type, size: bytes.length,
    }));
    const location = new URL(res.headers.Location);
    expect(location.protocol).toMatch(/^https?:$/);
    expect(location.pathname).toBe(`/v1/fragments/${res.body.fragment.id}`);
    expect(await res.body.fragment.getData()).toEqual(bytes);
  });

  test('preserves the full Content-Type and computes UTF-8 byte length', async () => {
    const res = response();
    await post(req(undefined, { 'Content-Type': 'text/plain; charset=utf-8', host: 'localhost:8080' }, Buffer.from('café 😀')), res);
    expect(res.body.fragment.type).toBe('text/plain; charset=utf-8');
    expect(res.body.fragment.size).toBe(Buffer.byteLength('café 😀'));
  });

  test.each([undefined, 'text/xml', 'image/svg+xml', 'application/octet-stream'])('rejects unsupported type %s', async (type) => {
    const res = response();
    await post(req(undefined, { 'Content-Type': type }, Buffer.from('data')), res);
    expect(res.statusCode).toBe(415);
  });

  test('stores an empty body', async () => {
    const res = response();
    await post(req(undefined, { 'Content-Type': 'text/plain', host: 'localhost' }), res);
    expect(res.statusCode).toBe(201);
    expect(res.body.fragment.size).toBe(0);
  });

  test('reports storage failures as 500', async () => {
    jest.spyOn(Fragment.prototype, 'setData').mockRejectedValueOnce(new Error('storage down'));
    const res = response();
    await post(req(undefined, { 'Content-Type': 'text/plain' }, Buffer.from('data')), res);
    expect(res.statusCode).toBe(500);
  });
});

describe('PUT updates', () => {
  test('replaces bytes and updates only size and updated while preserving full type', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const original = await create('text/plain; charset=utf-8');
    const before = { ...original };
    jest.setSystemTime(new Date('2026-01-01T00:00:01Z'));
    const bytes = Buffer.from('new café 😀');
    const res = response();
    await put(req(original.id, { 'Content-Type': 'text/plain; charset=utf-8' }, bytes), res);
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.fragment).toEqual({ ...before, size: bytes.length, updated: '2026-01-01T00:00:01.000Z' });
    const stored = await Fragment.byId(original.ownerId, original.id);
    expect(stored).toEqual(res.body.fragment);
    expect(await stored.getData()).toEqual(bytes);
  });

  test.each(Object.keys(formats))('can replace %s data', async (type) => {
    const fragment = await create(type);
    const bytes = Buffer.from('replacement');
    const res = response();
    await put(req(fragment.id, { 'Content-Type': type }, bytes), res);
    expect(res.statusCode).toBe(200);
    expect(await fragment.getData()).toEqual(bytes);
  });

  test('returns 400 for a supported but different type without changing storage', async () => {
    const fragment = await create();
    const res = response();
    await put(req(fragment.id, { 'Content-Type': 'application/json' }, Buffer.from('{}')), res);
    expect(res.statusCode).toBe(400);
    expect(await Fragment.byId(fragment.ownerId, fragment.id)).toEqual(fragment);
    expect((await fragment.getData()).toString()).toBe('original');
  });

  test.each([undefined, 'text/xml', 'image/svg+xml'])('returns 415 for unsupported type %s', async (type) => {
    const fragment = await create();
    const res = response();
    await put(req(fragment.id, { 'Content-Type': type }, Buffer.from('data')), res);
    expect(res.statusCode).toBe(415);
    expect((await fragment.getData()).toString()).toBe('original');
  });

  test('allows an empty replacement', async () => {
    const fragment = await create();
    const res = response();
    await put(req(fragment.id, { 'Content-Type': 'text/plain' }), res);
    expect(res.statusCode).toBe(200);
    expect(res.body.fragment.size).toBe(0);
    expect(await fragment.getData()).toEqual(Buffer.alloc(0));
  });

  test('matches default UTF-8 while preserving the existing full Content-Type', async () => {
    const fragment = await create('text/plain; charset=UTF-8');
    const res = response();
    await put(req(fragment.id, { 'Content-Type': 'text/plain' }, Buffer.from('replacement')), res);
    expect(res.statusCode).toBe(200);
    expect(res.body.fragment.type).toBe('text/plain; charset=UTF-8');
  });

  test('rejects a replacement charset that conflicts with the stored type', async () => {
    const fragment = await create('text/plain; charset=iso-8859-1');
    const res = response();
    await put(req(fragment.id, { 'Content-Type': 'text/plain; charset=utf-8' }, Buffer.from('café')), res);
    expect(res.statusCode).toBe(400);
    expect(await Fragment.byId(fragment.ownerId, fragment.id)).toEqual(fragment);
    expect((await fragment.getData()).toString()).toBe('original');
  });

  test('returns 404 for missing and cross-owner fragments', async () => {
    const fragment = await create();
    for (const [id, owner] of [['missing', 'handler-owner'], [fragment.id, 'other-owner']]) {
      const res = response();
      await put(req(id, { 'Content-Type': 'text/plain' }, Buffer.from('hacked'), owner), res);
      expect(res.statusCode).toBe(404);
    }
    expect((await fragment.getData()).toString()).toBe('original');
  });

  test.each(['byId', 'setData'])('reports %s storage failures as 500', async (operation) => {
    const fragment = await create();
    jest.spyOn(operation === 'byId' ? Fragment : Fragment.prototype, operation)
      .mockRejectedValueOnce(new Error('storage down'));
    const res = response();
    await put(req(fragment.id, { 'Content-Type': 'text/plain' }, Buffer.from('data')), res);
    expect(res.statusCode).toBe(500);
  });
});

describe('GET data, metadata, and listing', () => {
  test.each([
    [undefined, 'text/markdown', '**café**'],
    ['*/*', 'text/markdown', '**café**'],
    ['text/*', 'text/markdown', '**café**'],
    ['text/html; charset=us-ascii', 'text/html', '<p><strong>café</strong></p>\n'],
    ['text/plain;q=0.8,text/html;q=0.2', 'text/plain', 'café'],
  ])('negotiates Accept %s, Vary, charset and accurate byte length', async (accept, type, expected) => {
    const fragment = await create('text/markdown; charset=utf-8', '**café**');
    const res = response();
    await get(req(fragment.id, { Accept: accept }), res);
    expect(res.statusCode).toBe(200);
    expect(res.headers.Vary).toBe('Accept');
    expect(res.headers['Content-Type']).toBe(`${type}; charset=utf-8`);
    expect(res.headers['Content-Length']).toBe(String(Buffer.byteLength(expected)));
    expect(res.body).toEqual(Buffer.from(expected));
    expect(await Fragment.byId(fragment.ownerId, fragment.id)).toEqual(fragment);
  });

  test.each(['image/png', 'text/html;q=0', '*/*;q=0'])('returns 406 for unacceptable %s', async (accept) => {
    const fragment = await create('text/markdown');
    const res = response();
    await get(req(fragment.id, { Accept: accept }), res);
    expect(res.statusCode).toBe(406);
    expect(res.headers.Vary).toBe('Accept');
  });

  test('defaults text responses to UTF-8', async () => {
    const fragment = await create();
    const res = response();
    await get(req(fragment.id), res);
    expect(res.headers['Content-Type']).toBe('text/plain; charset=utf-8');
  });

  test('preserves an explicitly declared original charset', async () => {
    const fragment = await create('text/plain; charset=iso-8859-1', Buffer.from([0xe9]));
    const res = response();
    await get(req(fragment.id, { Accept: 'text/plain; charset=utf-8' }), res);
    expect(res.headers['Content-Type']).toBe(fragment.type);
    expect(res.body).toEqual(Buffer.from([0xe9]));
    expect(res.headers['Content-Length']).toBe('1');
  });

  test.each(Object.entries(extensions))('supports the .%s extension', async (extension, target) => {
    let source = target;
    let bytes = Buffer.from('original');
    if (target.startsWith('image/')) {
      source = 'image/png';
      bytes = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'red' } }).png().toBuffer();
    } else if (target === 'text/plain' || target === 'text/html') {
      source = 'text/markdown'; bytes = Buffer.from('**original**');
    } else if (target === 'application/yaml') {
      source = 'application/json'; bytes = Buffer.from('{"value":"original"}');
    }
    const fragment = await create(source, bytes);
    const res = response();
    await get(req(`${fragment.id}.${extension}`), res);
    expect(res.statusCode).toBe(200);
    expect(res.headers['Content-Type'].split(';')[0]).toBe(target);
    expect(Number(res.headers['Content-Length'])).toBe(res.body.length);
    expect(await Fragment.byId(fragment.ownerId, fragment.id)).toEqual(fragment);
    expect(await fragment.getData()).toEqual(bytes);
  });

  test('extension selection respects Accept and returns 406 for a conflict', async () => {
    const fragment = await create('text/markdown');
    const res = response();
    await get(req(`${fragment.id}.html`, { Accept: 'text/plain' }), res);
    expect(res.statusCode).toBe(406);
  });

  test.each(['html', 'unknown'])('rejects unsupported .%s conversions with 415', async (extension) => {
    const fragment = await create('application/json', '{}');
    const res = response();
    await get(req(`${fragment.id}.${extension}`), res);
    expect(res.statusCode).toBe(415);
  });

  test.each([get, metadata])('%p returns 404 for missing and cross-owner fragments', async (handler) => {
    const fragment = await create();
    for (const [id, owner] of [['missing', 'handler-owner'], [fragment.id, 'other-owner']]) {
      const res = response();
      await handler(req(id, {}, undefined, owner), res);
      expect(res.statusCode).toBe(404);
    }
  });

  test.each([get, metadata])('%p returns 500 for unexpected metadata failures', async (handler) => {
    jest.spyOn(Fragment, 'byId').mockRejectedValueOnce(new Error('database down'));
    const res = response();
    await handler(req('id'), res);
    expect(res.statusCode).toBe(500);
  });

  test('returns 500 for unexpected data storage failures', async () => {
    const fragment = await create();
    jest.spyOn(Fragment.prototype, 'getData').mockRejectedValueOnce(new Error('S3 down'));
    const res = response();
    await get(req(fragment.id), res);
    expect(res.statusCode).toBe(500);
  });

  test('returns 500 for failed conversions without changing storage', async () => {
    const fragment = await create('application/json', '{bad json');
    const res = response();
    await get(req(fragment.id, { Accept: 'application/yaml' }), res);
    expect(res.statusCode).toBe(500);
    expect(await Fragment.byId(fragment.ownerId, fragment.id)).toEqual(fragment);
  });

  test('preserves listing, expand=1, metadata and owner isolation', async () => {
    const fragment = await create('application/yaml', 'name: Ada', 'listing-owner');
    await create('text/plain', 'secret', 'different-owner');
    for (const expand of [undefined, '1']) {
      const request = req(undefined, {}, undefined, fragment.ownerId);
      request.query.expand = expand;
      const res = response();
      await list(request, res);
      expect(res.statusCode).toBe(200);
      expect(res.body.fragments).toEqual(expand ? [fragment] : [fragment.id]);
    }
    const res = response();
    await metadata(req(fragment.id, {}, undefined, fragment.ownerId), res);
    expect(res.body).toEqual({ status: 'ok', fragment });
  });
});

describe('DELETE status and errors', () => {
  test('returns 204 with no response body and removes data and metadata', async () => {
    const fragment = await create();
    const res = response();
    await remove(req(fragment.id), res);
    expect(res.statusCode).toBe(204);
    expect(res.end).toHaveBeenCalledTimes(1);
    expect(res.json).not.toHaveBeenCalled();
    await expect(Fragment.byId(fragment.ownerId, fragment.id)).rejects.toMatchObject({ code: 'FRAGMENT_NOT_FOUND' });
    expect(await fragment.getData()).toBeUndefined();
  });

  test('returns 404 for missing and cross-owner fragments and preserves the original', async () => {
    const fragment = await create();
    for (const [id, owner] of [['missing', 'handler-owner'], [fragment.id, 'other-owner']]) {
      const res = response();
      await remove(req(id, {}, undefined, owner), res);
      expect(res.statusCode).toBe(404);
    }
    expect((await fragment.getData()).toString()).toBe('original');
  });

  test('returns 500 for storage failures', async () => {
    const fragment = await create();
    jest.spyOn(Fragment, 'delete').mockRejectedValueOnce(new Error('storage down'));
    const res = response();
    await remove(req(fragment.id), res);
    expect(res.statusCode).toBe(500);
  });
});
