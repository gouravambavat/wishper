# Whispr - End-to-End Encrypted Chat

A free, secure, and beautiful real-time messaging application with end-to-end encryption using AES-256.

![Whispr](https://img.shields.io/badge/Whispr-Secure%20Messaging-blue)
![License](https://img.shields.io/badge/License-Free-green)
![Encryption](https://img.shields.io/badge/Encryption-AES--256-red)

## Features

- **End-to-End Encryption**: All messages are encrypted with AES-256-GCM before leaving your device
- **Real-Time Messaging**: Instant message delivery using Firebase Firestore
- **Free Forever**: No subscriptions, no ads, completely free
- **Beautiful UI**: Modern glassmorphism design with smooth animations
- **Fully Responsive**: Works perfectly on mobile, tablet, and desktop
- **Secure**: Your encryption keys never leave your device

## Tech Stack

- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Backend**: Firebase (Authentication + Firestore)
- **Encryption**: Web Crypto API (AES-256-GCM)
- **Hosting**: Compatible with Vercel, Netlify, or Firebase Hosting

## Project Structure

```
/whispr
├── /public
│   ├── index.html      # Landing page
│   ├── login.html      # Authentication page
│   └── chat.html       # Main chat interface
├── /css
│   └── style.css       # All styles (glassmorphism theme)
├── /js
│   ├── auth.js         # Authentication logic
│   ├── chat.js         # Chat functionality
│   ├── crypto.js       # AES-256 encryption/decryption
│   └── app.js          # Shared utilities
├── /config
│   └── firebase.js     # Firebase configuration
└── README.md           # This file
```

## Setup Instructions

### Prerequisites

- A Firebase account (free tier is sufficient)
- A modern web browser
- Optional: Vercel or Netlify account for hosting

### Step 1: Create a Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Create a project"
3. Enter a project name (e.g., "whispr-chat")
4. Disable Google Analytics (optional)
5. Click "Create project"

### Step 2: Enable Authentication

1. In your Firebase project, go to "Build" → "Authentication"
2. Click "Get started"
3. Enable "Email/Password" provider
4. Click "Save"

### Step 3: Create Firestore Database

1. Go to "Build" → "Firestore Database"
2. Click "Create database"
3. Choose "Start in test mode" (you can add security rules later)
4. Select a location close to your users
5. Click "Enable"

### Step 4: Get Firebase Configuration

1. Go to Project Settings (gear icon)
2. Scroll down to "Your apps" section
3. Click the web icon (</>)
4. Register your app with a nickname
5. Copy the Firebase configuration object

### Step 5: Configure the App

1. Open `config/firebase.js`
2. Replace the placeholder values with your Firebase configuration:

```javascript
const firebaseConfig = {
    apiKey: "your-actual-api-key",
    authDomain: "your-project-id.firebaseapp.com",
    projectId: "your-project-id",
    storageBucket: "your-project-id.appspot.com",
    messagingSenderId: "123456789",
    appId: "your-app-id"
};
```

### Step 6: Run the App

#### Option A: Open Directly
Simply open `public/index.html` in your web browser.

#### Option B: Use a Local Server
For better functionality, use a local development server:

**Using VS Code Live Server:**
1. Install the "Live Server" extension
2. Right-click on `public/index.html`
3. Select "Open with Live Server"

**Using Python:**
```bash
cd public
python -m http.server 8080
```
Then open http://localhost:8080

**Using Node.js:**
```bash
npx serve public
```

### Step 7: Deploy (Optional)

#### Deploy to Vercel
1. Go to [Vercel](https://vercel.com)
2. Import your GitHub repository or drag-and-drop your project folder
3. Set the root directory to `public`
4. Deploy

#### Deploy to Netlify
1. Go to [Netlify](https://netlify.com)
2. Drag and drop your `public` folder
3. Your site will be live instantly

#### Deploy to Firebase Hosting
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
firebase deploy
```

## How It Works

### Encryption Flow

1. **User Registration**: When a user signs up, their password is hashed with their UID to create a unique encryption key
2. **Message Encryption**: Before sending, each message is encrypted using AES-256-GCM with the user's derived key
3. **Storage**: Only encrypted messages are stored in Firestore
4. **Decryption**: When receiving a message, it's decrypted on the client side using the same derived key

### Security Notes

- **Encryption Keys**: Never stored on the server, derived from your password
- **Messages**: Always encrypted in transit and at rest
- **No Backdoors**: We cannot read your messages even if we wanted to
- **Session Management**: Secure session storage with localStorage

## Firestore Security Rules

After testing, update your Firestore security rules for production:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users can only read/write their own user document
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Messages can only be read by participants
    match /messages/{messageId} {
      allow read: if request.auth != null && 
        resource.data.participants.hasAny([request.auth.uid]);
      allow create: if request.auth != null && 
        request.resource.data.participants.hasAny([request.auth.uid]);
      allow update, delete: if false;
    }
    
    // Chats can only be accessed by participants
    match /chats/{chatId} {
      allow read, write: if request.auth != null && 
        resource.data.participants.hasAny([request.auth.uid]);
    }
  }
}
```

## Browser Compatibility

- Chrome 60+
- Firefox 60+
- Safari 12+
- Edge 79+

Requires support for:
- Web Crypto API
- ES6+ JavaScript
- CSS Grid and Flexbox
- CSS Backdrop Filter

## Troubleshooting

### "Firebase is not defined"
Make sure you have an internet connection and Firebase scripts are loading properly.

### "Unable to decrypt message"
This happens when:
- You're logged in on a different device/browser without the same encryption key
- The message was corrupted
- There's a password mismatch

### Messages not sending
Check:
1. Firebase configuration is correct
2. Firestore database is created
3. You have internet connectivity
4. Browser console for errors

### "No users found"
- Make sure other users have registered
- Check that you're not filtering too strictly in search

## Development

### Adding Features

The codebase is organized for easy extension:

- **Authentication**: Modify `js/auth.js`
- **Chat Features**: Modify `js/chat.js`
- **Encryption**: Modify `js/crypto.js`
- **Styling**: Modify `css/style.css`

### Customization

**Colors**: Edit CSS variables in `style.css`:
```css
:root {
    --primary-color: #00d4ff;
    --secondary-color: #9d4edd;
    /* ... */
}
```

## Contributing

This is a personal project. Feel free to fork and modify for your own use.

## License

Free to use for personal and commercial projects. No attribution required.

## Credits

Built by **Mr Gourav**

---

**Note**: This application is provided as-is. While we use industry-standard encryption, no system is 100% secure. Use at your own risk for sensitive communications.
