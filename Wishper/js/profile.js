/**
 * Whispr Profile Module
 * Handles profile management, avatar upload, and user settings
 */

class WhisprProfile {
    constructor() {
        this.db = window.db;
        this.app = window.whisprApp;
        this.auth = window.auth;
        this.currentUser = null;
    }

    /**
     * Initialize profile page
     */
    init() {
        this.currentUser = this.app.getCurrentUser();
        if (!this.currentUser) {
            window.location.href = './login.html';
            return;
        }

        this.loadUserData();
        this.setupEventListeners();
        this.loadStats();
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Avatar upload
        const avatarInput = document.getElementById('avatarInput');
        if (avatarInput) {
            avatarInput.addEventListener('change', (e) => this.handleAvatarUpload(e));
        }

        // Profile form
        const profileForm = document.getElementById('profileForm');
        if (profileForm) {
            profileForm.addEventListener('submit', (e) => this.saveProfile(e));
        }

        // Change password
        const changePasswordBtn = document.getElementById('changePasswordBtn');
        if (changePasswordBtn) {
            changePasswordBtn.addEventListener('click', () => this.showChangePasswordModal());
        }

        // Export data
        const exportDataBtn = document.getElementById('exportDataBtn');
        if (exportDataBtn) {
            exportDataBtn.addEventListener('click', () => this.exportUserData());
        }

        // Delete account
        const deleteAccountBtn = document.getElementById('deleteAccountBtn');
        if (deleteAccountBtn) {
            deleteAccountBtn.addEventListener('click', () => this.deleteAccount());
        }
    }

