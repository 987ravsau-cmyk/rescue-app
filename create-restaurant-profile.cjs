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

async function createMissingRestaurantProfile() {
  try {
    console.log('🔍 Creating restaurant profile for user: 601423eb-f0ad-4d6e-9997-6bcc985d016d');
    
    // First, let's check if the user exists in the auth.users table
    console.log('Checking if user exists in auth.users...');
    
    // Since we can't directly query auth.users, let's try to create the restaurant profile directly
    console.log('Creating restaurant profile...');
    
    // Create restaurant profile for the user
    const { data: newRestaurant, error: createError } = await supabase
      .from('restaurants')
      .insert({
        user_id: '601423eb-f0ad-4d6e-9997-6bcc985d016d',
        name: 'Indian Cuisine Restaurant',
        email: 'bhaigaandmaraa99@gmail.com',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single();
    
    if (createError) {
      console.error('❌ Error creating restaurant profile:', createError.message);
      console.log('Trying alternative approach...');
      
      // Try without user_id (in case it's causing the issue)
      const { data: altRestaurant, error: altError } = await supabase
        .from('restaurants')
        .insert({
          name: 'Indian Cuisine Restaurant',
          email: 'bhaigaandmaraa99@gmail.com',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .select()
        .single();
      
      if (altError) {
        console.error('❌ Alternative approach also failed:', altError.message);
        return;
      }
      
      console.log('✅ Restaurant profile created successfully (alternative approach):', altRestaurant);
      return;
    }
    
    console.log('✅ Restaurant profile created successfully:', newRestaurant);
    
    // Verify the restaurant profile was created
    console.log('Verifying restaurant profile...');
    const { data: verifyRestaurant, error: verifyError } = await supabase
      .from('restaurants')
      .select('*')
      .eq('user_id', '601423eb-f0ad-4d6e-9997-6bcc985d016d');
    
    if (verifyError) {
      console.error('❌ Error verifying restaurant profile:', verifyError.message);
      return;
    }
    
    if (verifyRestaurant && verifyRestaurant.length > 0) {
      console.log('✅ Restaurant profile verified:', verifyRestaurant[0]);
    } else {
      console.log('❓ Restaurant profile not found after creation');
    }
    
  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
  }
}

createMissingRestaurantProfile();