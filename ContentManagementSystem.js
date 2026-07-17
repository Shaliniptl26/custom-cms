import express from 'express';
import bodyParser from 'body-parser';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Initialize SQLite Database
const db = new sqlite3.Database('./cms_database.db', (err) => {
  if (err) {
    console.error("Database connection error:", err.message);
  } else {
    console.log("Connected to SQLite database.");
  }
});

// Setup Tables
db.serialize(() => {
  // Store the page layouts configured via Drag-and-Drop
  db.run(`
    CREATE TABLE IF NOT EXISTS layouts (
      id TEXT PRIMARY KEY,
      structure TEXT NOT NULL
    )
  `);

  // Store Rich Text Blog Posts
  db.run(`
    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
});

app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// API: Get current website layout structure
app.get('/api/layout', (req, res) => {
  db.get("SELECT structure FROM layouts WHERE id = 'main_site'", (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ structure: row ? JSON.parse(row.structure) : [] });
  });
});

// API: Save website layout structure (Drag-and-Drop)
app.post('/api/layout', (req, res) => {
  const { structure } = req.body;
  const dbStructure = JSON.stringify(structure);
  db.run(
    "INSERT INTO layouts (id, structure) VALUES ('main_site', ?) ON CONFLICT(id) DO UPDATE SET structure = ?",
    [dbStructure, dbStructure],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: "Layout saved successfully!" });
    }
  );
});

// API: Get all blog posts
app.get('/api/posts', (req, res) => {
  db.all("SELECT * FROM posts ORDER BY created_at DESC", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// API: Publish a new blog post
app.post('/api/posts', (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: "Title and content are required." });
  }
  db.run(
    "INSERT INTO posts (title, content) VALUES (?, ?)",
    [title, content],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: "Post published!", postId: this.lastID });
    }
  );
});

// Serve the public live blog
app.get('/live', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'live.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`\n==================================================`);
  console.log(`🚀 CMS is actively running!`);
  console.log(`👉 ADMIN BUILDER:  http://localhost:${PORT}`);
  console.log(`👉 PUBLIC LIVE SITE: http://localhost:${PORT}/live`);
  console.log(`==================================================\n`);
});