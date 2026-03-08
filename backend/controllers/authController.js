const dynamoService = require('../services/dynamoService');
const sesService = require('../services/sesService');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../config/auth');

const JWT_SECRET = getJwtSecret();

exports.signup = async (req, res) => {
    try {
        const name = String(req.body?.name || '').trim();
        const email = String(req.body?.email || '').trim().toLowerCase();
        const password = String(req.body?.password || '');

        if (!name || !email || !password) {
            return res.status(400).json({ error: 'Name, email, and password are required' });
        }
        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters long' });
        }

        // Check if user already exists
        const existingUser = await dynamoService.getUserById(email);
        if (existingUser) {
            return res.status(400).json({ error: 'User already exists' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Save user
        const newUser = await dynamoService.createUser({
            name,
            email,
            password: hashedPassword
        });

        // Generate JWT
        const token = jwt.sign({ id: newUser.id, email: newUser.email, name: newUser.name }, JWT_SECRET, {
            expiresIn: '7d'
        });

        // -- AWS SES Sandbox Verification Logic --
        // Try to verify or welcome the user silently in the background
        setImmediate(async () => {
            try {
                const verification = await sesService.checkVerification(email);
                if (verification && verification.verified) {
                    // Already verified (rare on new signup unless deleted/recreated), send Welcome Email
                    const welcomeHtml = `
                    <div style="font-family: Arial, sans-serif; background: #0f172a; color: #fff; padding: 40px; border-radius: 12px; max-width: 600px; margin: 0 auto;">
                        <h1 style="color: #60a5fa;">Welcome to AI Mentor! 🚀</h1>
                        <p style="font-size: 16px; line-height: 1.6; color: #cbd5e1;">Hi ${name},</p>
                        <p style="font-size: 16px; line-height: 1.6; color: #cbd5e1;">Your account has been successfully created. We are excited to help you accelerate your programming journey with our Cognitive Programming Intelligence System.</p>
                        <div style="margin-top: 30px; text-align: center;">
                            <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}" style="background: #3b82f6; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Go to Dashboard</a>
                        </div>
                    </div>`;
                    await sesService.sendEmail(email, "Welcome to AI Mentor!", welcomeHtml);
                } else {
                    // Not verified in SES, trigger the AWS Verification Email
                    console.log(`[Signup] User ${email} is not SES verified. Triggering verification email...`);
                    await sesService.verifyEmail(email);
                }
            } catch (err) {
                console.error('[Signup SES Automation Error]:', err.message);
            }
        });

        res.status(201).json({
            token,
            user: { id: newUser.id, name: newUser.name, email: newUser.email }
        });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ error: 'Internal server error during signup' });
    }
};

exports.login = async (req, res) => {
    try {
        const email = String(req.body?.email || '').trim().toLowerCase();
        const password = String(req.body?.password || '');

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        // Get user
        const user = await dynamoService.getUserById(email);
        if (!user) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }

        // Compare password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }

        // Generate JWT
        const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, {
            expiresIn: '7d'
        });

        res.json({
            token,
            user: { id: user.id, name: user.name, email: user.email }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Internal server error during login' });
    }
};

exports.getProfile = async (req, res) => {
    try {
        const user = await dynamoService.getUserById(req.user.email);
        if (!user) return res.status(404).json({ error: 'User not found' });

        // Remove password hash before returning
        delete user.password;
        res.json({ user });
    } catch (err) {
        console.error("Get Profile Error:", err);
        res.status(500).json({ error: 'Server Error getting profile' });
    }
};

exports.updatePreferences = async (req, res) => {
    try {
        const { preferences } = req.body;
        if (!preferences) return res.status(400).json({ error: 'Preferences object required' });

        const updatedPrefs = await dynamoService.updateUserPreferences(req.user.email, preferences);
        res.json({ success: true, preferences: updatedPrefs });
    } catch (err) {
        console.error("Update Preferences Error:", err);
        res.status(500).json({ error: 'Server Error updating preferences' });
    }
};
