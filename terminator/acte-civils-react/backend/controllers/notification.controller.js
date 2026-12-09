const { pool } = require('../config/db');

// GET /api/notifications — notifications du compte connecté (les plus
// récentes en premier). Le front les récupère par sondage (toutes les
// ~10 secondes) pour un affichage quasi temps réel sans dépendance
// supplémentaire (WebSocket).
exports.list = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM notification WHERE destinataire_type = ? AND destinataire_id = ? ORDER BY created_at DESC LIMIT 50`,
      [req.user.role, req.user.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des notifications.' });
  }
};

// GET /api/notifications/unread-count
exports.unreadCount = async (req, res) => {
  try {
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM notification WHERE destinataire_type = ? AND destinataire_id = ? AND lu = 0`,
      [req.user.role, req.user.id]
    );
    res.json({ success: true, count: total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// PUT /api/notifications/:id/read
exports.markRead = async (req, res) => {
  try {
    await pool.query(
      `UPDATE notification SET lu = 1 WHERE id = ? AND destinataire_type = ? AND destinataire_id = ?`,
      [req.params.id, req.user.role, req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// PUT /api/notifications/read-all
exports.markAllRead = async (req, res) => {
  try {
    await pool.query(
      `UPDATE notification SET lu = 1 WHERE destinataire_type = ? AND destinataire_id = ?`,
      [req.user.role, req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};
