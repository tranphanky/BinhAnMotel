<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/api/bootstrap.php';
start_secure_session();
ensure_data_initialized();
?>
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="robots" content="noindex, nofollow">
    <title>Quản trị — Nhà Nghỉ Bình An</title>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Lora:wght@600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="/assets/css/admin.css">
</head>
<body>
    <!-- LOGIN VIEW -->
    <section id="login-view" class="login-screen" hidden>
        <div class="login-card">
            <div class="login-brand">
                <div class="brand-mark" aria-hidden="true">BA</div>
                <div>
                    <h1 class="login-title">Quản trị Bình An Motel</h1>
                    <p class="login-sub">Đăng nhập để cập nhật phòng trống &amp; hình ảnh</p>
                </div>
            </div>

            <div id="login-error" class="alert alert-error" hidden role="alert"></div>

            <form id="login-form">
                <div class="field">
                    <label for="login-username">Tên đăng nhập</label>
                    <input type="text" id="login-username" class="input" autocomplete="username" placeholder="Nhập tên đăng nhập" required>
                </div>
                <div class="field">
                    <label for="login-password">Mật khẩu</label>
                    <div class="password-wrap">
                        <input type="password" id="login-password" class="input" autocomplete="current-password" placeholder="Nhập mật khẩu" required>
                        <button type="button" class="pwd-toggle" id="toggle-login-pwd">Hiện</button>
                    </div>
                </div>
                <button type="submit" id="login-submit-btn" class="btn btn-primary btn-block" style="margin-top:0.4rem;">
                    Đăng nhập quản trị
                </button>
            </form>

            <div style="text-align:center; margin-top:1.25rem;">
                <a href="/" style="color:var(--brand); font-weight:700; font-size:0.92rem; text-decoration:none;">
                    ← Quay về trang chủ Nhà Nghỉ Bình An
                </a>
            </div>
        </div>
    </section>

    <!-- AUTHENTICATED ADMIN APP -->
    <div id="app-view" hidden>
        <header class="admin-header">
            <div class="container admin-header-inner">
                <div class="admin-title-group">
                    <div class="brand-mark" aria-hidden="true">BA</div>
                    <div>
                        <h1>Quản trị Bình An Motel</h1>
                        <span>Xin chào, <strong id="admin-user-label">admin</strong></span>
                    </div>
                </div>
                <div class="admin-header-actions">
                    <a href="/" target="_blank" rel="noopener" class="header-btn">Xem web ↗</a>
                    <button type="button" id="logout-btn" class="header-btn">Đăng xuất</button>
                </div>
            </div>
        </header>

        <div class="admin-tabs-bar">
            <div class="container">
                <nav class="admin-tabs" role="tablist" aria-label="Khu vực quản trị">
                    <button type="button" class="tab-btn is-active" data-tab="rooms" role="tab" aria-selected="true">
                        🛏️ Phòng &amp; Hình ảnh
                    </button>
                    <button type="button" class="tab-btn" data-tab="bookings" role="tab" aria-selected="false">
                        📩 Yêu cầu đặt phòng
                        <span id="new-bookings-badge" class="badge-count" hidden>0</span>
                    </button>
                    <button type="button" class="tab-btn" data-tab="settings" role="tab" aria-selected="false">
                        ⚙️ Thông tin &amp; Ảnh bìa
                    </button>
                    <button type="button" class="tab-btn" data-tab="security" role="tab" aria-selected="false">
                        🔒 Tài khoản &amp; Mật khẩu
                    </button>
                </nav>
            </div>
        </div>

        <main class="admin-main">
            <div class="container">
                <!-- TAB 1: ROOMS & PHOTOS -->
                <section id="tab-rooms" class="tab-panel">
                    <div class="stats-grid">
                        <div class="stat-card">
                            <div class="stat-label">Tổng hạng phòng</div>
                            <div class="stat-val" id="stat-types">0</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">Đang còn trống</div>
                            <div class="stat-val" id="stat-avail-rooms" style="color:var(--ok-text);">0</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">Hạng phòng hết chỗ</div>
                            <div class="stat-val" id="stat-sold-out" style="color:var(--danger-text);">0</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">Yêu cầu đặt mới</div>
                            <div class="stat-val" id="stat-new-bookings" style="color:var(--accent);">0</div>
                        </div>
                    </div>

                    <div class="toolbar-row">
                        <label class="holiday-switch-wrap">
                            <span class="switch">
                                <input type="checkbox" id="quick-holiday-toggle">
                                <span class="switch-slider"></span>
                            </span>
                            <span>
                                Chế độ giá Lễ - Tết
                                <small style="display:block; font-weight:500; color:var(--text-muted);" id="quick-holiday-hint">
                                    Đang áp dụng giá ngày thường (300.000đ/đêm)
                                </small>
                            </span>
                        </label>
                        <button type="button" id="add-room-btn" class="btn btn-primary">
                            + Thêm hạng phòng mới
                        </button>
                    </div>

                    <div id="admin-rooms-list" class="admin-rooms-list"></div>
                </section>

                <!-- TAB 2: BOOKINGS INBOX -->
                <section id="tab-bookings" class="tab-panel" hidden>
                    <div class="panel-card" style="padding:1.15rem 1.25rem; margin-bottom:1rem;">
                        <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.75rem;">
                            <div>
                                <h2 style="margin:0;">Danh sách khách đặt phòng / yêu cầu gọi lại</h2>
                                <p class="panel-lead" style="margin:0.2rem 0 0;">Khách gửi yêu cầu trên trang web sẽ hiện ngay tại đây.</p>
                            </div>
                            <button type="button" id="refresh-dashboard-btn" class="btn btn-outline btn-sm">↻ Tải lại</button>
                        </div>
                    </div>
                    <div id="bookings-list" class="bookings-list"></div>
                </section>

                <!-- TAB 3: SITE SETTINGS & HERO PHOTO -->
                <section id="tab-settings" class="tab-panel" hidden>
                    <div class="panel-card">
                        <h2>Ảnh bìa trang chủ (Hero)</h2>
                        <p class="panel-lead">Hình ảnh đầu tiên khách nhìn thấy khi mở trang web Nhà Nghỉ Bình An.</p>
                        <div class="hero-preview-row">
                            <img src="/images/intro.jpg" id="settings-hero-preview" class="hero-preview-img" alt="Ảnh bìa hiện tại">
                            <div>
                                <input type="file" id="hero-upload-input" accept="image/jpeg,image/png,image/webp" hidden>
                                <button type="button" id="hero-upload-btn" class="btn btn-outline">📷 Chọn ảnh bìa mới</button>
                                <p style="margin:0.45rem 0 0; font-size:0.84rem; color:var(--text-muted);">
                                    Ảnh ngang (tỉ lệ 16:9 hoặc 4:3) sẽ hiển thị đẹp nhất. Tự động nén tối ưu tốc độ.
                                </p>
                            </div>
                        </div>
                    </div>

                    <form id="settings-form" class="panel-card">
                        <h2>Thông tin nhà nghỉ &amp; Giá chung</h2>
                        <p class="panel-lead">Mọi thay đổi sau khi lưu sẽ cập nhật ngay trên trang chủ.</p>

                        <div class="form-2col">
                            <div class="field">
                                <label for="set-motelName">Tên nhà nghỉ</label>
                                <input type="text" id="set-motelName" class="input" required>
                            </div>
                            <div class="field">
                                <label for="set-tagline">Khẩu hiệu ngắn</label>
                                <input type="text" id="set-tagline" class="input">
                            </div>
                            <div class="field">
                                <label for="set-phoneDisplay">Số điện thoại hiển thị</label>
                                <input type="text" id="set-phoneDisplay" class="input" placeholder="0925 448 651" required>
                            </div>
                            <div class="field">
                                <label for="set-zaloUrl">Đường dẫn Zalo</label>
                                <input type="url" id="set-zaloUrl" class="input" placeholder="https://zalo.me/0925448651">
                            </div>
                            <div class="field">
                                <label for="set-mapsUrl">Đường dẫn Google Maps</label>
                                <input type="url" id="set-mapsUrl" class="input">
                            </div>
                            <div class="field">
                                <label for="set-addressText">Mô tả địa chỉ / chỉ đường</label>
                                <input type="text" id="set-addressText" class="input">
                            </div>
                            <div class="field">
                                <label for="set-defaultPrice">Giá ngày thường mặc định (VNĐ)</label>
                                <input type="number" id="set-defaultPrice" class="input" min="0" step="10000">
                            </div>
                            <div class="field">
                                <label for="set-holidayPrice">Giá Lễ - Tết mặc định (VNĐ)</label>
                                <input type="number" id="set-holidayPrice" class="input" min="0" step="10000">
                            </div>
                            <div class="field">
                                <label for="set-checkInTime">Giờ nhận phòng</label>
                                <input type="text" id="set-checkInTime" class="input">
                            </div>
                            <div class="field">
                                <label for="set-checkOutTime">Giờ trả phòng</label>
                                <input type="text" id="set-checkOutTime" class="input">
                            </div>
                        </div>

                        <div class="field">
                            <label for="set-announcement">Thanh thông báo đầu trang (để trống nếu không cần hiện)</label>
                            <input type="text" id="set-announcement" class="input" placeholder="Ví dụ: Cuối tuần này Bình An vẫn giữ nguyên giá 300K/đêm nhé!">
                        </div>
                        <div class="field">
                            <label for="set-heroTitle">Tiêu đề lớn trang chủ</label>
                            <input type="text" id="set-heroTitle" class="input">
                        </div>
                        <div class="field">
                            <label for="set-holidayNote">Ghi chú giá Lễ - Tết</label>
                            <input type="text" id="set-holidayNote" class="input">
                        </div>
                        <div class="field">
                            <label for="set-heroGreeting">Lời chào thân thương của Bình An</label>
                            <textarea id="set-heroGreeting" class="textarea"></textarea>
                        </div>
                        <div class="field">
                            <label for="set-aboutMessage">Lời cảm ơn khách hàng</label>
                            <textarea id="set-aboutMessage" class="textarea"></textarea>
                        </div>

                        <button type="submit" id="settings-save-btn" class="btn btn-primary">
                            💾 Lưu toàn bộ cài đặt
                        </button>
                    </form>
                </section>

                <!-- TAB 4: SECURITY / ACCOUNT -->
                <section id="tab-security" class="tab-panel" hidden>
                    <form id="security-form" class="panel-card" style="max-width:560px;">
                        <h2>Đổi tài khoản &amp; mật khẩu quản trị</h2>
                        <p class="panel-lead">Bạn nên đổi mật khẩu mặc định ngay sau khi đưa trang web lên sử dụng thực tế.</p>

                        <div id="sec-alert" class="alert" hidden></div>

                        <div class="field">
                            <label for="sec-current-pwd">Mật khẩu hiện tại *</label>
                            <input type="password" id="sec-current-pwd" class="input" required autocomplete="current-password">
                        </div>
                        <div class="field">
                            <label for="sec-username">Tên đăng nhập</label>
                            <input type="text" id="sec-username" class="input" required autocomplete="username">
                        </div>
                        <div class="field">
                            <label for="sec-new-pwd">Mật khẩu mới (để trống nếu chỉ đổi tên đăng nhập)</label>
                            <input type="password" id="sec-new-pwd" class="input" minlength="6" placeholder="Tối thiểu 6 ký tự" autocomplete="new-password">
                        </div>
                        <div class="field">
                            <label for="sec-confirm-pwd">Nhập lại mật khẩu mới</label>
                            <input type="password" id="sec-confirm-pwd" class="input" minlength="6" autocomplete="new-password">
                        </div>

                        <button type="submit" id="sec-save-btn" class="btn btn-primary">
                            🔒 Cập nhật tài khoản
                        </button>
                    </form>
                </section>
            </div>
        </main>
    </div>

    <!-- MODAL: PHOTO GALLERY MANAGER -->
    <div id="photos-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pm-title" aria-hidden="true">
        <div class="modal-box">
            <div class="modal-head">
                <h3 id="pm-title">Quản lý hình ảnh phòng</h3>
                <button type="button" class="modal-close" data-close-modal="photos-modal" aria-label="Đóng">×</button>
            </div>

            <div id="photo-dropzone" class="photo-dropzone" role="button" tabindex="0">
                <input type="file" id="room-photo-input" accept="image/jpeg,image/png,image/webp" multiple hidden>
                <div style="font-size:1.5rem; margin-bottom:0.25rem;">📷</div>
                <strong style="color:var(--brand); display:block;">Bấm để chọn ảnh phòng (chọn nhiều ảnh cùng lúc)</strong>
                <span style="font-size:0.86rem; color:var(--text-muted);">Hỗ trợ JPG, PNG, WebP • Tự động nén ảnh giúp web tải siêu nhanh</span>
            </div>

            <div id="photo-upload-status" class="alert alert-ok" hidden>Đang tải ảnh lên...</div>
            <div id="pm-grid" class="photo-grid"></div>
        </div>
    </div>

    <!-- MODAL: EDIT / CREATE ROOM DETAILS -->
    <div id="room-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rm-title" aria-hidden="true">
        <div class="modal-box">
            <div class="modal-head">
                <h3 id="rm-title">Chỉnh sửa thông tin phòng</h3>
                <button type="button" class="modal-close" data-close-modal="room-modal" aria-label="Đóng">×</button>
            </div>

            <form id="room-form">
                <input type="hidden" id="rm-id">
                <div class="form-2col">
                    <div class="field">
                        <label for="rm-name">Tên hạng phòng *</label>
                        <input type="text" id="rm-name" class="input" placeholder="Ví dụ: Phòng Ban Công" required>
                    </div>
                    <div class="field">
                        <label for="rm-code">Số thứ tự / Mã</label>
                        <input type="text" id="rm-code" class="input" placeholder="01">
                    </div>
                    <div class="field">
                        <label for="rm-price">Giá ngày thường (VNĐ)</label>
                        <input type="number" id="rm-price" class="input" min="0" step="10000" value="300000" required>
                    </div>
                    <div class="field">
                        <label for="rm-holidayPrice">Giá Lễ - Tết (VNĐ)</label>
                        <input type="number" id="rm-holidayPrice" class="input" min="0" step="10000" value="350000" required>
                    </div>
                    <div class="field">
                        <label for="rm-category">Phân loại</label>
                        <select id="rm-category" class="select">
                            <option value="balcony">Có ban công</option>
                            <option value="window">Có cửa sổ thoáng</option>
                            <option value="standard">Phòng thường yên tĩnh</option>
                            <option value="family">Phòng gia đình</option>
                            <option value="vip">Phòng đặc biệt</option>
                        </select>
                    </div>
                    <div class="field">
                        <label for="rm-tag">Nhãn điểm nhấn</label>
                        <input type="text" id="rm-tag" class="input" placeholder="Ví dụ: Đón bình minh">
                    </div>
                    <div class="field">
                        <label for="rm-bedInfo">Kích thước giường</label>
                        <input type="text" id="rm-bedInfo" class="input" placeholder="Giường 1m6 × 2m">
                    </div>
                    <div class="field">
                        <label for="rm-capacity">Sức chứa</label>
                        <input type="text" id="rm-capacity" class="input" placeholder="2 người lớn">
                    </div>
                    <div class="field">
                        <label for="rm-area">Diện tích</label>
                        <input type="text" id="rm-area" class="input" placeholder="20m²">
                    </div>
                    <div class="field">
                        <label for="rm-totalCount">Tổng số phòng hạng này</label>
                        <input type="number" id="rm-totalCount" class="input" min="1" max="99" value="2">
                    </div>
                </div>

                <div class="field">
                    <label for="rm-amenities">Tiện nghi nổi bật (mỗi dòng là 1 gạch đầu dòng)</label>
                    <textarea id="rm-amenities" class="textarea" rows="5" placeholder="Phòng mới, sạch sẽ...&#10;Trang bị máy lạnh + quạt..."></textarea>
                </div>

                <div style="display:flex; flex-wrap:wrap; gap:0.65rem; justify-content:flex-end; margin-top:1rem;">
                    <button type="button" class="btn btn-outline" data-close-modal="room-modal">Hủy</button>
                    <button type="submit" id="rm-save-btn" class="btn btn-primary">💾 Lưu hạng phòng</button>
                </div>
            </form>
        </div>
    </div>

    <div id="toast" class="toast" role="status" aria-live="polite"></div>

    <script src="/assets/js/admin.js" defer></script>
</body>
</html>
