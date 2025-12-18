const { pool } = require('../config/database');
const redisClient = require('../config/redis');
const { initWhatsAppConnection, getConnection, disconnectWhatsApp } = require('../services/whatsappService');

// Show WhatsApp QR page
async function showQR(req, res) {
  try {
    const userId = req.session.userId;

    // Check current status
    const result = await pool.query(
      'SELECT * FROM whatsapp_sessions WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1',
      [userId]
    );

    const status = result.rows[0] || { is_connected: false };

    res.render('whatsapp', {
      user: {
        name: req.session.userName,
        email: req.session.userEmail
      },
      connected: status.is_connected,
      phoneNumber: status.phone_number
    });
  } catch (error) {
    console.error('Error showing QR page:', error);
    res.status(500).send('Terjadi kesalahan');
  }
}

// Get QR code
async function getQR(req, res) {
  try {
    const userId = req.session.userId;

    // Check if already connected
    const connection = getConnection(userId);
    if (connection) {
      return res.json({ 
        connected: true, 
        message: 'WhatsApp sudah terhubung' 
      });
    }

    // Check Redis for existing QR
    let qrCode = await redisClient.get(`wa_qr:${userId}`);

    if (!qrCode) {
      // Initialize new connection
      await initWhatsAppConnection(userId);
      
      // Wait a bit for QR generation
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Try to get QR again
      qrCode = await redisClient.get(`wa_qr:${userId}`);
    }

    if (qrCode) {
      res.json({ qr: qrCode, connected: false });
    } else {
      res.json({ 
        qr: null, 
        connected: false,
        message: 'Menunggu QR code...' 
      });
    }
  } catch (error) {
    console.error('Error getting QR:', error);
    res.status(500).json({ error: 'Gagal generate QR code' });
  }
}

// Get connection status
async function getStatus(req, res) {
  try {
    const userId = req.session.userId;

    // Check active connection
    const connection = getConnection(userId);
    if (connection) {
      const phoneNumber = connection.user?.id?.split(':')[0];
      return res.json({ 
        connected: true,
        phoneNumber 
      });
    }

    // Check database
    const result = await pool.query(
      'SELECT is_connected, phone_number FROM whatsapp_sessions WHERE user_id = $1',
      [userId]
    );

    if (result.rows.length > 0) {
      res.json({
        connected: result.rows[0].is_connected,
        phoneNumber: result.rows[0].phone_number
      });
    } else {
      res.json({ connected: false });
    }
  } catch (error) {
    console.error('Error getting status:', error);
    res.json({ connected: false });
  }
}

// Disconnect WhatsApp
async function disconnect(req, res) {
  try {
    const userId = req.session.userId;
    const success = await disconnectWhatsApp(userId);
    
    res.json({ 
      success,
      message: success ? 'WhatsApp disconnected' : 'Tidak ada koneksi aktif'
    });
  } catch (error) {
    console.error('Error disconnecting:', error);
    res.status(500).json({ error: 'Gagal disconnect' });
  }
}

// Reconnect WhatsApp
async function reconnect(req, res) {
  try {
    const userId = req.session.userId;
    
    // Check if already connected
    const connection = getConnection(userId);
    if (connection) {
      return res.json({ 
        success: true,
        message: 'WhatsApp sudah terhubung' 
      });
    }
    
    // Initialize connection
    console.log(`🔄 Manual reconnect for user ${userId}`);
    await initWhatsAppConnection(userId);
    
    res.json({ 
      success: true,
      message: 'Reconnecting WhatsApp...' 
    });
  } catch (error) {
    console.error('Error reconnecting:', error);
    res.status(500).json({ 
      success: false,
      error: 'Gagal reconnect' 
    });
  }
}

module.exports = { showQR, getQR, getStatus, disconnect, reconnect };
