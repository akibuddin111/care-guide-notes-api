const express = require('express');
const auth = require('../middleware/auth');
const { validate, createPostSchema } = require('../middleware/validate');
const postController = require('../controllers/post.controller');

const router = express.Router();

router.use(auth);

router.post('/', validate(createPostSchema), postController.createPost);

module.exports = router;
