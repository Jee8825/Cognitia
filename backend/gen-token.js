const jwt = require('jsonwebtoken');
console.log(jwt.sign({ id: 'test', email: 'test@example.com' }, 'a-very-secure-jwt-fallback-secret-key-123!@#'));
