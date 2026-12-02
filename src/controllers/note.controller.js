const Note = require('../models/Note');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination, formatPaginatedResponse } = require('../utils/paginate');

const createNote = asyncHandler(async (req, res) => {
  const note = await Note.create({
    owner: req.user.id,
    title: req.body.title,
    content: req.body.content,
  });

  return res.status(201).json(note);
});

const listNotes = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { owner: req.user.id };

  const [notes, total] = await Promise.all([
    Note.find(filter).sort({ _id: -1 }).skip(skip).limit(limit).lean(),
    Note.countDocuments(filter),
  ]);

  return res.json(formatPaginatedResponse(notes, total, { page, limit }));
});

const getNoteById = asyncHandler(async (req, res) => {
  const note = await Note.findOne({ _id: req.params.id, owner: req.user.id }).lean();
  if (!note) {
    return res.status(404).json({ error: 'Note not found' });
  }
  return res.json(note);
});

const updateNote = asyncHandler(async (req, res) => {
  const fields = {};
  if (req.body.title !== undefined) fields.title = req.body.title;
  if (req.body.content !== undefined) fields.content = req.body.content;

  const note = await Note.findOneAndUpdate(
    { _id: req.params.id, owner: req.user.id },
    { $set: fields },
    { new: true, runValidators: true }
  ).lean();

  if (!note) {
    return res.status(404).json({ error: 'Note not found' });
  }
  return res.json(note);
});

const deleteNote = asyncHandler(async (req, res) => {
  const note = await Note.findOneAndDelete({
    _id: req.params.id,
    owner: req.user.id,
  }).lean();

  if (!note) {
    return res.status(404).json({ error: 'Note not found' });
  }
  return res.json({ message: 'Note deleted' });
});

module.exports = {
  createNote,
  listNotes,
  getNoteById,
  updateNote,
  deleteNote,
};
