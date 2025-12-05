// API utility functions with enhanced error handling

// Enhanced API base URL detection that works with both localhost and IP access
const API_BASE = '/api';

// Utility function for making authenticated POST requests with JSON
async function postJSON(url, body = {}, options = {}) {
  const { 
    token = null, 
    refreshToken = null, 
    showLoading = true,
    requireAuth = true
  } = options;
  
  try {
    if (showLoading) {
      showLoadingIndicator(true);
    }
    
    const headers = {
      'Content-Type': 'application/json'
    };
    
    // Add authentication header if token is provided or required
    if (requireAuth) {
      const accessToken = token || (typeof authManager !== 'undefined' ? authManager.getAccessToken() : null);
      if (accessToken) {
        headers.Authorization = 'Bearer ' + accessToken;
      } else {
        throw new Error('Authentication required');
      }
    }
    
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });
    
    if (!response.ok) {
      // Handle 401 Unauthorized - try to refresh token
      if (response.status === 401 && refreshToken) {
        // Try to refresh token and retry
        const refreshResult = await refreshAccessToken(refreshToken);
        if (refreshResult.success) {
          // Retry the original request with new token
          headers.Authorization = 'Bearer ' + refreshResult.accessToken;
          const retryResponse = await fetch(url, {
            method: 'POST',
            headers,
            body: JSON.stringify(body)
          });
          
          if (!retryResponse.ok) {
            return await errorHandler.handleApiError(retryResponse);
          }
          
          const data = await retryResponse.json();
          return { success: true, data };
        }
      }
      
      return await errorHandler.handleApiError(response);
    }
    
    const data = await response.json();
    return { success: true, data };
  } catch (error) {
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      return errorHandler.handleNetworkError(error);
    }
    return errorHandler.handleUnexpectedError(error);
  } finally {
    if (showLoading) {
      showLoadingIndicator(false);
    }
  }
}

// Utility function for making authenticated GET requests
async function getJSON(url, options = {}) {
  const { 
    token = null, 
    refreshToken = null, 
    showLoading = true,
    requireAuth = true
  } = options;
  
  try {
    if (showLoading) {
      showLoadingIndicator(true);
    }
    
    const headers = {
      'Content-Type': 'application/json'
    };
    
    // Add authentication header if token is provided or required
    if (requireAuth) {
      const accessToken = token || (typeof authManager !== 'undefined' ? authManager.getAccessToken() : null);
      if (accessToken) {
        headers.Authorization = 'Bearer ' + accessToken;
      } else {
        throw new Error('Authentication required');
      }
    }
    
    const response = await fetch(url, { headers });
    
    if (!response.ok) {
      // Handle 401 Unauthorized - try to refresh token
      if (response.status === 401 && refreshToken) {
        // Try to refresh token and retry
        const refreshResult = await refreshAccessToken(refreshToken);
        if (refreshResult.success) {
          // Retry the original request with new token
          headers.Authorization = 'Bearer ' + refreshResult.accessToken;
          const retryResponse = await fetch(url, { headers });
          
          if (!retryResponse.ok) {
            return await errorHandler.handleApiError(retryResponse);
          }
          
          const data = await retryResponse.json();
          return { success: true, data };
        }
      }
      
      return await errorHandler.handleApiError(response);
    }
    
    const data = await response.json();
    return { success: true, data };
  } catch (error) {
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      return errorHandler.handleNetworkError(error);
    }
    return errorHandler.handleUnexpectedError(error);
  } finally {
    if (showLoading) {
      showLoadingIndicator(false);
    }
  }
}

