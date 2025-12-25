# Group Location Sharing Web Application

A production-ready, real-time group location sharing application built with Next.js, Node.js, Express, MongoDB, and Socket.IO. This application allows users to create or join groups, share their locations in real-time, communicate via group chat, and send emergency alerts.

## 🚀 Features

### Core Functionality
- **User Authentication**: Secure signup and login with JWT-based authentication
- **Group Management**: Create groups with unique 7-digit codes or join existing groups
- **Real-time Location Sharing**: Share location updates with group members via Socket.IO
- **Group Chat**: Communicate with group members through real-time chat (last 10 messages persisted)
- **Emergency Alerts**: Broadcast emergency notifications to selected groups
- **Route Visualization**: View routes between your location and selected group members on an interactive map
- **Online/Offline Status**: Real-time presence indicators for group members

### Technical Highlights
- **Rate Limiting**: Socket-level throttling to prevent excessive location updates
- **Optimized Database Writes**: Location saved only on disconnect or emergency (not continuously)
- **JWT Authentication**: Secure authentication for both REST APIs and Socket.IO connections
- **Socket.IO Rooms**: Each group corresponds to a socket room for efficient message routing
- **Leaflet Maps**: Interactive maps using OpenStreetMap tiles

## 📋 Prerequisites

- Node.js 18+ and npm/yarn
- MongoDB (local installation or MongoDB Atlas)
- Modern web browser with geolocation support

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   cd "Location Tracking"
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**

   Create a `.env` file in the root directory:
   ```env
   MONGODB_URI=mongodb://localhost:27017/location-tracking
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   PORT=3001
   NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
   ```

   **Important**: Replace `JWT_SECRET` with a strong, random string in production.

4. **Start MongoDB**
   
   Make sure MongoDB is running on your system. If using MongoDB Atlas, update `MONGODB_URI` accordingly.

5. **Run the development server**

   In separate terminals:

   **Terminal 1 - Backend Server (Socket.IO + Express)**
   ```bash
   npm run dev:server
   ```
   
   **Note:** If you encounter issues, try:
   ```bash
   npm run server
   ```

   **Terminal 2 - Next.js Frontend**
   ```bash
   npm run dev
   ```

6. **Access the application**
   
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## 📁 Project Structure

```
Location Tracking/
├── app/                    # Next.js App Router pages
│   ├── auth/              # Authentication page
│   ├── dashboard/         # Main dashboard with map and chat
│   ├── layout.tsx         # Root layout
│   ├── page.tsx           # Home/redirect page
│   └── globals.css        # Global styles
├── components/            # React components
│   ├── MapView.tsx        # Leaflet map component
│   └── ChatPanel.tsx      # Chat interface component
├── lib/                   # Client-side utilities
│   ├── api.ts             # REST API client functions
│   ├── auth.ts            # Authentication helpers
│   └── socket.ts          # Socket.IO client
├── server/                # Backend server
│   ├── index.ts           # Express + Socket.IO server
│   ├── models/            # MongoDB schemas
│   │   ├── User.ts
│   │   ├── Group.ts
│   │   ├── ChatMessage.ts
│   │   └── Emergency.ts
│   ├── routes/            # REST API routes
│   │   ├── auth.ts        # Authentication endpoints
│   │   ├── groups.ts      # Group management endpoints
│   │   └── chat.ts        # Chat endpoints
│   ├── socket/            # Socket.IO handlers
│   │   └── handlers.ts    # Socket event handlers
│   ├── middleware/        # Express middleware
│   │   ├── auth.ts        # JWT authentication middleware
│   │   └── socketAuth.ts  # Socket.IO authentication
│   └── utils/             # Utility functions
│       ├── jwt.ts         # JWT token utilities
│       └── db.ts          # MongoDB connection
├── package.json
├── tsconfig.json
├── tsconfig.server.json
├── next.config.js
└── README.md
```

