const { Fragment } = require('../../model/fragment');
const { createErrorResponse } = require('../../response');
const logger = require('../../logger');

module.exports = async (req, res) => {
  try {
    await Fragment.byId(req.user, req.params.id);
    await Fragment.delete(req.user, req.params.id);
    return res.status(204).end();
  } catch (err) {
    if (err.code === 'FRAGMENT_NOT_FOUND') {
      return res.status(404).json(createErrorResponse(404, 'Fragment not found'));
    }
    logger.error({ err }, 'Error deleting fragment');
    return res.status(500).json(createErrorResponse(500, 'Unable to delete fragment'));
  }
};
