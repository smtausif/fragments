const { Fragment } = require('../../model/fragment');
const { convert, extensions } = require('../../model/conversions');
const { createErrorResponse } = require('../../response');
const logger = require('../../logger');
const negotiate = require('./negotiate');

module.exports = async (req, res) => {
  res.vary('Accept');
  try {
    const match = /^(.*)\.([^.]+)$/.exec(req.params.id);
    const fragment = await Fragment.byId(req.user, match ? match[1] : req.params.id);
    const extensionType = match && extensions[match[2].toLowerCase()];
    if (match && (!extensionType || !fragment.formats.includes(extensionType))) {
      return res.status(415).json(createErrorResponse(415, 'Unsupported conversion'));
    }

    const target = negotiate(req.get('Accept'), extensionType ? [extensionType] : fragment.formats, fragment.mimeType);
    if (!target) {
      return res.status(406).json(createErrorResponse(406, 'Not Acceptable'));
    }
    const data = await convert(await fragment.getData(), fragment.type, target);
    let type = target === fragment.mimeType ? fragment.type : target;
    if (type.startsWith('text/') && !/;\s*charset=/i.test(type)) type += '; charset=utf-8';
    if (target !== fragment.mimeType && target.startsWith('application/')) type += '; charset=utf-8';
    res.set('Content-Type', type);
    res.set('Content-Length', String(data.length));
    return res.status(200).send(data);
  } catch (err) {
    if (err.code === 'FRAGMENT_NOT_FOUND') {
      return res.status(404).json(createErrorResponse(404, 'Fragment not found'));
    }
    logger.error({ err, id: req.params.id }, 'Error retrieving fragment');
    return res.status(500).json(createErrorResponse(500, 'Unable to retrieve fragment'));
  }
};
