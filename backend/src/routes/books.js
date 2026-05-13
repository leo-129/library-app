
const express = require('express');
const router = express.Router();
const { pool } = require('../db');

// get
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query, params;

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      query = `
        SELECT * FROM books
        WHERE title ILIKE $1 OR author ILIKE $1 OR genre ILIKE $1
        ORDER BY created_at DESC
      `;
      params = [term];
    } else {
      query = `SELECT * FROM books ORDER BY created_at DESC`;
      params = [];
    }

    const result = await pool.query(query, params);
    res.json({ success: true, count: result.rows.length, data: result.rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// get single book
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM books WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Book not found' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// post-create the book
router.post('/', async (req, res) => {
  try {
    const { title, author, genre, isbn, year, description, available } = req.body;

    if (!title || !author) {
      return res.status(400).json({ success: false, error: 'Title and author are required' });
    }

    const result = await pool.query(
      `INSERT INTO books (title, author, genre, isbn, year, description, available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [title, author, genre || null, isbn || null, year || null, description || null, available !== undefined ? available : true]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      // Unique violation (ISBN)
      return res.status(409).json({ success: false, error: 'A book with this ISBN already exists' });
    }
    res.status(500).json({ success: false, error: err.message });
  }
});

// put update book
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, author, genre, isbn, year, description, available } = req.body;

    const result = await pool.query(
      `UPDATE books
       SET title = COALESCE($1, title),
           author = COALESCE($2, author),
           genre = COALESCE($3, genre),
           isbn = COALESCE($4, isbn),
           year = COALESCE($5, year),
           description = COALESCE($6, description),
           available = COALESCE($7, available),
           updated_at = NOW()
       WHERE id = $8
       RETURNING *`,
      [title, author, genre, isbn, year, description, available, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Book not found' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

//delete book
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM books WHERE id = $1 RETURNING id, title', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Book not found' });
    }

    res.json({ success: true, message: `Book "${result.rows[0].title}" deleted`, id: result.rows[0].id });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
