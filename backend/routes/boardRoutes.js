const express = require('express');
const {
  createBoard,
  getAllBoards,
  getBoardById,
  updateBoard,
  deleteBoard,
} = require('../controllers/boardController');
const {
  uploadFile,
  uploadThumbnail,
  ACCEPTED_TYPES,
  MAX_FILE_BYTES,
  THUMBNAIL_TYPES,
  MAX_THUMBNAIL_BYTES,
} = require('../controllers/fileController');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.post('/', requireAuth, createBoard);
router.get('/', requireAuth, getAllBoards);
router.get('/:id', optionalAuth, getBoardById);
router.put('/:id', requireAuth, updateBoard);
router.delete('/:id', requireAuth, deleteBoard);
router.post(
  '/:id/files',
  requireAuth,
  express.raw({ type: ACCEPTED_TYPES, limit: MAX_FILE_BYTES }),
  uploadFile,
);
router.put(
  '/:id/thumbnail',
  requireAuth,
  express.raw({ type: THUMBNAIL_TYPES, limit: MAX_THUMBNAIL_BYTES }),
  uploadThumbnail,
);

module.exports = router;
