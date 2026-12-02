const express = require('express');
const authRoutes = require('./auth.routes');
const noteRoutes = require('./note.routes');
const adminRoutes = require('./admin.routes');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

router.use('/auth', authRoutes);
router.use('/notes', noteRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
