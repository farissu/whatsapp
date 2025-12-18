const express = require('express');
const router = express.Router();
const { guestOnly } = require('../middleware/auth');
const authController = require('../controllers/authController');

// Placeholder untuk step 2
router.get('/login', guestOnly, (req, res) => {
  res.render('login', { error: null });
});

router.post('/login', guestOnly, authController.login);

router.post('/register', guestOnly, authController.register);

router.get('/logout', authController.logout);

module.exports = router;
