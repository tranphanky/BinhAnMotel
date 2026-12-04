<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
start_secure_session();

$action = trim((string)($_GET['action'] ?? ($_POST['action'] ?? '')));
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

// --- PUBLIC / AUTH STATUS ACTIONS ---

if ($action === 'me' && $method === 'GET') {
    $loggedIn = is_admin_authenticated();
    $config = get_admin_config();
    json_response([
        'ok' => true,
        'authenticated' => $loggedIn,
        'username' => $loggedIn ? ($config['username'] ?? 'admin') : null,
        'csrfToken' => $_SESSION['csrf_token'],
    ]);
}

if ($action === 'login' && $method === 'POST') {
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $rate = check_login_rate_limit($ip);
    if ($rate['blocked']) {
        $mins = (int)ceil($rate['remaining'] / 60);
        json_response([
            'ok' => false,
            'error' => "Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau khoảng {$mins} phút.",
        ], 429);
    }

    $input = get_json_input();
    $username = trim((string)($input['username'] ?? ''));
    $password = (string)($input['password'] ?? '');

    $config = get_admin_config();
    $storedUser = (string)($config['username'] ?? 'admin');
    $storedHash = (string)($config['passwordHash'] ?? '');

    if ($username === '' || $password === '' || !hash_equals($storedUser, $username) || !password_verify($password, $storedHash)) {
        record_login_failure($ip);
        json_response(['ok' => false, 'error' => 'Tên đăng nhập hoặc mật khẩu chưa chính xác.'], 401);
    }

    clear_login_failures($ip);
    session_regenerate_id(true);
    $_SESSION['admin_logged_in'] = true;
    $_SESSION['admin_username'] = $storedUser;
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

    json_response([
        'ok' => true,
        'username' => $storedUser,
        'csrfToken' => $_SESSION['csrf_token'],
    ]);
}

if ($action === 'logout' && $method === 'POST') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    }
    session_destroy();
    json_response(['ok' => true]);
}

// --- ALL ROUTES BELOW REQUIRE AUTHENTICATION ---
require_admin_auth();

if ($action === 'dashboard' && $method === 'GET') {
    $config = get_admin_config();
    json_response([
        'ok' => true,
        'username' => $config['username'] ?? 'admin',
        'csrfToken' => $_SESSION['csrf_token'],
        'settings' => get_settings(),
        'rooms' => get_rooms(),
        'bookings' => get_bookings(),
    ]);
}

// Mutating requests require POST + valid CSRF token
if ($method !== 'POST') {
    json_response(['ok' => false, 'error' => 'Method not allowed'], 405);
}
require_csrf_token();

// --- ROOM MANAGEMENT ---

