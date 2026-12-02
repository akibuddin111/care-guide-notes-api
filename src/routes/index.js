const express = require('express');
const authRoutes = require('./auth.routes');
const noteRoutes = require('./note.routes');
const adminRoutes = require('./admin.routes');
const postRoutes = require('./post.routes');
const userRoutes = require('./user.routes');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

router.use('/auth', authRoutes);
router.use('/notes', noteRoutes);
router.use('/admin', adminRoutes);
router.use('/posts', postRoutes);
router.use('/users', userRoutes);

module.exports = router;
