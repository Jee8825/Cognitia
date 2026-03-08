const { SESClient, SendEmailCommand, VerifyEmailIdentityCommand, GetIdentityVerificationAttributesCommand } = require('@aws-sdk/client-ses');

/**
 * AWS SES Email Service — Sends premium HTML emails directly.
 * Free tier: 62,000 emails/month when sent from EC2.
 */

const client = new SESClient({
    region: process.env.AWS_REGION || 'us-east-1',
});

/**
 * Sends an HTML email via AWS SES.
 * @param {string} to - Recipient email
 * @param {string} subject - Email subject
 * @param {string} htmlBody - Full HTML email content
 * @returns {Promise<Object>} - SES response
 */
async function sendEmail(to, subject, htmlBody) {
    if (!to) {
        console.log('[SES] No recipient email configured (USER_EMAIL). Skipping send.');
        return null;
    }

    const senderEmail = process.env.SES_SENDER_EMAIL || to; // In sandbox mode, sender must be verified too

    const command = new SendEmailCommand({
        Source: senderEmail,
        Destination: {
            ToAddresses: [to]
        },
        Message: {
            Subject: {
                Data: subject,
                Charset: 'UTF-8'
            },
            Body: {
                Html: {
                    Data: htmlBody,
                    Charset: 'UTF-8'
                }
            }
        }
    });

    try {
        const response = await client.send(command);
        console.log(`[SES] ✅ Email sent to ${to}: "${subject}" (MessageId: ${response.MessageId})`);
        return response;
    } catch (error) {
        if (error.name === 'MessageRejected' && error.message.includes('not verified')) {
            console.error(`[SES] ❌ Email address not verified. Run: await sesService.verifyEmail('${to}')`);
            console.error('[SES] Note: In SES sandbox mode, both sender and recipient must be verified.');
        } else {
            console.error(`[SES] ❌ Send failed: ${error.message}`);
        }
        return null;
    }
}

/**
 * Verifies an email address with SES (required in sandbox mode).
 * AWS will send a verification link to the email address.
 * @param {string} email - Email to verify
 */
async function verifyEmail(email) {
    try {
        const command = new VerifyEmailIdentityCommand({ EmailAddress: email });
        await client.send(command);
        console.log(`[SES] 📧 Verification email sent to ${email}. Check your inbox and click the link!`);
        return { success: true, message: `Verification email sent to ${email}` };
    } catch (error) {
        console.error(`[SES] Verify error: ${error.message}`);
        return { success: false, error: error.message };
    }
}

/**
 * Checks if an email is verified with SES.
 * @param {string} email - Email to check
 */
async function checkVerification(email) {
    try {
        const command = new GetIdentityVerificationAttributesCommand({
            Identities: [email]
        });
        const response = await client.send(command);
        const attrs = response.VerificationAttributes?.[email];
        return {
            email,
            verified: attrs?.VerificationStatus === 'Success',
            status: attrs?.VerificationStatus || 'NotStarted'
        };
    } catch (error) {
        console.error(`[SES] Check verification error: ${error.message}`);
        return { email, verified: false, status: 'Error' };
    }
}

/**
 * Health check for SES service.
 */
async function checkSESHealth() {
    try {
        const userEmail = process.env.USER_EMAIL;
        if (!userEmail) return { status: 'not_configured', message: 'USER_EMAIL not set in .env' };

        const verification = await checkVerification(userEmail);
        return {
            status: verification.verified ? 'ready' : 'needs_verification',
            email: userEmail,
            verified: verification.verified,
            verificationStatus: verification.status
        };
    } catch (error) {
        return { status: 'error', message: error.message };
    }
}

module.exports = {
    sendEmail,
    verifyEmail,
    checkVerification,
    checkSESHealth
};
