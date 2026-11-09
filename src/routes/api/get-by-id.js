
const { Fragment } = require('../../model/fragment');
const { createErrorResponse } = require('../../response');
const logger = require('../../logger');
const MarkdownIt = require('markdown-it');

const md = new MarkdownIt();

module.exports = async (req, res) => {
  try {
    const requestedId = req.params.id;
    const wantsHtmlExtension = requestedId.endsWith('.html');

    const fragmentId = wantsHtmlExtension
      ? requestedId.slice(0, -5)
      : requestedId;

    const fragment = await Fragment.byId(req.user, fragmentId);
    const data = await fragment.getData();

    const accept = req.get('Accept') || '*/*';

    if (wantsHtmlExtension) {
      if (fragment.mimeType !== 'text/markdown') {
        return res.status(415).json(
          createErrorResponse(415, 'Unsupported Media Type')
        );
      }

      const html = md.render(data.toString());
      res.set('Content-Type', 'text/html');
      return res.status(200).send(html);
    }

    if (
      fragment.mimeType === 'text/markdown' &&
      accept.includes('text/html')
    ) {
      const html = md.render(data.toString());
      res.set('Content-Type', 'text/html');
      return res.status(200).send(html);
    }

    if (
      accept !== '*/*' &&
      !accept.includes(fragment.mimeType) &&
      !accept.includes('text/*')
    ) {
      return res.status(406).json(
        createErrorResponse(406, 'Not Acceptable')
      );
    }

    res.set('Content-Type', fragment.type);
    return res.status(200).send(data);
  } catch (err) {
    logger.warn({ err, id: req.params.id }, 'Fragment not found');

    return res.status(404).json(
      createErrorResponse(404, 'Fragment not found')
    );
  }
};
