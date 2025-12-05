// UI Components for enhanced user experience

// Create a modal component
class Modal {
  constructor(id, title, content) {
    this.id = id;
    this.title = title;
    this.content = content;
    this.element = null;
  }
  
  create() {
    // Remove existing modal with same ID
    const existing = document.getElementById(this.id);
    if (existing) existing.remove();
    
    // Create modal element
    this.element = document.createElement('div');
    this.element.id = this.id;
    this.element.className = 'modal';
    
    this.element.innerHTML = `
      <div class="modal-content">
        <div class="modal-header">
          <h3 class="modal-title">${this.title}</h3>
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
    document.body.appendChild(this.element);
    
    // Add event listeners
    this.element.querySelector('.modal-close').addEventListener('click', () => this.close());
    this.element.querySelector('.modal-cancel').addEventListener('click', () => this.close());
    
    return this.element;
  }
  
  show() {
    if (!this.element) {
      this.create();
    }
    this.element.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }
  
  close() {
    if (this.element) {
      this.element.style.display = 'none';
      document.body.style.overflow = 'auto';
    }
  }
  
  onConfirm(callback) {
    if (this.element) {
      this.element.querySelector('.modal-confirm').addEventListener('click', callback);
    }
  }
}

// Create a notification component
class Notification {
  constructor(message, type = 'info', duration = 3000) {
    this.message = message;
    this.type = type;
    this.duration = duration;
    this.element = null;
  }
  
  show() {
    // Remove any existing notifications
    const existing = document.querySelector('.notification');
    if (existing) existing.remove();
    
    // Create notification element
    this.element = document.createElement('div');
    this.element.className = `notification notification-${this.type}`;
    this.element.textContent = this.message;
    
    // Add to document
    document.body.appendChild(this.element);
    
    // Show notification
    setTimeout(() => {
      this.element.classList.add('show');
    }, 100);
    
    // Hide after duration
    setTimeout(() => {
      this.hide();
    }, this.duration);
  }
  
  hide() {
    if (this.element) {
      this.element.classList.remove('show');
      setTimeout(() => {
        if (this.element) {
          this.element.remove();
        }
      }, 300);
    }
  }
}

// Create a loading spinner component
class LoadingSpinner {
  constructor(containerId = null) {
    this.containerId = containerId;
    this.element = null;
  }
  
  show() {
    // Remove existing spinner
    const existing = document.querySelector('.loading-spinner');
    if (existing) existing.remove();
    
    // Create spinner element
    this.element = document.createElement('div');
    this.element.className = 'loading-spinner';
    this.element.innerHTML = `
      <div class="spinner"></div>
      <p>Loading...</p>
    `;
    
    if (this.containerId) {
      const container = document.getElementById(this.containerId);
      if (container) {
        container.appendChild(this.element);
      }
    } else {
      document.body.appendChild(this.element);
    }
  }
  
  hide() {
    if (this.element) {
      this.element.remove();
    }
  }
}

// Debounce function to limit how often a function can be called
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// Throttle function to limit how often a function can be called
function throttle(func, limit) {
  let inThrottle;
  return function() {
    const args = arguments;
    const context = this;
    if (!inThrottle) {
      func.apply(context, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

// Export components
window.ui = {
  Modal,
  Notification,
  LoadingSpinner,
  debounce,
  throttle
};