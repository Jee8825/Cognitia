const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../config/auth');

const JWT_SECRET = getJwtSecret();

function authMiddleware(req, res, next) {
    // Get token from header
    const token = req.header('Authorization');

    // Check if no token
    if (!token) {
        return res.status(401).json({ error: 'No token, authorization denied' });
    }

    try {
        // Verify token. Expecting format "Bearer <token>"
        const actualToken = token.startsWith('Bearer ') ? token.slice(7, token.length).trim() : token;

        const decoded = jwt.verify(actualToken, JWT_SECRET);
        req.user = decoded; // payload contains id and email
        next();
    } catch (err) {
        console.error("JWT Verification failed. Token:", token.substring(0, 10) + "...");
        console.error("JWT Error Name:", err.name);
        console.error("JWT Error Message:", err.message);
        res.status(401).json({ error: 'Token is not valid' });
    }
}

module.exports = authMiddleware;
