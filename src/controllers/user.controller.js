const mongoose = require('mongoose');
const User = require('../models/User');
const Post = require('../models/Post');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination, formatPaginatedResponse } = require('../utils/paginate');

// There is intentionally no index on User.interests because this aggregation
// scans every user by design; a multikey index would add write cost without helping.
const groupedByInterests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);

  const result = await User.aggregate([
    // Deconstruct each user's interests array; users with empty/missing interests are excluded
    { $unwind: '$interests' },
    // Group by interest string, counting users and collecting public user summaries
    {
      $group: {
        _id: '$interests',
        count: { $sum: 1 },
        users: { $push: { _id: '$_id', name: '$name', email: '$email' } },
      },
    },
    // Sort interest groups alphabetically
    { $sort: { _id: 1 } },
    // Paginate groups and compute total group count in the same pipeline
    {
      $facet: {
        data: [
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              interest: '$_id',
              count: 1,
              users: { $slice: ['$users', 50] },
            },
          },
        ],
        total: [{ $count: 'n' }],
      },
    },
  ]);

  const data = result[0]?.data || [];
  const total = result[0]?.total[0]?.n ?? 0;

  return res.json(formatPaginatedResponse(data, total, { page, limit }));
});

const getUserPosts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const userId = new mongoose.Types.ObjectId(req.params.id);

  const result = await User.aggregate([
    // Match the target user via the default _id index (empty result means 404)
    { $match: { _id: userId } },
    // Join paginated posts for this user, newest first, using Post's { author: 1, _id: -1 } index
    {
      $lookup: {
        from: Post.collection.name,
        localField: '_id',
        foreignField: 'author',
        pipeline: [{ $sort: { _id: -1 } }, { $skip: skip }, { $limit: limit }],
        as: 'posts',
      },
    },
    // Count total posts for this user in the same pipeline using the author index
    {
      $lookup: {
        from: Post.collection.name,
        localField: '_id',
        foreignField: 'author',
        pipeline: [{ $count: 'n' }],
        as: 'postCount',
      },
    },
    // Shape the public user fields, paginated posts, and scalar total count
    {
      $project: {
        _id: 1,
        name: 1,
        email: 1,
        posts: 1,
        total: { $ifNull: [{ $arrayElemAt: ['$postCount.n', 0] }, 0] },
      },
    },
  ]);

  if (result.length === 0) {
    return res.status(404).json({ error: 'User not found' });
  }

  const doc = result[0];
  return res.json({
    user: { _id: doc._id, name: doc.name, email: doc.email },
    ...formatPaginatedResponse(doc.posts, doc.total, { page, limit }),
  });
});

module.exports = {
  groupedByInterests,
  getUserPosts,
};
