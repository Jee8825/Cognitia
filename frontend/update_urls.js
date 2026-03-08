const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');

function walk(dir) {
    let results = [];
    fs.readdirSync(dir).forEach(file => {
        file = path.join(dir, file);
        if (fs.statSync(file).isDirectory()) results = results.concat(walk(file));
        else results.push(file);
    });
    return results;
}

const files = walk(srcDir).filter(f => f.endsWith('.js') || f.endsWith('.jsx'));
let count = 0;

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let original = content;

    // Handle single quotes
    content = content.replace(/'http:\/\/localhost:5050([^']*)'/g, "`\\${import.meta.env.VITE_API_URL || 'http://localhost:5050'}$1`");
    // Handle double quotes
    content = content.replace(/"http:\/\/localhost:5050([^"]*)"/g, "`\\${import.meta.env.VITE_API_URL || 'http://localhost:5050'}$1`");
    // Handle backticks
    content = content.replace(/`http:\/\/localhost:5050([^`]*)`/g, "`\\${import.meta.env.VITE_API_URL || 'http://localhost:5050'}$1`");

    if (content !== original) {
        fs.writeFileSync(file, content);
        count++;
    }
});

console.log(`Updated ${count} files.`);
