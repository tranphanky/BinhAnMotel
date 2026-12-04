<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    json_response(['ok' => false, 'error' => 'Method not allowed'], 405);
}

$settings = get_settings();
$rooms = get_rooms();

$availableTypeCount = 0;
$availableRoomCount = 0;

foreach ($rooms as $room) {
    $status = $room['status'] ?? 'available';
    $count = max(0, (int)($room['availableCount'] ?? 0));
    if ($status !== 'sold_out') {
        $availableTypeCount++;
        $availableRoomCount += max(1, $count);
    }
}

json_response([
    'ok' => true,
    'settings' => $settings,
    'rooms' => $rooms,
    'summary' => [
        'totalTypeCount' => count($rooms),
        'availableTypeCount' => $availableTypeCount,
        'availableRoomCount' => $availableRoomCount,
        'isHolidayMode' => !empty($settings['isHolidayMode']),
    ],
]);
