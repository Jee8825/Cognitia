const {
    TranscribeClient,
    StartTranscriptionJobCommand,
    GetTranscriptionJobCommand
} = require('@aws-sdk/client-transcribe');
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');

const transcribeClient = new TranscribeClient({
    region: process.env.AWS_REGION || 'us-east-1',
});

const s3Client = new S3Client({
    region: process.env.AWS_REGION || 'us-east-1',
});

const BUCKET_NAME = process.env.S3_BUCKET_NAME || 'cpis-ai-mentor-uploads';

/**
 * Validates Amazon Transcribe integration.
 */
async function checkTranscribeHealth() {
    try {
        // Prefer a low-privilege probe. Some IAM roles can transcribe but cannot list all jobs.
        const command = new GetTranscriptionJobCommand({ TranscriptionJobName: 'cpis-health-probe' });
        await transcribeClient.send(command);
        return { status: "connected", service: "Amazon Transcribe", probe: "get-job" };
    } catch (error) {
        if (error?.name === 'NotFoundException' || error?.$metadata?.httpStatusCode === 404) {
            return { status: "connected", service: "Amazon Transcribe", probe: "get-job" };
        }
        if (String(error?.message || '').toLowerCase().includes("couldn't be found")) {
            return { status: "connected", service: "Amazon Transcribe", probe: "get-job" };
        }
        if (error?.name === 'AccessDeniedException') {
            // Keep this non-fatal in stack health when the role lacks read-list scope.
            return { status: "limited", message: error.message, service: "Amazon Transcribe", probe: "get-job" };
        }
        return { status: "error", message: error.message, service: "Amazon Transcribe" };
    }
}

/**
 * Starts a transcription job by uploading audio to S3.
 * @param {Buffer} audioBuffer - The raw audio data.
 * @param {string} mimeType - The mime type of the audio.
 * @returns {Promise<Object>} - The job details.
 */
async function startTranscription(audioBuffer, mimeType) {
    const jobId = `transcribe-${Date.now()}`;
    const fileKey = `audio/${jobId}.webm`;

    try {
        // 1. Ensure bucket exists and upload to S3
        try {
            await s3Client.send(new PutObjectCommand({
                Bucket: BUCKET_NAME,
                Key: fileKey,
                Body: audioBuffer,
                ContentType: mimeType
            }));
        } catch (s3Error) {
            // If bucket doesn't exist, try to create it (if permissions allow)
            if (s3Error.name === 'NoSuchBucket' || s3Error.code === 'NoSuchBucket') {
                const { CreateBucketCommand } = require('@aws-sdk/client-s3');
                await s3Client.send(new CreateBucketCommand({ Bucket: BUCKET_NAME }));
                // Retry upload
                await s3Client.send(new PutObjectCommand({
                    Bucket: BUCKET_NAME,
                    Key: fileKey,
                    Body: audioBuffer,
                    ContentType: mimeType
                }));
            } else {
                throw s3Error;
            }
        }

        const fileUri = `s3://${BUCKET_NAME}/${fileKey}`;

        // 2. Start Transcription Job
        await transcribeClient.send(new StartTranscriptionJobCommand({
            TranscriptionJobName: jobId,
            LanguageCode: 'en-US',
            MediaFormat: 'webm',
            Media: { MediaFileUri: fileUri },
            OutputBucketName: BUCKET_NAME,
            OutputKey: `transcripts/${jobId}.json`
        }));

        return { success: true, jobId };
    } catch (error) {
        console.error("Start Transcribe Error:", error);
        return { success: false, message: error.message };
    }
}

/**
 * Checks the status of a transcription job and fetches result if completed.
 * @param {string} jobId - The AWS Transcribe job name.
 * @returns {Promise<Object>} - The job status and result.
 */
async function getTranscriptionStatus(jobId) {
    try {
        const { TranscriptionJob } = await transcribeClient.send(new GetTranscriptionJobCommand({
            TranscriptionJobName: jobId
        }));

        const status = TranscriptionJob.TranscriptionJobStatus;

        if (status === 'COMPLETED') {
            const transcriptKey = `transcripts/${jobId}.json`;

            // Fetch the transcript JSON from S3
            const getObjectResponse = await s3Client.send(new GetObjectCommand({
                Bucket: BUCKET_NAME,
                Key: transcriptKey
            }));

            const responseBody = await getObjectResponse.Body.transformToString();
            const transcriptData = JSON.parse(responseBody);
            const finalResult = transcriptData.results.transcripts[0].transcript;

            return { success: true, status: 'COMPLETED', text: finalResult };
        }

        if (status === 'FAILED') {
            return { success: true, status: 'FAILED', message: TranscriptionJob.FailureReason };
        }

        return { success: true, status: status }; // IN_PROGRESS or QUEUED
    } catch (error) {
        console.error("Get Transcribe Status Error:", error);
        return { success: false, message: error.message };
    }
}

module.exports = {
    checkTranscribeHealth,
    startTranscription,
    getTranscriptionStatus,
    simulateTranscription: async () => ({ success: true, text: "Simulated text" })
};
