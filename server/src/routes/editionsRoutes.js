const { Router } = require('express');
const { listEditions, getCategories, getCategoryNominees, getResults } = require('../controllers/editionsController');

const router = Router();

router.get('/', listEditions);
router.get('/:id/categories', getCategories);
router.get('/:id/categories/:catId', getCategoryNominees);
router.get('/:id/results', getResults);

module.exports = router;
