'use strict';
// validate({ body, query, params }) parses with zod and stores clean values on req.valid.
// Unknown fields are stripped, so clients can never smuggle in fields like role or price.
module.exports = (schemas) => (req, res, next) => {
  try {
    req.valid = {
      body: schemas.body ? schemas.body.parse(req.body ?? {}) : req.body,
      query: schemas.query ? schemas.query.parse(req.query) : req.query,
      params: schemas.params ? schemas.params.parse(req.params) : req.params,
    };
    next();
  } catch (e) { next(e); }
};