if ($action === 'update_room') {
    $input = get_json_input();
    $roomId = trim((string)($input['id'] ?? ''));
    if ($roomId === '') {
        json_response(['ok' => false, 'error' => 'Thiếu mã hạng phòng.'], 400);
    }

    $rooms = get_rooms();
    $found = false;

    foreach ($rooms as &$room) {
        if (($room['id'] ?? '') !== $roomId) {
            continue;
        }
        $found = true;

        if (isset($input['name'])) {
            $name = trim((string)$input['name']);
            if ($name !== '') {
                $room['name'] = $name;
            }
        }
        if (isset($input['code'])) {
            $room['code'] = mb_substr(trim((string)$input['code']), 0, 10, 'UTF-8');
        }
        if (isset($input['tag'])) {
            $room['tag'] = mb_substr(trim((string)$input['tag']), 0, 50, 'UTF-8');
        }
        if (isset($input['category']) && in_array($input['category'], ['balcony', 'window', 'standard', 'family', 'vip'], true)) {
            $room['category'] = $input['category'];
        }
        if (isset($input['price'])) {
            $room['price'] = max(0, (int)$input['price']);
        }
        if (isset($input['holidayPrice'])) {
            $room['holidayPrice'] = max(0, (int)$input['holidayPrice']);
        }
        if (isset($input['bedInfo'])) {
            $room['bedInfo'] = mb_substr(trim((string)$input['bedInfo']), 0, 60, 'UTF-8');
        }
        if (isset($input['capacity'])) {
            $room['capacity'] = mb_substr(trim((string)$input['capacity']), 0, 40, 'UTF-8');
        }
        if (isset($input['area'])) {
            $room['area'] = mb_substr(trim((string)$input['area']), 0, 20, 'UTF-8');
        }
        if (isset($input['shortNote'])) {
            $room['shortNote'] = mb_substr(trim((string)$input['shortNote']), 0, 200, 'UTF-8');
        }
        if (isset($input['soldOutNote'])) {
            $room['soldOutNote'] = mb_substr(trim((string)$input['soldOutNote']), 0, 120, 'UTF-8');
        }
        if (isset($input['totalCount'])) {
            $room['totalCount'] = max(1, min(99, (int)$input['totalCount']));
        }
        if (isset($input['availableCount'])) {
            $room['availableCount'] = max(0, min(99, (int)$input['availableCount']));
            if ((int)$room['availableCount'] > (int)($room['totalCount'] ?? 1)) {
                $room['totalCount'] = $room['availableCount'];
            }
        }
        if (isset($input['status']) && in_array($input['status'], ['available', 'limited', 'sold_out'], true)) {
            $room['status'] = $input['status'];
            if ($room['status'] === 'sold_out') {
                $room['availableCount'] = 0;
            } elseif ((int)($room['availableCount'] ?? 0) === 0) {
                $room['availableCount'] = $room['status'] === 'limited' ? 1 : 2;
            }
        }
        if (isset($input['amenities']) && is_array($input['amenities'])) {
            $cleanAmenities = [];
            foreach ($input['amenities'] as $item) {
                $text = trim((string)$item);
                if ($text !== '') {
                    $cleanAmenities[] = mb_substr($text, 0, 180, 'UTF-8');
                }
            }
            $room['amenities'] = $cleanAmenities;
        }
        if (isset($input['sortOrder'])) {
            $room['sortOrder'] = max(1, (int)$input['sortOrder']);
        }
        break;
    }
    unset($room);

    if (!$found) {
        json_response(['ok' => false, 'error' => 'Không tìm thấy hạng phòng.'], 404);
    }

    if (!write_json_file(DATA_DIR . '/rooms.json', $rooms)) {
        json_response(['ok' => false, 'error' => 'Không thể lưu dữ liệu phòng.'], 500);
    }

    json_response(['ok' => true, 'rooms' => get_rooms()]);
}

if ($action === 'create_room') {
    $input = get_json_input();
    $name = trim((string)($input['name'] ?? ''));
    if ($name === '') {
        json_response(['ok' => false, 'error' => 'Vui lòng nhập tên hạng phòng.'], 400);
    }

    $rooms = get_rooms();
    $baseId = slugify_id($name);
    $id = $baseId;
    $suffix = 2;
    $existingIds = array_column($rooms, 'id');
    while (in_array($id, $existingIds, true)) {
        $id = $baseId . '-' . $suffix++;
    }

    $nextNum = count($rooms) + 1;
    $code = trim((string)($input['code'] ?? ''));
    if ($code === '') {
        $code = str_pad((string)$nextNum, 2, '0', STR_PAD_LEFT);
    }

    $status = in_array($input['status'] ?? 'available', ['available', 'limited', 'sold_out'], true)
        ? (string)$input['status']
        : 'available';
    $avail = max(0, (int)($input['availableCount'] ?? ($status === 'sold_out' ? 0 : 2)));
    if ($status === 'sold_out') {
        $avail = 0;
    } elseif ($avail === 0) {
        $avail = 1;
    }

    $amenities = [];
    if (isset($input['amenities']) && is_array($input['amenities'])) {
        foreach ($input['amenities'] as $item) {
            $t = trim((string)$item);
            if ($t !== '') {
                $amenities[] = mb_substr($t, 0, 180, 'UTF-8');
            }
        }
    }
    if (empty($amenities)) {
        $amenities = [
            'Phòng mới, sạch sẽ, gọn gàng, dễ chịu',
            'Trang bị máy lạnh, giường êm chắc chắn',
            'Nhà vệ sinh riêng sạch sẽ, nước nóng lạnh & Wi-Fi miễn phí',
        ];
    }

    $settings = get_settings();
    $newRoom = [
        'id' => $id,
        'code' => $code,
        'name' => mb_substr($name, 0, 80, 'UTF-8'),
        'tag' => mb_substr(trim((string)($input['tag'] ?? 'Phòng mới')), 0, 50, 'UTF-8'),
        'category' => in_array($input['category'] ?? 'standard', ['balcony', 'window', 'standard', 'family', 'vip'], true)
            ? (string)$input['category']
            : 'standard',
        'status' => $status,
        'availableCount' => $avail,
        'totalCount' => max($avail, max(1, (int)($input['totalCount'] ?? max(2, $avail)))),
        'price' => max(0, (int)($input['price'] ?? ($settings['defaultPrice'] ?? 300000))),
        'holidayPrice' => max(0, (int)($input['holidayPrice'] ?? ($settings['holidayPrice'] ?? 350000))),
        'bedInfo' => mb_substr(trim((string)($input['bedInfo'] ?? 'Giường 1m6 × 2m')), 0, 60, 'UTF-8'),
        'capacity' => mb_substr(trim((string)($input['capacity'] ?? '2 người lớn')), 0, 40, 'UTF-8'),
        'area' => mb_substr(trim((string)($input['area'] ?? '20m²')), 0, 20, 'UTF-8'),
        'shortNote' => mb_substr(trim((string)($input['shortNote'] ?? 'Phòng sạch đẹp, đầy đủ tiện nghi')), 0, 200, 'UTF-8'),
        'soldOutNote' => mb_substr(trim((string)($input['soldOutNote'] ?? 'Đã hết hạng phòng này ạ')), 0, 120, 'UTF-8'),
        'amenities' => $amenities,
        'images' => ['images/104_1.jpg'],
        'sortOrder' => $nextNum,
    ];

    $rooms[] = $newRoom;
    if (!write_json_file(DATA_DIR . '/rooms.json', $rooms)) {
        json_response(['ok' => false, 'error' => 'Không thể tạo hạng phòng mới.'], 500);
    }

    json_response(['ok' => true, 'room' => $newRoom, 'rooms' => get_rooms()], 201);
}

