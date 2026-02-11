/**
 * Whispr End-to-End Encryption Module
 * Uses Web Crypto API with AES-256-GCM for message encryption
 */

class WhisprCrypto {
    constructor() {
        this.algorithm = 'AES-GCM';
        this.keyLength = 256;
        this.ivLength = 12;
        this.saltLength = 16;
        this.iterations = 100000;
    }

    /**
     * Derive an AES-256 key from a password using PBKDF2
     * @param {string} password - User's password
     * @param {Uint8Array} salt - Random salt
     * @returns {Promise<CryptoKey>} - Derived AES key
     */
    async deriveKey(password, salt) {
        const encoder = new TextEncoder();
        const passwordData = encoder.encode(password);

        // Import password as key material
        const keyMaterial = await crypto.subtle.importKey(
            'raw',
            passwordData,
            { name: 'PBKDF2' },
            false,
            ['deriveKey']
        );

        // Derive AES-GCM key using PBKDF2
        const key = await crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: salt,
                iterations: this.iterations,
                hash: 'SHA-256'
            },
            keyMaterial,
            {
                name: this.algorithm,
                length: this.keyLength
            },
            false,
            ['encrypt', 'decrypt']
        );

        return key;
    }

    /**
     * Generate a random salt
     * @returns {Uint8Array} - Random salt
     */
    generateSalt() {
        return crypto.getRandomValues(new Uint8Array(this.saltLength));
    }

    /**
     * Generate a random IV
     * @returns {Uint8Array} - Random IV
     */
    generateIV() {
        return crypto.getRandomValues(new Uint8Array(this.ivLength));
    }

    /**
     * Encrypt a message using AES-256-GCM
     * @param {string} plaintext - Message to encrypt
     * @param {string} password - Encryption password
     * @returns {Promise<Object>} - Encrypted data with salt, iv, and ciphertext
     */
    async encrypt(plaintext, password) {
        try {
            const salt = this.generateSalt();
            const iv = this.generateIV();
            const key = await this.deriveKey(password, salt);

            const encoder = new TextEncoder();
            const data = encoder.encode(plaintext);

            const ciphertext = await crypto.subtle.encrypt(
                {
                    name: this.algorithm,
                    iv: iv
                },
                key,
                data
            );

            return {
                salt: Array.from(salt),
                iv: Array.from(iv),
                ciphertext: Array.from(new Uint8Array(ciphertext))
            };
        } catch (error) {
            console.error('Encryption error:', error);
            throw new Error('Failed to encrypt message');
        }
    }

    /**
     * Decrypt a message using AES-256-GCM
     * @param {Object} encryptedData - Object containing salt, iv, and ciphertext
     * @param {string} password - Decryption password
     * @returns {Promise<string>} - Decrypted plaintext
     */
    async decrypt(encryptedData, password) {
        try {
            const salt = new Uint8Array(encryptedData.salt);
            const iv = new Uint8Array(encryptedData.iv);
            const ciphertext = new Uint8Array(encryptedData.ciphertext);

            const key = await this.deriveKey(password, salt);

            const decrypted = await crypto.subtle.decrypt(
                {
                    name: this.algorithm,
                    iv: iv
                },
                key,
                ciphertext
            );

            const decoder = new TextDecoder();
            return decoder.decode(decrypted);
        } catch (error) {
            console.error('Decryption error:', error);
            throw new Error('Failed to decrypt message - invalid password or corrupted data');
        }
    }

    /**
     * Serialize encrypted data for storage/transmission
     * @param {Object} encryptedData - Encrypted data object
     * @returns {string} - Base64 encoded string
     */
    serialize(encryptedData) {
        const combined = [
            ...encryptedData.salt,
            ...encryptedData.iv,
            ...encryptedData.ciphertext
        ];
        return btoa(String.fromCharCode(...combined));
    }

    /**
     * Deserialize encrypted data from storage/transmission
     * @param {string} serialized - Base64 encoded string
     * @returns {Object} - Encrypted data object
     */
    deserialize(serialized) {
        const combined = new Uint8Array(
            atob(serialized).split('').map(char => char.charCodeAt(0))
        );

        return {
            salt: Array.from(combined.slice(0, this.saltLength)),
            iv: Array.from(combined.slice(this.saltLength, this.saltLength + this.ivLength)),
            ciphertext: Array.from(combined.slice(this.saltLength + this.ivLength))
        };
    }

    /**
     * Generate a secure random encryption key for a user
     * This creates a key that can be stored (encrypted) on the server
     * @returns {Promise<string>} - Base64 encoded random key
     */
    async generateUserKey() {
        const key = await crypto.subtle.generateKey(
            {
                name: this.algorithm,
                length: this.keyLength
            },
            true,
            ['encrypt', 'decrypt']
        );

        const exported = await crypto.subtle.exportKey('raw', key);
        return btoa(String.fromCharCode(...new Uint8Array(exported)));
    }

    /**
     * Hash a string using SHA-256
     * @param {string} data - Data to hash
     * @returns {Promise<string>} - Hex encoded hash
     */
    async hash(data) {
        const encoder = new TextEncoder();
        const dataBuffer = encoder.encode(data);
        const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }
}

// Create global instance
const whisprCrypto = new WhisprCrypto();
window.whisprCrypto = whisprCrypto;
