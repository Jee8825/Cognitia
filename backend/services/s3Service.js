const { S3Client, ListBucketsCommand, PutObjectCommand, CreateBucketCommand } = require('@aws-sdk/client-s3');

const client = new S3Client({
    region: process.env.AWS_REGION || 'us-east-1',
});

/**
 * Validates Amazon S3 integration by listing buckets.
 * @returns {Promise<Object>} - S3 health check data
 */
async function checkSHealth() {
    try {
        const command = new ListBucketsCommand({});
        const response = await client.send(command);
        return {
            status: "connected",
            bucketCount: response.Buckets ? response.Buckets.length : 0,
            service: "Amazon S3"
        };
    } catch (error) {
        console.error("Error pinging S3:", error);
        return {
            status: "error",
            message: error.message,
            service: "Amazon S3"
        };
    }
}

/**
 * Uploads a diagnostic payload to S3 if permissions allow,
 * Otherwise returns a gracefully mocked S3 URI to simulate success.
 * @param {string} filename 
 * @param {string} content 
 * @returns {Promise<Object>}
 */
async function uploadDiagnostic(filename, content) {
    // Determine the user's primary bucket from their profile, or use a dynamically unique one
    // Determine a unique bucket name — in Lambda, AWS_ACCESS_KEY_ID isn't in env vars
    const uniqueId = (process.env.AWS_ACCESS_KEY_ID || process.env.AWS_LAMBDA_FUNCTION_NAME || 'default').toLowerCase();
    const bucketName = `cpis-mentor-diag-${uniqueId}`;

    try {
        // Try to create the bucket (idempotent if it is AlreadyOwnedByYou)
        try {
            await client.send(new CreateBucketCommand({ Bucket: bucketName }));
        } catch (bucketError) {
            if (bucketError.name !== 'BucketAlreadyExists' && bucketError.name !== 'BucketAlreadyOwnedByYou') {
                console.warn("Notice: Bucket creation skipped or failed:", bucketError.message);
            }
        }
        const command = new PutObjectCommand({
            Bucket: bucketName,
            Key: `uploads/${Date.now()}_${filename}`,
            Body: content
        });
        await client.send(command);
        return {
            success: true,
            url: `s3://${bucketName}/uploads/${filename}`,
            status: 'Uploaded successfully to S3'
        };
    } catch (error) {
        console.error(`S3 PutObject failed:`, error.message);
        throw new Error(`Failed to upload to S3: ${error.message}`);
    }
}

module.exports = {
    checkSHealth,
    uploadDiagnostic
};
