const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');

// Login
async function login(req, res) {
  try {
    const { email, password } = req.body;

    // Validasi input
    if (!email || !password) {
      return res.render('login', { error: 'Email dan password wajib diisi' });
    }

    // Cari user
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];

    if (!user) {
      return res.render('login', { error: 'Email atau password salah' });
    }

    // Cek password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.render('login', { error: 'Email atau password salah' });
    }

    // Set session
    req.session.userId = user.id;
    req.session.userEmail = user.email;
    req.session.userName = user.name;

    res.redirect('/dashboard');
  } catch (error) {
    console.error('Login error:', error);
    res.render('login', { error: 'Terjadi kesalahan saat login' });
  }
}

// Register
async function register(req, res) {
  try {
    const { email, password, name } = req.body;

    // Validasi input
    if (!email || !password) {
      return res.render('login', { error: 'Email dan password wajib diisi' });
    }

    // Cek apakah email sudah terdaftar
    const checkUser = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (checkUser.rows.length > 0) {
      return res.render('login', { error: 'Email sudah terdaftar' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert user
    const result = await pool.query(
      'INSERT INTO users (email, password, name) VALUES ($1, $2, $3) RETURNING id, email, name',
      [email, hashedPassword, name || email.split('@')[0]]
    );

    const newUser = result.rows[0];

    // Set session
    req.session.userId = newUser.id;
    req.session.userEmail = newUser.email;
    req.session.userName = newUser.name;

    res.redirect('/dashboard');
  } catch (error) {
    console.error('Register error:', error);
    res.render('login', { error: 'Terjadi kesalahan saat registrasi' });
  }
}

// Logout
function logout(req, res) {
  req.session.destroy((err) => {
    if (err) {
      console.error('Logout error:', err);
    }
    res.redirect('/auth/login');
  });
}

module.exports = { login, register, logout };
