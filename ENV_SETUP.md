# Environment Variables Setup

## Required Environment Variables

Create a `.env` file in the root directory with the following variables:

```env
# MongoDB Connection
MONGODB_URI=mongodb://localhost:27017/location-tracking

# JWT Secret (use a strong random string in production)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production

# Server Port
PORT=3001

# Next.js Public Socket URL (for frontend)
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
```

## Production Setup

For production deployment:

1. **MongoDB**: Use MongoDB Atlas connection string
   ```
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/location-tracking
   ```

2. **JWT_SECRET**: Generate a strong random string
   ```bash
   # On Linux/Mac
   openssl rand -base64 32
   
   # Or use an online generator
   ```

3. **NEXT_PUBLIC_SOCKET_URL**: Set to your production backend URL
   ```
   NEXT_PUBLIC_SOCKET_URL=https://your-backend-domain.com
   ```

## Security Notes

- **Never commit `.env` files to version control**
- Use different `JWT_SECRET` values for development and production
- Keep `MONGODB_URI` secure, especially if it contains credentials
- `NEXT_PUBLIC_*` variables are exposed to the browser - don't put secrets here


