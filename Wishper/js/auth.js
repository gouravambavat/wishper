/**
 * Whispr Authentication Module
 * Handles user signup, login, logout, and session management
 */

class WhisprAuth {
    constructor() {
        this.auth = window.auth;
        this.db = window.db;
        this.app = window.whisprApp;
        this.crypto = window.whisprCrypto;
    }

    /**
     * Initialize authentication on page load
     */
    init() {
        this.setupAuthStateListener();
        this.setupFormListeners();
    }

    /**
     * Listen for authentication state changes
     */
    setupAuthStateListener() {
        this.auth.onAuthStateChanged(async (user) => {
            if (user) {
                console.log('User is signed in:', user.email);
                
                // Check if we have a valid session
                const session = this.app.getSession();
                if (!session || session.userId !== user.uid) {
                    // User is authenticated but no valid session
                    // This shouldn't happen normally, but handle gracefully
                    console.warn('Auth state mismatch, clearing session');
                    await this.logout();
                }
            } else {
                console.log('User is signed out');
                this.app.clearSession();
            }
        });
    }

    /**
     * Setup form event listeners
     */
    setupFormListeners() {
        // Login form
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleLogin();
            });
        }

        // Signup form
        const signupForm = document.getElementById('signupForm');
        if (signupForm) {
            signupForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleSignup();
            });
        }

        // Toggle between login and signup
        const toggleBtns = document.querySelectorAll('.toggle-auth');
        toggleBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                this.toggleAuthMode();
            });
        });

        // Logout button - attach with a small delay to ensure DOM is ready
        setTimeout(() => {
            const logoutBtn = document.getElementById('logoutBtn');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.logout();
                });
                console.log('Logout button attached');
            }
        }, 100);
    }

    /**
     * Handle user login
     */
    async handleLogin() {
        const emailInput = document.getElementById('loginEmail');
        const passwordInput = document.getElementById('loginPassword');
        const submitBtn = document.querySelector('#loginForm button[type="submit"]');

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        // Validation
        if (!email || !password) {
            this.showError('Please enter both email and password');
            return;
        }

        if (!this.app.isValidEmail(email)) {
            this.showError('Please enter a valid email address');
            return;
        }

        // Show loading
        this.app.showLoading(submitBtn);
        this.clearError();

        try {
            // Sign in with Firebase
            const userCredential = await this.auth.signInWithEmailAndPassword(email, password);
            const user = userCredential.user;

            // Fetch user data from Firestore
            const userDoc = await this.db.collection('users').doc(user.uid).get();
            
            if (!userDoc.exists) {
                throw new Error('User data not found');
            }

            const userData = userDoc.data();

            // Derive encryption key from password
            const encryptionKey = await this.crypto.hash(password + user.uid);

            // Set session
            this.app.setSession({
                uid: user.uid,
                email: user.email,
                displayName: userData.displayName || email.split('@')[0]
            }, encryptionKey);

            // Update online status
            await this.updateOnlineStatus(user.uid, true);

            // Show success and redirect
            this.app.showNotification('Login successful!', 'success');
            setTimeout(() => {
                window.location.href = './chat.html';
            }, 500);

        } catch (error) {
            console.error('Login error:', error);
            
            let errorMessage = 'Login failed. Please try again.';
            
            switch (error.code) {
                case 'auth/user-not-found':
                    errorMessage = 'No account found with this email. Please sign up.';
                    break;
                case 'auth/wrong-password':
                    errorMessage = 'Incorrect password. Please try again.';
                    break;
                case 'auth/invalid-email':
                    errorMessage = 'Invalid email address.';
                    break;
                case 'auth/user-disabled':
                    errorMessage = 'This account has been disabled.';
                    break;
                case 'auth/too-many-requests':
                    errorMessage = 'Too many failed attempts. Please try again later.';
                    break;
                default:
                    errorMessage = error.message || 'Login failed. Please try again.';
            }

            this.showError(errorMessage);
        } finally {
            this.app.hideLoading(submitBtn);
        }
    }

    /**
     * Handle user signup
     */
    async handleSignup() {
        const nameInput = document.getElementById('signupName');
        const usernameInput = document.getElementById('signupUsername');
        const emailInput = document.getElementById('signupEmail');
        const passwordInput = document.getElementById('signupPassword');
        const confirmInput = document.getElementById('signupConfirm');
        const submitBtn = document.querySelector('#signupForm button[type="submit"]');

        const displayName = nameInput.value.trim();
        const username = usernameInput.value.trim().toLowerCase();
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const confirmPassword = confirmInput.value;

        // Validation
        if (!displayName || !username || !email || !password || !confirmPassword) {
            this.showError('Please fill in all fields');
            return;
        }

        // Validate username format
        if (!/^[a-zA-Z0-9_]+$/.test(username)) {
            this.showError('Username can only contain letters, numbers, and underscores');
            return;
        }

        if (username.length < 3 || username.length > 20) {
            this.showError('Username must be between 3 and 20 characters');
            return;
        }

        if (!this.app.isValidEmail(email)) {
            this.showError('Please enter a valid email address');
            return;
        }

        const passwordValidation = this.app.validatePassword(password);
        if (!passwordValidation.valid) {
            this.showError(passwordValidation.errors.join('<br>'));
            return;
        }

        if (password !== confirmPassword) {
            this.showError('Passwords do not match');
            return;
        }

        // Show loading
        this.app.showLoading(submitBtn);
        this.clearError();

        try {
            // Check if username is already taken
            const usernameQuery = await this.db.collection('users')
                .where('username', '==', username)
                .get();
            
            if (!usernameQuery.empty) {
                this.showError('Username is already taken. Please choose another.');
                this.app.hideLoading(submitBtn);
                return;
            }

            // Create user with Firebase
            const userCredential = await this.auth.createUserWithEmailAndPassword(email, password);
            const user = userCredential.user;

            // Update profile
            await user.updateProfile({ displayName });

            // Generate encryption key
            const encryptionKey = await this.crypto.hash(password + user.uid);

            // Create user document in Firestore
            await this.db.collection('users').doc(user.uid).set({
                email: email,
                username: username,
                displayName: displayName,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                lastSeen: firebase.firestore.FieldValue.serverTimestamp(),
                online: true
            });

            // Set session
            this.app.setSession({
                uid: user.uid,
                email: user.email,
                displayName: displayName
            }, encryptionKey);

            // Show success and redirect
            this.app.showNotification('Account created successfully!', 'success');
            setTimeout(() => {
                window.location.href = './chat.html';
            }, 500);

        } catch (error) {
            console.error('Signup error:', error);
            
            let errorMessage = 'Signup failed. Please try again.';
            
            switch (error.code) {
                case 'auth/email-already-in-use':
                    errorMessage = 'An account with this email already exists. Please login.';
                    break;
                case 'auth/invalid-email':
                    errorMessage = 'Invalid email address.';
                    break;
                case 'auth/weak-password':
                    errorMessage = 'Password is too weak. Please use a stronger password.';
                    break;
                case 'auth/operation-not-allowed':
                    errorMessage = 'Email/password accounts are not enabled. Please contact support.';
                    break;
                default:
                    errorMessage = error.message || 'Signup failed. Please try again.';
            }

            this.showError(errorMessage);
        } finally {
            this.app.hideLoading(submitBtn);
        }
    }

    /**
     * Logout user
     */
    async logout() {
        try {
            const user = this.auth.currentUser;
            if (user) {
                // Update online status before logout
                await this.updateOnlineStatus(user.uid, false);
            }

            await this.auth.signOut();
            this.app.clearSession();
            
            this.app.showNotification('Logged out successfully', 'info');
            setTimeout(() => {
                window.location.href = './login.html';
            }, 500);
        } catch (error) {
            console.error('Logout error:', error);
            this.app.showNotification('Error logging out', 'error');
        }
    }

    /**
     * Update user's online status
     * @param {string} userId - User ID
     * @param {boolean} isOnline - Online status
     */
    async updateOnlineStatus(userId, isOnline) {
        try {
            await this.db.collection('users').doc(userId).update({
                online: isOnline,
                lastSeen: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (error) {
            console.error('Error updating online status:', error);
        }
    }

    /**
     * Toggle between login and signup forms
     */
    toggleAuthMode() {
        const loginForm = document.getElementById('loginForm');
        const signupForm = document.getElementById('signupForm');
        const authTitle = document.getElementById('authTitle');
        const authSubtitle = document.getElementById('authSubtitle');

        if (loginForm.classList.contains('hidden')) {
            // Show login
            loginForm.classList.remove('hidden');
            signupForm.classList.add('hidden');
            authTitle.textContent = 'Welcome Back';
            authSubtitle.textContent = 'Sign in to continue chatting';
        } else {
            // Show signup
            loginForm.classList.add('hidden');
            signupForm.classList.remove('hidden');
            authTitle.textContent = 'Create Account';
            authSubtitle.textContent = 'Join Whispr and start secure chatting';
        }

        this.clearError();
    }

    /**
     * Show error message
     * @param {string} message - Error message
     */
    showError(message) {
        const errorElement = document.getElementById('authError');
        if (errorElement) {
            errorElement.innerHTML = message;
            errorElement.classList.add('show');
        }
    }

    /**
     * Clear error message
     */
    clearError() {
        const errorElement = document.getElementById('authError');
        if (errorElement) {
            errorElement.textContent = '';
            errorElement.classList.remove('show');
        }
    }

    /**
     * Get user by ID
     * @param {string} userId - User ID
     * @returns {Promise<Object|null>} - User data or null
     */
    async getUserById(userId) {
        try {
            const doc = await this.db.collection('users').doc(userId).get();
            if (doc.exists) {
                return { id: doc.id, ...doc.data() };
            }
            return null;
        } catch (error) {
            console.error('Error fetching user:', error);
            return null;
        }
    }

    /**
     * Search users by email or name
     * @param {string} query - Search query
     * @returns {Promise<Array>} - Array of matching users
     */
    async searchUsers(query) {
        try {
            const currentUser = this.app.getCurrentUser();
            
            // Search by display name
            const nameSnapshot = await this.db.collection('users')
                .where('displayName', '>=', query)
                .where('displayName', '<=', query + '\uf8ff')
                .limit(10)
                .get();

            // Search by email
            const emailSnapshot = await this.db.collection('users')
                .where('email', '>=', query)
                .where('email', '<=', query + '\uf8ff')
                .limit(10)
                .get();

            const users = new Map();

            nameSnapshot.forEach(doc => {
                if (doc.id !== currentUser?.userId) {
                    users.set(doc.id, { id: doc.id, ...doc.data() });
                }
            });

            emailSnapshot.forEach(doc => {
                if (doc.id !== currentUser?.userId) {
                    users.set(doc.id, { id: doc.id, ...doc.data() });
                }
            });

            return Array.from(users.values());
        } catch (error) {
            console.error('Error searching users:', error);
            return [];
        }
    }
}

// Create global instance and initialize
document.addEventListener('DOMContentLoaded', () => {
    const whisprAuth = new WhisprAuth();
    whisprAuth.init();
    window.whisprAuth = whisprAuth;
});
