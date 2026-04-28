const { Router } = require('express');
const requireAdmin = require('../middleware/requireAdmin');
const {
  createEdition, updateEdition, deleteEdition, closeVoting, revealResults,
  createCategory, deleteCategory,
  createNominee, deleteNominee,
} = require('../controllers/adminController');

const router = Router();

router.use(requireAdmin);

router.post('/editions', createEdition);
router.put('/editions/:id', updateEdition);
router.delete('/editions/:id', deleteEdition);
router.post('/editions/:id/close-voting', closeVoting);
router.post('/editions/:id/reveal-results', revealResults);

router.post('/editions/:id/categories', createCategory);
router.delete('/categories/:id', deleteCategory);

router.post('/categories/:id/nominees', createNominee);
router.delete('/nominees/:id', deleteNominee);

module.exports = router;
