const { Router } = require('express');
const { register, login, refresh, logout } = require('../controllers/authController');
const requireAuth = require('../middleware/requireAuth');

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', requireAuth, (req, res) => res.json(req.user));

module.exports = router;
