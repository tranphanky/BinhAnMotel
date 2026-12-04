<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(['ok' => false, 'error' => 'Method not allowed'], 405);
}

$input = get_json_input();

$guestName = trim((string)($input['guestName'] ?? ''));
$phone = preg_replace('/[^0-9+\s.-]/', '', trim((string)($input['phone'] ?? ''))) ?? '';
$phoneDigits = preg_replace('/\D/', '', $phone) ?? '';
$roomId = trim((string)($input['roomId'] ?? ''));
$roomName = trim((string)($input['roomName'] ?? 'Chưa chọn cụ thể'));
$checkInDate = trim((string)($input['checkInDate'] ?? ''));
$nights = max(1, min(30, (int)($input['nights'] ?? 1)));
$guests = max(1, min(10, (int)($input['guests'] ?? 2)));
$note = mb_substr(trim((string)($input['note'] ?? '')), 0, 500, 'UTF-8');

if (mb_strlen($guestName, 'UTF-8') < 2 || mb_strlen($guestName, 'UTF-8') > 80) {
    json_response(['ok' => false, 'error' => 'Vui lòng nhập tên của bạn (từ 2 ký tự trở lên).'], 400);
}

if (strlen($phoneDigits) < 9 || strlen($phoneDigits) > 13) {
    json_response(['ok' => false, 'error' => 'Số điện thoại chưa đúng định dạng (cần 9–12 chữ số).'], 400);
}

if ($roomId !== '') {
    foreach (get_rooms() as $room) {
        if (($room['id'] ?? '') === $roomId) {
            $roomName = (string)($room['name'] ?? $roomName);
            break;
        }
    }
}

$bookings = get_bookings();

$booking = [
    'id' => 'bk_' . date('YmdHis') . '_' . bin2hex(random_bytes(3)),
    'guestName' => $guestName,
    'phone' => $phone,
    'phoneDigits' => $phoneDigits,
    'roomId' => $roomId,
    'roomName' => $roomName,
    'checkInDate' => $checkInDate,
    'nights' => $nights,
    'guests' => $guests,
    'note' => $note,
    'status' => 'new', // new | confirmed | completed | cancelled
    'createdAt' => date('c'),
];

array_unshift($bookings, $booking);

// Keep latest 300 records so file stays fast
if (count($bookings) > 300) {
    $bookings = array_slice($bookings, 0, 300);
}

if (!write_json_file(DATA_DIR . '/bookings.json', $bookings)) {
    json_response(['ok' => false, 'error' => 'Không thể lưu yêu cầu lúc này. Quý khách vui lòng gọi trực tiếp 0925 448 651 ạ.'], 500);
}

json_response([
    'ok' => true,
    'message' => 'Bình An đã nhận thông tin! Chúng mình sẽ gọi lại xác nhận phòng cho bạn trong vài phút nhé.',
    'bookingId' => $booking['id'],
], 201);
