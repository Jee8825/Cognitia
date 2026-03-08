require('dotenv').config();
const aiController = require('./controllers/aiController');

const req = {
    body: { text: "Hello world", targetLang: "hi" }
};

const res = {
    status: function (code) {
        console.log("Status:", code);
        return this;
    },
    json: function (data) {
        console.log("JSON:", JSON.stringify(data, null, 2));
    }
};

console.log("Testing translate...");
aiController.translate(req, res).catch(console.error);
