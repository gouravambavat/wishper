// Firebase Configuration for Whispr
// Replace with your Firebase project credentials

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBzy5ZGXwZtcZmI-zQ7YFx4DUT8VKIrt8A",
  authDomain: "wishper-52079.firebaseapp.com",
  databaseURL: "https://wishper-52079-default-rtdb.firebaseio.com",
  projectId: "wishper-52079",
  storageBucket: "wishper-52079.firebasestorage.app",
  messagingSenderId: "412896347084",
  appId: "1:412896347084:web:8b35450d3c7d4bef429369"
};

// Initialize Firebase App
firebase.initializeApp(firebaseConfig);

// Initialize Firebase Authentication and Firestore
const auth = firebase.auth();
const db = firebase.firestore();

// Enable offline persistence for Firestore
db.enablePersistence({
    synchronizeTabs: true
}).catch((err) => {
    if (err.code === 'failed-precondition') {
        console.warn('Multiple tabs open, persistence can only be enabled in one tab at a time.');
    } else if (err.code === 'unimplemented') {
        console.warn('Browser does not support offline persistence.');
    }
});

// Export for use in other modules
window.auth = auth;
window.db = db;
