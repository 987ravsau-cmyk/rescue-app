import express from 'express';
import { body, validationResult } from 'express-validator';

const router = express.Router();

// Middleware to ensure user is authenticated
function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
}

// Get forum topics with pagination
router.get('/topics', requireAuth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    
    const { rows } = await req.pool.query(
      `SELECT ft.*, u.name as author_name, u.role as author_role,
              (SELECT COUNT(*) FROM forum_replies fr WHERE fr.topic_id = ft.id) as reply_count
       FROM forum_topics ft
       JOIN users u ON ft.author_email = u.email
       ORDER BY ft.is_pinned DESC, ft.last_reply_at DESC, ft.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    
    // Get total count for pagination
    const countResult = await req.pool.query('SELECT COUNT(*) FROM forum_topics');
    const total = parseInt(countResult.rows[0].count);
    
    res.json({
      topics: rows,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching forum topics:', error);
    res.status(500).json({ error: 'Failed to fetch forum topics' });
  }
});

// Get a specific topic with replies
router.get('/topics/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get topic
    const topicResult = await req.pool.query(
      `SELECT ft.*, u.name as author_name, u.role as author_role
       FROM forum_topics ft
       JOIN users u ON ft.author_email = u.email
       WHERE ft.id = $1`,
      [id]
    );
    
    if (topicResult.rows.length === 0) {
      return res.status(404).json({ error: 'Topic not found' });
    }
    
    const topic = topicResult.rows[0];
    
    // Get replies
    const repliesResult = await req.pool.query(
      `SELECT fr.*, u.name as author_name, u.role as author_role
       FROM forum_replies fr
       JOIN users u ON fr.author_email = u.email
       WHERE fr.topic_id = $1
       ORDER BY fr.created_at ASC`,
      [id]
    );
    
    // Update view count
    await req.pool.query(
      'UPDATE forum_topics SET view_count = view_count + 1 WHERE id = $1',
      [id]
    );
    
    res.json({
      topic,
      replies: repliesResult.rows
    });
  } catch (error) {
    console.error('Error fetching forum topic:', error);
    res.status(500).json({ error: 'Failed to fetch forum topic' });
  }
});

// Create a new forum topic
router.post('/topics', requireAuth, [
  body('title').isLength({ min: 5, max: 200 }),
  body('content').isLength({ min: 10 }),
  body('category').optional().isString()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { title, content, category } = req.body;
    
    const { rows } = await req.pool.query(
      `INSERT INTO forum_topics 
       (title, content, author_email, category, last_reply_at)
       VALUES ($1, $2, $3, $4, NOW())
       RETURNING *`,
      [title, content, req.user.email, category]
    );
    
    res.status(201).json({ topic: rows[0] });
  } catch (error) {
    console.error('Error creating forum topic:', error);
    res.status(500).json({ error: 'Failed to create forum topic' });
  }
});

// Create a reply to a topic
router.post('/topics/:id/replies', requireAuth, [
  body('content').isLength({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { content } = req.body;
    
    // Verify topic exists
    const topicResult = await req.pool.query(
      'SELECT * FROM forum_topics WHERE id = $1',
      [id]
    );
    
    if (topicResult.rows.length === 0) {
      return res.status(404).json({ error: 'Topic not found' });
    }
    
    // Create reply
    const { rows } = await req.pool.query(
      `INSERT INTO forum_replies 
       (topic_id, content, author_email)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [id, content, req.user.email]
    );
    
    // Update topic's last reply time and reply count
    await req.pool.query(
      `UPDATE forum_topics 
       SET last_reply_at = NOW(), reply_count = reply_count + 1
       WHERE id = $1`,
      [id]
    );
    
    res.status(201).json({ reply: rows[0] });
  } catch (error) {
    console.error('Error creating forum reply:', error);
    res.status(500).json({ error: 'Failed to create forum reply' });
  }
});

// Update a forum topic (only author can edit)
router.put('/topics/:id', requireAuth, [
  body('title').optional().isLength({ min: 5, max: 200 }),
  body('content').optional().isLength({ min: 10 }),
  body('category').optional().isString()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { title, content, category } = req.body;
    
    // Verify ownership
    const checkResult = await req.pool.query(
      'SELECT * FROM forum_topics WHERE id = $1 AND author_email = $2',
      [id, req.user.email]
    );
    
    if (checkResult.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const updates = [];
    const values = [];
    let index = 1;
    
    if (title !== undefined) {
      updates.push(`title = $${index}`);
      values.push(title);
      index++;
    }
    
    if (content !== undefined) {
      updates.push(`content = $${index}`);
      values.push(content);
      index++;
    }
    
    if (category !== undefined) {
      updates.push(`category = $${index}`);
      values.push(category);
      index++;
    }
    
    updates.push(`updated_at = NOW()`);
    values.push(id);
    
    const { rows } = await req.pool.query(
      `UPDATE forum_topics 
       SET ${updates.join(', ')}
       WHERE id = $${index}
       RETURNING *`,
      values
    );
    
    res.json({ topic: rows[0] });
  } catch (error) {
    console.error('Error updating forum topic:', error);
    res.status(500).json({ error: 'Failed to update forum topic' });
  }
});

// Delete a forum topic (only author can delete)
router.delete('/topics/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify ownership
    const checkResult = await req.pool.query(
      'SELECT * FROM forum_topics WHERE id = $1 AND author_email = $2',
      [id, req.user.email]
    );
    
    if (checkResult.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Delete topic (replies will be deleted automatically due to CASCADE)
    await req.pool.query('DELETE FROM forum_topics WHERE id = $1', [id]);
    
    res.json({ message: 'Topic deleted successfully' });
  } catch (error) {
    console.error('Error deleting forum topic:', error);
    res.status(500).json({ error: 'Failed to delete forum topic' });
  }
});

// Mark a reply as solution (only topic author can do this)
router.post('/replies/:id/solution', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify reply exists and user is topic author
    const replyResult = await req.pool.query(
      `SELECT fr.*, ft.author_email as topic_author_email
       FROM forum_replies fr
       JOIN forum_topics ft ON fr.topic_id = ft.id
       WHERE fr.id = $1`,
      [id]
    );
    
    if (replyResult.rows.length === 0) {
      return res.status(404).json({ error: 'Reply not found' });
    }
    
    const reply = replyResult.rows[0];
    
    if (reply.topic_author_email !== req.user.email) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Mark reply as solution
    await req.pool.query(
      'UPDATE forum_replies SET is_solution = true WHERE id = $1',
      [id]
    );
    
    res.json({ message: 'Reply marked as solution' });
  } catch (error) {
    console.error('Error marking reply as solution:', error);
    res.status(500).json({ error: 'Failed to mark reply as solution' });
  }
});

export default router;