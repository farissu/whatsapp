const { pool } = require('../config/database');

async function index(req, res) {
  try {
    const userId = req.session.userId;

    // Get WhatsApp status
    const statusResult = await pool.query(
      'SELECT * FROM whatsapp_sessions WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1',
      [userId]
    );
    const waStatus = statusResult.rows[0] || { is_connected: false };

    // Get recent messages (grouped by chat_id)
    const messagesResult = await pool.query(`
      SELECT 
        chat_id,
        sender,
        message,
        MAX(timestamp) as last_timestamp,
        COUNT(*) as message_count
      FROM messages
      WHERE user_id = $1
      GROUP BY chat_id, sender, message
      ORDER BY last_timestamp DESC
      LIMIT 20
    `, [userId]);

    res.render('dashboard', {
      user: {
        name: req.session.userName,
        email: req.session.userEmail
      },
      waConnected: waStatus.is_connected,
      phoneNumber: waStatus.phone_number,
      chats: messagesResult.rows
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).send('Terjadi kesalahan');
  }
}

module.exports = { index };
