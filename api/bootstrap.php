<?php
declare(strict_types=1);

/**
 * Bình An Motel - Core Bootstrap & Storage Helpers
 * Works out-of-the-box on InfinityFree (PHP 7.4+/8.x) and local PHP built-in server.
 */

define('BASE_DIR', dirname(__DIR__));
define('DATA_DIR', BASE_DIR . '/data');
define('UPLOADS_DIR', BASE_DIR . '/uploads/rooms');

if (!is_dir(DATA_DIR)) {
    @mkdir(DATA_DIR, 0755, true);
}
if (!is_dir(UPLOADS_DIR)) {
    @mkdir(UPLOADS_DIR, 0755, true);
}

/**
 * Start secure PHP session.
 */
function start_secure_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $isHttps = (
        (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
        (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https') ||
        (isset($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443)
    );

    session_set_cookie_params([
        'lifetime' => 86400 * 7,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_name('BINHAN_ADMIN_SESS');
    session_start();

    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
}

/**
 * Send JSON response and exit.
 */
function json_response(array $payload, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Read JSON body from request.
 */
function get_json_input(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

/**
 * Atomic JSON read with shared lock.
 */
function read_json_file(string $path, array $default = []): array
{
    if (!is_file($path)) {
        return $default;
    }
    $fp = @fopen($path, 'rb');
    if (!$fp) {
        return $default;
    }
    flock($fp, LOCK_SH);
    $content = stream_get_contents($fp);
    flock($fp, LOCK_UN);
    fclose($fp);

    if ($content === false || trim($content) === '') {
        return $default;
    }
    $data = json_decode($content, true);
    return is_array($data) ? $data : $default;
}

/**
 * Atomic JSON write with exclusive lock.
 */
function write_json_file(string $path, array $data): bool
{
    $dir = dirname($path);
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        return false;
    }
    $fp = @fopen($path, 'c+b');
    if (!$fp) {
        return false;
    }
    if (!flock($fp, LOCK_EX)) {
        fclose($fp);
        return false;
    }
    ftruncate($fp, 0);
    rewind($fp);
    $written = fwrite($fp, $json);
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);
    return $written !== false;
}

/**
 * Default seed settings reflecting Bình An Motel's authentic live information.
 */
function get_default_settings(): array
{
    return [
        'motelName' => 'Nhà Nghỉ Bình An',
        'shortName' => 'BÌNH AN MOTEL',
        'tagline' => 'Kì nghỉ an lành',
        'phone' => '0925448651',
        'phoneDisplay' => '0925 448 651',
        'zaloUrl' => 'https://zalo.me/0925448651',
        'mapsUrl' => 'https://maps.app.goo.gl/2jUwScnjK1EhSvag8',
        'addressText' => 'Bấm nút "Chỉ đường Google Maps" để đi thẳng tới cổng Nhà Nghỉ Bình An',
        'defaultPrice' => 300000,
        'holidayPrice' => 350000,
        'isHolidayMode' => false,
        'holidayNote' => 'Dịp Lễ - Tết cho phép em lên giá một chút xíu 350.000đ/đêm nhé ạ.',
        'checkInTime' => '14:00 (Hỗ trợ nhận sớm nếu có phòng trống)',
        'checkOutTime' => '12:00 trưa hôm sau',
        'heroImage' => 'images/intro.jpg',
        'heroTitle' => 'Phòng sạch ấm cúng, kì nghỉ thật bình an',
        'heroGreeting' => 'Nhà Nghỉ Bình An xin chào bạn nè. Tụi mình mới “ra đời” hơn 1 năm nên đôi lúc còn hơi vụng về xíu. Nếu có gì chưa ổn, bạn nhắn tụi mình liền nha, Bình An hứa sửa nhanh và hỗ trợ hết mình luôn. Đừng vội chấm điểm tụi mình nha, cho Bình An cơ hội ghi điểm lại nè.',
        'aboutMessage' => 'BÌNH AN MOTEL cảm ơn quý khách đã dành thời gian đến đây. Chúng mình rất biết ơn và mong sẽ làm quý khách hài lòng.',
        'announcement' => '',
        'updatedAt' => date('c'),
    ];
}

/**
 * Default seed rooms reflecting Bình An Motel's real room categories.
 */
function get_default_rooms(): array
{
    return [
        [
            'id' => 'ban-cong',
            'code' => '01',
            'name' => 'Phòng Ban Công',
            'tag' => 'Đón bình minh',
            'category' => 'balcony',
            'status' => 'sold_out',
            'availableCount' => 0,
            'totalCount' => 2,
            'price' => 300000,
            'holidayPrice' => 350000,
            'bedInfo' => 'Giường 1m6 × 2m',
            'capacity' => '2 người lớn',
            'area' => '22m²',
            'shortNote' => 'Ban công riêng thoáng mát, đón nắng sớm',
            'soldOutNote' => 'Đã hết hạng phòng này ạ',
            'amenities' => [
                'Phòng có ban công riêng, đón bình minh cực chill mỗi sáng',
                'Phòng mới, nhà vệ sinh sạch sẽ, gọn gàng, dễ chịu',
                'Trang bị máy lạnh + quạt, mát mẻ thoải mái cả ngày',
                'Giường 1m6 × 2m rộng rãi, êm ái và chắc chắn',
            ],
            'images' => [
                'images/101_1.jpg',
                'images/101_2.jpg',
            ],
            'sortOrder' => 1,
        ],
        [
            'id' => 'cua-so',
            'code' => '02',
            'name' => 'Phòng Cửa Sổ',
            'tag' => 'Thoáng nắng sáng',
            'category' => 'window',
            'status' => 'available',
            'availableCount' => 3,
            'totalCount' => 4,
            'price' => 300000,
            'holidayPrice' => 350000,
            'bedInfo' => 'Giường 1m6 × 2m',
            'capacity' => '2 người lớn',
            'area' => '20m²',
            'shortNote' => 'Cửa sổ rộng thoáng, nhiều ánh sáng tự nhiên',
            'soldOutNote' => 'Đã hết hạng phòng này ạ',
            'amenities' => [
                'Phòng có cửa sổ thoáng, đón nắng sáng nhẹ nhàng, không gian dễ chịu',
                'Trang bị máy lạnh kèm quạt, giữ phòng luôn mát và thoải mái',
                'Giường 1m6 × 2m êm chắc, phòng mới sạch sẽ, nhà vệ sinh gọn gàng',
                'Wi-Fi miễn phí tốc độ cao, nước nóng lạnh đầy đủ',
            ],
            'images' => [
                'images/104_1.jpg',
                'images/104_2.jpg',
            ],
            'sortOrder' => 2,
        ],
        [
            'id' => 'phong-thuong',
            'code' => '03',
            'name' => 'Phòng Thường',
            'tag' => 'Riêng tư, yên tĩnh',
            'category' => 'standard',
            'status' => 'available',
            'availableCount' => 2,
            'totalCount' => 3,
            'price' => 300000,
            'holidayPrice' => 350000,
            'bedInfo' => 'Giường 1m6 × 2m',
            'capacity' => '2 người lớn',
            'area' => '18m²',
            'shortNote' => 'Không gian ấm cúng, yên tĩnh, ánh sáng dịu nhẹ',
            'soldOutNote' => 'Đã hết hạng phòng này ạ',
            'amenities' => [
                'Không gian kín đáo, riêng tư – phù hợp người thích cảm giác an toàn, yên tĩnh',
                'Thiết kế ấm cúng, ánh sáng dịu nhẹ tạo cảm giác dễ chịu, thư giãn',
                'Trang bị máy lạnh, giường 1m6 × 2m êm chắc, phòng luôn sạch sẽ gọn gàng',
                'Nhà vệ sinh riêng sạch sẽ, nước nóng lạnh và Wi-Fi đầy đủ',
            ],
            'images' => [
                'images/102_1.jpg',
                'images/102_2.jpg',
            ],
            'sortOrder' => 3,
        ],
    ];
}

/**
 * Ensure all seed JSON files exist on disk.
 */
function ensure_data_initialized(): void
{
    $settingsFile = DATA_DIR . '/settings.json';
    if (!is_file($settingsFile)) {
        write_json_file($settingsFile, get_default_settings());
    }

    $roomsFile = DATA_DIR . '/rooms.json';
    if (!is_file($roomsFile)) {
        write_json_file($roomsFile, get_default_rooms());
    }

    $bookingsFile = DATA_DIR . '/bookings.json';
    if (!is_file($bookingsFile)) {
        write_json_file($bookingsFile, []);
    }

    $configFile = DATA_DIR . '/config.json';
    if (!is_file($configFile)) {
        $defaultConfig = [
            'username' => 'admin',
            'passwordHash' => password_hash('BinhAn@2026', PASSWORD_DEFAULT),
            'updatedAt' => date('c'),
        ];
        write_json_file($configFile, $defaultConfig);
    }
}

function get_settings(): array
{
    ensure_data_initialized();
    $saved = read_json_file(DATA_DIR . '/settings.json', []);
    return array_merge(get_default_settings(), $saved);
}

function get_rooms(): array
{
    ensure_data_initialized();
    $rooms = read_json_file(DATA_DIR . '/rooms.json', get_default_rooms());
    usort($rooms, static function ($a, $b) {
        return ((int)($a['sortOrder'] ?? 99)) <=> ((int)($b['sortOrder'] ?? 99));
    });
    return array_values($rooms);
}

function get_bookings(): array
{
    ensure_data_initialized();
    return read_json_file(DATA_DIR . '/bookings.json', []);
}

function get_admin_config(): array
{
    ensure_data_initialized();
    return read_json_file(DATA_DIR . '/config.json', []);
}

function is_admin_authenticated(): bool
{
    start_secure_session();
    return !empty($_SESSION['admin_logged_in']) && $_SESSION['admin_logged_in'] === true;
}

function require_admin_auth(): void
{
    if (!is_admin_authenticated()) {
        json_response(['ok' => false, 'error' => 'Vui lòng đăng nhập quản trị để tiếp tục.'], 401);
    }
}

function require_csrf_token(): void
{
    start_secure_session();
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['csrf_token'] ?? '');
    if (empty($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], (string)$token)) {
        json_response(['ok' => false, 'error' => 'Phiên làm việc hết hạn, vui lòng tải lại trang.'], 403);
    }
}

/**
 * Clean slug generator for room IDs.
 */
function slugify_id(string $text): string
{
    $map = [
        'à'=>'a','á'=>'a','ạ'=>'a','ả'=>'a','ã'=>'a','â'=>'a','ầ'=>'a','ấ'=>'a','ậ'=>'a','ẩ'=>'a','ẫ'=>'a','ă'=>'a','ằ'=>'a','ắ'=>'a','ặ'=>'a','ẳ'=>'a','ẵ'=>'a',
        'è'=>'e','é'=>'e','ẹ'=>'e','ẻ'=>'e','ẽ'=>'e','ê'=>'e','ề'=>'e','ế'=>'e','ệ'=>'e','ể'=>'e','ễ'=>'e',
        'ì'=>'i','í'=>'i','ị'=>'i','ỉ'=>'i','ĩ'=>'i',
        'ò'=>'o','ó'=>'o','ọ'=>'o','ỏ'=>'o','õ'=>'o','ô'=>'o','ồ'=>'o','ố'=>'o','ộ'=>'o','ổ'=>'o','ỗ'=>'o','ơ'=>'o','ờ'=>'o','ớ'=>'o','ợ'=>'o','ở'=>'o','ỡ'=>'o',
        'ù'=>'u','ú'=>'u','ụ'=>'u','ủ'=>'u','ũ'=>'u','ư'=>'u','ừ'=>'u','ứ'=>'u','ự'=>'u','ử'=>'u','ữ'=>'u',
        'ỳ'=>'y','ý'=>'y','ỵ'=>'y','ỷ'=>'y','ỹ'=>'y','đ'=>'d',
    ];
    $lower = mb_strtolower(trim($text), 'UTF-8');
    $ascii = strtr($lower, $map);
    $slug = preg_replace('/[^a-z0-9]+/', '-', $ascii) ?? '';
    $slug = trim($slug, '-');
    return $slug !== '' ? $slug : ('phong-' . substr(bin2hex(random_bytes(3)), 0, 6));
}

/**
 * Simple login rate limiter (max 6 failures per 5 minutes per IP).
 */
function check_login_rate_limit(string $ip): array
{
    $file = DATA_DIR . '/rate_limit.json';
    $records = read_json_file($file, []);
    $now = time();
    $window = 300; // 5 minutes

    // Prune stale entries
    foreach ($records as $k => $v) {
        if (($now - (int)($v['firstAttempt'] ?? 0)) > $window) {
            unset($records[$k]);
        }
    }

    $entry = $records[$ip] ?? ['count' => 0, 'firstAttempt' => $now];
    $blocked = ($entry['count'] >= 6) && (($now - $entry['firstAttempt']) <= $window);
    $remaining = $blocked ? max(1, $window - ($now - $entry['firstAttempt'])) : 0;

    return ['blocked' => $blocked, 'remaining' => $remaining, 'records' => $records];
}

function record_login_failure(string $ip): void
{
    $state = check_login_rate_limit($ip);
    $records = $state['records'];
    $now = time();
    if (!isset($records[$ip])) {
        $records[$ip] = ['count' => 1, 'firstAttempt' => $now];
    } else {
        $records[$ip]['count'] = ((int)$records[$ip]['count']) + 1;
    }
    write_json_file(DATA_DIR . '/rate_limit.json', $records);
}

function clear_login_failures(string $ip): void
{
    $file = DATA_DIR . '/rate_limit.json';
    $records = read_json_file($file, []);
    if (isset($records[$ip])) {
        unset($records[$ip]);
        write_json_file($file, $records);
    }
}

/**
 * Validate and store uploaded image file safely.
 */
function handle_image_upload(array $file, string $prefix = 'room'): array
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        return ['ok' => false, 'error' => 'Tải ảnh lên thất bại. Vui lòng thử lại.'];
    }
    $maxBytes = 8 * 1024 * 1024; // 8MB
    if (($file['size'] ?? 0) <= 0 || $file['size'] > $maxBytes) {
        return ['ok' => false, 'error' => 'Dung lượng ảnh không hợp lệ (tối đa 8MB).'];
    }

    $tmpPath = $file['tmp_name'] ?? '';
    if (!is_uploaded_file($tmpPath)) {
        return ['ok' => false, 'error' => 'Tệp tải lên không hợp lệ.'];
    }

    $imgInfo = @getimagesize($tmpPath);
    if ($imgInfo === false) {
        return ['ok' => false, 'error' => 'Tệp không phải là hình ảnh hợp lệ.'];
    }

    $mime = $imgInfo['mime'] ?? '';
    $extMap = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];
    if (!isset($extMap[$mime])) {
        return ['ok' => false, 'error' => 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.'];
    }

    $safePrefix = preg_replace('/[^a-z0-9_-]/i', '', $prefix) ?: 'room';
    $filename = $safePrefix . '_' . date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '.' . $extMap[$mime];
    $targetPath = UPLOADS_DIR . '/' . $filename;

    if (!move_uploaded_file($tmpPath, $targetPath)) {
        return ['ok' => false, 'error' => 'Không thể lưu ảnh vào máy chủ. Kiểm tra quyền ghi thư mục uploads/rooms.'];
    }

    return [
        'ok' => true,
        'path' => 'uploads/rooms/' . $filename,
    ];
}

/**
 * Safely delete an uploaded file only if inside uploads/rooms/.
 */
function delete_uploaded_image_if_local(string $relativePath): void
{
    if (!str_starts_with($relativePath, 'uploads/rooms/')) {
        return;
    }
    $basename = basename($relativePath);
    $full = realpath(UPLOADS_DIR . '/' . $basename);
    $uploadsReal = realpath(UPLOADS_DIR);
    if ($full && $uploadsReal && str_starts_with($full, $uploadsReal . DIRECTORY_SEPARATOR) && is_file($full)) {
        @unlink($full);
    }
}
