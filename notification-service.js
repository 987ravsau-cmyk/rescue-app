import { Pool } from 'pg';
import dotenv from 'dotenv';
import { sendEmail } from './email.js';

dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// Notification service for real-time alerts

// Function to send food listing notification to organizations
export function sendFoodListingNotification(foodItem, restaurantName) {
  // In a real implementation, you would:
  // 1. Query the database for organizations subscribed to this type of food
  // 2. Send notifications to each subscribed organization
  
  // For now, we'll simulate sending to all connected clients
  const notification = {
    type: 'new_food_listing',
    title: 'New Food Available',
    message: `${restaurantName} has listed ${foodItem.title} - ${foodItem.quantity}`,
    foodId: foodItem.id,
    timestamp: new Date().toISOString()
  };
  
  // Send to all connected clients (in a real app, you'd filter by subscriptions)
  if (typeof global.sendPushNotification === 'function') {
    // This would normally be sent to specific subscribed organizations
    console.log('Broadcasting food listing notification:', notification);
  }
}

// Function to send claim notification to restaurant
export function sendClaimNotification(foodItem, organizationName) {
  const notification = {
    type: 'food_claimed',
    title: 'Food Claimed',
    message: `${organizationName} has claimed your ${foodItem.title} listing`,
    foodId: foodItem.id,
    timestamp: new Date().toISOString()
  };
  
  // Send to the restaurant who posted the food
  if (typeof global.sendPushNotification === 'function') {
    global.sendPushNotification(foodItem.user_id, notification);
  }
}

// Function to send expiration warning
export function sendExpirationWarning(foodItem) {
  const notification = {
    type: 'expiration_warning',
    title: 'Food Expiring Soon',
    message: `Your ${foodItem.title} listing expires in 2 hours`,
    foodId: foodItem.id,
    timestamp: new Date().toISOString()
  };
  
  // Send to the restaurant who posted the food
  if (typeof global.sendPushNotification === 'function') {
    global.sendPushNotification(foodItem.user_id, notification);
  }
}

// Function to send general notification
export function sendGeneralNotification(userId, title, message, type = 'info') {
  const notification = {
    type,
    title,
    message,
    timestamp: new Date().toISOString()
  };
  
  if (typeof global.sendPushNotification === 'function') {
    global.sendPushNotification(userId, notification);
  }
}

// Send expiration warnings to restaurants
export async function sendExpirationWarnings() {
  try {
    // Find foods that will expire in the next 2 hours and haven't been warned about yet
    const { rows } = await pool.query(`
      SELECT f.*, u.email as restaurant_email_address, u.name as restaurant_name
      FROM foods f
      JOIN users u ON f.restaurant_email = u.email
      WHERE f.expires_at BETWEEN NOW() AND NOW() + INTERVAL '2 hours'
      AND f.claimed = FALSE
      AND f.expiration_warning_sent = FALSE
    `);
    
    if (rows.length > 0) {
      // Update the foods to mark that warnings have been sent
      await pool.query(
        "UPDATE foods SET expiration_warning_sent = TRUE WHERE id = ANY($1)",
        [rows.map(row => row.id)]
      );
      
      // Send warning emails to restaurants
      for (const food of rows) {
        try {
          const expirationDate = new Date(food.expires_at).toLocaleString();
          
          await sendEmail(
            food.restaurant_email_address,
            "Food Expiration Warning",
            `Hello ${food.restaurant_name},
            
Your food item "${food.title}" will expire on ${expirationDate}. Please consider listing it for donation to prevent food waste.

Log in to your FoodRescue account to list this item for donation: https://foodrescue.com/add-food.html

Thank you for helping reduce food waste!

Best regards,
The FoodRescue Team`
          );
        } catch (emailError) {
          console.error("❌ Error sending expiration warning email:", emailError);
        }
      }
      
      console.log(`📧 Sent ${rows.length} expiration warnings to restaurants`);
    }
    
    return rows.length;
  } catch (error) {
    console.error("❌ Error sending expiration warnings:", error);
    return 0;
  }
}

