# FoodRescue

Connect restaurants with surplus food to organizations that can distribute it to those in need.

## Quick Start

1. Install dependencies:
   ```
   npm install
   ```

2. Start the development server:
   ```
   npm run dev
   ```

3. Access the application:
   - Local development: http://localhost:8080
   - LAN access: http://[your-ip]:8080 (from other devices on the same network)

## Public Access with Tunnel

To make the app accessible from anywhere using a public URL:

```
npm run tunnel
```

This will:
1. Start the FoodRescue server on port 8080
2. Create an ngrok tunnel to expose it publicly
3. Display a public HTTPS URL (e.g., https://foodrescue.ngrok-free.app)

You can then access the app from any device using this public URL with full functionality:
- Responsive design works on mobile, tablet, and desktop
- All API endpoints work correctly
- Authentication and login features work
- Real-time notifications via WebSocket

## Features

- Post and browse food listings
- User authentication with OTP email verification
- Real-time notifications
- Messaging system
- Volunteer coordination
- Impact tracking

## Environment Variables

The application uses the following environment variables (configured in `.env`):

- `PORT`: Server port (default: 8080)
- `NODE_ENV`: Environment (development/production)
- `DATABASE_URL`: PostgreSQL database connection string
- `JWT_SECRET`: Secret for JWT token signing
- `EMAIL_HOST`: SMTP server for email sending
- `EMAIL_PORT`: SMTP server port
- `MAIL_USER`: SMTP username
- `MAIL_PASS`: SMTP password
- `SERVER_URL`: Internal server URL (default: http://localhost:8080)
- `PUBLIC_URL`: Public URL when using tunnel (e.g., https://foodrescue.ngrok-free.app)