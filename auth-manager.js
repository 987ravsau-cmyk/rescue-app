// Authentication Manager
// Centralized authentication state management

class AuthManager {
  constructor() {
    this.accessToken = null;
    this.refreshToken = null;
    this.user = null;
    this.listeners = [];
    this.debug = window.debug || console;
    this.refreshTimer = null;
    this.isRefreshing = false;
    this.failedQueue = [];
    this.init();
  }
  
  init() {
    this.debug.log('AuthManager: Initializing');
    // Load auth state from localStorage
    this.loadAuthState();
    
    // Set up token refresh timer if authenticated
    if (this.isAuthenticated()) {
      this.scheduleTokenRefresh();
    }
    
    // Listen for storage changes (in case another tab updates auth state)
    window.addEventListener('storage', (e) => {
      this.debug.log('AuthManager: Storage event', e.key, e.newValue);
      if (e.key === 'FR_ACCESS_TOKEN' || e.key === 'FR_REFRESH_TOKEN') {
        this.loadAuthState();
        this.notifyListeners();
      }
    });
    
    // Listen for page visibility changes
    document.addEventListener('visibilitychange', () => {
      this.debug.log('AuthManager: Visibility change', document.hidden);
      if (!document.hidden) {
        this.loadAuthState();
        this.notifyListeners();
      }
    });
  }
  
  loadAuthState() {
    this.debug.log('AuthManager: Loading auth state');
    this.accessToken = localStorage.getItem('FR_ACCESS_TOKEN');
    this.refreshToken = localStorage.getItem('FR_REFRESH_TOKEN');
    this.debug.log('AuthManager: Tokens from localStorage', this.accessToken, this.refreshToken);
    
    if (this.accessToken) {
      try {
        const payload = JSON.parse(atob(this.accessToken.split('.')[1]));
        this.debug.log('AuthManager: Token payload', payload);
        
        // Check if this is placeholder data and clear it
        if (payload.email === 'placeholder@example.com' || payload.name === 'Placeholder User') {
          this.debug.log('AuthManager: Placeholder user data detected, clearing auth state');
          this.clearAuthState();
          return;
        }
        
        this.user = {
          id: payload.id,
          email: payload.email,
          role: payload.role,
          name: payload.name
        };
        this.debug.log('AuthManager: User from token', this.user);
      } catch (e) {
        this.debug.error('AuthManager: Failed to parse JWT token', e);
        this.clearAuthState();
      }
    } else {
      this.user = null;
    }
    
    this.debug.log('AuthManager: Final state', {
      isAuthenticated: this.isAuthenticated(),
      accessToken: this.accessToken,
      refreshToken: this.refreshToken,
      user: this.user
    });
  }
  
  isAuthenticated() {
    // Check if access token is still valid by examining its expiration
    if (!this.accessToken) return false;
    
    try {
      const payload = JSON.parse(atob(this.accessToken.split('.')[1]));
      const exp = payload.exp;
      
      // Check for placeholder data
      if (payload.email === 'placeholder@example.com' || payload.name === 'Placeholder User') {
        this.debug.log('AuthManager: Placeholder user data detected in isAuthenticated check');
        return false;
      }
      
      if (exp) {
        // Check if token is expired (exp is in seconds since epoch)
        const now = Math.floor(Date.now() / 1000);
        if (now >= exp) {
          this.debug.log('AuthManager: Access token is expired');
          return false;
        }
      }
    } catch (e) {
      this.debug.error('AuthManager: Error checking token expiration', e);
      return false;
    }
    
    const result = !!this.accessToken && !!this.user;
    this.debug.log('AuthManager: isAuthenticated', result);
    return result;
  }
  
  getUser() {
    this.debug.log('AuthManager: getUser', this.user);
    return this.user;
  }
  
  getUserId() {
    return this.user ? this.user.id : null;
  }
  
  getUserRole() {
    return this.user ? this.user.role : null;
  }
  
  getAccessToken() {
    this.debug.log('AuthManager: getAccessToken', this.accessToken);
    return this.accessToken;
  }
  
  getRefreshToken() {
    this.debug.log('AuthManager: getRefreshToken', this.refreshToken);
    return this.refreshToken;
  }
  
  async signIn(accessToken, refreshToken, user) {
    this.debug.log('AuthManager: signIn', accessToken, refreshToken, user);
    localStorage.setItem('FR_ACCESS_TOKEN', accessToken);
    localStorage.setItem('FR_REFRESH_TOKEN', refreshToken);
    
    // Store user data
    if (user) {
      localStorage.setItem('FR_USER_ID', user.id);
      localStorage.setItem('FR_USER_ROLE', user.role);
      localStorage.setItem('FR_USER_EMAIL', user.email);
      localStorage.setItem('FR_USER_NAME', user.name);
    }
    
    this.loadAuthState();
    this.scheduleTokenRefresh();
    this.notifyListeners();
  }
  