## 🔐 Environment Variables

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/location-tracking` |
| `JWT_SECRET` | Secret key for JWT token signing | `your-super-secret-jwt-key` |
| `PORT` | Backend server port | `3001` |
| `NEXT_PUBLIC_SOCKET_URL` | Socket.IO server URL (for frontend) | `http://localhost:3001` |

### Environment Setup

1. **Development**: Create `.env` file in the root directory
2. **Production**: Set environment variables in your hosting platform (Vercel, Railway, etc.)

## 🏗️ Architecture

### Backend Architecture

1. **Express Server** (`server/index.ts`)
   - REST API endpoints for authentication and group management
   - Socket.IO server for real-time communication
   - CORS configuration for frontend communication

2. **Authentication Flow**
   - JWT tokens issued on login/signup
   - Token verified for REST API requests via `authenticate` middleware
   - Token verified for Socket.IO connections via `socketAuth` middleware

3. **Socket.IO Architecture**
   - Each group maps to a socket room: `group:{groupId}`
   - Users automatically join all their group rooms on connection
   - Location updates broadcast only to group room members
   - Rate limiting prevents excessive location broadcasts (3-second throttle)

4. **Database Optimization**
   - Location updates stored in memory during active session
   - Location persisted to MongoDB:
     - On socket disconnect (single write)
     - On emergency trigger
     - Periodically (every 30 seconds) during active session
   - Chat messages limited to last 10 per group (circular buffer)

### Frontend Architecture

1. **Next.js App Router**
   - Server-side routing with TypeScript
   - Client components for interactive features

2. **State Management**
   - React hooks for local state
   - localStorage for authentication tokens
   - Socket.IO client for real-time updates

3. **Map Integration**
   - Leaflet for map rendering
   - OpenStreetMap tiles
   - Real-time marker updates
   - Polyline routing between users

## 🔌 API Endpoints

### Authentication

- `POST /api/auth/signup` - Create new user account
  ```json
  {
    "name": "John Doe",
    "email": "john@example.com",
    "password": "password123"
  }
  ```

- `POST /api/auth/login` - Login user
  ```json
  {
    "email": "john@example.com",
    "password": "password123"
  }
  ```

### Groups

- `POST /api/groups/create` - Create a new group (requires auth)
  ```json
  {
    "groupName": "Family"
  }
  ```

- `POST /api/groups/join` - Join a group by code (requires auth)
  ```json
  {
    "groupCode": "1234567"
  }
  ```

- `GET /api/groups/my-groups` - Get user's groups (requires auth)

- `GET /api/groups/:groupId` - Get group details (requires auth)

### Chat

- `GET /api/chat/:groupId` - Get last 10 messages for a group (requires auth)

## 📡 Socket.IO Events

### Client → Server

- `location-update` - Send location update
  ```json
  {
    "latitude": 40.7128,
    "longitude": -74.0060,
    "groupId": "group_id"
  }
  ```

- `chat-message` - Send chat message
  ```json
  {
    "groupId": "group_id",
    "message": "Hello!"
  }
  ```

- `emergency` - Trigger emergency alert
  ```json
  {
    "groupId": "group_id",
    "message": "Need help!"
  }
  ```

- `request-locations` - Request current locations of group members
  ```json
  {
    "groupId": "group_id"
  }
  ```

### Server → Client

- `connected` - Connection confirmed
- `location-update` - Location update from group member
- `chat-message` - New chat message
- `emergency` - Emergency alert from group member
- `locations-response` - Response to location request
- `user-online` - User came online
- `user-offline` - User went offline

## 🗄️ Database Schema

### User Model
```typescript
{
  name: string;
  email: string (unique);
  passwordHash: string;
  groupsJoined: ObjectId[];
  online: boolean;
  lastSeen: Date;
  lastLocation: {
    latitude: number;
    longitude: number;
  };
  createdAt: Date;
}
```

