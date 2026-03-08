const { S3Client, CreateBucketCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
require('dotenv').config();

const client = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });
const uniqueBucket = `cpis-diag-${process.env.AWS_ACCESS_KEY_ID.toLowerCase()}`;

async function test() {
    try {
        console.log(`Checking/creating bucket: ${uniqueBucket}`);
        await client.send(new CreateBucketCommand({ Bucket: uniqueBucket }));
        console.log("Bucket ready.");
        
        await client.send(new PutObjectCommand({
            Bucket: uniqueBucket,
            Key: 'test.txt',
            Body: 'hello world'
        }));
        console.log("Upload successful!");
    } catch(e) {
        console.error("Error:", e.message);
    }
}
test();
