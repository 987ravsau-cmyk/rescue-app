// UI utility functions for FoodRescue

// Notification system
class Notification {
  constructor(message, type = 'info') {
    this.message = message;
    this.type = type;
    this.id = 'notification-' + Date.now();
  }
  
  show() {
    // Remove any existing notifications
    const existing = document.querySelector('.notification-toast');
    if (existing) existing.remove();
    
    // Create notification element
    const toast = document.createElement('div');
    toast.className = `notification-toast ${this.type}`;
    toast.id = this.id;
    toast.innerHTML = `
      <div class="notification-content">
        <i class="fas ${this.getIcon()}"></i>
        <span>${this.message}</span>
      </div>
      <button class="notification-close">&times;</button>
    `;
    
    // Add to document
    document.body.appendChild(toast);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
      this.remove();
    }, 5000);
    
    // Add close event
    toast.querySelector('.notification-close').addEventListener('click', () => {
      this.remove();
    });
    
    // Trigger animation
    setTimeout(() => {
      toast.classList.add('show');
    }, 10);
  }
  
  getIcon() {
    switch (this.type) {
      case 'success': return 'fa-check-circle';
      case 'error': return 'fa-exclamation-circle';
      case 'warning': return 'fa-exclamation-triangle';
      default: return 'fa-info-circle';
    }
  }
  
  remove() {
    const toast = document.getElementById(this.id);
    if (toast) {
      toast.classList.remove('show');
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }
  }
}

// Loading skeleton utilities
class LoadingSkeleton {
  static createCardSkeleton() {
    return `
      <div class="card skeleton-card">
        <div class="skeleton-image"></div>
        <div class="skeleton-content">
          <div class="skeleton-line skeleton-title"></div>
          <div class="skeleton-line skeleton-text"></div>
          <div class="skeleton-line skeleton-text short"></div>
          <div class="skeleton-actions">
            <div class="skeleton-button"></div>
            <div class="skeleton-button secondary"></div>
          </div>
        </div>
      </div>
    `;
  }
  
  static createListSkeleton(count = 3) {
    let html = '';
    for (let i = 0; i < count; i++) {
      html += this.createCardSkeleton();
    }
    return html;
  }
  
  static showSkeleton(containerId) {
    const container = document.getElementById(containerId);
    if (container) {
      container.innerHTML = this.createListSkeleton();
      container.classList.add('skeleton-loading');
    }
  }
  
  static hideSkeleton(containerId) {
    const container = document.getElementById(containerId);
    if (container) {
      container.classList.remove('skeleton-loading');
    }
  }
}

// Form validation utilities
class FormValidator {
  static validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  }
  
  static validatePhone(phone) {
    const re = /^\+?[\d\s\-\(\)]{10,}$/;
    return re.test(phone);
  }
  
  static validatePassword(password) {
    return password.length >= 6;
  }
  
  static validateRequired(value) {
    return value && value.trim().length > 0;
  }
  
  static showError(inputId, message) {
    const input = document.getElementById(inputId);
    if (input) {
      input.classList.add('error');
      let errorElement = input.parentNode.querySelector('.error-message');
      if (!errorElement) {
        errorElement = document.createElement('div');
        errorElement.className = 'error-message';
        input.parentNode.appendChild(errorElement);
      }
      errorElement.textContent = message;
    }
  }
  
  static clearError(inputId) {
    const input = document.getElementById(inputId);
    if (input) {
      input.classList.remove('error');
      const errorElement = input.parentNode.querySelector('.error-message');
      if (errorElement) {
        errorElement.remove();
      }
    }
  }
  
  static validateField(inputId, validationFn, errorMessage) {
    const input = document.getElementById(inputId);
    if (input) {
      const isValid = validationFn(input.value);
      if (!isValid) {
        this.showError(inputId, errorMessage);
        return false;
      } else {
        this.clearError(inputId);
        return true;
      }
    }
    return false;
  }
}

