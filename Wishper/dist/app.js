/**
 * Whispr Shared Utilities
 * Common functions and utilities used across the application
 */

class WhisprApp {
    constructor() {
        this.currentUser = null;
        this.encryptionPassword = null;
        this.init();
    }

    /**
     * Initialize the app
     */
    init() {
        this.checkAuthState();
        this.setupGlobalErrorHandler();
    }

    /**
     * Check authentication state and redirect if needed
     */
    checkAuthState() {
        const publicPages = ['/public/login.html', '/public/index.html', '/index.html', '/login.html'];
        const currentPage = window.location.pathname;
        const isPublicPage = publicPages.some(page => currentPage.includes(page) || currentPage.endsWith(page.replace('/public', '')));

        // Check for stored session
        const session = this.getSession();
        
        if (session && session.userId) {
            this.currentUser = session;
            this.encryptionPassword = session.encryptionKey;

            // Redirect to chat if on public page and authenticated
            if (isPublicPage && !currentPage.includes('chat.html')) {
                window.location.href = './chat.html';
            }
        } else {
            // Redirect to login if on protected page
            if (!isPublicPage && currentPage.includes('chat.html')) {
                window.location.href = './login.html';
            }
        }
    }

    /**
     * Set up global error handler
     */
    setupGlobalErrorHandler() {
        window.onerror = (msg, url, line, col, error) => {
            console.error('Global error:', { msg, url, line, col, error });
            this.showNotification('An unexpected error occurred', 'error');
            return false;
        };

        window.addEventListener('unhandledrejection', (event) => {
            console.error('Unhandled promise rejection:', event.reason);
            this.showNotification('An unexpected error occurred', 'error');
        });
    }

    /**
     * Save user session to localStorage
     * @param {Object} userData - User data to save
     * @param {string} encryptionKey - Encryption key for the session
     */
    setSession(userData, encryptionKey) {
        const session = {
            userId: userData.uid,
            email: userData.email,
            displayName: userData.displayName || userData.email.split('@')[0],
            encryptionKey: encryptionKey,
            loginTime: Date.now()
        };
        localStorage.setItem('whispr_session', JSON.stringify(session));
        this.currentUser = session;
        this.encryptionPassword = encryptionKey;
    }

    /**
     * Get current session from localStorage
     * @returns {Object|null} - Session data or null
     */
    getSession() {
        try {
            const session = localStorage.getItem('whispr_session');
            return session ? JSON.parse(session) : null;
        } catch (error) {
            console.error('Error parsing session:', error);
            return null;
        }
    }

    /**
     * Clear user session
     */
    clearSession() {
        localStorage.removeItem('whispr_session');
        this.currentUser = null;
        this.encryptionPassword = null;
    }

    /**
     * Get current user
     * @returns {Object|null} - Current user data
     */
    getCurrentUser() {
        return this.currentUser;
    }

    /**
     * Get encryption password/key
     * @returns {string|null} - Encryption key
     */
    getEncryptionKey() {
        return this.encryptionPassword;
    }

    /**
     * Show loading spinner
     * @param {HTMLElement} element - Element to show spinner in
     */
    showLoading(element) {
        if (!element) return;
        
        const spinner = document.createElement('div');
        spinner.className = 'loading-spinner';
        spinner.innerHTML = '<div class="spinner"></div>';
        
        element.dataset.originalContent = element.innerHTML;
        element.innerHTML = '';
        element.appendChild(spinner);
        element.disabled = true;
    }

    /**
     * Hide loading spinner
     * @param {HTMLElement} element - Element to restore
     */
    hideLoading(element) {
        if (!element) return;
        
        if (element.dataset.originalContent) {
            element.innerHTML = element.dataset.originalContent;
        }
        element.disabled = false;
    }

    /**
     * Show notification toast
     * @param {string} message - Message to display
     * @param {string} type - Notification type (success, error, info)
     * @param {number} duration - Duration in milliseconds
     */
    showNotification(message, type = 'info', duration = 3000) {
        // Remove existing notifications
        const existing = document.querySelector('.notification-toast');
        if (existing) existing.remove();

        const notification = document.createElement('div');
        notification.className = `notification-toast ${type}`;
        notification.innerHTML = `
            <span class="notification-message">${this.escapeHtml(message)}</span>
            <button class="notification-close">&times;</button>
        `;

        document.body.appendChild(notification);

        // Animate in
        requestAnimationFrame(() => {
            notification.classList.add('show');
        });

        // Close button handler
        notification.querySelector('.notification-close').addEventListener('click', () => {
            this.hideNotification(notification);
        });

        // Auto hide
        if (duration > 0) {
            setTimeout(() => {
                this.hideNotification(notification);
            }, duration);
        }
    }

    /**
     * Hide notification toast
     * @param {HTMLElement} notification - Notification element
     */
    hideNotification(notification) {
        notification.classList.remove('show');
        setTimeout(() => {
            notification.remove();
        }, 300);
    }

    /**
     * Escape HTML to prevent XSS
     * @param {string} text - Text to escape
     * @returns {string} - Escaped text
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Format timestamp for display
     * @param {Date|number} timestamp - Timestamp to format
     * @returns {string} - Formatted time string
     */
    formatTime(timestamp) {
        const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
        const now = new Date();
        const diff = now - date;

        // Less than 24 hours - show time
        if (diff < 24 * 60 * 60 * 1000) {
            return date.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit'
            });
        }

        // Less than 7 days - show day name
        if (diff < 7 * 24 * 60 * 60 * 1000) {
            return date.toLocaleDateString('en-US', {
                weekday: 'short',
                hour: '2-digit',
                minute: '2-digit'
            });
        }

        // Otherwise show date
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    /**
     * Debounce function calls
     * @param {Function} func - Function to debounce
     * @param {number} wait - Wait time in milliseconds
     * @returns {Function} - Debounced function
     */
    debounce(func, wait = 300) {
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

    /**
     * Check if device is online
     * @returns {boolean} - Online status
     */
    isOnline() {
        return navigator.onLine;
    }

    /**
     * Setup online/offline event listeners
     * @param {Function} callback - Callback function(status)
     */
    setupConnectionListener(callback) {
        window.addEventListener('online', () => callback(true));
        window.addEventListener('offline', () => callback(false));
    }

    /**
     * Generate a unique ID
     * @returns {string} - Unique ID
     */
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    /**
     * Validate email format
     * @param {string} email - Email to validate
     * @returns {boolean} - Is valid
     */
    isValidEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    }

    /**
     * Validate password strength
     * @param {string} password - Password to validate
     * @returns {Object} - Validation result
     */
    validatePassword(password) {
        const result = {
            valid: true,
            errors: []
        };

        if (password.length < 8) {
            result.valid = false;
            result.errors.push('Password must be at least 8 characters');
        }

        if (!/[A-Z]/.test(password)) {
            result.valid = false;
            result.errors.push('Password must contain at least one uppercase letter');
        }

        if (!/[a-z]/.test(password)) {
            result.valid = false;
            result.errors.push('Password must contain at least one lowercase letter');
        }

        if (!/[0-9]/.test(password)) {
            result.valid = false;
            result.errors.push('Password must contain at least one number');
        }

        return result;
    }
}

// Create global instance
const whisprApp = new WhisprApp();
window.whisprApp = whisprApp;
