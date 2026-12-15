export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route ${req.method} ${req.originalUrl} not found`,
    code: 'NOT_FOUND',
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      error: 'A record with this value already exists.',
      code: 'DUPLICATE_ENTRY',
    });
  }

  if (err.code === 'ECONNREFUSED' || err.code === 'ER_BAD_DB_ERROR' || err.code === 'ER_ACCESS_DENIED_ERROR') {
    return res.status(503).json({
      error: 'MySQL database is unavailable or not initialized. Run `npm run db:init` and ensure MySQL is running.',
      code: 'DATABASE_UNAVAILABLE',
    });
  }

  const statusCode = err.statusCode || 500;
  const message = statusCode >= 500 ? 'Internal server error' : err.message;

  if (statusCode >= 500) {
    console.error('[API Error]', err);
  }

  res.status(statusCode).json({
    error: message,
    code: err.code || 'INTERNAL_ERROR',
  });
}
