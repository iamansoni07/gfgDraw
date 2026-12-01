const mongoose = require('mongoose');

const boardSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    title: {
      type: String,
      required: true,
      default: 'Untitled Board',
      maxlength: 200,
    },
    // The editor's document: { format, version, pages: [{ id, name, nodes, edges, ... }] }.
    content: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    elementCount: {
      type: Number,
      default: 0,
    },
    // Scene from the old Excalidraw editor. Kept so a board can be converted
    // again if the first conversion went wrong; never written by the new editor.
    elements: {
      type: Array,
      default: undefined,
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
    // Small preview image for the dashboard tile, stored as a BoardFile.
    thumbnail: {
      key: String,
      updatedAt: Date,
    },
  },
  { timestamps: true },
);

boardSchema.index({ owner: 1, updatedAt: -1 });

module.exports = mongoose.model('Board', boardSchema);
