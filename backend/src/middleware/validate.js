const ApiError = require('../utils/ApiError');

// Zod schema wrapper — validates req.body by default; pass {part:'query'|'params'} to validate elsewhere.
module.exports = (schema, part = 'body') => (req, _res, next) => {
  const parsed = schema.safeParse(req[part]);
  if (!parsed.success) {
    const details = parsed.error.flatten();
    return next(new ApiError(400, 'Validation failed', details));
  }
  req[part] = parsed.data;
  next();
};