// Send notifications to organizations about new food listings
export async function sendFoodNotifications() {
  try {
    // Find new food listings from the last 15 minutes
    const { rows: newFoods } = await pool.query(`
      SELECT f.*, u.name as restaurant_name
      FROM foods f
      JOIN users u ON f.restaurant_email = u.email
      WHERE f.created_at >= NOW() - INTERVAL '15 minutes'
      AND f.claimed = FALSE
      ORDER BY f.created_at DESC
    `);
    
    if (newFoods.length === 0) {
      return 0;
    }
    
    // Get all active subscriptions
    const { rows: subscriptions } = await pool.query(`
      SELECT fs.*, u.name as organization_name
      FROM food_subscriptions fs
      JOIN users u ON fs.organization_email = u.email
      WHERE fs.is_active = TRUE
    `);
    
    let notificationsSent = 0;
    
    // For each subscription, check if any new foods match
    for (const subscription of subscriptions) {
      const matchingFoods = newFoods.filter(food => {
        // Match by category if specified
        if (subscription.food_category && food.category !== subscription.food_category) {
          return false;
        }
        
        // Match by dietary preference if specified
        if (subscription.dietary_preference && food.dietary_preferences) {
          const dietaryPreferences = food.dietary_preferences.split(',').map(d => d.trim());
          if (!dietaryPreferences.includes(subscription.dietary_preference)) {
            return false;
          }
        }
        
        // TODO: Add location-based matching when we have location data
        
        return true;
      });
      
      if (matchingFoods.length > 0) {
        try {
          // Create notification in database
          const notificationMessage = `New food available: ${matchingFoods[0].title}${matchingFoods.length > 1 ? ` and ${matchingFoods.length - 1} more items` : ''}`;
          
          await pool.query(
            'INSERT INTO notifications (user_email, message) VALUES ($1, $2)',
            [subscription.organization_email, notificationMessage]
          );
          
          // Send email notification
          await sendEmail(
            subscription.organization_email,
            "New Food Donation Available",
            `Hello ${subscription.organization_name},
            
${notificationMessage}

Log in to your FoodRescue account to view these items: https://foodrescue.com/browse-food.html

Thank you for helping reduce food waste!

Best regards,
The FoodRescue Team`
          );
          
          notificationsSent++;
        } catch (error) {
          console.error("❌ Error sending notification:", error);
        }
      }
    }
    
    console.log(`📧 Sent ${notificationsSent} food notifications to organizations`);
    return notificationsSent;
  } catch (error) {
    console.error("❌ Error sending food notifications:", error);
    return 0;
  }
}

// Send delivery reminders to volunteers
export async function sendDeliveryReminders() {
  try {
    // Find deliveries scheduled for today that haven't been picked up yet
    const { rows } = await pool.query(`
      SELECT dr.*, 
             f.title as food_title,
             ur.name as restaurant_name,
             ur.email as restaurant_email,
             uo.name as organization_name,
             uo.email as organization_email,
             uv.name as volunteer_name,
             uv.email as volunteer_email
      FROM delivery_requests dr
      JOIN foods f ON dr.food_id = f.id
      JOIN users ur ON dr.restaurant_email = ur.email
      JOIN users uo ON dr.organization_email = uo.email
      JOIN users uv ON dr.volunteer_email = uv.email
      WHERE dr.status = 'accepted'
      AND dr.estimated_pickup_time::date = CURRENT_DATE
      AND dr.estimated_pickup_time > NOW()
      AND dr.estimated_pickup_time < NOW() + INTERVAL '2 hours'
    `);
    
    if (rows.length > 0) {
      // Send reminder emails to volunteers
      for (const delivery of rows) {
        try {
          const pickupTime = new Date(delivery.estimated_pickup_time).toLocaleString();
          const deliveryTime = new Date(delivery.estimated_delivery_time).toLocaleString();
          
          await sendEmail(
            delivery.volunteer_email,
            "Delivery Reminder",
            `Hello ${delivery.volunteer_name},
            
This is a reminder about your upcoming food delivery:
            
Food: ${delivery.food_title}
Restaurant: ${delivery.restaurant_name}
Pickup Time: ${pickupTime}
Delivery Location: ${delivery.delivery_location}
Estimated Delivery Time: ${deliveryTime}

Please ensure you're available for this delivery. If you need to make changes, log in to your volunteer dashboard.

Thank you for your service!

Best regards,
The FoodRescue Team`
          );
        } catch (emailError) {
          console.error("❌ Error sending delivery reminder:", emailError);
        }
      }
      
      console.log(`📧 Sent ${rows.length} delivery reminders to volunteers`);
    }
    
    return rows.length;
  } catch (error) {
    console.error("❌ Error sending delivery reminders:", error);
    return 0;
  }
}

// Cleanup expired notifications (older than 30 days)
export async function cleanupExpiredNotifications() {
  try {
    const result = await pool.query(
      "DELETE FROM notifications WHERE created_at < NOW() - INTERVAL '30 days'"
    );
    
    if (result.rowCount > 0) {
      console.log(`🧹 Cleaned up ${result.rowCount} expired notifications`);
    }
    
    return result.rowCount;
  } catch (error) {
    console.error("❌ Error cleaning up expired notifications:", error);
    return 0;
  }
}