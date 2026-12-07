const express = require('express');
const path = require('path');
const fs = require('fs');
const pool = require('./db/pool');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || '86265';

app.use(express.json({ limit: '25mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Initialise la table automatiquement au démarrage si DATABASE_URL est présent
async function initDb() {
  if (!process.env.DATABASE_URL) return;
  const schemaPath = path.join(__dirname, 'db', 'schema.sql');
  if (fs.existsSync(schemaPath)) {
    const sql = fs.readFileSync(schemaPath, 'utf8');
    await pool.query(sql);
  }
}

function checkAdmin(req, res, next) {
  const pin = req.headers['x-admin-pin'];
  if (pin !== ADMIN_PIN) {
    return res.status(401).json({ error: 'Code administrateur invalide.' });
  }
  next();
}

// Récupérer tous les éléments + statistiques
app.get('/api/portfolio', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, category, title, subtitle, url_or_data, file_name, created_at FROM portfolio_items ORDER BY id DESC'
    );
    const stats = {
      diplomas: rows.filter(r => r.category === 'diploma').length,
      certificates: rows.filter(r => r.category === 'certificate').length,
      projects: rows.filter(r => r.category === 'project').length,
      photos: rows.filter(r => r.category === 'photo').length,
      total: rows.length
    };
    res.json({ items: rows, stats });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur de connexion à la base Neon.' });
  }
});

// Vérifier le mot de passe admin (86265)
app.post('/api/admin/login', (req, res) => {
  const { pin } = req.body;
  if (pin === ADMIN_PIN) {
    return res.json({ ok: true });
  }
  return res.status(401).json({ error: 'Mot de passe incorrect.' });
});

// Ajouter un diplôme, certificat (fichier/dossier), lien d'app ou photo
app.post('/api/admin/items', checkAdmin, async (req, res) => {
  try {
    const { category, title, subtitle, url_or_data, file_name } = req.body;
    const allowed = ['diploma', 'certificate', 'project', 'photo'];
    if (!allowed.includes(category) || !title || !url_or_data) {
      return res.status(400).json({ error: 'Champs requis manquants.' });
    }
    const { rows } = await pool.query(
      `INSERT INTO portfolio_items (category, title, subtitle, url_or_data, file_name)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [category, title.trim(), (subtitle || '').trim(), url_or_data.trim(), file_name || null]
    );
    res.status(201).json({ item: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Impossible d’enregistrer dans Neon.' });
  }
});

// Supprimer un élément
app.delete('/api/admin/items/:id', checkAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await pool.query('DELETE FROM portfolio_items WHERE id = $1', [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la suppression.' });
  }
});

initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`Serveur KALLIBE lancé sur http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Erreur init DB:', err);
  app.listen(PORT, () => {
    console.log(`Serveur KALLIBE lancé (mode sans DB) sur http://localhost:${PORT}`);
  });
});