if ($action === 'delete_room') {
    $input = get_json_input();
    $roomId = trim((string)($input['id'] ?? ''));
    $rooms = get_rooms();
    if (count($rooms) <= 1) {
        json_response(['ok' => false, 'error' => 'Cần giữ lại ít nhất 1 hạng phòng trên trang web.'], 400);
    }

    $kept = [];
    $deletedRoom = null;
    foreach ($rooms as $room) {
        if (($room['id'] ?? '') === $roomId) {
            $deletedRoom = $room;
        } else {
            $kept[] = $room;
        }
    }

    if (!$deletedRoom) {
        json_response(['ok' => false, 'error' => 'Không tìm thấy hạng phòng để xóa.'], 404);
    }

    foreach (($deletedRoom['images'] ?? []) as $imgPath) {
        delete_uploaded_image_if_local((string)$imgPath);
    }

    if (!write_json_file(DATA_DIR . '/rooms.json', $kept)) {
        json_response(['ok' => false, 'error' => 'Không thể xóa hạng phòng.'], 500);
    }

    json_response(['ok' => true, 'rooms' => get_rooms()]);
}

// --- ROOM IMAGE MANAGEMENT ---

if ($action === 'upload_room_images') {
    $roomId = trim((string)($_POST['roomId'] ?? ''));
    if ($roomId === '') {
        json_response(['ok' => false, 'error' => 'Thiếu mã hạng phòng.'], 400);
    }

    $rooms = get_rooms();
    $targetIdx = -1;
    foreach ($rooms as $idx => $room) {
        if (($room['id'] ?? '') === $roomId) {
            $targetIdx = $idx;
            break;
        }
    }
    if ($targetIdx === -1) {
        json_response(['ok' => false, 'error' => 'Không tìm thấy hạng phòng.'], 404);
    }

    if (empty($_FILES['images'])) {
        json_response(['ok' => false, 'error' => 'Chưa chọn ảnh nào để tải lên.'], 400);
    }

    // Normalize single or multi-file upload array
    $files = [];
    $raw = $_FILES['images'];
    if (is_array($raw['name'])) {
        $count = count($raw['name']);
        for ($i = 0; $i < $count; $i++) {
            $files[] = [
                'name' => $raw['name'][$i],
                'type' => $raw['type'][$i],
                'tmp_name' => $raw['tmp_name'][$i],
                'error' => $raw['error'][$i],
                'size' => $raw['size'][$i],
            ];
        }
    } else {
        $files[] = $raw;
    }

    $uploadedPaths = [];
    $errors = [];

    foreach ($files as $file) {
        $res = handle_image_upload($file, 'room_' . $roomId);
        if ($res['ok']) {
            $uploadedPaths[] = $res['path'];
        } else {
            $errors[] = $res['error'];
        }
    }

    if (empty($uploadedPaths)) {
        json_response(['ok' => false, 'error' => $errors[0] ?? 'Tải ảnh thất bại.'], 400);
    }

    $existing = is_array($rooms[$targetIdx]['images'] ?? null) ? $rooms[$targetIdx]['images'] : [];
    $rooms[$targetIdx]['images'] = array_values(array_merge($existing, $uploadedPaths));

    if (!write_json_file(DATA_DIR . '/rooms.json', $rooms)) {
        json_response(['ok' => false, 'error' => 'Không thể lưu danh sách ảnh mới.'], 500);
    }

    json_response([
        'ok' => true,
        'uploaded' => $uploadedPaths,
        'warnings' => $errors,
        'rooms' => get_rooms(),
    ]);
}

