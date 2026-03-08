const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

const defaultCorsOrigins = 'http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174';
const configuredCorsOrigins = [process.env.CORS_ALLOWED_ORIGINS, process.env.CORS_ALLOWED_ORIGIN]
    .map(value => String(value || '').trim())
    .filter(Boolean)
    .join(',');

const allowedOrigins = (configuredCorsOrigins || defaultCorsOrigins)
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true
}));
app.use(express.json({ limit: '10mb' }));

const aiRoute = require('./routes/aiRoute');
const authRoute = require('./routes/authRoute');

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'Cognitive Programming Intelligence System Backend' });
});

app.use('/api/ai', aiRoute);
app.use('/api/auth', authRoute);

const serverless = require('serverless-http');

// Local Development Server (only runs if not in Lambda)
if (process.env.NODE_ENV !== 'production' && !process.env.LAMBDA_TASK_ROOT) {
    const automationService = require('./services/automationService');
    const bedrockService = require('./services/bedrockService');

    app.listen(PORT, () => {
        console.log(`Server is running locally on port ${PORT}`);

        // Initialize n8n automation schedules locally
        automationService.initSchedules();

        // Bedrock warmup: keep TLS connection alive locally
        bedrockService.warmupPing();
        setInterval(() => bedrockService.warmupPing(), 5 * 60 * 1000);
    });
}

// Serverless Handler Export
module.exports.handler = serverless(app, {
    provider: 'aws',
});
