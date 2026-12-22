export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  if (err?.code === 11000) {
    return res.status(409).json({ error: 'Resource already exists.' });
  }

  if (err?.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: messages.join(' ') });
  }

  console.error('[error]', err);
  const status = err?.statusCode || err?.status || 500;
  const message =
    status >= 500 ? 'Internal server error.' : err?.message || 'Request failed.';

  return res.status(status).json({ error: message });
}
