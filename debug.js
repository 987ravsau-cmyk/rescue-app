// Debug utility for authentication issues
class DebugLogger {
  constructor() {
    this.enabled = true;
  }
  
  log(...args) {
    if (this.enabled) {
      console.log('[DEBUG]', ...args);
    }
  }
  
  error(...args) {
    if (this.enabled) {
      console.error('[DEBUG ERROR]', ...args);
    }
  }
  
  warn(...args) {
    if (this.enabled) {
      console.warn('[DEBUG WARN]', ...args);
    }
  }
  
  group(label) {
    if (this.enabled) {
      console.group('[DEBUG GROUP]', label);
    }
  }
  
  groupEnd() {
    if (this.enabled) {
      console.groupEnd();
    }
  }
}

// Create global debug logger
const debug = new DebugLogger();

// Export for use in other modules
window.debug = debug;

// Log page load
debug.log('Debug script loaded');
debug.log('User agent:', navigator.userAgent);
debug.log('Platform:', navigator.platform);