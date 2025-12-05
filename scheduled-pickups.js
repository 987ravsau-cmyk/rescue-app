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

// Get user's scheduled pickups
router.get('/', requireAuth, async (req, res) => {
  try {
    let query, params;
    
    if (req.user.role === 'restaurant') {
      query = `SELECT sp.*, u.name as organization_name
               FROM pickup_schedules sp
               JOIN users u ON sp.organization_email = u.email
               WHERE sp.restaurant_email = $1
               ORDER BY sp.next_pickup_date ASC, sp.pickup_time ASC`;
      params = [req.user.email];
    } else if (req.user.role === 'organization') {
      query = `SELECT sp.*, u.name as restaurant_name
               FROM pickup_schedules sp
               JOIN users u ON sp.restaurant_email = u.email
               WHERE sp.organization_email = $1
               ORDER BY sp.next_pickup_date ASC, sp.pickup_time ASC`;
      params = [req.user.email];
    } else {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    const { rows } = await req.pool.query(query, params);
    res.json({ scheduled_pickups: rows });
  } catch (error) {
    console.error('Error fetching scheduled pickups:', error);
    res.status(500).json({ error: 'Failed to fetch scheduled pickups' });
  }
});

// Create a new scheduled pickup
router.post('/', requireAuth, [
  body('restaurant_email').isEmail(),
  body('day_of_week').isInt({ min: 0, max: 6 }),
  body('pickup_time').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  body('frequency').optional().isIn(['daily', 'weekly', 'biweekly', 'monthly'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { restaurant_email, day_of_week, pickup_time, frequency = 'weekly' } = req.body;
    
    // Verify that the user is the organization creating the schedule
    if (req.user.role !== 'organization') {
      return res.status(403).json({ error: 'Only organizations can create pickup schedules' });
    }
    
    // Calculate next pickup date
    const today = new Date();
    const nextPickupDate = new Date();
    
    // Find the next occurrence of the specified day
    const currentDay = today.getDay();
    const daysUntilNext = (day_of_week - currentDay + 7) % 7;
    nextPickupDate.setDate(today.getDate() + daysUntilNext);
    
    const { rows } = await req.pool.query(
      `INSERT INTO pickup_schedules 
       (organization_email, restaurant_email, day_of_week, pickup_time, frequency, next_pickup_date)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [req.user.email, restaurant_email, day_of_week, pickup_time, frequency, nextPickupDate]
    );
    
    res.status(201).json({ scheduled_pickup: rows[0] });
  } catch (error) {
    console.error('Error creating scheduled pickup:', error);
    res.status(500).json({ error: 'Failed to create scheduled pickup' });
  }
});

// Update a scheduled pickup
router.put('/:id', requireAuth, [
  body('day_of_week').optional().isInt({ min: 0, max: 6 }),
  body('pickup_time').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  body('frequency').optional().isIn(['daily', 'weekly', 'biweekly', 'monthly']),
  body('is_active').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { day_of_week, pickup_time, frequency, is_active } = req.body;
    
    // Verify ownership
    const checkResult = await req.pool.query(
      'SELECT * FROM pickup_schedules WHERE id = $1 AND (organization_email = $2 OR restaurant_email = $2)',
      [id, req.user.email]
    );
    
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Scheduled pickup not found or access denied' });
    }
    
    const updates = [];
    const values = [];
    let index = 1;
    
    if (day_of_week !== undefined) {
      updates.push(`day_of_week = $${index}`);
      values.push(day_of_week);
      index++;
    }
    
    if (pickup_time !== undefined) {
      updates.push(`pickup_time = $${index}`);
      values.push(pickup_time);
      index++;
    }
    
    if (frequency !== undefined) {
      updates.push(`frequency = $${index}`);
      values.push(frequency);
      index++;
    }
    
    if (is_active !== undefined) {
      updates.push(`is_active = $${index}`);
      values.push(is_active);
      index++;
    }
    
    updates.push(`updated_at = NOW()`);
    values.push(id);
    
    const { rows } = await req.pool.query(
      `UPDATE pickup_schedules 
       SET ${updates.join(', ')}
       WHERE id = $${index}
       RETURNING *`,
      values
    );
    
    res.json({ scheduled_pickup: rows[0] });
  } catch (error) {
    console.error('Error updating scheduled pickup:', error);
    res.status(500).json({ error: 'Failed to update scheduled pickup' });
  }
});

// Delete a scheduled pickup
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify ownership
    const checkResult = await req.pool.query(
      'SELECT * FROM pickup_schedules WHERE id = $1 AND (organization_email = $2 OR restaurant_email = $2)',
      [id, req.user.email]
    );
    
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Scheduled pickup not found or access denied' });
    }
    
    await req.pool.query('DELETE FROM pickup_schedules WHERE id = $1', [id]);
    
    res.json({ message: 'Scheduled pickup deleted successfully' });
  } catch (error) {
    console.error('Error deleting scheduled pickup:', error);
    res.status(500).json({ error: 'Failed to delete scheduled pickup' });
  }
});

// Get available pickup times for a restaurant
router.get('/available-times/:restaurant_email', requireAuth, async (req, res) => {
  try {
    const { restaurant_email } = req.params;
    
    // Verify that the user is an organization
    if (req.user.role !== 'organization') {
      return res.status(403).json({ error: 'Only organizations can view pickup times' });
    }
    
    const { rows } = await req.pool.query(
      `SELECT * FROM pickup_schedules 
       WHERE restaurant_email = $1 AND is_active = true
       ORDER BY day_of_week, pickup_time`,
      [restaurant_email]
    );
    
    res.json({ available_pickup_times: rows });
  } catch (error) {
    console.error('Error fetching available pickup times:', error);
    res.status(500).json({ error: 'Failed to fetch available pickup times' });
  }
});

export default router;