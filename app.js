// Enhanced UI components and utilities for FoodRescue app
class ui {
  // Enhanced Notification class with better styling
  static Notification = class {
    constructor(message, type = 'info') {
      this.message = message;
      this.type = type;
      this.id = 'notification-' + Date.now();
    }
    
    show() {
      // Remove any existing notifications
      const existing = document.querySelector('.notification');
      if (existing) existing.remove();
      
      // Create notification element
      const notification = document.createElement('div');
      notification.className = `notification notification-${this.type}`;
      notification.id = this.id;
      notification.innerHTML = `
        <div class="notification-content">
          ${this.message}
        </div>
        <button class="notification-close">&times;</button>
      `;
      
      // Add to document
      document.body.appendChild(notification);
      
      // Add close event
      notification.querySelector('.notification-close').addEventListener('click', () => {
        this.hide();
      });
      
      // Auto hide after 5 seconds
      setTimeout(() => {
        this.hide();
      }, 5000);
      
      return this;
    }
    
    hide() {
      const notification = document.getElementById(this.id);
      if (notification) {
        notification.style.opacity = '0';
        setTimeout(() => {
          if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
          }
        }, 300);
      }
    }
  };
  
  // Enhanced Modal class with better animations
  static Modal = class {
    constructor(title, content) {
      this.title = title;
      this.content = content;
      this.id = 'modal-' + Date.now();
    }
    
    show() {
      // Remove any existing modals
      const existing = document.querySelector('.modal');
      if (existing) existing.remove();
      
      // Create modal element
      const modal = document.createElement('div');
      modal.className = 'modal';
      modal.id = this.id;
      modal.innerHTML = `
        <div class="modal-overlay"></div>
        <div class="modal-container">
          <div class="modal-header">
            <h3>${this.title}</h3>
            <button class="modal-close">&times;</button>
          </div>
          <div class="modal-body">
            ${this.content}
          </div>
          <div class="modal-footer">
            <button class="btn ghost modal-cancel">Cancel</button>
            <button class="btn solid modal-confirm">Confirm</button>
          </div>
        </div>
      `;
      
      // Add to document
      document.body.appendChild(modal);
      
      // Add events
      const closeButtons = modal.querySelectorAll('.modal-close, .modal-cancel, .modal-overlay');
      closeButtons.forEach(button => {
        button.addEventListener('click', () => {
          this.hide();
        });
      });
      
      // Close on escape key
      const handleEscape = (e) => {
        if (e.key === 'Escape') {
          this.hide();
          document.removeEventListener('keydown', handleEscape);
        }
      };
      document.addEventListener('keydown', handleEscape);
      
      return this;
    }
    
    hide() {
      const modal = document.getElementById(this.id);
      if (modal) {
        modal.style.opacity = '0';
        setTimeout(() => {
          if (modal.parentNode) {
            modal.parentNode.removeChild(modal);
          }
        }, 300);
      }
    }
  };
}

// Enhanced API utilities with better error handling
class api {
  static async getJSON(url, options = {}) {
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  }
  
  static async postJSON(url, data, options = {}) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      body: JSON.stringify(data),
      ...options
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  }
  
  static async putJSON(url, data, options = {}) {
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      body: JSON.stringify(data),
      ...options
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  }
  
  static async deleteJSON(url, options = {}) {
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  }
}

// Enhanced initialization with better auth handling
document.addEventListener('DOMContentLoaded', () => {
  // Update UI based on authentication status
  updateAuthUI();
  
  // Set up logout button
  const logoutBtn = document.getElementById('btnLogout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      // Clear auth tokens
      localStorage.removeItem('FR_ACCESS_TOKEN');
      localStorage.removeItem('FR_REFRESH_TOKEN');
      localStorage.removeItem('FR_USER_ID');
      localStorage.removeItem('FR_USER_ROLE');
      localStorage.removeItem('FR_USER_EMAIL');
      localStorage.removeItem('FR_USER_NAME');
      // Redirect to home page
      window.location.href = '/index.html';
    });
  }
  
  // Set current year in footer
  const yearElements = document.querySelectorAll('#year');
  yearElements.forEach(element => {
    element.textContent = new Date().getFullYear();
  });
});

// Function to update UI based on authentication status
function updateAuthUI() {
  // Check if we have a token
  const token = localStorage.getItem('FR_ACCESS_TOKEN');
  let isAuthenticated = false;
  let userRole = null;
  
  if (token) {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      isAuthenticated = true;
      userRole = payload.role;
    } catch (e) {
      console.error('Failed to parse token:', e);
      // If token is invalid, clear it
      localStorage.removeItem('FR_ACCESS_TOKEN');
      localStorage.removeItem('FR_REFRESH_TOKEN');
      localStorage.removeItem('FR_USER_ID');
      localStorage.removeItem('FR_USER_ROLE');
      localStorage.removeItem('FR_USER_EMAIL');
      localStorage.removeItem('FR_USER_NAME');
    }
  }
  
  // Toggle auth-related elements
  const hideWhenAuth = document.querySelectorAll('.hide.authed');
  const hideWhenNotAuth = document.querySelectorAll('.hide:not(.authed)');
  const dashboardLinks = document.querySelectorAll('#linkDashboard');
  
  // Show/hide elements based on auth status
  hideWhenAuth.forEach(el => {
    if (isAuthenticated) {
      el.classList.remove('hide');
    } else {
      el.classList.add('hide');
    }
  });
  
  hideWhenNotAuth.forEach(el => {
    if (!isAuthenticated) {
      el.classList.remove('hide');
    } else {
      el.classList.add('hide');
    }
  });
  
  // Show dashboard link for authenticated users
  dashboardLinks.forEach(link => {
    if (isAuthenticated) {
      link.classList.remove('hide');
    } else {
      link.classList.add('hide');
    }
  });
  
  // Update navigation based on user role
  if (isAuthenticated && userRole) {
    const navLinks = document.querySelectorAll('.nav a');
    navLinks.forEach(link => {
      if (userRole === 'restaurant' && link.textContent === 'For Restaurants') {
        link.classList.add('active');
      } else if (userRole === 'organization' && link.textContent === 'For Organizations') {
        link.classList.add('active');
      }
    });
  }
}

// Dark mode handling is implemented in index.html directly
// This prevents conflicts with multiple dark mode implementations

// Enhanced mobile menu handling
function initMobileMenu() {
  const menuBtn = document.getElementById('menuBtn');
  const nav = document.querySelector('.nav');
  
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      nav.classList.toggle('show');
    });
  }
}

// Initialize mobile menu
initMobileMenu();

// Enhanced service worker registration
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js')
        .then(registration => {
          console.log('Service Worker registered with scope:', registration.scope);
        })
        .catch(registrationError => {
          console.log('Service Worker registration failed:', registrationError);
        });
    });
  }
}

// Register service worker
registerServiceWorker();