if ($action === 'delete_room_image') {
    $input = get_json_input();
    $roomId = trim((string)($input['roomId'] ?? ''));
    $imagePath = trim((string)($input['imagePath'] ?? ''));

    $rooms = get_rooms();
    $found = false;

    foreach ($rooms as &$room) {
        if (($room['id'] ?? '') !== $roomId) {
            continue;
        }
        $found = true;
        $images = is_array($room['images'] ?? null) ? $room['images'] : [];
        if (count($images) <= 1) {
            json_response(['ok' => false, 'error' => 'Mỗi hạng phòng cần giữ lại ít nhất 1 hình ảnh.'], 400);
        }
        $filtered = array_values(array_filter($images, static fn($img) => $img !== $imagePath));
        if (count($filtered) === count($images)) {
            json_response(['ok' => false, 'error' => 'Không tìm thấy ảnh cần xóa.'], 404);
        }
        $room['images'] = $filtered;
        delete_uploaded_image_if_local($imagePath);
        break;
    }
    unset($room);

    if (!$found) {
        json_response(['ok' => false, 'error' => 'Không tìm thấy hạng phòng.'], 404);
    }

    write_json_file(DATA_DIR . '/rooms.json', $rooms);
    json_response(['ok' => true, 'rooms' => get_rooms()]);
}

if ($action === 'reorder_room_images') {
    $input = get_json_input();
    $roomId = trim((string)($input['roomId'] ?? ''));
    $newOrder = $input['images'] ?? null;

    if ($roomId === '' || !is_array($newOrder) || empty($newOrder)) {
        json_response(['ok' => false, 'error' => 'Dữ liệu sắp xếp ảnh không hợp lệ.'], 400);
    }

    $rooms = get_rooms();
    $found = false;

    foreach ($rooms as &$room) {
        if (($room['id'] ?? '') !== $roomId) {
            continue;
        }
        $found = true;
        $current = is_array($room['images'] ?? null) ? $room['images'] : [];
        // Keep only paths that actually belong to this room
        $valid = array_values(array_filter($newOrder, static fn($p) => in_array($p, $current, true)));
        foreach ($current as $c) {
            if (!in_array($c, $valid, true)) {
                $valid[] = $c;
            }
        }
        $room['images'] = $valid;
        break;
    }
    unset($room);

    if (!$found) {
        json_response(['ok' => false, 'error' => 'Không tìm thấy hạng phòng.'], 404);
    }

    write_json_file(DATA_DIR . '/rooms.json', $rooms);
    json_response(['ok' => true, 'rooms' => get_rooms()]);
}

// --- SETTINGS & HERO IMAGE ---

if ($action === 'upload_hero_image') {
    if (empty($_FILES['image'])) {
        json_response(['ok' => false, 'error' => 'Chưa chọn ảnh bìa.'], 400);
    }
    $res = handle_image_upload($_FILES['image'], 'hero');
    if (!$res['ok']) {
        json_response(['ok' => false, 'error' => $res['error']], 400);
    }

    $settings = get_settings();
    $oldHero = (string)($settings['heroImage'] ?? '');
    $settings['heroImage'] = $res['path'];
    $settings['updatedAt'] = date('c');

    if (!write_json_file(DATA_DIR . '/settings.json', $settings)) {
        json_response(['ok' => false, 'error' => 'Không thể lưu ảnh bìa mới.'], 500);
    }

    if ($oldHero !== $res['path']) {
        delete_uploaded_image_if_local($oldHero);
    }

    json_response(['ok' => true, 'settings' => get_settings()]);
}

