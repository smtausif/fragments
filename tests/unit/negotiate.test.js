const negotiate = require('../../src/routes/api/negotiate');
const formats = ['text/markdown', 'text/html', 'text/plain'];
const select = (accept) => negotiate(accept, formats, 'text/markdown');

test.each([
  [undefined, 'text/markdown'], ['*/*', 'text/markdown'], ['text/*', 'text/markdown'],
  ['text/html; charset=utf-8', 'text/html'], ['TEXT/HTML', 'text/html'],
  ['text/html;q=0.1, text/plain;q=0.9', 'text/plain'],
  ['text/*;q=0.8, text/html;q=0.8', 'text/html'],
  ['text/plain;q=0.8, text/html;q=0.8', 'text/plain'],
  ['text/html;q=0, text/plain;q=0.5', 'text/plain'],
  ['text/markdown;q=0, */*;q=1', 'text/html'],
  ['text/markdown;q=0, text/*;q=0, */*;q=1', undefined],
  ['image/*', undefined], ['text/html;q=0', undefined],
  ['text/html;q=oops, text/plain', 'text/plain'],
  ['text/html;q=2, text/plain;q=-1', undefined],
  ['invalid, */html, text/html;q=0.5', 'text/html'],
  ['application/json, text/markdown;q=0.2', 'text/markdown'],
  ['text/markdown;q=0.2, text/html;q=1', 'text/html'],
])('Accept %s selects %s', (accept, expected) => {
  expect(select(accept)).toBe(expected);
});

test('wildcards prefer the original even when it is last in the available list', () => {
  expect(negotiate('text/*', ['text/html', 'text/plain', 'text/markdown'], 'text/markdown')).toBe('text/markdown');
});
