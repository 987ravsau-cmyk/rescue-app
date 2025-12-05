// Simple database check script
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: './.env' });

// Initialize Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function simpleCheck() {
  try {
    console.log('🔍 Performing simple database check...');
    
    // Try to get count of users
    const { count: userCount, error: userError } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true });
    
    if (userError) {
      console.log('❌ Users table error or empty:', userError.message);
    } else {
      console.log(`✅ Users table count: ${userCount}`);
    }
    
    // Try to get count of restaurants
    const { count: restaurantCount, error: restaurantError } = await supabase
      .from('restaurants')
      .select('*', { count: 'exact', head: true });
    
    if (restaurantError) {
      console.log('❌ Restaurants table error or empty:', restaurantError.message);
    } else {
      console.log(`✅ Restaurants table count: ${restaurantCount}`);
    }
    
    // Try to get count of foods
    const { count: foodCount, error: foodError } = await supabase
      .from('foods')
      .select('*', { count: 'exact', head: true });
    
    if (foodError) {
      console.log('❌ Foods table error or empty:', foodError.message);
    } else {
      console.log(`✅ Foods table count: ${foodCount}`);
    }
    
  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
  }
}

simpleCheck();