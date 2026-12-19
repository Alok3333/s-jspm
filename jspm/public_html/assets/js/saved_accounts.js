/**
 * OneCollege ERP - Universal Saved Login & Account Switcher System
 * Provides one-click saved credentials, account selection, and quick login across all portals.
 */
(function() {
    // Determine storage key based on current page
    function getStorageKey() {
        const path = window.location.pathname.toLowerCase();
        if (path.includes('teacher.html')) return 'saved_teacher_accounts';
        if (path.includes('student.html')) return 'saved_student_accounts';
        return 'college_saved_accounts';
    }

    const STORAGE_KEY = getStorageKey();

    // Inject CSS styles for the saved accounts section
    function injectStyles() {
        if (document.getElementById('saved-accounts-shared-styles')) return;
        const style = document.createElement('style');
        style.id = 'saved-accounts-shared-styles';
        style.textContent = `
            .saved-accounts-section {
                margin-bottom: 1.25rem;
                text-align: left;
            }
            .saved-accounts-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin-bottom: 0.6rem;
            }
            .saved-accounts-title {
                font-size: 0.75rem;
                font-weight: 800;
                color: #64748b;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .saved-accounts-add-btn {
                background: none;
                border: none;
                color: #6366f1;
                font-size: 0.75rem;
                font-weight: 700;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 2px 8px;
                border-radius: 6px;
                transition: background 0.15s ease;
            }
            .saved-accounts-add-btn:hover {
                background: #eef2ff;
            }
            .saved-accounts-list {
                display: flex;
                flex-direction: column;
                gap: 6px;
                max-height: 200px;
                overflow-y: auto;
                padding-right: 2px;
            }
            .saved-accounts-list::-webkit-scrollbar {
                width: 4px;
            }
            .saved-accounts-list::-webkit-scrollbar-thumb {
                background: #cbd5e1;
                border-radius: 4px;
            }
            .saved-account-card {
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 8px 12px;
                background: #f8fafc;
                border: 1.5px solid #e2e8f0;
                border-radius: 12px;
                cursor: pointer;
                transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
                position: relative;
                user-select: none;
            }
            .saved-account-card:hover {
                border-color: #cbd5e1;
                background: #ffffff;
                box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05);
                transform: translateY(-1px);
            }
            .saved-account-card.active {
                border-color: #6366f1;
                background: #eff6ff;
                box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.15);
            }
            .saved-account-avatar {
                width: 34px;
                height: 34px;
                border-radius: 9px;
                background: linear-gradient(135deg, #6366f1, #8b5cf6);
                color: white;
                display: grid;
                place-items: center;
                font-weight: 800;
                font-size: 12px;
                flex-shrink: 0;
                box-shadow: 0 2px 6px rgba(99, 102, 241, 0.25);
            }
            .saved-account-info {
                flex: 1;
                min-width: 0;
                overflow: hidden;
            }
            .saved-account-name {
                font-size: 0.85rem;
                font-weight: 700;
                color: #1e293b;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .saved-account-email {
                font-size: 0.75rem;
                color: #64748b;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .saved-account-remove {
                background: none;
                border: none;
                color: #94a3b8;
                font-size: 13px;
                cursor: pointer;
                padding: 4px 6px;
                border-radius: 6px;
                opacity: 0.6;
                transition: all 0.15s ease;
                display: inline-flex;
                align-items: center;
                justify-content: center;
            }
            .saved-account-remove:hover {
                color: #ef4444;
                opacity: 1;
                background: #fee2e2;
            }
            .saved-account-badge {
                font-size: 0.65rem;
                font-weight: 800;
                padding: 1px 6px;
                border-radius: 4px;
                background: #e0e7ff;
                color: #4338ca;
                text-transform: uppercase;
                letter-spacing: 0.3px;
            }
        `;
        document.head.appendChild(style);
    }

    const EMAIL_VALIDATION_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

    // Filter out invalid/typo emails like .c or duplicate incomplete entries
    function sanitizeAccounts(list) {
        if (!Array.isArray(list)) return [];
        const seenEmails = new Set();
        const cleaned = [];
        for (const acc of list) {
            const em = (acc.email || '').toLowerCase().trim();
            // Reject invalid formats, trailing dots, single-letter TLDs
            if (!EMAIL_VALIDATION_REGEX.test(em)) continue;
            // Deduplicate if typo ending in .co exists when .com is present
            if (em.endsWith('.co') && list.some(o => (o.email || '').toLowerCase().trim() === em + 'm')) continue;
            if (seenEmails.has(em)) continue;
            seenEmails.add(em);
            cleaned.push(acc);
        }
        if (cleaned.length !== list.length) {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
                if (STORAGE_KEY === 'college_saved_accounts') {
                    localStorage.setItem('exams_saved_accounts', JSON.stringify(cleaned));
                }
            } catch(e) {}
        }
        return cleaned;
    }

    // Read saved accounts array from storage
    function getSavedAccounts() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('college_saved_accounts') || localStorage.getItem('exams_saved_accounts');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return sanitizeAccounts(parsed);
            }
            // Check legacy single-saved-login
            const legacy = localStorage.getItem('exams_saved_login');
            if (legacy) {
                const p = JSON.parse(legacy);
                if (p && p.email && EMAIL_VALIDATION_REGEX.test(p.email.trim().toLowerCase())) {
                    const migrated = [{
                        email: p.email,
                        password: p.password || '',
                        name: p.email.split('@')[0],
                        role: 'Admin',
                        lastUsed: Date.now()
                    }];
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
                    return sanitizeAccounts(migrated);
                }
            }
        } catch (e) {}
        return [];
    }

    // Save or update an account in storage
    function saveAccount(email, password, name, role) {
        if (!email) return;
        const cleanEmail = email.trim().toLowerCase();
        // Never save invalid, partial, or malformed email addresses
        if (!EMAIL_VALIDATION_REGEX.test(cleanEmail)) return;
        try {
            let accounts = getSavedAccounts();
            const existingIdx = accounts.findIndex(a => (a.email || '').toLowerCase() === cleanEmail);
            const accountName = name || (existingIdx !== -1 && (accounts[existingIdx].displayName || accounts[existingIdx].name) ? (accounts[existingIdx].displayName || accounts[existingIdx].name) : email.split('@')[0]);
            const accountRole = role || (existingIdx !== -1 && accounts[existingIdx].role ? accounts[existingIdx].role : 'Admin');
            
            const accountData = {
                email: email.trim(),
                password: password || (existingIdx !== -1 ? accounts[existingIdx].password : ''),
                name: accountName,
                displayName: accountName,
                role: accountRole,
                lastUsed: Date.now()
            };

            if (existingIdx !== -1) {
                accounts[existingIdx] = { ...accounts[existingIdx], ...accountData };
                // Move updated account to top
                const item = accounts.splice(existingIdx, 1)[0];
                accounts.unshift(item);
            } else {
                accounts.unshift(accountData);
            }

            if (accounts.length > 8) accounts = accounts.slice(0, 8);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
            if (STORAGE_KEY === 'college_saved_accounts') {
                localStorage.setItem('exams_saved_accounts', JSON.stringify(accounts));
                localStorage.setItem('exams_saved_login', JSON.stringify({ email: accountData.email, password: accountData.password }));
            }
        } catch (e) {}
    }

    // Update profile info after user is fetched from backend
    function updateSavedAccountProfile(email, name, role) {
        if (!email) return;
        try {
            let accounts = getSavedAccounts();
            const idx = accounts.findIndex(a => (a.email || '').toLowerCase() === email.toLowerCase());
            if (idx !== -1) {
                if (name) {
                    accounts[idx].name = name;
                    accounts[idx].displayName = name;
                }
                if (role) accounts[idx].role = role;
                localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
                if (STORAGE_KEY === 'college_saved_accounts') {
                    localStorage.setItem('exams_saved_accounts', JSON.stringify(accounts));
                }
                renderSavedAccounts();
            } else {
                saveAccount(email, '', name, role);
            }
        } catch (e) {}
    }

    // Delete a saved account
    function removeSavedAccount(e, email) {
        if (e) e.stopPropagation();
        try {
            let accounts = getSavedAccounts().filter(a => (a.email || '').toLowerCase() !== (email || '').toLowerCase());
            localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
            if (STORAGE_KEY === 'college_saved_accounts') {
                localStorage.setItem('exams_saved_accounts', JSON.stringify(accounts));
            }

            const emailEl = document.getElementById('login-email') || document.querySelector('input[type="email"]');
            if (emailEl && emailEl.value.toLowerCase() === (email || '').toLowerCase()) {
                if (accounts.length > 0) {
                    selectSavedAccount(accounts[0].email);
                } else {
                    addNewAccountMode();
                }
            }
            renderSavedAccounts();
        } catch (err) {}
    }

    // Select an account card into input fields
    function selectSavedAccount(email) {
        const accounts = getSavedAccounts();
        const account = accounts.find(a => (a.email || '').toLowerCase() === (email || '').toLowerCase());
        if (!account) return;

        const emailEl = document.getElementById('login-email') || document.querySelector('input[type="email"]');
        const pwdEl = document.getElementById('login-password') || document.querySelector('input[type="password"]');
        const btn = document.getElementById('login-btn') || document.querySelector('#login-form button[type="submit"]') || document.querySelector('.login-card button.btn-primary');

        if (emailEl) emailEl.value = account.email;
        if (pwdEl) pwdEl.value = account.password || '';

        if (btn) {
            const displayName = account.displayName || account.name || account.email.split('@')[0];
            const originalIcon = btn.querySelector('i') ? btn.querySelector('i').outerHTML : '<i class="fa-solid fa-arrow-right"></i>';
            btn.innerHTML = `Sign In as ${displayName} ${originalIcon}`;
        }

        document.querySelectorAll('.saved-account-card').forEach(card => {
            card.classList.toggle('active', (card.dataset.email || '').toLowerCase() === email.toLowerCase());
        });
    }

    // Select and instantly trigger login
    async function selectAndLoginSavedAccount(email) {
        selectSavedAccount(email);
        const accounts = getSavedAccounts();
        const account = accounts.find(a => (a.email || '').toLowerCase() === (email || '').toLowerCase());

        if (account && account.password) {
            const form = document.getElementById('login-form') || document.querySelector('.login-card form');
            const btn = document.getElementById('login-btn') || document.querySelector('#login-form button[type="submit"]') || document.querySelector('.login-card button.btn-primary');
            const displayName = account.displayName || account.name || account.email.split('@')[0];

            if (btn) {
                btn.disabled = true;
                btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Signing in as ${displayName}...`;
            }

            // Trigger submit or click
            if (form) {
                form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
            } else if (btn) {
                btn.click();
            }
        } else {
            const pwdEl = document.getElementById('login-password') || document.querySelector('input[type="password"]');
            if (pwdEl) pwdEl.focus();
        }
    }

    // Switch to clean input mode
    function addNewAccountMode() {
        const emailEl = document.getElementById('login-email') || document.querySelector('input[type="email"]');
        const pwdEl = document.getElementById('login-password') || document.querySelector('input[type="password"]');
        const btn = document.getElementById('login-btn') || document.querySelector('#login-form button[type="submit"]') || document.querySelector('.login-card button.btn-primary');

        if (emailEl) {
            emailEl.value = '';
            emailEl.focus();
        }
        if (pwdEl) pwdEl.value = '';
        if (btn) {
            btn.innerHTML = 'Sign In <i class="fa-solid fa-arrow-right"></i>';
        }
        document.querySelectorAll('.saved-account-card').forEach(card => card.classList.remove('active'));
    }

    // Render the list of saved account cards
    function renderSavedAccounts() {
        let container = document.getElementById('saved-accounts-section');
        let listEl = document.getElementById('saved-accounts-list');

        // Auto-mount container if not present in HTML
        if (!container) {
            const form = document.getElementById('login-form') || document.querySelector('.login-card form');
            const card = document.querySelector('.login-card') || document.getElementById('login-overlay');
            const emailInput = document.getElementById('login-email') || document.querySelector('input[type="email"]');

            if (emailInput && (form || card)) {
                container = document.createElement('div');
                container.id = 'saved-accounts-section';
                container.className = 'saved-accounts-section';
                container.style.display = 'none';
                container.innerHTML = `
                    <div class="saved-accounts-header">
                        <span class="saved-accounts-title"><i class="fa-solid fa-users" style="color: #6366f1;"></i> Choose Account</span>
                        <button type="button" class="saved-accounts-add-btn" onclick="addNewAccountMode()"><i class="fa-solid fa-plus"></i> Use another</button>
                    </div>
                    <div id="saved-accounts-list" class="saved-accounts-list"></div>
                `;
                
                // Insert above email input group or above form
                const emailGroup = emailInput.closest('.form-group') || emailInput.parentElement;
                if (emailGroup && emailGroup.parentElement) {
                    emailGroup.parentElement.insertBefore(container, emailGroup);
                } else if (form) {
                    form.insertBefore(container, form.firstChild);
                }
                listEl = container.querySelector('#saved-accounts-list');
            }
        }

        if (!container || !listEl) return;

        const accounts = getSavedAccounts();
        if (accounts.length === 0) {
            container.style.display = 'none';
            return;
        }

        container.style.display = 'block';
        const emailEl = document.getElementById('login-email') || document.querySelector('input[type="email"]');
        const currentEmail = (emailEl?.value || '').toLowerCase();
        const activeEmail = currentEmail || (accounts[0] ? accounts[0].email.toLowerCase() : '');

        listEl.innerHTML = accounts.map(acc => {
            const isActive = (acc.email || '').toLowerCase() === activeEmail;
            const displayName = acc.displayName || acc.name || acc.email.split('@')[0];
            const initials = displayName.split(' ').filter(Boolean).map(s => s[0]).join('').toUpperCase().slice(0, 2) || 'AD';
            const roleBadge = acc.role ? `<span class="saved-account-badge">${acc.role}</span>` : '';
            const safeEmail = (acc.email || '').replace(/'/g, "\\'");
            return `
                <div class="saved-account-card ${isActive ? 'active' : ''}" data-email="${acc.email}" onclick="selectAndLoginSavedAccount('${safeEmail}')">
                    <div class="saved-account-avatar">${initials}</div>
                    <div class="saved-account-info">
                        <div class="saved-account-name">${displayName} ${roleBadge}</div>
                        <div class="saved-account-email">${acc.email}</div>
                    </div>
                    <i class="fa-solid fa-arrow-right-to-bracket" style="font-size: 13px; color: #6366f1; opacity: 0.75; margin-right: 4px;" title="Click to log in directly"></i>
                    <button type="button" class="saved-account-remove" title="Remove account" onclick="removeSavedAccount(event, '${safeEmail}')">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
            `;
        }).join('');
    }

    // Populate inputs on initial load
    function loadSavedLogin() {
        renderSavedAccounts();
        const accounts = getSavedAccounts();
        const emailEl = document.getElementById('login-email') || document.querySelector('input[type="email"]');
        if (accounts.length > 0 && emailEl && !emailEl.value) {
            selectSavedAccount(accounts[0].email);
        }
    }

    // Listen for form submissions to automatically save new logins
    function attachFormInterceptor() {
        const form = document.getElementById('login-form') || document.querySelector('.login-card form');
        const btn = document.getElementById('login-btn') || document.querySelector('#login-form button[type="submit"]') || document.querySelector('.login-card button.btn-primary');

        function recordCredentials() {
            const emailEl = document.getElementById('login-email') || document.querySelector('input[type="email"]');
            const pwdEl = document.getElementById('login-password') || document.querySelector('input[type="password"]');
            if (emailEl && EMAIL_VALIDATION_REGEX.test(emailEl.value.trim().toLowerCase()) && pwdEl && pwdEl.value) {
                saveAccount(emailEl.value.trim(), pwdEl.value);
            }
        }

        if (form) {
            form.addEventListener('submit', recordCredentials);
        }
        if (btn) {
            btn.addEventListener('click', recordCredentials);
        }
    }

    // Initialize module
    function initSavedAccounts() {
        injectStyles();
        renderSavedAccounts();
        loadSavedLogin();
        attachFormInterceptor();
    }

    // Expose APIs globally
    window.getSavedAccounts = getSavedAccounts;
    window.saveAccount = saveAccount;
    window.updateSavedAccountProfile = updateSavedAccountProfile;
    window.removeSavedAccount = removeSavedAccount;
    window.selectSavedAccount = selectSavedAccount;
    window.selectAndLoginSavedAccount = selectAndLoginSavedAccount;
    window.addNewAccountMode = addNewAccountMode;
    window.renderSavedAccounts = renderSavedAccounts;
    window.loadSavedLogin = loadSavedLogin;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSavedAccounts);
    } else {
        initSavedAccounts();
    }
})();
