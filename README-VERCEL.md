# Deploying FoodRescue to Vercel

This guide explains how to deploy the FoodRescue application to Vercel.

## Prerequisites

1. A Vercel account (free at [vercel.com](https://vercel.com))
2. The Vercel CLI installed: `npm install -g vercel`
3. A Supabase account for the database

## Deployment Steps

### 1. Prepare Environment Variables

Before deploying, you'll need to set up the following environment variables in your Vercel project:

```
DATABASE_URL=your_supabase_postgres_connection_string
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_KEY=your_supabase_service_key
JWT_SECRET=your_jwt_secret_key
```

### 2. Deploy via Vercel CLI

1. Navigate to your project directory:
   ```
   cd deployment
   ```

2. Login to Vercel:
   ```
   vercel login
   ```

3. Deploy the project:
   ```
   vercel
   ```

### 3. Deploy via Git Integration

1. Push your code to GitHub/GitLab/Bitbucket
2. Connect your repository to Vercel
3. Set the environment variables in the Vercel dashboard
4. Deploy!

## Important Notes

### Frontend vs Backend
- Static files (HTML, CSS, JS) are served from the `/public` directory
- API endpoints are handled by serverless functions in `/api`

### Database
The application uses Supabase PostgreSQL. Ensure your Supabase project is set up correctly and the connection details are provided as environment variables.

### Real-time Features
Socket.IO real-time features may require additional configuration for Vercel's serverless environment.

## Troubleshooting

### Common Issues

1. **Module not found errors**: Ensure all dependencies are listed in package.json
2. **Environment variables not loading**: Check that they're correctly set in the Vercel dashboard
3. **CORS issues**: Vercel's CORS settings may need adjustment
4. **File upload issues**: Vercel has limits on serverless function execution time and payload size

### Support
If you encounter issues, check the Vercel documentation or contact their support team.