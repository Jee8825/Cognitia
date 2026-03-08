const dynamoService = require('./services/dynamoService');

async function test() {
    try {
        const res = await dynamoService.saveNote({ title: 'Test', content: 'Testing from script' }, 'testUser');
        console.log('Success:', res);
    } catch (e) {
        console.error('Error:', e);
    }
}
test();
