require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');

const { testConnection } = require('./config/db');
const { ensureDefaultAdmin } = require('./utils/ensureAdmin');

const authRoutes = require('./routes/auth.routes');
const naissanceRoutes = require('./routes/naissance.routes');
const mariageRoutes = require('./routes/mariage.routes');
const decesRoutes = require('./routes/deces.routes');
const divorceRoutes = require('./routes/divorce.routes');
const officierRoutes = require('./routes/officier.routes');
const secretaireRoutes = require('./routes/secretaire.routes');
const sousCentreRoutes = require('./routes/sousCentre.routes');
const notificationRoutes = require('./routes/notification.routes');
const journalRoutes = require('./routes/journal.routes');
const lookupRoutes = require('./routes/lookup.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const soucheRoutes = require('./routes/souche.routes');

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/souche', express.static(path.join(__dirname, 'souche')));

app.get('/api/health', (req, res) => res.json({ success: true, message: 'API Gestion des Actes Civils opérationnelle.' }));

app.use('/api/auth', authRoutes);
app.use('/api/naissances', naissanceRoutes);
app.use('/api/mariages', mariageRoutes);
app.use('/api/deces', decesRoutes);
app.use('/api/divorces', divorceRoutes);
app.use('/api/officiers', officierRoutes);
app.use('/api/secretaires', secretaireRoutes);
app.use('/api/sous-centres', sousCentreRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/journal', journalRoutes);
app.use('/api/lookup', lookupRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/souche', soucheRoutes);

// Gestion des erreurs multer / générique
app.use((err, req, res, next) => {
  if (err) {
    console.error(err);
    return res.status(400).json({ success: false, message: err.message || 'Erreur serveur.' });
  }
  next();
});

app.use((req, res) => res.status(404).json({ success: false, message: 'Route API introuvable.' }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
  console.log(`🚀 Serveur API démarré sur http://localhost:${PORT}`);
  await testConnection();
  try {
    await ensureDefaultAdmin();
  } catch (err) {
    console.error('❌ Erreur lors de la vérification/création de l\'administrateur par défaut :', err.message);
  }
});
