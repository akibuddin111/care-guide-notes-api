const Post = require('../models/Post');
const asyncHandler = require('../utils/asyncHandler');

const createPost = asyncHandler(async (req, res) => {
  const post = await Post.create({
    author: req.user.id,
    content: req.body.content,
  });

  return res.status(201).json({
    _id: post._id,
    author: post.author,
    content: post.content,
    createdAt: post.createdAt,
  });
});

module.exports = {
  createPost,
};
