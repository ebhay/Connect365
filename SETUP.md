# Quick Setup Guide

## Step 1: Install Dependencies

```bash
npm install
```

## Step 2: Set Up Environment Variables

Create a `.env` file in the root directory:

```env
MONGODB_URI=mongodb://localhost:27017/location-tracking
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
PORT=3001
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
```

See `ENV_SETUP.md` for detailed environment variable documentation.

## Step 3: Start MongoDB

Make sure MongoDB is running on your system:

**Windows:**
```bash
# If installed as a service, it should start automatically
# Or start manually:
mongod
```

**Linux/Mac:**
```bash
# Using Homebrew (Mac)
brew services start mongodb-community

# Using systemd (Linux)
sudo systemctl start mongod
```

**Or use MongoDB Atlas** (cloud-hosted):
- Create a free cluster at https://www.mongodb.com/cloud/atlas
- Get connection string and update `MONGODB_URI` in `.env`

## Step 4: Run the Application

You need **two terminals**:

### Terminal 1: Backend Server
```bash
npm run dev:server
```

**Note:** If `ts-node-dev` is not available, you can also use:
```bash
npm run server
```

You should see:
```
✅ MongoDB connected successfully
🚀 Server running on port 3001
📡 Socket.IO server ready
```

### Terminal 2: Frontend (Next.js)
```bash
npm run dev
```

You should see:
```
- ready started server on 0.0.0.0:3000
- Local:        http://localhost:3000
```

## Step 5: Access the Application

Open your browser and navigate to:
**http://localhost:3000**

## Troubleshooting

### MongoDB Connection Error
- Verify MongoDB is running: `mongosh` or `mongo`
- Check `MONGODB_URI` in `.env` is correct
- For MongoDB Atlas, ensure your IP is whitelisted

### Port Already in Use
- Change `PORT` in `.env` to a different port (e.g., 3002)
- Update `NEXT_PUBLIC_SOCKET_URL` accordingly

### Socket.IO Connection Failed
- Ensure backend server is running on the correct port
- Check `NEXT_PUBLIC_SOCKET_URL` matches backend URL
- Verify CORS settings in `server/index.ts`

### Location Not Working
- Allow location permissions in your browser
- Use HTTPS in production (geolocation requires secure context)

## Production Build

```bash
# Build Next.js
npm run build

# Start production server
npm start
```

For backend, use a process manager like PM2:
```bash
npm install -g pm2
pm2 start server/index.ts --interpreter ts-node
```

