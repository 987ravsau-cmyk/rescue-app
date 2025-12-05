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

// Get user's notification subscriptions
router.get('/subscriptions', requireAuth, async (req, res) => {
  try {
    const { rows } = await req.pool.query(
      'SELECT * FROM food_subscriptions WHERE organization_email = $1 ORDER BY created_at DESC',
      [req.user.email]
    );
    res.json({ subscriptions: rows });
  } catch (error) {
    console.error('Error fetching subscriptions:', error);
    res.status(500).json({ error: 'Failed to fetch subscriptions' });
  }
});

// Create a new notification subscription
router.post('/subscriptions', requireAuth, [
  body('food_category').optional().isString(),
  body('dietary_preference').optional().isString(),
  body('location_preference').optional().isString(),
  body('max_distance').optional().isInt({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { food_category, dietary_preference, location_preference, max_distance } = req.body;
    
    const { rows } = await req.pool.query(
      `INSERT INTO food_subscriptions 
       (organization_email, food_category, dietary_preference, location_preference, max_distance, is_active)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING *`,
      [req.user.email, food_category, dietary_preference, location_preference, max_distance]
    );
    
    res.status(201).json({ subscription: rows[0] });
  } catch (error) {
    console.error('Error creating subscription:', error);
    res.status(500).json({ error: 'Failed to create subscription' });
  }
});

// Update a notification subscription
router.put('/subscriptions/:id', requireAuth, [
  body('food_category').optional().isString(),
  body('dietary_preference').optional().isString(),
  body('location_preference').optional().isString(),
  body('max_distance').optional().isInt({ min: 1 }),
  body('is_active').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { food_category, dietary_preference, location_preference, max_distance, is_active } = req.body;
    
    // Verify ownership
    const checkResult = await req.pool.query(
      'SELECT * FROM food_subscriptions WHERE id = $1 AND organization_email = $2',
      [id, req.user.email]
    );
    
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Subscription not found' });
    }
    
    const updates = [];
    const values = [];
    let index = 1;
    
    if (food_category !== undefined) {
      updates.push(`food_category = $${index}`);
      values.push(food_category);
      index++;
    }
    
    if (dietary_preference !== undefined) {
      updates.push(`dietary_preference = $${index}`);
      values.push(dietary_preference);
      index++;
    }
    
    if (location_preference !== undefined) {
      updates.push(`location_preference = $${index}`);
      values.push(location_preference);
      index++;
    }
    
    if (max_distance !== undefined) {
      updates.push(`max_distance = $${index}`);
      values.push(max_distance);
      index++;
    }
    
    if (is_active !== undefined) {
      updates.push(`is_active = $${index}`);
      values.push(is_active);
      index++;
    }
    
    updates.push(`updated_at = NOW()`);
    values.push(id);
    values.push(req.user.email);
    
    const { rows } = await req.pool.query(
      `UPDATE food_subscriptions 
       SET ${updates.join(', ')}
       WHERE id = $${index} AND organization_email = $${index + 1}
       RETURNING *`,
      values
    );
    
    res.json({ subscription: rows[0] });
  } catch (error) {
    console.error('Error updating subscription:', error);
    res.status(500).json({ error: 'Failed to update subscription' });
  }
});

// Delete a notification subscription
router.delete('/subscriptions/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify ownership
    const checkResult = await req.pool.query(
      'SELECT * FROM food_subscriptions WHERE id = $1 AND organization_email = $2',
      [id, req.user.email]
    );
    
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Subscription not found' });
    }
    
    await req.pool.query(
      'DELETE FROM food_subscriptions WHERE id = $1 AND organization_email = $2',
      [id, req.user.email]
    );
    
    res.json({ message: 'Subscription deleted successfully' });
  } catch (error) {
    console.error('Error deleting subscription:', error);
    res.status(500).json({ error: 'Failed to delete subscription' });
  }
});

// Get user's delivery requests
router.get('/delivery-requests', requireAuth, async (req, res) => {
  try {
    let query, params;
    
    if (req.user.role === 'restaurant') {
      query = `SELECT dr.*, f.title as food_title, u.name as organization_name
               FROM delivery_requests dr
               JOIN foods f ON dr.food_id = f.id
               JOIN users u ON dr.organization_email = u.email
               WHERE dr.restaurant_email = $1
               ORDER BY dr.created_at DESC`;
      params = [req.user.email];
    } else if (req.user.role === 'organization') {
      query = `SELECT dr.*, f.title as food_title, u.name as restaurant_name
               FROM delivery_requests dr
               JOIN foods f ON dr.food_id = f.id
               JOIN users u ON dr.restaurant_email = u.email
               WHERE dr.organization_email = $1
               ORDER BY dr.created_at DESC`;
      params = [req.user.email];
    } else {
      // Volunteer
      query = `SELECT dr.*, f.title as food_title, ur.name as restaurant_name, uo.name as organization_name
               FROM delivery_requests dr
               JOIN foods f ON dr.food_id = f.id
               JOIN users ur ON dr.restaurant_email = ur.email
               JOIN users uo ON dr.organization_email = uo.email
               WHERE dr.volunteer_email = $1 OR dr.volunteer_email IS NULL
               ORDER BY dr.created_at DESC`;
      params = [req.user.email];
    }
    
    const { rows } = await req.pool.query(query, params);
    res.json({ delivery_requests: rows });
  } catch (error) {
    console.error('Error fetching delivery requests:', error);
    res.status(500).json({ error: 'Failed to fetch delivery requests' });
  }
});

