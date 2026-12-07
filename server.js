const express = require('express');
const path = require('path');
const pool = require('./db/pool');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASS = process.env.ADMIN_PASS || process.env.ADMIN_PIN || '86265';

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const CREATE_TABLES_SQL = `
  CREATE TABLE IF NOT EXISTS portfolio_items (
    id SERIAL PRIMARY KEY,
    category VARCHAR(30) NOT NULL,
    title VARCHAR(180) NOT NULL,
    subtitle VARCHAR(180),
    url_or_data TEXT NOT NULL,
    file_name VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS contact_messages (
    id SERIAL PRIMARY KEY,
    sender_name VARCHAR(140) NOT NULL,
    sender_email VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`;

let dbReady = false;
async function ensureTables() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL est manquant dans les variables Vercel.');
  }
  if (!dbReady) {
    await pool.query(CREATE_TABLES_SQL);
    dbReady = true;
  }
}

function checkAdmin(req, res, next) {
  const pass = req.headers['x-admin-pin'] || req.headers['x-admin-pass'];
  if (pass !== ADMIN_PASS) {
    return res.status(401).json({ error: 'Mot de passe administrateur invalide.' });
  }
  next();
}

app.get('/api/portfolio', async (req, res) => {
  try {
    await ensureTables();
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
    console.error('GET /api/portfolio error:', err);
    res.status(500).json({ error: 'Erreur Neon : ' + err.message });
  }
});

app.post('/api/admin/login', (req, res) => {
  const pass = req.body.pin || req.body.password;
  if (pass === ADMIN_PASS) {
    return res.json({ ok: true });
  }
  return res.status(401).json({ error: 'Mot de passe incorrect.' });
});

app.post('/api/admin/items', checkAdmin, async (req, res) => {
  try {
    await ensureTables();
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
    console.error('POST /api/admin/items error:', err);
    res.status(500).json({ error: 'Erreur Neon : ' + err.message });
  }
});

app.delete('/api/admin/items/:id', checkAdmin, async (req, res) => {
  try {
    await ensureTables();
    const id = Number(req.params.id);
    await pool.query('DELETE FROM portfolio_items WHERE id = $1', [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur suppression : ' + err.message });
  }
});

app.post('/api/contact', async (req, res) => {
  try {
    await ensureTables();
    const { name, email, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Tous les champs sont requis.' });
    }
    await pool.query(
      'INSERT INTO contact_messages (sender_name, sender_email, message) VALUES ($1, $2, $3)',
      [name.trim(), email.trim(), message.trim()]
    );
    res.status(201).json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur message : ' + err.message });
  }
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Serveur KALLIBE lancé sur http://localhost:${PORT}`);
  });
}

module.exports = app;