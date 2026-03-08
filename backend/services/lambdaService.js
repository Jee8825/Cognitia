const { LambdaClient, ListFunctionsCommand } = require('@aws-sdk/client-lambda');

const client = new LambdaClient({
    region: process.env.AWS_REGION || 'us-east-1',
});

/**
 * Validates AWS Lambda integration by listing functions.
 * @returns {Promise<Object>} - Lambda health check data
 */
async function checkLambdaHealth() {
    try {
        const command = new ListFunctionsCommand({
            MaxItems: 10
        });
        const response = await client.send(command);
        return {
            status: "connected",
            functionCount: response.Functions ? response.Functions.length : 0,
            service: "AWS Lambda"
        };
    } catch (error) {
        if (error?.name === 'AccessDeniedException' || String(error?.message || '').toLowerCase().includes('not authorized')) {
            return {
                status: "limited",
                message: error.message,
                service: "AWS Lambda"
            };
        }
        console.error("Error pinging Lambda:", error);
        return {
            status: "error",
            message: error.message,
            service: "AWS Lambda"
        };
    }
}

module.exports = {
    checkLambdaHealth
};
