// Next.js injects NEXT_PUBLIC_* env vars at build time
// API_URL should point to the backend server (same as Socket.IO server)
const API_URL = typeof window !== 'undefined' 
  ? (window as any).__NEXT_DATA__?.env?.NEXT_PUBLIC_SOCKET_URL || 
    (process.env as any).NEXT_PUBLIC_SOCKET_URL || 
    'http://localhost:3001'
  : 'http://localhost:3001';

// Log API URL in development
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
  console.log('🔌 API URL:', API_URL);
}

export interface User {
  id: string;
  name: string;
  email: string;
  groupsJoined: string[];
}

export interface Group {
  id: string;
  groupName: string;
  groupCode: string;
  adminId: string;
  members: any[];
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

// Helper function to handle API errors
const handleResponse = async (response: Response) => {
  if (!response.ok) {
    let errorMessage = 'Request failed';
    try {
      const error = await response.json();
      errorMessage = error.error || errorMessage;
    } catch (e) {
      errorMessage = `HTTP ${response.status}: ${response.statusText}`;
    }
    throw new Error(errorMessage);
  }
  return response.json();
};

export const api = {
  async signup(name: string, email: string, password: string): Promise<AuthResponse> {
    try {
      const response = await fetch(`${API_URL}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });

      return await handleResponse(response);
    } catch (error: any) {
      console.error('Signup error:', error);
      if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        throw new Error(`Cannot connect to backend server at ${API_URL}. Make sure the server is running.`);
      }
      throw error;
    }
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      return await handleResponse(response);
    } catch (error: any) {
      console.error('Login error:', error);
      if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        throw new Error(`Cannot connect to backend server at ${API_URL}. Make sure the server is running.`);
      }
      throw error;
    }
  },

  async createGroup(token: string, groupName: string): Promise<{ group: Group }> {
    try {
      const response = await fetch(`${API_URL}/api/groups/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ groupName }),
      });

      return await handleResponse(response);
    } catch (error: any) {
      console.error('Create group error:', error);
      throw error;
    }
  },

  async joinGroup(token: string, groupCode: string): Promise<{ group: Group }> {
    try {
      const response = await fetch(`${API_URL}/api/groups/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ groupCode }),
      });

      return await handleResponse(response);
    } catch (error: any) {
      console.error('Join group error:', error);
      throw error;
    }
  },

  async getMyGroups(token: string): Promise<{ groups: Group[] }> {
    try {
      const response = await fetch(`${API_URL}/api/groups/my-groups`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      return await handleResponse(response);
    } catch (error: any) {
      console.error('Get groups error:', error);
      throw error;
    }
  },

  async getGroup(token: string, groupId: string): Promise<{ group: Group }> {
    try {
      const response = await fetch(`${API_URL}/api/groups/${groupId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      return await handleResponse(response);
    } catch (error: any) {
      console.error('Get group error:', error);
      throw error;
    }
  },

  async getChatMessages(token: string, groupId: string): Promise<{ messages: any[] }> {
    try {
      const response = await fetch(`${API_URL}/api/chat/${groupId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      return await handleResponse(response);
    } catch (error: any) {
      console.error('Get chat messages error:', error);
      throw error;
    }
  },
};

