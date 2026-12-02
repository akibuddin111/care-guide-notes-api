const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

// Supports posts-by-user queries and the $lookup join on author sorted by _id descending
postSchema.index({ author: 1, _id: -1 });

module.exports = mongoose.model('Post', postSchema);
