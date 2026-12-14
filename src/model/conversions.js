const MarkdownIt = require('markdown-it');
const { convert: htmlToText } = require('html-to-text');
const { parse: parseCsv } = require('csv-parse/sync');
const YAML = require('yaml');
const sharp = require('sharp');
const contentType = require('content-type');

const images = ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif'];
const formats = {
  'text/plain': ['text/plain'],
  'text/markdown': ['text/markdown', 'text/html', 'text/plain'],
  'text/html': ['text/html', 'text/plain'],
  'text/csv': ['text/csv', 'text/plain', 'application/json'],
  'application/json': ['application/json', 'application/yaml', 'text/plain'],
  'application/yaml': ['application/yaml', 'text/plain'],
  ...Object.fromEntries(images.map((type) => [type, images])),
};

const extensions = {
  txt: 'text/plain', md: 'text/markdown', markdown: 'text/markdown',
  html: 'text/html', csv: 'text/csv', json: 'application/json',
  yaml: 'application/yaml', yml: 'application/yaml',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  webp: 'image/webp', avif: 'image/avif', gif: 'image/gif',
};

const md = new MarkdownIt();

async function convert(data, sourceType, targetType) {
  const { type, parameters } = contentType.parse(sourceType);
  if (!formats[type]?.includes(targetType)) {
    throw new Error(`Unsupported conversion from ${type} to ${targetType}`);
  }
  if (type === targetType) return data;
  if (images.includes(type)) {
    return sharp(data, { animated: true }).toFormat(targetType.slice(6)).toBuffer();
  }

  const text = new TextDecoder(parameters.charset || 'utf-8').decode(data);
  if (type === 'text/markdown') {
    const html = md.render(text);
    return Buffer.from(targetType === 'text/html' ? html : htmlToText(html, { wordwrap: false }));
  }
  if (type === 'text/html') return Buffer.from(htmlToText(text, { wordwrap: false }));
  if (type === 'text/csv' && targetType === 'application/json') {
    return Buffer.from(JSON.stringify(parseCsv(text, { columns: true, skip_empty_lines: true, bom: true })));
  }
  if (type === 'application/json' && targetType === 'application/yaml') {
    return Buffer.from(YAML.stringify(JSON.parse(text)));
  }
  return Buffer.from(text);
}

module.exports = { formats, extensions, convert };
