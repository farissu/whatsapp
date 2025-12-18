// Middleware untuk cek apakah user sudah login
function authRequired(req, res, next) {
  if (!req.session.userId) {
    return res.redirect('/auth/login');
  }
  next();
}

// Middleware untuk cek apakah user sudah login (untuk route login)
function guestOnly(req, res, next) {
  if (req.session.userId) {
    return res.redirect('/dashboard');
  }
  next();
}

module.exports = { authRequired, guestOnly };
