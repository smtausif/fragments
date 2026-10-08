// src/routes/api/index.js

const express = require('express');
const contentType = require('content-type');
const { Fragment } = require('../../model/fragment');

const router = express.Router();

router.get('/fragments', require('./get'));

router.get('/fragments/:id', require('./get-by-id'));

router.post(
  '/fragments',
  express.raw({
    inflate: true,
    limit: '5mb',
    type: (req) => {
      try {
        const { type } = contentType.parse(req);
        return Fragment.isSupportedType(type);
      } catch {
        return false;
      }
    },
  }),
  require('./post')
);

module.exports = router;