  signOut() {
    this.debug.log('AuthManager: signOut');
    // Clear refresh timer
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
    
    localStorage.removeItem('FR_ACCESS_TOKEN');
    localStorage.removeItem('FR_REFRESH_TOKEN');
    localStorage.removeItem('FR_USER_ID');
    localStorage.removeItem('FR_USER_ROLE');
    localStorage.removeItem('FR_USER_EMAIL');
    localStorage.removeItem('FR_USER_NAME');
    this.accessToken = null;
    this.refreshToken = null;
    this.user = null;
    this.notifyListeners();
  }
  
  // Enhanced token refresh with queue handling for concurrent requests
  async refreshAccessToken() {
    // If we're already refreshing, add to queue
    if (this.isRefreshing) {
      return new Promise((resolve, reject) => {
        this.failedQueue.push({ resolve, reject });
      });
    }
    
    // If no refresh token, sign out
    if (!this.refreshToken) {
      this.debug.log('AuthManager: No refresh token available');
      this.signOut();
      return Promise.reject(new Error('No refresh token'));
    }
    
    this.isRefreshing = true;
    
    try {
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ refreshToken: this.refreshToken })
      });
      
      const data = await response.json();
      
      if (response.ok && data.accessToken && data.refreshToken) {
        this.debug.log('AuthManager: Token refresh successful');
        this.accessToken = data.accessToken;
        this.refreshToken = data.refreshToken;
        this.user = data.user;
        localStorage.setItem('FR_ACCESS_TOKEN', this.accessToken);
        localStorage.setItem('FR_REFRESH_TOKEN', this.refreshToken);
        this.scheduleTokenRefresh();
        this.notifyListeners();
        
        // Resolve all queued promises
        this.failedQueue.forEach(({ resolve }) => resolve(this.accessToken));
        this.failedQueue = [];
        
        return this.accessToken;
      } else {
        throw new Error(data.error || 'Token refresh failed');
      }
    } catch (error) {
      this.debug.error('AuthManager: Token refresh failed', error);
      this.signOut();
      
      // Reject all queued promises
      this.failedQueue.forEach(({ reject }) => reject(error));
      this.failedQueue = [];
      
      return Promise.reject(error);
    } finally {
      this.isRefreshing = false;
    }
  }
  
  scheduleTokenRefresh() {
    // Clear existing timer
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
    }
    
    // Schedule refresh 10 minutes before token expires
    // (assuming 15-minute token lifetime)
    this.refreshTimer = setTimeout(() => {
      this.refreshAccessToken().catch(error => {
        this.debug.error('AuthManager: Scheduled token refresh failed', error);
      });
    }, 5 * 60 * 1000); // 5 minutes
  }
  
  addListener(callback) {
    this.listeners.push(callback);
  }
  
  removeListener(callback) {
    const index = this.listeners.indexOf(callback);
    if (index !== -1) {
      this.listeners.splice(index, 1);
    }
  }
  
  notifyListeners() {
    this.listeners.forEach(callback => {
      try {
        callback(this.isAuthenticated(), this.user);
      } catch (error) {
        this.debug.error('AuthManager: Error in listener callback', error);
      }
    });
  }
  
  // New methods for Supabase Auth integration
  async supabaseSignIn(email, password) {
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
      });
      
      const data = await response.json();
      
      if (response.ok && data.accessToken) {
        this.signIn(data.accessToken, data.refreshToken, data.user);
        return { success: true, user: data.user };
      } else {
        return { success: false, error: data.error };
      }
    } catch (error) {
      this.debug.error('AuthManager: Supabase sign in failed', error);
      return { success: false, error: error.message };
    }
  }
  
  async supabaseSignUp(email, password, name, role) {
    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password, name, role })
      });
      
      const data = await response.json();
      
      if (response.ok && data.accessToken) {
        this.signIn(data.accessToken, data.refreshToken, data.user);
        return { success: true, user: data.user };
      } else {
        return { success: false, error: data.error };
      }
    } catch (error) {
      this.debug.error('AuthManager: Supabase sign up failed', error);
      return { success: false, error: error.message };
    }
  }
  
  // Redirect based on user role
  redirectToDashboard() {
    if (!this.user) return;
    
    switch (this.user.role) {
      case 'restaurant':
        window.location.href = '/add-food.html';
        break;
      case 'organization':
        window.location.href = '/browse-food.html';
        break;
      case 'volunteer':
        window.location.href = '/events.html';
        break;
      default:
        window.location.href = '/dashboard.html';
        break;
    }
  }
  
  clearAuthState() {
    this.debug.log('AuthManager: Clearing auth state');
    this.accessToken = null;
    this.refreshToken = null;
    this.user = null;
    
    // Clear localStorage items
    localStorage.removeItem('FR_ACCESS_TOKEN');
    localStorage.removeItem('FR_REFRESH_TOKEN');
    localStorage.removeItem('FR_USER_ID');
    localStorage.removeItem('FR_USER_ROLE');
    localStorage.removeItem('FR_USER_EMAIL');
    localStorage.removeItem('FR_USER_NAME');
  }
}

// Create global instance
const authManager = new AuthManager();

// Export for use in other modules
window.authManager = authManager;