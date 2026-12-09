const mysql = require('mysql2/promise');
require('dotenv').config();

// Pool de connexions MySQL — remplace le mysqli() unique du projet PHP d'origine
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'daubrice',
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true, // renvoie les DATE/TIME en chaîne "YYYY-MM-DD" (plus simple côté React)
});

async function testConnection() {
  try {
    const conn = await pool.getConnection();
    console.log('✅ Connexion MySQL établie avec la base "%s"', process.env.DB_NAME);
    conn.release();
  } catch (err) {
    console.error('❌ Échec de la connexion MySQL :', err.message);
    console.error('   Vérifiez votre fichier .env et que le serveur MySQL est démarré.');
  }
}

module.exports = { pool, testConnection };
