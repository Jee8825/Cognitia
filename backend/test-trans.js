require('dotenv').config();
const aiController = require('./controllers/aiController');
const req = { body: { text: "Understanding useState in React useState is a fundamental Hook in React that allows you to add state to functional components. In other words, it enables you to store and update values in a component, making it dynamic and interactive.", targetLang: "ta" } };
const res = {
    status: function (code) { console.log("Status:", code); return this; },
    json: function (data) { console.log("JSON:", JSON.stringify(data, null, 2)); },
};
aiController.translate(req, res).catch(console.error);
