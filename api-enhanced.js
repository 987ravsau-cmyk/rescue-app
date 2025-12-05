// Enhanced API base URL detection that works with both localhost and IP access
const API_BASE = '/api';

// Enhanced API utility functions
class EnhancedAPI {
  constructor() {
    this.base = API_BASE;
  }

  // Utility function for making authenticated requests
  async request(endpoint, options = {}) {
    const token = localStorage.getItem('accessToken');
    
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      ...options
    };

    try {
      const response = await fetch(`${this.base}${endpoint}`, config);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error(`API Error for ${endpoint}:`, error);
      throw error;
    }
  }

  // === NOTIFICATIONS & SUBSCRIPTIONS ===
  async getSubscriptions() {
    return this.request('/notifications-enhanced/subscriptions');
  }

  async createSubscription(data) {
    return this.request('/notifications-enhanced/subscriptions', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async updateSubscription(id, data) {
    return this.request(`/notifications-enhanced/subscriptions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async deleteSubscription(id) {
    return this.request(`/notifications-enhanced/subscriptions/${id}`, {
      method: 'DELETE'
    });
  }

  // === DELIVERY REQUESTS ===
  async getDeliveryRequests() {
    return this.request('/notifications-enhanced/delivery-requests');
  }

  async createDeliveryRequest(data) {
    return this.request('/notifications-enhanced/delivery-requests', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async updateDeliveryRequestStatus(id, statusData) {
    return this.request(`/notifications-enhanced/delivery-requests/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify(statusData)
    });
  }

  // === VOLUNTEER FUNCTIONS ===
  async getVolunteerProfile() {
    return this.request('/volunteers/profile');
  }

  async updateVolunteerProfile(data) {
    return this.request('/volunteers/profile', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async getAvailableVolunteers() {
    return this.request('/volunteers/available');
  }

  async getVolunteerStats() {
    return this.request('/volunteers/stats');
  }

  async submitVolunteerRating(deliveryId, ratingData) {
    return this.request(`/volunteers/rating/${deliveryId}`, {
      method: 'POST',
      body: JSON.stringify(ratingData)
    });
  }

  // === FORUM FUNCTIONS ===
  async getForumTopics(page = 1, limit = 20) {
    return this.request(`/forum/topics?page=${page}&limit=${limit}`);
  }

  async getForumTopic(id) {
    return this.request(`/forum/topics/${id}`);
  }

  async createForumTopic(data) {
    return this.request('/forum/topics', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async createForumReply(topicId, data) {
    return this.request(`/forum/topics/${topicId}/replies`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async updateForumTopic(id, data) {
    return this.request(`/forum/topics/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async deleteForumTopic(id) {
    return this.request(`/forum/topics/${id}`, {
      method: 'DELETE'
    });
  }

  async markReplyAsSolution(replyId) {
    return this.request(`/forum/replies/${replyId}/solution`, {
      method: 'POST'
    });
  }

  // === INVENTORY FUNCTIONS ===
  async getInventoryItems() {
    return this.request('/inventory/items');
  }

  async addInventoryItem(data) {
    return this.request('/inventory/items', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async updateInventoryItem(id, data) {
    return this.request(`/inventory/items/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async deleteInventoryItem(id) {
    return this.request(`/inventory/items/${id}`, {
      method: 'DELETE'
    });
  }

  async getDonationCandidates() {
    return this.request('/inventory/donation-candidates');
  }

  async getInventoryStats() {
    return this.request('/inventory/stats');
  }
}

// Create singleton instance
const enhancedApi = new EnhancedAPI();

// Export for use in other modules
export default enhancedApi;