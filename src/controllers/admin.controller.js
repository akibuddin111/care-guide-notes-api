const User = require('../models/User');
const Note = require('../models/Note');
const Post = require('../models/Post');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination, formatPaginatedResponse } = require('../utils/paginate');

const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);

  const [users, total] = await Promise.all([
    User.find().sort({ _id: -1 }).skip(skip).limit(limit).lean(),
    User.estimatedDocumentCount(),
  ]);

  return res.json(formatPaginatedResponse(users, total, { page, limit }));
});

const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, interests } = req.body;
  const passwordHash = await User.hashPassword(password);

  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    interests: interests || [],
  });

  return res.status(201).json(user);
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).lean();
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  return res.json(user);
});

const updateUser = asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id && req.body.role !== undefined) {
    return res.status(403).json({ error: 'You cannot change your own role' });
  }

  const updates = {};
  if (req.body.name !== undefined) updates.name = req.body.name;
  if (req.body.email !== undefined) updates.email = req.body.email;
  if (req.body.role !== undefined) updates.role = req.body.role;
  if (req.body.interests !== undefined) updates.interests = req.body.interests;
  if (req.body.password !== undefined) {
    updates.passwordHash = await User.hashPassword(req.body.password);
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true }
  ).lean();

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  return res.json(user);
});

const deleteUser = asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id) {
    return res.status(403).json({ error: 'You cannot delete your own account' });
  }

  const user = await User.findByIdAndDelete(req.params.id).lean();
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  await Promise.all([
    Note.deleteMany({ owner: req.params.id }),
    Post.deleteMany({ author: req.params.id }),
  ]);

  return res.json({ message: 'User deleted' });
});

const listAllNotes = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);

  const [notes, total] = await Promise.all([
    Note.find()
      .sort({ _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('owner', 'name email')
      .lean(),
    Note.estimatedDocumentCount(),
  ]);

  return res.json(formatPaginatedResponse(notes, total, { page, limit }));
});

module.exports = {
  listUsers,
  createUser,
  getUserById,
  updateUser,
  deleteUser,
  listAllNotes,
};
