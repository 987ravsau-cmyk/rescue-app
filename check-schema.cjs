const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: './.env' });

// Initialize Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkSchema() {
  try {
    console.log('🔍 Checking database schema...');
    
    // Check users table structure
    console.log('\n=== USERS TABLE STRUCTURE ===');
    const { data: usersCols, error: usersColsError } = await supabase
      .from('information_schema.columns')
      .select('column_name, data_type')
      .eq('table_schema', 'public')
      .eq('table_name', 'users')
      .order('ordinal_position');
    
    if (usersColsError) {
      console.log('❌ Users columns error:', usersColsError.message);
    } else {
      console.log('Users columns:');
      usersCols.forEach(col => {
        console.log(`  ${col.column_name}: ${col.data_type}`);
      });
    }
    
    // Check restaurants table structure
    console.log('\n=== RESTAURANTS TABLE STRUCTURE ===');
    const { data: restaurantsCols, error: restaurantsColsError } = await supabase
      .from('information_schema.columns')
      .select('column_name, data_type')
      .eq('table_schema', 'public')
      .eq('table_name', 'restaurants')
      .order('ordinal_position');
    
    if (restaurantsColsError) {
      console.log('❌ Restaurants columns error:', restaurantsColsError.message);
    } else {
      console.log('Restaurants columns:');
      restaurantsCols.forEach(col => {
        console.log(`  ${col.column_name}: ${col.data_type}`);
      });
    }
    
    // Check foods table structure
    console.log('\n=== FOODS TABLE STRUCTURE ===');
    const { data: foodsCols, error: foodsColsError } = await supabase
      .from('information_schema.columns')
      .select('column_name, data_type')
      .eq('table_schema', 'public')
      .eq('table_name', 'foods')
      .order('ordinal_position');
    
    if (foodsColsError) {
      console.log('❌ Foods columns error:', foodsColsError.message);
    } else {
      console.log('Foods columns:');
      foodsCols.forEach(col => {
        console.log(`  ${col.column_name}: ${col.data_type}`);
      });
    }
    
  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
  }
}

checkSchema();