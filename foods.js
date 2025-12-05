import express from "express";
import jwt from "jsonwebtoken";
import { body, param, query, validationResult } from 'express-validator';
import Logger from '../src/utils/logger.js';
import { authenticateToken } from '../src/middleware/auth.js';
import sanitizeHtml from 'sanitize-html';
import { upload, handleUploadError } from '../src/utils/imageUpload.js';
import { supabase } from "../src/supabaseClient.js";

const router = express.Router();

// Create logger for foods routes
const foodsLogger = new Logger('foods');

function requireAuth(req, res, next){
  const hdr = req.headers.authorization || "";
  const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
  if(!token) return res.status(401).json({ error:"Authentication required" });
  try{ 
    req.user = jwt.verify(token, process.env.JWT_SECRET); 
    next(); 
  }
  catch(e){ 
    return res.status(401).json({ error:"Invalid or expired token" }); 
  }
}

// Public endpoints (no authentication required)
// Get public food statistics for homepage
router.get("/public-stats", async (req,res)=>{
  try{
    // Get total food items
    const { count: total, error: totalError } = await supabase
      .from('foods')
      .select('*', { count: 'exact', head: true });
    
    if (totalError) throw totalError;
    
    // Get claimed food items
    const { count: claimed, error: claimedError } = await supabase
      .from('foods')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'claimed');
    
    if (claimedError) throw claimedError;
    
    // Get total users (now from profiles table)
    const { count: totalUsers, error: usersError } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true });
    
    if (usersError) throw usersError;
    
    // Get restaurants count
    const { count: restaurants, error: restaurantsError } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'restaurant');
    
    if (restaurantsError) throw restaurantsError;
    
    // Get organizations count
    const { count: organizations, error: orgsError } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'organization');
    
    if (orgsError) throw orgsError;
    
    return res.json({ 
      ok: true, 
      stats: {
        total,
        claimed,
        users: {
          total: totalUsers,
          restaurants: restaurants,
          organizations: organizations
        }
      }
    });
  }catch(e){ 
    return res.status(500).json({ error:"Database error: " + e.message }); 
  }
});

// Function to calculate distance between two points using Haversine formula
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; // Distance in kilometers
}

