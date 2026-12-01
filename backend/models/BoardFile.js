const mongoose = require('mongoose');

const boardFileSchema = new mongoose.Schema(
  {
    // Random and unguessable: it is the only thing protecting a private
    // board's images, because <img> and canvas image loads can't send a token.
    key: { type: String, required: true, unique: true },
    board: { type: mongoose.Schema.Types.ObjectId, ref: 'Board', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['image', 'thumbnail'], default: 'image' },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model('BoardFile', boardFileSchema);