if ($action === 'update_settings') {
    $input = get_json_input();
    $settings = get_settings();

    $stringFields = [
        'motelName' => 80,
        'shortName' => 40,
        'tagline' => 100,
        'phone' => 20,
        'phoneDisplay' => 25,
        'zaloUrl' => 255,
        'mapsUrl' => 400,
        'addressText' => 250,
        'holidayNote' => 250,
        'checkInTime' => 120,
        'checkOutTime' => 120,
        'heroTitle' => 140,
        'heroGreeting' => 1000,
        'aboutMessage' => 600,
        'announcement' => 300,
    ];

    foreach ($stringFields as $field => $maxLen) {
        if (array_key_exists($field, $input)) {
            $settings[$field] = mb_substr(trim((string)$input[$field]), 0, $maxLen, 'UTF-8');
        }
    }

    if (array_key_exists('defaultPrice', $input)) {
        $settings['defaultPrice'] = max(0, (int)$input['defaultPrice']);
    }
    if (array_key_exists('holidayPrice', $input)) {
        $settings['holidayPrice'] = max(0, (int)$input['holidayPrice']);
    }
    if (array_key_exists('isHolidayMode', $input)) {
        $settings['isHolidayMode'] = (bool)$input['isHolidayMode'];
    }

    // Auto-sanitize raw phone digits if only display phone was changed
    if (!empty($settings['phoneDisplay']) && empty($input['phone'])) {
        $digits = preg_replace('/\D/', '', $settings['phoneDisplay']);
        if ($digits && strlen($digits) >= 9) {
            $settings['phone'] = $digits;
        }
    }

    $settings['updatedAt'] = date('c');

    if (!write_json_file(DATA_DIR . '/settings.json', $settings)) {
        json_response(['ok' => false, 'error' => 'Không thể lưu cài đặt.'], 500);
    }

    json_response(['ok' => true, 'settings' => get_settings()]);
}

// --- BOOKINGS MANAGEMENT ---

if ($action === 'update_booking_status') {
    $input = get_json_input();
    $bookingId = trim((string)($input['id'] ?? ''));
    $status = trim((string)($input['status'] ?? ''));

    if (!in_array($status, ['new', 'confirmed', 'completed', 'cancelled'], true)) {
        json_response(['ok' => false, 'error' => 'Trạng thái không hợp lệ.'], 400);
    }

    $bookings = get_bookings();
    $found = false;
    foreach ($bookings as &$bk) {
        if (($bk['id'] ?? '') === $bookingId) {
            $bk['status'] = $status;
            $found = true;
            break;
        }
    }
    unset($bk);

    if (!$found) {
        json_response(['ok' => false, 'error' => 'Không tìm thấy yêu cầu đặt phòng.'], 404);
    }

    write_json_file(DATA_DIR . '/bookings.json', $bookings);
    json_response(['ok' => true, 'bookings' => get_bookings()]);
}

if ($action === 'delete_booking') {
    $input = get_json_input();
    $bookingId = trim((string)($input['id'] ?? ''));
    $bookings = get_bookings();
    $filtered = array_values(array_filter($bookings, static fn($bk) => ($bk['id'] ?? '') !== $bookingId));
    write_json_file(DATA_DIR . '/bookings.json', $filtered);
    json_response(['ok' => true, 'bookings' => get_bookings()]);
}

// --- SECURITY / PASSWORD CHANGE ---

if ($action === 'change_password') {
    $input = get_json_input();
    $currentPassword = (string)($input['currentPassword'] ?? '');
    $newUsername = trim((string)($input['newUsername'] ?? ''));
    $newPassword = (string)($input['newPassword'] ?? '');

    $config = get_admin_config();
    if (!password_verify($currentPassword, (string)($config['passwordHash'] ?? ''))) {
        json_response(['ok' => false, 'error' => 'Mật khẩu hiện tại không đúng.'], 400);
    }

    if ($newUsername === '') {
        $newUsername = (string)($config['username'] ?? 'admin');
    }
    if (strlen($newUsername) < 3 || strlen($newUsername) > 40 || !preg_match('/^[a-zA-Z0-9._-]+$/', $newUsername)) {
        json_response(['ok' => false, 'error' => 'Tên đăng nhập từ 3–40 ký tự (chỉ gồm chữ, số, dấu chấm, gạch dưới, gạch nối).'], 400);
    }

    if ($newPassword !== '' && strlen($newPassword) < 6) {
        json_response(['ok' => false, 'error' => 'Mật khẩu mới cần tối thiểu 6 ký tự.'], 400);
    }

    $updated = [
        'username' => $newUsername,
        'passwordHash' => $newPassword !== '' ? password_hash($newPassword, PASSWORD_DEFAULT) : $config['passwordHash'],
        'updatedAt' => date('c'),
    ];

    if (!write_json_file(DATA_DIR . '/config.json', $updated)) {
        json_response(['ok' => false, 'error' => 'Không thể cập nhật thông tin đăng nhập.'], 500);
    }

    $_SESSION['admin_username'] = $newUsername;
    json_response(['ok' => true, 'username' => $newUsername, 'message' => 'Đã cập nhật tài khoản quản trị thành công!']);
}

json_response(['ok' => false, 'error' => 'Yêu cầu không hợp lệ.'], 400);
