/**
 * API Client for StitchMate Backend
 * Handles all HTTP requests to the backend API
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

// Token storage keys
const ACCESS_TOKEN_KEY = 'stitchmate_access_token';
const REFRESH_TOKEN_KEY = 'stitchmate_refresh_token';

/**
 * Get stored access token
 */
export const getAccessToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY);
};

/**
 * Get stored refresh token
 */
export const getRefreshToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
};

/**
 * Store tokens
 */
export const setTokens = (accessToken: string, refreshToken: string): void => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
};

/**
 * Clear tokens
 */
export const clearTokens = (): void => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
};

/**
 * API Error class
 */
export class APIError extends Error {
  constructor(
    public status: number,
    public message: string,
    public detail?: string
  ) {
    super(message);
    this.name = 'APIError';
  }
}

/**
 * Make API request with authentication
 */
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAccessToken();
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = `${API_BASE_URL}${endpoint}`;
  
  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    // Handle token refresh on 401
    if (response.status === 401 && token) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        // Retry request with new token
        headers['Authorization'] = `Bearer ${getAccessToken()}`;
        const retryResponse = await fetch(url, {
          ...options,
          headers,
        });
        if (!retryResponse.ok) {
          throw new APIError(
            retryResponse.status,
            'Request failed after token refresh',
            await retryResponse.text().catch(() => '')
          );
        }
        return retryResponse.json();
      } else {
        // Token refresh failed, clear tokens
        clearTokens();
        throw new APIError(401, 'Authentication failed');
      }
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: response.statusText }));
      throw new APIError(
        response.status,
        errorData.detail || errorData.message || 'Request failed',
        errorData.detail
      );
    }

    return response.json();
  } catch (error) {
    if (error instanceof APIError) {
      throw error;
    }
    throw new APIError(0, 'Network error', (error as Error).message);
  }
}

/**
 * Refresh access token
 */
async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    if (!response.ok) {
      return false;
    }

    const data = await response.json();
    setTokens(data.access_token, data.refresh_token);
    return true;
  } catch {
    return false;
  }
}

/**
 * Authentication API
 */
export const authAPI = {
  /**
   * Sign up a new user
   */
  signup: async (data: {
    fullName: string;
    username?: string;
    email: string;
    password: string;
  }) => {
    const response = await apiRequest<{
      message: string;
      user: {
        id: string;
        email: string;
        fullName: string;
        username?: string;
        role: string;
      };
      access_token: string;
      refresh_token: string;
    }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(data),
    });

    // Store tokens
    if (response.access_token && response.refresh_token) {
      setTokens(response.access_token, response.refresh_token);
    }

    return response;
  },

  /**
   * Login user
   */
  login: async (data: { email: string; password: string }) => {
    const response = await apiRequest<{
      message: string;
      user: {
        id: string;
        email: string;
        fullName: string;
        username?: string;
        role: string;
      };
      access_token: string;
      refresh_token: string;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });

    // Store tokens
    if (response.access_token && response.refresh_token) {
      setTokens(response.access_token, response.refresh_token);
    }

    return response;
  },

  /**
   * Get current user info
   */
  getMe: async () => {
    return apiRequest<{
      id: string;
      email: string;
      fullName: string;
      username?: string;
      role: string;
      phone?: string;
      avatar_url?: string;
    }>('/api/auth/me', {
      method: 'GET',
    });
  },

  /**
   * Google OAuth sign-in (initiates OAuth flow via backend)
   */
  googleSignIn: async () => {
    const response = await apiRequest<{
      message: string;
      url?: string;
    }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({}), // Empty body to get OAuth URL
    });
    return response;
  },

  /**
   * Logout (clear tokens)
   */
  logout: () => {
    clearTokens();
  },
};

/**
 * Tailor API
 */
export const tailorAPI = {
  /**
   * Submit tailor application
   */
  apply: async (data: {
    fullName: string;
    phoneNumber: string;
    location: string;
    tailoringExperience: number;
    skills?: string;
    portfolioImages?: string[];
  }) => {
    return apiRequest<{
      message: string;
      application: {
        id: string;
        userId: string;
        fullName: string;
        phoneNumber: string;
        location: string;
        tailoringExperience: number;
        skills: string[];
        portfolioImages: string[];
        applicationStatus: string;
        createdAt: string;
      };
    }>('/api/tailor/apply', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Get application status
   */
  getApplicationStatus: async () => {
    return apiRequest<{
      hasApplication: boolean;
      application?: {
        id: string;
        status: string;
        shopName: string;
        shopAddress: string;
        phone: string;
        yearsExperience: number;
        specializations: string[];
        portfolioUrl?: string;
        adminNotes?: string;
        createdAt: string;
        reviewedAt?: string;
      };
    }>('/api/tailor/application/status', {
      method: 'GET',
    });
  },
};
