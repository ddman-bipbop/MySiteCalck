const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const publicFolder = 'HTML';

const server = http.createServer((req, res) => {
    // 1. Очищаем URL от параметров и якорей
    const parsedUrl = url.parse(req.url);
    let pathname = parsedUrl.pathname;
    
    // 2. Превращаем '/' в '/index.html'
    if (pathname === '/') pathname = '/index.html';
    
    // 3. Строим полный путь к файлу внутри publicFolder
    const fullPath = path.join(__dirname, publicFolder, pathname);
    
    // 4. Безопасность: проверяем, что путь остаётся внутри publicFolder
    const normalizedPath = path.normalize(fullPath);
    if (!normalizedPath.startsWith(path.join(__dirname, publicFolder))) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
    }
    
    // 5. Логируем запрос (очень полезно для отладки)
    console.log(`Запрос: ${req.url} -> ищем файл: ${normalizedPath}`);
    
    // 6. Определяем MIME-тип
    const ext = path.extname(fullPath).toLowerCase();
    const mimeTypes = {
        '.html': 'text/html',
        '.css':  'text/css',
        '.js':   'application/javascript',
        '.json': 'application/json',
        '.png':  'image/png',
        '.jpg':  'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif':  'image/gif',
        '.svg':  'image/svg+xml',
        '.ico':  'image/x-icon',
    };
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    
    // 7. Читаем файл
    fs.readFile(normalizedPath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                console.log(`❌ Файл не найден: ${normalizedPath}`);
                res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
                res.end(`<h1>404 — Файл не найден</h1><p>Искали: ${pathname}</p>`);
            } else {
                console.log(`⚠️ Ошибка чтения: ${err.code}`);
                res.writeHead(500);
                res.end('Server error');
            }
            return;
        }
        
        console.log(`✅ Отдаём: ${normalizedPath} (${contentType})`);
        const isText = /^text\/|application\/javascript|application\/json/.test(contentType);
        const headers = { 'Content-Type': contentType + (isText ? '; charset=utf-8' : '') };
        res.writeHead(200, headers);
        res.end(content);
    });
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`Сервер запущен: http://localhost:${PORT}`);
    console.log(`Корневая папка: ${path.join(__dirname, publicFolder)}`);
});