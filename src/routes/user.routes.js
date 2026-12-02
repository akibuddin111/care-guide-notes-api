const express = require('express');
const auth = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validate');
const userController = require('../controllers/user.controller');

const router = express.Router();

router.use(auth);

router.get('/grouped-by-interests', userController.groupedByInterests);
router.get('/:id/posts', validateObjectId('id'), userController.getUserPosts);

module.exports = router;
