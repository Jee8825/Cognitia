const http = require('http');

http.get('http://localhost:5174/notes/studio', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    // We just want to see if the server responds with full HTML
    console.log(data.length > 500 ? "Server is responding with HTML." : "Server not sending HTML.");
  });
}).on('error', err => console.log('Error:', err.message));
