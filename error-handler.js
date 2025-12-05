// Centralized error handling utility

class ErrorHandler {
  constructor() {
    this.debug = window.debug || console;
  }
  
  // Handle API errors
  async handleApiError(response, defaultErrorMessage = 'An error occurred') {
    let errorData;
    
    try {
      errorData = await response.json();
    } catch (e) {
      // If JSON parsing fails, use text
      try {
        const text = await response.text();
        errorData = { error: text || defaultErrorMessage };
      } catch (e2) {
        errorData = { error: defaultErrorMessage };
      }
    }
    
    const errorMessage = errorData.error || errorData.message || defaultErrorMessage;
    this.debug.error('API Error:', errorMessage, errorData);
    
    // Show user-friendly error message
    this.showNotification(errorMessage, 'error');
    
    return { success: false, error: errorMessage, details: errorData };
  }
  
  // Show notification to user
  showNotification(message, type = 'info') {
    // Remove any existing notifications
    const existing = document.querySelector('.notification');
    if (existing) existing.remove();
    
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    
    // Add to document
    document.body.appendChild(notification);
    
    // Show notification
    setTimeout(() => {
      notification.classList.add('show');
    }, 100);
    
    // Hide after 3 seconds
    setTimeout(() => {
      notification.classList.remove('show');
      setTimeout(() => {
        notification.remove();
      }, 300);
    }, 3000);
  }
  
  // Log error with context
  logError(error, context = '') {
    this.debug.error(`Error ${context}:`, error);
    
    // In production, you might want to send this to a logging service
    if (process.env.NODE_ENV === 'production') {
      // Example: send to logging service
      // sendToLoggingService({ error: error.message, stack: error.stack, context });
    }
  }
  
  // Handle network errors
  handleNetworkError(error) {
    this.debug.error('Network Error:', error);
    this.showNotification('Network error. Please check your connection.', 'error');
    return { success: false, error: 'Network error' };
  }
  
  // Handle unexpected errors
  handleUnexpectedError(error) {
    this.debug.error('Unexpected Error:', error);
    this.showNotification('An unexpected error occurred. Please try again.', 'error');
    return { success: false, error: 'Unexpected error' };
  }
}

// Create global instance
const errorHandler = new ErrorHandler();

// Export for use in other modules
window.errorHandler = errorHandler;