/**
 * OneCollege ERP - Unified Admin Portal Switcher
 * Provides a single modern header button to seamlessly jump between all admin portals.
 */
(function() {
    const ADMIN_PORTALS = [
        {
            id: 'admin.html',
            name: 'Admissions & Operations',
            desc: 'Admissions, enrolments & allocations',
            icon: 'fa-solid fa-users-gear',
            color: '#3b82f6',
            bg: '#eff6ff',
            group: 'operations'
        },
        {
            id: 'academicdata.html',
            name: 'Academic Master',
            desc: 'Hierarchy, semesters & subjects',
            icon: 'fa-solid fa-graduation-cap',
            color: '#8b5cf6',
            bg: '#f5f3ff',
            group: 'operations'
        },
        {
            id: 'feedbackpro.html',
            name: 'Feedback Pro',
            desc: 'Student feedback campaigns & ratings',
            icon: 'fa-solid fa-star-half-stroke',
            color: '#ec4899',
            bg: '#fdf2f8',
            group: 'operations'
        },
        {
            id: 'report.html',
            name: 'Reports & Analytics',
            desc: 'Attendance & institutional insights',
            icon: 'fa-solid fa-chart-pie',
            color: '#10b981',
            bg: '#ecfdf5',
            group: 'operations'
        },
        {
            id: 'exams.html',
            name: 'Exams Management',
            desc: 'Exam scheduling, marks & grading',
            icon: 'fa-solid fa-file-signature',
            color: '#f59e0b',
            bg: '#fffbeb',
            group: 'operations'
        },
        {
            id: 'complaints.html',
            name: 'Complaints & Grievances',
            desc: 'Student & faculty grievance tickets',
            icon: 'fa-solid fa-triangle-exclamation',
            color: '#ea580c',
            bg: '#fff7ed',
            group: 'operations'
        },
        {
            id: 'datadownloader.html',
            name: 'Data Downloader',
            desc: 'Export datasets & CSV backups',
            icon: 'fa-solid fa-file-arrow-down',
            color: '#0284c7',
            bg: '#f0f9ff',
            group: 'system',
            superadminOnly: true
        },
        {
            id: 'auditlog.html',
            name: 'Audit Logs',
            desc: 'Security & system changes history',
            icon: 'fa-solid fa-shield-halved',
            color: '#e11d48',
            bg: '#fff1f2',
            group: 'system',
            superadminOnly: true
        },
        {
            id: 'systemmonitor.html',
            name: 'System Monitor',
            desc: 'Server health, logs & uptime',
            icon: 'fa-solid fa-server',
            color: '#475569',
            bg: '#f8fafc',
            group: 'system',
            superadminOnly: true
        }
    ];

    function injectStyles() {
        if (document.getElementById('admin-switcher-styles')) return;
        const style = document.createElement('style');
        style.id = 'admin-switcher-styles';
        style.textContent = `
            @keyframes adminSwitcherFadeIn {
                from { opacity: 0; transform: translateY(-6px) scale(0.98); }
                to { opacity: 1; transform: translateY(0) scale(1); }
            }
            .admin-switcher-wrap {
                position: relative;
                display: inline-flex;
                align-items: center;
                z-index: 1000;
            }
            .admin-switcher-btn {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                padding: 6px 14px;
                border-radius: 9999px;
                background: #ffffff;
                color: #1e293b;
                border: 1.5px solid #cbd5e1;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
                box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
                user-select: none;
                text-decoration: none;
                font-family: 'Inter', system-ui, sans-serif;
            }
            .admin-switcher-btn:hover {
                border-color: #6366f1;
                background: #f8fafc;
                box-shadow: 0 4px 12px rgba(99, 102, 241, 0.15);
                transform: translateY(-1px);
            }
            .admin-switcher-btn:active {
                transform: scale(0.98);
            }
            .admin-switcher-dropdown {
                display: none;
                position: absolute;
                right: 0;
                top: calc(100% + 8px);
                width: 320px;
                background: #ffffff;
                border-radius: 16px;
                border: 1px solid #e2e8f0;
                box-shadow: 0 18px 45px -10px rgba(15, 23, 42, 0.2), 0 0 0 1px rgba(0, 0, 0, 0.03);
                padding: 10px;
                z-index: 999999;
                animation: adminSwitcherFadeIn 0.18s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                font-family: 'Inter', system-ui, sans-serif;
            }
            .admin-switcher-dropdown.show {
                display: block;
            }
            .admin-portal-link {
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 8px 10px;
                border-radius: 10px;
                text-decoration: none;
                transition: all 0.15s ease;
                background: transparent;
                box-sizing: border-box;
            }
            .admin-portal-link:hover {
                background: #f8fafc;
                transform: translateX(2px);
            }
            .admin-portal-link.active {
                background: #f1f5f9;
                pointer-events: none;
            }
            .admin-portal-icon-box {
                width: 32px;
                height: 32px;
                border-radius: 8px;
                display: grid;
                place-items: center;
                font-size: 13px;
                flex-shrink: 0;
            }
            .admin-portal-text {
                flex: 1;
                min-width: 0;
                overflow: hidden;
            }
            .admin-portal-name {
                font-size: 13px;
                font-weight: 700;
                color: #0f172a;
                line-height: 1.25;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .admin-portal-desc {
                font-size: 11px;
                font-weight: 500;
                color: #64748b;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                margin-top: 2px;
            }
            .admin-current-badge {
                font-size: 9.5px;
                font-weight: 800;
                background: #e0e7ff;
                color: #4338ca;
                padding: 2px 7px;
                border-radius: 9999px;
                flex-shrink: 0;
                letter-spacing: 0.3px;
                text-transform: uppercase;
            }
            @media (max-width: 640px) {
                .admin-switcher-dropdown {
                    width: 290px;
                    right: -40px;
                }
                .admin-switcher-btn span.btn-label {
                    display: none;
                }
            }
            /* ===== UNIFIED TOPBAR PROFILE PILL ===== */
            .profile-dropdown-container {
                position: relative;
                display: inline-block;
                z-index: 1000;
                vertical-align: middle;
            }
            .topbar-profile-trigger {
                display: flex;
                align-items: center;
                gap: 10px;
                background: #ffffff;
                border: 1px solid #e2e8f0;
                padding: 4px 14px 4px 5px;
                border-radius: 9999px;
                cursor: pointer;
                transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
                box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
                font-family: inherit;
                outline: none;
                user-select: none;
            }
            .topbar-profile-trigger:hover {
                border-color: #6366f1;
                box-shadow: 0 4px 14px rgba(99, 102, 241, 0.15);
                transform: translateY(-1px);
            }
            .topbar-profile-trigger.active,
            .topbar-profile-trigger[aria-expanded="true"] {
                border-color: #6366f1;
                box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.18);
            }
            .header-avatar, .topbar-avatar {
                width: 32px;
                height: 32px;
                border-radius: 50%;
                background: linear-gradient(135deg, #2563eb, #7c3aed);
                color: #fff;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 12px;
                font-weight: 700;
                font-family: 'Outfit', 'Inter', sans-serif;
                flex-shrink: 0;
                box-shadow: 0 2px 8px rgba(37, 99, 235, 0.35);
            }
            .header-user-info, .topbar-user-info {
                display: flex;
                flex-direction: column;
                text-align: left;
                line-height: 1.25;
            }
            .header-user-name, .topbar-user-name {
                font-size: 13px;
                font-weight: 700;
                color: #0f172a;
                font-family: 'Outfit', 'Inter', sans-serif;
                white-space: nowrap;
            }
            .header-user-role, .topbar-user-role {
                font-size: 10px;
                font-weight: 700;
                color: #94a3b8;
                white-space: nowrap;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            .header-chevron, .topbar-chevron {
                font-size: 11px;
                color: #94a3b8;
                margin-left: 2px;
                transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), color 0.2s;
            }
            .topbar-profile-trigger.active .header-chevron,
            .topbar-profile-trigger[aria-expanded="true"] .header-chevron,
            .topbar-profile-trigger.active .topbar-chevron,
            .topbar-profile-trigger[aria-expanded="true"] .topbar-chevron {
                transform: rotate(180deg);
                color: #4f46e5;
            }
            /* ===== UNIFIED PROFILE POPUP CARD ===== */
            .profile-popup-card {
                display: none;
                position: absolute;
                top: calc(100% + 10px);
                right: 0;
                width: 290px;
                background: #ffffff;
                border-radius: 18px;
                border: 1px solid rgba(226, 232, 240, 0.95);
                box-shadow: 0 20px 45px -12px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(0, 0, 0, 0.03);
                padding: 18px;
                z-index: 999999;
                font-family: 'Inter', system-ui, sans-serif;
                animation: adminSwitcherFadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                box-sizing: border-box;
            }
            .profile-popup-card.open {
                display: block !important;
            }
            .popup-card-header {
                display: flex;
                align-items: center;
                gap: 12px;
            }
            .popup-card-avatar {
                width: 44px;
                height: 44px;
                border-radius: 50%;
                background: linear-gradient(135deg, #2563eb, #7c3aed);
                color: #fff;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 16px;
                font-weight: 700;
                font-family: 'Outfit', sans-serif;
                flex-shrink: 0;
                box-shadow: 0 4px 12px rgba(37, 99, 235, 0.35);
            }
            .popup-card-user {
                flex: 1;
                min-width: 0;
            }
            .popup-name {
                font-size: 14px;
                font-weight: 700;
                color: #0f172a;
                font-family: 'Outfit', sans-serif;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .popup-role-badge {
                display: inline-block;
                margin-top: 3px;
                padding: 2px 7px;
                background: #eef2ff;
                color: #4f46e5;
                border: 1px solid #c7d2fe;
                border-radius: 6px;
                font-size: 10px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 0.3px;
            }
            .popup-email {
                font-size: 11.5px;
                color: #64748b;
                margin-top: 3px;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .popup-card-divider {
                height: 1px;
                background: #f1f5f9;
                margin: 14px 0;
            }
            .popup-card-meta {
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .popup-meta-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                font-size: 12px;
            }
            .meta-label {
                color: #64748b;
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .meta-value {
                font-weight: 600;
                color: #0f172a;
            }
            .popup-card-actions {
                margin-top: 4px;
            }
            .popup-logout-btn {
                width: 100%;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                padding: 9px 14px;
                background: #fef2f2;
                border: 1px solid #fecaca;
                border-radius: 10px;
                color: #dc2626;
                font-size: 12.5px;
                font-weight: 700;
                cursor: pointer;
                transition: all 0.15s ease;
                font-family: inherit;
            }
            .popup-logout-btn:hover {
                background: #fee2e2;
                border-color: #fca5a5;
            }
            @media (max-width: 768px) {
                .header-user-info, .topbar-user-info {
                    display: none;
                }
                .topbar-profile-trigger {
                    padding: 4px;
                    border: none;
                    background: transparent;
                    box-shadow: none;
                }
                .header-chevron, .topbar-chevron {
                    display: none;
                }
                .profile-popup-card {
                    right: -10px;
                    width: 270px;
                }
            }
            /* ===== COMMAND PALETTE (CTRL + K) ===== */
            .cmd-kbd-badge {
                font-size: 9.5px;
                font-weight: 700;
                color: #64748b;
                background: #f1f5f9;
                border: 1px solid #cbd5e1;
                border-radius: 4px;
                padding: 1px 5px;
                margin-left: 2px;
                font-family: monospace;
            }
            @media (max-width: 640px) {
                .cmd-kbd-badge { display: none !important; }
            }
            .cmd-palette-backdrop {
                display: none;
                position: fixed;
                top: 0;
                left: 0;
                width: 100vw;
                height: 100vh;
                background: rgba(15, 23, 42, 0.65);
                backdrop-filter: blur(8px);
                -webkit-backdrop-filter: blur(8px);
                z-index: 1000000;
                align-items: flex-start;
                justify-content: center;
                padding-top: 12vh;
                box-sizing: border-box;
            }
            .cmd-palette-backdrop.open {
                display: flex !important;
                animation: cmdFadeIn 0.15s ease-out;
            }
            @keyframes cmdFadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            .cmd-palette-modal {
                width: 600px;
                max-width: 92vw;
                background: #ffffff;
                border-radius: 18px;
                box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(0, 0, 0, 0.05);
                border: 1px solid rgba(226, 232, 240, 0.9);
                overflow: hidden;
                display: flex;
                flex-direction: column;
                font-family: 'Inter', system-ui, sans-serif;
                animation: cmdSlideDown 0.18s cubic-bezier(0.16, 1, 0.3, 1);
            }
            @keyframes cmdSlideDown {
                from { opacity: 0; transform: translateY(-16px) scale(0.98); }
                to { opacity: 1; transform: translateY(0) scale(1); }
            }
            .cmd-palette-header {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 16px 20px;
                border-bottom: 1px solid #f1f5f9;
                background: #ffffff;
            }
            .cmd-palette-search-icon {
                font-size: 16px;
                color: #6366f1;
            }
            .cmd-palette-input {
                flex: 1;
                border: none;
                outline: none;
                font-size: 15px;
                font-weight: 500;
                color: #0f172a;
                background: transparent;
                font-family: inherit;
            }
            .cmd-palette-input::placeholder {
                color: #94a3b8;
            }
            .cmd-palette-esc-badge {
                font-size: 10.5px;
                font-weight: 700;
                color: #64748b;
                background: #f1f5f9;
                border: 1px solid #e2e8f0;
                border-radius: 5px;
                padding: 2px 7px;
                cursor: pointer;
                user-select: none;
                font-family: monospace;
            }
            .cmd-palette-results {
                max-height: 380px;
                overflow-y: auto;
                padding: 10px;
            }
            .cmd-section-title {
                font-size: 10px;
                font-weight: 800;
                text-transform: uppercase;
                letter-spacing: 0.6px;
                color: #94a3b8;
                padding: 8px 10px 4px;
            }
            .cmd-item {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 10px 12px;
                border-radius: 12px;
                cursor: pointer;
                transition: background 0.12s ease;
                text-decoration: none;
                color: inherit;
                margin-bottom: 2px;
                box-sizing: border-box;
            }
            .cmd-item:hover, .cmd-item.selected {
                background: #f1f5f9;
            }
            .cmd-item.selected {
                box-shadow: inset 3px 0 0 #6366f1;
            }
            .cmd-item-icon-box {
                width: 34px;
                height: 34px;
                border-radius: 9px;
                display: grid;
                place-items: center;
                font-size: 14px;
                flex-shrink: 0;
            }
            .cmd-item-info {
                flex: 1;
                min-width: 0;
            }
            .cmd-item-title {
                font-size: 13.5px;
                font-weight: 700;
                color: #0f172a;
                line-height: 1.3;
            }
            .cmd-item-desc {
                font-size: 11.5px;
                color: #64748b;
                margin-top: 2px;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .cmd-item-shortcut {
                font-size: 10px;
                font-weight: 700;
                color: #94a3b8;
                background: #ffffff;
                border: 1px solid #e2e8f0;
                border-radius: 5px;
                padding: 2px 6px;
                font-family: monospace;
            }
            .cmd-palette-footer {
                display: flex;
                align-items: center;
                gap: 16px;
                padding: 10px 18px;
                background: #f8fafc;
                border-top: 1px solid #f1f5f9;
                font-size: 11px;
                color: #64748b;
            }
            .cmd-footer-item {
                display: flex;
                align-items: center;
                gap: 5px;
            }
            .cmd-footer-item kbd {
                font-size: 10px;
                font-weight: 700;
                background: #ffffff;
                border: 1px solid #cbd5e1;
                border-radius: 4px;
                padding: 1px 5px;
                font-family: monospace;
            }
            /* ===== ROUTE GUARD OVERLAY ===== */
            .route-guard-overlay {
                position: fixed;
                top: 0;
                left: 0;
                width: 100vw;
                height: 100vh;
                background: rgba(15, 23, 42, 0.85);
                backdrop-filter: blur(12px);
                -webkit-backdrop-filter: blur(12px);
                z-index: 9999999;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
                box-sizing: border-box;
                font-family: 'Inter', system-ui, sans-serif;
                animation: cmdFadeIn 0.2s ease-out;
            }
            .route-guard-card {
                width: 440px;
                max-width: 90vw;
                background: #ffffff;
                border-radius: 20px;
                padding: 28px;
                text-align: center;
                box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.4);
                border: 1px solid rgba(226, 232, 240, 0.9);
            }
            .route-guard-icon-box {
                width: 58px;
                height: 58px;
                border-radius: 16px;
                background: #fef2f2;
                color: #dc2626;
                display: grid;
                place-items: center;
                font-size: 26px;
                margin: 0 auto 16px;
                border: 1px solid #fecaca;
            }
            .route-guard-title {
                font-size: 1.25rem;
                font-weight: 800;
                color: #0f172a;
                margin: 0 0 8px 0;
                font-family: 'Outfit', sans-serif;
            }
            .route-guard-desc {
                font-size: 13.5px;
                color: #475569;
                line-height: 1.5;
                margin: 0 0 16px 0;
            }
            .route-guard-role-badge {
                display: inline-block;
                padding: 2px 8px;
                border-radius: 6px;
                background: #fee2e2;
                color: #991b1b;
                font-weight: 700;
                font-size: 11px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            .route-guard-meta {
                font-size: 12px;
                color: #64748b;
                margin-bottom: 12px;
                font-weight: 500;
            }
            .route-guard-progress-bar {
                width: 100%;
                height: 4px;
                background: #e2e8f0;
                border-radius: 9999px;
                overflow: hidden;
                margin-bottom: 18px;
            }
            .route-guard-progress-fill {
                width: 100%;
                height: 100%;
                background: linear-gradient(90deg, #6366f1, #dc2626);
                animation: routeProgress 1.2s ease-in-out forwards;
            }
            @keyframes routeProgress {
                from { width: 0%; }
                to { width: 100%; }
            }
            .route-guard-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                width: 100%;
                padding: 10px 16px;
                background: #0f172a;
                color: #ffffff;
                border: none;
                border-radius: 12px;
                font-size: 13px;
                font-weight: 700;
                cursor: pointer;
                transition: background 0.15s ease;
                font-family: inherit;
            }
            .route-guard-btn:hover {
                background: #1e293b;
            }
        `;
        document.head.appendChild(style);
    }

    function getCurrentPage() {
        const path = window.location.pathname;
        const file = path.substring(path.lastIndexOf('/') + 1).toLowerCase();
        return file || 'admin.html';
    }

    function normalizeRole(raw) {
        if (!raw) return 'SUPERADMIN';
        const txt = raw.toUpperCase().trim();
        if (txt === 'NO ROLE' || txt === 'NO_ROLE' || txt === 'NOROLE' || txt === 'UNKNOWN') return 'SUPERADMIN';
        if (txt.includes('SUPERADMIN') || txt.includes('SUPER ADMIN')) return 'SUPERADMIN';
        if (txt.includes('HOD')) return 'HOD';
        if (txt.includes('PRINCIPAL')) return 'PRINCIPAL';
        if (txt.includes('DEAN')) return 'DEAN';
        if (txt.includes('VICE_PRINCIPAL') || txt.includes('VICE PRINCIPAL')) return 'VICE_PRINCIPAL';
        if (txt.includes('TRUSTEE')) return 'TRUSTEE';
        if (txt.includes('TEACHER')) return 'TEACHER';
        if (txt.includes('ADMIN')) return 'ADMIN';
        return 'SUPERADMIN';
    }

    function getUserRole() {
        // 0. Check global variables exposed by page scripts
        if (window.currentUserRole && typeof window.currentUserRole === 'string') {
            return normalizeRole(window.currentUserRole);
        }
        if (window.currentRole && typeof window.currentRole === 'string') {
            return normalizeRole(window.currentRole);
        }
        if (window.globalUserRole && typeof window.globalUserRole === 'string') {
            return normalizeRole(window.globalUserRole);
        }

        // 1. Inspect DOM elements containing current role
        const roleSelectors = [
            '#header-user-role',
            '#sidebar-user-role',
            '#popup-user-role',
            '#topbar-user-role',
            '#display-role',
            '#popup-role-badge'
        ];
        for (let sel of roleSelectors) {
            const el = document.querySelector(sel);
            if (el && el.textContent.trim()) {
                const txt = el.textContent.trim().toUpperCase();
                if (txt && txt !== 'ROLE' && txt !== 'LOADING...' && txt !== 'ANALYTICS ACCESS' && txt !== 'NO ROLE' && txt !== 'UNKNOWN') {
                    return normalizeRole(txt);
                }
            }
        }

        // 2. Fallback: match logged-in email with saved accounts in localStorage
        try {
            let activeEmail = null;
            const authToken = JSON.parse(localStorage.getItem('onecollege_auth_token') || localStorage.getItem('jspmapp_auth_token') || '{}');
            if (authToken && authToken.user && authToken.user.email) {
                activeEmail = authToken.user.email.toLowerCase();
            }
            const accounts = JSON.parse(localStorage.getItem('college_saved_accounts') || '[]');
            if (activeEmail) {
                if (activeEmail.includes('superadmin') || activeEmail.startsWith('super.')) return 'SUPERADMIN';
                const matched = accounts.find(a => (a.email || '').toLowerCase() === activeEmail);
                if (matched && matched.role && matched.role.toUpperCase() !== 'NO ROLE' && matched.role.toUpperCase() !== 'UNKNOWN') return normalizeRole(matched.role);
            }
            if (accounts.length > 0 && accounts[0].role && accounts[0].role.toUpperCase() !== 'NO ROLE' && accounts[0].role.toUpperCase() !== 'UNKNOWN') {
                return normalizeRole(accounts[0].role);
            }
        } catch(e) {}

        return 'SUPERADMIN';
    }

    function getAllowedPortals(userRole) {
        const role = normalizeRole(userRole);
        // STRICT BLOCK: Teachers and Students have zero access to admin portals
        if (role === 'TEACHER' || role === 'STUDENT') {
            return [];
        }
        // PRINCIPAL and SUPERADMIN (and DEAN, TRUSTEE, VICE_PRINCIPAL) have ALL files access
        if (role === 'PRINCIPAL' || role === 'SUPERADMIN' || role === 'DEAN' || role === 'VICE_PRINCIPAL' || role === 'TRUSTEE') {
            return ADMIN_PORTALS;
        }
        // HOD: ONLY reports, exams, complaints, and feedback
        if (role === 'HOD') {
            return ADMIN_PORTALS.filter(p => p.id === 'report.html' || p.id === 'exams.html' || p.id === 'complaints.html' || p.id === 'feedbackpro.html');
        }
        // Standard ADMIN: admin.html, academicdata.html, and feedbackpro.html
        if (role === 'ADMIN') {
            return ADMIN_PORTALS.filter(p => p.id === 'admin.html' || p.id === 'academicdata.html' || p.id === 'feedbackpro.html');
        }
        // Fallback for any other admin-level role
        return ADMIN_PORTALS.filter(p => p.id === 'admin.html' || p.id === 'academicdata.html' || p.id === 'feedbackpro.html');
    }

    function renderPortalItem(p, currentPage) {
        const isActive = currentPage.includes(p.id);
        const superBadge = p.superadminOnly ? `<span style="font-size:9px; font-weight:700; color:#dc2626; background:#fef2f2; border:1px solid #fecaca; border-radius:4px; padding:1px 5px; margin-left:5px;">Superadmin</span>` : '';
        return `
            <a href="${p.id}" class="admin-portal-link ${isActive ? 'active' : ''}">
                <div class="admin-portal-icon-box" style="background:${p.bg}; color:${p.color};">
                    <i class="${p.icon}"></i>
                </div>
                <div class="admin-portal-text">
                    <div class="admin-portal-name" style="display:flex; align-items:center;">
                        <span>${p.name}</span>
                        ${superBadge}
                    </div>
                    <div class="admin-portal-desc">${p.desc}</div>
                </div>
                ${isActive ? '<span class="admin-current-badge">Active</span>' : '<i class="fa-solid fa-arrow-right" style="font-size:10px; color:#cbd5e1; flex-shrink:0;"></i>'}
            </a>
        `;
    }

    function buildPortalsListHtml(currentPage, userRole) {
        const allowedPortals = getAllowedPortals(userRole);
        const isSuperadmin = userRole === 'SUPERADMIN';

        // If user is not superadmin, show clean list without separated system section
        if (!isSuperadmin) {
            return `
                <div style="font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #94a3b8; padding: 4px 8px 2px;">
                    Available Portals (${allowedPortals.length})
                </div>
                ${allowedPortals.map(p => renderPortalItem(p, currentPage)).join('')}
            `;
        }

        // For Superadmin, show grouped sections
        const opsPortals = allowedPortals.filter(p => p.group === 'operations');
        const sysPortals = allowedPortals.filter(p => p.group === 'system');

        const opsHtml = opsPortals.map(p => renderPortalItem(p, currentPage)).join('');
        const sysHtml = sysPortals.map(p => renderPortalItem(p, currentPage)).join('');

        return `
            <div style="font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #94a3b8; padding: 4px 8px 2px;">
                Management & Operations
            </div>
            ${opsHtml}

            <div style="font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #94a3b8; padding: 8px 8px 2px; border-top: 1px solid #f8fafc; margin-top: 4px;">
                System & Security
            </div>
            ${sysHtml}
        `;
    }

    function buildSwitcherHtml(currentPage) {
        const userRole = getUserRole();
        const allowedPortals = getAllowedPortals(userRole);
        const isBlocked = allowedPortals.length === 0;
        const isSuperadmin = userRole === 'SUPERADMIN';

        const roleBadgeColor = isSuperadmin ? '#dc2626' : (userRole === 'PRINCIPAL' ? '#7c3aed' : (userRole === 'HOD' ? '#0d9488' : '#2563eb'));
        const roleBadgeBg = isSuperadmin ? '#fef2f2' : (userRole === 'PRINCIPAL' ? '#f5f3ff' : (userRole === 'HOD' ? '#f0fdfa' : '#eff6ff'));
        const roleBadgeBorder = isSuperadmin ? '#fecaca' : (userRole === 'PRINCIPAL' ? '#ddd6fe' : (userRole === 'HOD' ? '#99f6e4' : '#bfdbfe'));

        return `
            <div class="admin-switcher-wrap" id="admin-switcher-wrap" style="${isBlocked ? 'display: none !important;' : ''}">
                <button type="button" class="admin-switcher-btn" id="admin-switcher-toggle-btn" aria-label="Switch Admin Portal" title="Jump to other admin portals (Ctrl+K)">
                    <span style="width: 18px; height: 18px; border-radius: 5px; background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; display: grid; place-items: center; font-size: 10px;">
                        <i class="fa-solid fa-shapes"></i>
                    </span>
                    <span class="btn-label" style="font-weight: 800;">Switch Portal</span>
                    <span class="cmd-kbd-badge">Ctrl K</span>
                    <i class="fa-solid fa-chevron-down" style="font-size: 10px; color: #94a3b8; transition: transform 0.2s;" id="admin-switcher-arrow"></i>
                </button>
                
                <div class="admin-switcher-dropdown" id="admin-switcher-dropdown">
                    <!-- Dropdown Header -->
                    <div style="display: flex; align-items: center; justify-content: space-between; padding: 4px 8px 8px; border-bottom: 1px solid #f1f5f9; margin-bottom: 6px;">
                        <div style="font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px; color: #64748b; display: flex; align-items: center; gap: 5px;">
                            <i class="fa-solid fa-layer-group" style="color: #6366f1;"></i>
                            <span>OneCollege 360 ERP</span>
                        </div>
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <span id="admin-switcher-role-pill" style="font-size: 9.5px; font-weight: 800; color: ${roleBadgeColor}; background: ${roleBadgeBg}; border: 1px solid ${roleBadgeBorder}; padding: 1px 6px; border-radius: 9999px;">
                                ${userRole}
                            </span>
                            <a href="index.html" style="font-size: 11px; font-weight: 700; color: #6366f1; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;" title="Go to all portals landing page">
                                <i class="fa-solid fa-house" style="font-size: 10px;"></i>
                            </a>
                        </div>
                    </div>

                    <!-- Scrollable Portals List -->
                    <div id="admin-switcher-portals-list" style="display: flex; flex-direction: column; gap: 3px; max-height: 400px; overflow-y: auto;">
                        ${buildPortalsListHtml(currentPage, userRole)}
                    </div>
                </div>
            </div>
        `;
    }

    function initSwitcher() {
        injectStyles();
        const currentPage = getCurrentPage();

        // 1. Check if mount element exists
        let mountEl = document.querySelector('.admin-switcher-mount');

        // 2. If no mount element, auto-find header right container
        if (!mountEl) {
            const targets = [
                document.querySelector('.header-right'),
                document.querySelector('.topbar-right'),
                document.querySelector('.top-navbar .profile-dropdown-container')?.parentNode,
                document.querySelector('header .header-right'),
                document.querySelector('.header')
            ];
            for (let t of targets) {
                if (t) {
                    mountEl = document.createElement('div');
                    mountEl.className = 'admin-switcher-mount';
                    // Insert before profile dropdown if available, else append
                    const profileEl = t.querySelector('.profile-dropdown-container, #profile-dropdown-container, .topbar-profile-trigger');
                    if (profileEl) {
                        t.insertBefore(mountEl, profileEl);
                    } else {
                        t.appendChild(mountEl);
                    }
                    break;
                }
            }
        }

        if (mountEl) {
            mountEl.innerHTML = buildSwitcherHtml(currentPage);
            attachEvents();
        }
    }

    function refreshDropdownContent() {
        const currentPage = getCurrentPage();
        const userRole = getUserRole();
        const allowedPortals = getAllowedPortals(userRole);
        const wrap = document.getElementById('admin-switcher-wrap');
        const mount = document.querySelector('.admin-switcher-mount');

        // Strictly hide switcher if Teacher, Student, or zero portals allowed
        if (allowedPortals.length === 0) {
            if (wrap) wrap.style.display = 'none';
            if (mount) mount.style.display = 'none';
            return;
        } else {
            if (wrap) wrap.style.display = 'inline-flex';
            if (mount) mount.style.display = '';
        }

        const isSuperadmin = userRole === 'SUPERADMIN';
        const pill = document.getElementById('admin-switcher-role-pill');
        if (pill) {
            pill.textContent = userRole;
            const roleColor = isSuperadmin ? '#dc2626' : (userRole === 'PRINCIPAL' ? '#7c3aed' : (userRole === 'HOD' ? '#0d9488' : '#2563eb'));
            const roleBg = isSuperadmin ? '#fef2f2' : (userRole === 'PRINCIPAL' ? '#f5f3ff' : (userRole === 'HOD' ? '#f0fdfa' : '#eff6ff'));
            const roleBorder = isSuperadmin ? '#fecaca' : (userRole === 'PRINCIPAL' ? '#ddd6fe' : (userRole === 'HOD' ? '#99f6e4' : '#bfdbfe'));
            pill.style.color = roleColor;
            pill.style.background = roleBg;
            pill.style.borderColor = roleBorder;
        }

        const listContainer = document.getElementById('admin-switcher-portals-list');
        if (listContainer) {
            listContainer.innerHTML = buildPortalsListHtml(currentPage, userRole);
        }
    }

    function attachEvents() {
        const btn = document.getElementById('admin-switcher-toggle-btn');
        const dropdown = document.getElementById('admin-switcher-dropdown');
        const arrow = document.getElementById('admin-switcher-arrow');
        const wrap = document.getElementById('admin-switcher-wrap');

        if (!btn || !dropdown) return;

        btn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            const isOpen = dropdown.classList.contains('show');
            if (isOpen) {
                dropdown.classList.remove('show');
                if (arrow) arrow.style.transform = 'rotate(0deg)';
            } else {
                // Dynamically re-evaluate role & allowed portals right before opening
                refreshDropdownContent();
                dropdown.classList.add('show');
                if (arrow) arrow.style.transform = 'rotate(180deg)';
            }
        });

        document.addEventListener('click', function(e) {
            if (wrap && !wrap.contains(e.target)) {
                dropdown.classList.remove('show');
                if (arrow) arrow.style.transform = 'rotate(0deg)';
            }
        });
    }

    function getUserDetails() {
        let name = '';
        let role = getUserRole();
        let email = '';

        // 1. Check DOM elements for display name
        const nameSelectors = [
            '#display-name',
            '#header-user-name',
            '#topbar-user-name',
            '#sidebar-user-name',
            '#welcome-name',
            '#popup-user-name'
        ];
        for (let sel of nameSelectors) {
            const el = document.querySelector(sel);
            if (el && el.textContent.trim()) {
                const txt = el.textContent.trim();
                if (txt && txt !== 'Loading...' && txt !== 'Admin Smith' && txt !== 'Report Admin' && txt !== 'User' && txt !== 'HOD' && txt !== 'Admin') {
                    name = txt;
                    break;
                }
            }
        }

        // 2. Check token for email and user_metadata
        try {
            const rawToken = localStorage.getItem('onecollege_auth_token') || localStorage.getItem('jspmapp_auth_token');
            if (rawToken) {
                const parsed = JSON.parse(rawToken);
                if (parsed.user) {
                    email = parsed.user.email || '';
                    if (!name && parsed.user.user_metadata && parsed.user.user_metadata.full_name) {
                        name = parsed.user.user_metadata.full_name;
                    }
                }
            }
        } catch(e) {}

        // 3. Check saved accounts
        try {
            const savedAccounts = JSON.parse(localStorage.getItem('college_saved_accounts') || '[]');
            if (email) {
                const matched = savedAccounts.find(a => (a.email || '').toLowerCase() === email.toLowerCase());
                if (matched) {
                    if (!name && matched.name) name = matched.name;
                    if (matched.role) role = normalizeRole(matched.role);
                }
            } else if (savedAccounts.length > 0) {
                if (!name && savedAccounts[0].name) name = savedAccounts[0].name;
                if (!role || role === 'ADMIN') role = normalizeRole(savedAccounts[0].role);
                if (!email && savedAccounts[0].email) email = savedAccounts[0].email;
            }
        } catch(e) {}

        if (!name && email) {
            name = email.split('@')[0];
        }
        if (!name) name = 'Super Admin';

        // Derive initials
        const parts = name.trim().split(/\s+/).filter(Boolean);
        let initials = 'SA';
        if (parts.length >= 2) {
            initials = (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
        } else if (parts.length === 1 && parts[0].length > 0) {
            initials = parts[0].slice(0, 2).toUpperCase();
        }

        return { name, role, email, initials };
    }

    function renderProfilePillAndPopup() {
        const { name, role, email, initials } = getUserDetails();

        // 1. Locate or create profile dropdown container
        let container = document.querySelector('.profile-dropdown-container, #profile-dropdown-container');

        if (!container) {
            const mount = document.querySelector('.admin-switcher-mount');
            if (mount && mount.parentNode) {
                container = document.createElement('div');
                container.className = 'profile-dropdown-container';
                container.id = 'profile-dropdown-container';
                if (mount.nextSibling) {
                    mount.parentNode.insertBefore(container, mount.nextSibling);
                } else {
                    mount.parentNode.appendChild(container);
                }
            }
        }

        if (!container) return;

        let trigger = container.querySelector('.topbar-profile-trigger, #header-profile-trigger');
        let popup = container.querySelector('.profile-popup-card, #profile-popup-card');

        if (!trigger || !popup) {
            container.innerHTML = `
                <button type="button" class="topbar-profile-trigger" id="topbar-profile-trigger" aria-haspopup="true" aria-expanded="false">
                    <div class="header-avatar" id="header-avatar">${initials}</div>
                    <div class="header-user-info">
                        <span class="header-user-name" id="display-name">${name}</span>
                        <span class="header-user-role" id="display-role">${role}</span>
                    </div>
                    <i class="fa-solid fa-chevron-down header-chevron" id="header-profile-chevron"></i>
                </button>
                <div class="profile-popup-card" id="profile-popup-card">
                    <div class="popup-card-header">
                        <div class="popup-card-avatar" id="popup-avatar">${initials}</div>
                        <div class="popup-card-user">
                            <div class="popup-name" id="popup-user-name">${name}</div>
                            <span class="popup-role-badge" id="popup-user-role">${role}</span>
                            <div class="popup-email" id="popup-user-email">${email || 'Authenticated User'}</div>
                        </div>
                    </div>
                    <div class="popup-card-divider"></div>
                    <div class="popup-card-meta">
                        <div class="popup-meta-item">
                            <span class="meta-label"><i class="fa-solid fa-shield-halved"></i> Role Scope</span>
                            <span class="meta-value" id="popup-access-level">${role === 'SUPERADMIN' ? 'Full System Control' : (role === 'PRINCIPAL' ? 'Principal Desk (All Access)' : (role === 'HOD' ? 'Department (Reports, Exams, Complaints)' : 'Academic & Operations'))}</span>
                        </div>
                        <div class="popup-meta-item">
                            <span class="meta-label"><i class="fa-solid fa-circle-check"></i> Session</span>
                            <span class="meta-value" style="color: #10b981; font-weight: 600;"><i class="fa-solid fa-circle" style="font-size: 7px; margin-right: 4px;"></i> Active</span>
                        </div>
                    </div>
                    <div class="popup-card-divider"></div>
                    <div class="popup-card-actions">
                        <button type="button" class="popup-logout-btn" id="topbar-logout-btn">
                            <i class="fa-solid fa-arrow-right-from-bracket"></i>
                            <span>Log Out</span>
                        </button>
                    </div>
                </div>
            `;
            trigger = container.querySelector('.topbar-profile-trigger');
            popup = container.querySelector('.profile-popup-card');
        } else {
            // Update texts in existing elements
            const elAvatar = container.querySelector('.header-avatar, .topbar-avatar');
            if (elAvatar) elAvatar.textContent = initials;
            const elName = container.querySelector('.header-user-name, .topbar-user-name, #display-name, #header-user-name');
            if (elName) elName.textContent = name;
            const elRole = container.querySelector('.header-user-role, .topbar-user-role, #display-role, #header-user-role');
            if (elRole) elRole.textContent = role;

            const elPopAv = container.querySelector('.popup-card-avatar, #popup-avatar');
            if (elPopAv) elPopAv.textContent = initials;
            const elPopName = container.querySelector('.popup-name, #popup-user-name');
            if (elPopName) elPopName.textContent = name;
            const elPopRole = container.querySelector('.popup-role-badge, #popup-user-role');
            if (elPopRole) elPopRole.textContent = role;
            const elPopEmail = container.querySelector('.popup-email, #popup-user-email');
            if (elPopEmail && email) elPopEmail.textContent = email;
            const elPopScope = container.querySelector('#popup-access-level');
            if (elPopScope) elPopScope.textContent = role === 'SUPERADMIN' ? 'Full System Control' : (role === 'PRINCIPAL' ? 'Principal Desk (All Access)' : (role === 'HOD' ? 'Department (Reports, Exams, Complaints)' : 'Academic & Operations'));
        }

        // Bind toggle event directly onto trigger
        if (trigger) {
            trigger.onclick = function(e) {
                if (e) {
                    if (typeof e.preventDefault === 'function') e.preventDefault();
                    if (typeof e.stopPropagation === 'function') e.stopPropagation();
                }
                window.toggleProfilePopup(e);
            };
        }

        // Bind logout event
        const logoutBtn = container.querySelector('.popup-logout-btn, #topbar-logout-btn, #header-logout-btn');
        if (logoutBtn) {
            logoutBtn.onclick = function(e) {
                if (e) {
                    if (typeof e.preventDefault === 'function') e.preventDefault();
                    if (typeof e.stopPropagation === 'function') e.stopPropagation();
                }
                window.performUniversalLogout();
            };
        }
    }

    window.toggleProfilePopup = function(e) {
        if (e) {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            if (typeof e.stopPropagation === 'function') e.stopPropagation();
        }
        const popup = document.querySelector('.profile-popup-card, #profile-popup-card');
        const trigger = document.querySelector('.topbar-profile-trigger, #header-profile-trigger, #topbar-profile-trigger');
        if (!popup) return;

        // Close portal switcher dropdown if open
        const switcherDropdown = document.getElementById('admin-switcher-dropdown');
        if (switcherDropdown) switcherDropdown.classList.remove('show');

        const isOpen = popup.classList.toggle('open');
        if (trigger) {
            trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            trigger.classList.toggle('active', isOpen);
        }
    };

    window.closeProfilePopup = function() {
        const popup = document.querySelector('.profile-popup-card, #profile-popup-card');
        const trigger = document.querySelector('.topbar-profile-trigger, #header-profile-trigger, #topbar-profile-trigger');
        if (popup && popup.classList.contains('open')) {
            popup.classList.remove('open');
            if (trigger) {
                trigger.setAttribute('aria-expanded', 'false');
                trigger.classList.remove('active');
            }
        }
    };

    let isUniversalLoggingOut = false;
    window.performUniversalLogout = async function() {
        if (isUniversalLoggingOut) return;
        isUniversalLoggingOut = true;

        if (typeof window.closeProfilePopup === 'function') {
            window.closeProfilePopup();
        }

        try {
            document.documentElement.classList.add('auth-cleared');
            document.documentElement.classList.remove('has-stored-session');
        } catch(e) {}

        const logoutBtns = document.querySelectorAll('.popup-logout-btn, #topbar-logout-btn, #header-logout-btn');
        logoutBtns.forEach(b => {
            b.disabled = true;
            b.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Logging Out...</span>';
        });

        // 1. Check if page defines its own handleLogout
        if (typeof window.handleLogout === 'function' && window.handleLogout !== window.performUniversalLogout) {
            try {
                await Promise.race([
                    window.handleLogout(),
                    new Promise(r => setTimeout(r, 1500))
                ]);
                return;
            } catch (err) {
                console.warn('handleLogout encountered error, continuing fallback:', err);
            }
        }

        // 2. Check if page defines its own logout
        if (typeof window.logout === 'function' && window.logout !== window.performUniversalLogout) {
            try {
                await Promise.race([
                    window.logout(),
                    new Promise(r => setTimeout(r, 1500))
                ]);
                return;
            } catch (err) {
                console.warn('page logout encountered error, continuing fallback:', err);
            }
        }

        // 3. Fallback direct Supabase sign out with 1.2s timeout
        const sb = window.supabaseClient || window.supabase;
        if (sb && sb.auth && typeof sb.auth.signOut === 'function') {
            try {
                await Promise.race([
                    sb.auth.signOut({ scope: 'local' }),
                    new Promise(r => setTimeout(r, 1200))
                ]);
            } catch (err) {
                console.warn('Supabase sign out error:', err);
            }
        }

        // 4. Thoroughly remove all session storage keys
        try {
            const keysToRemove = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && (key.includes('auth') || key.includes('token') || key.includes('supabase') || key.includes('onecollege') || key.includes('jspm'))) {
                    keysToRemove.push(key);
                }
            }
            keysToRemove.forEach(k => localStorage.removeItem(k));
            sessionStorage.clear();
        } catch (e) {}

        // 5. Clean redirect without stale cached session
        window.location.replace(window.location.pathname);
    };

    // Global click listener to close profile popup when clicking outside
    document.addEventListener('click', function(e) {
        const popup = document.querySelector('.profile-popup-card, #profile-popup-card');
        const trigger = document.querySelector('.topbar-profile-trigger, #header-profile-trigger, #topbar-profile-trigger');
        if (popup && popup.classList.contains('open')) {
            if (!popup.contains(e.target) && (!trigger || !trigger.contains(e.target))) {
                window.closeProfilePopup();
            }
        }
    });

    // Global escape listener to close profile popup
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            window.closeProfilePopup();
        }
    });

    // ================================================================
    // CLIENT-SIDE URL ROUTE GUARD (RBAC)
    // ================================================================
    function enforceRouteGuard() {
        const currentPage = getCurrentPage();

        const allAdminPortals = [
            'admin.html',
            'academicdata.html',
            'feedbackpro.html',
            'report.html',
            'exams.html',
            'complaints.html',
            'datadownloader.html',
            'auditlog.html',
            'systemmonitor.html',
            'adminwork.html',
            'hodwork.html',
            'principal.html'
        ];

        if (!allAdminPortals.includes(currentPage)) {
            return;
        }

        let hasSession = false;
        try {
            hasSession = !!(localStorage.getItem('onecollege_auth_token') || localStorage.getItem('jspmapp_auth_token'));
        } catch(e) {}

        // If not logged in, normal login overlay should handle it
        if (!hasSession) return;

        const userRole = getUserRole();

        // Teachers and students blocked completely from admin portals
        if (userRole === 'TEACHER') {
            triggerAccessBlocked(currentPage, userRole, 'teacher.html');
            return;
        }
        if (userRole === 'STUDENT') {
            triggerAccessBlocked(currentPage, userRole, 'student.html');
            return;
        }

        // ADMIN: only allowed on admin.html, academicdata.html, adminwork.html, feedbackpro.html
        if (roleMatches(userRole, 'ADMIN') && !roleMatches(userRole, 'SUPERADMIN')) {
            const allowedForAdmin = ['admin.html', 'academicdata.html', 'adminwork.html', 'feedbackpro.html'];
            if (!allowedForAdmin.includes(currentPage)) {
                triggerAccessBlocked(currentPage, userRole, 'admin.html');
                return;
            }
        }

        // HOD: only allowed on report.html, exams.html, complaints.html, hodwork.html, feedbackpro.html
        if (roleMatches(userRole, 'HOD')) {
            const allowedForHod = ['report.html', 'exams.html', 'complaints.html', 'hodwork.html', 'feedbackpro.html'];
            if (!allowedForHod.includes(currentPage)) {
                triggerAccessBlocked(currentPage, userRole, 'report.html');
                return;
            }
        }

        // PRINCIPAL, SUPERADMIN, DEAN, TRUSTEE, VICE_PRINCIPAL: allowed on all portals
    }

    function roleMatches(role, target) {
        if (!role) return false;
        return role.toUpperCase().trim() === target;
    }

    function triggerAccessBlocked(currentPage, userRole, destinationPortal) {
        if (currentPage === destinationPortal) return;
        if (document.getElementById('route-guard-blocker')) return;

        const blocker = document.createElement('div');
        blocker.id = 'route-guard-blocker';
        blocker.className = 'route-guard-overlay';
        blocker.innerHTML = `
            <div class="route-guard-card">
                <div class="route-guard-icon-box">
                    <i class="fa-solid fa-shield-halved"></i>
                </div>
                <h2 class="route-guard-title">Access Restricted (RBAC)</h2>
                <p class="route-guard-desc">
                    Your current role <span class="route-guard-role-badge">${userRole}</span> is not authorized to view <strong>${currentPage}</strong>.
                </p>
                <div class="route-guard-meta">
                    <span>Redirecting to your authorized portal (${destinationPortal})...</span>
                </div>
                <div class="route-guard-progress-bar">
                    <div class="route-guard-progress-fill"></div>
                </div>
                <button type="button" class="route-guard-btn" onclick="window.location.replace('${destinationPortal}')">
                    Go to My Portal Now <i class="fa-solid fa-arrow-right"></i>
                </button>
            </div>
        `;
        document.body.appendChild(blocker);

        setTimeout(() => {
            window.location.replace(destinationPortal);
        }, 1200);
    }

    // ================================================================
    // COMMAND PALETTE (CTRL + K / CMD + K)
    // ================================================================
    let paletteSelectedIdx = 0;

    function getPaletteCommands() {
        const userRole = getUserRole();
        const allowedPortals = getAllowedPortals(userRole);
        const currentPage = getCurrentPage();

        const commands = [];

        // 1. Allowed Portals
        allowedPortals.forEach(p => {
            commands.push({
                type: 'portal',
                id: p.id,
                title: p.name,
                desc: p.desc,
                icon: p.icon,
                color: p.color,
                bg: p.bg,
                shortcut: p.id === currentPage ? 'Current' : 'Jump',
                action: () => { window.location.href = p.id; }
            });
        });

        // 2. Global Quick Actions
        commands.push({
            type: 'action',
            id: 'logout',
            title: 'Log Out Session',
            desc: 'Securely sign out of current session',
            icon: 'fa-solid fa-arrow-right-from-bracket',
            color: '#dc2626',
            bg: '#fef2f2',
            shortcut: 'Action',
            action: () => {
                if (typeof handleLogout === 'function') handleLogout();
                else if (typeof logout === 'function') logout();
                else { localStorage.removeItem('onecollege_auth_token'); window.location.reload(); }
            }
        });

        commands.push({
            type: 'action',
            id: 'reload',
            title: 'Refresh Data & Cache',
            desc: 'Reload current page and fetch fresh data',
            icon: 'fa-solid fa-rotate',
            color: '#0284c7',
            bg: '#f0f9ff',
            shortcut: 'Action',
            action: () => { window.location.reload(); }
        });

        return commands;
    }

    function renderCommandPalette() {
        if (document.getElementById('cmd-palette-backdrop')) return;

        const backdrop = document.createElement('div');
        backdrop.id = 'cmd-palette-backdrop';
        backdrop.className = 'cmd-palette-backdrop';
        backdrop.innerHTML = `
            <div class="cmd-palette-modal" id="cmd-palette-modal" role="dialog" aria-modal="true">
                <div class="cmd-palette-header">
                    <i class="fa-solid fa-magnifying-glass cmd-palette-search-icon"></i>
                    <input type="text" id="cmd-palette-input" class="cmd-palette-input" placeholder="Type a portal name, command, or action..." autocomplete="off" spellcheck="false">
                    <kbd class="cmd-palette-esc-badge" id="cmd-palette-esc-btn">ESC</kbd>
                </div>
                <div class="cmd-palette-results" id="cmd-palette-results"></div>
                <div class="cmd-palette-footer">
                    <div class="cmd-footer-item"><kbd>↑</kbd><kbd>↓</kbd> Navigate</div>
                    <div class="cmd-footer-item"><kbd>↵</kbd> Select</div>
                    <div class="cmd-footer-item"><kbd>ESC</kbd> Close</div>
                    <div class="cmd-footer-item" style="margin-left: auto;">
                        <span id="cmd-footer-role-badge" style="font-weight: 800; font-size: 10px; color: #4f46e5;">ONECOLLEGE</span>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);

        const input = document.getElementById('cmd-palette-input');
        input.addEventListener('input', () => {
            paletteSelectedIdx = 0;
            updatePaletteResults(input.value.trim());
        });

        document.getElementById('cmd-palette-esc-btn').addEventListener('click', closeCommandPalette);

        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) closeCommandPalette();
        });
    }

    function updatePaletteResults(filterText = '') {
        const resultsContainer = document.getElementById('cmd-palette-results');
        if (!resultsContainer) return;

        const allCmds = getPaletteCommands();
        const search = filterText.toLowerCase();

        const filtered = allCmds.filter(c => {
            return c.title.toLowerCase().includes(search) || 
                   c.desc.toLowerCase().includes(search) ||
                   c.id.toLowerCase().includes(search);
        });

        if (filtered.length === 0) {
            resultsContainer.innerHTML = `
                <div style="text-align: center; padding: 30px 10px; color: #94a3b8; font-size: 13px;">
                    <i class="fa-solid fa-ban" style="font-size: 24px; margin-bottom: 8px; display: block; opacity: 0.6;"></i>
                    No matching portals or commands found for "${filterText}".
                </div>
            `;
            return;
        }

        if (paletteSelectedIdx >= filtered.length) paletteSelectedIdx = 0;

        let html = '';
        const portals = filtered.filter(c => c.type === 'portal');
        const actions = filtered.filter(c => c.type === 'action');

        let globalIdx = 0;

        if (portals.length > 0) {
            html += `<div class="cmd-section-title">Portals & Modules</div>`;
            portals.forEach(c => {
                const isSelected = globalIdx === paletteSelectedIdx;
                html += renderCmdItemHtml(c, isSelected, globalIdx);
                globalIdx++;
            });
        }

        if (actions.length > 0) {
            html += `<div class="cmd-section-title">Actions & Shortcuts</div>`;
            actions.forEach(c => {
                const isSelected = globalIdx === paletteSelectedIdx;
                html += renderCmdItemHtml(c, isSelected, globalIdx);
                globalIdx++;
            });
        }

        resultsContainer.innerHTML = html;

        // Attach click handlers
        resultsContainer.querySelectorAll('.cmd-item').forEach(el => {
            el.addEventListener('click', () => {
                const idx = parseInt(el.dataset.idx, 10);
                if (filtered[idx] && typeof filtered[idx].action === 'function') {
                    closeCommandPalette();
                    filtered[idx].action();
                }
            });
        });

        // Ensure active element is in view
        const activeEl = resultsContainer.querySelector('.cmd-item.selected');
        if (activeEl) {
            activeEl.scrollIntoView({ block: 'nearest' });
        }
    }

    function renderCmdItemHtml(c, isSelected, idx) {
        return `
            <div class="cmd-item ${isSelected ? 'selected' : ''}" data-idx="${idx}">
                <div class="cmd-item-icon-box" style="background:${c.bg}; color:${c.color};">
                    <i class="${c.icon}"></i>
                </div>
                <div class="cmd-item-info">
                    <div class="cmd-item-title">${c.title}</div>
                    <div class="cmd-item-desc">${c.desc}</div>
                </div>
                <div class="cmd-item-shortcut">${c.shortcut}</div>
            </div>
        `;
    }

    function openCommandPalette() {
        renderCommandPalette();
        const backdrop = document.getElementById('cmd-palette-backdrop');
        const input = document.getElementById('cmd-palette-input');
        const roleBadge = document.getElementById('cmd-footer-role-badge');

        if (roleBadge) {
            const role = getUserRole();
            roleBadge.textContent = role;
        }

        if (backdrop) {
            backdrop.classList.add('open');
            paletteSelectedIdx = 0;
            if (input) {
                input.value = '';
                input.focus();
            }
            updatePaletteResults('');
        }
    }

    function closeCommandPalette() {
        const backdrop = document.getElementById('cmd-palette-backdrop');
        if (backdrop) {
            backdrop.classList.remove('open');
        }
    }

    function toggleCommandPalette() {
        const backdrop = document.getElementById('cmd-palette-backdrop');
        if (backdrop && backdrop.classList.contains('open')) {
            closeCommandPalette();
        } else {
            openCommandPalette();
        }
    }

    function navigateCommandItems(dir) {
        const input = document.getElementById('cmd-palette-input');
        const filterText = input ? input.value.trim() : '';
        const allCmds = getPaletteCommands();
        const search = filterText.toLowerCase();

        const filtered = allCmds.filter(c => {
            return c.title.toLowerCase().includes(search) || 
                   c.desc.toLowerCase().includes(search) ||
                   c.id.toLowerCase().includes(search);
        });

        if (filtered.length === 0) return;

        paletteSelectedIdx += dir;
        if (paletteSelectedIdx < 0) paletteSelectedIdx = filtered.length - 1;
        if (paletteSelectedIdx >= filtered.length) paletteSelectedIdx = 0;

        updatePaletteResults(filterText);
    }

    function executeSelectedCommand() {
        const input = document.getElementById('cmd-palette-input');
        const filterText = input ? input.value.trim() : '';
        const allCmds = getPaletteCommands();
        const search = filterText.toLowerCase();

        const filtered = allCmds.filter(c => {
            return c.title.toLowerCase().includes(search) || 
                   c.desc.toLowerCase().includes(search) ||
                   c.id.toLowerCase().includes(search);
        });

        if (filtered.length > 0 && filtered[paletteSelectedIdx]) {
            const cmd = filtered[paletteSelectedIdx];
            closeCommandPalette();
            if (typeof cmd.action === 'function') {
                cmd.action();
            }
        }
    }

    // Global keyboard listener
    document.addEventListener('keydown', function(e) {
        // Ctrl+K or Cmd+K
        if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
            e.preventDefault();
            toggleCommandPalette();
            return;
        }

        const backdrop = document.getElementById('cmd-palette-backdrop');
        if (backdrop && backdrop.classList.contains('open')) {
            if (e.key === 'Escape') {
                e.preventDefault();
                closeCommandPalette();
                return;
            }
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                navigateCommandItems(1);
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                navigateCommandItems(-1);
                return;
            }
            if (e.key === 'Enter') {
                e.preventDefault();
                executeSelectedCommand();
                return;
            }
        }
    });

    function syncAll() {
        refreshDropdownContent();
        renderProfilePillAndPopup();
        enforceRouteGuard();
    }

    // Run when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            initSwitcher();
            renderProfilePillAndPopup();
            enforceRouteGuard();
            setTimeout(syncAll, 600);
            setTimeout(syncAll, 1800);
        });
    } else {
        initSwitcher();
        renderProfilePillAndPopup();
        enforceRouteGuard();
        setTimeout(syncAll, 600);
        setTimeout(syncAll, 1800);
    }

    // Expose globally
    window.initAdminSwitcher = initSwitcher;
    window.refreshAdminSwitcherDropdown = syncAll;
    window.renderAdminProfilePill = renderProfilePillAndPopup;
    window.openCommandPalette = openCommandPalette;
    window.closeCommandPalette = closeCommandPalette;
    window.toggleCommandPalette = toggleCommandPalette;
})();
