/**
 * Bình An Motel — Guest Website Logic
 * Fast vanilla JS • Live API room availability • Accessible Lightbox • Stay Calculator • Quick Booking
 */

(() => {
    'use strict';

    const state = {
        settings: {
            motelName: 'Nhà Nghỉ Bình An',
            shortName: 'BÌNH AN MOTEL',
            tagline: 'Kì nghỉ an lành',
            phone: '0925448651',
            phoneDisplay: '0925 448 651',
            zaloUrl: 'https://zalo.me/0925448651',
            mapsUrl: 'https://maps.app.goo.gl/2jUwScnjK1EhSvag8',
            addressText: 'Bấm nút "Chỉ đường Google Maps" để đi thẳng tới cổng Nhà Nghỉ Bình An',
            defaultPrice: 300000,
            holidayPrice: 350000,
            isHolidayMode: false,
            holidayNote: 'Dịp Lễ - Tết cho phép em lên giá một chút xíu 350.000đ/đêm nhé ạ.',
            checkInTime: '14:00 (Hỗ trợ nhận sớm nếu có phòng trống)',
            checkOutTime: '12:00 trưa hôm sau',
            heroImage: 'images/intro.jpg',
            heroTitle: 'Phòng sạch ấm cúng, kì nghỉ thật bình an',
            heroGreeting: 'Nhà Nghỉ Bình An xin chào bạn nè. Tụi mình mới “ra đời” hơn 1 năm nên đôi lúc còn hơi vụng về xíu. Nếu có gì chưa ổn, bạn nhắn tụi mình liền nha, Bình An hứa sửa nhanh và hỗ trợ hết mình luôn. Đừng vội chấm điểm tụi mình nha, cho Bình An cơ hội ghi điểm lại nè.',
            aboutMessage: 'BÌNH AN MOTEL cảm ơn quý khách đã dành thời gian đến đây. Chúng mình rất biết ơn và mong sẽ làm quý khách hài lòng.',
            announcement: '',
        },
        rooms: [],
        filter: 'all',
        calc: {
            rooms: 1,
            nights: 1,
            isHoliday: false,
        },
        lightbox: {
            images: [],
            index: 0,
            title: '',
        },
        selectedRoomForModal: null,
    };

    // Helpers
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

    let toastTimer = null;
    function showToast(message) {
        const el = $('toast');
        if (!el) return;
        el.textContent = message;
        el.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-visible'), 3000);
    }

    // -------------------------------------------------------------------------
    // Large Text Accessibility Mode (Persisted in localStorage)
    // -------------------------------------------------------------------------
    function initFontSizeToggle() {
        const btn = $('font-size-toggle');
        const label = $('font-toggle-label');
        if (!btn) return;

        const apply = (isLarge) => {
            document.documentElement.classList.toggle('large-text', isLarge);
            btn.setAttribute('aria-pressed', String(isLarge));
            if (label) label.textContent = isLarge ? 'Cỡ chuẩn' : 'Chữ lớn';
        };

        const saved = localStorage.getItem('binhan_large_text') === '1';
        apply(saved);

        btn.addEventListener('click', () => {
            const next = !document.documentElement.classList.contains('large-text');
            localStorage.setItem('binhan_large_text', next ? '1' : '0');
            apply(next);
            showToast(next ? 'Đã bật chế độ chữ lớn dễ đọc hơn' : 'Đã chuyển về cỡ chữ tiêu chuẩn');
        });
    }

    // -------------------------------------------------------------------------
    // Mobile Menu Drawer
    // -------------------------------------------------------------------------
    function initMobileDrawer() {
        const toggle = $('menu-toggle-btn');
        const drawer = $('mobile-drawer');
        if (!toggle || !drawer) return;

        const closeDrawer = () => {
            drawer.classList.remove('is-open');
            toggle.setAttribute('aria-expanded', 'false');
        };

        toggle.addEventListener('click', () => {
            const open = drawer.classList.toggle('is-open');
            toggle.setAttribute('aria-expanded', String(open));
        });

        drawer.querySelectorAll('a').forEach((link) => {
            link.addEventListener('click', closeDrawer);
        });
    }

    // -------------------------------------------------------------------------
    // Apply Site Settings from API
    // -------------------------------------------------------------------------
    function applySettings(settings) {
        state.settings = { ...state.settings, ...settings };
        const s = state.settings;
        const activePrice = s.isHolidayMode ? s.holidayPrice : s.defaultPrice;

        if ($('header-brand-name')) $('header-brand-name').textContent = s.motelName;
        if ($('header-tagline')) $('header-tagline').textContent = s.tagline;
        if ($('footer-brand-name')) $('footer-brand-name').textContent = s.motelName;
        if ($('hero-title')) $('hero-title').textContent = s.heroTitle || 'Phòng sạch ấm cúng, kì nghỉ thật bình an';
        if ($('hero-image') && s.heroImage) $('hero-image').src = s.heroImage;
        if ($('story-greeting') && s.heroGreeting) $('story-greeting').textContent = `“${s.heroGreeting}”`;
        if ($('story-about') && s.aboutMessage) $('story-about').textContent = s.aboutMessage;
        if ($('contact-address-text') && s.addressText) $('contact-address-text').textContent = s.addressText;

        // Phone, Zalo & Maps links everywhere
        const telHref = `tel:${s.phone}`;
        ['header-call-btn', 'hero-call-btn', 'contact-phone-display', 'contact-call-btn', 'footer-phone-link', 'mbar-call', 'bm-call-btn'].forEach((id) => {
            const el = $(id);
            if (el) el.setAttribute('href', telHref);
        });
        if ($('header-phone-text')) $('header-phone-text').textContent = s.phoneDisplay;
        if ($('hero-phone-text')) $('hero-phone-text').textContent = s.phoneDisplay;
        if ($('contact-phone-display')) $('contact-phone-display').textContent = s.phoneDisplay;
        if ($('footer-phone-link')) $('footer-phone-link').textContent = `Điện thoại: ${s.phoneDisplay}`;
        if ($('bm-call-btn')) $('bm-call-btn').textContent = `📞 Gọi trực tiếp: ${s.phoneDisplay}`;

        ['hero-zalo-link', 'contact-zalo-btn', 'footer-zalo-link', 'mbar-zalo'].forEach((id) => {
            const el = $(id);
            if (el && s.zaloUrl) el.setAttribute('href', s.zaloUrl);
        });
        if ($('footer-zalo-link')) $('footer-zalo-link').textContent = `Zalo: ${s.phoneDisplay}`;

        ['hero-maps-link', 'contact-maps-btn', 'footer-maps-link', 'mbar-maps', 'drawer-maps-link'].forEach((id) => {
            const el = $(id);
            if (el && s.mapsUrl) el.setAttribute('href', s.mapsUrl);
        });

        // Pricing labels
        if ($('hero-price-mode-label')) {
            $('hero-price-mode-label').textContent = s.isHolidayMode
                ? 'Đang áp dụng giá dịp Lễ - Tết'
                : 'Tất cả hạng phòng đồng giá';
        }
        if ($('hero-price-val')) $('hero-price-val').textContent = `${formatVnd(activePrice)} / đêm`;
        if ($('hero-holiday-sub')) {
            $('hero-holiday-sub').innerHTML = s.isHolidayMode
                ? `Ngày thường: ${formatVnd(s.defaultPrice)} / đêm<br>Không phụ phí ẩn`
                : `Lễ - Tết: ${formatVnd(s.holidayPrice)} / đêm<br>Không phụ phí ẩn`;
        }

        if ($('table-default-price')) $('table-default-price').textContent = formatVnd(s.defaultPrice);
        if ($('table-holiday-price')) $('table-holiday-price').textContent = formatVnd(s.holidayPrice);
        if ($('table-holiday-note')) $('table-holiday-note').textContent = s.holidayNote;
        if ($('policy-checkin')) $('policy-checkin').textContent = s.checkInTime;
        if ($('policy-checkout')) $('policy-checkout').textContent = s.checkOutTime;

        // Announcement banner
        const ann = $('announcement-bar');
        if (ann) {
            if (s.announcement && s.announcement.trim() !== '') {
                ann.textContent = s.announcement;
                ann.hidden = false;
            } else if (s.isHolidayMode) {
                ann.textContent = `Thông báo: Hiện đang áp dụng khung giá dịp Lễ - Tết (${formatVnd(s.holidayPrice)}/đêm). Cảm ơn quý khách đã đồng hành cùng Bình An!`;
                ann.hidden = false;
            } else {
                ann.hidden = true;
            }
        }

        // Sync calculator rate mode
        state.calc.isHoliday = Boolean(s.isHolidayMode);
        if ($('rate-regular-btn')) $('rate-regular-btn').textContent = `Ngày thường (${Math.round(s.defaultPrice / 1000)}K)`;
        if ($('rate-holiday-btn')) $('rate-holiday-btn').textContent = `Dịp Lễ - Tết (${Math.round(s.holidayPrice / 1000)}K)`;
        updateCalculatorUI();
    }

    // -------------------------------------------------------------------------
    // Render Rooms & Live Status Summary
    // -------------------------------------------------------------------------
    function getEffectiveRoomPrice(room) {
        if (state.settings.isHolidayMode) {
            return Number(room.holidayPrice || state.settings.holidayPrice || 350000);
        }
        return Number(room.price || state.settings.defaultPrice || 300000);
    }

    function getStatusInfo(room) {
        const count = Number(room.availableCount || 0);
        if (room.status === 'sold_out' || count === 0) {
            return {
                cls: 'status-sold_out',
                label: 'Hết phòng hôm nay',
                isSoldOut: true,
            };
        }
        if (room.status === 'limited' || count === 1) {
            return {
                cls: 'status-limited',
                label: `Sắp hết • Còn ${count} phòng`,
                isSoldOut: false,
            };
        }
        return {
            cls: 'status-available',
            label: `Còn ${count} phòng trống`,
            isSoldOut: false,
        };
    }

    function updateHeroSummary(rooms) {
        const banner = $('hero-live-status');
        if (!banner) return;

        let totalAvail = 0;
        let typesAvail = 0;
        rooms.forEach((r) => {
            const st = getStatusInfo(r);
            if (!st.isSoldOut) {
                typesAvail++;
                totalAvail += Math.max(1, Number(r.availableCount || 1));
            }
        });

        if (totalAvail > 0) {
            banner.classList.remove('is-full');
            banner.textContent = `✓ Hôm nay còn ${totalAvail} phòng trống (${typesAvail} hạng phòng) • Nhận phòng nhanh`;
        } else {
            banner.classList.add('is-full');
            banner.textContent = 'Hôm nay tạm kín phòng • Gọi 0925 448 651 để đặt trước cho ngày mai nhé';
        }
    }

    function populateBookingRoomSelect(rooms) {
        const select = $('bk-room');
        if (!select) return;
        const currentVal = select.value;
        select.innerHTML = '<option value="">Tư vấn phòng trống giúp mình</option>';
        rooms.forEach((room) => {
            const st = getStatusInfo(room);
            const opt = document.createElement('option');
            opt.value = room.id;
            opt.textContent = `${room.name} (${formatVnd(getEffectiveRoomPrice(room))}/đêm${st.isSoldOut ? ' - Hết hôm nay' : ''})`;
            select.appendChild(opt);
        });
        if (currentVal) select.value = currentVal;
    }

    function renderRooms() {
        const grid = $('rooms-grid');
        if (!grid) return;

        const filtered = state.rooms.filter((room) => {
            if (state.filter === 'available') {
                return !getStatusInfo(room).isSoldOut;
            }
            if (state.filter === 'bright') {
                return room.category === 'balcony' || room.category === 'window';
            }
            return true;
        });

        if (filtered.length === 0) {
            grid.innerHTML = `
                <div class="rooms-empty">
                    <p style="font-size:1.1rem; font-weight:700; color:var(--brand); margin:0 0 0.5rem;">Hiện chưa có hạng phòng nào khớp bộ lọc này.</p>
                    <p style="margin:0 0 1rem;">Bạn có thể xem lại tất cả hạng phòng hoặc gọi trực tiếp cho Bình An để kiểm tra lịch phòng trống ngày mai nhé!</p>
                    <button type="button" class="btn btn-outline" id="reset-filter-btn">Xem tất cả hạng phòng</button>
                </div>
            `;
            const resetBtn = $('reset-filter-btn');
            if (resetBtn) {
                resetBtn.addEventListener('click', () => setFilter('all'));
            }
            return;
        }

        grid.innerHTML = filtered.map((room) => {
            const st = getStatusInfo(room);
            const imgs = Array.isArray(room.images) && room.images.length > 0 ? room.images : ['images/intro.jpg'];
            const cover = imgs[0];
            const price = getEffectiveRoomPrice(room);
            const amenities = Array.isArray(room.amenities) ? room.amenities : [];

            return `
                <article class="room-card ${st.isSoldOut ? 'is-sold-out' : ''}" data-room-id="${escapeHtml(room.id)}">
                    <div class="room-photo-wrap" data-action="gallery" data-room-id="${escapeHtml(room.id)}" role="button" tabindex="0" aria-label="Xem ${imgs.length} ảnh của ${escapeHtml(room.name)}">
                        <img src="${escapeHtml(cover)}" alt="${escapeHtml(room.name)} tại Nhà Nghỉ Bình An" loading="lazy" decoding="async">
                        <span class="room-status-badge ${st.cls}">${escapeHtml(st.label)}</span>
                        <span class="room-photo-count">📷 Xem ${imgs.length} ảnh</span>
                    </div>

                    <div class="room-body">
                        <div class="room-top-row">
                            <div>
                                <div class="room-code">Hạng ${escapeHtml(room.code || '')}${room.tag ? ' • ' + escapeHtml(room.tag) : ''}</div>
                                <h3 class="room-name">${escapeHtml(room.name)}</h3>
                            </div>
                            <div class="room-price-box">
                                <div class="room-price-main">${formatVnd(price)}</div>
                                <div class="room-price-unit">/ đêm</div>
                            </div>
                        </div>

                        <div class="room-specs">
                            ${room.bedInfo ? `<span class="spec-chip">🛏️ ${escapeHtml(room.bedInfo)}</span>` : ''}
                            ${room.capacity ? `<span class="spec-chip">👥 ${escapeHtml(room.capacity)}</span>` : ''}
                            ${room.area ? `<span class="spec-chip">📐 ${escapeHtml(room.area)}</span>` : ''}
                        </div>

                        <ul class="room-amenities">
                            ${amenities.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
                        </ul>

                        <div class="room-actions">
                            <button type="button" class="btn btn-outline" data-action="gallery" data-room-id="${escapeHtml(room.id)}">
                                Xem ảnh
                            </button>
                            ${st.isSoldOut
                                ? `<button type="button" class="btn btn-soft" data-action="book" data-room-id="${escapeHtml(room.id)}">
                                       Hỏi lịch phòng trống
                                   </button>`
                                : `<button type="button" class="btn btn-primary" data-action="book" data-room-id="${escapeHtml(room.id)}">
                                       Đặt phòng này
                                   </button>`
                            }
                        </div>
                    </div>
                </article>
            `;
        }).join('');
    }

    function setFilter(filterKey) {
        state.filter = filterKey;
        document.querySelectorAll('.filter-tab').forEach((tab) => {
            const active = tab.dataset.filter === filterKey;
            tab.classList.toggle('is-active', active);
            tab.setAttribute('aria-selected', String(active));
        });
        renderRooms();
    }

    // -------------------------------------------------------------------------
    // Fetch Live Room & Settings Data
    // -------------------------------------------------------------------------
    async function loadSiteData(showFeedback = false) {
        try {
            const res = await fetch(`api/rooms.php?t=${Date.now()}`, { cache: 'no-store' });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const data = await res.json();
            if (!data.ok) throw new Error(data.error || 'Lỗi dữ liệu');

            applySettings(data.settings || {});
            state.rooms = Array.isArray(data.rooms) ? data.rooms : [];
            updateHeroSummary(state.rooms);
            populateBookingRoomSelect(state.rooms);
            renderRooms();
            if (showFeedback) {
                showToast('Đã cập nhật tình trạng phòng trống mới nhất!');
            }
        } catch (err) {
            console.error(err);
            if ($('hero-live-status')) {
                $('hero-live-status').textContent = 'Gọi trực tiếp 0925 448 651 để kiểm tra phòng trống nhanh nhất';
            }
        }
    }

    // -------------------------------------------------------------------------
    // Photo Lightbox Gallery (Swipe + Keyboard + Thumbnails)
    // -------------------------------------------------------------------------
    function openLightbox(roomId, startIndex = 0) {
        const room = state.rooms.find((r) => r.id === roomId);
        if (!room) return;
        const images = Array.isArray(room.images) && room.images.length > 0 ? room.images : ['images/intro.jpg'];

        state.lightbox = {
            images,
            index: Math.max(0, Math.min(startIndex, images.length - 1)),
            title: room.name,
        };

        renderLightboxFrame();
        const modal = $('lightbox-modal');
        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        $('lb-close')?.focus();
    }

    function renderLightboxFrame() {
        const { images, index, title } = state.lightbox;
        $('lb-title').textContent = title;
        $('lb-counter').textContent = `${index + 1} / ${images.length}`;
        const imgEl = $('lb-img');
        imgEl.src = images[index];
        imgEl.alt = `${title} — Ảnh ${index + 1}`;

        const showNav = images.length > 1;
        $('lb-prev').style.display = showNav ? 'grid' : 'none';
        $('lb-next').style.display = showNav ? 'grid' : 'none';

        const thumbs = $('lb-thumbs');
        thumbs.innerHTML = images.map((src, i) => `
            <button type="button" class="lightbox-thumb ${i === index ? 'is-active' : ''}" data-thumb-idx="${i}" aria-label="Xem ảnh ${i + 1}">
                <img src="${escapeHtml(src)}" alt="">
            </button>
        `).join('');
    }

    function stepLightbox(delta) {
        const len = state.lightbox.images.length;
        if (len <= 1) return;
        state.lightbox.index = (state.lightbox.index + delta + len) % len;
        renderLightboxFrame();
    }

    function closeLightbox() {
        const modal = $('lightbox-modal');
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    function initLightboxEvents() {
        $('lb-close')?.addEventListener('click', closeLightbox);
        $('lb-prev')?.addEventListener('click', () => stepLightbox(-1));
        $('lb-next')?.addEventListener('click', () => stepLightbox(1));

        $('lb-thumbs')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.lightbox-thumb');
            if (!btn) return;
            state.lightbox.index = Number(btn.dataset.thumbIdx || 0);
            renderLightboxFrame();
        });

        $('lightbox-modal')?.addEventListener('click', (e) => {
            if (e.target === $('lightbox-modal')) closeLightbox();
        });

        // Touch swipe support on mobile
        let touchStartX = 0;
        const stage = $('lb-stage');
        stage?.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].clientX;
        }, { passive: true });
        stage?.addEventListener('touchend', (e) => {
            const diff = e.changedTouches[0].clientX - touchStartX;
            if (Math.abs(diff) > 40) {
                stepLightbox(diff < 0 ? 1 : -1);
            }
        }, { passive: true });
    }

    // -------------------------------------------------------------------------
    // Quick Booking Modal
    // -------------------------------------------------------------------------
    function openBookingModal(roomId) {
        const room = state.rooms.find((r) => r.id === roomId) || null;
        state.selectedRoomForModal = room;

        const st = room ? getStatusInfo(room) : { isSoldOut: false };
        const price = room ? getEffectiveRoomPrice(room) : (state.settings.isHolidayMode ? state.settings.holidayPrice : state.settings.defaultPrice);

        $('bm-title').textContent = room
            ? (st.isSoldOut ? `Hỏi lịch trống: ${room.name}` : `Đặt ${room.name}`)
            : 'Đặt phòng nhanh tại Bình An';

        $('bm-subtitle').textContent = room
            ? (st.isSoldOut
                ? 'Hôm nay hạng phòng này tạm hết, nhưng bạn có thể hỏi lịch cho ngày mai hoặc chọn hạng phòng khác còn trống nhé!'
                : `Giá hiện tại ${formatVnd(price)}/đêm. Chọn cách thuận tiện nhất với bạn bên dưới:`)
            : 'Chọn cách thuận tiện nhất với bạn để đặt phòng nhanh nhé!';

        const sampleMsg = room
            ? (st.isSoldOut
                ? `Chào Nhà Nghỉ Bình An, mình muốn hỏi lịch trống của ${room.name} cho ngày tới nhé.`
                : `Chào Nhà Nghỉ Bình An, mình muốn đặt ${room.name} (${formatVnd(price)}/đêm). Cho mình xin giữ phòng nhé!`)
            : `Chào Nhà Nghỉ Bình An, mình muốn đặt ${state.calc.rooms} phòng ở ${state.calc.nights} đêm. Cho mình hỏi tình trạng phòng trống nhé!`;

        $('bm-msg-preview').textContent = sampleMsg;

        const modal = $('booking-modal');
        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeBookingModal() {
        const modal = $('booking-modal');
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    function initBookingModalEvents() {
        $('bm-close')?.addEventListener('click', closeBookingModal);
        $('booking-modal')?.addEventListener('click', (e) => {
            if (e.target === $('booking-modal')) closeBookingModal();
        });

        $('bm-zalo-btn')?.addEventListener('click', async () => {
            const text = $('bm-msg-preview')?.textContent || '';
            try {
                if (navigator.clipboard && text) {
                    await navigator.clipboard.writeText(text);
                    showToast('Đã sao chép tin nhắn mẫu! Bạn chỉ cần dán vào Zalo.');
                }
            } catch (_) {
                // Ignore clipboard errors on restricted browsers
            }
            window.open(state.settings.zaloUrl || 'https://zalo.me/0925448651', '_blank', 'noopener');
        });

        $('bm-form-btn')?.addEventListener('click', () => {
            const room = state.selectedRoomForModal;
            closeBookingModal();
            if (room && $('bk-room')) {
                $('bk-room').value = room.id;
            }
            const target = $('lien-he');
            target?.scrollIntoView({ behavior: 'smooth' });
            setTimeout(() => $('bk-name')?.focus(), 450);
        });
    }

    // -------------------------------------------------------------------------
    // Interactive Quick Stay Cost Calculator
    // -------------------------------------------------------------------------
    function updateCalculatorUI() {
        const { rooms, nights, isHoliday } = state.calc;
        const unitPrice = isHoliday ? state.settings.holidayPrice : state.settings.defaultPrice;
        const total = rooms * nights * unitPrice;

        if ($('calc-rooms-val')) $('calc-rooms-val').textContent = String(rooms);
        if ($('calc-nights-val')) $('calc-nights-val').textContent = String(nights);
        if ($('calc-breakdown')) $('calc-breakdown').textContent = `${rooms} phòng × ${nights} đêm × ${formatVnd(unitPrice)}`;
        if ($('calc-total')) $('calc-total').textContent = formatVnd(total);

        $('rate-regular-btn')?.classList.toggle('is-selected', !isHoliday);
        $('rate-holiday-btn')?.classList.toggle('is-selected', isHoliday);
    }

    function initCalculator() {
        $('calc-rooms-minus')?.addEventListener('click', () => {
            state.calc.rooms = Math.max(1, state.calc.rooms - 1);
            updateCalculatorUI();
        });
        $('calc-rooms-plus')?.addEventListener('click', () => {
            state.calc.rooms = Math.min(10, state.calc.rooms + 1);
            updateCalculatorUI();
        });
        $('calc-nights-minus')?.addEventListener('click', () => {
            state.calc.nights = Math.max(1, state.calc.nights - 1);
            updateCalculatorUI();
        });
        $('calc-nights-plus')?.addEventListener('click', () => {
            state.calc.nights = Math.min(30, state.calc.nights + 1);
            updateCalculatorUI();
        });
        $('rate-regular-btn')?.addEventListener('click', () => {
            state.calc.isHoliday = false;
            updateCalculatorUI();
        });
        $('rate-holiday-btn')?.addEventListener('click', () => {
            state.calc.isHoliday = true;
            updateCalculatorUI();
        });
        $('calc-book-btn')?.addEventListener('click', () => {
            if ($('bk-nights')) {
                $('bk-nights').value = String(Math.min(5, state.calc.nights));
            }
            openBookingModal(null);
        });
        updateCalculatorUI();
    }

    // -------------------------------------------------------------------------
    // Simple 1-Minute Callback / Booking Form Submission
    // -------------------------------------------------------------------------
    function initBookingForm() {
        const form = $('booking-form');
        const feedback = $('bk-feedback');
        const submitBtn = $('bk-submit-btn');
        if (!form) return;

        // Default check-in date to today
        const dateInput = $('bk-date');
        if (dateInput && !dateInput.value) {
            const today = new Date();
            const iso = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
            dateInput.value = iso;
            dateInput.min = iso;
        }

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            feedback.hidden = true;

            const guestName = $('bk-name').value.trim();
            const phone = $('bk-phone').value.trim();
            const roomId = $('bk-room').value;
            const checkInDate = $('bk-date').value;
            const nights = Number($('bk-nights').value || 1);
            const guests = Number($('bk-guests').value || 2);
            const note = $('bk-note').value.trim();

            if (guestName.length < 2) {
                feedback.textContent = 'Bạn vui lòng nhập tên để Bình An tiện xưng hô nhé.';
                feedback.className = 'form-feedback is-error';
                feedback.hidden = false;
                $('bk-name').focus();
                return;
            }

            const digits = phone.replace(/\D/g, '');
            if (digits.length < 9 || digits.length > 13) {
                feedback.textContent = 'Số điện thoại chưa đúng (cần 9–12 chữ số). Bạn kiểm tra lại giúp Bình An nhé.';
                feedback.className = 'form-feedback is-error';
                feedback.hidden = false;
                $('bk-phone').focus();
                return;
            }

            submitBtn.disabled = true;
            submitBtn.textContent = 'Đang gửi yêu cầu...';

            try {
                const res = await fetch('api/bookings.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ guestName, phone, roomId, checkInDate, nights, guests, note }),
                });
                const data = await res.json();
                if (!res.ok || !data.ok) {
                    throw new Error(data.error || 'Gửi yêu cầu không thành công.');
                }

                feedback.textContent = '✓ ' + data.message;
                feedback.className = 'form-feedback is-success';
                feedback.hidden = false;
                form.reset();
                if (dateInput) dateInput.value = dateInput.min;
                showToast('Đã gửi yêu cầu giữ phòng thành công!');
            } catch (err) {
                feedback.textContent = err.message || 'Có lỗi kết nối, bạn gọi trực tiếp 0925 448 651 giúp Bình An nhé.';
                feedback.className = 'form-feedback is-error';
                feedback.hidden = false;
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Gửi yêu cầu giữ phòng ngay';
            }
        });
    }

    // -------------------------------------------------------------------------
    // Room Card Click Delegation & Global Keyboard Shortcuts
    // -------------------------------------------------------------------------
    function initGlobalEvents() {
        const grid = $('rooms-grid');
        grid?.addEventListener('click', (e) => {
            const target = e.target.closest('[data-action]');
            if (!target) return;
            const action = target.dataset.action;
            const roomId = target.dataset.roomId;
            if (action === 'gallery') {
                openLightbox(roomId, 0);
            } else if (action === 'book') {
                openBookingModal(roomId);
            }
        });

        grid?.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            const target = e.target.closest('.room-photo-wrap[data-action="gallery"]');
            if (!target) return;
            e.preventDefault();
            openLightbox(target.dataset.roomId, 0);
        });

        document.querySelectorAll('.filter-tab').forEach((tab) => {
            tab.addEventListener('click', () => setFilter(tab.dataset.filter));
        });

        $('refresh-rooms-btn')?.addEventListener('click', () => loadSiteData(true));

        $('copy-phone-btn')?.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(state.settings.phone);
                showToast(`Đã sao chép số ${state.settings.phoneDisplay}`);
            } catch (_) {
                showToast(`Số điện thoại: ${state.settings.phoneDisplay}`);
            }
        });

        document.addEventListener('keydown', (e) => {
            if ($('lightbox-modal')?.classList.contains('is-open')) {
                if (e.key === 'Escape') closeLightbox();
                if (e.key === 'ArrowLeft') stepLightbox(-1);
                if (e.key === 'ArrowRight') stepLightbox(1);
            } else if ($('booking-modal')?.classList.contains('is-open') && e.key === 'Escape') {
                closeBookingModal();
            }
        });

        if ($('footer-year')) {
            $('footer-year').textContent = String(new Date().getFullYear());
        }
    }

    // Boot
    document.addEventListener('DOMContentLoaded', () => {
        initFontSizeToggle();
        initMobileDrawer();
        initLightboxEvents();
        initBookingModalEvents();
        initCalculator();
        initBookingForm();
        initGlobalEvents();
        loadSiteData(false);
    });
})();
