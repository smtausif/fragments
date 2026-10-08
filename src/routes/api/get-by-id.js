const { Fragment } = require('../../model/fragment');
const { createErrorResponse } = require('../../response');
const logger = require('../../logger');

module.exports = async (req, res) => {
  try {
    const fragment = await Fragment.byId(req.user, req.params.id);
    const data = await fragment.getData();

    res.set('Content-Type', fragment.type);

    return res.status(200).send(data);
  } catch (err) {
    logger.warn({ err, id: req.params.id }, 'Fragment not found');

    return res.status(404).json(
      createErrorResponse(404, 'Fragment not found')
    );
  }
};