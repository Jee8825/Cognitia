require('dotenv').config();
const { doTranslation } = require('./services/translateService');

async function test() {
    try {
        console.log("Testing DO_TRANSLATION with full text...");
        const result = await doTranslation("**Understanding useState in React** 🔍 useState is a fundamental Hook in React that allows you to add state to functional components. In other words, it enables you to store and update values in a component, making it dynamic and interactive.", "auto", "ta");
        console.log("Result:", result);
    } catch (err) {
        console.error("ERROR from doTranslation:", err.name, err.message);
    }
}
test();
