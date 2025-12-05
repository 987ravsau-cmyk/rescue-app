import nodemailer from "nodemailer";
import Logger from './logger.js';

const notificationLogger = new Logger('notification');

/**
 * Create email transporter from environment variables
 * @returns {object} Nodemailer transporter
 */
function transporterFromEnv() {
  const host = process.env.EMAIL_HOST || "sandbox.smtp.mailtrap.io";
  const port = parseInt(process.env.EMAIL_PORT || "587", 10);
  const user = process.env.MAIL_USER;
  const pass = process.env.MAIL_PASS;
  
  notificationLogger.debug(`📧 Setting up email transporter with host: ${host}, port: ${port}`);
  
  if (!user || !pass) {
    throw new Error("MAIL_USER/MAIL_PASS missing. Set email credentials in .env");
  }
  
  return nodemailer.createTransport({
    host,
    port,
    secure: false,
    auth: { user, pass },
    tls: {
      rejectUnauthorized: false
    }
  });
}

/**
 * Send notification email to all organizations
 * @param {object} pool - Database connection pool
 * @param {object} foodItem - The food item that was posted
 * @param {string} restaurantEmail - Email of the restaurant that posted the food
 */
async function notifyOrganizationsOfNewFood(pool, foodItem, restaurantEmail) {
  try {
    notificationLogger.info("📧 Sending notifications to organizations for new food posting");
    
    // Get all organizations
    const { rows: organizations } = await pool.query(
      "SELECT email, name FROM users WHERE role='organization'"
    );
    
    notificationLogger.info(`📧 Found ${organizations.length} organizations to notify`);
    
    if (organizations.length === 0) {
      notificationLogger.info("📭 No organizations found to notify");
      return;
    }
    
    // Create email transporter
    const transporter = transporterFromEnv();
    const from = process.env.EMAIL_FROM || "FoodRescue <no-reply@foodrescue.local>";
    
    // Prepare email content
    const subject = "New Surplus Food Available - FoodRescue";
    const htmlContent = `
      <div style="font-family:sans-serif;line-height:1.6;max-width:600px;margin:0 auto;">
        <h2 style="color:#f59e0b;">New Surplus Food Available!</h2>
        <p>Hello,</p>
        <p>A restaurant has just posted new surplus food that is available for rescue:</p>
        
        <div style="background:#f8fafc;padding:20px;border-radius:10px;margin:20px 0;">
          <h3 style="margin-top:0;color:#f59e0b;">${foodItem.title}</h3>
          <p><strong>Description:</strong> ${foodItem.description || 'No description provided'}</p>
          <p><strong>Quantity:</strong> ${foodItem.quantity || 'Not specified'}</p>
          <p><strong>Location:</strong> ${foodItem.location || 'Not specified'}</p>
          <p><strong>Posted by:</strong> ${restaurantEmail}</p>
        </div>
        
        <p><a href="${process.env.APP_URL || ''}/browse-food.html" 
              style="background:#f59e0b;color:white;padding:12px 24px;text-decoration:none;border-radius:50px;font-weight:bold;display:inline-block;">
              View Available Food
           </a></p>
        
        <p>Thank you for helping reduce food waste and feed communities in need!</p>
        <p>Best regards,<br>The FoodRescue Team</p>
        
        <hr style="margin:30px 0;border:0;border-top:1px solid #e2e8f0;">
        <p style="font-size:12px;color:#64748b;">
          This is an automated notification. Please do not reply to this email.
        </p>
      </div>
    `;
    
    // Send email to each organization
    let successCount = 0;
    let errorCount = 0;
    
    for (const org of organizations) {
      try {
        await transporter.sendMail({
          from,
          to: org.email,
          subject,
          html: htmlContent
        });
        notificationLogger.info(`📧 Notification sent to organization: ${org.email}`);
        successCount++;
      } catch (emailError) {
        notificationLogger.error(`❌ Failed to send notification to ${org.email}`, {
          error: emailError.message,
          stack: emailError.stack
        });
        errorCount++;
      }
    }
    
    notificationLogger.info(`📧 Notification summary: ${successCount} successful, ${errorCount} failed`);
    
  } catch (error) {
    notificationLogger.error("❌ Failed to send notifications to organizations", {
      error: error.message,
      stack: error.stack
    });
    throw error;
  }
}

/**
 * Send notification email to restaurant when their food is claimed
 * @param {object} pool - Database connection pool
 * @param {object} foodItem - The food item that was claimed
 * @param {string} organizationEmail - Email of the organization that claimed the food
 */
async function notifyRestaurantOfClaimedFood(pool, foodItem, organizationEmail) {
  try {
    notificationLogger.info(`📧 Sending notification to restaurant for claimed food: ${foodItem.id}`);
    
    // Get restaurant details
    const { rows: restaurants } = await pool.query(
      "SELECT email, name FROM users WHERE email=$1", [foodItem.restaurant_email]
    );
    
    if (restaurants.length === 0) {
      notificationLogger.warn(`📭 Restaurant not found: ${foodItem.restaurant_email}`);
      return;
    }
    
    const restaurant = restaurants[0];
    
    // Create email transporter
    const transporter = transporterFromEnv();
    const from = process.env.EMAIL_FROM || "FoodRescue <no-reply@foodrescue.local>";
    
    // Prepare email content
    const subject = "Your Food Has Been Claimed - FoodRescue";
    const htmlContent = `
      <div style="font-family:sans-serif;line-height:1.6;max-width:600px;margin:0 auto;">
        <h2 style="color:#10b981;">Good News! Your Food Has Been Claimed</h2>
        <p>Hello ${restaurant.name || 'Restaurant'},</p>
        <p>Great news! An organization has claimed your surplus food posting:</p>
        
        <div style="background:#f8fafc;padding:20px;border-radius:10px;margin:20px 0;">
          <h3 style="margin-top:0;color:#10b981;">${foodItem.title}</h3>
          <p><strong>Description:</strong> ${foodItem.description || 'No description provided'}</p>
          <p><strong>Quantity:</strong> ${foodItem.quantity || 'Not specified'}</p>
          <p><strong>Claimed by:</strong> ${organizationEmail}</p>
          <p><strong>Claimed at:</strong> ${new Date().toLocaleString()}</p>
        </div>
        
        <p>Please coordinate with the organization for pickup details.</p>
        <p>Thank you for helping reduce food waste!</p>
        <p>Best regards,<br>The FoodRescue Team</p>
        
        <hr style="margin:30px 0;border:0;border-top:1px solid #e2e8f0;">
        <p style="font-size:12px;color:#64748b;">
          This is an automated notification. Please do not reply to this email.
        </p>
      </div>
    `;
    
    // Send email to restaurant
    await transporter.sendMail({
      from,
      to: restaurant.email,
      subject,
      html: htmlContent
    });
    
    notificationLogger.info(`📧 Notification sent to restaurant: ${restaurant.email}`);
    
  } catch (error) {
    notificationLogger.error("❌ Failed to send notification to restaurant", {
      error: error.message,
      stack: error.stack
    });
    throw error;
  }
}

export { notifyOrganizationsOfNewFood, notifyRestaurantOfClaimedFood };