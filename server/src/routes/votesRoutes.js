const { Router } = require('express');
const { castVote, getUserVotes } = require('../controllers/votesController');

const router = Router();

router.post('/', castVote);
router.get('/me', getUserVotes);

module.exports = router;
