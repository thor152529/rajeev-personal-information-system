const { Client } = require('pg');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createClient() {
  if (typeof module.exports._clientFactory === 'function') {
    return module.exports._clientFactory();
  }
  return new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false }
  });
}

function normalizeFields(body = {}) {
  return {
    fullName: typeof body.fullName === 'string' ? body.fullName.trim() : '',
    email: typeof body.email === 'string' ? body.email.trim().toLowerCase() : '',
    phone: typeof body.phone === 'string' ? body.phone.trim() : '',
    occupation: typeof body.occupation === 'string' ? body.occupation.trim() : ''
  };
}

function validateProfileFields({ fullName, email, phone, occupation }) {
  if (!fullName || !email || !phone || !occupation) {
    return 'All fields (fullName, email, phone, occupation) are required.';
  }
  if (!EMAIL_RE.test(email)) {
    return 'Invalid email address format.';
  }
  if (phone.length < 7 || phone.length > 15) {
    return 'Phone number must be between 7 and 15 characters.';
  }
  return null;
}

async function handler(req, res) {
  if (!process.env.DATABASE_URL && typeof module.exports._clientFactory !== 'function') {
    return res.status(500).json({
      error: 'DATABASE_URL environment variable is not configured.'
    });
  }

  const client = createClient();

  try {
    await client.connect();

    if (req.method === 'GET') {
      const result = await client.query(
        'SELECT * FROM profiles ORDER BY id DESC;'
      );
      return res.status(200).json(result.rows);
    }

    if (req.method === 'POST') {
      const fields = normalizeFields(req.body || {});
      const validationError = validateProfileFields(fields);
      if (validationError) {
        return res.status(400).json({ error: validationError });
      }

      const result = await client.query(
        `INSERT INTO profiles
         (full_name, email, phone, occupation)
         VALUES ($1, $2, $3, $4)
         RETURNING *;`,
        [fields.fullName, fields.email, fields.phone, fields.occupation]
      );

      return res.status(201).json(result.rows[0]);
    }

    if (req.method === 'PUT') {
      const rawId = req.body && req.body.id;
      const id = Number(rawId);
      const fields = normalizeFields(req.body || {});
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Valid numeric profile ID is required.' });
      }
      const validationError = validateProfileFields(fields);
      if (validationError) {
        return res.status(400).json({ error: validationError });
      }

      const result = await client.query(
        `UPDATE profiles
         SET full_name = $1,
             email = $2,
             phone = $3,
             occupation = $4
         WHERE id = $5
         RETURNING *;`,
        [fields.fullName, fields.email, fields.phone, fields.occupation, id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          error: 'Profile not found.'
        });
      }

      return res.status(200).json(result.rows[0]);
    }

    if (req.method === 'DELETE') {
      const rawId = req.query && req.query.id;
      const id = Number(rawId);

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          error: 'Valid numeric profile ID is required.'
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
    if (error && error.code === '23505') {
      return res.status(409).json({
        error: 'A profile with this email already exists.'
      });
    }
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
}

module.exports = handler;
module.exports._clientFactory = null;