// Review modal
class ReviewModal {
  static show(foodId, foodTitle) {
    // Remove any existing modals
    const existing = document.querySelector('.review-modal');
    if (existing) existing.remove();
    
    // Create modal element
    const modal = document.createElement('div');
    modal.className = 'review-modal';
    modal.innerHTML = `
      <div class="review-modal-content">
        <div class="review-modal-header">
          <h2>Review: ${foodTitle}</h2>
          <button class="review-modal-close">&times;</button>
        </div>
        <div class="review-modal-body">
          <div class="form-group">
            <label>Rating</label>
            <div class="star-rating">
              <span class="star" data-rating="1">☆</span>
              <span class="star" data-rating="2">☆</span>
              <span class="star" data-rating="3">☆</span>
              <span class="star" data-rating="4">☆</span>
              <span class="star" data-rating="5">☆</span>
            </div>
            <input type="hidden" id="ratingInput" value="0" />
          </div>
          <div class="form-group">
            <label for="commentInput">Comment (Optional)</label>
            <textarea id="commentInput" placeholder="Share your experience..."></textarea>
          </div>
          <div class="review-modal-actions">
            <button class="btn ghost review-modal-cancel">Cancel</button>
            <button class="btn grad review-modal-submit">Submit Review</button>
          </div>
        </div>
      </div>
    `;
    
    // Add to document
    document.body.appendChild(modal);
    
    // Add event listeners
    const closeBtn = modal.querySelector('.review-modal-close');
    const cancelBtn = modal.querySelector('.review-modal-cancel');
    const submitBtn = modal.querySelector('.review-modal-submit');
    const stars = modal.querySelectorAll('.star');
    const ratingInput = document.getElementById('ratingInput');
    
    // Star rating interaction
    stars.forEach(star => {
      star.addEventListener('click', () => {
        const rating = parseInt(star.dataset.rating);
        ratingInput.value = rating;
        
        // Update star display
        stars.forEach((s, index) => {
          if (index < rating) {
            s.textContent = '★';
            s.classList.add('selected');
          } else {
            s.textContent = '☆';
            s.classList.remove('selected');
          }
        });
      });
      
      // Hover effect
      star.addEventListener('mouseover', () => {
        const rating = parseInt(star.dataset.rating);
        stars.forEach((s, index) => {
          if (index < rating) {
            s.classList.add('hover');
          } else {
            s.classList.remove('hover');
          }
        });
      });
      
      star.addEventListener('mouseout', () => {
        stars.forEach(s => {
          s.classList.remove('hover');
        });
      });
    });
    
    // Close modal functions
    const closeModal = () => {
      modal.classList.remove('show');
      setTimeout(() => {
        if (modal.parentNode) {
          modal.parentNode.removeChild(modal);
        }
      }, 300);
    };
    
    closeBtn.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);
    
    // Close when clicking outside
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });
    
    // Submit review
    submitBtn.addEventListener('click', async () => {
      const rating = parseInt(ratingInput.value);
      const comment = document.getElementById('commentInput').value;
      
      if (rating < 1) {
        new Notification('Please select a rating', 'error').show();
        return;
      }
      
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';
      
      try {
        const token = localStorage.getItem('FR_TOKEN');
        if (!token) {
          throw new Error('Not authenticated');
        }
        
        const response = await fetch('/api/reviews', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            foodId,
            rating,
            comment
          })
        });
        
        const result = await response.json();
        
        if (result.ok) {
          new Notification('Review submitted successfully!', 'success').show();
          closeModal();
          
          // Refresh food listings to show updated rating
          if (typeof loadPublicFoods === 'function') {
            loadPublicFoods();
          }
          if (typeof loadMyFoods === 'function') {
            loadMyFoods();
          }
        } else {
          throw new Error(result.error || 'Failed to submit review');
        }
      } catch (error) {
        console.error('Review submission error:', error);
        new Notification(error.message || 'Failed to submit review', 'error').show();
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Submit Review';
      }
    });
    
    // Trigger animation
    setTimeout(() => {
      modal.classList.add('show');
    }, 10);
  }
}

// Export classes
window.ui = {
  Notification,
  LoadingSkeleton,
  FormValidator,
  ReviewModal
};

