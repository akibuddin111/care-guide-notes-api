const express = require('express');
const auth = require('../middleware/auth');
const {
  validate,
  validateObjectId,
  createNoteSchema,
  updateNoteSchema,
} = require('../middleware/validate');
const noteController = require('../controllers/note.controller');

const router = express.Router();

router.use(auth);

router.post('/', validate(createNoteSchema), noteController.createNote);
router.get('/', noteController.listNotes);
router.get('/:id', validateObjectId('id'), noteController.getNoteById);
router.patch('/:id', validateObjectId('id'), validate(updateNoteSchema), noteController.updateNote);
router.delete('/:id', validateObjectId('id'), noteController.deleteNote);

module.exports = router;
