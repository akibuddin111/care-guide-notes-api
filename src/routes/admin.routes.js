const express = require('express');
const auth = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const {
  validate,
  validateObjectId,
  createUserSchema,
  updateUserSchema,
} = require('../middleware/validate');
const adminController = require('../controllers/admin.controller');

const router = express.Router();

router.use(auth, authorize('admin'));

router.get('/users', adminController.listUsers);
router.post('/users', validate(createUserSchema), adminController.createUser);
router.get('/users/:id', validateObjectId('id'), adminController.getUserById);
router.patch(
  '/users/:id',
  validateObjectId('id'),
  validate(updateUserSchema),
  adminController.updateUser
);
router.delete('/users/:id', validateObjectId('id'), adminController.deleteUser);
router.get('/notes', adminController.listAllNotes);

module.exports = router;
