const jwt = require('jsonwebtoken');

// Remplace les sessions PHP ($_SESSION) par un JWT stocké dans un cookie httpOnly
function requireAuth(req, res, next) {
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ success: false, message: "Non authentifié. Veuillez vous connecter." });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // { id, nom, prenom, email, role }
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Session invalide ou expirée.' });
  }
}

// Restreint une route à un ou plusieurs rôles ("administrateur", "officier")
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "Accès refusé : privilèges insuffisants." });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };
