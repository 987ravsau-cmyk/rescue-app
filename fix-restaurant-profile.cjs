const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: './.env' });

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials. Please check your .env file.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function fixRestaurantProfile() {
  try {
    console.log('🔍 Checking for user with missing restaurant profile...');
    
    // Check if the specific user exists
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', '601423eb-f0ad-4d6e-9997-6bcc985d016d')
      .single();
    
    if (userError) {
      console.error('❌ Error fetching user:', userError.message);
      return;
    }
    
    if (!user) {
      console.log('❓ User not found');
      return;
    }
    
    console.log('✅ User found:', user.email);
    
    // Check if restaurant profile exists
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .select('*')
      .eq('user_id', '601423eb-f0ad-4d6e-9997-6bcc985d016d')
      .single();
    
    if (restaurantError && restaurantError.code !== 'PGRST116') {
      console.error('❌ Error checking restaurant:', restaurantError.message);
      return;
    }
    
    if (restaurant) {
      console.log('✅ Restaurant profile already exists:', restaurant.name);
      return;
    }
    
    console.log('🔧 Creating missing restaurant profile...');
    
    // Create restaurant profile
    const { data: newRestaurant, error: createError } = await supabase
      .from('restaurants')
      .insert({
        user_id: '601423eb-f0ad-4d6e-9997-6bcc985d016d',
        name: user.name || 'Unnamed Restaurant',
        email: user.email,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single();
    
    if (createError) {
      console.error('❌ Error creating restaurant profile:', createError.message);
      return;
    }
    
    console.log('✅ Restaurant profile created successfully:', newRestaurant.name);
  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
  }
}

fixRestaurantProfile();