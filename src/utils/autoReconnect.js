const { initWhatsAppConnection } = require('../services/whatsappService');
const { pool } = require('../config/database');
const fs = require('fs');
const path = require('path');

// Auto-reconnect WhatsApp for users who were previously connected
async function autoReconnectWhatsApp() {
  try {
    console.log('⏳ Starting auto-reconnect check...');
    
    // Wait a bit for database to be ready
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Get all users with auth sessions (check if auth folder exists)
    const authBaseDir = path.join(__dirname, '../../auth_info_baileys');

    if (!fs.existsSync(authBaseDir)) {
      console.log('📁 No auth folder found, skipping auto-reconnect');
      return;
    }

    const userDirs = fs.readdirSync(authBaseDir).filter(dir => dir.startsWith('user_'));
    
    if (userDirs.length === 0) {
      console.log('📁 No user sessions found, skipping auto-reconnect');
      return;
    }

    console.log(`📱 Found ${userDirs.length} user session(s), reconnecting...`);
    
    for (const dir of userDirs) {
      const userId = parseInt(dir.replace('user_', ''));
      console.log(`🔄 Auto-reconnecting WhatsApp for user ${userId}...`);
      
      try {
        await initWhatsAppConnection(userId);
        console.log(`✅ User ${userId} reconnected successfully`);
      } catch (error) {
        console.error(`❌ Failed to reconnect user ${userId}:`, error.message);
      }
    }
  } catch (error) {
    console.error('❌ Auto-reconnect error:', error);
  }
}

module.exports = { autoReconnectWhatsApp };
