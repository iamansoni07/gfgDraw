const crypto = require('crypto');
const Board = require('../models/Board');
const BoardFile = require('../models/BoardFile');
const { findOwnBoard } = require('./boardController');

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_THUMBNAIL_BYTES = 300 * 1024;

// SVG is left out on purpose: it can carry script and would run on the API's
// origin if someone opened the file URL directly.
const SIGNATURES = {
  'image/png': (b) => b.length > 8 && b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG',
  'image/jpeg': (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/gif': (b) => b.length > 6 && b.toString('ascii', 0, 4) === 'GIF8',
  'image/webp': (b) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
};
const ACCEPTED_TYPES = Object.keys(SIGNATURES);
const THUMBNAIL_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const newKey = () => crypto.randomBytes(24).toString('base64url');

function readImage(req, types) {
  const mimeType = (req.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const data = req.body;
  if (!types.includes(mimeType) || !Buffer.isBuffer(data) || !SIGNATURES[mimeType](data)) return null;
  return { mimeType, data };
}

const uploadFile = async (req, res) => {
  const board = await findOwnBoard(req, res);
  if (!board) return;

  const image = readImage(req, ACCEPTED_TYPES);
  if (!image) {
    return res.status(415).json({ message: 'Only PNG, JPEG, GIF and WebP images can be added' });
  }
  const { mimeType, data } = image;

  const file = await BoardFile.create({
    key: newKey(),
    board: board._id,
    owner: req.user.id,
    mimeType,
    size: data.length,
    data,
  });
  res.status(201).json({ id: file.key, url: `/api/files/${file.key}`, mimeType, size: file.size });
};

// Replaces the board's preview. A new key each time, so the dashboard never
// shows a stale cached image. Doesn't touch updatedAt: a preview isn't an
// edit, and changing it would reorder the dashboard and make every student
// view re-download the board.
const uploadThumbnail = async (req, res) => {
  const board = await findOwnBoard(req, res);
  if (!board) return;

  const image = readImage(req, THUMBNAIL_TYPES);
  if (!image) {
    return res.status(415).json({ message: 'Previews must be PNG, JPEG or WebP images' });
  }

  const file = await BoardFile.create({
    key: newKey(),
    board: board._id,
    owner: req.user.id,
    kind: 'thumbnail',
    mimeType: image.mimeType,
    size: image.data.length,
    data: image.data,
  });
  const previous = await Board.findByIdAndUpdate(
    board._id,
    { $set: { thumbnail: { key: file.key, updatedAt: new Date() } } },
    { timestamps: false, projection: 'thumbnail', returnDocument: 'before' },
  );
  if (previous?.thumbnail?.key) {
    await BoardFile.deleteOne({ key: previous.thumbnail.key, kind: 'thumbnail' });
  }
  res.status(200).json({ url: `/api/files/${file.key}` });
};

const getFile = async (req, res) => {
  const key = String(req.params.key || '');
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(key)) {
    return res.status(404).json({ message: 'File not found' });
  }
  const file = await BoardFile.findOne({ key }).select('mimeType data');
  if (!file) {
    return res.status(404).json({ message: 'File not found' });
  }
  res.set({
    'Content-Type': file.mimeType,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'",
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
  res.send(file.data);
};

module.exports = {
  uploadFile,
  uploadThumbnail,
  getFile,
  ACCEPTED_TYPES,
  MAX_FILE_BYTES,
  THUMBNAIL_TYPES,
  MAX_THUMBNAIL_BYTES,
};
