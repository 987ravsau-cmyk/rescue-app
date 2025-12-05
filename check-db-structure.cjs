const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: './.env' });

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

console.log('Supabase URL:', supabaseUrl);
console.log('Supabase Key exists:', !!supabaseKey);

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkStructure() {
  try {
    console.log('🔍 Checking database structure...');
    
    // Check users table structure
    console.log('\n=== USERS TABLE ===');
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('*')
      .limit(1);
    
    if (usersError) {
      console.error('❌ Users table error:', usersError.message);
    } else {
      console.log('Sample user:', users[0]);
    }
    
    // Check restaurants table structure
    console.log('\n=== RESTAURANTS TABLE ===');
    const { data: restaurants, error: restaurantsError } = await supabase
      .from('restaurants')
      .select('*')
      .limit(1);
    
    if (restaurantsError) {
      console.error('❌ Restaurants table error:', restaurantsError.message);
    } else {
      console.log('Sample restaurant:', restaurants[0]);
    }
    
    // Check if the specific user exists
    console.log('\n=== CHECKING SPECIFIC USER ===');
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', 1) // Try with integer ID
      .single();
    
    if (userError) {
      console.error('❌ User check error:', userError.message);
    } else {
      console.log('User found:', user);
    }
    
  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
  }
}

checkStructure();