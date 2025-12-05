import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

export function transporterFromEnv(){
  const host = process.env.EMAIL_HOST || "sandbox.smtp.mailtrap.io";
  const port = parseInt(process.env.EMAIL_PORT || "587", 10);
  const user = process.env.MAIL_USER; 
  const pass = process.env.MAIL_PASS;
  
  if(!user || !pass) {
    throw new Error("MAIL_USER/MAIL_PASS missing. Set email credentials in .env");
  }
  
  // For production environments, use secure connection
  const isProduction = process.env.NODE_ENV === 'production';
  const secure = port === 465; // Only secure if port is 465
  
  return nodemailer.createTransport({ 
    host, 
    port, 
    secure, // true for 465, false for other ports
    auth: { user, pass },
    tls: {
      rejectUnauthorized: false // Set to true in production with valid certificates
    }
  });
}

export async function sendEmail(to, subject, html) {
  try {
    const transporter = transporterFromEnv();
    const from = process.env.EMAIL_FROM || "FoodRescue <no-reply@foodrescue.local>";
    
    await transporter.sendMail({ 
      from, 
      to, 
      subject, 
      html
    });
    
    return { success: true };
  } catch (error) {
    console.error("❌ Email sending error:", error);
    throw new Error(`Failed to send email: ${error.message}`);
  }
}