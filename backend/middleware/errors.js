function notFound(req, res) {
  res.status(404).json({ message: 'Not found' });
}

// Express's default handler answers with an HTML page (and a stack trace in
// dev), which the frontend can't show; every error here is JSON instead.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.type === 'entity.too.large') {
    const isFile = /\/files\/?$/.test(req.path);
    const isThumbnail = /\/thumbnail\/?$/.test(req.path);
    return res.status(413).json({
      message: isFile
        ? 'Images can be up to 8 MB.'
        : isThumbnail
          ? 'The board preview image is too large.'
          : 'This board is too large to save.',
      code: 'PAYLOAD_TOO_LARGE',
      limit: err.limit,
    });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body is not valid JSON' });
  }
  if (err.code === 10334 || /too large/i.test(err.message || '')) {
    return res.status(413).json({ message: 'This board is too large to save.', code: 'PAYLOAD_TOO_LARGE' });
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: 'Some board fields are invalid' });
  }
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server' });
}

module.exports = { notFound, errorHandler };
