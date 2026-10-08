const { createSuccessResponse, createErrorResponse } = require('../../response');
const { Fragment } = require('../../model/fragment');
const logger = require('../../logger');

module.exports = async (req, res) => {
  try {
    const type = req.get('Content-Type');

    if (!type || !Fragment.isSupportedType(type)) {
      logger.warn({ type }, 'Unsupported Content-Type');

      return res.status(415).json(
        createErrorResponse(415, 'Unsupported Media Type')
      );
    }

    const fragment = new Fragment({
      ownerId: req.user,
      type,
      size: req.body.length,
    });

    await fragment.setData(req.body);

    const apiUrl =
      process.env.API_URL || `${req.protocol}://${req.get('host')}`;

    const location = new URL(
      `/v1/fragments/${fragment.id}`,
      apiUrl
    ).toString();

    res.set('Location', location);

    logger.info(
      { fragmentId: fragment.id, ownerId: fragment.ownerId },
      'Fragment created'
    );

    return res.status(201).json(
      createSuccessResponse({
        fragment,
      })
    );
  } catch (err) {
    logger.error({ err }, 'Error creating fragment');

    return res.status(500).json(
      createErrorResponse(500, 'Unable to create fragment')
    );
  }
};