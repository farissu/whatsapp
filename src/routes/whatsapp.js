const express = require('express');
const router = express.Router();
const { authRequired } = require('../middleware/auth');
const whatsappController = require('../controllers/whatsappController');

// Placeholder untuk step 4
router.get('/', authRequired, whatsappController.showQR);

router.get('/qr', authRequired, whatsappController.getQR);

router.get('/status', authRequired, whatsappController.getStatus);

router.post('/disconnect', authRequired, whatsappController.disconnect);

router.post('/reconnect', authRequired, whatsappController.reconnect);

module.exports = router;
