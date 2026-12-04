/**
 * Bình An Motel — Admin Portal Client Application
 * Features: Secure session auth, 1-tap room availability & counters, client-side image compression + multi-upload,
 * cover photo & reordering, bookings inbox, site settings & password management.
 */

(() => {
    'use strict';

    const state = {
        csrfToken: '',
        username: 'admin',
        settings: {},
        rooms: [],
        bookings: [],
        activePhotoRoomId: null,
    };

    const $ = (id) => document.getElementById(id);

    function formatVnd(amount) {
        return Number(amount || 0).toLocaleString('vi-VN') + 'đ';
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function resolveImgUrl(path) {
        if (!path) return '/images/intro.jpg';
        if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('/')) {
            return path;
        }
        return '/' + path;
    }

    let toastTimer = null;
    function showToast(msg) {
        const el = $('toast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-visible'), 3000);
    }

    // -------------------------------------------------------------------------
    // API Wrapper with CSRF
    // -------------------------------------------------------------------------
    async function apiJson(action, payload = null, method = 'POST') {
        const opts = {
            method,
            credentials: 'same-origin',
            headers: {},
        };
        if (method !== 'GET') {
            opts.headers['Content-Type'] = 'application/json';
            if (state.csrfToken) {
                opts.headers['X-CSRF-Token'] = state.csrfToken;
            }
            if (payload !== null) {
                opts.body = JSON.stringify(payload);
            }
        }
        const res = await fetch(`/api/admin.php?action=${encodeURIComponent(action)}&t=${Date.now()}`, opts);
        const data = await res.json().catch(() => ({ ok: false, error: 'Lỗi phản hồi máy chủ' }));
        if (res.status === 401 && action !== 'login') {
            showLoginView();
            throw new Error(data.error || 'Phiên đăng nhập đã hết hạn.');
        }
        if (!res.ok || !data.ok) {
            throw new Error(data.error || 'Thao tác thất bại.');
        }
        return data;
    }

    // Client-side Canvas Compression so mobile camera photos upload super fast
    async function compressImageFile(file, maxWidth = 1400, quality = 0.84) {
        if (!file.type.startsWith('image/')) return file;
        // Skip small files (< 300KB)
        if (file.size < 300 * 1024 && file.type === 'image/jpeg') return file;

        return new Promise((resolve) => {
            const img = new Image();
            const url = URL.createObjectURL(file);
            img.onload = () => {
                URL.revokeObjectURL(url);
                let { width, height } = img;
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob(
                    (blob) => {
                        if (!blob) {
                            resolve(file);
                            return;
                        }
                        const safeName = (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg';
                        resolve(new File([blob], safeName, { type: 'image/jpeg' }));
                    },
                    'image/jpeg',
                    quality
                );
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                resolve(file);
            };
            img.src = url;
        });
    }

    // -------------------------------------------------------------------------
    // Auth & View Switching
    // -------------------------------------------------------------------------
    function showLoginView() {
        $('app-view').hidden = true;
        $('login-view').hidden = false;
        $('login-username')?.focus();
    }

    function showAppView() {
        $('login-view').hidden = true;
        $('app-view').hidden = false;
    }

    async function checkSessionAndBoot() {
        try {
            const data = await apiJson('me', null, 'GET');
            state.csrfToken = data.csrfToken || '';
            if (data.authenticated) {
                state.username = data.username || 'admin';
                showAppView();
                await loadDashboard();
            } else {
                showLoginView();
            }
        } catch (err) {
            showLoginView();
        }
    }

    async function loadDashboard() {
        const data = await apiJson('dashboard', null, 'GET');
        state.csrfToken = data.csrfToken || state.csrfToken;
        state.username = data.username || 'admin';
        state.settings = data.settings || {};
        state.rooms = Array.isArray(data.rooms) ? data.rooms : [];
        state.bookings = Array.isArray(data.bookings) ? data.bookings : [];

        if ($('admin-user-label')) $('admin-user-label').textContent = state.username;
        if ($('sec-username')) $('sec-username').value = state.username;

        renderStatsAndToolbar();
        renderRoomsList();
        renderBookingsList();
        populateSettingsForm();

        if (state.activePhotoRoomId && $('photos-modal').classList.contains('is-open')) {
            renderPhotoManagerGrid();
        }
    }

    // -------------------------------------------------------------------------
    // Stats & Quick Holiday Toggle
    // -------------------------------------------------------------------------
    function renderStatsAndToolbar() {
        const rooms = state.rooms;
        let availRooms = 0;
        let soldOutTypes = 0;
        rooms.forEach((r) => {
            const cnt = Number(r.availableCount || 0);
            if (r.status === 'sold_out' || cnt === 0) {
                soldOutTypes++;
            } else {
                availRooms += cnt;
            }
        });

        const newBookings = state.bookings.filter((b) => b.status === 'new').length;

        $('stat-types').textContent = String(rooms.length);
        $('stat-avail-rooms').textContent = String(availRooms);
        $('stat-sold-out').textContent = String(soldOutTypes);
        $('stat-new-bookings').textContent = String(newBookings);

        const badge = $('new-bookings-badge');
        if (badge) {
            badge.textContent = String(newBookings);
            badge.hidden = newBookings === 0;
        }

        const isHoliday = Boolean(state.settings.isHolidayMode);
        $('quick-holiday-toggle').checked = isHoliday;
        $('quick-holiday-hint').textContent = isHoliday
            ? `Đang BẬT giá Lễ - Tết (${formatVnd(state.settings.holidayPrice || 350000)}/đêm)`
            : `Đang áp dụng giá ngày thường (${formatVnd(state.settings.defaultPrice || 300000)}/đêm)`;
    }

    // -------------------------------------------------------------------------
    // Render Rooms Management List
    // -------------------------------------------------------------------------
    function renderRoomsList() {
        const container = $('admin-rooms-list');
        if (!container) return;

        container.innerHTML = state.rooms.map((room) => {
            const imgs = Array.isArray(room.images) && room.images.length ? room.images : ['images/intro.jpg'];
            const cover = resolveImgUrl(imgs[0]);
            const status = room.status || 'available';
            const avail = Number(room.availableCount || 0);
            const total = Number(room.totalCount || Math.max(avail, 1));

            return `
                <article class="admin-room-card" data-room-id="${escapeHtml(room.id)}">
                    <div class="admin-room-cover">
                        <img src="${escapeHtml(cover)}" alt="${escapeHtml(room.name)}">
                        <span class="photo-count-pill">📷 ${imgs.length} ảnh</span>
                    </div>

                    <div>
                        <div class="admin-room-head">
                            <div>
                                <h3 class="admin-room-name">${escapeHtml(room.code ? room.code + '. ' : '')}${escapeHtml(room.name)}</h3>
                                <div class="admin-room-meta">
                                    Ngày thường: <strong>${formatVnd(room.price)}</strong> • Lễ - Tết: <strong>${formatVnd(room.holidayPrice)}</strong>
                                    ${room.bedInfo ? ' • ' + escapeHtml(room.bedInfo) : ''}
                                </div>
                            </div>
                        </div>

                        <div class="quick-controls-grid">
                            <div class="status-segment" role="group" aria-label="Trạng thái ${escapeHtml(room.name)}">
                                <button type="button" class="seg-btn ${status === 'available' ? 'is-available' : ''}" data-quick-status="available" data-room-id="${escapeHtml(room.id)}">
                                    ✓ Còn phòng
                                </button>
                                <button type="button" class="seg-btn ${status === 'limited' ? 'is-limited' : ''}" data-quick-status="limited" data-room-id="${escapeHtml(room.id)}">
                                    ⚡ Sắp hết
                                </button>
                                <button type="button" class="seg-btn ${status === 'sold_out' ? 'is-sold_out' : ''}" data-quick-status="sold_out" data-room-id="${escapeHtml(room.id)}">
                                    ✕ Hết phòng
                                </button>
                            </div>

                            <div class="count-box">
                                <span class="count-label">Phòng trống:</span>
                                <div class="count-stepper">
                                    <button type="button" class="step-circle" data-step="-1" data-room-id="${escapeHtml(room.id)}" aria-label="Giảm 1 phòng trống">−</button>
                                    <span class="step-num">${avail}</span>
                                    <button type="button" class="step-circle" data-step="1" data-room-id="${escapeHtml(room.id)}" aria-label="Tăng 1 phòng trống">+</button>
                                </div>
                                <span style="font-size:0.8rem; color:var(--text-muted);">/ ${total}</span>
                            </div>
                        </div>

                        <div class="admin-room-actions">
                            <button type="button" class="btn btn-primary btn-sm" data-open-photos="${escapeHtml(room.id)}">
                                📷 Quản lý ảnh (${imgs.length})
                            </button>
                            <button type="button" class="btn btn-outline btn-sm" data-edit-room="${escapeHtml(room.id)}">
                                ✏️ Sửa thông tin &amp; giá
                            </button>
                            <button type="button" class="btn btn-danger-soft btn-sm" data-delete-room="${escapeHtml(room.id)}">
                                🗑️ Xóa hạng phòng
                            </button>
                        </div>
                    </div>
                </article>
            `;
        }).join('');
    }

    async function handleQuickStatus(roomId, nextStatus) {
        const room = state.rooms.find((r) => r.id === roomId);
        if (!room) return;
        let nextCount = Number(room.availableCount || 0);
        if (nextStatus === 'sold_out') nextCount = 0;
        else if (nextStatus === 'limited') nextCount = 1;
        else if (nextStatus === 'available' && nextCount < 2) nextCount = Math.max(2, Number(room.totalCount || 2));

        try {
            const res = await apiJson('update_room', { id: roomId, status: nextStatus, availableCount: nextCount });
            state.rooms = res.rooms;
            renderStatsAndToolbar();
            renderRoomsList();
            showToast(`Đã cập nhật "${room.name}" thành ${nextStatus === 'sold_out' ? 'Hết phòng' : nextStatus === 'limited' ? 'Sắp hết' : 'Còn phòng'}!`);
        } catch (err) {
            showToast(err.message);
        }
    }

    async function handleCountStep(roomId, delta) {
        const room = state.rooms.find((r) => r.id === roomId);
        if (!room) return;
        const nextCount = Math.max(0, Math.min(99, Number(room.availableCount || 0) + delta));
        const nextStatus = nextCount === 0 ? 'sold_out' : nextCount === 1 ? 'limited' : 'available';

        try {
            const res = await apiJson('update_room', { id: roomId, availableCount: nextCount, status: nextStatus });
            state.rooms = res.rooms;
            renderStatsAndToolbar();
            renderRoomsList();
            showToast(`"${room.name}": còn ${nextCount} phòng trống`);
        } catch (err) {
            showToast(err.message);
        }
    }

    // -------------------------------------------------------------------------
    // Photo Manager Modal
    // -------------------------------------------------------------------------
    function openModal(id) {
        const el = $(id);
        if (!el) return;
        el.classList.add('is-open');
        el.setAttribute('aria-hidden', 'false');
    }

    function closeModal(id) {
        const el = $(id);
        if (!el) return;
        el.classList.remove('is-open');
        el.setAttribute('aria-hidden', 'true');
    }

    function openPhotoManager(roomId) {
        state.activePhotoRoomId = roomId;
        const room = state.rooms.find((r) => r.id === roomId);
        if (!room) return;
        $('pm-title').textContent = `Hình ảnh: ${room.name}`;
        $('photo-upload-status').hidden = true;
        renderPhotoManagerGrid();
        openModal('photos-modal');
    }

    function renderPhotoManagerGrid() {
        const room = state.rooms.find((r) => r.id === state.activePhotoRoomId);
        const grid = $('pm-grid');
        if (!room || !grid) return;

        const imgs = Array.isArray(room.images) ? room.images : [];
        grid.innerHTML = imgs.map((path, idx) => `
            <div class="photo-tile ${idx === 0 ? 'is-cover' : ''}">
                <div class="photo-tile-img">
                    <img src="${escapeHtml(resolveImgUrl(path))}" alt="Ảnh ${idx + 1}">
                    ${idx === 0 ? '<span class="cover-tag">Ảnh đại diện</span>' : ''}
                </div>
                <div class="photo-tile-controls">
                    ${idx > 0 ? `<button type="button" data-img-action="cover" data-img-idx="${idx}" title="Đặt làm ảnh đại diện">⭐ Bìa</button>` : ''}
                    ${idx > 0 ? `<button type="button" data-img-action="left" data-img-idx="${idx}" title="Di chuyển sang trái">←</button>` : ''}
                    ${idx < imgs.length - 1 ? `<button type="button" data-img-action="right" data-img-idx="${idx}" title="Di chuyển sang phải">→</button>` : ''}
                    ${imgs.length > 1 ? `<button type="button" class="btn-del-img" data-img-action="delete" data-img-path="${escapeHtml(path)}" title="Xóa ảnh">Xóa</button>` : ''}
                </div>
            </div>
        `).join('');
    }

    async function uploadRoomPhotos(fileList) {
        if (!fileList || fileList.length === 0 || !state.activePhotoRoomId) return;
        const statusEl = $('photo-upload-status');
        statusEl.textContent = `Đang tối ưu và tải lên ${fileList.length} ảnh...`;
        statusEl.className = 'alert alert-ok';
        statusEl.hidden = false;

        try {
            const fd = new FormData();
            fd.append('roomId', state.activePhotoRoomId);
            fd.append('csrf_token', state.csrfToken);

            for (const file of Array.from(fileList)) {
                const compressed = await compressImageFile(file);
                fd.append('images[]', compressed);
            }

            const res = await fetch(`/api/admin.php?action=upload_room_images&t=${Date.now()}`, {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'X-CSRF-Token': state.csrfToken },
                body: fd,
            });
            const data = await res.json();
            if (!res.ok || !data.ok) throw new Error(data.error || 'Tải ảnh thất bại');

            state.rooms = data.rooms;
            renderPhotoManagerGrid();
            renderRoomsList();
            statusEl.textContent = `✓ Đã thêm ${data.uploaded.length} ảnh thành công!`;
            showToast(`Đã tải lên ${data.uploaded.length} ảnh phòng!`);
        } catch (err) {
            statusEl.textContent = err.message;
            statusEl.className = 'alert alert-error';
        }
    }

    async function handlePhotoTileAction(action, idx, path) {
        const room = state.rooms.find((r) => r.id === state.activePhotoRoomId);
        if (!room) return;
        const imgs = [...(room.images || [])];

        try {
            if (action === 'delete') {
                if (!confirm('Bạn có chắc muốn xóa hình ảnh này không?')) return;
                const res = await apiJson('delete_room_image', { roomId: room.id, imagePath: path });
                state.rooms = res.rooms;
                showToast('Đã xóa ảnh phòng');
            } else {
                if (action === 'cover') {
                    const [picked] = imgs.splice(idx, 1);
                    imgs.unshift(picked);
                } else if (action === 'left' && idx > 0) {
                    [imgs[idx - 1], imgs[idx]] = [imgs[idx], imgs[idx - 1]];
                } else if (action === 'right' && idx < imgs.length - 1) {
                    [imgs[idx + 1], imgs[idx]] = [imgs[idx], imgs[idx + 1]];
                }
                const res = await apiJson('reorder_room_images', { roomId: room.id, images: imgs });
                state.rooms = res.rooms;
                showToast(action === 'cover' ? 'Đã đổi ảnh đại diện phòng!' : 'Đã cập nhật thứ tự ảnh');
            }
            renderPhotoManagerGrid();
            renderRoomsList();
        } catch (err) {
            showToast(err.message);
        }
    }

    // -------------------------------------------------------------------------
    // Create / Edit Room Modal
    // -------------------------------------------------------------------------
    function openRoomEditor(roomId = null) {
        const room = roomId ? state.rooms.find((r) => r.id === roomId) : null;
        $('rm-title').textContent = room ? `Sửa: ${room.name}` : 'Thêm hạng phòng mới';
        $('rm-id').value = room ? room.id : '';
        $('rm-name').value = room ? room.name : '';
        $('rm-code').value = room ? (room.code || '') : String(state.rooms.length + 1).padStart(2, '0');
        $('rm-price').value = room ? (room.price ?? 300000) : (state.settings.defaultPrice ?? 300000);
        $('rm-holidayPrice').value = room ? (room.holidayPrice ?? 350000) : (state.settings.holidayPrice ?? 350000);
        $('rm-category').value = room ? (room.category || 'standard') : 'standard';
        $('rm-tag').value = room ? (room.tag || '') : '';
        $('rm-bedInfo').value = room ? (room.bedInfo || 'Giường 1m6 × 2m') : 'Giường 1m6 × 2m';
        $('rm-capacity').value = room ? (room.capacity || '2 người lớn') : '2 người lớn';
        $('rm-area').value = room ? (room.area || '20m²') : '20m²';
        $('rm-totalCount').value = room ? (room.totalCount || 2) : 2;
        $('rm-amenities').value = room && Array.isArray(room.amenities)
            ? room.amenities.join('\n')
            : 'Phòng mới, sạch sẽ, gọn gàng\nTrang bị máy lạnh + quạt mát mẻ\nGiường 1m6 × 2m êm chắc, Wi-Fi miễn phí';

        openModal('room-modal');
    }

    // -------------------------------------------------------------------------
    // Bookings Inbox
    // -------------------------------------------------------------------------
    function formatDateTime(iso) {
        if (!iso) return '';
        try {
            const d = new Date(iso);
            return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
        } catch (_) {
            return iso;
        }
    }

    function renderBookingsList() {
        const container = $('bookings-list');
        if (!container) return;

        if (state.bookings.length === 0) {
            container.innerHTML = `
                <div class="panel-card" style="text-align:center; color:var(--text-sec);">
                    <p style="font-size:1.05rem; font-weight:700; margin:0 0 0.35rem;">Chưa có yêu cầu đặt phòng nào từ trang web.</p>
                    <p style="margin:0;">Khi khách điền form "Nhờ Bình An gọi lại / Giữ phòng", thông tin sẽ hiện ngay tại đây.</p>
                </div>
            `;
            return;
        }

        const statusLabels = {
            new: 'Mới nhận',
            confirmed: 'Đã xác nhận',
            completed: 'Đã nhận phòng',
            cancelled: 'Đã hủy',
        };

        container.innerHTML = state.bookings.map((bk) => {
            const st = bk.status || 'new';
            const digits = bk.phoneDigits || String(bk.phone || '').replace(/\D/g, '');
            return `
                <article class="booking-card">
                    <div class="booking-top">
                        <div class="booking-guest">${escapeHtml(bk.guestName)} — ${escapeHtml(bk.phone)}</div>
                        <span class="booking-status bk-${escapeHtml(st)}">${escapeHtml(statusLabels[st] || st)}</span>
                    </div>
                    <div class="booking-details">
                        <span>🛏️ <strong>${escapeHtml(bk.roomName || 'Cần tư vấn')}</strong></span>
                        ${bk.checkInDate ? `<span>📅 Ngày đến: <strong>${escapeHtml(bk.checkInDate)}</strong></span>` : ''}
                        <span>🌙 ${Number(bk.nights || 1)} đêm • 👥 ${Number(bk.guests || 2)} khách</span>
                        <span>🕒 ${escapeHtml(formatDateTime(bk.createdAt))}</span>
                    </div>
                    ${bk.note ? `<p style="margin:0 0 0.85rem; padding:0.6rem 0.8rem; background:var(--surface-soft); border-radius:8px; font-size:0.9rem;">📝 ${escapeHtml(bk.note)}</p>` : ''}
                    <div class="booking-actions">
                        <a href="tel:${escapeHtml(digits)}" class="btn btn-accent btn-sm">📞 Gọi khách</a>
                        <a href="https://zalo.me/${escapeHtml(digits)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">💬 Zalo</a>
                        <select class="select" style="width:auto; min-height:38px; padding:0.3rem 0.7rem; font-size:0.86rem;" data-bk-status="${escapeHtml(bk.id)}" aria-label="Cập nhật trạng thái">
                            <option value="new" ${st === 'new' ? 'selected' : ''}>Mới nhận</option>
                            <option value="confirmed" ${st === 'confirmed' ? 'selected' : ''}>Đã xác nhận</option>
                            <option value="completed" ${st === 'completed' ? 'selected' : ''}>Đã nhận phòng</option>
                            <option value="cancelled" ${st === 'cancelled' ? 'selected' : ''}>Đã hủy</option>
                        </select>
                        <button type="button" class="btn btn-danger-soft btn-sm" data-bk-delete="${escapeHtml(bk.id)}">Xóa</button>
                    </div>
                </article>
            `;
        }).join('');
    }

    // -------------------------------------------------------------------------
    // Site Settings Form
    // -------------------------------------------------------------------------
    function populateSettingsForm() {
        const s = state.settings;
        const fields = [
            'motelName', 'tagline', 'phoneDisplay', 'zaloUrl', 'mapsUrl',
            'addressText', 'defaultPrice', 'holidayPrice', 'checkInTime',
            'checkOutTime', 'announcement', 'heroTitle', 'holidayNote',
            'heroGreeting', 'aboutMessage',
        ];
        fields.forEach((f) => {
            const el = $('set-' + f);
            if (el) el.value = s[f] ?? '';
        });
        if ($('settings-hero-preview') && s.heroImage) {
            $('settings-hero-preview').src = resolveImgUrl(s.heroImage) + '?v=' + Date.now();
        }
    }

    // -------------------------------------------------------------------------
    // Wire Events
    // -------------------------------------------------------------------------
    function initEvents() {
        // Login form
        $('toggle-login-pwd')?.addEventListener('click', () => {
            const input = $('login-password');
            const isPwd = input.type === 'password';
            input.type = isPwd ? 'text' : 'password';
            $('toggle-login-pwd').textContent = isPwd ? 'Ẩn' : 'Hiện';
        });

        $('login-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const errBox = $('login-error');
            const btn = $('login-submit-btn');
            errBox.hidden = true;
            btn.disabled = true;
            btn.textContent = 'Đang kiểm tra...';

            try {
                const res = await apiJson('login', {
                    username: $('login-username').value.trim(),
                    password: $('login-password').value,
                });
                state.csrfToken = res.csrfToken || '';
                state.username = res.username || 'admin';
                $('login-password').value = '';
                showAppView();
                await loadDashboard();
                showToast('Đăng nhập quản trị thành công!');
            } catch (err) {
                errBox.textContent = err.message;
                errBox.hidden = false;
            } finally {
                btn.disabled = false;
                btn.textContent = 'Đăng nhập quản trị';
            }
        });

        // Logout
        $('logout-btn')?.addEventListener('click', async () => {
            try {
                await apiJson('logout', {});
            } catch (_) {}
            showLoginView();
            showToast('Đã đăng xuất an toàn');
        });

        // Tabs
        document.querySelectorAll('.tab-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const tab = btn.dataset.tab;
                document.querySelectorAll('.tab-btn').forEach((b) => {
                    const active = b.dataset.tab === tab;
                    b.classList.toggle('is-active', active);
                    b.setAttribute('aria-selected', String(active));
                });
                document.querySelectorAll('.tab-panel').forEach((panel) => {
                    panel.hidden = panel.id !== 'tab-' + tab;
                });
            });
        });

        // Quick Holiday Mode toggle
        $('quick-holiday-toggle')?.addEventListener('change', async (e) => {
            const checked = e.target.checked;
            try {
                const res = await apiJson('update_settings', { isHolidayMode: checked });
                state.settings = res.settings;
                renderStatsAndToolbar();
                showToast(checked ? 'Đã BẬT chế độ giá Lễ - Tết!' : 'Đã chuyển về giá ngày thường!');
            } catch (err) {
                e.target.checked = !checked;
                showToast(err.message);
            }
        });

        // Room list event delegation
        $('admin-rooms-list')?.addEventListener('click', async (e) => {
            const statusBtn = e.target.closest('[data-quick-status]');
            if (statusBtn) {
                await handleQuickStatus(statusBtn.dataset.roomId, statusBtn.dataset.quickStatus);
                return;
            }
            const stepBtn = e.target.closest('[data-step]');
            if (stepBtn) {
                await handleCountStep(stepBtn.dataset.roomId, Number(stepBtn.dataset.step));
                return;
            }
            const photoBtn = e.target.closest('[data-open-photos]');
            if (photoBtn) {
                openPhotoManager(photoBtn.dataset.openPhotos);
                return;
            }
            const editBtn = e.target.closest('[data-edit-room]');
            if (editBtn) {
                openRoomEditor(editBtn.dataset.editRoom);
                return;
            }
            const delBtn = e.target.closest('[data-delete-room]');
            if (delBtn) {
                const roomId = delBtn.dataset.deleteRoom;
                const room = state.rooms.find((r) => r.id === roomId);
                if (!room || !confirm(`Bạn có chắc muốn xóa hạng phòng "${room.name}" không?`)) return;
                try {
                    const res = await apiJson('delete_room', { id: roomId });
                    state.rooms = res.rooms;
                    renderStatsAndToolbar();
                    renderRoomsList();
                    showToast(`Đã xóa "${room.name}"`);
                } catch (err) {
                    showToast(err.message);
                }
            }
        });

        // Add new room
        $('add-room-btn')?.addEventListener('click', () => openRoomEditor(null));

        // Save room create/edit form
        $('room-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = $('rm-save-btn');
            btn.disabled = true;
            const id = $('rm-id').value.trim();
            const amenities = $('rm-amenities').value
                .split('\n')
                .map((l) => l.trim())
                .filter(Boolean);

            const payload = {
                id,
                name: $('rm-name').value.trim(),
                code: $('rm-code').value.trim(),
                price: Number($('rm-price').value || 300000),
                holidayPrice: Number($('rm-holidayPrice').value || 350000),
                category: $('rm-category').value,
                tag: $('rm-tag').value.trim(),
                bedInfo: $('rm-bedInfo').value.trim(),
                capacity: $('rm-capacity').value.trim(),
                area: $('rm-area').value.trim(),
                totalCount: Number($('rm-totalCount').value || 2),
                amenities,
            };

            try {
                const action = id ? 'update_room' : 'create_room';
                const res = await apiJson(action, payload);
                state.rooms = res.rooms;
                renderStatsAndToolbar();
                renderRoomsList();
                closeModal('room-modal');
                showToast(id ? 'Đã lưu thông tin hạng phòng!' : 'Đã thêm hạng phòng mới!');
            } catch (err) {
                showToast(err.message);
            } finally {
                btn.disabled = false;
            }
        });

        // Photo manager upload & drag/drop
        const dropzone = $('photo-dropzone');
        const photoInput = $('room-photo-input');
        dropzone?.addEventListener('click', () => photoInput?.click());
        dropzone?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                photoInput?.click();
            }
        });
        dropzone?.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.classList.add('is-drag');
        });
        dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('is-drag'));
        dropzone?.addEventListener('drop', (e) => {
            e.preventDefault();
            dropzone.classList.remove('is-drag');
            uploadRoomPhotos(e.dataTransfer.files);
        });
        photoInput?.addEventListener('change', (e) => {
            uploadRoomPhotos(e.target.files);
            e.target.value = '';
        });

        $('pm-grid')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-img-action]');
            if (!btn) return;
            handlePhotoTileAction(btn.dataset.imgAction, Number(btn.dataset.imgIdx || 0), btn.dataset.imgPath || '');
        });

        // Hero image upload
        $('hero-upload-btn')?.addEventListener('click', () => $('hero-upload-input')?.click());
        $('hero-upload-input')?.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = '';
            try {
                showToast('Đang tải ảnh bìa mới...');
                const compressed = await compressImageFile(file, 1600, 0.85);
                const fd = new FormData();
                fd.append('image', compressed);
                fd.append('csrf_token', state.csrfToken);

                const res = await fetch(`/api/admin.php?action=upload_hero_image&t=${Date.now()}`, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { 'X-CSRF-Token': state.csrfToken },
                    body: fd,
                });
                const data = await res.json();
                if (!res.ok || !data.ok) throw new Error(data.error || 'Tải ảnh bìa thất bại');
                state.settings = data.settings;
                populateSettingsForm();
                showToast('Đã cập nhật ảnh bìa trang chủ!');
            } catch (err) {
                showToast(err.message);
            }
        });

        // Settings form save
        $('settings-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = $('settings-save-btn');
            btn.disabled = true;
            const phoneDisplay = $('set-phoneDisplay').value.trim();
            const phoneDigits = phoneDisplay.replace(/\D/g, '');
            const payload = {
                motelName: $('set-motelName').value.trim(),
                tagline: $('set-tagline').value.trim(),
                phoneDisplay,
                phone: phoneDigits || state.settings.phone,
                zaloUrl: $('set-zaloUrl').value.trim(),
                mapsUrl: $('set-mapsUrl').value.trim(),
                addressText: $('set-addressText').value.trim(),
                defaultPrice: Number($('set-defaultPrice').value || 300000),
                holidayPrice: Number($('set-holidayPrice').value || 350000),
                checkInTime: $('set-checkInTime').value.trim(),
                checkOutTime: $('set-checkOutTime').value.trim(),
                announcement: $('set-announcement').value.trim(),
                heroTitle: $('set-heroTitle').value.trim(),
                holidayNote: $('set-holidayNote').value.trim(),
                heroGreeting: $('set-heroGreeting').value.trim(),
                aboutMessage: $('set-aboutMessage').value.trim(),
            };
            try {
                const res = await apiJson('update_settings', payload);
                state.settings = res.settings;
                renderStatsAndToolbar();
                showToast('Đã lưu cài đặt nhà nghỉ thành công!');
            } catch (err) {
                showToast(err.message);
            } finally {
                btn.disabled = false;
            }
        });

        // Bookings status & delete
        $('bookings-list')?.addEventListener('change', async (e) => {
            const sel = e.target.closest('[data-bk-status]');
            if (!sel) return;
            try {
                const res = await apiJson('update_booking_status', {
                    id: sel.dataset.bkStatus,
                    status: sel.value,
                });
                state.bookings = res.bookings;
                renderStatsAndToolbar();
                renderBookingsList();
                showToast('Đã cập nhật trạng thái đặt phòng');
            } catch (err) {
                showToast(err.message);
            }
        });

        $('bookings-list')?.addEventListener('click', async (e) => {
            const del = e.target.closest('[data-bk-delete]');
            if (!del) return;
            if (!confirm('Xóa yêu cầu đặt phòng này?')) return;
            try {
                const res = await apiJson('delete_booking', { id: del.dataset.bkDelete });
                state.bookings = res.bookings;
                renderStatsAndToolbar();
                renderBookingsList();
                showToast('Đã xóa yêu cầu');
            } catch (err) {
                showToast(err.message);
            }
        });

        $('refresh-dashboard-btn')?.addEventListener('click', async () => {
            await loadDashboard();
            showToast('Đã tải dữ liệu mới nhất!');
        });

        // Security / password form
        $('security-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const alertBox = $('sec-alert');
            alertBox.hidden = true;

            const currentPassword = $('sec-current-pwd').value;
            const newUsername = $('sec-username').value.trim();
            const newPassword = $('sec-new-pwd').value;
            const confirmPassword = $('sec-confirm-pwd').value;

            if (newPassword !== '' && newPassword !== confirmPassword) {
                alertBox.textContent = 'Mật khẩu mới nhập lại chưa khớp.';
                alertBox.className = 'alert alert-error';
                alertBox.hidden = false;
                return;
            }

            try {
                const res = await apiJson('change_password', { currentPassword, newUsername, newPassword });
                state.username = res.username;
                $('admin-user-label').textContent = state.username;
                $('sec-current-pwd').value = '';
                $('sec-new-pwd').value = '';
                $('sec-confirm-pwd').value = '';
                alertBox.textContent = '✓ ' + res.message;
                alertBox.className = 'alert alert-ok';
                alertBox.hidden = false;
                showToast('Đã đổi thông tin đăng nhập!');
            } catch (err) {
                alertBox.textContent = err.message;
                alertBox.className = 'alert alert-error';
                alertBox.hidden = false;
            }
        });

        // Modal close buttons & backdrop click
        document.querySelectorAll('[data-close-modal]').forEach((btn) => {
            btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
        });
        document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
            backdrop.addEventListener('click', (e) => {
                if (e.target === backdrop) closeModal(backdrop.id);
            });
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeModal('photos-modal');
                closeModal('room-modal');
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        initEvents();
        checkSessionAndBoot();
    });
})();
