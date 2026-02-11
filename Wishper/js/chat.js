/**
 * Whispr Chat Module
 * Handles real-time messaging, chat history, and UI updates
 */

class WhisprChat {
    constructor() {
        this.db = window.db;
        this.app = window.whisprApp;
        this.crypto = window.whisprCrypto;
        this.auth = window.auth;
        
        this.currentChat = null;
        this.messagesListener = null;
        this.usersListener = null;
        this.messages = [];
        this.users = new Map();
    }

    /**
     * Initialize chat functionality
     */
    init() {
        // Check authentication
        const session = this.app.getCurrentUser();
        if (!session) {
            window.location.href = './login.html';
            return;
        }

        this.currentUser = session;
        this.setupUI();
        this.setupEventListeners();
        this.loadUsers();
        this.setupConnectionStatus();
    }

    /**
     * Setup UI elements
     */
    setupUI() {
        // Update user info in header
        const userNameEl = document.getElementById('currentUserName');
        const userEmailEl = document.getElementById('currentUserEmail');
        
        if (userNameEl) userNameEl.textContent = this.currentUser.displayName;
        if (userEmailEl) userEmailEl.textContent = this.currentUser.email;

        // Show empty state
        this.showEmptyState();
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Send message form
        const messageForm = document.getElementById('messageForm');
        if (messageForm) {
            messageForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.sendMessage();
            });
        }

        // Search users
        const searchInput = document.getElementById('searchUsers');
        if (searchInput) {
            searchInput.addEventListener('input', this.app.debounce((e) => {
                this.handleSearch(e.target.value);
            }, 300));
        }

        // Mobile menu toggle
        const menuToggle = document.getElementById('menuToggle');
        const sidebar = document.getElementById('sidebar');
        if (menuToggle && sidebar) {
            menuToggle.addEventListener('click', () => {
                sidebar.classList.toggle('open');
            });
        }

        // Close sidebar when clicking outside on mobile
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 768) {
                if (!sidebar.contains(e.target) && !menuToggle.contains(e.target)) {
                    sidebar.classList.remove('open');
                }
            }
        });

        // Message input auto-resize
        const messageInput = document.getElementById('messageInput');
        if (messageInput) {
            messageInput.addEventListener('input', () => {
                messageInput.style.height = 'auto';
                messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + 'px';
                this.handleTyping();
            });

            // Enter to send, Shift+Enter for new line
            messageInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    this.sendMessage();
                }
            });
        }

        // Emoji picker
        this.setupEmojiPicker();

        // Sidebar overlay
        const overlay = document.getElementById('sidebarOverlay');
        if (overlay && sidebar) {
            overlay.addEventListener('click', () => {
                sidebar.classList.remove('open');
            });
        }
    }

    /**
     * Setup emoji picker
     */
    setupEmojiPicker() {
        const emojiBtn = document.getElementById('emojiBtn');
        const emojiPicker = document.getElementById('emojiPicker');
        const emojiGrid = document.getElementById('emojiGrid');
        const emojiTabs = document.querySelectorAll('.emoji-tab');
        const messageInput = document.getElementById('messageInput');

        if (!emojiBtn || !emojiPicker || !emojiGrid) return;

        // Emoji categories
        const emojis = {
            smileys: ['😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🥸', '🤩', '🥳', '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '☹️', '😣', '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬', '🤯', '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗', '🤔', '🤭', '🤫', '🤥', '😶', '😐', '😑', '😬', '🙄', '😯', '😦', '😧', '😮', '😲', '🥱', '😴', '🤤', '😪', '😵', '🤐', '🥴', '🤢', '🤮', '🤧', '😷', '🤒', '🤕'],
            hearts: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️', '✝️', '☪️', '🕉', '☸️', '✡️', '🔯', '🕎', '☯️', '☦️', '🛐', '⛎', '♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓', '🆔', '⚛️', '🉑', '☢️', '☣️', '📴', '📳', '🈶', '🈚', '🈸', '🈺', '🈷️', '✴️', '🆚', '💮', '🉐', '㊙️', '㊗️', '🈴', '🈵', '🈹', '🈲', '🅰️', '🅱️', '🆎', '🆑', '🅾️', '🆘', '❌', '⭕', '🛑', '⛔', '📛', '🚫', '💯', '💢', '♨️', '🚷', '🚯', '🚳', '🚱', '🔞', '📵', '🚭'],
            hands: ['👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💅', '🤳', '💪', '🦾', '🦵', '🦿', '🦶', '👣', '👂', '🦻', '👃', '🫀', '🫁', '🧠', '🦷', '🦴', '👀', '👁️', '👅', '👄', '💋', '🩸'],
            misc: ['🎉', '✨', '🎊', '🎈', '🎁', '🎀', '🕯️', '🎏', '🎐', '🪅', '🪆', '🧧', '✅', '❎', '💠', '🔘', '🔳', '🔲', '🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '⬛', '⬜', '🔴', '🟠', '🟡', '🟢', '🔵', '🟣', '⚫', '⚪', '🟤', '🔺', '🔻', '🔸', '🔹', '🔶', '🔷', '🔈', '🔇', '🔉', '🔊', '🔔', '🔕', '📣', '📢', '💬', '💭', '🗯️', '♠️', '♣️', '♥️', '♦️', '🃏', '🎴', '🀄', '🕐', '🕑', '🕒', '🕓', '🕔', '🕕', '🕖', '🕗', '🕘', '🕙', '🕚', '🕛', '🕜', '🕝', '🕞', '🕟', '🕠', '🕡', '🕢', '🕣', '🕤', '🕥', '🕦', '🕧']
        };

        let currentCategory = 'smileys';

        // Render emojis
        const renderEmojis = (category) => {
            emojiGrid.innerHTML = emojis[category].map(emoji => 
                `<button class="emoji-item" data-emoji="${emoji}">${emoji}</button>`
            ).join('');

            // Add click handlers
            emojiGrid.querySelectorAll('.emoji-item').forEach(btn => {
                btn.addEventListener('click', () => {
                    const emoji = btn.dataset.emoji;
                    const start = messageInput.selectionStart;
                    const end = messageInput.selectionEnd;
                    const text = messageInput.value;
                    messageInput.value = text.substring(0, start) + emoji + text.substring(end);
                    messageInput.focus();
                    messageInput.setSelectionRange(start + emoji.length, start + emoji.length);
                    emojiPicker.style.display = 'none';
                });
            });
        };

        // Toggle picker
        emojiBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const isVisible = emojiPicker.style.display !== 'none';
            emojiPicker.style.display = isVisible ? 'none' : 'block';
            if (!isVisible) {
                renderEmojis(currentCategory);
            }
        });

        // Tab switching
        emojiTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                emojiTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                currentCategory = tab.dataset.category;
                renderEmojis(currentCategory);
            });
        });

        // Close picker when clicking outside
        document.addEventListener('click', (e) => {
            if (!emojiPicker.contains(e.target) && !emojiBtn.contains(e.target)) {
                emojiPicker.style.display = 'none';
            }
        });

        renderEmojis(currentCategory);
    }

    /**
     * Handle typing indicator
     */
    handleTyping() {
        if (!this.currentChat) return;
        
        // Debounced typing indicator
        if (this.typingTimeout) clearTimeout(this.typingTimeout);
        
        // Could implement typing indicator to Firestore here
        this.typingTimeout = setTimeout(() => {
            // Clear typing status
        }, 2000);
    }

    /**
     * Setup connection status indicator
     */
    setupConnectionStatus() {
        const statusIndicator = document.getElementById('connectionStatus');
        
        this.app.setupConnectionListener((isOnline) => {
            if (statusIndicator) {
                statusIndicator.classList.toggle('online', isOnline);
                statusIndicator.classList.toggle('offline', !isOnline);
                statusIndicator.title = isOnline ? 'Online' : 'Offline';
            }
        });
    }

    /**
     * Load all users for chat
     */
    async loadUsers() {
        try {
            const usersList = document.getElementById('usersList');
            if (!usersList) return;

            // Show loading
            usersList.innerHTML = '<div class="loading-users">Loading users...</div>';

            // Get all users except current user
            const snapshot = await this.db.collection('users')
                .where(firebase.firestore.FieldPath.documentId(), '!=', this.currentUser.userId)
                .get();

            this.users.clear();
            snapshot.forEach(doc => {
                this.users.set(doc.id, { id: doc.id, ...doc.data() });
            });

            this.renderUsersList();

            // Listen for user status changes
            this.setupUsersListener();

        } catch (error) {
            console.error('Error loading users:', error);
            this.app.showNotification('Error loading users', 'error');
        }
    }

    /**
     * Setup real-time listener for user status changes
     */
    setupUsersListener() {
        if (this.usersListener) {
            this.usersListener();
        }

        this.usersListener = this.db.collection('users')
            .where(firebase.firestore.FieldPath.documentId(), '!=', this.currentUser.userId)
            .onSnapshot(snapshot => {
                snapshot.docChanges().forEach(change => {
                    if (change.type === 'modified') {
                        const userData = { id: change.doc.id, ...change.doc.data() };
                        this.users.set(change.doc.id, userData);
                        this.updateUserStatus(change.doc.id, userData);
                    }
                });
            });
    }

    /**
     * Render users list
     */
    renderUsersList() {
        const usersList = document.getElementById('usersList');
        if (!usersList) return;

        if (this.users.size === 0) {
            usersList.innerHTML = '<div class="no-users">No users found</div>';
            return;
        }

        const sortedUsers = Array.from(this.users.values())
            .sort((a, b) => {
                // Sort by online status first, then by name
                if (a.online && !b.online) return -1;
                if (!a.online && b.online) return 1;
                return (a.displayName || a.email).localeCompare(b.displayName || b.email);
            });

        usersList.innerHTML = sortedUsers.map(user => this.createUserItemHTML(user)).join('');

        // Add click handlers
        usersList.querySelectorAll('.user-item').forEach(item => {
            item.addEventListener('click', () => {
                const userId = item.dataset.userId;
                const user = this.users.get(userId);
                if (user) {
                    this.startChat(user);
                }
            });
        });
    }

    /**
     * Create HTML for a user item
     */
    createUserItemHTML(user) {
        const isOnline = user.online || false;
        const lastSeen = user.lastSeen ? this.app.formatTime(user.lastSeen.toMillis()) : 'Never';
        const statusText = isOnline ? 'Online' : `Last seen ${lastSeen}`;
        
        // Get initials (max 2 characters)
        const initials = user.displayName 
            ? user.displayName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
            : user.email[0].toUpperCase();

        // Show username if available
        const usernameDisplay = user.username ? `<span style="color: var(--primary-color); font-size: 0.85rem;">@${user.username}</span>` : '';

        return `
            <div class="user-item ${this.currentChat?.id === user.id ? 'active' : ''}" data-user-id="${user.id}">
                <div class="user-avatar">
                    ${initials}
                </div>
                <div class="user-info">
                    <div class="user-name">${this.app.escapeHtml(user.displayName || user.email)} ${usernameDisplay}</div>
                    <div class="user-status">
                        <span class="status-dot ${isOnline ? 'online' : 'offline'}"></span>
                        <span class="status-text">${statusText}</span>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * Update user status in the list
     */
    updateUserStatus(userId, userData) {
        const userItem = document.querySelector(`.user-item[data-user-id="${userId}"]`);
        if (userItem) {
            const statusDot = userItem.querySelector('.status-dot');
            const statusText = userItem.querySelector('.status-text');
            
            if (statusDot) {
                statusDot.classList.toggle('online', userData.online);
                statusDot.classList.toggle('offline', !userData.online);
            }
            
            if (statusText) {
                const lastSeen = userData.lastSeen ? this.app.formatTime(userData.lastSeen.toMillis()) : 'Never';
                statusText.textContent = userData.online ? 'Online' : `Last seen ${lastSeen}`;
            }
        }
    }

    /**
     * Handle user search
     */
    async handleSearch(query) {
        const usersList = document.getElementById('usersList');
        
        if (!query.trim()) {
            this.renderUsersList();
            return;
        }

        query = query.toLowerCase();
        
        // First search locally
        const filteredUsers = Array.from(this.users.values()).filter(user => {
            const name = (user.displayName || '').toLowerCase();
            const email = (user.email || '').toLowerCase();
            const username = (user.username || '').toLowerCase();
            return name.includes(query) || email.includes(query) || username.includes(query);
        });

        // If no local results, try Firestore search for username
        if (filteredUsers.length === 0 && query.length >= 3) {
            try {
                const usernameSnapshot = await this.db.collection('users')
                    .where('username', '==', query)
                    .get();
                
                usernameSnapshot.forEach(doc => {
                    if (doc.id !== this.currentUser.userId) {
                        const userData = { id: doc.id, ...doc.data() };
                        this.users.set(doc.id, userData);
                        filteredUsers.push(userData);
                    }
                });
            } catch (error) {
                console.error('Error searching by username:', error);
            }
        }

        if (filteredUsers.length === 0) {
            usersList.innerHTML = '<div class="no-users">No users found. Try searching by username (exact match).</div>';
        } else {
            usersList.innerHTML = filteredUsers.map(user => this.createUserItemHTML(user)).join('');
            
            // Re-attach click handlers
            usersList.querySelectorAll('.user-item').forEach(item => {
                item.addEventListener('click', () => {
                    const userId = item.dataset.userId;
                    const user = this.users.get(userId);
                    if (user) {
                        this.startChat(user);
                    }
                });
            });
        }
    }

    /**
     * Start a chat with a user
     */
    async startChat(user) {
        // Update active state in sidebar
        document.querySelectorAll('.user-item').forEach(item => {
            item.classList.remove('active');
        });
        const activeItem = document.querySelector(`.user-item[data-user-id="${user.id}"]`);
        if (activeItem) activeItem.classList.add('active');

        // Close sidebar on mobile
        if (window.innerWidth <= 768) {
            document.getElementById('sidebar').classList.remove('open');
        }

        this.currentChat = user;
        
        // Update chat header
        const chatHeader = document.getElementById('chatHeader');
        if (chatHeader) {
            // Get initials (max 2 characters)
            const initials = user.displayName 
                ? user.displayName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
                : user.email[0].toUpperCase();
            
            chatHeader.innerHTML = `
                <div class="chat-user-avatar">${initials}</div>
                <div class="chat-user-info">
                    <div class="chat-user-name">${this.app.escapeHtml(user.displayName || user.email)}</div>
                    <div class="chat-user-status">
                        <span class="status-dot ${user.online ? 'online' : 'offline'}"></span>
                        ${user.online ? 'Online' : 'Offline'}
                    </div>
                </div>
            `;
        }

        // Clear messages and show loading
        this.messages = [];
        this.renderMessages();

        // Load messages
        await this.loadMessages(user.id);

        // Setup real-time listener
        this.setupMessagesListener(user.id);
    }

    /**
     * Load chat messages
     */
    async loadMessages(otherUserId) {
        try {
            const encryptionKey = this.app.getEncryptionKey();
            
            // Query messages between current user and other user
            const snapshot = await this.db.collection('messages')
                .where('participants', 'array-contains', this.currentUser.userId)
                .orderBy('timestamp', 'desc')
                .limit(50)
                .get();

            const messages = [];
            
            for (const doc of snapshot.docs) {
                const data = doc.data();
                // Only include messages between these two users
                if (data.participants.includes(otherUserId)) {
                    try {
                        // Decrypt message
                        const encryptedData = this.crypto.deserialize(data.encryptedContent);
                        const decryptedContent = await this.crypto.decrypt(encryptedData, encryptionKey);
                        
                        messages.push({
                            id: doc.id,
                            ...data,
                            content: decryptedContent,
                            isSender: data.senderId === this.currentUser.userId
                        });
                    } catch (decryptError) {
                        console.error('Error decrypting message:', decryptError);
                        messages.push({
                            id: doc.id,
                            ...data,
                            content: '🔒 Unable to decrypt message',
                            isSender: data.senderId === this.currentUser.userId,
                            error: true
                        });
                    }
                }
            }

            // Sort by timestamp (oldest first)
            this.messages = messages.reverse();
            this.renderMessages();
            this.scrollToBottom();

        } catch (error) {
            console.error('Error loading messages:', error);
            this.app.showNotification('Error loading messages', 'error');
        }
    }

    /**
     * Setup real-time listener for new messages
     */
    setupMessagesListener(otherUserId) {
        // Unsubscribe from previous listener
        if (this.messagesListener) {
            this.messagesListener();
        }

        this.messagesListener = this.db.collection('messages')
            .where('participants', 'array-contains', this.currentUser.userId)
            .orderBy('timestamp', 'desc')
            .limit(1)
            .onSnapshot(async snapshot => {
                for (const change of snapshot.docChanges()) {
                    if (change.type === 'added') {
                        const data = change.doc.data();
                        
                        // Only process messages between these two users
                        if (data.participants.includes(otherUserId)) {
                            // Check if message already exists
                            if (!this.messages.find(m => m.id === change.doc.id)) {
                                await this.handleNewMessage(change.doc.id, data);
                            }
                        }
                    }
                }
            });
    }

    /**
     * Handle a new incoming message
     */
    async handleNewMessage(messageId, data) {
        const encryptionKey = this.app.getEncryptionKey();
        
        try {
            // Decrypt message
            const encryptedData = this.crypto.deserialize(data.encryptedContent);
            const decryptedContent = await this.crypto.decrypt(encryptedData, encryptionKey);
            
            const message = {
                id: messageId,
                ...data,
                content: decryptedContent,
                isSender: data.senderId === this.currentUser.userId
            };

            this.messages.push(message);
            this.renderMessage(message, true);
            this.scrollToBottom();

            // Mark as read if receiver
            if (!message.isSender) {
                await this.markAsRead(messageId);
            }

        } catch (error) {
            console.error('Error handling new message:', error);
        }
    }

    /**
     * Send a message
     */
    async sendMessage() {
        const messageInput = document.getElementById('messageInput');
        const sendBtn = document.getElementById('sendBtn');
        
        const content = messageInput.value.trim();
        if (!content || !this.currentChat) return;

        const encryptionKey = this.app.getEncryptionKey();
        
        // Show loading
        sendBtn.disabled = true;
        sendBtn.classList.add('sending');

        try {
            // Encrypt message
            const encryptedData = await this.crypto.encrypt(content, encryptionKey);
            const serialized = this.crypto.serialize(encryptedData);

            // Create message document
            const messageData = {
                senderId: this.currentUser.userId,
                recipientId: this.currentChat.id,
                participants: [this.currentUser.userId, this.currentChat.id],
                encryptedContent: serialized,
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                read: false
            };

            // Save to Firestore
            await this.db.collection('messages').add(messageData);

            // Clear input
            messageInput.value = '';
            messageInput.style.height = 'auto';

            // Update or create chat document
            await this.updateChatDocument(content);

        } catch (error) {
            console.error('Error sending message:', error);
            this.app.showNotification('Failed to send message', 'error');
        } finally {
            sendBtn.disabled = false;
            sendBtn.classList.remove('sending');
        }
    }

    /**
     * Update chat document with last message
     */
    async updateChatDocument(lastMessageContent) {
        try {
            const chatId = this.getChatId(this.currentUser.userId, this.currentChat.id);
            
            await this.db.collection('chats').doc(chatId).set({
                participants: [this.currentUser.userId, this.currentChat.id],
                lastMessage: lastMessageContent.substring(0, 100),
                lastMessageTime: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        } catch (error) {
            console.error('Error updating chat document:', error);
        }
    }

    /**
     * Generate consistent chat ID for two users
     */
    getChatId(userId1, userId2) {
        return [userId1, userId2].sort().join('_');
    }

    /**
     * Mark message as read
     */
    async markAsRead(messageId) {
        try {
            await this.db.collection('messages').doc(messageId).update({
                read: true
            });
        } catch (error) {
            console.error('Error marking message as read:', error);
        }
    }

    /**
     * Render all messages
     */
    renderMessages() {
        const messagesContainer = document.getElementById('messagesContainer');
        if (!messagesContainer) return;

        if (this.messages.length === 0) {
            messagesContainer.innerHTML = '<div class="no-messages">No messages yet. Start the conversation!</div>';
            return;
        }

        messagesContainer.innerHTML = '';
        this.messages.forEach(message => {
            this.renderMessage(message, false);
        });
    }

    /**
     * Render a single message
     */
    renderMessage(message, animate = false) {
        const messagesContainer = document.getElementById('messagesContainer');
        if (!messagesContainer) return;

        // Remove "no messages" placeholder if exists
        const noMessages = messagesContainer.querySelector('.no-messages');
        if (noMessages) noMessages.remove();

        const messageEl = document.createElement('div');
        messageEl.className = `message ${message.isSender ? 'sent' : 'received'} ${animate ? 'animate-in' : ''} ${message.error ? 'error' : ''}`;
        messageEl.dataset.messageId = message.id;

        const time = message.timestamp ? this.app.formatTime(message.timestamp.toMillis ? message.timestamp.toMillis() : message.timestamp) : 'Sending...';

        messageEl.innerHTML = `
            <div class="message-content">${this.app.escapeHtml(message.content)}</div>
            <div class="message-meta">
                <span class="message-time">${time}</span>
                ${message.isSender ? `<span class="message-status">${message.read ? '✓✓' : '✓'}</span>` : ''}
            </div>
        `;

        messagesContainer.appendChild(messageEl);
    }

    /**
     * Scroll messages to bottom
     */
    scrollToBottom() {
        const messagesContainer = document.getElementById('messagesContainer');
        if (messagesContainer) {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }
    }

    /**
     * Show empty state when no chat is selected
     */
    showEmptyState() {
        const chatArea = document.getElementById('chatArea');
        if (chatArea) {
            chatArea.innerHTML = `
                <div class="empty-chat">
                    <div class="empty-icon">💬</div>
                    <h3>Select a user to start chatting</h3>
                    <p>Choose someone from the sidebar to begin a secure conversation</p>
                </div>
            `;
        }
    }
}

// Create global instance and initialize
document.addEventListener('DOMContentLoaded', () => {
    const whisprChat = new WhisprChat();
    whisprChat.init();
    window.whisprChat = whisprChat;
});
