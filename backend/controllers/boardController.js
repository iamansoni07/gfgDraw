const mongoose = require('mongoose');
const Board = require('../models/Board');
const BoardFile = require('../models/BoardFile');

const notFound = (res) => res.status(404).json({ message: 'Board not found' });
const isOwner = (board, user) => Boolean(user && board.owner && String(board.owner) === user.id);

function readTitle(value) {
  if (typeof value !== 'string') return undefined;
  const title = value.trim().slice(0, 200);
  return title || 'Untitled Board';
}

function readContent(value) {
  if (value === undefined) return undefined;
  if (value === null || typeof value !== 'object' || !Array.isArray(value.pages)) {
    return null;
  }
  return value;
}

// Loads a board for a write and answers the request itself when the caller
// may not write to it.
async function findOwnBoard(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    notFound(res);
    return null;
  }
  const board = await Board.findById(req.params.id).select('owner isPublic');
  if (!board || (!isOwner(board, req.user) && !board.isPublic)) {
    notFound(res);
    return null;
  }
  if (!isOwner(board, req.user)) {
    res.status(403).json({ message: 'Only the instructor who owns this board can change it' });
    return null;
  }
  return board;
}

const getAllBoards = async (req, res) => {
  const boards = await Board.aggregate([
    { $match: { owner: new mongoose.Types.ObjectId(req.user.id) } },
    { $sort: { updatedAt: -1 } },
    {
      $project: {
        title: 1,
        isPublic: 1,
        createdAt: 1,
        updatedAt: 1,
        isLegacy: { $eq: [{ $ifNull: ['$content', null] }, null] },
        thumbnailUrl: {
          $cond: [{ $ifNull: ['$thumbnail.key', false] }, { $concat: ['/api/files/', '$thumbnail.key'] }, null],
        },
        elementCount: {
          $cond: [
            { $eq: [{ $ifNull: ['$content', null] }, null] },
            { $size: { $ifNull: ['$elements', []] } },
            { $ifNull: ['$elementCount', 0] },
          ],
        },
      },
    },
  ]);
  res.status(200).json(boards);
};

const getBoardById = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return notFound(res);
  }
  const board = await Board.findById(req.params.id).lean();
  if (!board) {
    return notFound(res);
  }
  const canEdit = isOwner(board, req.user);
  if (!canEdit && !board.isPublic) {
    return notFound(res);
  }

  res.status(200).json({
    _id: board._id,
    title: board.title,
    content: board.content ?? null,
    // Only sent while the board still needs converting from the old editor.
    ...(board.content ? {} : { elements: board.elements ?? [] }),
    isPublic: board.isPublic,
    canEdit,
    hasThumbnail: Boolean(board.thumbnail?.key),
    createdAt: board.createdAt,
    updatedAt: board.updatedAt,
  });
};

const createBoard = async (req, res) => {
  const content = readContent(req.body?.content);
  if (content === null) {
    return res.status(400).json({ message: 'Board content must have a pages array' });
  }
  const board = await Board.create({
    owner: req.user.id,
    title: readTitle(req.body?.title) ?? 'Untitled Board',
    content: content ?? null,
    elementCount: Number.isFinite(req.body?.elementCount) ? req.body.elementCount : 0,
    ...(typeof req.body?.isPublic === 'boolean' && { isPublic: req.body.isPublic }),
  });
  res.status(201).json({
    _id: board._id,
    title: board.title,
    content: board.content,
    isPublic: board.isPublic,
    canEdit: true,
    createdAt: board.createdAt,
    updatedAt: board.updatedAt,
  });
};

const updateBoard = async (req, res) => {
  const board = await findOwnBoard(req, res);
  if (!board) return;

  const content = readContent(req.body?.content);
  if (content === null) {
    return res.status(400).json({ message: 'Board content must have a pages array' });
  }
  const update = {};
  const title = readTitle(req.body?.title);
  if (title !== undefined) update.title = title;
  if (content !== undefined) update.content = content;
  if (Number.isFinite(req.body?.elementCount)) update.elementCount = req.body.elementCount;
  if (typeof req.body?.isPublic === 'boolean') update.isPublic = req.body.isPublic;

  const saved = await Board.findByIdAndUpdate(board._id, update, {
    returnDocument: 'after',
    runValidators: true,
    projection: 'title isPublic updatedAt',
  });
  res.status(200).json({ _id: saved._id, title: saved.title, isPublic: saved.isPublic, updatedAt: saved.updatedAt });
};

const deleteBoard = async (req, res) => {
  const board = await findOwnBoard(req, res);
  if (!board) return;

  await BoardFile.deleteMany({ board: board._id });
  await Board.deleteOne({ _id: board._id });
  res.status(200).json({ message: 'Board deleted successfully' });
};

module.exports = {
  createBoard,
  getBoardById,
  updateBoard,
  getAllBoards,
  deleteBoard,
  findOwnBoard,
};
