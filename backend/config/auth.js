const crypto = require('crypto');

let jwtSecret = process.env.JWT_SECRET;
const insecureSecrets = new Set([
    'change-me-in-env',
    'your-jwt-secret-here',
    'changeme',
    'secret'
]);

function hasStrongSecret(secret) {
    const normalized = String(secret || '').trim();
    if (!normalized) return false;
    if (insecureSecrets.has(normalized.toLowerCase())) return false;
    return normalized.length >= 32;
}

if (!hasStrongSecret(jwtSecret)) {
    if (process.env.NODE_ENV === 'production') {
        throw new Error('A strong JWT_SECRET (at least 32 chars) is required in production');
    }

    // Development-only ephemeral fallback to avoid shipping a shared static/weak secret.
    jwtSecret = crypto.randomBytes(48).toString('hex');
    console.warn('[Auth] JWT_SECRET is missing/weak. Using an ephemeral development secret.');
}

function getJwtSecret() {
    return jwtSecret;
}

module.exports = {
    getJwtSecret
};
