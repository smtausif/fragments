const { createSuccessResponse } = require('../../response');
const { Fragment } = require('../../model/fragment');

module.exports = async (req, res) => {
  const expand = req.query.expand === '1';
  const fragments = await Fragment.byUser(req.user, expand);

  res.status(200).json(
    createSuccessResponse({
      fragments,
    })
  );
};
