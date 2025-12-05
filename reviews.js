import express from 'express';
import { authenticateToken } from '../src/middleware/auth.js';

const router = express.Router();

// Add a review for a food item
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { foodId, rating, comment } = req.body;
    const reviewerEmail = req.user.email;
    
    // Validate input
    if (!foodId || !rating || rating < 1 || rating > 5) {
      return res.status(400).json({ 
        ok: false, 
        error: 'Food ID and rating (1-5) are required' 
      });
    }
    
    // Check if the user claimed this food item
    const claimCheck = await req.pool.query(
      'SELECT id FROM foods WHERE id = $1 AND claimed_by = $2',
      [foodId, reviewerEmail]
    );
    
    if (claimCheck.rows.length === 0) {
      return res.status(403).json({ 
        ok: false, 
        error: 'You can only review food items you have claimed' 
      });
    }
    
    // Insert or update review with actual database columns
    const result = await req.pool.query(
      `INSERT INTO reviews (food_id, reviewer_email, rating, review)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (food_id, reviewer_email) 
       DO UPDATE SET rating = $3, review = $4, created_at = NOW()
       RETURNING *`,
      [foodId, reviewerEmail, rating, comment || null]
    );
    
    const review = result.rows[0];
    
    res.json({ ok: true, review });
  } catch (error) {
    console.error('Error adding review:', error);
    res.status(500).json({ ok: false, error: 'Failed to add review' });
  }
});

// Get reviews for a food item
router.get('/food/:foodId', async (req, res) => {
  try {
    const { foodId } = req.params;
    
    const result = await req.pool.query(
      `SELECT r.*, u.email as reviewer_name 
       FROM reviews r
       JOIN users u ON r.reviewer_email = u.email
       WHERE r.food_id = $1
       ORDER BY r.created_at DESC`,
      [foodId]
    );
    
    res.json({ ok: true, reviews: result.rows });
  } catch (error) {
    console.error('Error fetching reviews:', error);
    res.status(500).json({ ok: false, error: 'Failed to fetch reviews' });
  }
});

// Get average rating for a food item
router.get('/food/:foodId/average', async (req, res) => {
  try {
    const { foodId } = req.params;
    
    const result = await req.pool.query(
      `SELECT AVG(rating) as average_rating, COUNT(*) as total_reviews
       FROM reviews 
       WHERE food_id = $1`,
      [foodId]
    );
    
    const stats = result.rows[0];
    
    res.json({ 
      ok: true, 
      average: stats ? parseFloat(stats.average_rating || 0).toFixed(1) : 0,
      count: stats ? parseInt(stats.total_reviews) : 0
    });
  } catch (error) {
    console.error('Error fetching rating stats:', error);
    res.status(500).json({ ok: false, error: 'Failed to fetch rating stats' });
  }
});

export default router;