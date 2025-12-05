import express from 'express';
import { body, validationResult } from 'express-validator';

const router = express.Router();

// Middleware to ensure user is authenticated and is a restaurant
function requireRestaurantAuth(req, res, next) {
  if (!req.user || req.user.role !== 'restaurant') {
    return res.status(401).json({ error: 'Authentication required. Only restaurants can manage inventory.' });
  }
  next();
}

// Get restaurant's inventory items
router.get('/items', requireRestaurantAuth, async (req, res) => {
  try {
    const { rows } = await req.pool.query(
      `SELECT * FROM inventory_items 
       WHERE restaurant_email = $1 
       ORDER BY expiration_date ASC, created_at DESC`,
      [req.user.email]
    );
    
    res.json({ items: rows });
  } catch (error) {
    console.error('Error fetching inventory items:', error);
    res.status(500).json({ error: 'Failed to fetch inventory items' });
  }
});

// Add a new inventory item
router.post('/items', requireRestaurantAuth, [
  body('item_name').isLength({ min: 1, max: 100 }),
  body('category').optional().isString(),
  body('quantity').isInt({ min: 0 }),
  body('unit').optional().isString(),
  body('expiration_date').optional().isISO8601(),
  body('is_donation_candidate').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { item_name, category, quantity, unit, expiration_date, is_donation_candidate } = req.body;
    
    const { rows } = await req.pool.query(
      `INSERT INTO inventory_items 
       (restaurant_email, item_name, category, quantity, unit, expiration_date, is_donation_candidate)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [req.user.email, item_name, category, quantity, unit, expiration_date, is_donation_candidate]
    );
    
    res.status(201).json({ item: rows[0] });
  } catch (error) {
    console.error('Error adding inventory item:', error);
    res.status(500).json({ error: 'Failed to add inventory item' });
  }
});

// Update an inventory item
router.put('/items/:id', requireRestaurantAuth, [
  body('item_name').optional().isLength({ min: 1, max: 100 }),
  body('category').optional().isString(),
  body('quantity').optional().isInt({ min: 0 }),
  body('unit').optional().isString(),
  body('expiration_date').optional().isISO8601(),
  body('is_donation_candidate').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { item_name, category, quantity, unit, expiration_date, is_donation_candidate } = req.body;
    
    // Verify ownership
    const checkResult = await req.pool.query(
      'SELECT * FROM inventory_items WHERE id = $1 AND restaurant_email = $2',
      [id, req.user.email]
    );
    
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Inventory item not found' });
    }
    
    const updates = [];
    const values = [];
    let index = 1;
    
    if (item_name !== undefined) {
      updates.push(`item_name = $${index}`);
      values.push(item_name);
      index++;
    }
    
    if (category !== undefined) {
      updates.push(`category = $${index}`);
      values.push(category);
      index++;
    }
    
    if (quantity !== undefined) {
      updates.push(`quantity = $${index}`);
      values.push(quantity);
      index++;
    }
    
    if (unit !== undefined) {
      updates.push(`unit = $${index}`);
      values.push(unit);
      index++;
    }
    
    if (expiration_date !== undefined) {
      updates.push(`expiration_date = $${index}`);
      values.push(expiration_date);
      index++;
    }
    
    if (is_donation_candidate !== undefined) {
      updates.push(`is_donation_candidate = $${index}`);
      values.push(is_donation_candidate);
      index++;
    }
    
    updates.push(`last_updated = NOW()`);
    values.push(id);
    values.push(req.user.email);
    
    const { rows } = await req.pool.query(
      `UPDATE inventory_items 
       SET ${updates.join(', ')}
       WHERE id = $${index} AND restaurant_email = $${index + 1}
       RETURNING *`,
      values
    );
    
    res.json({ item: rows[0] });
  } catch (error) {
    console.error('Error updating inventory item:', error);
    res.status(500).json({ error: 'Failed to update inventory item' });
  }
});

// Delete an inventory item
router.delete('/items/:id', requireRestaurantAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify ownership
    const checkResult = await req.pool.query(
      'SELECT * FROM inventory_items WHERE id = $1 AND restaurant_email = $2',
      [id, req.user.email]
    );
    
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Inventory item not found' });
    }
    
    await req.pool.query(
      'DELETE FROM inventory_items WHERE id = $1 AND restaurant_email = $2',
      [id, req.user.email]
    );
    
    res.json({ message: 'Inventory item deleted successfully' });
  } catch (error) {
    console.error('Error deleting inventory item:', error);
    res.status(500).json({ error: 'Failed to delete inventory item' });
  }
});

// Get potential donation candidates (items expiring soon)
router.get('/donation-candidates', requireRestaurantAuth, async (req, res) => {
  try {
    const { rows } = await req.pool.query(
      `SELECT * FROM inventory_items 
       WHERE restaurant_email = $1 
       AND is_donation_candidate = true
       AND expiration_date IS NOT NULL
       AND expiration_date <= NOW() + INTERVAL '3 days'
       AND quantity > 0
       ORDER BY expiration_date ASC`,
      [req.user.email]
    );
    
    res.json({ candidates: rows });
  } catch (error) {
    console.error('Error fetching donation candidates:', error);
    res.status(500).json({ error: 'Failed to fetch donation candidates' });
  }
});

// Get inventory statistics
router.get('/stats', requireRestaurantAuth, async (req, res) => {
  try {
    // Get total items count
    const totalResult = await req.pool.query(
      'SELECT COUNT(*) as total_items FROM inventory_items WHERE restaurant_email = $1',
      [req.user.email]
    );
    
    // Get items by category
    const categoryResult = await req.pool.query(
      `SELECT category, COUNT(*) as count, SUM(quantity) as total_quantity
       FROM inventory_items 
       WHERE restaurant_email = $1 AND category IS NOT NULL
       GROUP BY category
       ORDER BY count DESC`,
      [req.user.email]
    );
    
    // Get expiring items
    const expiringResult = await req.pool.query(
      `SELECT COUNT(*) as expiring_soon
       FROM inventory_items 
       WHERE restaurant_email = $1 
       AND expiration_date IS NOT NULL
       AND expiration_date <= NOW() + INTERVAL '3 days'`,
      [req.user.email]
    );
    
    // Get donation candidates
    const donationResult = await req.pool.query(
      `SELECT COUNT(*) as donation_candidates
       FROM inventory_items 
       WHERE restaurant_email = $1 
       AND is_donation_candidate = true`,
      [req.user.email]
    );
    
    res.json({
      total_items: parseInt(totalResult.rows[0].total_items),
      items_by_category: categoryResult.rows,
      expiring_soon: parseInt(expiringResult.rows[0].expiring_soon),
      donation_candidates: parseInt(donationResult.rows[0].donation_candidates)
    });
  } catch (error) {
    console.error('Error fetching inventory stats:', error);
    res.status(500).json({ error: 'Failed to fetch inventory stats' });
  }
});

export default router;