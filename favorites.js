import express from "express";
import jwt from "jsonwebtoken";
import Logger from "../src/utils/logger.js";
import { AuthenticationError } from "../src/middleware/errorHandler.js";

const router = express.Router();

// Create logger for favorites routes
const favoritesLogger = new Logger('favorites');

// Authentication middleware
function requireAuth(req, res, next){
  const hdr = req.headers.authorization || "";
  const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
  favoritesLogger.debug("🔐 Auth header:", { header: hdr, requestId: req.requestId });
  favoritesLogger.debug("🔐 Token:", { token, requestId: req.requestId });
  
  if(!token) {
    favoritesLogger.warn("❌ Authentication required but no token provided", { requestId: req.requestId });
    return next(new AuthenticationError("Authentication required"));
  }
  try{ 
    req.user = jwt.verify(token, process.env.JWT_SECRET); 
    favoritesLogger.info(`✅ User authenticated: ${req.user.email}`, { user: req.user, requestId: req.requestId });
    next(); 
  }
  catch(e){ 
    favoritesLogger.warn("❌ Invalid or expired token", { error: e.message, requestId: req.requestId });
    return next(new AuthenticationError("Invalid or expired token"));
  }
}

// Add food item to favorites
router.post("/add", requireAuth, async (req, res) => {
  const { food_id } = req.body;
  
  favoritesLogger.info("❤️ Adding food to favorites", { 
    user: req.user.email, 
    food_id,
    requestId: req.requestId 
  });
  
  if (!food_id) {
    favoritesLogger.warn("❌ Food ID is required", { requestId: req.requestId });
    return res.status(400).json({ error: "Food ID is required" });
  }
  
  try {
    // Check if food item exists
    const foodCheck = await req.pool.query(
      "SELECT id FROM foods WHERE id = $1",
      [food_id]
    );
    
    if (foodCheck.rowCount === 0) {
      favoritesLogger.warn(`❌ Food not found: ${food_id}`, { 
        food_id,
        requestId: req.requestId
      });
      return res.status(404).json({ error: "Food item not found" });
    }
    
    // Add to favorites
    const result = await req.pool.query(
      "INSERT INTO favorites (user_email, food_id) VALUES ($1, $2) ON CONFLICT (user_email, food_id) DO NOTHING RETURNING *",
      [req.user.email, food_id]
    );
    
    if (result.rowCount === 0) {
      favoritesLogger.info(`⚠️ Food already in favorites: ${food_id}`, { 
        food_id,
        user: req.user.email,
        requestId: req.requestId
      });
      return res.json({ ok: true, message: "Food already in favorites" });
    }
    
    favoritesLogger.info(`✅ Food added to favorites: ${food_id}`, { 
      favorite: result.rows[0],
      requestId: req.requestId
    });
    
    return res.json({ ok: true, message: "Food added to favorites" });
  } catch (e) {
    favoritesLogger.error("❌ Add to favorites error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

// Remove food item from favorites
router.delete("/:id", requireAuth, async (req, res) => {
  const foodId = req.params.id;
  
  favoritesLogger.info("💔 Removing food from favorites", { 
    user: req.user.email, 
    foodId,
    requestId: req.requestId 
  });
  
  try {
    const result = await req.pool.query(
      "DELETE FROM favorites WHERE user_email = $1 AND food_id = $2",
      [req.user.email, foodId]
    );
    
    if (result.rowCount === 0) {
      favoritesLogger.warn(`❌ Favorite not found: ${foodId}`, { 
        foodId,
        user: req.user.email,
        requestId: req.requestId
      });
      return res.status(404).json({ error: "Favorite not found" });
    }
    
    favoritesLogger.info(`✅ Food removed from favorites: ${foodId}`, { 
      foodId,
      requestId: req.requestId
    });
    
    return res.json({ ok: true, message: "Food removed from favorites" });
  } catch (e) {
    favoritesLogger.error("❌ Remove from favorites error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

// Get user's favorite food items
router.get("/", requireAuth, async (req, res) => {
  favoritesLogger.info("❤️ Fetching user favorites", { 
    user: req.user.email, 
    requestId: req.requestId 
  });
  
  try {
    const { rows } = await req.pool.query(
      `SELECT f.*, u.name as restaurant_name 
       FROM favorites fav
       JOIN foods f ON fav.food_id = f.id
       JOIN users u ON f.restaurant_email = u.email
       WHERE fav.user_email = $1
       ORDER BY fav.created_at DESC`,
      [req.user.email]
    );
    
    favoritesLogger.info(`✅ Found ${rows.length} favorites for ${req.user.email}`, { 
      count: rows.length,
      requestId: req.requestId
    });
    
    return res.json({ ok: true, favorites: rows });
  } catch (e) {
    favoritesLogger.error("❌ Get favorites error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

// Check if a food item is favorited by the user
router.get("/check/:id", requireAuth, async (req, res) => {
  const foodId = req.params.id;
  
  favoritesLogger.info("❤️ Checking if food is favorited", { 
    user: req.user.email, 
    foodId,
    requestId: req.requestId 
  });
  
  try {
    const result = await req.pool.query(
      "SELECT id FROM favorites WHERE user_email = $1 AND food_id = $2",
      [req.user.email, foodId]
    );
    
    const isFavorited = result.rowCount > 0;
    
    favoritesLogger.info(`✅ Favorite check result: ${isFavorited}`, { 
      foodId,
      isFavorited,
      requestId: req.requestId
    });
    
    return res.json({ ok: true, is_favorited: isFavorited });
  } catch (e) {
    favoritesLogger.error("❌ Check favorite error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

export default router;