/**
 * Mock Authentication for Testing
 * Allows quick access to dashboards without real Supabase setup
 * 
 * Usage: Set VITE_USE_MOCK_AUTH=true in .env to enable
 */

export interface MockUser {
  id: string;
  email: string;
  role: 'user' | 'tailor' | 'admin';
  name: string;
}

const MOCK_USERS: Record<string, MockUser> = {
  'user@test.com': {
    id: 'mock-user-1',
    email: 'user@test.com',
    role: 'user',
    name: 'Test User',
  },
  'tailor@test.com': {
    id: 'mock-tailor-1',
    email: 'tailor@test.com',
    role: 'tailor',
    name: 'Test Tailor',
  },
  'admin@test.com': {
    id: 'mock-admin-1',
    email: 'admin@test.com',
    role: 'admin',
    name: 'Test Admin',
  },
};

export const isMockAuthEnabled = () => {
  return import.meta.env.VITE_USE_MOCK_AUTH === 'true' || 
         import.meta.env.VITE_USE_MOCK_AUTH === '1';
};

export const mockLogin = (email: string, password: string): { success: boolean; user?: MockUser; error?: string } => {
  if (!isMockAuthEnabled()) {
    return { success: false, error: 'Mock auth not enabled' };
  }

  // Accept any password for mock users
  const user = MOCK_USERS[email.toLowerCase()];
  
  if (user) {
    // Store in localStorage
    localStorage.setItem('mock_auth_user', JSON.stringify(user));
    return { success: true, user };
  }

  // Auto-create user if email contains role
  if (email.toLowerCase().includes('tailor')) {
    const newUser: MockUser = {
      id: `mock-${Date.now()}`,
      email: email.toLowerCase(),
      role: 'tailor',
      name: email.split('@')[0],
    };
    localStorage.setItem('mock_auth_user', JSON.stringify(newUser));
    return { success: true, user: newUser };
  }

  if (email.toLowerCase().includes('admin')) {
    const newUser: MockUser = {
      id: `mock-${Date.now()}`,
      email: email.toLowerCase(),
      role: 'admin',
      name: email.split('@')[0],
    };
    localStorage.setItem('mock_auth_user', JSON.stringify(newUser));
    return { success: true, user: newUser };
  }

  // Default to user role
  const newUser: MockUser = {
    id: `mock-${Date.now()}`,
    email: email.toLowerCase(),
    role: 'user',
    name: email.split('@')[0],
  };
  localStorage.setItem('mock_auth_user', JSON.stringify(newUser));
  return { success: true, user: newUser };
};

export const mockSignup = (name: string, email: string, password: string): { success: boolean; user?: MockUser; error?: string } => {
  if (!isMockAuthEnabled()) {
    return { success: false, error: 'Mock auth not enabled' };
  }

  // Determine role from email or default to user
  let role: 'user' | 'tailor' | 'admin' = 'user';
  if (email.toLowerCase().includes('tailor')) role = 'tailor';
  if (email.toLowerCase().includes('admin')) role = 'admin';

  const newUser: MockUser = {
    id: `mock-${Date.now()}`,
    email: email.toLowerCase(),
    role,
    name,
  };

  localStorage.setItem('mock_auth_user', JSON.stringify(newUser));
  return { success: true, user: newUser };
};

export const getMockUser = (): MockUser | null => {
  if (!isMockAuthEnabled()) return null;
  
  const stored = localStorage.getItem('mock_auth_user');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  }
  return null;
};

export const mockLogout = () => {
  localStorage.removeItem('mock_auth_user');
};



