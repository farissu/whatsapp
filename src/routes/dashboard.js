const express = require('express');
const router = express.Router();
const { authRequired } = require('../middleware/auth');
const dashboardController = require('../controllers/dashboardController');

// Placeholder untuk step 3
router.get('/', authRequired, dashboardController.index);

module.exports = router;
