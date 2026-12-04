<?php
/**
 * Local development router for PHP built-in server:
 *   php -S 0.0.0.0:8080 router.php
 * Mirrors Apache .htaccess routing & security rules.
 */

$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$decoded = rawurldecode($uriPath);

// Block direct access to /data/ and hidden dotfiles
if (preg_match('#^/data(/|$)#i', $decoded) || preg_match('#/\.#', $decoded)) {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    echo '403 Forbidden';
    exit;
}

// Block PHP execution inside /uploads/
if (preg_match('#^/uploads/.*\.ph(p[0-9]?|tml|ar)$#i', $decoded)) {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    echo '403 Forbidden';
    exit;
}

// Clean /admin route
if ($decoded === '/admin' || $decoded === '/admin/') {
    require __DIR__ . '/admin/index.php';
    exit;
}

// Serve static files or PHP files directly if they exist
$fullPath = realpath(__DIR__ . $decoded);
if ($decoded !== '/' && $fullPath && str_starts_with($fullPath, __DIR__) && is_file($fullPath)) {
    return false;
}

// Default homepage
if ($decoded === '/' || $decoded === '/index.html') {
    header('Content-Type: text/html; charset=utf-8');
    readfile(__DIR__ . '/index.html');
    exit;
}

http_response_code(404);
header('Content-Type: text/html; charset=utf-8');
echo '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Không tìm thấy trang - Bình An Motel</title></head><body style="font-family:sans-serif;text-align:center;padding:4rem 1rem;background:#FAF7F2;color:#1F2421"><h1>404 - Không tìm thấy trang</h1><p><a href="/" style="color:#1B4D3E;font-weight:700">Quay về trang chủ Bình An Motel</a></p></body></html>';
