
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
    if (err.code === 'FRAGMENT_NOT_FOUND') {
      return res.status(404).json(createErrorResponse(404, 'Fragment not found'));
    }
    logger.error({ err, id: req.params.id }, 'Error retrieving fragment metadata');
    return res.status(500).json(createErrorResponse(500, 'Unable to retrieve fragment metadata'));
  }
};