    /**
     * Load user data from Firestore
     */
    async loadUserData() {
        try {
            const doc = await this.db.collection('users').doc(this.currentUser.userId).get();
            if (doc.exists) {
                const data = doc.data();
                
                // Fill form fields
                const bioInput = document.getElementById('editBio');
                const statusInput = document.getElementById('editStatus');
                
                if (bioInput && data.bio) bioInput.value = data.bio;
                if (statusInput && data.status) statusInput.value = data.status;

                // Load avatar if exists
                if (data.avatarUrl) {
                    this.displayAvatar(data.avatarUrl);
                }

                // Set joined date
                if (data.createdAt) {
                    const joinedDate = data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt);
                    document.getElementById('statJoined').textContent = joinedDate.toLocaleDateString('en-US', {
                        month: 'short',
                        year: 'numeric'
                    });
                }
            }
        } catch (error) {
            console.error('Error loading user data:', error);
        }
    }

    /**
     * Load user statistics
     */
    async loadStats() {
        try {
            // Count messages sent
            const messagesSnapshot = await this.db.collection('messages')
                .where('senderId', '==', this.currentUser.userId)
                .get();
            document.getElementById('statMessages').textContent = messagesSnapshot.size;

            // Count active chats
            const chatsSnapshot = await this.db.collection('chats')
                .where('participants', 'array-contains', this.currentUser.userId)
                .get();
            document.getElementById('statChats').textContent = chatsSnapshot.size;
        } catch (error) {
            console.error('Error loading stats:', error);
        }
    }

    /**
     * Handle avatar upload
     */
    async handleAvatarUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        console.log('Selected file:', file.name, 'Size:', file.size, 'Type:', file.type);

        // Validate file
        if (!file.type.startsWith('image/')) {
            this.app.showNotification('Please select an image file', 'error');
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            this.app.showNotification('Image must be less than 2MB', 'error');
            return;
        }

        this.app.showNotification('Uploading image...', 'info');

        try {
            // Convert to base64
            const base64 = await this.fileToBase64(file);
            console.log('File converted to base64, length:', base64.length);
            
            // Resize image
            const resizedBase64 = await this.resizeImage(base64, 300, 300);
            console.log('Image resized, length:', resizedBase64.length);
            
            // Check if resized image is too large for Firestore (1MB limit per field)
            const sizeInBytes = resizedBase64.length * 0.75; // base64 is ~4/3 of binary size
            if (sizeInBytes > 900000) {
                this.app.showNotification('Image too large after resize, trying smaller...', 'info');
                const smallerBase64 = await this.resizeImage(base64, 150, 150);
                console.log('Image resized smaller, length:', smallerBase64.length);
                
                // Save to Firestore
                await this.db.collection('users').doc(this.currentUser.userId).update({
                    avatarUrl: smallerBase64,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                
                // Display new avatar
                this.displayAvatar(smallerBase64);
            } else {
                // Save to Firestore
                await this.db.collection('users').doc(this.currentUser.userId).update({
                    avatarUrl: resizedBase64,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });

                // Display new avatar
                this.displayAvatar(resizedBase64);
            }
            
            // Update session
            this.currentUser.avatarUrl = resizedBase64;
            
            this.app.showNotification('Profile picture updated!', 'success');
        } catch (error) {
            console.error('Error uploading avatar:', error);
            this.app.showNotification('Failed to upload image: ' + error.message, 'error');
        }
    }

    /**
     * Display avatar image
     */
    displayAvatar(url) {
        const avatarImg = document.getElementById('avatarImg');
        const avatarText = document.getElementById('avatarText');
        
        if (avatarImg && avatarText) {
            avatarImg.src = url;
            avatarImg.style.display = 'block';
            avatarText.style.display = 'none';
        }
    }

    /**
     * Convert file to base64
     */
    fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    /**
     * Resize image to specified dimensions
     */
    resizeImage(base64, maxWidth, maxHeight) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                let width = img.width;
                let height = img.height;

                // Calculate new dimensions
                if (width > height) {
                    if (width > maxWidth) {
                        height *= maxWidth / width;
                        width = maxWidth;
                    }
                } else {
                    if (height > maxHeight) {
                        width *= maxHeight / height;
                        height = maxHeight;
                    }
                }

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                
                resolve(canvas.toDataURL('image/jpeg', 0.8));
            };
            img.src = base64;
        });
    }

    /**
     * Save profile changes
     */
    async saveProfile(event) {
        event.preventDefault();
        
        const nameInput = document.getElementById('editName');
        const bioInput = document.getElementById('editBio');
        const statusInput = document.getElementById('editStatus');
        
        const displayName = nameInput.value.trim();
        const bio = bioInput.value.trim();
        const status = statusInput.value;

        if (!displayName) {
            this.app.showNotification('Name cannot be empty', 'error');
            return;
        }

        try {
            // Update Firestore
            await this.db.collection('users').doc(this.currentUser.userId).update({
                displayName: displayName,
                bio: bio,
                status: status,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            // Update Firebase Auth profile
            const user = this.auth.currentUser;
            if (user) {
                await user.updateProfile({ displayName });
            }

            // Update session
            this.currentUser.displayName = displayName;
            const session = this.app.getSession();
            if (session) {
                session.displayName = displayName;
                localStorage.setItem('whispr_session', JSON.stringify(session));
            }

            // Update UI
            document.getElementById('profileName').textContent = displayName;
            const initials = displayName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
            document.getElementById('avatarText').textContent = initials;

            this.app.showNotification('Profile updated successfully!', 'success');
        } catch (error) {
            console.error('Error saving profile:', error);
            this.app.showNotification('Failed to save profile', 'error');
        }
    }

    /**
     * Show change password modal
     */
    showChangePasswordModal() {
        // Create modal
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="glass-card modal-content" style="max-width: 400px; padding: 30px;">
                <h2 style="margin-bottom: 20px;">Change Password</h2>
                <form id="changePasswordForm">
                    <div class="input-group">
                        <label>Current Password</label>
                        <input type="password" id="currentPassword" class="input-field" required>
                    </div>
                    <div class="input-group">
                        <label>New Password</label>
                        <input type="password" id="newPassword" class="input-field" required minlength="8">
                    </div>
                    <div class="input-group">
                        <label>Confirm New Password</label>
                        <input type="password" id="confirmNewPassword" class="input-field" required>
                    </div>
                    <div style="display: flex; gap: 12px; margin-top: 20px;">
                        <button type="button" class="btn btn-secondary" id="cancelPassword" style="flex: 1;">Cancel</button>
                        <button type="submit" class="btn" style="flex: 1;">Change</button>
                    </div>
                </form>
            </div>
        `;

        document.body.appendChild(modal);

        // Close modal handlers
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });

        document.getElementById('cancelPassword').addEventListener('click', () => {
            modal.remove();
        });

        // Form submit
        document.getElementById('changePasswordForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const currentPassword = document.getElementById('currentPassword').value;
            const newPassword = document.getElementById('newPassword').value;
            const confirmPassword = document.getElementById('confirmNewPassword').value;

            if (newPassword !== confirmPassword) {
                this.app.showNotification('Passwords do not match', 'error');
                return;
            }

            try {
                const user = this.auth.currentUser;
                const credential = firebase.auth.EmailAuthProvider.credential(
                    user.email,
                    currentPassword
                );
                
                await user.reauthenticateWithCredential(credential);
                await user.updatePassword(newPassword);
                
                modal.remove();
                this.app.showNotification('Password changed successfully!', 'success');
            } catch (error) {
                console.error('Error changing password:', error);
                this.app.showNotification(error.message || 'Failed to change password', 'error');
            }
        });
    }

    /**
     * Export user data
     */
    async exportUserData() {
        try {
            this.app.showNotification('Preparing your data...', 'info');

            // Get user data
            const userDoc = await this.db.collection('users').doc(this.currentUser.userId).get();
            const userData = userDoc.exists ? userDoc.data() : {};

            // Get messages
            const messagesSnapshot = await this.db.collection('messages')
                .where('participants', 'array-contains', this.currentUser.userId)
                .get();
            
            const messages = [];
            messagesSnapshot.forEach(doc => {
                messages.push({ id: doc.id, ...doc.data() });
            });

            // Create export object
            const exportData = {
                user: {
                    uid: this.currentUser.userId,
                    email: this.currentUser.email,
                    displayName: userData.displayName,
                    bio: userData.bio,
                    createdAt: userData.createdAt?.toDate?.() || userData.createdAt,
                    exportedAt: new Date().toISOString()
                },
                messages: messages.map(m => ({
                    ...m,
                    timestamp: m.timestamp?.toDate?.() || m.timestamp
                }))
            };

            // Download as JSON
            const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `whispr-data-${this.currentUser.userId}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            this.app.showNotification('Data exported successfully!', 'success');
        } catch (error) {
            console.error('Error exporting data:', error);
            this.app.showNotification('Failed to export data', 'error');
        }
    }

    /**
     * Delete user account
     */
    async deleteAccount() {
        const confirmed = confirm(
            '⚠️ WARNING: This action cannot be undone!\n\n' +
            'This will permanently delete:\n' +
            '- Your account\n' +
            '- All your messages\n' +
            '- Your profile data\n\n' +
            'Are you absolutely sure?'
        );

        if (!confirmed) return;

        const doubleConfirm = prompt('Type "DELETE" to confirm account deletion:');
        if (doubleConfirm !== 'DELETE') {
            this.app.showNotification('Account deletion cancelled', 'info');
            return;
        }

        try {
            this.app.showNotification('Deleting your account...', 'info');

            const user = this.auth.currentUser;

            // Delete user messages
            const messagesSnapshot = await this.db.collection('messages')
                .where('senderId', '==', this.currentUser.userId)
                .get();
            
            const batch = this.db.batch();
            messagesSnapshot.forEach(doc => {
                batch.delete(doc.ref);
            });
            await batch.commit();

            // Delete user document
            await this.db.collection('users').doc(this.currentUser.userId).delete();

            // Delete Firebase Auth account
            await user.delete();

            // Clear session
            this.app.clearSession();

            this.app.showNotification('Account deleted successfully', 'info');
            setTimeout(() => {
                window.location.href = './index.html';
            }, 1500);
        } catch (error) {
            console.error('Error deleting account:', error);
            this.app.showNotification('Failed to delete account. You may need to re-login first.', 'error');
        }
    }
}

// Create global instance and initialize
document.addEventListener('DOMContentLoaded', () => {
    const whisprProfile = new WhisprProfile();
    whisprProfile.init();
    window.whisprProfile = whisprProfile;
});
