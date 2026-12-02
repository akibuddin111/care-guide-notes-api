const env = require('../config/env');

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // MongoDB duplicate key error (e.g. duplicate email)
  if (err && err.code === 11000) {
    return res.status(409).json({ error: 'Resource already exists' });
  }

  // Invalid Mongoose ObjectId cast
  if (err && err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid ID format' });
  }

  // Mongoose validation error
  if (err && err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message });
  }

  const status = err.statusCode || err.status || 500;
  const message =
    status >= 500 && env.nodeEnv === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

  return res.status(status).json({ error: message });
}

module.exports = errorHandler;