// Utility function for making authenticated PUT requests
async function putJSON(url, body = {}, options = {}) {
  const { 
    token = null, 
    refreshToken = null, 
    showLoading = true,
    requireAuth = true
  } = options;
  
  try {
    if (showLoading) {
      showLoadingIndicator(true);
    }
    
    const headers = {
      'Content-Type': 'application/json'
    };
    
    // Add authentication header if token is provided or required
    if (requireAuth) {
      const accessToken = token || (typeof authManager !== 'undefined' ? authManager.getAccessToken() : null);
      if (accessToken) {
        headers.Authorization = 'Bearer ' + accessToken;
      } else {
        throw new Error('Authentication required');
      }
    }
    
    const response = await fetch(url, {
      method: 'PUT',
      headers,
      body: JSON.stringify(body)
    });
    
    if (!response.ok) {
      // Handle 401 Unauthorized - try to refresh token
      if (response.status === 401 && refreshToken) {
        // Try to refresh token and retry
        const refreshResult = await refreshAccessToken(refreshToken);
        if (refreshResult.success) {
          // Retry the original request with new token
          headers.Authorization = 'Bearer ' + refreshResult.accessToken;
          const retryResponse = await fetch(url, {
            method: 'PUT',
            headers,
            body: JSON.stringify(body)
          });
          
          if (!retryResponse.ok) {
            return await errorHandler.handleApiError(retryResponse);
          }
          
          const data = await retryResponse.json();
          return { success: true, data };
        }
      }
      
      return await errorHandler.handleApiError(response);
    }
    
    const data = await response.json();
    return { success: true, data };
  } catch (error) {
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      return errorHandler.handleNetworkError(error);
    }
    return errorHandler.handleUnexpectedError(error);
  } finally {
    if (showLoading) {
      showLoadingIndicator(false);
    }
  }
}

// Utility function for making authenticated DELETE requests
async function deleteJSON(url, options = {}) {
  const { 
    token = null, 
    refreshToken = null, 
    showLoading = true,
    requireAuth = true
  } = options;
  
  try {
    if (showLoading) {
      showLoadingIndicator(true);
    }
    
    const headers = {
      // Note: DELETE requests typically don't have a body, so we don't set Content-Type to application/json
      // unless we're sending a body (which is uncommon for DELETE)
    };
    
    // Add authentication header if token is provided or required
    if (requireAuth) {
      const accessToken = token || (typeof authManager !== 'undefined' ? authManager.getAccessToken() : null);
      if (accessToken) {
        headers.Authorization = 'Bearer ' + accessToken;
      } else {
        throw new Error('Authentication required');
      }
    }
    
    const response = await fetch(url, {
      method: 'DELETE',
      headers
    });
    
    if (!response.ok) {
      // Handle 401 Unauthorized - try to refresh token
      if (response.status === 401 && refreshToken) {
        // Try to refresh token and retry
        const refreshResult = await refreshAccessToken(refreshToken);
        if (refreshResult.success) {
          // Retry the original request with new token
          headers.Authorization = 'Bearer ' + refreshResult.accessToken;
          const retryResponse = await fetch(url, {
            method: 'DELETE',
            headers
          });
          
          if (!retryResponse.ok) {
            return await errorHandler.handleApiError(retryResponse);
          }
          
          const data = await retryResponse.json();
          return { success: true, data };
        }
      }
      
      return await errorHandler.handleApiError(response);
    }
    
    // DELETE requests may not return JSON, so we handle that case
    let data;
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = { message: 'Delete successful' };
    }
    
    return { success: true, data };
  } catch (error) {
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      return errorHandler.handleNetworkError(error);
    }
    return errorHandler.handleUnexpectedError(error);
  } finally {
    if (showLoading) {
      showLoadingIndicator(false);
    }
  }
}

// Refresh access token
async function refreshAccessToken(refreshToken) {
  try {
    const response = await fetch(`${API_BASE}/auth/refresh-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ refreshToken })
    });
    
    if (!response.ok) {
      return await errorHandler.handleApiError(response, 'Failed to refresh token');
    }
    
    const data = await response.json();
    return { success: true, accessToken: data.accessToken, refreshToken: data.refreshToken };
  } catch (error) {
    return errorHandler.handleUnexpectedError(error);
  }
}

// Show/hide loading indicator
function showLoadingIndicator(show) {
  const loadingEl = document.getElementById('loadingIndicator');
  if (loadingEl) {
    loadingEl.style.display = show ? 'block' : 'none';
  }
}

// Export functions
window.api = {
  postJSON,
  getJSON,
  putJSON,
  deleteJSON
};
