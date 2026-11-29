const express = require('express');
const { register, login, me } = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');

const router = express.Router();
const attempts = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });

router.post('/register', attempts, register);
router.post('/login', attempts, login);
router.get('/me', requireAuth, me);

module.exports = router;
