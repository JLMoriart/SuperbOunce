const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const ROOT = __dirname;
const LEVELS_DIR = path.join(ROOT, 'levels');

// Ensure levels directory exists
if (!fs.existsSync(LEVELS_DIR)) {
    fs.mkdirSync(LEVELS_DIR);
}

const MIME_TYPES = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.css': 'text/css',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
};

function servFile(res, filePath) {
    const ext = path.extname(filePath);
    const mime = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404);
            res.end('Not found');
            return;
        }
        res.writeHead(200, { 'Content-Type': mime });
        res.end(data);
    });
}

const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = url.pathname;

    // CORS headers for local dev
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // === API: List level files (sorted by modified time, newest first) ===
    if (pathname === '/api/levels' && req.method === 'GET') {
        fs.readdir(LEVELS_DIR, (err, files) => {
            if (err) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: 'Failed to read levels directory' }));
                return;
            }

            const jsonFiles = files.filter(f => f.endsWith('.json'));

            // Get stats for each file to sort by modified time
            const fileInfos = jsonFiles.map(f => {
                const stat = fs.statSync(path.join(LEVELS_DIR, f));
                return { name: f, mtime: stat.mtimeMs };
            });

            // Sort newest first
            fileInfos.sort((a, b) => b.mtime - a.mtime);

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(fileInfos.map(f => f.name)));
        });
        return;
    }

    // === API: Get a specific level file ===
    if (pathname.startsWith('/api/levels/') && req.method === 'GET') {
        const filename = decodeURIComponent(pathname.slice('/api/levels/'.length));
        // Sanitize: only allow .json files, no path traversal
        if (!filename.endsWith('.json') || filename.includes('..') || filename.includes('/')) {
            res.writeHead(400);
            res.end('Invalid filename');
            return;
        }
        servFile(res, path.join(LEVELS_DIR, filename));
        return;
    }

    // === API: Save a level file ===
    if (pathname.startsWith('/api/levels/') && req.method === 'POST') {
        const filename = decodeURIComponent(pathname.slice('/api/levels/'.length));
        if (!filename.endsWith('.json') || filename.includes('..') || filename.includes('/')) {
            res.writeHead(400);
            res.end('Invalid filename');
            return;
        }

        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
            const filePath = path.join(LEVELS_DIR, filename);
            fs.writeFile(filePath, body, 'utf8', (err) => {
                if (err) {
                    res.writeHead(500);
                    res.end(JSON.stringify({ error: 'Failed to save file' }));
                    return;
                }
                console.log(`Saved: levels/${filename}`);
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ ok: true, filename }));
            });
        });
        return;
    }

    // === API: Delete a level file ===
    if (pathname.startsWith('/api/levels/') && req.method === 'DELETE') {
        const filename = decodeURIComponent(pathname.slice('/api/levels/'.length));
        if (!filename.endsWith('.json') || filename.includes('..') || filename.includes('/')) {
            res.writeHead(400);
            res.end('Invalid filename');
            return;
        }

        const filePath = path.join(LEVELS_DIR, filename);
        fs.unlink(filePath, (err) => {
            if (err) {
                res.writeHead(404);
                res.end(JSON.stringify({ error: 'File not found' }));
                return;
            }
            console.log(`Deleted: levels/${filename}`);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
        });
        return;
    }

    // === Static file serving ===
    if (pathname === '/' || pathname === '/index.html') {
        servFile(res, path.join(ROOT, 'movement_sandbox.html'));
        return;
    }

    // Serve any static file from root
    const safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
    servFile(res, path.join(ROOT, safePath));
});

server.listen(PORT, () => {
    console.log(`SuperbOunce server running at http://localhost:${PORT}`);
    console.log(`Levels directory: ${LEVELS_DIR}`);
});