// Add CSS for notifications and skeletons
const style = document.createElement('style');
style.textContent = `
  /* Notification styles */
  .notification-toast {
    position: fixed;
    top: 20px;
    right: 20px;
    background: #fff;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    padding: 16px 20px;
    display: flex;
    align-items: center;
    gap: 12px;
    z-index: 10000;
    transform: translateX(100%);
    transition: transform 0.3s ease;
    border-left: 4px solid #3b82f6;
    max-width: 400px;
  }
  
  .notification-toast.show {
    transform: translateX(0);
  }
  
  .notification-toast.success {
    border-left-color: #10b981;
  }
  
  .notification-toast.error {
    border-left-color: #ef4444;
  }
  
  .notification-toast.warning {
    border-left-color: #f59e0b;
  }
  
  .notification-content {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
  }
  
  .notification-close {
    background: none;
    border: none;
    font-size: 20px;
    cursor: pointer;
    color: #94a3b8;
    padding: 0;
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  
  .notification-close:hover {
    color: #64748b;
  }
  
  /* Skeleton styles */
  .skeleton-loading {
    position: relative;
  }
  
  .skeleton-card {
    background: #fff;
    border-radius: 12px;
    padding: 24px;
    margin-bottom: 24px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  }
  
  [data-theme="dark"] .skeleton-card {
    background: #1e293b;
  }
  
  .skeleton-image {
    height: 200px;
    background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
    background-size: 200% 100%;
    animation: loading 1.5s infinite;
    border-radius: 8px;
    margin-bottom: 16px;
  }
  
  [data-theme="dark"] .skeleton-image {
    background: linear-gradient(90deg, #2d3748 25%, #4a5568 50%, #2d3748 75%);
  }
  
  .skeleton-content {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  
  .skeleton-line {
    height: 16px;
    background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
    background-size: 200% 100%;
    animation: loading 1.5s infinite;
    border-radius: 4px;
  }
  
  [data-theme="dark"] .skeleton-line {
    background: linear-gradient(90deg, #2d3748 25%, #4a5568 50%, #2d3748 75%);
  }
  
  .skeleton-title {
    width: 60%;
    height: 20px;
    margin-bottom: 8px;
  }
  
  .skeleton-text {
    width: 100%;
  }
  
  .skeleton-text.short {
    width: 70%;
  }
  
  .skeleton-actions {
    display: flex;
    gap: 12px;
    margin-top: 16px;
  }
  
  .skeleton-button {
    width: 100px;
    height: 36px;
    background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
    background-size: 200% 100%;
    animation: loading 1.5s infinite;
    border-radius: 6px;
  }
  
  [data-theme="dark"] .skeleton-button {
    background: linear-gradient(90deg, #2d3748 25%, #4a5568 50%, #2d3748 75%);
  }
  
  .skeleton-button.secondary {
    width: 80px;
  }
  
  @keyframes loading {
    0% {
      background-position: 200% 0;
    }
    100% {
      background-position: -200% 0;
    }
  }
  
  /* Form validation styles */
  .form-group.error input,
  .form-group.error select,
  .form-group.error textarea {
    border-color: #ef4444;
    box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.1);
  }
  
  [data-theme="dark"] .form-group.error input,
  [data-theme="dark"] .form-group.error select,
  [data-theme="dark"] .form-group.error textarea {
    border-color: #ef4444;
    box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.3);
  }
  
  .error-message {
    color: #ef4444;
    font-size: 14px;
    margin-top: 4px;
    display: block;
  }
  
  [data-theme="dark"] .error-message {
    color: #f87171;
  }
  
  /* Review modal styles */
  .review-modal {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10000;
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.3s ease, visibility 0.3s ease;
  }
  
  .review-modal.show {
    opacity: 1;
    visibility: visible;
  }
  
  .review-modal-content {
    background: #fff;
    border-radius: 12px;
    width: 90%;
    max-width: 500px;
    max-height: 90vh;
    overflow-y: auto;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
    transform: translateY(20px);
    transition: transform 0.3s ease;
  }
  
  [data-theme="dark"] .review-modal-content {
    background: #1e293b;
  }
  
  .review-modal.show .review-modal-content {
    transform: translateY(0);
  }
  
  .review-modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 20px 24px 0 24px;
  }
  
  .review-modal-header h2 {
    margin: 0;
    font-size: 24px;
    color: #1e293b;
  }
  
  [data-theme="dark"] .review-modal-header h2 {
    color: #f1f5f9;
  }
  
  .review-modal-close {
    background: none;
    border: none;
    font-size: 28px;
    cursor: pointer;
    color: #94a3b8;
    padding: 0;
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
  }
  
  [data-theme="dark"] .review-modal-close {
    color: #cbd5e1;
  }
  
  .review-modal-close:hover {
    background: #f1f5f9;
    color: #64748b;
  }
  
  [data-theme="dark"] .review-modal-close:hover {
    background: #334155;
    color: #e2e8f0;
  }
  
  .review-modal-body {
    padding: 20px 24px;
  }
  
  .star-rating {
    display: flex;
    gap: 5px;
    margin: 10px 0;
  }
  
  .star {
    font-size: 32px;
    color: #cbd5e1;
    cursor: pointer;
    transition: color 0.2s ease;
  }
  
  [data-theme="dark"] .star {
    color: #475569;
  }
  
  .star:hover,
  .star.hover,
  .star.selected {
    color: #f59e0b;
  }
  
  .review-modal-actions {
    display: flex;
    gap: 12px;
    justify-content: flex-end;
    margin-top: 20px;
  }
`;

document.head.appendChild(style);