// Create a new delivery request
router.post('/delivery-requests', requireAuth, [
  body('food_id').isInt(),
  body('pickup_location').isString(),
  body('delivery_location').isString(),
  body('notes').optional().isString()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { food_id, pickup_location, delivery_location, notes } = req.body;
    
    // Verify food exists and user has permission
    const foodResult = await req.pool.query(
      'SELECT * FROM foods WHERE id = $1 AND restaurant_email = $2',
      [food_id, req.user.email]
    );
    
    if (foodResult.rows.length === 0) {
      return res.status(404).json({ error: 'Food not found or access denied' });
    }
    
    const food = foodResult.rows[0];
    
    // Get organization email from the food claim
    if (!food.claimed_by) {
      return res.status(400).json({ error: 'Food must be claimed before requesting delivery' });
    }
    
    const { rows } = await req.pool.query(
      `INSERT INTO delivery_requests 
       (food_id, restaurant_email, organization_email, pickup_location, delivery_location, notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [food_id, req.user.email, food.claimed_by, pickup_location, delivery_location, notes]
    );
    
    res.status(201).json({ delivery_request: rows[0] });
  } catch (error) {
    console.error('Error creating delivery request:', error);
    res.status(500).json({ error: 'Failed to create delivery request' });
  }
});

// Update delivery request status
router.put('/delivery-requests/:id/status', requireAuth, [
  body('status').isIn(['pending', 'accepted', 'picked_up', 'delivered', 'cancelled']),
  body('estimated_pickup_time').optional().isISO8601(),
  body('estimated_delivery_time').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { status, estimated_pickup_time, estimated_delivery_time } = req.body;
    
    // Verify access
    let checkQuery, checkParams;
    if (req.user.role === 'volunteer') {
      checkQuery = 'SELECT * FROM delivery_requests WHERE id = $1 AND (volunteer_email = $2 OR volunteer_email IS NULL)';
      checkParams = [id, req.user.email];
    } else {
      checkQuery = 'SELECT * FROM delivery_requests WHERE id = $1 AND (restaurant_email = $2 OR organization_email = $2)';
      checkParams = [id, req.user.email];
    }
    
    const checkResult = await req.pool.query(checkQuery, checkParams);
    
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Delivery request not found or access denied' });
    }
    
    const deliveryRequest = checkResult.rows[0];
    
    // Update status
    const updates = [];
    const values = [];
    let index = 1;
    
    updates.push(`status = $${index}`);
    values.push(status);
    index++;
    
    if (estimated_pickup_time !== undefined) {
      updates.push(`estimated_pickup_time = $${index}`);
      values.push(estimated_pickup_time);
      index++;
    }
    
    if (estimated_delivery_time !== undefined) {
      updates.push(`estimated_delivery_time = $${index}`);
      values.push(estimated_delivery_time);
      index++;
    }
    
    // Handle special status updates
    if (status === 'accepted' && req.user.role === 'volunteer') {
      updates.push(`volunteer_email = $${index}`);
      values.push(req.user.email);
      index++;
      
      updates.push(`estimated_pickup_time = COALESCE(estimated_pickup_time, NOW() + INTERVAL '1 hour')`);
      updates.push(`estimated_delivery_time = COALESCE(estimated_delivery_time, NOW() + INTERVAL '2 hours')`);
    } else if (status === 'picked_up') {
      updates.push(`actual_pickup_time = $${index}`);
      values.push(new Date().toISOString());
      index++;
    } else if (status === 'delivered') {
      updates.push(`actual_delivery_time = $${index}`);
      values.push(new Date().toISOString());
      index++;
    }
    
    updates.push(`updated_at = NOW()`);
    values.push(id);
    
    const { rows } = await req.pool.query(
      `UPDATE delivery_requests 
       SET ${updates.join(', ')}
       WHERE id = $${index}
       RETURNING *`,
      values
    );
    
    res.json({ delivery_request: rows[0] });
  } catch (error) {
    console.error('Error updating delivery request status:', error);
    res.status(500).json({ error: 'Failed to update delivery request status' });
  }
});

export default router;