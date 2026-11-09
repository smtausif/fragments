
const { Fragment } = require('../../model/fragment');
const { createSuccessResponse, createErrorResponse } = require('../../response');
const logger = require('../../logger');

module.exports = async (req, res) => {
  try {
    const fragment = await Fragment.byId(req.user, req.params.id);

    return res.status(200).json(
      createSuccessResponse({
        fragment,
      })
    );
  } catch (err) {
    logger.warn(
      { err, id: req.params.id },
      'Fragment metadata not found'
    );

    return res.status(404).json(
      createErrorResponse(404, 'Fragment not found')
    );
  }
};
