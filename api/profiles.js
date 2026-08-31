const { Client } = require('pg');

module.exports = async function handler(req, res) {
  if (!process.env.DATABASE_URL) {
    return res.status(500).json({
      error: 'DATABASE_URL environment variable is not configured.'
    });
  }

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();

    if (req.method === 'GET') {
      const result = await client.query(
        'SELECT * FROM profiles ORDER BY id DESC;'
      );
      return res.status(200).json(result.rows);
    }

    if (req.method === 'POST') {
      const { fullName, email, phone, occupation } = req.body || {};

      if (!fullName || !email || !phone || !occupation) {
        return res.status(400).json({
          error: 'All fields are required.'
        });
      }

      const result = await client.query(
        `INSERT INTO profiles
         (full_name, email, phone, occupation)
         VALUES ($1, $2, $3, $4)
         RETURNING *;`,
        [fullName, email, phone, occupation]
      );

      return res.status(201).json(result.rows[0]);
    }

    if (req.method === 'PUT') {
      const { id, fullName, email, phone, occupation } = req.body || {};

      if (!id || !fullName || !email || !phone || !occupation) {
        return res.status(400).json({
          error: 'ID and all profile fields are required.'
        });
      }

      const result = await client.query(
        `UPDATE profiles
         SET full_name = $1,
             email = $2,
             phone = $3,
             occupation = $4
         WHERE id = $5
         RETURNING *;`,
        [fullName, email, phone, occupation, id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          error: 'Profile not found.'
        });
      }

      return res.status(200).json(result.rows[0]);
    }

    if (req.method === 'DELETE') {
      const { id } = req.query || {};

      if (!id) {
        return res.status(400).json({
          error: 'Profile ID is required.'
        });
      }

      const result = await client.query(
        'DELETE FROM profiles WHERE id = $1 RETURNING id;',
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          error: 'Profile not found.'
        });
      }

      return res.status(200).json({
        message: 'Record deleted successfully.'
      });
    }

    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return res.status(405).json({
      error: 'Method not allowed.'
    });
  } catch (error) {
    console.error('Database error:', error);

    return res.status(500).json({
      error: 'Database operation failed.',
      details: error.message
    });
  } finally {
    try {
      await client.end();
    } catch (_) {}
  }
};