// Get detailed information about claimed meals
router.get("/claimed-details", async (req, res) => {
  try {
    const { data: meals, error } = await supabase
      .from('foods')
      .select(`
        id,
        food_name,
        quantity,
        created_at,
        restaurant_id,
        restaurants(name)
      `)
      .eq('status', 'claimed')
      .order('created_at', { ascending: false })
      .limit(50);
    
    if (error) throw error;
    
    // Transform the data to match expected format
    const transformedMeals = meals.map(meal => ({
      ...meal,
      claimed_at: meal.created_at, // Use created_at as claimed_at since we don't have a separate claimed_at column
      restaurant_name: meal.restaurants?.name || 'Unknown Restaurant',
      org_name: 'Unknown Organization' // We don't have org information in this query
    }));
    
    return res.json({ 
      ok: true, 
      meals: transformedMeals
    });
  } catch (e) { 
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

// Get information about organizations helped
router.get("/organizations-helped", async (req, res) => {
  try {
    // Since we don't have a direct claims relationship, we'll count claimed foods per organization
    // For now, we'll just return all organizations with a placeholder count
    const { data: organizations, error } = await supabase
      .from('organizations')
      .select(`
        id,
        name
      `)
      .limit(50);
    
    if (error) throw error;
    
    // Add placeholder count since we don't have the relationship set up properly
    const orgsWithCount = organizations.map(org => ({
      ...org,
      claims: { count: 0 } // Placeholder
    }));
    
    return res.json({ 
      ok: true, 
      organizations: orgsWithCount
    });
  } catch (e) { 
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

// Get detailed information about restaurants
router.get("/restaurants-details", async (req, res) => {
  try {
    const { data: restaurants, error } = await supabase
      .from('restaurants')
      .select(`
        id,
        name
      `)
      .limit(50);
    
    if (error) throw error;
    
    // Add placeholder count since we don't have the relationship set up properly
    const restaurantsWithCount = restaurants.map(restaurant => ({
      ...restaurant,
      foods: { count: 0 } // Placeholder
    }));
    
    return res.json({ 
      ok: true, 
      restaurants: restaurantsWithCount
    });
  } catch (e) { 
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

// Get detailed information about non-profits
router.get("/non-profits-details", async (req, res) => {
  try {
    const { data: nonProfits, error } = await supabase
      .from('organizations')
      .select(`
        id,
        name
      `)
      .limit(50);
    
    if (error) throw error;
    
    // Add placeholder count since we don't have the relationship set up properly
    const nonProfitsWithCount = nonProfits.map(org => ({
      ...org,
      claims: { count: 0 } // Placeholder
    }));
    
    return res.json({ 
      ok: true, 
      nonProfits: nonProfitsWithCount
    });
  } catch (e) { 
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

// Get recent activity for user dashboard
router.get("/recent-activity", authenticateToken, async (req, res) => {
  try {
    let data, error;
    
    if (req.user.role === 'restaurant') {
      // For restaurants, show their posted foods and claims
      const { data: activity, error: activityError } = await supabase
        .from('activity_logs')
        .select('*')
        .eq('user_id', req.user.id)
        .order('created_at', { ascending: false })
        .limit(20);
      
      if (activityError) throw activityError;
      data = activity;
    } else {
      // For organizations, show their claims
      const { data: activity, error: activityError } = await supabase
        .from('activity_logs')
        .select('*')
        .eq('user_id', req.user.id)
        .order('created_at', { ascending: false })
        .limit(20);
      
      if (activityError) throw activityError;
      data = activity;
    }
    
    return res.json({ 
      ok: true, 
      activities: data
    });
  } catch (e) { 
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

// Get rescued foods with geolocation data for map
router.get("/rescued-map-data", async (req, res) => {
  try {
    // Note: We're assuming geolocation data would be added to the foods table
    // This is a placeholder implementation
    const { data: rescuedFoods, error } = await supabase
      .from('foods')
      .select(`
        id,
        food_name,
        quantity,
        created_at,
        restaurant_id,
        restaurants(name)
      `)
      .eq('status', 'claimed')
      .order('created_at', { ascending: false })
      .limit(100);
    
    if (error) throw error;
    
    // Transform the data to match expected format
    const transformedFoods = rescuedFoods.map(food => ({
      ...food,
      claimed_at: food.created_at,
      restaurant_name: food.restaurants?.name || 'Unknown Restaurant',
      org_name: 'Unknown Organization' // We don't have org information in this query
    }));
    
    return res.json({ 
      ok: true, 
      rescuedFoods: transformedFoods
    });
  } catch (e) { 
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

// Add food endpoint
router.post("/add", requireAuth, upload.single("foodImage"), async (req, res) => {
  try {
    // Extract all form fields
    const { 
      foodName, 
      foodDesc, 
      quantity, 
      foodLoc, 
      foodCategory, 
      foodDietary,  // Add this new field
      contactDetails, 
      expiryDate 
    } = req.body;
    
    // Validate required fields
    if (!foodName || !quantity || !foodLoc || !expiryDate) {
      return res.status(400).json({ 
        success: false,
        error: "Missing required fields",
        message: "Food name, quantity, location, and expiry date are required"
      });
    }

    // Handle image URL - use placeholder if no image uploaded
    let imageUrl = '/assets/images/placeholder.svg'; // Default placeholder
    if (req.file) {
      imageUrl = `/uploads/${req.file.filename}`;
    }
    
    // Look up the restaurant's INTEGER ID based on the user's UUID
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .select('id')
      .eq('user_id', req.user.id)
      .single();
    
    if (restaurantError) {
      console.error("Restaurant lookup error:", restaurantError);
      return res.status(500).json({ 
        success: false,
        error: "Server error while adding food",
        message: "Could not find restaurant profile"
      });
    }
    
    if (!restaurant) {
      return res.status(400).json({ 
        success: false,
        error: "Restaurant profile not found",
        message: "Please complete your restaurant profile before posting food"
      });
    }
    
    // Process dietary preferences - convert to array if needed
    let dietaryPreferences = null;
    if (foodDietary) {
      if (Array.isArray(foodDietary)) {
        dietaryPreferences = foodDietary;
      } else if (typeof foodDietary === 'string') {
        // Handle comma-separated values or single value
        dietaryPreferences = foodDietary.split(',').map(item => item.trim()).filter(item => item);
      }
    }
    
    // Insert food item into database with all fields
    const insertData = {
      restaurant_id: restaurant.id,  // Use the restaurant's INTEGER ID
      food_name: foodName,
      description: foodDesc || '',
      quantity: parseInt(quantity),
      pickup_location: foodLoc,
      category: foodCategory || 'other',
      contact_details: contactDetails || '',
      expiry_date: expiryDate,
      image_url: imageUrl,
      status: 'available'
    };
    
    // Add dietary preferences if provided
    if (dietaryPreferences && dietaryPreferences.length > 0) {
      insertData.dietary_preferences = dietaryPreferences;
    }
    
    const { data: newFood, error } = await supabase.from('foods').insert(insertData).select().single();
    
    if (error) throw error;
    
    // Log activity
    await supabase.from('activity_logs').insert({
      user_id: req.user.id,
      action: 'food_posted',
      details: {
        food_id: newFood.id,
        food_name: foodName
      }
    });
    
    res.status(200).json({ 
      success: true, 
      message: "Food posted successfully",
      data: newFood 
    });
  } catch (error) {
    console.error("Error in /api/foods/add:", error);
    res.status(500).json({ 
      success: false,
      error: "Server error while adding food",
      message: error.message
    });
  }
});

// Get foods posted by a specific restaurant
router.get("/my-foods", requireAuth, async (req, res) => {
  try {
    // Check if user is a restaurant
    if (req.user.role !== 'restaurant') {
      return res.status(403).json({ 
        success: false,
        error: "Only restaurants can view their own food listings"
      });
    }
    
    // Look up the restaurant's INTEGER ID based on the user's UUID
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .select('id')
      .eq('user_id', req.user.id)
      .single();
    
    if (restaurantError) {
      console.error("Restaurant lookup error:", restaurantError);
      return res.status(500).json({ 
        success: false,
        error: "Server error while fetching food listings",
        message: "Could not find restaurant profile"
      });
    }
    
    if (!restaurant) {
      return res.status(400).json({ 
        success: false,
        error: "Restaurant profile not found",
        message: "Please complete your restaurant profile"
      });
    }
    
    // Get all foods posted by this restaurant
    const { data: foods, error } = await supabase
      .from('foods')
      .select(`
        id, 
        food_name, 
        description, 
        quantity, 
        expiry_date, 
        image_url, 
        pickup_location, 
        category, 
        dietary_preferences,
        contact_details, 
        status, 
        created_at
      `)
      .eq('restaurant_id', restaurant.id)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    return res.json({ 
      success: true,
      message: "Food listings retrieved successfully",
      data: {
        items: foods
      }
    });
  } catch (e) {
    console.error("❌ My foods error:", e.message);
    return res.status(500).json({ 
      success: false,
      error: "Database error",
      message: e.message
    });
  }
});

// Get foods claimed by a specific organization
router.get("/my-claims", requireAuth, async (req, res) => {
  try {
    // Check if user is an organization
    if (req.user.role !== 'organization') {
      return res.status(403).json({ 
        success: false,
        error: "Only organizations can view their claims"
      });
    }
    
    // Get all foods claimed by this organization
    // Note: This is a simplified implementation. In a real app, you would have a proper claims table
    const { data: foods, error } = await supabase
      .from('foods')
      .select(`
        id, 
        food_name, 
        description, 
        quantity, 
        expiry_date, 
        image_url, 
        pickup_location, 
        category, 
        dietary_preferences,
        contact_details, 
        status, 
        created_at
      `)
      .eq('status', 'claimed')
      .order('created_at', { ascending: false })
      .limit(50);
    
    if (error) throw error;
    
    return res.json({ 
      success: true,
      message: "Claims retrieved successfully",
      data: {
        items: foods
      }
    });
  } catch (e) {
    console.error("❌ My claims error:", e.message);
    return res.status(500).json({ 
      success: false,
      error: "Database error",
      message: e.message
    });
  }
});

// Simple test endpoint to check if we can query foods table
router.get("/test", async (_req,res)=>{
  try{
    // Very simple query
    const { data: items, error } = await supabase.from('foods').select('id, food_name');
    
    if (error) throw error;
    
    return res.json({ 
      success: true,
      message: "Test query successful",
      data: items 
    });
  }catch(e){ 
    console.error("❌ Test foods error:", e.message); 
    return res.status(500).json({ 
      success: false,
      error: "Database error",
      message: e.message
    }); 
  }
});

// Simple test endpoint to check if routes are loading
router.get("/test-public", async (req, res) => {
  console.log("🔍 Test public endpoint hit");
  return res.json({ 
    success: true,
    message: "Public endpoint working"
  });
});

// Get detailed food information with claim status
router.get("/details/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data: food, error } = await supabase
      .from('foods')
      .select(`
        id,
        food_name,
        description,
        quantity,
        expiry_date,
        image_url,
        pickup_location,
        category,
        dietary_preferences,
        contact_details,
        status,
        created_at,
        restaurants(name, email)
      `)
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!food) {
      return res.status(404).json({ 
        success: false,
        error: "Food not found"
      });
    }
    
    // Add claim information if food is claimed
    if (food.status === 'claimed') {
      // In a real implementation, you would look up the organization that claimed this food
      // For now, we'll just add a placeholder
      food.claim_info = {
        claimed: true,
        // You would populate these with actual claim data
        claimed_by: "Organization Name", // This would come from the claims table
        claimed_at: food.updated_at || food.created_at // This would come from the claims table
      };
    } else {
      food.claim_info = {
        claimed: false
      };
    }
    
    return res.json({ 
      success: true,
      message: "Food details retrieved successfully",
      data: food
    });
  } catch (e) {
    console.error("❌ Get food details error:", e.message);
    return res.status(500).json({ 
      success: false,
      error: "Database error",
      message: e.message
    });
  }
});

// Get all foods endpoint
router.get("/all", async (_req,res)=>{
  try{
    // Use new schema - simplified query
    const { data: items, error } = await supabase.from('foods').select(`
      id, food_name, quantity, expiry_date, image_url, pickup_location, category, contact_details, status, created_at
    `).order('created_at', { ascending: false });
    
    if (error) throw error;
    
    return res.json({ 
      success: true,
      message: "Foods retrieved successfully",
      data: items 
    });
  }catch(e){ 
    console.error("❌ List foods error:", e.message); 
    return res.status(500).json({ 
      success: false,
      error: "Database error",
      message: e.message
    }); 
  }
});

// Search foods endpoint
router.get("/search", async (req, res) => {
  console.log("🔍 Search endpoint hit - this should be a public endpoint");
  console.log("🔍 Request headers:", req.headers);
  console.log("🔍 Request query:", req.query);
  
  try {
    // Extract query parameters
    const { q, filter = 'all', category, dietary, page = 1, limit = 20 } = req.query;
    
    // Build the query
    let query = supabase.from('foods').select(`
      id, 
      food_name, 
      description, 
      quantity, 
      expiry_date, 
      image_url, 
      pickup_location, 
      category, 
      dietary_preferences,
      contact_details, 
      status, 
      created_at,
      updated_at,
      restaurants(name, email)
    `);
    
    // Apply search filter if query provided
    if (q) {
      query = query.or(`food_name.ilike.%${q}%,description.ilike.%${q}%`);
    }
    
    // Apply category filter
    if (category && category !== 'all') {
      query = query.eq('category', category);
    }
    
    // Apply dietary preferences filter
    if (dietary && dietary !== 'all') {
      query = query.contains('dietary_preferences', [dietary]);
    }
    
    // Apply status filter
    if (filter === 'available') {
      query = query.eq('status', 'available');
    } else if (filter === 'claimed') {
      query = query.eq('status', 'claimed');
    }
    
    // Apply pagination
    const offset = (page - 1) * limit;
    query = query.range(offset, offset + limit - 1);
    
    // Order by creation date (newest first)
    query = query.order('created_at', { ascending: false });
    
    const { data: items, error, count } = await query;
    
    if (error) throw error;
    
    // For each food item, if it's claimed, fetch the organization that claimed it
    const processedItems = await Promise.all(items.map(async (item) => {
      let claimedByOrg = null;
      
      // If the food is claimed, look up which organization claimed it
      if (item.status === 'claimed') {
        try {
          // Look up the organization name from activity logs
          const { data: activityData, error: activityError } = await supabase
            .from('activity_logs')
            .select('details')
            .eq('action', 'food_claimed')
            .contains('details', { food_id: item.id })
            .order('created_at', { ascending: false })
            .limit(1);
            
          if (!activityError && activityData && activityData.length > 0) {
            // Extract organization name from the details
            if (activityData[0].details && activityData[0].details.org_name) {
              claimedByOrg = activityData[0].details.org_name;
            }
          }
        } catch (lookupError) {
          console.log('⚠️ Error looking up claim info for food:', item.id, lookupError.message);
        }
      }
      
      return {
        ...item,
        claimed_by_org: claimedByOrg
      };
    }));
    
    return res.json({ 
      success: true,
      message: "Foods retrieved successfully",
      data: {
        items: processedItems,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          hasMore: processedItems.length === parseInt(limit)
        }
      }
    });
  } catch (e) { 
    console.error("❌ Search foods error:", e.message); 
    return res.status(500).json({ 
      success: false,
      error: "Database error",
      message: e.message
    }); 
  }
});

// Get food by ID
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data: food, error } = await supabase
      .from('foods')
      .select(`
        id,
        restaurant_id,
        food_name,
        quantity,
        expiry_date,
        image_url,
        created_at
      `)
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!food) {
      return res.status(404).json({ 
        success: false,
        error: "Food not found"
      });
    }
    
    return res.json({ 
      success: true,
      message: "Food retrieved successfully",
      data: food
    });
  } catch (e) {
    console.error("❌ Get food error:", e.message);
    return res.status(500).json({ 
      success: false,
      error: "Database error",
      message: e.message
    });
  }
});

// Update food endpoint
router.put("/:id", requireAuth, upload.single("foodImage"), async (req, res) => {
  try {
    const { id } = req.params;
    const { foodName, quantity, expiryDate } = req.body;
    
    // Check if food exists and belongs to the user
    const { data: existingFood, error: fetchError } = await supabase
      .from('foods')
      .select('restaurant_id')
      .eq('id', id)
      .single();
    
    if (fetchError) throw fetchError;
    
    if (!existingFood) {
      return res.status(404).json({ 
        success: false,
        error: "Food not found"
      });
    }
    
    // Check if user owns this food
    if (existingFood.restaurant_id !== req.user.id) {
      return res.status(403).json({ 
        success: false,
        error: "You don't have permission to edit this food"
      });
    }
    
    // Prepare update data
    const updateData = {};
    if (foodName) updateData.food_name = foodName;
    if (quantity) updateData.quantity = parseInt(quantity);
    if (expiryDate) updateData.expiry_date = expiryDate;
    
    // If a new image was uploaded, update the image URL
    if (req.file) {
      updateData.image_url = `/uploads/${req.file.filename}`;
    }
    
    // Update in Supabase DB
    const { data: updatedFood, error: updateError } = await supabase
      .from('foods')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();
    
    if (updateError) throw updateError;
    
    // Log activity
    await supabase
      .from('activity_logs')
      .insert([
        {
          user_id: req.user.id,
          action: 'food_updated',
          details: {
            food_id: updatedFood.id,
            food_name: updatedFood.food_name
          }
        }
      ]);
    
    res.status(200).json({ 
      success: true,
      message: "Food updated successfully",
      data: updatedFood 
    });
  } catch (error) {
    console.error("Error in /api/foods/:id:", error);
    res.status(500).json({ 
      success: false,
      error: "Server error while updating food",
      message: error.message
    });
  }
});

// Delete food endpoint
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if food exists and belongs to the user
    const { data: existingFood, error: fetchError } = await supabase
      .from('foods')
      .select('restaurant_id')
      .eq('id', id)
      .single();
    
    if (fetchError) throw fetchError;
    
    if (!existingFood) {
      return res.status(404).json({ 
        success: false,
        error: "Food not found"
      });
    }
    
    // Check if user owns this food
    if (existingFood.restaurant_id !== req.user.id) {
      return res.status(403).json({ 
        success: false,
        error: "You don't have permission to delete this food"
      });
    }
    
    // Delete from Supabase DB
    const { error: deleteError } = await supabase
      .from('foods')
      .delete()
      .eq('id', id);
    
    if (deleteError) throw deleteError;
    
    // Log activity
    await supabase
      .from('activity_logs')
      .insert([
        {
          user_id: req.user.id,
          action: 'food_deleted',
          details: {
            food_id: id
          }
        }
      ]);
    
    res.status(200).json({ 
      success: true,
      message: "Food deleted successfully"
    });
  } catch (error) {
    console.error("Error in /api/foods/:id:", error);
    res.status(500).json({ 
      success: false,
      error: "Server error while deleting food",
      message: error.message
    });
  }
});

// Claim food endpoint
router.post("/claim/:id", requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log("🔍 Claim endpoint called with food ID:", id);
    console.log("🔍 User info:", req.user);
    
    // Check if user has organization role
    if (req.user.role !== 'organization') {
      console.log("❌ User is not an organization");
      return res.status(403).json({ 
        success: false,
        error: "Only organizations can claim food"
      });
    }
    
    // Check if food exists and is available
    console.log("🔍 Checking if food exists and is available");
    const { data: food, error: fetchError } = await supabase
      .from('foods')
      .select('status, restaurant_id')
      .eq('id', id)
      .single();
    
    if (fetchError) {
      console.error("❌ Error fetching food:", fetchError);
      throw fetchError;
    }
    
    if (!food) {
      console.log("❌ Food not found");
      return res.status(404).json({ 
        success: false,
        error: "Food not found"
      });
    }
    
    if (food.status === 'claimed') {
      console.log("❌ Food already claimed");
      return res.status(400).json({ 
        success: false,
        error: "Food already claimed"
      });
    }
    
    // Try to insert into claims table, but handle schema mismatch gracefully
    console.log("🔍 Attempting to insert claim record");
    let claimInserted = false;
    try {
      const { error: claimError } = await supabase.from('claims').insert({
        food_id: parseInt(id),
        org_id: req.user.id
      });
      
      if (!claimError) {
        claimInserted = true;
        console.log("✅ Claim record inserted successfully");
      } else {
        console.log("⚠️ Claim insertion failed (schema mismatch), continuing with food update:", claimError.message);
      }
    } catch (claimError) {
      console.log("⚠️ Claim insertion failed (exception), continuing with food update:", claimError.message);
    }
    
    // Update food status to claimed regardless of claims table insertion
    console.log("🔍 Updating food status to claimed");
    const { data: claimedFood, error: updateError } = await supabase
      .from('foods')
      .update({
        status: 'claimed'
        // Remove claimed_at and org_id since they don't exist in the table
      })
      .eq('id', id)
      .select()
      .single();
    
    if (updateError) {
      console.error("❌ Error updating food status:", updateError);
      throw updateError;
    }
    
    // Log activity for restaurant
    console.log("🔍 Logging activity for restaurant");
    await supabase.from('activity_logs').insert({
      user_id: food.restaurant_id,
      action: 'food_claimed',
      details: {
        food_id: parseInt(id),
        org_id: req.user.id,
        org_name: req.user.name
      }
    });
    
    // Log activity for organization
    console.log("🔍 Logging activity for organization");
    await supabase.from('activity_logs').insert({
      user_id: req.user.id,
      action: 'food_claimed',
      details: {
        food_id: parseInt(id),
        restaurant_id: food.restaurant_id
      }
    });
    
    console.log("✅ Food claimed successfully");
    res.status(200).json({ 
      success: true,
      message: "Food claimed successfully",
      data: claimedFood 
    });
  } catch (error) {
    console.error("❌ Error in /api/foods/claim/:id:", error);
    res.status(500).json({ 
      success: false,
      error: "Server error while claiming food",
      message: error.message
    });
  }
});

// Add a route to get all foods (for admin or general use)
router.get("/all-foods", requireAuth, async (req, res) => {
  try {
    // Only allow admins or specific roles to access this
    // For now, we'll allow all authenticated users but in a real app you might restrict this
    
    const { data: foods, error } = await supabase
      .from('foods')
      .select(`
        id, 
        food_name, 
        description, 
        quantity, 
        expiry_date, 
        image_url, 
        pickup_location, 
        category, 
        dietary_preferences,
        contact_details, 
        status, 
        created_at,
        restaurant_id,
        restaurants(name,email)
      `)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    return res.json({ 
      success: true,
      message: "All foods retrieved successfully",
      data: {
        items: foods
      }
    });
  } catch (e) {
    console.error("❌ All foods error:", e.message);
    return res.status(500).json({ 
      success: false,
      error: "Database error",
      message: e.message
    });
  }
});

export default router;