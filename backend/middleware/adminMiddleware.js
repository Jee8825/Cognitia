function adminMiddleware(req, res, next) {
    const configuredAdmin = (process.env.USER_EMAIL || '').toLowerCase().trim();
    const requester = (req.user?.email || '').toLowerCase().trim();

    if (!configuredAdmin) {
        return res.status(500).json({ error: 'Admin user is not configured' });
    }

    if (!requester || requester !== configuredAdmin) {
        return res.status(403).json({ error: 'Admin access required' });
    }

    next();
}

module.exports = adminMiddleware;
