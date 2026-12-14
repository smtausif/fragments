const contentType = require('content-type');
const { Fragment } = require('../../model/fragment');
const { createSuccessResponse, createErrorResponse } = require('../../response');
const logger = require('../../logger');

module.exports = async (req, res) => {
  try {
    const type = req.get('Content-Type');
    if (!Fragment.isSupportedType(type)) {
      return res.status(415).json(createErrorResponse(415, 'Unsupported Media Type'));
    }
    const fragment = await Fragment.byId(req.user, req.params.id);
    const incoming = contentType.parse(type);
    const existing = contentType.parse(fragment.type);
    // Treat an omitted text charset as UTF-8, but do not accept a replacement
    // encoding that would conflict with the preserved Content-Type.
    for (const value of [incoming, existing]) {
      if (!value.type.startsWith('image/')) {
        value.parameters.charset = (value.parameters.charset || 'utf-8').toLowerCase();
      }
    }
    if (contentType.format(incoming) !== contentType.format(existing)) {
      return res.status(400).json(createErrorResponse(400, 'Content-Type must match the fragment type'));
    }
    await fragment.setData(req.body || Buffer.alloc(0));
    return res.status(200).json(createSuccessResponse({ fragment }));
  } catch (err) {
    if (err.code === 'FRAGMENT_NOT_FOUND') {
      return res.status(404).json(createErrorResponse(404, 'Fragment not found'));
    }
    logger.error({ err, id: req.params.id }, 'Error updating fragment');
    return res.status(500).json(createErrorResponse(500, 'Unable to update fragment'));
  }
};