### Group Model
```typescript
{
  groupName: string;
  adminId: ObjectId;
  groupCode: string (unique, 7 digits);
  members: ObjectId[];
  createdAt: Date;
}
```

### ChatMessage Model
```typescript
{
  groupId: ObjectId;
  userId: ObjectId;
  userName: string;
  message: string;
  timestamp: Date;
}
```

### Emergency Model
```typescript
{
  userId: ObjectId;
  groupId: ObjectId;
  location: {
    latitude: number;
    longitude: number;
  };
  message?: string;
  timestamp: Date;
}
```

## 🔒 Security Features

1. **Password Hashing**: bcrypt with salt rounds (10)
2. **JWT Authentication**: Secure token-based authentication
3. **Input Validation**: Server-side validation for all inputs
4. **Rate Limiting**: Socket-level throttling for location updates
5. **Authorization**: Group membership verification for all operations

## 🚨 Emergency Feature

The emergency feature allows users to:
1. Select a group from their joined groups
2. Optionally add an emergency message
3. Broadcast emergency alert to all group members
4. Alert includes:
   - User ID and name
   - Last known location
   - Emergency message (optional)
   - Timestamp

Emergency events are persisted in the database for audit purposes.

## 🗺️ Map Features

- **Real-time Markers**: Green markers for online users, red for offline
- **Current Location**: Blue marker for your current position
- **Route Visualization**: Blue polyline connecting your location to selected member
- **Auto-zoom**: Map automatically adjusts to show all visible markers

## 🧪 Testing the Application

1. **Create Multiple Accounts**
   - Sign up with different email addresses
   - Login to each account in different browser windows/tabs

2. **Create and Join Groups**
   - Create a group from one account
   - Note the 7-digit group code
   - Join the group from another account using the code

3. **Test Location Sharing**
   - Allow location permissions in browser
   - Location updates broadcast every 3 seconds (throttled)
   - Markers update in real-time on all connected clients

4. **Test Chat**
   - Send messages in the chat panel
   - Messages appear in real-time for all group members
   - Only last 10 messages are persisted

5. **Test Emergency**
   - Click emergency button
   - Alert appears for all group members
   - Emergency event saved to database

## 📝 Production Deployment

### Backend Deployment

1. Set environment variables on your hosting platform
2. Build and start the server:
   ```bash
   npm run build
   npm start
   ```

### Frontend Deployment

1. Set `NEXT_PUBLIC_SOCKET_URL` to your backend URL
2. Deploy to Vercel, Netlify, or similar:
   ```bash
   npm run build
   npm start
   ```

### MongoDB

- Use MongoDB Atlas for cloud-hosted database
- Update `MONGODB_URI` with Atlas connection string
- Ensure network access is configured correctly

## 🐛 Troubleshooting

### Socket.IO Connection Issues
- Verify `NEXT_PUBLIC_SOCKET_URL` matches backend URL
- Check CORS configuration in `server/index.ts`
- Ensure backend server is running

### Location Not Updating
- Check browser geolocation permissions
- Verify location updates are being sent (check browser console)
- Ensure user is a member of the selected group

### Database Connection Errors
- Verify MongoDB is running
- Check `MONGODB_URI` is correct
- Ensure network access if using MongoDB Atlas

## 📚 Technologies Used

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript
- **Backend**: Node.js, Express, Socket.IO
- **Database**: MongoDB, Mongoose
- **Authentication**: JWT, bcrypt
- **Maps**: Leaflet, React-Leaflet, OpenStreetMap
- **Styling**: CSS3 (custom)

## 👨‍💻 Development Notes

- This is a final-year engineering project
- Code follows production-ready standards
- All secrets use environment variables
- Comprehensive error handling throughout
- Scalable architecture for future enhancements

## 📄 License

This project is created for educational purposes as a final-year engineering project.

## 🤝 Contributing

This is a final-year project. For questions or improvements, please contact the project maintainer.

---

**Built with ❤️ for Real-time Location Sharing**

