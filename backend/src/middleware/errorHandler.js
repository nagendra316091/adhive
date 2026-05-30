module.exports = function errorHandler(err, req, res, _next) {
  const status = err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    message: err.message || 'Internal server error',
    details: err.details,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
};
