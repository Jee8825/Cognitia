const { APIGatewayClient, GetRestApisCommand } = require('@aws-sdk/client-api-gateway');

const client = new APIGatewayClient({
    region: process.env.AWS_REGION || 'us-east-1',
});

/**
 * Validates Amazon API Gateway integration by listing REST APIs.
 * @returns {Promise<Object>} - API Gateway health check data
 */
async function checkApiGatewayHealth() {
    try {
        const command = new GetRestApisCommand({
            limit: 10
        });
        const response = await client.send(command);
        return {
            status: "connected",
            apiCount: response.items ? response.items.length : 0,
            service: "Amazon API Gateway"
        };
    } catch (error) {
        if (error?.name === 'AccessDeniedException' || String(error?.message || '').toLowerCase().includes('not authorized')) {
            return {
                status: "limited",
                message: error.message,
                service: "Amazon API Gateway"
            };
        }
        console.error("Error pinging API Gateway:", error);
        return {
            status: "error",
            message: error.message,
            service: "Amazon API Gateway"
        };
    }
}

module.exports = {
    checkApiGatewayHealth
};
