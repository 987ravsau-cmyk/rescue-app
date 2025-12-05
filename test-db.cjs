const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: './.env' });

// Initialize Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function testData() {
  try {
    console.log('🔍 Testing database connection and data...');
    
    // Test 1: Check if we can access the users table
    console.log('\n=== TESTING USERS TABLE ===');
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('*')
      .limit(5);
    
    if (usersError) {
      console.log('❌ Users table error:', usersError.message);
    } else {
      console.log(`✅ Found ${users.length} users`);
      if (users.length > 0) {
        console.log('Sample user:', JSON.stringify(users[0], null, 2));
      }
    }
    
    // Test 2: Check if we can access the restaurants table
    console.log('\n=== TESTING RESTAURANTS TABLE ===');
    const { data: restaurants, error: restaurantsError } = await supabase
      .from('restaurants')
      .select('*')
      .limit(5);
    
    if (restaurantsError) {
      console.log('❌ Restaurants table error:', restaurantsError.message);
    } else {
      console.log(`✅ Found ${restaurants.length} restaurants`);
      if (restaurants.length > 0) {
        console.log('Sample restaurant:', JSON.stringify(restaurants[0], null, 2));
      }
    }
    
    // Test 3: Check if we can access the foods table
    console.log('\n=== TESTING FOODS TABLE ===');
    const { data: foods, error: foodsError } = await supabase
      .from('foods')
      .select('*')
      .limit(5);
    
    if (foodsError) {
      console.log('❌ Foods table error:', foodsError.message);
    } else {
      console.log(`✅ Found ${foods.length} foods`);
      if (foods.length > 0) {
        console.log('Sample food:', JSON.stringify(foods[0], null, 2));
      }
    }
    
    // Test 4: Try to find the specific user
    console.log('\n=== TESTING SPECIFIC USER LOOKUP ===');
    const userId = '601423eb-f0ad-4d6e-9997-6bcc985d016d';
    
    // Try with auth.users table
    const { data: authUser, error: authUserError } = await supabase
      .from('auth.users')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (authUserError) {
      console.log('❌ Auth user lookup error:', authUserError.message);
    } else {
      console.log('✅ Found auth user:', authUser.email);
    }
    
  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
  }
}

testData();