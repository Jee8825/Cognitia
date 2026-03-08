require('dotenv').config();
const { generateSpeechAudio } = require('./services/sarvamTTSService');

async function run() {
  try {
    console.log("Starting Sarvam TTS generation...");
    const stream = await generateSpeechAudio('नमस्ते, आप कैसे हैं?', 'Hindi');
    console.log("Successfully got stream", stream);
  } catch (err) {
    console.error("FAIL:", err);
  }
}

run();
