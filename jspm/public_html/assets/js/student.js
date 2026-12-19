
// Extracted Block

        lucide.createIcons();

        // Initialize Supabase
        const SUPABASE_URL = 'https://nlaubmgnlzzrieybrkak.supabase.co';
        const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5sYXVibWdubHp6cmlleWJya2FrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMjg4NjQsImV4cCI6MjA5OTcwNDg2NH0.rPHyUX403TnEvnJ0BiFd2cC97yMnnlr9GAgcdUbsRCE';
        try {
            if (!localStorage.getItem('onecollege_student_auth') && localStorage.getItem('jspm_newstudent_auth')) {
                localStorage.setItem('onecollege_student_auth', localStorage.getItem('jspm_newstudent_auth'));
            }
        } catch(e) {}
        const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            auth: {
                storageKey: 'onecollege_student_auth',
                autoRefreshToken: true,
                persistSession: true,
                storage: window.localStorage
            }
        });

        // DOM Elements
        const loginScreen = document.getElementById('login-screen');
        const appContainer = document.getElementById('app-container');
        const loginForm = document.getElementById('login-form');
        const loginBtn = document.getElementById('login-btn');
        const errorDiv = document.getElementById('login-error');

        let globalInstituteId = null;

        // ============ SWR IN-MEMORY CLIENT CACHE SYSTEM ============
        // Caches heavy academic data in memory to reduce Supabase queries & egress by ~90%
        window.__studentCache = {
            ttl: 180000, // 3 minutes validity
            attendance: null,
            academicContext: null,
            assignments: {},
            notices: null,
            syllabus: null,
            clear() {
                this.attendance = null;
                this.academicContext = null;
                this.assignments = {};
                this.notices = null;
                this.syllabus = null;
            }
        };

        window.invalidateStudentCache = function(type) {
            if (!window.__studentCache) return;
            if (!type || type === 'all') {
                window.__studentCache.clear();
            } else if (window.__studentCache[type] !== undefined) {
                window.__studentCache[type] = null;
            }
        };

        // Attendance 75% Rule Utility (Global Module Scope)
        function getAttendance75Status(attended, held) {
            if (!held || held === 0) {
                return {
                    isLow: false,
                    needed: 0,
                    text: 'No lectures held yet',
                    shortText: 'No lectures',
                    color: 'rgba(255,255,255,0.7)',
                    badgeBg: 'rgba(255,255,255,0.1)'
                };
            }
            const pct = Math.round((attended / held) * 100);
            if (pct < 75) {
                const needed = Math.max(1, Math.ceil(3 * held - 4 * attended));
                const plural = needed === 1 ? 'class' : 'classes';
                return {
                    isLow: true,
                    pct,
                    needed,
                    text: `🔴 Attend ${needed} more ${plural} to reach 75% eligibility`,
                    shortText: `🔴 Attend ${needed} more for 75%`,
                    color: '#fca5a5',
                    badgeBg: 'rgba(239, 68, 68, 0.2)'
                };
            } else {
                return {
                    isLow: false,
                    pct,
                    needed: 0,
                    text: '✨ Great job! You are above the 75% requirement',
                    shortText: '✨ On track (≥75%)',
                    color: '#34d399',
                    badgeBg: 'rgba(52, 211, 153, 0.2)'
                };
            }
        }
        window.getAttendance75Status = getAttendance75Status;

        // ============ SAVED STUDENT ACCOUNTS SYSTEM (1-TAP LOGIN) ============
        const SAVED_ACCOUNTS_KEY = 'onecollege_student_saved_accounts_v1';

        function normalizeEmail(str) {
            if (!str || typeof str !== 'string') return '';
            return str.trim().toLowerCase();
        }

        async function authenticateStudentCredentials(identifier, password) {
            const rawId = (identifier || '').trim();
            if (!rawId || !password) throw new Error('Identifier and password are required.');

            const isPhone = /^[0-9+()-\s]{7,15}$/.test(rawId) && !rawId.includes('@');
            let primaryCreds;
            if (isPhone) {
                const rawDigits = rawId.replace(/[\s-+]/g, '').slice(-10);
                primaryCreds = { email: rawDigits + '@gmail.com', password };
            } else if (rawId.includes('@')) {
                primaryCreds = { email: rawId, password };
            } else {
                primaryCreds = { email: rawId + '@gmail.com', password };
            }

            let res = await supabaseClient.auth.signInWithPassword(primaryCreds);

            // If phone login failed, check if profile exists with a custom registered email
            if (res.error && isPhone) {
                const rawDigits = rawId.replace(/[\s-+]/g, '').slice(-10);
                try {
                    const { data: prof } = await supabaseClient.from('profiles').select('email').eq('phone', rawDigits).maybeSingle();
                    if (prof && prof.email && prof.email !== primaryCreds.email) {
                        const customRes = await supabaseClient.auth.signInWithPassword({
                            email: prof.email,
                            password
                        });
                        if (!customRes.error) {
                            return customRes;
                        }
                    }
                } catch (e) {
                    // ignore lookup error
                }
            }

            return res;
        }

        function normalizeIdentifier(str) {
            if (!str || typeof str !== 'string') return '';
            let s = str.trim();
            if (s.toLowerCase().endsWith('@gmail.com')) {
                const prefix = s.slice(0, -10);
                if (/^\d+$/.test(prefix)) {
                    return prefix;
                }
            }
            return s;
        }

        function encodeCred(val) {
            if (!val || typeof val !== 'string') return '';
            try { 
                return btoa(unescape(encodeURIComponent(val))); 
            } catch(e) { 
                try { return btoa(val); } catch(err) { return ''; }
            }
        }

        function decodeCred(val) {
            if (!val || typeof val !== 'string' || val === 'undefined') return '';
            try { 
                return decodeURIComponent(escape(atob(val))); 
            } catch(e) {
                try { 
                    return atob(val); 
                } catch(err) { 
                    return ''; 
                }
            }
        }

        function getSavedStudentAccounts() {
            try {
                const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
                const list = raw ? JSON.parse(raw) : [];
                if (!Array.isArray(list)) return [];
                // Only return accounts that have valid, non-empty, decodable credentials
                return list.filter(a => {
                    if (!a || typeof a.cred !== 'string' || !a.cred.trim() || a.cred === 'undefined') return false;
                    const plain = decodeCred(a.cred);
                    return plain && plain.trim().length > 0;
                });
            } catch(e) {
                console.error("Error reading saved accounts", e);
                return [];
            }
        }

        function saveStudentAccount(accountData) {
            if (!accountData) return;
            try {
                let accounts = getSavedStudentAccounts();
                const targetNormEmail = normalizeEmail(accountData.email || accountData.identifier);
                const targetNormId = normalizeIdentifier(accountData.identifier || accountData.email);

                const existingIdx = accounts.findIndex(a => {
                    if (accountData.userId && a.userId && a.userId === accountData.userId) return true;
                    const aNormEmail = normalizeEmail(a.email || a.identifier);
                    if (targetNormEmail && aNormEmail && targetNormEmail === aNormEmail) return true;
                    const aNormId = normalizeIdentifier(a.identifier || a.email);
                    if (targetNormId && aNormId && targetNormId === aNormId) return true;
                    return false;
                });

                const cleanId = targetNormId || (accountData.identifier ? accountData.identifier.trim() : '');
                const cleanEmail = targetNormEmail || (accountData.email ? accountData.email.trim().toLowerCase() : '');

                if (existingIdx >= 0) {
                    const existing = accounts[existingIdx];
                    const existingCred = existing.cred;
                    const hasValidNewCred = accountData.cred && accountData.cred !== 'undefined' && decodeCred(accountData.cred);
                    const newCred = hasValidNewCred ? accountData.cred : existingCred;

                    accounts[existingIdx] = { 
                        ...existing, 
                        ...accountData,
                        identifier: cleanId || existing.identifier || '',
                        email: cleanEmail || existing.email || '',
                        cred: newCred,
                        lastLogin: Date.now() 
                    };
                } else {
                    // Only create a brand new account entry if it has valid credentials
                    if (!accountData.cred || accountData.cred === 'undefined' || !decodeCred(accountData.cred)) {
                        return;
                    }
                    accounts.unshift({ 
                        ...accountData,
                        identifier: cleanId,
                        email: cleanEmail,
                        lastLogin: Date.now() 
                    });
                }

                // Keep maximum 6 accounts
                if (accounts.length > 6) accounts = accounts.slice(0, 6);
                localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(accounts));
            } catch(e) {
                console.error("Error saving account", e);
            }
        }

        function removeSavedStudentAccount(indexOrIdentifier, evt) {
            if (evt) {
                evt.preventDefault();
                evt.stopPropagation();
            }
            if (!confirm("Remove this saved account from this device?")) return;
            try {
                let accounts = getSavedStudentAccounts();
                if (typeof indexOrIdentifier === 'number') {
                    accounts.splice(indexOrIdentifier, 1);
                } else {
                    const target = String(indexOrIdentifier).toLowerCase().trim();
                    accounts = accounts.filter(a => {
                        return normalizeEmail(a.email) !== target && 
                               normalizeIdentifier(a.identifier) !== target;
                    });
                }
                localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(accounts));
                renderSavedAccountsUI();
            } catch(e) {
                console.error("Error removing saved account", e);
            }
        }
        window.removeSavedStudentAccount = removeSavedStudentAccount;

        function showManualLoginForm(prefillEmail = '') {
            const savedSec = document.getElementById('saved-accounts-section');
            const loginF = document.getElementById('login-form');
            const backBtn = document.getElementById('back-to-saved-container');
            const titleEl = document.getElementById('login-screen-title');

            if (savedSec) savedSec.style.display = 'none';
            if (loginF) loginF.style.display = 'block';
            if (titleEl) titleEl.textContent = 'Student Login';

            const accounts = getSavedStudentAccounts();
            if (backBtn) {
                backBtn.style.display = accounts.length > 0 ? 'block' : 'none';
            }

            if (prefillEmail) {
                const emailInput = document.getElementById('login-email');
                if (emailInput) {
                    emailInput.value = normalizeIdentifier(prefillEmail);
                    const pwdInput = document.getElementById('login-password');
                    if (pwdInput) {
                        pwdInput.focus();
                        pwdInput.select();
                    }
                }
            }
            if (window.lucide) lucide.createIcons();
        }
        window.showManualLoginForm = showManualLoginForm;

        function showSavedAccountsList() {
            const savedSec = document.getElementById('saved-accounts-section');
            const loginF = document.getElementById('login-form');
            const errDiv = document.getElementById('login-error');
            const titleEl = document.getElementById('login-screen-title');

            if (errDiv) errDiv.style.display = 'none';
            if (loginF) loginF.style.display = 'none';
            if (savedSec) savedSec.style.display = 'block';
            if (titleEl) titleEl.textContent = 'Student Portal';
            if (window.lucide) lucide.createIcons();
        }
        window.showSavedAccountsList = showSavedAccountsList;

        const AVATAR_GRADIENTS = [
            'linear-gradient(135deg, #6366f1, #4f46e5)',
            'linear-gradient(135deg, #ec4899, #db2777)',
            'linear-gradient(135deg, #10b981, #059669)',
            'linear-gradient(135deg, #f59e0b, #d97706)',
            'linear-gradient(135deg, #06b6d4, #0891b2)',
            'linear-gradient(135deg, #8b5cf6, #7c3aed)'
        ];

        function getStudentInitials(name) {
            if (!name) return 'ST';
            const parts = name.trim().split(/\s+/);
            if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
            return parts[0].slice(0, 2).toUpperCase();
        }

        function renderSavedAccountsUI() {
            const savedSec = document.getElementById('saved-accounts-section');
            const listContainer = document.getElementById('saved-accounts-list');
            const loginF = document.getElementById('login-form');
            const titleEl = document.getElementById('login-screen-title');
            if (!savedSec || !listContainer || !loginF) return;

            const accounts = getSavedStudentAccounts();
            if (accounts.length === 0) {
                savedSec.style.display = 'none';
                loginF.style.display = 'block';
                if (titleEl) titleEl.textContent = 'Student Portal';
                const backBtn = document.getElementById('back-to-saved-container');
                if (backBtn) backBtn.style.display = 'none';
                return;
            }

            savedSec.style.display = 'block';
            loginF.style.display = 'none';
            if (titleEl) titleEl.textContent = 'Welcome Back';

            let html = '';
            accounts.forEach((acc, idx) => {
                const grad = AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length];
                const displayName = acc.fullName || acc.identifier || (acc.email ? acc.email.split('@')[0] : 'Student');
                const initials = getStudentInitials(displayName);
                
                let subtext = '';
                if (acc.rollNo && acc.className) {
                    subtext = `Roll #${acc.rollNo} • ${acc.className}`;
                } else if (acc.className) {
                    subtext = acc.className;
                } else if (acc.identifier && /^\d+$/.test(acc.identifier)) {
                    subtext = `Mobile: ${acc.identifier}`;
                } else {
                    subtext = acc.identifier || acc.email || 'Student Account';
                }

                html += `
                    <div class="saved-account-card" id="saved-card-${idx}" onclick="signInWithSavedAccount(${idx})"
                        style="display:flex;align-items:center;gap:12px;padding:0.85rem 1rem;border:1.5px solid #e2e8f0;border-radius:16px;background:white;cursor:pointer;transition:all 0.25s cubic-bezier(0.2,1,0.3,1);box-shadow:0 4px 14px rgba(0,0,0,0.03);position:relative;text-align:left;-webkit-tap-highlight-color:transparent;"
                        onmouseover="this.style.borderColor='var(--primary)';this.style.transform='translateY(-2px)';this.style.boxShadow='0 8px 24px rgba(99,102,241,0.12)';"
                        onmouseout="this.style.borderColor='#e2e8f0';this.style.transform='none';this.style.boxShadow='0 4px 14px rgba(0,0,0,0.03)';">
                        
                        <div style="width:44px;height:44px;border-radius:13px;background:${grad};color:white;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:0.95rem;font-family:var(--font-head);flex-shrink:0;box-shadow:0 4px 12px rgba(0,0,0,0.12);">
                            ${initials}
                        </div>

                        <div style="flex:1;min-width:0;">
                            <div style="font-weight:800;font-size:0.95rem;color:var(--text-1);font-family:var(--font-head);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                ${displayName}
                            </div>
                            <div style="font-size:0.73rem;color:var(--text-3);font-weight:600;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                ${subtext}
                            </div>
                        </div>

                        <div class="saved-card-action" style="width:32px;height:32px;border-radius:10px;background:#f1f5f9;display:flex;align-items:center;justify-content:center;color:var(--primary);flex-shrink:0;">
                            <i data-lucide="arrow-right" style="width:16px;height:16px;"></i>
                        </div>

                        <button type="button" onclick="removeSavedStudentAccount(${idx}, event)" title="Remove account from this device"
                            style="width:26px;height:26px;border-radius:50%;border:none;background:rgba(239,68,68,0.08);color:#ef4444;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;margin-left:2px;transition:all 0.2s;"
                            onmouseover="this.style.background='#ef4444';this.style.color='white';"
                            onmouseout="this.style.background='rgba(239,68,68,0.08)';this.style.color='#ef4444';">
                            <i data-lucide="x" style="width:13px;height:13px;"></i>
                        </button>
                    </div>
                `;
            });

            listContainer.innerHTML = html;
            if (window.lucide) lucide.createIcons();
        }

        async function signInWithSavedAccount(index) {
            const accounts = getSavedStudentAccounts();
            const account = accounts[index];
            if (!account) return;

            const card = document.getElementById(`saved-card-${index}`);
            const errorDiv = document.getElementById('login-error');
            if (errorDiv) errorDiv.style.display = 'none';

            // Disable other cards and show spinner
            document.querySelectorAll('.saved-account-card').forEach(c => c.style.pointerEvents = 'none');
            if (card) {
                card.style.borderColor = 'var(--primary)';
                card.style.background = '#f8fafc';
                const actionEl = card.querySelector('.saved-card-action');
                if (actionEl) {
                    actionEl.innerHTML = '<i data-lucide="loader-2" style="width:16px;height:16px;animation:spin 1s linear infinite;color:var(--primary);"></i>';
                    if (window.lucide) lucide.createIcons();
                }
            }

            try {
                const plainPassword = decodeCred(account.cred);
                if (!plainPassword) {
                    throw new Error("Password needs to be re-entered for this account.");
                }

                const loginIdentifier = account.identifier || account.email || '';
                const { data, error } = await authenticateStudentCredentials(loginIdentifier, plainPassword);

                if (error) throw error;

                // Update last login timestamp & verified user id
                saveStudentAccount({
                    userId: data.user.id,
                    email: data.user.email || loginEmail,
                    identifier: account.identifier || normalizeIdentifier(loginEmail),
                    lastLogin: Date.now()
                });

                // Transition into app
                handleLoginSuccess(data.user);
            } catch (err) {
                console.warn("Saved login could not authenticate:", err);
                document.querySelectorAll('.saved-account-card').forEach(c => {
                    c.style.pointerEvents = 'auto';
                    c.style.background = 'white';
                });
                renderSavedAccountsUI();

                // Open manual form with clean mobile or email prefilled
                const prefillVal = account.identifier || normalizeIdentifier(account.email) || '';
                showManualLoginForm(prefillVal);

                if (errorDiv) {
                    let msg = "Saved login credentials have changed or expired. Please re-enter your password below to update.";
                    if (err && err.message && err.message !== 'Invalid login credentials') {
                        msg = err.message;
                    }
                    errorDiv.textContent = msg;
                    errorDiv.style.display = 'block';
                }
                if (typeof window.showToast === 'function') {
                    window.showToast("Please enter password to sign in and update saved account", "info");
                }
            }
        }
        window.signInWithSavedAccount = signInWithSavedAccount;

        let _activeStudentAuthId = null;
        let _loginSuccessPromise = null;
        // Check active session on load
        async function init() {
            const { data: { session } } = await supabaseClient.auth.getSession();
            if (session) {
                _activeStudentAuthId = session.user.id;
                handleLoginSuccess(session.user);
            } else {
                if (document.getElementById('login-screen')) {
                    document.getElementById('login-screen').classList.remove('hidden');
                    renderSavedAccountsUI();
                }
            }
            
            // Listen for auth changes natively
            supabaseClient.auth.onAuthStateChange((event, session) => {
                if (event === 'SIGNED_OUT') {
                    _activeStudentAuthId = null;
                    if (window.isExplicitLogout) {
                        showLoginScreen();
                    }
                } else if (event === 'SIGNED_IN' && session) {
                    if (_activeStudentAuthId === session.user.id && !document.getElementById('login-screen')?.classList.contains('hidden') === false) {
                        return; // Already initialized for this active session
                    }
                    _activeStudentAuthId = session.user.id;
                    handleLoginSuccess(session.user);
                }
            });
        }

        // Authentication Handlers
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            errorDiv.style.display = 'none';
            
            const rawIdentifier = document.getElementById('login-email').value.trim();
            const password = document.getElementById('login-password').value;
            
            if (!rawIdentifier || !password) {
                errorDiv.textContent = 'Please enter both credentials.';
                errorDiv.style.display = 'block';
                return;
            }

            // UI Loading state
            const originalBtnText = loginBtn.innerHTML;
            loginBtn.innerHTML = '<i data-lucide="loader-2" class="lucide-loader-2" style="width:18px;height:18px;animation: spin 2s linear infinite;"></i> Authenticating...';
            loginBtn.disabled = true;
            if (window.lucide) lucide.createIcons();
            
            // Auth Request with phone and email single auth support
            const { data, error } = await authenticateStudentCredentials(rawIdentifier, password);
            
            if (error) {
                errorDiv.textContent = error.message === 'Invalid login credentials' 
                    ? 'Invalid login credentials. Please check your mobile/email and password.' 
                    : error.message;
                errorDiv.style.display = 'block';
                loginBtn.innerHTML = originalBtnText;
                loginBtn.disabled = false;
                if (window.lucide) lucide.createIcons();
                return;
            }

            // Reset login button state
            loginBtn.innerHTML = originalBtnText;
            loginBtn.disabled = false;
            lucide.createIcons();

            // Save login credentials for 1-tap quick login
            saveStudentAccount({
                identifier: rawIdentifier,
                email: data.user?.email || rawIdentifier,
                cred: encodeCred(password),
                userId: data.user?.id
            });
        });

        window.isExplicitLogout = false;
        async function handleLogout() {
            if(confirm("Are you sure you want to log out?")) {
                window.isExplicitLogout = true;
                _activeStudentAuthId = null;
                if (window.__studentCache) window.__studentCache.clear();
                try {
                    Object.keys(sessionStorage).forEach(key => {
                        if (key.startsWith('student_')) {
                            sessionStorage.removeItem(key);
                        }
                    });
                } catch (e) {}
                await supabaseClient.auth.signOut();
                showLoginScreen();
            }
        }

        // View Management
        async function handleLoginSuccess(user) {
            if (_loginSuccessPromise) return _loginSuccessPromise;
            _loginSuccessPromise = (async () => {
                loginScreen.classList.add('hidden');
                appContainer.classList.remove('hidden');
                
                // 5-minute boot profile cache (eliminates profiles query + role check RPC)
                const bootCacheKey = 'student_boot_profile_' + user.id;
                let cachedBoot = null;
                try {
                    const raw = sessionStorage.getItem(bootCacheKey);
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (parsed && parsed.profile && (Date.now() - parsed.timestamp < 5 * 60 * 1000)) {
                            cachedBoot = parsed;
                        }
                    }
                } catch (e) {}

                // Fetch Profile Data
                try {
                    let profile = null;
                    if (cachedBoot) {
                        profile = cachedBoot.profile;
                    } else {
                        const { data: profData, error } = await supabaseClient
                            .from('profiles')
                            .select('id, full_name, email, phone, profile_url')
                            .eq('auth_user_id', user.id)
                            .single();
                            
                        if (error) throw error;
                        profile = profData;
                        
                        // Security Check: Verify Role
                        const { data: roleCheck, error: roleError } = await supabaseClient.rpc('get_user_role', { p_profile_id: profile.id });
                        if (roleError) console.error("Role Check Error:", roleError);
                        
                        if (roleCheck !== 'STUDENT') {
                            alert("Access Denied. This portal is for students only.");
                            showLoginScreen();
                            return;
                        }

                        try {
                            sessionStorage.setItem(bootCacheKey, JSON.stringify({
                                profile: profile,
                                timestamp: Date.now()
                            }));
                        } catch (ce) {}
                    }
                    
                    // Enhance saved account entry with profile info
                    saveStudentAccount({
                        userId: user.id,
                        email: user.email,
                        fullName: profile.full_name,
                        avatarUrl: profile.profile_url || ''
                    });

                    populateDashboard(profile, user.email);
                    // fetchAcademicContext will resolve enrolment and then load dashboard with valid context
                    await fetchAcademicContext(profile.id, user.id);
                } catch (err) {
                    console.error("Error fetching profile:", err);
                    populateDashboard(null, user.email);
                }
                
                // Trigger animation
                setTimeout(() => {
                    appContainer.classList.add('visible');
                }, 50);
            })().finally(() => {
                _loginSuccessPromise = null;
            });
            return _loginSuccessPromise;
        }
        
        function showLoginScreen() {
            appContainer.classList.remove('visible');
            setTimeout(() => {
                appContainer.classList.add('hidden');
                loginScreen.classList.remove('hidden');
                document.getElementById('login-password').value = '';
                
                const btn = document.getElementById('login-btn');
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = '<span>Secure Login</span><i data-lucide="arrow-right" style="width: 18px; height: 18px;"></i>';
                }
                renderSavedAccountsUI();
                lucide.createIcons();
            }, 400);
        }

        // Router Logic
        function switchTab(tabId) {
            if (window.__isFeedbackMandatory) {
                const rem = window.__mandatoryRemainingCount || 1;
                const msg = `🔒 Portal Locked: Please evaluate all assigned faculty (${rem} remaining) to access your dashboard.`;
                if (typeof showToast === 'function') {
                    showToast(msg, 'warning');
                }
                return;
            }
            // Hide all views
            document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
            // Remove active state from nav
            document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
            
            // Show target
            const viewEl = document.getElementById('view-' + tabId);
            const navEl = document.getElementById('nav-' + tabId);
            if (viewEl) viewEl.classList.add('active');
            if (navEl) navEl.classList.add('active');

            // Auto-load career tab on first switch
            if (tabId === 'career' && typeof loadCareerData === 'function') {
                const contentArea = document.getElementById('career-content-area');
                if (contentArea && contentArea.children.length === 0) {
                    loadCareerData('Internships');
                }
            }

            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
        window.switchTab = switchTab;

        // Render Data
        function populateDashboard(profile, defaultEmail) {
            if (profile?.institute_id) {
                globalInstituteId = profile.institute_id;
                window.globalInstituteId = profile.institute_id;
            }
            if (profile?.id) {
                window.globalProfileId = profile.id;
            }
            const name = profile?.full_name || 'Student';
            const initial = name.charAt(0).toUpperCase();
            
            document.getElementById('profile-name').textContent = name;
            
            // Handle Custom Avatar and multiple avatar elements
            const savedAvatar = localStorage.getItem('custom_avatar_data_' + (profile?.id || 'default'));
            const headerAvatar = document.getElementById('header-avatar');
            const profileAvatar = document.getElementById('profile-avatar');
            const vidAvatar = document.getElementById('vid-avatar');
            const vidName = document.getElementById('vid-name');
            
            if (vidName) vidName.textContent = name;

            [headerAvatar, profileAvatar, vidAvatar].forEach(el => {
                if(el) {
                    if (savedAvatar) {
                        el.style.backgroundImage = `url(${savedAvatar})`;
                        el.textContent = '';
                    } else {
                        el.style.backgroundImage = 'none';
                        el.textContent = initial;
                    }
                }
            });
            
            // Format email display to hide @gmail.com for mobile/enrolment emails
            let displayEmail = profile?.email || defaultEmail || 'N/A';
            if (displayEmail.endsWith('@gmail.com')) {
                displayEmail = displayEmail.replace('@gmail.com', '');
            }
            document.getElementById('info-email').textContent = displayEmail;
            
            document.getElementById('info-phone').textContent = profile?.phone || 'N/A';
            
            // Update Home Greeting if it exists
            const homeGreetingEl = document.getElementById('home-greeting');
            if (homeGreetingEl) {
                homeGreetingEl.textContent = `Good ${new Date().getHours() < 12 ? 'Morning' : (new Date().getHours() < 17 ? 'Afternoon' : 'Evening')}, ${name.split(' ')[0]} 👋`;
            }        }

        // Fetch Dashboard Overview
        let _loadDashboardDataPromise = null;
        async function loadDashboardData(forceRefresh = false) {
            if (_loadDashboardDataPromise && !forceRefresh) return _loadDashboardDataPromise;
            _loadDashboardDataPromise = (async () => {
                // Set date if element exists
                const today = new Date();
                const dateTopEl = document.getElementById('home-current-date-top');
                if (dateTopEl) {
                    dateTopEl.textContent = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
                }

                try {
                    // Fetch Overall Attendance Alert for Home
                    if (typeof currentEnrolmentId !== 'undefined' && currentEnrolmentId) {
                        const dashCacheKey = 'student_dash_cache_' + currentEnrolmentId;
                        if (!forceRefresh) {
                            try {
                                const raw = sessionStorage.getItem(dashCacheKey);
                                if (raw) {
                                    const parsed = JSON.parse(raw);
                                    if (parsed && (Date.now() - parsed.timestamp < 5 * 60 * 1000)) {
                                        window.globalAttendanceStats = parsed.globalAttendanceStats || { totalHeld: parsed.totalHeld, totalAtt: parsed.totalAtt };
                                        const pStatAtt = document.getElementById('profile-stat-att');
                                        const pStatCls = document.getElementById('profile-stat-cls');
                                        const pStatStrk = document.getElementById('profile-stat-strk');
                                        if (pStatAtt) pStatAtt.textContent = parsed.pct + '%';
                                        if (pStatCls) pStatCls.textContent = parsed.totalHeld;
                                        if (pStatStrk) pStatStrk.textContent = parsed.streakCount;

                                        const alertDiv = document.getElementById('home-attendance-alert');
                                        if (alertDiv) { alertDiv.style.display = 'none'; alertDiv.innerHTML = ''; }
                                        const insightsDiv = document.getElementById('home-overall-insights');
                                        if (insightsDiv) {
                                            insightsDiv.innerHTML = '';
                                            insightsDiv.style.display = 'none';
                                        }
                                        if (window.insightsSliderInterval) {
                                            clearInterval(window.insightsSliderInterval);
                                            window.insightsSliderInterval = null;
                                        }

                                        if (parsed.marqueeTitles) {
                                            const marqueeBox = document.getElementById('home-announcements-marquee');
                                            const marqueeInner = document.getElementById('marquee-text-inner');
                                            if (marqueeBox && marqueeInner) {
                                                marqueeInner.innerHTML = parsed.marqueeTitles + ' &nbsp; • &nbsp; ' + parsed.marqueeTitles;
                                                marqueeBox.style.display = 'flex';
                                            }
                                        }

                                        if (window.lucide) window.lucide.createIcons();
                                        return; // Zero network queries!
                                    }
                                }
                            } catch (ce) {}
                        }

                        let totalAtt = 0;
                        let totalHeld = 0;
                        let aiInsightsHTML = '';
                        let aiInsightsDotsCount = 0;
                    
                    const classId = window.currentClassId;
                    const academicYearId = window.currentAcademicYearId;

                    let rpcDone = false;
                    let myRows = [];
                    try {
                        const { data: matrixData, error: mErr } = await supabaseClient.rpc('get_academic_attendance_matrix', {
                            p_institute_id: window.globalInstituteId || null,
                            p_year_id: academicYearId || null,
                            p_class_id: classId,
                            p_batch_id: null
                        });
                        if (!mErr && matrixData && matrixData.length > 0) {
                            myRows = matrixData.filter(r => r.student_enrolment_id === currentEnrolmentId);
                            if (myRows.length > 0) {
                                myRows.forEach(row => {
                                    totalHeld += parseInt(row.held, 10) || 0;
                                    totalAtt += parseInt(row.attended, 10) || 0;
                                });
                                rpcDone = true;
                            }
                        }
                    } catch (e) {
                        console.warn("Home matrix fetch error:", e);
                    }

                    let dashAssignments = window.__studentSubjects;
                    if (!dashAssignments || dashAssignments.length === 0) {
                        const { data: da } = await supabaseClient
                            .from('student_subjects')
                            .select('id, subject_id, subjects(id, subject_name)')
                            .eq('student_enrolment_id', currentEnrolmentId)
                            .is('deleted_at', null);
                        dashAssignments = da || [];
                        window.__studentSubjects = dashAssignments;
                    }

                    const subjNameMap = {};
                    dashAssignments.forEach(a => {
                        const sId = a.subject_id || a.subjects?.id;
                        if (sId) subjNameMap[sId] = a.subjects?.subject_name || 'Subject';
                    });

                    // --- Calculate AI Insights ---
                    let recentTrendTxt = "Not enough data for a trend.";
                    let topSubjTxt = "Attend classes to see your top subject!";
                    let lowSubjTxt = "";

                    try {
                        // 1. Top and Low Subject from RPC matrix rows
                        if (myRows && myRows.length > 0) {
                            let maxPct = -1; let maxName = '';
                            let minPct = 101; let minName = '';

                            myRows.forEach(st => {
                                const h = parseInt(st.held, 10) || 0;
                                const a = parseInt(st.attended, 10) || 0;
                                const sName = subjNameMap[st.subject_id] || st.student_name || 'Subject';
                                if (h > 0) {
                                    const pctVal = (a / h) * 100;
                                    if (pctVal > maxPct) { maxPct = pctVal; maxName = sName; }
                                    if (pctVal < minPct) { minPct = pctVal; minName = sName; }
                                }
                            });

                            if (maxPct >= 0) topSubjTxt = `Crushing it in ${maxName} with ${Math.round(maxPct)}% attendance!`;
                            if (minPct >= 0 && minPct < 75 && minName !== maxName) lowSubjTxt = `Warning: ${minName} is at ${Math.round(minPct)}%. Focus here!`;
                        }

                        // 2. Recent Trend from last 5 attendance sessions
                        const { data: recentAttRecs } = await supabaseClient
                            .from('attendance_records')
                            .select('status, attendance_sessions!inner(attendance_date, status)')
                            .eq('student_enrolment_id', currentEnrolmentId)
                            .eq('attendance_sessions.status', 'COMPLETED')
                            .is('deleted_at', null)
                            .order('created_at', { ascending: false })
                            .limit(10);

                        if (recentAttRecs && recentAttRecs.length > 0) {
                            const last5 = recentAttRecs.slice(0, 5);
                            let presentInLast5 = last5.filter(r => r.status === 'PRESENT').length;
                            if (presentInLast5 >= 4) recentTrendTxt = `You attended ${presentInLast5} of your last ${last5.length} lectures. Great momentum!`;
                            else if (presentInLast5 >= 2) recentTrendTxt = `You attended ${presentInLast5} of your last ${last5.length} lectures. Keep pushing!`;
                            else recentTrendTxt = `You only attended ${presentInLast5} of your last ${last5.length} lectures. Time to focus!`;
                        }

                        aiInsightsHTML = `
                        <div class="insight-slide" style="background: linear-gradient(135deg, #10b981, #047857); border-radius: 18px; padding: 1.25rem; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 14px 28px rgba(16, 185, 129, 0.2); min-height: 108px;">
                            <div style="display: flex; flex-direction: column; gap: 6px; flex: 1;">
                                <div style="display: flex; align-items: center; gap: 8px;">
                                    <h2 style="font-size: 1.1rem; font-weight: 800; color: white; font-family: var(--font-head); margin: 0;">Recent Trend</h2>
                                    <span style="background: rgba(255,255,255,0.2); color: white; padding: 3px 8px; border-radius: 8px; font-size: 0.6rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;">Last 5</span>
                                </div>
                                <div style="font-size: 0.8rem; font-weight: 600; color: rgba(255,255,255,0.9); margin-top: 4px; line-height: 1.4;">${recentTrendTxt}</div>
                            </div>
                            <div style="width: 48px; height: 48px; background: rgba(255,255,255,0.15); border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-left: 8px;"><span style="font-size: 1.4rem;">📈</span></div>
                        </div>
                        
                        <div class="insight-slide" style="background: linear-gradient(135deg, #8b5cf6, #6d28d9); border-radius: 18px; padding: 1.25rem; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 14px 28px rgba(139, 92, 246, 0.2); min-height: 108px;">
                            <div style="display: flex; flex-direction: column; gap: 6px; flex: 1;">
                                <div style="display: flex; align-items: center; gap: 8px;">
                                    <h2 style="font-size: 1.1rem; font-weight: 800; color: white; font-family: var(--font-head); margin: 0;">Top Performer</h2>
                                    <span style="background: rgba(255,255,255,0.2); color: white; padding: 3px 8px; border-radius: 8px; font-size: 0.6rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;">Subject</span>
                                </div>
                                <div style="font-size: 0.8rem; font-weight: 600; color: rgba(255,255,255,0.9); margin-top: 4px; line-height: 1.4;">${topSubjTxt}</div>
                            </div>
                            <div style="width: 48px; height: 48px; background: rgba(255,255,255,0.15); border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-left: 8px;"><span style="font-size: 1.4rem;">🏆</span></div>
                        </div>`;

                        if (lowSubjTxt) {
                            aiInsightsHTML += `
                            <div class="insight-slide" style="background: linear-gradient(135deg, #be123c, #881337); border-radius: 18px; padding: 1.25rem; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 14px 28px rgba(190, 18, 60, 0.2); min-height: 108px;">
                                <div style="display: flex; flex-direction: column; gap: 6px; flex: 1;">
                                    <div style="display: flex; align-items: center; gap: 8px;">
                                        <h2 style="font-size: 1.1rem; font-weight: 800; color: white; font-family: var(--font-head); margin: 0;">Needs Attention</h2>
                                        <span style="background: rgba(255,255,255,0.2); color: white; padding: 3px 8px; border-radius: 8px; font-size: 0.6rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;">Warning</span>
                                    </div>
                                    <div style="font-size: 0.8rem; font-weight: 600; color: rgba(255,255,255,0.9); margin-top: 4px; line-height: 1.4;">${lowSubjTxt}</div>
                                </div>
                                <div style="width: 48px; height: 48px; background: rgba(255,255,255,0.15); border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-left: 8px;"><span style="font-size: 1.4rem;">⚠️</span></div>
                            </div>`;
                        }

                        aiInsightsDotsCount = lowSubjTxt ? 3 : 2;

                    } catch(e) { console.error("Insight HTML calc error", e); }
                    
                    window.globalAttendanceStats = { totalHeld, totalAtt };

                    const alertDiv = document.getElementById('home-attendance-alert');
                    const insightsDiv = document.getElementById('home-overall-insights');
                    
                    if (alertDiv) {
                        alertDiv.style.display = 'none';
                        alertDiv.innerHTML = '';
                    }

                    // 2. Dark Performance Card & Streak Calculation
                    if (insightsDiv) {
                        let streakCount = 0;
                        try {
                            const { data: streakAtt } = await supabaseClient
                                .from('attendance_records')
                                .select('status, attendance_sessions!inner(attendance_date, status)')
                                .eq('student_enrolment_id', currentEnrolmentId)
                                .eq('status', 'PRESENT')
                                .eq('attendance_sessions.status', 'COMPLETED')
                                .is('deleted_at', null)
                                .order('created_at', { ascending: false })
                                .limit(50);

                            if (streakAtt && streakAtt.length > 0) {
                                const presentDates = [...new Set(streakAtt.map(r => r.attendance_sessions?.attendance_date).filter(Boolean))].sort((a,b) => new Date(b) - new Date(a));
                                if (presentDates.length > 0) {
                                    streakCount = 1;
                                    let checkDate = new Date(presentDates[0]);
                                    checkDate.setHours(0,0,0,0);
                                    
                                    for(let i = 1; i < presentDates.length; i++) {
                                        const prevDate = new Date(presentDates[i]);
                                        prevDate.setHours(0,0,0,0);
                                        const diffTime = Math.abs(checkDate - prevDate);
                                        const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
                                        
                                        if (diffDays === 1 || (diffDays <= 3 && checkDate.getDay() === 1)) {
                                            streakCount++;
                                            checkDate = prevDate;
                                        } else {
                                            break;
                                        }
                                    }
                                    
                                    const today = new Date();
                                    today.setHours(0,0,0,0);
                                    const lastAttended = new Date(presentDates[0]);
                                    lastAttended.setHours(0,0,0,0);
                                    const daysSinceLast = Math.round(Math.abs(today - lastAttended) / (1000 * 60 * 60 * 24));
                                    if (daysSinceLast > 3 || (daysSinceLast > 1 && today.getDay() !== 1 && today.getDay() !== 0 && today.getDay() !== 6)) {
                                        streakCount = 0;
                                    }
                                }
                            }
                        } catch(e) {
                            console.error("Streak calc error", e);
                        }

                        const pct = totalHeld > 0 ? Math.round((totalAtt / totalHeld) * 100) : 0;
                        
                        // Update Profile Stats
                        const pStatAtt = document.getElementById('profile-stat-att');
                        const pStatCls = document.getElementById('profile-stat-cls');
                        const pStatStrk = document.getElementById('profile-stat-strk');
                        if (pStatAtt) pStatAtt.textContent = pct + '%';
                        if (pStatCls) pStatCls.textContent = totalHeld;
                        if (pStatStrk) pStatStrk.textContent = streakCount;

                        const streakHtml = streakCount > 0 
                            ? `<span style="background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.3); padding: 2px 6px; border-radius: 6px; display: inline-flex; align-items: center; gap: 4px;">
                                 <span style="font-size: 0.7rem;">🔥</span>
                                 <span style="color: #fcd34d; font-size: 0.65rem; font-weight: 800; font-family: var(--font-head);">${streakCount} Day Streak</span>
                               </span>`
                            : '';

                        const isWarning = totalHeld > 0 && pct < 75;
                        const cardBg = isWarning ? 'linear-gradient(135deg, #450a0a, #7f1d1d)' : 'linear-gradient(135deg, #2e1d52, #4a2d85)';
                        const cardShadow = isWarning ? '0 0 0 2px #ef4444, 0 14px 28px rgba(127, 29, 29, 0.4)' : '0 14px 28px rgba(46, 29, 82, 0.2), 0 4px 12px rgba(46, 29, 82, 0.1)';
                        const circleColor = isWarning ? '#ef4444' : '#34d399';
                        
                        const circumference = 2 * Math.PI * 20;
                        const offset = circumference - (pct / 100) * circumference;

                        // Assignment Analytics Logic
                        const subjectIds = dashAssignments ? dashAssignments.map(a => a.subjects.id) : [];
                        const { count: totalAssignmentsCount } = await supabaseClient
                            .from('unit_assignments')
                            .select('id', { count: 'exact' })
                            .in('subject_id', subjectIds)
                            .is('deleted_at', null)
                            .limit(1);
                        
                        const { count: completedAssignmentsCount } = await supabaseClient
                            .from('student_assignment_submissions')
                            .select('id', { count: 'exact' })
                            .eq('student_enrolment_id', currentEnrolmentId)
                            .eq('is_completed', true)
                            .limit(1);
                            
                        const assignTotal = totalAssignmentsCount || 0;
                        const assignDone = completedAssignmentsCount || 0;
                        const assignPct = assignTotal > 0 ? Math.round((assignDone / assignTotal) * 100) : 0;
                        
                        let card3Bg = 'linear-gradient(135deg, #0f766e, #14b8a6)';
                        let card3Title = 'Assignments 📝';
                        let card3Desc = '';
                        let card3Icon = '📚';
                        
                        if (assignTotal === 0) {
                            card3Bg = 'linear-gradient(135deg, #475569, #1e293b)';
                            card3Title = 'No Assignments';
                            card3Desc = 'No assignments have been posted for your subjects yet.';
                            card3Icon = '📅';
                        } else if (assignDone === assignTotal) {
                            card3Bg = 'linear-gradient(135deg, #166534, #22c55e)';
                            card3Title = 'All Caught Up ✨';
                            card3Desc = `Awesome! You have completed all <b>${assignTotal}</b> of your assigned tasks.`;
                            card3Icon = '🏆';
                        } else if (assignPct >= 50) {
                            card3Bg = 'linear-gradient(135deg, #0284c7, #3b82f6)';
                            card3Title = 'On Track 🚀';
                            card3Desc = `Keep it up! You've finished <b>${assignDone} out of ${assignTotal}</b> assignments (${assignPct}%).`;
                            card3Icon = '✍️';
                        } else {
                            card3Bg = 'linear-gradient(135deg, #9f1239, #f43f5e)';
                            card3Title = 'Action Needed ⚠️';
                            card3Desc = `You've only completed <b>${assignDone} out of ${assignTotal}</b> assignments. Time to catch up!`;
                            card3Icon = '⏳';
                        }

                        const homeAttStatus = getAttendance75Status(totalAtt, totalHeld);

                        if (insightsDiv) {
                            insightsDiv.innerHTML = '';
                            insightsDiv.style.display = 'none';
                        }
                        if (window.insightsSliderInterval) {
                            clearInterval(window.insightsSliderInterval);
                            window.insightsSliderInterval = null;
                        }
                    }
                    if (window.lucide) window.lucide.createIcons();
                }

                // Fetch Notices Check
                if (globalInstituteId) {
                    const { data: notices, error: nErr } = await supabaseClient
                        .from('notices')
                        .select('id, title, target_roles')
                        .eq('institute_id', globalInstituteId)
                        .eq('is_active', true)
                        .is('deleted_at', null)
                        .order('created_at', { ascending: false })
                        .limit(30);
                        
                    if (!nErr && notices) {
                        const activeNotices = notices.filter(n => !n.target_roles || n.target_roles.length === 0 || n.target_roles.includes('ALL') || n.target_roles.includes('STUDENT'));
                        if (activeNotices.length > 0) {
                            window.latestActiveNotices = activeNotices;
                            if(window.updateNoticeBadge) window.updateNoticeBadge();
                            
                            // Populate Marquee
                            const marqueeBox = document.getElementById('home-announcements-marquee');
                            const marqueeInner = document.getElementById('marquee-text-inner');
                            if (marqueeBox && marqueeInner) {
                                const topNotices = activeNotices.slice(0, 5);
                                const titles = topNotices.map(n => n.title).join(' &nbsp; • &nbsp; ');
                                marqueeInner.innerHTML = titles + ' &nbsp; • &nbsp; ' + titles; 
                                marqueeBox.style.display = 'flex';
                            }
                        }
                    }
                }
                
                    if (typeof currentEnrolmentId !== 'undefined' && currentEnrolmentId) {
                        try {
                            const insightsDiv = document.getElementById('home-overall-insights');
                            const marqueeInner = document.getElementById('marquee-text-inner');
                            sessionStorage.setItem('student_dash_cache_' + currentEnrolmentId, JSON.stringify({
                                insightsHTML: insightsDiv ? insightsDiv.innerHTML : '',
                                globalAttendanceStats: window.globalAttendanceStats,
                                pct: typeof pct !== 'undefined' ? pct : 0,
                                totalHeld: typeof totalHeld !== 'undefined' ? totalHeld : 0,
                                totalAtt: typeof totalAtt !== 'undefined' ? totalAtt : 0,
                                streakCount: typeof streakCount !== 'undefined' ? streakCount : 0,
                                assignDone: typeof assignDone !== 'undefined' ? assignDone : 0,
                                assignTotal: typeof assignTotal !== 'undefined' ? assignTotal : 0,
                                offset: typeof offset !== 'undefined' ? offset : 0,
                                marqueeTitles: marqueeInner ? marqueeInner.innerHTML.split(' &nbsp; • &nbsp; ')[0] : '',
                                timestamp: Date.now()
                            }));
                        } catch (ce) {}
                    }
                } catch(e) {
                    console.error("Error loading dashboard data:", e);
                }
            })().finally(() => {
                _loadDashboardDataPromise = null;
            });
            return _loadDashboardDataPromise;
        }
        
        // Notices Logic
        function openNotices(e) {
            if (e && e.preventDefault) e.preventDefault();
            const curTab = document.querySelector('.view-section.active')?.id?.replace('view-', '') || 'hub';
            window.__overlaySourceTab = curTab;
            const view = document.getElementById('view-notices');
            if (view) {
                view.style.display = 'block';
                document.body.style.overflow = 'hidden';
            }
            const badge = document.getElementById('notice-badge');
            if (badge) badge.style.display = 'none'; // Clear badge on open
            loadNotices();
        }
        
        function closeNotices(e) {
            if (e) {
                if (e.preventDefault) e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
            }
            const view = document.getElementById('view-notices');
            if (view) view.style.display = 'none';
            document.body.style.overflow = '';
            if (typeof window.switchTab === 'function') {
                window.switchTab(window.__overlaySourceTab || 'hub');
            }
            if (typeof window.guardAgainstGhostClick === 'function') window.guardAgainstGhostClick();
        }
        
        async function loadNotices(forceRefresh = false) {
            const container = document.getElementById('notices-list');

            // 1. SWR Cache check: return instant cached notices if fresh (< 3 mins)
            if (!forceRefresh && window.__studentCache?.notices && (Date.now() - window.__studentCache.notices.timestamp < window.__studentCache.ttl)) {
                window.allNotices = window.__studentCache.notices.data;
                window.renderNoticesList(window.allNotices);
                return;
            }

            container.innerHTML = getCardSkeletonHTML(3);
            
            if (!globalInstituteId) {
                container.innerHTML = '<div style="text-align: center; padding: 2rem; color: var(--text-muted);">Please log in to view notices.</div>';
                return;
            }
            
            try {
                const { data, error } = await supabaseClient
                    .from('notices')
                    .select(`
                        id, title, content, created_at, target_roles,
                        profiles!notices_author_id_fkey(full_name)
                    `)
                    .eq('institute_id', globalInstituteId)
                    .eq('is_active', true)
                    .is('deleted_at', null)
                    .order('created_at', { ascending: false });
                
                if (error) throw error;
                
                const filteredData = (data || []).filter(n => !n.target_roles || n.target_roles.length === 0 || n.target_roles.includes('ALL') || n.target_roles.includes('STUDENT')).slice(0, 20);
                
                if (filteredData.length === 0) {
                    container.innerHTML = `
                        <div style="text-align: center; padding: 3rem 1rem;">
                            <div style="width: 64px; height: 64px; border-radius: 50%; background: var(--surface); border: 1px solid var(--border); display: flex; align-items: center; justify-content: center; margin: 0 auto 1rem; color: var(--text-muted);">
                                <i data-lucide="bell-off"></i>
                            </div>
                            <div style="font-weight: 600; color: var(--text-main); margin-bottom: 0.5rem;">No new notices</div>
                            <div style="font-size: 0.85rem; color: var(--text-muted);">You're all caught up!</div>
                        </div>
                    `;
                    lucide.createIcons();
                    return;
                }
                
                // Sort data: URGENT first, then by date
                filteredData.sort((a, b) => {
                    const aUrgent = a.title.toUpperCase().includes('URGENT') || a.title.toUpperCase().includes('EXAM');
                    const bUrgent = b.title.toUpperCase().includes('URGENT') || b.title.toUpperCase().includes('EXAM');
                    if (aUrgent && !bUrgent) return -1;
                    if (!aUrgent && bUrgent) return 1;
                    return new Date(b.created_at) - new Date(a.created_at);
                });
                
                window.allNotices = filteredData;
                // Store in SWR cache
                if (window.__studentCache) {
                    window.__studentCache.notices = {
                        timestamp: Date.now(),
                        data: filteredData
                    };
                }
                window.renderNoticesList(window.allNotices);
                
            } catch (e) {
                console.error("Error loading notices:", e);
                container.innerHTML = '<div style="text-align: center; padding: 2rem; color: #ef4444;">Failed to load notices.</div>';
            }
        }
        
        window.currentNoticeFilter = 'All';
        
        window.setNoticeFilter = function(filter, btnElement) {
            window.currentNoticeFilter = filter;
            const buttons = document.querySelectorAll('.notice-filter-chip');
            buttons.forEach(b => {
                b.style.background = 'rgba(255,255,255,0.15)';
                b.style.color = 'white';
                b.style.border = '1px solid rgba(255,255,255,0.2)';
                b.classList.remove('active');
            });
            if(btnElement) {
                btnElement.style.background = 'white';
                btnElement.style.color = 'var(--brand)';
                btnElement.style.border = 'none';
                btnElement.classList.add('active');
            }
            window.filterNotices();
        };
        
        window.updateNoticeBadge = function() {
            if(!window.latestActiveNotices) return;
            const readNotices = JSON.parse(localStorage.getItem('readNotices') || '[]');
            const unreadCount = window.latestActiveNotices.filter(n => !readNotices.includes(n.id)).length;
            const badge = document.getElementById('notice-badge');
            if(badge) {
                if(unreadCount > 0) {
                    badge.style.display = 'block';
                    badge.textContent = unreadCount > 9 ? '9+' : unreadCount;
                } else {
                    badge.style.display = 'none';
                }
            }
        };
        
        window.filterNotices = function() {
            const query = document.getElementById('notice-search').value.toLowerCase();
            if(!window.allNotices) return;
            const filtered = window.allNotices.filter(n => {
                const matchesQuery = n.title.toLowerCase().includes(query) || (n.content && n.content.toLowerCase().includes(query));
                if (!matchesQuery) return false;
                
                if (window.currentNoticeFilter === 'All') return true;
                if (window.currentNoticeFilter === 'Exam' && (n.title.toLowerCase().includes('exam') || n.title.toLowerCase().includes('test'))) return true;
                if (window.currentNoticeFilter === 'Holiday' && (n.title.toLowerCase().includes('holiday') || n.title.toLowerCase().includes('leave'))) return true;
                if (window.currentNoticeFilter === 'Event' && (n.title.toLowerCase().includes('event') || n.title.toLowerCase().includes('fest') || n.title.toLowerCase().includes('celebration') || n.title.toLowerCase().includes('function'))) return true;
                if (window.currentNoticeFilter === 'Fee' && (n.title.toLowerCase().includes('fee') || n.title.toLowerCase().includes('payment') || n.title.toLowerCase().includes('due'))) return true;
                return false;
            });
            window.renderNoticesList(filtered);
        };
        
        window.renderNoticesList = function(notices) {
            const container = document.getElementById('notices-list');
            if (notices.length === 0) {
                container.innerHTML = `
                    <div style="text-align: center; padding: 3rem 1rem;">
                        <div style="width: 64px; height: 64px; border-radius: 50%; background: var(--surface); border: 1px solid var(--border); display: flex; align-items: center; justify-content: center; margin: 0 auto 1rem; color: var(--text-3);">
                            <i data-lucide="search-x"></i>
                        </div>
                        <div style="font-weight: 600; color: var(--text-1); margin-bottom: 0.5rem;">No notices found</div>
                    </div>
                `;
                if(window.lucide) window.lucide.createIcons();
                return;
            }
            
            let html = '';
            const now = new Date();
            const readNotices = JSON.parse(localStorage.getItem('readNotices') || '[]');
            
            notices.forEach(notice => {
                const createdDate = new Date(notice.created_at);
                const isNew = (now - createdDate) < 86400000;
                const dateStr = createdDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
                const author = notice.profiles?.full_name || 'Admin';
                const initial = author.charAt(0);
                const isUrgent = notice.title.toUpperCase().includes('URGENT') || notice.title.toUpperCase().includes('EXAM');
                const isRead = readNotices.includes(notice.id);
                
                const bgAccent = isUrgent ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.05), rgba(245, 158, 11, 0.05))' : (isNew && !isRead ? 'linear-gradient(135deg, rgba(79, 70, 229, 0.05), rgba(124, 58, 237, 0.02))' : 'white');
                const borderLeft = isUrgent ? '4px solid #ef4444' : (isNew && !isRead ? '4px solid var(--brand)' : '4px solid var(--border)');
                
                const shareText = encodeURIComponent(`*${notice.title}*\n\n${notice.content}\n\n_Shared from OneCollege App_`);
                const shareUrl = `https://wa.me/?text=${shareText}`;
                
                let parsedContent = (notice.content || '');
                const pdfMatch = parsedContent.match(/(https?:\/\/[^\s]+?\.pdf)/i);
                const driveMatch = parsedContent.match(/(https?:\/\/drive\.google\.com[^\s]+)/i);
                const attachmentUrl = pdfMatch ? pdfMatch[1] : (driveMatch ? driveMatch[1] : null);
                parsedContent = parsedContent.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" style="color: var(--brand); font-weight: 600; text-decoration: underline;">$1</a>');
                
                html += `
                    <div id="notice-card-${notice.id}" style="background: ${bgAccent}; border-radius: 16px; padding: 1.25rem; margin-bottom: 1.2rem; border: 1.5px solid ${isUrgent ? 'rgba(239,68,68,0.3)' : 'var(--border)'}; border-left: ${borderLeft}; box-shadow: 0 4px 12px rgba(0,0,0,0.03); position: relative; transition: all 0.3s; opacity: ${isRead ? '0.75' : '1'};">
                        
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1rem;">
                            <div style="display: flex; align-items: center; gap: 0.8rem;">
                                <div style="width: 38px; height: 38px; border-radius: 10px; background: ${isUrgent ? 'linear-gradient(135deg, #ef4444, #f59e0b)' : 'linear-gradient(135deg, var(--brand), #7c3aed)'}; color: white; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 1rem; box-shadow: 0 4px 10px ${isUrgent ? 'rgba(239,68,68,0.3)' : 'rgba(79,70,229,0.3)'};">
                                    ${initial}
                                </div>
                                <div style="display: flex; flex-direction: column;">
                                    <div style="font-weight: 800; color: var(--text-1); font-size: 0.9rem; font-family: var(--font-head); margin-bottom: 2px;">${author}</div>
                                    <div style="font-size: 0.65rem; color: var(--text-3); font-weight: 600;">${dateStr}</div>
                                </div>
                            </div>
                            <div style="display: flex; gap: 6px;">
                                ${isUrgent ? '<span style="background: #fef2f2; color: #ef4444; padding: 4px 8px; border-radius: 20px; font-size: 0.6rem; font-weight: 800; letter-spacing: 0.05em; border: 1px solid #fecaca; box-shadow: 0 2px 8px rgba(239,68,68,0.15); display: flex; align-items: center; gap: 4px;"><i data-lucide="siren" style="width:10px; height:10px;"></i> URGENT</span>' : ''}
                                ${isNew && !isRead ? `<span id="notice-new-badge-${notice.id}" style="background: #fef2f2; color: #ef4444; padding: 4px 8px; border-radius: 20px; font-size: 0.6rem; font-weight: 800; letter-spacing: 0.05em; border: 1px solid #fecaca; box-shadow: 0 2px 8px rgba(239,68,68,0.15);">NEW</span>` : ''}
                            </div>
                        </div>
                        
                        <h3 style="font-size: 1.05rem; font-weight: 800; color: var(--text-1); margin-bottom: 0.5rem; line-height: 1.3; font-family: var(--font-head);">${notice.title}</h3>
                        
                        <div id="notice-content-${notice.id}" style="font-size: 0.85rem; color: var(--text-2); line-height: 1.5; margin: 0; white-space: pre-wrap; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; text-overflow: ellipsis; transition: all 0.3s;">${parsedContent}</div>
                        
                        ${attachmentUrl ? `<a href="${attachmentUrl}" target="_blank" style="display: flex; align-items: center; justify-content: center; gap: 8px; background: linear-gradient(135deg, var(--brand), #7c3aed); color: white; border-radius: 12px; padding: 0.8rem; margin-top: 1rem; text-decoration: none; font-weight: 800; font-size: 0.85rem; box-shadow: 0 4px 12px rgba(79,70,229,0.3);"><i data-lucide="paperclip" style="width:16px; height:16px;"></i> View Attachment</a>` : ''}
                        
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 0.8rem; padding-top: 0.8rem; border-top: 1px solid var(--border);">
                            <a href="${shareUrl}" target="_blank" style="background: #eef2ff; color: var(--brand); border: 1px solid rgba(79,70,229,0.2); padding: 6px 12px; font-size: 0.7rem; font-weight: 800; cursor: pointer; display: flex; align-items: center; gap: 6px; border-radius: 8px; text-decoration: none; transition: all 0.2s;"><i data-lucide="share-2" style="width:14px; height:14px;"></i> Share</a>
                            
                            <button id="notice-btn-${notice.id}" onclick="toggleNotice('${notice.id}')" style="background: transparent; color: var(--brand); border: none; padding: 4px 8px; font-size: 0.75rem; font-weight: 800; cursor: pointer; display: flex; align-items: center; gap: 4px; border-radius: 6px;">Read More <i data-lucide="chevron-down" style="width:14px; height:14px;"></i></button>
                        </div>
                    </div>
                `;
            });
            container.innerHTML = html;

            if(window.lucide) window.lucide.createIcons();
        };

        // Expose toggle function globally
        window.toggleNotice = function(id) {
            const contentDiv = document.getElementById('notice-content-' + id);
            const btn = document.getElementById('notice-btn-' + id);
            if (!contentDiv || !btn) return;
            
            if (contentDiv.style.display === '-webkit-box') {
                contentDiv.style.display = 'block';
                contentDiv.style.webkitLineClamp = 'unset';
                btn.innerHTML = 'Show Less <i data-lucide="chevron-up" style="width:14px; height:14px;"></i>';
                
                // Smart Read Tracking
                let readNotices = JSON.parse(localStorage.getItem('readNotices') || '[]');
                if(!readNotices.includes(id)) {
                    readNotices.push(id);
                    localStorage.setItem('readNotices', JSON.stringify(readNotices));
                    const badge = document.getElementById('notice-new-badge-' + id);
                    if (badge) badge.style.display = 'none';
                    const card = document.getElementById('notice-card-' + id);
                    if (card) {
                        card.style.opacity = '0.75';
                        card.style.borderLeft = '4px solid var(--border)';
                        card.style.background = 'white';
                    }
                    if(window.updateNoticeBadge) window.updateNoticeBadge();
                }
            } else {
                contentDiv.style.display = '-webkit-box';
                contentDiv.style.webkitLineClamp = '3';
                btn.innerHTML = 'Read More <i data-lucide="chevron-down" style="width:14px; height:14px;"></i>';
            }
            if(window.lucide) window.lucide.createIcons();
        };

        // Hub Search Filtering
        window.filterHubApps = function() {
            const query = document.getElementById('hubSearchInput').value.toLowerCase();
            const cards = document.querySelectorAll('.hub-card');
            cards.forEach(card => {
                const title = card.querySelector('h3') ? card.querySelector('h3').innerText.toLowerCase() : '';
                const desc = card.querySelector('p') ? card.querySelector('p').innerText.toLowerCase() : '';
                if (title.includes(query) || desc.includes(query)) {
                    card.style.display = '';
                } else {
                    card.style.display = 'none';
                }
            });
        };

        // Attendance Overlay Logic
        function openAttendance(e) {
            if (e && e.preventDefault) e.preventDefault();
            const curTab = document.querySelector('.view-section.active')?.id?.replace('view-', '') || 'hub';
            window.__overlaySourceTab = curTab;
            const view = document.getElementById('view-attendance');
            if (view) {
                view.style.display = 'block';
                document.body.style.overflow = 'hidden';
            }
            const dateInput = document.getElementById('att-filter-date');
            if (dateInput && !dateInput.value) {
                dateInput.value = new Date().toISOString().split('T')[0];
            }
            if (typeof loadDateAttendance === 'function') loadDateAttendance();
            if (typeof loadSubjectWiseAttendance === 'function') loadSubjectWiseAttendance();
            if (typeof window.loadAttendanceHeatmap === 'function') window.loadAttendanceHeatmap();
        }
        function closeAttendance(e) {
            if (e) {
                if (e.preventDefault) e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
            }
            const view = document.getElementById('view-attendance');
            if (view) view.style.display = 'none';
            document.body.style.overflow = '';
            if (typeof window.switchTab === 'function') {
                window.switchTab(window.__overlaySourceTab || 'hub');
            }
            if (typeof window.guardAgainstGhostClick === 'function') window.guardAgainstGhostClick();
        }
        function switchAttTab(tab) {
            const btnDate = document.getElementById('tab-att-date');
            const btnSub = document.getElementById('tab-att-sub');
            const contentDate = document.getElementById('att-content-date');
            const contentSub = document.getElementById('att-content-sub');

            // Reset both to inactive
            [btnDate, btnSub].forEach(b => {
                b.style.background = 'transparent';
                b.style.color = 'var(--text-3)';
                b.style.boxShadow = 'none';
            });
            if(tab === 'date') {
                btnDate.style.background = 'linear-gradient(135deg, #2a1b4a, #422776)';
                btnDate.style.color = 'white';
                btnDate.style.boxShadow = '0 4px 12px rgba(42, 27, 74, 0.25)';
                contentDate.style.display = 'block';
                contentSub.style.display = 'none';
            } else {
                btnSub.style.background = 'linear-gradient(135deg, #2a1b4a, #422776)';
                btnSub.style.color = 'white';
                btnSub.style.boxShadow = '0 4px 12px rgba(42, 27, 74, 0.25)';
                contentSub.style.display = 'block';
                contentDate.style.display = 'none';
            }
        }

        // Syllabus Overlay Logic
        async function openSyllabus(e) {
            if (e && e.preventDefault) e.preventDefault();
            const curTab = document.querySelector('.view-section.active')?.id?.replace('view-', '') || 'hub';
            window.__overlaySourceTab = curTab;
            const view = document.getElementById('view-syllabus');
            if (view) {
                view.style.display = 'block';
                document.body.style.overflow = 'hidden';
            }
            const filter = document.getElementById('syl-subject-filter');
            const container = document.getElementById('syl-subject-container');
            if (typeof loadSubjectSyllabus === 'function') {
                if (!filter || filter.children.length === 0 || !window.sylSubMap || (container && container.innerText.includes('Loading'))) {
                    await loadSubjectSyllabus();
                }
            }
            if (typeof loadDateSyllabus === 'function') {
                const sylDateInput = document.getElementById('syl-filter-date');
                if (sylDateInput && !sylDateInput.value) {
                    sylDateInput.value = new Date().toISOString().split('T')[0];
                }
                loadDateSyllabus();
            }
        }
        function closeSyllabus(e) {
            if (e) {
                if (e.preventDefault) e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
            }
            const view = document.getElementById('view-syllabus');
            if (view) view.style.display = 'none';
            document.body.style.overflow = '';
            if (typeof window.switchTab === 'function') {
                window.switchTab(window.__overlaySourceTab || 'hub');
            }
            if (typeof window.guardAgainstGhostClick === 'function') window.guardAgainstGhostClick();
        }
        function switchSylTab(tab) {
            const btnOverall = document.getElementById('tab-syl-overall');
            const btnDate = document.getElementById('tab-syl-date');
            const contentOverall = document.getElementById('syl-content-overall');
            const contentDate = document.getElementById('syl-content-date');
            
            // Reset both to inactive
            [btnOverall, btnDate].forEach(b => {
                b.style.background = 'transparent';
                b.style.color = 'var(--text-3)';
                b.style.boxShadow = 'none';
            });
            if(tab === 'overall') {
                btnOverall.style.background = 'linear-gradient(135deg, #2a1b4a, #422776)';
                btnOverall.style.color = 'white';
                btnOverall.style.boxShadow = '0 4px 12px rgba(42, 27, 74, 0.25)';
                contentOverall.style.display = 'block';
                contentDate.style.display = 'none';
            } else {
                btnDate.style.background = 'linear-gradient(135deg, #2a1b4a, #422776)';
                btnDate.style.color = 'white';
                btnDate.style.boxShadow = '0 4px 12px rgba(42, 27, 74, 0.25)';
                contentDate.style.display = 'block';
                contentOverall.style.display = 'none';
            }
        }

        // --- ACADEMIC DATA FETCHING ---
        let currentEnrolmentId = null;
        let currentClassId = null;
        window.sylSubMap = {};
        let _academicContextPromise = null;

        async function fetchAcademicContext(profileId, userId = null, forceRefresh = false) {
            if (_academicContextPromise && !forceRefresh) return _academicContextPromise;
            _academicContextPromise = (async () => {
                const contextCacheKey = 'student_academic_context_' + profileId;
                let cachedContext = null;
                if (!forceRefresh) {
                    try {
                        const raw = sessionStorage.getItem(contextCacheKey);
                        if (raw) {
                            const parsed = JSON.parse(raw);
                            if (parsed && parsed.enrolment && (Date.now() - parsed.timestamp < 5 * 60 * 1000)) {
                                cachedContext = parsed;
                            }
                        }
                    } catch (e) {}
                }

                try {
                    let data = null;
                    let yearName = null;
                    let instituteName = null;

                    if (cachedContext) {
                        data = [cachedContext.enrolment];
                        yearName = cachedContext.yearName;
                        instituteName = cachedContext.instituteName;
                        window.__studentSubjects = cachedContext.subjects || [];
                    } else {
                        const { data: enrData, error } = await supabaseClient
                            .from('student_enrolments')
                            .select(`
                                id, class_id, institute_id, roll_no, semester_id, academic_year_id, department_id,
                                student_admissions!inner(profile_id, admission_no),
                                semesters(semester_name),
                                departments(department_name),
                                classes(class_name),
                                student_batches(batch_id, batches(batch_name), deleted_at)
                            `)
                            .eq('student_admissions.profile_id', profileId)
                            .is('deleted_at', null)
                            .limit(1);

                        if (error) throw error;
                        data = enrData;
                    }
                    
                    if (data && data.length > 0) {
                        window.currentStudentEnrolmentData = data[0];
                        currentEnrolmentId = data[0].id;
                        window.currentEnrolmentId = data[0].id;
                        currentClassId = data[0].class_id;
                        window.currentClassId = data[0].class_id;
                        window.currentAcademicYearId = data[0].academic_year_id;
                        window.currentSemesterId = data[0].semester_id;
                        window.currentDepartmentId = data[0].department_id;
                        if (!globalInstituteId && data[0].institute_id) {
                            globalInstituteId = data[0].institute_id;
                            window.globalInstituteId = data[0].institute_id;
                        }

                        // Cache active batch ids in memory
                        const rawBatches = data[0].student_batches || [];
                        window.myBatchIds = rawBatches.filter(sb => sb.deleted_at === null).map(sb => sb.batch_id).filter(Boolean);
                        
                        // Update academic info in saved account
                        if (userId) {
                            saveStudentAccount({
                                userId: userId,
                                rollNo: data[0].roll_no,
                                className: data[0].classes?.class_name
                            });
                        }
                        
                        // Populate Academic Details in Profile UI
                        const deptEl = document.getElementById('info-department');
                        const classEl = document.getElementById('info-class');
                        const batchEl = document.getElementById('info-batch');
                        
                        if (deptEl) deptEl.textContent = data[0].departments?.department_name || 'N/A';
                        if (classEl) classEl.textContent = data[0].classes?.class_name || 'N/A';
                        
                        let batchNames = 'N/A';
                        if (data[0].student_batches && data[0].student_batches.length > 0) {
                            const activeBatches = data[0].student_batches.filter(sb => sb.deleted_at === null);
                            batchNames = activeBatches.map(sb => sb.batches?.batch_name).filter(Boolean).join(', ') || 'N/A';
                        }
                        if (batchEl) batchEl.textContent = batchNames;
                        
                        // Populate Virtual ID
                        const vidCourse = document.getElementById('vid-course');
                        const vidRoll = document.getElementById('vid-roll');
                        const vidClass = document.getElementById('vid-class');
                        const vidSemester = document.getElementById('vid-semester');
                        const vidInstitute = document.getElementById('vid-institute');
                        const vidYear = document.getElementById('vid-year');
                        const vidQrcode = document.getElementById('vid-qrcode');
                        
                        if (vidCourse) vidCourse.textContent = (data[0].departments?.department_name || 'N/A') + ' • ' + batchNames;
                        if (vidRoll) vidRoll.textContent = data[0].roll_no || data[0].student_admissions?.admission_no || 'Not Assigned';
                        if (vidClass) vidClass.textContent = data[0].classes?.class_name || 'N/A';
                        if (vidSemester) vidSemester.textContent = data[0].semesters?.semester_name || 'Active';
                        if (vidYear) vidYear.textContent = yearName || 'Current';
                        if (vidInstitute && instituteName) vidInstitute.textContent = instituteName;
                        
                        if (!cachedContext) {
                            if (data[0].academic_year_id && vidYear) {
                                try {
                                    const yrRes = await supabaseClient.from('academic_years').select('year_name').eq('id', data[0].academic_year_id).single();
                                    if (yrRes.data && yrRes.data.year_name) {
                                        yearName = yrRes.data.year_name;
                                        vidYear.textContent = yearName;
                                    }
                                } catch (e) {}
                            }

                            if (vidInstitute && globalInstituteId) {
                                try {
                                    const res = await supabaseClient.from('institutes').select('institute_name').eq('id', globalInstituteId).single();
                                    if (res.data && res.data.institute_name) {
                                        instituteName = res.data.institute_name;
                                        vidInstitute.textContent = instituteName;
                                    }
                                } catch (e) {}
                            }
                        }
                        
                        if (vidQrcode && !vidQrcode.hasChildNodes()) {
                            try {
                                new QRCode(vidQrcode, {
                                    text: `Student:${window.globalProfileId}|Enrolment:${currentEnrolmentId}`,
                                    width: 80,
                                    height: 80,
                                    colorDark : "#111111",
                                    colorLight : "#ffffff",
                                    correctLevel : QRCode.CorrectLevel.M
                                });
                            } catch(e) { console.error("QR Error", e); }
                        }
                        
                        // Set default dates to today
                        const today = new Date().toISOString().split('T')[0];
                        const attDate = document.getElementById('att-filter-date');
                        if (attDate) attDate.value = today;
                        const sylDate = document.getElementById('syl-filter-date');
                        if (sylDate) sylDate.value = today;
                        const homeDate = document.getElementById('home-date-picker');
                        if (homeDate) homeDate.value = today;
                        
                        // Fetch assigned subjects ONCE and share across all modules
                        if (!cachedContext) {
                            try {
                                const { data: stdSubjData } = await supabaseClient
                                    .from('student_subjects')
                                    .select('id, subject_id, subjects(id, subject_name, subject_code)')
                                    .eq('student_enrolment_id', currentEnrolmentId)
                                    .is('deleted_at', null);
                                window.__studentSubjects = stdSubjData || [];
                            } catch (subErr) {
                                console.warn("Subjects fetch note:", subErr);
                            }

                            // Save academic context in sessionStorage for 5 minutes (eliminates 4 queries on reload)
                            try {
                                sessionStorage.setItem(contextCacheKey, JSON.stringify({
                                    enrolment: data[0],
                                    yearName: yearName,
                                    instituteName: instituteName,
                                    subjects: window.__studentSubjects || [],
                                    timestamp: Date.now()
                                }));
                            } catch (ce) {}
                        }

                        // Check and enforce 100% Mandatory Faculty Feedback Gate FIRST
                        const isMandatoryLocked = await checkAndEnforceMandatoryFeedback();

                        // If student is locked behind mandatory feedback, DEFER dashboard data fetching.
                        // This prevents 8-10 wasted database queries, zero-egress, and avoids server CPU spikes
                        // when thousands of students log in simultaneously during feedback campaigns!
                        if (!isMandatoryLocked) {
                            loadDashboardData();
                            renderMiniCalendar(today);
                            checkUrgentAssignments();
                            loadDailySchedule();
                        } else {
                            window.__dashboardDeferred = true;
                        }
                    } else {
                        console.log("No active enrolment found");
                        loadDashboardData();
                    }
                } catch(e) {
                    console.error("Error fetching academic context:", e);
                    loadDashboardData();
                }
            })().finally(() => {
                _academicContextPromise = null;
            });
            return _academicContextPromise;
        }

        function formatTime12(timeStr) {
            if(!timeStr) return '';
            const [h,m] = timeStr.split(':');
            let hour = parseInt(h);
            const ampm = hour >= 12 ? 'PM' : 'AM';
            hour = hour % 12;
            if(hour === 0) hour = 12;
            const hourStr = hour < 10 ? '0' + hour : hour;
            return `${hourStr}:${m} ${ampm}`;
        }

        function attNavDate(offset) {
            const dateInput = document.getElementById('att-filter-date');
            if (!dateInput) return;
            let current = new Date(dateInput.value);
            if (isNaN(current)) current = new Date();
            current.setDate(current.getDate() + offset);
            dateInput.value = current.toISOString().split('T')[0];
            loadDateAttendance();
        }

        function attSetDate(type) {
            const dateInput = document.getElementById('att-filter-date');
            if (!dateInput) return;
            const now = new Date();
            if (type === 'yesterday') {
                now.setDate(now.getDate() - 1);
            }
            dateInput.value = now.toISOString().split('T')[0];
            
            document.querySelectorAll('.att-chip').forEach(el => {
                if (el.dataset.type === type) {
                    el.style.background = 'var(--brand)';
                    el.style.color = 'white';
                    el.style.border = 'none';
                } else {
                    el.style.background = 'transparent';
                    el.style.color = 'var(--text-4)';
                    el.style.border = '1.5px solid var(--border)';
                }
            });
            
            loadDateAttendance();
        }

        // Attendance Loaders
        let _dateAttendancePromise = null;
        async function loadDateAttendance(forceRefresh = false) {
            if(!currentEnrolmentId) return;
            const container = document.getElementById('date-records-container');
            const dateStr = document.getElementById('att-filter-date')?.value;
            if(!dateStr) return;

            if (_dateAttendancePromise && !forceRefresh) return _dateAttendancePromise;

            _dateAttendancePromise = (async () => {
                const dateAttCacheKey = 'student_date_att_' + currentEnrolmentId + '_' + dateStr;
                if (!forceRefresh) {
                    try {
                        const raw = sessionStorage.getItem(dateAttCacheKey);
                        if (raw) {
                            const parsed = JSON.parse(raw);
                            if (parsed && parsed.html && (Date.now() - parsed.timestamp < 5 * 60 * 1000)) {
                                if (container) container.innerHTML = parsed.html;
                                if (window.lucide) lucide.createIcons();
                                return; // Zero network queries!
                            }
                        }
                    } catch (ce) {}
                }

                container.innerHTML = getCardSkeletonHTML(3);

            try {
                const { data, error } = await supabaseClient
                    .from('attendance_records')
                    .select(`
                        status,
                        attendance_sessions!inner (
                            attendance_date, start_time, end_time, lecture_count,
                            teacher_assignments!inner (
                                subjects ( subject_name ),
                                classes ( class_name )
                            )
                        )
                    `)
                    .eq('student_enrolment_id', currentEnrolmentId)
                    .eq('attendance_sessions.attendance_date', dateStr)
                    .is('deleted_at', null);

                if (error) throw error;

                if (!data || data.length === 0) {
                    container.innerHTML = `
                        <div style="text-align:center; padding: 3rem 1rem;">
                            <div style="width:60px;height:60px;border-radius:18px;background:var(--surface-3);display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;color:var(--text-4);">
                                <i data-lucide="calendar-x" style="width:28px;height:28px;"></i>
                            </div>
                            <div style="font-size:0.95rem;font-weight:800;color:var(--text-2);font-family:var(--font-head);margin-bottom:4px;">No Classes Found</div>
                            <div style="font-size:0.8rem;color:var(--text-4);">No sessions recorded for this date.</div>
                        </div>`;
                    lucide.createIcons();
                    return;
                }

                // Sort by start time
                data.sort((a,b) => {
                    const tA = a.attendance_sessions.start_time || '00:00';
                    const tB = b.attendance_sessions.start_time || '00:00';
                    return tA.localeCompare(tB);
                });

                let total = 0;
                let present = 0;
                data.forEach(r => {
                    const lc = 1;
                    total += lc;
                    if (r.status === 'PRESENT') present += lc;
                });
                const absent = total - present;
                const pct = total > 0 ? Math.round((present/total)*100) : 0;
                const summaryColor = pct < 75 ? 'var(--rose)' : 'var(--emerald)';
                const summaryBg = pct < 75 ? 'var(--rose-soft)' : 'var(--emerald-soft)';

                let html = `
                    <!-- Summary Banner -->
                    <div style="background: white; border-radius: 16px; padding: 1rem 1.25rem; margin-bottom: 1rem; border: 1.5px solid var(--border); display: flex; align-items: center; justify-content: space-between;">
                        <div style="display:flex; gap:1.25rem;">
                            <div style="text-align:center;">
                                <div style="font-size:1.4rem;font-weight:800;color:var(--emerald);font-family:var(--font-head);line-height:1;">${present}</div>
                                <div style="font-size:0.62rem;font-weight:700;color:var(--text-4);text-transform:uppercase;letter-spacing:0.06em;font-family:var(--font-head);margin-top:3px;">Present</div>
                            </div>
                            <div style="width:1px;background:var(--border);"></div>
                            <div style="text-align:center;">
                                <div style="font-size:1.4rem;font-weight:800;color:var(--rose);font-family:var(--font-head);line-height:1;">${absent}</div>
                                <div style="font-size:0.62rem;font-weight:700;color:var(--text-4);text-transform:uppercase;letter-spacing:0.06em;font-family:var(--font-head);margin-top:3px;">Absent</div>
                            </div>
                            <div style="width:1px;background:var(--border);"></div>
                            <div style="text-align:center;">
                                <div style="font-size:1.4rem;font-weight:800;color:var(--text-1);font-family:var(--font-head);line-height:1;">${total}</div>
                                <div style="font-size:0.62rem;font-weight:700;color:var(--text-4);text-transform:uppercase;letter-spacing:0.06em;font-family:var(--font-head);margin-top:3px;">Classes</div>
                            </div>
                        </div>
                        <div style="background:${summaryBg};color:${summaryColor};font-size:1.1rem;font-weight:800;font-family:var(--font-head);padding:8px 14px;border-radius:12px;">${pct}%</div>
                    </div>

                    <div style="font-size:0.63rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--text-4);font-family:var(--font-head);margin-bottom:0.5rem;padding-left:2px;">Sessions</div>
                    <div style="display:flex;flex-direction:column;gap:0.4rem;">
                `;

                data.forEach((rec, idx) => {
                    const session = rec.attendance_sessions;
                    const ta = session.teacher_assignments;
                    const subject = ta.subjects ? ta.subjects.subject_name : 'Unknown Subject';
                    const isPresent = rec.status === 'PRESENT';
                    const statusColor = isPresent ? 'var(--emerald)' : 'var(--rose)';
                    const statusBg = isPresent ? 'var(--emerald-soft)' : 'var(--rose-soft)';
                    const statusIcon = isPresent ? 'circle-check' : 'circle-x';
                    const time = (session.start_time && session.end_time)
                        ? `${formatTime12(session.start_time)} – ${formatTime12(session.end_time)}`
                        : session.start_time ? formatTime12(session.start_time) : 'N/A';

                    html += `
                        <div style="display:flex;align-items:center;gap:0.7rem;background:white;border-radius:13px;padding:0.7rem 0.9rem;border:1.5px solid var(--border);">
                            <div style="width:32px;height:32px;border-radius:9px;background:${statusBg};color:${statusColor};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                                <i data-lucide="${statusIcon}" style="width:16px;height:16px;"></i>
                            </div>
                            <div style="flex:1;min-width:0;">
                                <div style="font-size:0.85rem;font-weight:700;color:var(--text-1);font-family:var(--font-head);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${subject}</div>
                                <div style="font-size:0.68rem;font-weight:500;color:var(--text-4);margin-top:2px;">${time}</div>
                            </div>
                            <div style="font-size:0.65rem;font-weight:800;background:${statusBg};color:${statusColor};padding:3px 9px;border-radius:20px;font-family:var(--font-head);letter-spacing:0.04em;white-space:nowrap;">${isPresent ? 'PRESENT' : 'ABSENT'}</div>
                        </div>
                    `;
                });

                html += `</div>`;
                container.innerHTML = html;
                try {
                    sessionStorage.setItem(dateAttCacheKey, JSON.stringify({ html: html, timestamp: Date.now() }));
                } catch (ce) {}
                lucide.createIcons();
            } catch(e) {
                console.error(e);
                container.innerHTML = '<div style="text-align:center;padding:2rem;color:var(--rose);font-size:0.9rem;">Error loading attendance.</div>';
            }
            })().finally(() => {
                _dateAttendancePromise = null;
            });
            return _dateAttendancePromise;
        }

        let _subjectWiseAttPromise = null;
        async function loadSubjectWiseAttendance(forceRefresh = false) {
            if(!currentEnrolmentId) return;
            const container = document.getElementById('subject-records-container');
            if(!container) return;

            const now = Date.now();
            const attCacheKey = `student_subject_att_${currentEnrolmentId}`;
            if (!forceRefresh) {
                try {
                    const cachedStr = sessionStorage.getItem(attCacheKey);
                    if (cachedStr) {
                        const parsed = JSON.parse(cachedStr);
                        if (now - (parsed._ts || 0) < 5 * 60 * 1000 && parsed.data) {
                            window.subjectAttendanceData = parsed.data.statsMap;
                            renderSubjectWiseAttendanceUI(container, parsed.data);
                            return;
                        }
                    }
                } catch(e) {}
            }

            const cache = window.__studentCache;
            if (!forceRefresh && cache && cache.attendance && (now - (cache.attendanceTime || 0) < cache.ttl)) {
                window.subjectAttendanceData = cache.attendance.statsMap;
                renderSubjectWiseAttendanceUI(container, cache.attendance);
                return;
            }

            if (_subjectWiseAttPromise && !forceRefresh) {
                return _subjectWiseAttPromise;
            }

            container.innerHTML = getCardSkeletonHTML(3);

            _subjectWiseAttPromise = (async () => {
            try {
                // 1. Fetch assigned subjects (re-use in-memory context)
                let assignments = window.__studentSubjects;
                if (!assignments || assignments.length === 0) {
                    const { data: aData, error: taErr } = await supabaseClient
                        .from('student_subjects')
                        .select('id, subjects(id, subject_name, subject_code)')
                        .eq('student_enrolment_id', currentEnrolmentId)
                        .is('deleted_at', null);

                    if (taErr) throw taErr;
                    assignments = aData || [];
                    window.__studentSubjects = assignments;
                }

                if (!assignments || assignments.length === 0) {
                    container.innerHTML = '<div style="text-align:center; padding: 2rem; color: var(--text-4); font-size:0.9rem;">No subjects assigned yet.</div>';
                    return;
                }

                // 2. Resolve class, academic year, and batches from memory
                const classId = window.currentClassId;
                const academicYearId = window.currentAcademicYearId;
                const myBatchIds = window.myBatchIds || [];

                const subjectIds = assignments.map(a => a.subject_id || a.subjects?.id).filter(Boolean);

                // 3. Fetch Accurate Attendance Stats using centralized get_academic_attendance_matrix RPC
                let totalAllHeld = 0;
                let totalAllAttended = 0;

                // Build a map of stats based on ALL assigned subjects
                const statsMap = {};
                assignments.forEach(ta => {
                    if (ta.subjects) {
                        statsMap[ta.subjects.id] = {
                            subject_id: ta.subjects.id,
                            name: ta.subjects.subject_name,
                            code: ta.subjects.subject_code,
                            held: 0,
                            attended: 0,
                            history: null // To be lazy-loaded later
                        };
                    }
                });

                let rpcSucceeded = false;
                try {
                    const { data: matrixData, error: mErr } = await supabaseClient.rpc('get_academic_attendance_matrix', {
                        p_institute_id: window.globalInstituteId || null,
                        p_year_id: academicYearId || null,
                        p_class_id: classId,
                        p_batch_id: null
                    });
                    if (!mErr && matrixData && matrixData.length > 0) {
                        const myRows = matrixData.filter(r => r.student_enrolment_id === currentEnrolmentId);
                        if (myRows.length > 0) {
                            myRows.forEach(row => {
                                if (!statsMap[row.subject_id]) {
                                    const found = assignments.find(a => (a.subject_id || a.subjects?.id) === row.subject_id);
                                    statsMap[row.subject_id] = {
                                        subject_id: row.subject_id,
                                        name: found?.subjects?.subject_name || row.student_name || 'Subject',
                                        code: found?.subjects?.subject_code || '',
                                        held: 0,
                                        attended: 0,
                                        history: null
                                    };
                                }
                                statsMap[row.subject_id].held = parseInt(row.held, 10) || 0;
                                statsMap[row.subject_id].attended = parseInt(row.attended, 10) || 0;
                            });
                            rpcSucceeded = true;
                        }
                    }
                } catch (rpcErr) {
                    console.warn("RPC matrix error in student dashboard, fallback to direct query:", rpcErr);
                }

                if (!rpcSucceeded) {
                    const { data: validSessions, error: vsErr } = await supabaseClient
                        .from('attendance_sessions')
                        .select('id, teacher_assignments!inner(subject_id, batch_id, class_id, academic_year_id)')
                        .eq('status', 'COMPLETED')
                        .is('deleted_at', null)
                        .eq('teacher_assignments.class_id', classId)
                        .eq('teacher_assignments.academic_year_id', academicYearId)
                        .in('teacher_assignments.subject_id', subjectIds);

                    if (!vsErr && validSessions) {
                        const validSessIds = [];
                        const sessMap = {};
                        validSessions.forEach(sess => {
                            const subId = sess.teacher_assignments.subject_id;
                            const taBatch = sess.teacher_assignments.batch_id;
                            if (subId && statsMap[subId] && (!taBatch || myBatchIds.includes(taBatch))) {
                                validSessIds.push(sess.id);
                                sessMap[sess.id] = subId;
                                statsMap[subId].held += 1;
                            }
                        });

                        if (validSessIds.length > 0) {
                            const { data: attRecs } = await supabaseClient
                                .from('attendance_records')
                                .select('attendance_session_id, status')
                                .eq('student_enrolment_id', currentEnrolmentId)
                                .in('attendance_session_id', validSessIds)
                                .is('deleted_at', null);

                            if (attRecs) {
                                attRecs.forEach(r => {
                                    const subId = sessMap[r.attendance_session_id];
                                    if (subId && statsMap[subId] && (r.status === 'PRESENT' || r.status === 'LATE')) {
                                        statsMap[subId].attended += 1;
                                    }
                                });
                            }
                        }
                    }
                }

                // Calculate totals from the accurate per-subject counts
                Object.values(statsMap).forEach(s => {
                    totalAllHeld += s.held;
                    totalAllAttended += s.attended;
                });
                
                // Store globally for the drill-down modal
                window.subjectAttendanceData = statsMap;

                const overallPct = totalAllHeld > 0 ? Math.round((totalAllAttended/totalAllHeld)*100) : 0;

                // Calculate streak (reuse from home logic)
                let attStreakCount = 0;
                try {
                    const { data: attRecords } = await supabaseClient
                        .from('attendance_records')
                        .select('status, attendance_sessions!inner(attendance_date)')
                        .eq('student_enrolment_id', currentEnrolmentId);
                    if (attRecords && attRecords.length > 0) {
                        const presentDatesSet = new Set();
                        attRecords.forEach(r => {
                            if (r.status === 'PRESENT' && r.attendance_sessions?.attendance_date) {
                                presentDatesSet.add(r.attendance_sessions.attendance_date);
                            }
                        });
                        const presentDates = Array.from(presentDatesSet).sort((a,b) => new Date(b) - new Date(a));
                        if (presentDates.length > 0) {
                            attStreakCount = 1;
                            let checkDate = new Date(presentDates[0]);
                            checkDate.setHours(0,0,0,0);
                            for(let i = 1; i < presentDates.length; i++) {
                                const prevDate = new Date(presentDates[i]);
                                prevDate.setHours(0,0,0,0);
                                const diffDays = Math.round(Math.abs(checkDate - prevDate) / (1000*60*60*24));
                                if (diffDays === 1 || (diffDays <= 3 && checkDate.getDay() === 1)) {
                                    attStreakCount++;
                                    checkDate = prevDate;
                                } else break;
                            }
                            const today = new Date(); today.setHours(0,0,0,0);
                            const lastAtt = new Date(presentDates[0]); lastAtt.setHours(0,0,0,0);
                            const daysSince = Math.round(Math.abs(today - lastAtt) / (1000*60*60*24));
                            if (daysSince > 3) attStreakCount = 0;
                        }
                    }
                } catch(e) { console.error("Streak calc", e); }

                const attendancePayload = {
                    statsMap,
                    totalAllHeld,
                    totalAllAttended,
                    overallPct,
                    attStreakCount
                };

                try {
                    sessionStorage.setItem(attCacheKey, JSON.stringify({ _ts: Date.now(), data: attendancePayload }));
                } catch(e) {}

                if (window.__studentCache) {
                    window.__studentCache.attendance = attendancePayload;
                    window.__studentCache.attendanceTime = Date.now();
                }

                renderSubjectWiseAttendanceUI(container, attendancePayload);
            } catch(e) {
                console.error(e);
                container.innerHTML = '<div style="text-align:center;padding:2rem;color:var(--rose);font-size:0.9rem;">Error loading attendance.</div>';
            }
            })().finally(() => {
                _subjectWiseAttPromise = null;
            });
            return _subjectWiseAttPromise;
        }

        function renderSubjectWiseAttendanceUI(container, { statsMap, totalAllHeld, totalAllAttended, overallPct, attStreakCount }) {
            const isWarn = totalAllHeld > 0 && overallPct < 75;
            const insBg = isWarn ? 'linear-gradient(135deg, #450a0a, #7f1d1d)' : 'linear-gradient(135deg, #2e1d52, #4a2d85)';
            const insShadow = isWarn ? '0 0 0 2px #ef4444, 0 14px 28px rgba(127, 29, 29, 0.4)' : '0 14px 28px rgba(46, 29, 82, 0.2), 0 4px 12px rgba(46, 29, 82, 0.1)';
            const insCircleColor = isWarn ? '#ef4444' : '#34d399';
            const insCircum = 2 * Math.PI * 26;
            const insOffset = insCircum - (overallPct / 100) * insCircum;
            const streakBadge = attStreakCount > 0 
                ? `<span style="background:rgba(245,158,11,0.15);border:1px solid rgba(245,158,11,0.3);padding:2px 6px;border-radius:6px;display:inline-flex;align-items:center;gap:4px;">
                     <span style="font-size:0.7rem;">🔥</span>
                     <span style="color:#fcd34d;font-size:0.65rem;font-weight:800;font-family:var(--font-head);">${attStreakCount} Day Streak</span>
                   </span>` : '';

            const subOverallStatus = getAttendance75Status(totalAllAttended, totalAllHeld);

            let html = `
                <!-- Insights Card -->
                <div style="margin-bottom:1.25rem; background:${insBg}; border-radius:18px; padding:1.25rem; display:flex; align-items:center; justify-content:space-between; box-shadow:${insShadow};">
                    <div style="display:flex;flex-direction:column;gap:6px;flex:1;">
                        <div style="display:flex;align-items:center;gap:8px;">
                            <h2 style="font-size:1.1rem;font-weight:800;color:white;font-family:var(--font-head);margin:0;">My Insights</h2>
                            <span style="background:rgba(255,255,255,0.15);color:white;padding:3px 8px;border-radius:8px;font-size:0.6rem;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;">Overall</span>
                        </div>
                        <div style="font-size:0.75rem;font-weight:600;color:rgba(255,255,255,0.7);display:flex;align-items:center;gap:6px;">
                            <span>${totalAllAttended} / ${totalAllHeld} Attended</span>
                            ${streakBadge}
                        </div>
                        <div style="font-size:0.73rem;font-weight:700;color:${subOverallStatus.color};margin-top:4px;line-height:1.35;">
                            ${subOverallStatus.text}
                        </div>
                    </div>
                    <div style="position:relative;width:68px;height:68px;flex-shrink:0;">
                        <svg width="68" height="68" viewBox="0 0 68 68" style="transform:rotate(-90deg);">
                            <circle cx="34" cy="34" r="26" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="6" />
                            <circle cx="34" cy="34" r="26" fill="none" stroke="${insCircleColor}" stroke-width="6" stroke-linecap="round"
                                    style="stroke-dasharray:${insCircum};stroke-dashoffset:${insCircum};transition:stroke-dashoffset 1.2s cubic-bezier(0.22,1,0.36,1);"
                                    id="att-insights-circle" />
                        </svg>
                        <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;">
                            <span style="font-size:1.1rem;font-weight:900;color:white;font-family:var(--font-head);line-height:1;">${overallPct}<span style="font-size:0.6rem;">%</span></span>
                        </div>
                    </div>
                </div>

                <div style="font-size:0.65rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--text-4);font-family:var(--font-head);margin-bottom:0.75rem;padding-left:4px;">By Subject</div>
                <div style="display:flex;flex-direction:column;">
            `;
            
            const subjects = Object.values(statsMap);

            // Sort by percentage ascending (most at-risk first)
            subjects.sort((a,b) => {
                const pA = a.held > 0 ? (a.attended/a.held) : 1;
                const pB = b.held > 0 ? (b.attended/b.held) : 1;
                return pA - pB;
            });

            const subjectGradients = [
                'linear-gradient(135deg, #2e1d52, #4a2d85)',
                'linear-gradient(135deg, #1e3a5f, #2d6aa5)',
                'linear-gradient(135deg, #1a4731, #276749)',
                'linear-gradient(135deg, #4a1942, #7c2d6e)',
                'linear-gradient(135deg, #3b1d0e, #7c4a1e)',
                'linear-gradient(135deg, #1e2a4a, #3b5998)',
                'linear-gradient(135deg, #2d1b4e, #6b3fa0)',
                'linear-gradient(135deg, #0f3443, #1a6b5a)',
                'linear-gradient(135deg, #4a1a2e, #8b2252)',
                'linear-gradient(135deg, #1a2940, #2c5282)',
                'linear-gradient(135deg, #2d2b1e, #6b6320)',
                'linear-gradient(135deg, #1a3c34, #2f7366)',
            ];

            subjects.forEach((stats, idx) => {
                const subStatus = getAttendance75Status(stats.attended, stats.held);
                const pct = subStatus.pct !== undefined ? subStatus.pct : (stats.held > 0 ? Math.round((stats.attended / stats.held) * 100) : 0);
                const isLow = subStatus.isLow;
                const sName = stats.name || 'Unknown';
                const grad = subjectGradients[idx % subjectGradients.length];
                const circleColor = isLow ? '#ef4444' : '#34d399';
                const statusText = subStatus.shortText;
                const statusColor = subStatus.color;
                const cCircum = 2 * Math.PI * 20;
                const cOffset = cCircum - (pct / 100) * cCircum;

                html += `
                    <button onclick="openSubjectAttendanceHistory('${stats.subject_id}')" style="all:unset;display:flex;align-items:center;justify-content:space-between;width:100%;box-sizing:border-box;cursor:pointer;background:${grad};border-radius:16px;padding:1rem 1.15rem;margin-bottom:0.6rem;box-shadow:0 8px 20px rgba(0,0,0,0.12);animation: slideUp 0.3s ease forwards; opacity: 0; animation-delay: ${idx * 0.05}s; -webkit-tap-highlight-color: transparent;transition:transform 0.2s;" onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='none'">
                        <div style="flex:1;min-width:0;">
                            <div style="font-size:0.88rem;font-weight:800;color:white;font-family:var(--font-head);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${sName}</div>
                            <div style="font-size:0.68rem;font-weight:600;color:rgba(255,255,255,0.55);margin-top:5px;">${stats.attended} / ${stats.held} Attended</div>
                            <div style="font-size:0.68rem;font-weight:700;color:${statusColor};margin-top:3px;">${statusText}</div>
                        </div>
                        <div style="position:relative;width:48px;height:48px;flex-shrink:0;">
                            <svg width="48" height="48" viewBox="0 0 48 48" style="transform:rotate(-90deg);">
                                <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="4" />
                                <circle cx="24" cy="24" r="20" fill="none" stroke="${circleColor}" stroke-width="4" stroke-linecap="round" style="stroke-dasharray:${cCircum};stroke-dashoffset:${cOffset};" />
                            </svg>
                            <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;">
                                <span style="font-size:0.72rem;font-weight:900;color:white;font-family:var(--font-head);">${pct}%</span>
                            </div>
                        </div>
                    </button>
                `;
            });

            html += `</div>`;
            container.innerHTML = html;
            lucide.createIcons();

            // Animate the insights circle
            setTimeout(() => {
                const insCircle = document.getElementById('att-insights-circle');
                if (insCircle) insCircle.style.strokeDashoffset = insOffset;
            }, 100);
        }

        // --- NEW: Subject Attendance History Drill-Down ---
        window.subjectHistoryState = { subjectId: null, filter: 'ALL', page: 1, limit: 15 };

        window.openSubjectAttendanceHistory = async function(subjectId) {
            window.subjectHistoryState = { subjectId, filter: 'ALL', page: 1, limit: 15 };
            
            let modal = document.getElementById('subject-history-modal');
            if(!modal) {
                modal = document.createElement('div');
                modal.id = 'subject-history-modal';
                modal.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.5);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);z-index:3000;display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity 0.25s ease;';
                modal.onclick = (e) => { if(e.target === modal) closeSubjectAttendanceHistory(); };
                
                const content = document.createElement('div');
                content.id = 'subject-history-content';
                content.style.cssText = 'background:var(--surface);width:100%;max-width:480px;height:85vh;border-radius:28px 28px 0 0;display:flex;flex-direction:column;transform:translateY(100%);transition:transform 0.35s cubic-bezier(0.2,1,0.3,1);box-shadow:0 -10px 40px rgba(0,0,0,0.1);';
                
                modal.appendChild(content);
                document.body.appendChild(modal);
            }
            
            const content = document.getElementById('subject-history-content');
            content.innerHTML = '<div style="flex:1;display:flex;align-items:center;justify-content:center;"><i data-lucide="loader-2" style="animation: spin 1s linear infinite; width:32px; height:32px; color:var(--text-3);"></i></div>';
            
            modal.style.display = 'flex';
            setTimeout(() => {
                modal.style.opacity = '1';
                if (content) content.style.transform = 'translateY(0)';
                lucide.createIcons();
            }, 10);
            
            const histCacheKey = `student_sub_hist_${currentEnrolmentId}_${subjectId}`;
            if (!window.subjectAttendanceData[subjectId].history) {
                try {
                    const cachedStr = sessionStorage.getItem(histCacheKey);
                    if (cachedStr) {
                        const parsed = JSON.parse(cachedStr);
                        if (Date.now() - (parsed._ts || 0) < 5 * 60 * 1000 && parsed.data) {
                            window.subjectAttendanceData[subjectId].history = parsed.data;
                            window.renderSubjectAttendanceHistory();
                            return;
                        }
                    }
                } catch(e) {}

                try {
                    // Reuse in-memory academic context
                    let classId = window.currentClassId || currentClassId;
                    let academicYearId = window.currentAcademicYearId || currentAcademicYearId;
                    let myBatchIds = window.myBatchIds || [];

                    if (!classId || !academicYearId) {
                        const { data: enr } = await supabaseClient.from('student_enrolments').select('class_id, academic_year_id').eq('id', currentEnrolmentId).single();
                        if (enr) {
                            classId = enr.class_id;
                            academicYearId = enr.academic_year_id;
                        }
                    }

                    if (!window.myBatchIds) {
                        const { data: batches } = await supabaseClient.from('student_batches').select('batch_id').eq('student_enrolment_id', currentEnrolmentId).is('deleted_at', null);
                        myBatchIds = batches ? batches.map(b => b.batch_id) : [];
                    }

                    let activeBatchSet = new Set(myBatchIds);

                    // Also include theory batches for the class so whole division sessions match
                    if (classId) {
                        try {
                            const { data: theoryBatches } = await supabaseClient
                                .from('batches')
                                .select('id')
                                .eq('class_id', classId)
                                .eq('batch_type', 'THEORY')
                                .is('deleted_at', null);
                            if (theoryBatches) theoryBatches.forEach(b => activeBatchSet.add(b.id));
                        } catch (e) {}
                    }

                    const allActiveBatchIds = Array.from(activeBatchSet);

                    const { data: sessions, error } = await supabaseClient
                        .from('attendance_sessions')
                        .select(`
                            id, attendance_date, start_time, end_time, lecture_count, status,
                            teacher_assignments!inner (
                                subject_id, batch_id, class_id, academic_year_id,
                                profiles!teacher_assignments_profile_id_fkey(full_name)
                            )
                        `)
                        .eq('status', 'COMPLETED')
                        .eq('teacher_assignments.subject_id', subjectId)
                        .eq('teacher_assignments.class_id', classId)
                        .is('deleted_at', null);

                    if (error) throw error;

                    const validSess = sessions ? sessions.filter(s => {
                        const ta = Array.isArray(s.teacher_assignments) ? s.teacher_assignments[0] : s.teacher_assignments;
                        if (!ta) return false;
                        const taYear = ta.academic_year_id;
                        const matchYear = !taYear || !academicYearId || taYear === academicYearId;
                        const taBatch = ta.batch_id;
                        const matchBatch = !taBatch || allActiveBatchIds.includes(taBatch);
                        return matchYear && matchBatch;
                    }) : [];
                    const validSessIds = validSess.map(s => s.id);

                    let recs = [];
                    if (validSessIds.length > 0) {
                        const { data: attRecs } = await supabaseClient
                            .from('attendance_records')
                            .select('attendance_session_id, status')
                            .eq('student_enrolment_id', currentEnrolmentId)
                            .in('attendance_session_id', validSessIds)
                            .is('deleted_at', null);
                        recs = attRecs || [];
                    }
                    const recMap = {};
                    recs.forEach(r => recMap[r.attendance_session_id] = r.status);

                    // Also probe direct student attendance records for this subject in case of division/batch overrides
                    try {
                        const { data: directRecs } = await supabaseClient
                            .from('attendance_records')
                            .select(`
                                attendance_session_id, status,
                                attendance_sessions!inner (
                                    id, attendance_date, start_time, end_time, lecture_count, status,
                                    teacher_assignments!inner (
                                        subject_id, batch_id, class_id, academic_year_id,
                                        profiles!teacher_assignments_profile_id_fkey(full_name)
                                    )
                                )
                            `)
                            .eq('student_enrolment_id', currentEnrolmentId)
                            .eq('attendance_sessions.status', 'COMPLETED')
                            .eq('attendance_sessions.teacher_assignments.subject_id', subjectId)
                            .is('deleted_at', null);

                        if (directRecs && directRecs.length > 0) {
                            directRecs.forEach(dr => {
                                const sess = dr.attendance_sessions;
                                if (sess && !validSessIds.includes(sess.id)) {
                                    validSess.push(sess);
                                    validSessIds.push(sess.id);
                                    recMap[sess.id] = dr.status;
                                }
                            });
                        }
                    } catch (dErr) {
                        console.warn("Direct attendance records lookup note:", dErr);
                    }

                    const hist = validSess.map(session => {
                        const recStatus = recMap[session.id];
                        let finalStatus = 'ABSENT';
                        if (recStatus && recStatus === 'PRESENT') {
                            finalStatus = 'PRESENT';
                        }
                        const ta = Array.isArray(session.teacher_assignments) ? session.teacher_assignments[0] : session.teacher_assignments;
                        const prof = ta?.profiles ? (Array.isArray(ta.profiles) ? ta.profiles[0] : ta.profiles) : null;

                        return {
                            date: session.attendance_date,
                            start_time: session.start_time,
                            end_time: session.end_time,
                            teacher: prof ? prof.full_name : 'Teacher',
                            status: finalStatus,
                            lecture_count: 1
                        };
                    });
                    window.subjectAttendanceData[subjectId].history = hist;
                    try {
                        sessionStorage.setItem(histCacheKey, JSON.stringify({ _ts: Date.now(), data: hist }));
                    } catch(e) {}
                } catch(e) {
                    console.error("Error loading history:", e);
                    window.subjectAttendanceData[subjectId].history = [];
                }
            }
            
            window.renderSubjectAttendanceHistory();
        };

        window.renderSubjectAttendanceHistory = function() {
            const data = window.subjectAttendanceData ? window.subjectAttendanceData[window.subjectHistoryState.subjectId] : null;
            if(!data) return;
            if(!data.history) {
                // If history was cleared (e.g. by background refresh), re-fetch it
                window.openSubjectAttendanceHistory(window.subjectHistoryState.subjectId);
                return;
            }

            let history = [...data.history].sort((a,b) => new Date(b.date) - new Date(a.date));
            
            if (window.subjectHistoryState.filter === 'PRESENT') {
                history = history.filter(h => h.status === 'PRESENT');
            } else if (window.subjectHistoryState.filter === 'ABSENT') {
                history = history.filter(h => h.status === 'ABSENT');
            }

            const totalItems = history.length;
            const currentCount = window.subjectHistoryState.page * window.subjectHistoryState.limit;
            history = history.slice(0, currentCount);
            
            let historyHtml = '';
            if(history.length === 0) {
                historyHtml = '<div style="text-align:center;padding:4rem 1rem;color:var(--text-4);font-size:0.9rem;font-weight:600;"><i data-lucide="calendar-x" style="width:32px;height:32px;margin-bottom:10px;opacity:0.5;"></i><br>No lectures found for this filter.</div>';
            } else {
                history.forEach(h => {
                    const isPresent = h.status === 'PRESENT';
                    const icon = isPresent ? 'check-circle-2' : 'x-circle';
                    const col = isPresent ? 'var(--emerald)' : 'var(--rose)';
                    const bg = isPresent ? 'var(--emerald-soft)' : 'var(--rose-soft)';
                    const dStr = h.date ? new Date(h.date).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'}) : 'Unknown Date';
                    
                    const tStart = h.start_time ? formatTime12(h.start_time) : '';
                    const tEnd = h.end_time ? formatTime12(h.end_time) : '';
                    let timeStr = tStart;
                    if(tStart && tEnd) timeStr = `${tStart} - ${tEnd}`;

                    historyHtml += `
                        <div style="display:flex;align-items:center;gap:0.9rem;padding:0.85rem 1.25rem;border-bottom:1px solid var(--border);transition:background 0.2s;" onmouseover="this.style.background='var(--bg)'" onmouseout="this.style.background='transparent'">
                            <div style="flex:1;min-width:0;">
                                <div style="display:flex;align-items:center;gap:6px;font-size:0.88rem;font-weight:700;color:var(--text-1);font-family:var(--font-head);flex-wrap:wrap;">
                                    ${dStr}
                                    <span style="font-size:0.7rem;font-weight:600;color:var(--text-3);">• ${timeStr || 'N/A'}</span>
                                    
                                </div>
                                <div style="font-size:0.72rem;color:var(--text-3);font-weight:600;margin-top:4px;display:flex;align-items:center;gap:4px;">
                                    <i data-lucide="user" style="width:12px;height:12px;"></i> ${h.teacher}
                                </div>
                            </div>
                            <div style="font-size:0.68rem;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:${col};padding:5px 12px;background:${bg};border-radius:20px;white-space:nowrap;border:1px solid ${col}20;">
                                ${isPresent ? 'Present' : 'Absent'}
                            </div>
                        </div>
                    `;
                });
            }

            if (currentCount < totalItems) {
                historyHtml += `
                    <div style="padding: 1.5rem; text-align: center;">
                        <button onclick="window.subjectHistoryState.page++; window.renderSubjectAttendanceHistory()" style="background:var(--brand);color:white;border:none;padding:0.75rem 1.5rem;border-radius:12px;font-size:0.8rem;font-weight:700;cursor:pointer;font-family:var(--font-head);transition:all 0.2s;" onmouseover="this.style.opacity=0.9" onmouseout="this.style.opacity=1">
                            Load More
                        </button>
                    </div>
                `;
            } else if (history.length > 0) {
                historyHtml += `<div style="text-align:center;padding:1.5rem;font-size:0.75rem;color:var(--text-4);">End of records</div>`;
            }
            
            const pct = data.held > 0 ? Math.round((data.attended/data.held)*100) : 0;
            const pCol = pct < 75 ? 'var(--rose)' : 'var(--emerald)';
            const modalStatus = typeof getAttendance75Status === 'function' 
                ? getAttendance75Status(data.attended, data.held)
                : { text: pct >= 75 ? '✨ Above 75%' : '⚠️ Below 75%', color: pct >= 75 ? '#34d399' : '#fca5a5', badgeBg: 'rgba(255,255,255,0.1)' };
            
            const fAll = window.subjectHistoryState.filter === 'ALL';
            const fPre = window.subjectHistoryState.filter === 'PRESENT';
            const fAbs = window.subjectHistoryState.filter === 'ABSENT';
            
            const tabStyle = "padding:0.5rem 1rem;border-radius:10px;font-size:0.7rem;font-weight:700;cursor:pointer;border:none;transition:all 0.2s;flex:1;";

            const content = document.getElementById('subject-history-content');

            const hCircum = 2 * Math.PI * 20;
            const hOffset = hCircum - (pct / 100) * hCircum;

            content.innerHTML = `
                <div style="background:linear-gradient(135deg,#2a1b4a,#422776);border-radius:28px 28px 0 0;padding:1.25rem 1.5rem 1rem;position:relative;">
                    <button onclick="closeSubjectAttendanceHistory()" style="position:absolute;top:1rem;right:1rem;width:36px;height:36px;border-radius:10px;background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.2);color:white;display:flex;align-items:center;justify-content:center;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);transition:all 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.2)'" onmouseout="this.style.background='rgba(255,255,255,0.12)'">
                        <i data-lucide="x" style="width:16px;height:16px;"></i>
                    </button>
                    <div style="font-size:0.6rem;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;color:rgba(255,255,255,0.5);font-family:var(--font-head);margin-bottom:6px;">Lecture History</div>
                    <div style="font-size:1.15rem;font-weight:800;color:white;font-family:var(--font-head);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:3rem;">${data.name}</div>
                    <div style="display:flex;align-items:center;gap:1rem;margin-top:1rem;">
                        <div style="position:relative;width:48px;height:48px;flex-shrink:0;">
                            <svg width="48" height="48" viewBox="0 0 48 48" style="transform:rotate(-90deg);">
                                <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="4" />
                                <circle cx="24" cy="24" r="20" fill="none" stroke="${pCol}" stroke-width="4" stroke-linecap="round" style="stroke-dasharray:${hCircum};stroke-dashoffset:${hOffset};" />
                            </svg>
                            <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;">
                                <span style="font-size:0.75rem;font-weight:900;color:white;font-family:var(--font-head);">${pct}%</span>
                            </div>
                        </div>
                        <div style="display:flex;gap:1.5rem;">
                            <div><div style="font-size:1.1rem;font-weight:900;color:white;font-family:var(--font-head);line-height:1;">${data.attended}</div><div style="font-size:0.6rem;font-weight:600;color:rgba(255,255,255,0.5);margin-top:2px;">Present</div></div>
                            <div><div style="font-size:1.1rem;font-weight:900;color:#fca5a5;font-family:var(--font-head);line-height:1;">${data.held - data.attended}</div><div style="font-size:0.6rem;font-weight:600;color:rgba(255,255,255,0.5);margin-top:2px;">Absent</div></div>
                            <div><div style="font-size:1.1rem;font-weight:900;color:rgba(255,255,255,0.8);font-family:var(--font-head);line-height:1;">${data.held}</div><div style="font-size:0.6rem;font-weight:600;color:rgba(255,255,255,0.5);margin-top:2px;">Total</div></div>
                        </div>
                    </div>
                    <div style="margin-top:0.75rem;padding:5px 12px;border-radius:10px;background:${modalStatus.badgeBg};color:${modalStatus.color};font-size:0.72rem;font-weight:700;display:inline-flex;align-items:center;gap:6px;width:fit-content;font-family:var(--font-head);">
                        ${modalStatus.text}
                    </div>
                </div>
                <div style="padding:0.75rem 1.25rem;background:white;border-bottom:1px solid var(--border);">
                    <div style="background:var(--surface-2);border-radius:10px;padding:3px;display:flex;gap:3px;">
                        <button onclick="window.subjectHistoryState.filter='ALL'; window.subjectHistoryState.page=1; window.renderSubjectAttendanceHistory()" style="${tabStyle} ${fAll ? 'background:linear-gradient(135deg,#2a1b4a,#422776);color:white;box-shadow:0 4px 10px rgba(42,27,74,0.25);' : 'background:transparent;color:var(--text-3);'}">All</button>
                        <button onclick="window.subjectHistoryState.filter='PRESENT'; window.subjectHistoryState.page=1; window.renderSubjectAttendanceHistory()" style="${tabStyle} ${fPre ? 'background:linear-gradient(135deg,#2a1b4a,#422776);color:white;box-shadow:0 4px 10px rgba(42,27,74,0.25);' : 'background:transparent;color:var(--text-3);'}">Present</button>
                        <button onclick="window.subjectHistoryState.filter='ABSENT'; window.subjectHistoryState.page=1; window.renderSubjectAttendanceHistory()" style="${tabStyle} ${fAbs ? 'background:linear-gradient(135deg,#2a1b4a,#422776);color:white;box-shadow:0 4px 10px rgba(42,27,74,0.25);' : 'background:transparent;color:var(--text-3);'}">Absent</button>
                    </div>
                </div>
                <div style="flex:1;overflow-y:auto;padding-bottom:2rem;">
                    ${historyHtml}
                </div>
            `;
            
            lucide.createIcons();
        };

        window.closeSubjectAttendanceHistory = function() {
            const modal = document.getElementById('subject-history-modal');
            const content = document.getElementById('subject-history-content');
            if(modal && content) {
                modal.style.opacity = '0';
                content.style.transform = 'translateY(100%)';
                setTimeout(() => {
                    modal.style.display = 'none';
                }, 350);
            }
        };

        // Syllabus Loaders
        let _fetchSyllabusPromise = null;
        async function fetchStudentSyllabusData(forceRefresh = false) {
            if(!currentEnrolmentId) return null;

            const sylCacheKey = `student_syllabus_${currentEnrolmentId}`;
            const now = Date.now();
            if (!forceRefresh) {
                try {
                    const cachedStr = sessionStorage.getItem(sylCacheKey);
                    if (cachedStr) {
                        const parsed = JSON.parse(cachedStr);
                        if (now - (parsed._ts || 0) < 5 * 60 * 1000 && parsed.data) {
                            return parsed.data;
                        }
                    }
                } catch(e) {}
            }

            const cache = window.__studentCache;
            if (!forceRefresh && cache && cache.syllabus && (now - (cache.syllabusTime || 0) < cache.ttl)) {
                return cache.syllabus;
            }

            if (_fetchSyllabusPromise && !forceRefresh) {
                return _fetchSyllabusPromise;
            }

            _fetchSyllabusPromise = (async () => {
            try {
                let classId = currentClassId || window.currentClassId;
                let academicYearId = currentAcademicYearId || window.currentAcademicYearId;
                let batchIds = window.myBatchIds || [];

                if (!classId || !academicYearId) {
                    const { data: enr } = await supabaseClient
                        .from('student_enrolments')
                        .select('class_id, academic_year_id')
                        .eq('id', currentEnrolmentId)
                        .single();
                    if(!enr) return null;
                    classId = enr.class_id;
                    academicYearId = enr.academic_year_id;
                }

                if (!window.myBatchIds) {
                    const { data: batches } = await supabaseClient
                        .from('student_batches')
                        .select('batch_id')
                        .eq('student_enrolment_id', currentEnrolmentId)
                        .is('deleted_at', null);
                    batchIds = batches ? batches.map(b => b.batch_id) : [];
                }

                let subjectIds = [];
                let subjectsObj = {};

                if (window.__studentSubjects && window.__studentSubjects.length > 0) {
                    window.__studentSubjects.forEach(s => {
                        const sub = s.subjects || s;
                        if (sub && sub.id) {
                            subjectIds.push(sub.id);
                            subjectsObj[sub.id] = sub.subject_name;
                        }
                    });
                } else {
                    const { data: taData, error: taErr } = await supabaseClient
                        .from('student_subjects')
                        .select('subjects(id, subject_name)')
                        .eq('student_enrolment_id', currentEnrolmentId)
                        .is('deleted_at', null);
                    if(taErr || !taData || taData.length === 0) return null;

                    taData.forEach(ta => {
                        if (ta.subjects) {
                            subjectIds.push(ta.subjects.id);
                            subjectsObj[ta.subjects.id] = ta.subjects.subject_name;
                        }
                    });
                }

                if (subjectIds.length === 0) return null;

                // Fetch TA ids matching the student
                const { data: assignments } = await supabaseClient
                    .from('teacher_assignments')
                    .select('id, subject_id, batch_id')
                    .eq('class_id', classId)
                    .eq('academic_year_id', academicYearId)
                    .in('subject_id', subjectIds)
                    .is('deleted_at', null);
                    
                let validTaIds = [];
                if(assignments) {
                    assignments.forEach(a => {
                        if(!a.batch_id || batchIds.includes(a.batch_id)) validTaIds.push(a.id);
                    });
                }

                // Fetch base syllabus units
                const { data: baseUnits, error: unitsErr } = await supabaseClient
                    .from('syllabus_units')
                    .select('id, subject_id, unit_name')
                    .in('subject_id', subjectIds)
                    .is('deleted_at', null);
                    
                if(unitsErr) throw unitsErr;

                // Fetch progress for these units and valid TA ids
                let progressMap = {};
                if (validTaIds.length > 0 && baseUnits && baseUnits.length > 0) {
                    const { data: progData } = await supabaseClient
                        .from('syllabus_progress')
                        .select('unit_id, total_percent')
                        .in('teacher_assignment_id', validTaIds)
                        .is('deleted_at', null);
                        
                    if (progData) {
                        progData.forEach(p => {
                            const val = parseFloat(p.total_percent) || 0;
                            if (!progressMap[p.unit_id] || val > progressMap[p.unit_id]) {
                                progressMap[p.unit_id] = val;
                            }
                        });
                    }
                }

                // Fetch syllabus topics for student transparency
                let topicsData = [];
                try {
                    const { data: tData } = await supabaseClient
                        .from('syllabus_topics')
                        .select('id, unit_id, topic_no, topic_title, is_completed, completed_at')
                        .in('subject_id', subjectIds)
                        .is('deleted_at', null)
                        .order('topic_no', { ascending: true });
                    if (tData) topicsData = tData;
                } catch(e) {}

                // Reconstruct unitsData format expected by callers
                const unitsData = baseUnits ? baseUnits.map(u => ({
                    id: u.id,
                    subject_id: u.subject_id,
                    unit_name: u.unit_name,
                    current_percent: progressMap[u.id] || 0
                })) : [];

                const unitIds = unitsData.map(u => u.id);
                const result = { subjectsObj, unitsData, unitIds, topicsData };

                try {
                    sessionStorage.setItem(sylCacheKey, JSON.stringify({ _ts: Date.now(), data: result }));
                } catch(e) {}

                if (window.__studentCache) {
                    window.__studentCache.syllabus = result;
                    window.__studentCache.syllabusTime = Date.now();
                }
                return result;
            } finally {
                _fetchSyllabusPromise = null;
            }
            })();

            return _fetchSyllabusPromise;
        }

                window.setSylSelectedSubId = function(id) {
            window.sylSelectedSubId = id;
            const filter = document.getElementById('syl-subject-filter');
            Array.from(filter.children).forEach(btn => {
                if (btn.getAttribute('onclick').includes(id)) {
                    btn.style.background = 'linear-gradient(135deg, #2e1d52, #4a2d85)';
                    btn.style.color = 'white';
                    btn.style.borderColor = 'transparent';
                    btn.style.boxShadow = '0 6px 16px rgba(46, 29, 82, 0.3)';
                    btn.style.transform = 'translateY(-2px)';
                } else {
                    btn.style.background = 'var(--surface-1)';
                    btn.style.color = 'var(--text-2)';
                    btn.style.borderColor = 'var(--border)';
                    btn.style.boxShadow = 'none';
                    btn.style.transform = 'none';
                }
            });
            window.renderSubjectSyllabus();
        };

        async function loadSubjectSyllabus() {
            const container = document.getElementById('syl-subject-container');
            container.innerHTML = getCardSkeletonHTML(3);

            try {
                const sylData = await fetchStudentSyllabusData();
                if(!sylData || Object.keys(sylData.subjectsObj).length === 0) {
                    container.innerHTML = '<div style="text-align:center; padding: 2rem; color: var(--text-muted);">No assigned subjects found.</div>';
                    return;
                }

                const subMap = {};
                Object.keys(sylData.subjectsObj).forEach(subId => {
                    subMap[subId] = { name: sylData.subjectsObj[subId], units: [] };
                });
                sylData.unitsData.forEach(u => {
                    if(!subMap[u.subject_id]) subMap[u.subject_id] = { name: sylData.subjectsObj[u.subject_id], units: [] };
                    const pct = u.current_percent || 0;
                    subMap[u.subject_id].units.push({ name: u.unit_name, pct });
                });
                
                                window.sylSubMap = subMap;

                // --- NEW: Calculate Overall Summary ---
                let totalUnits = 0;
                let totalUnitsDone = 0;
                let globalPctSum = 0;
                let globalSubjCount = 0;

                Object.values(subMap).forEach(sub => {
                    if (sub.units.length > 0) {
                        const sum = sub.units.reduce((acc, curr) => acc + curr.pct, 0);
                        globalPctSum += Math.round(sum / sub.units.length);
                        globalSubjCount++;
                        
                        totalUnits += sub.units.length;
                        totalUnitsDone += sub.units.filter(u => u.pct === 100).length;
                    }
                });

                const summaryContainer = document.getElementById('syl-all-subjects-summary');
                if (globalSubjCount > 0) {
                    const avgOverallPct = Math.round(globalPctSum / globalSubjCount);
                    
                    const cColor = avgOverallPct === 100 ? '#34d399' : (avgOverallPct > 60 ? '#818cf8' : (avgOverallPct > 30 ? '#fbbf24' : '#f87171'));
                    const cCircum = 2 * Math.PI * 35;
                    const cOffset = cCircum - (avgOverallPct / 100) * cCircum;
                    
                    summaryContainer.style.display = 'block';
                    summaryContainer.innerHTML = `
                        <!-- Master Academic Progress Card -->
                        <div style="background: linear-gradient(135deg, #0f172a, #1e293b); border-radius: 20px; padding: 1.25rem 1.5rem; border: 1px solid rgba(255,255,255,0.1); box-shadow: 0 10px 30px rgba(0,0,0,0.15); display: flex; align-items: center; justify-content: space-between; position: relative; overflow: hidden;">
                            
                            <!-- Background glow -->
                            <div style="position: absolute; right: -30px; top: -30px; width: 140px; height: 140px; border-radius: 50%; background: radial-gradient(circle, ${cColor}15 0%, transparent 70%); pointer-events: none;"></div>

                            <div style="display: flex; flex-direction: column; z-index: 1; flex: 1; padding-right: 1rem;">
                                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
                                    <span style="background: rgba(255,255,255,0.1); color: white; padding: 3px 8px; border-radius: 6px; font-size: 0.55rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; border: 1px solid rgba(255,255,255,0.05);">Master Progress</span>
                                </div>
                                <div style="font-size: 1.35rem; color: white; font-weight: 800; font-family: var(--font-head); line-height: 1.2; margin-bottom: 6px;">Overall Syllabus</div>
                                
                                <div style="font-size: 0.75rem; font-weight: 600; color: rgba(255,255,255,0.6); display: flex; align-items: center; gap: 6px;">
                                    <span>${totalUnitsDone} / ${totalUnits} Total Units Completed</span>
                                </div>
                            </div>

                            <!-- Circular SVG -->
                            <div style="position: relative; width: 80px; height: 80px; display: flex; align-items: center; justify-content: center; z-index: 1; flex-shrink: 0;">
                                <svg width="80" height="80" viewBox="0 0 80 80" style="transform: rotate(-90deg);">
                                    <circle cx="40" cy="40" r="35" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="6" stroke-linecap="round"></circle>
                                    <circle cx="40" cy="40" r="35" fill="none" stroke="${cColor}" stroke-width="6" stroke-linecap="round" 
                                        stroke-dasharray="${cCircum}" stroke-dashoffset="${cCircum}" 
                                        id="syl-master-circle"
                                        style="transition: stroke-dashoffset 1.5s cubic-bezier(0.4, 0, 0.2, 1);"></circle>
                                </svg>
                                <div style="position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center;">
                                    <div style="font-size: 1.15rem; font-weight: 800; color: white; font-family: var(--font-head); line-height: 1;">${avgOverallPct}%</div>
                                </div>
                            </div>
                        </div>
                    `;
                    
                    // Trigger animation
                    setTimeout(() => {
                        const circle = document.getElementById('syl-master-circle');
                        if (circle) circle.style.strokeDashoffset = cOffset;
                    }, 50);
                } else {
                    summaryContainer.style.display = 'none';
                }
                // --- END NEW ---
                
                const filter = document.getElementById('syl-subject-filter');
                filter.innerHTML = '';
                
                const subIds = Object.keys(subMap);
                if(subIds.length > 0 && (!window.sylSelectedSubId || !subIds.includes(window.sylSelectedSubId))) {
                    window.sylSelectedSubId = subIds[0];
                }

                subIds.forEach(subId => {
                    const isActive = subId === window.sylSelectedSubId;
                    const bg = isActive ? 'linear-gradient(135deg, #2e1d52, #4a2d85)' : 'var(--surface-1)';
                    const col = isActive ? 'white' : 'var(--text-2)';
                    const border = isActive ? 'transparent' : 'var(--border)';
                    const shadow = isActive ? '0 6px 16px rgba(46, 29, 82, 0.3)' : 'none';
                    const transform = isActive ? 'translateY(-2px)' : 'none';
                    
                    filter.innerHTML += `<button onclick="window.setSylSelectedSubId('${subId}')" style="flex-shrink: 0; padding: 0.6rem 1.2rem; font-size: 0.82rem; font-weight: 800; border-radius: 99px; font-family: var(--font-head); background: ${bg}; color: ${col}; border: 1.5px solid ${border}; cursor: pointer; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); box-shadow: ${shadow}; transform: ${transform};">${subMap[subId].name}</button>`;
                });

                window.renderSubjectSyllabus();

            } catch (err) {
                console.error(err);
                container.innerHTML = '<div style="text-align:center; padding: 2rem; color: #ef4444;">Error loading syllabus</div>';
            }
        }

        window.renderSubjectSyllabus = function() {
            const container = document.getElementById('syl-subject-container');
            const subMap = window.sylSubMap || {};
            const selectedSubId = window.sylSelectedSubId;
            
            let html = '';
            
            if (selectedSubId && subMap[selectedSubId]) {
                const sub = subMap[selectedSubId];
                let totalPct = 0;
                let unitsDone = 0;
                if(sub.units.length > 0) {
                    const sum = sub.units.reduce((acc, curr) => acc + curr.pct, 0);
                    totalPct = Math.round(sum / sub.units.length);
                    unitsDone = sub.units.filter(u => u.pct === 100).length;
                }

                const circumference = 2 * Math.PI * 30; // Smaller circle for main card
                const strokeDashoffset = circumference - (totalPct / 100) * circumference;
                
                // Color logic for the main circle
                let circleColor = '#38bdf8'; // sky-400
                if (totalPct === 100) { circleColor = '#34d399'; } // emerald-400
                else if (totalPct > 60) { circleColor = '#818cf8'; } // indigo-400
                else if (totalPct > 30) { circleColor = '#fbbf24'; } // amber-400
                else { circleColor = '#f87171'; } // red-400

                // 1. Sleek, compact main card
                html += `
                    <div style="background: linear-gradient(135deg, #1e1b4b, #312e81); border-radius: 16px; padding: 1.1rem; margin-bottom: 1.5rem; box-shadow: 0 10px 25px rgba(30, 27, 75, 0.2); display: flex; align-items: center; justify-content: space-between; position: relative; overflow: hidden;">
                        
                        <!-- Background glow -->
                        <div style="position: absolute; right: -20px; top: -20px; width: 100px; height: 100px; border-radius: 50%; background: radial-gradient(circle, ${circleColor}25 0%, transparent 70%); pointer-events: none;"></div>

                        <div style="display: flex; flex-direction: column; z-index: 1; flex: 1; padding-right: 1rem;">
                            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                                <span style="background: rgba(255,255,255,0.15); color: white; padding: 3px 8px; border-radius: 6px; font-size: 0.55rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em;">Subject Progress</span>
                            </div>
                            <div style="font-size: 1.1rem; color: white; font-weight: 800; font-family: var(--font-head); line-height: 1.2; margin-bottom: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${sub.name}</div>
                            
                            <div style="font-size: 0.7rem; font-weight: 600; color: rgba(255,255,255,0.6); display: flex; align-items: center; gap: 6px;">
                                <span>${unitsDone} / ${sub.units.length} Units Completed</span>
                            </div>
                        </div>

                        <!-- Compact Circular SVG -->
                        <div style="position: relative; width: 70px; height: 70px; display: flex; align-items: center; justify-content: center; z-index: 1; flex-shrink: 0;">
                            <svg width="70" height="70" viewBox="0 0 70 70" style="transform: rotate(-90deg);">
                                <circle cx="35" cy="35" r="30" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="6" stroke-linecap="round"></circle>
                                <circle cx="35" cy="35" r="30" fill="none" stroke="${circleColor}" stroke-width="6" stroke-linecap="round" 
                                    stroke-dasharray="${circumference}" stroke-dashoffset="${strokeDashoffset}" 
                                    style="transition: stroke-dashoffset 1.5s cubic-bezier(0.4, 0, 0.2, 1);"></circle>
                            </svg>
                            <div style="position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center;">
                                <div style="font-size: 0.95rem; font-weight: 800; color: white; font-family: var(--font-head); line-height: 1;">${totalPct}%</div>
                            </div>
                        </div>
                    </div>

                    <div style="font-size:0.7rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:var(--text-4);font-family:var(--font-head);margin-bottom:0.8rem;padding-left:4px; display:flex; align-items:center; gap: 6px;">
                        <i data-lucide="layers" style="width:14px; height:14px;"></i> Units Breakdown
                    </div>
                    <div style="display:flex;flex-direction:column;gap:0.6rem;">
                `;

                // Gradients for units (similar to subject-wise attendance)
                const unitGradients = [
                    'linear-gradient(135deg, #1e3a5f, #2d6aa5)',
                    'linear-gradient(135deg, #2e1d52, #4a2d85)',
                    'linear-gradient(135deg, #1a4731, #276749)',
                    'linear-gradient(135deg, #4a1942, #7c2d6e)',
                    'linear-gradient(135deg, #0f3443, #1a6b5a)',
                    'linear-gradient(135deg, #3b1d0e, #7c4a1e)',
                    'linear-gradient(135deg, #1e2a4a, #3b5998)',
                    'linear-gradient(135deg, #2d1b4e, #6b3fa0)',
                    'linear-gradient(135deg, #4a1a2e, #8b2252)'
                ];

                const cachedTopics = (window.__studentCache?.syllabus?.topicsData) || [];

                sub.units.forEach((u, idx) => {
                    const isDone = u.pct === 100;
                    const grad = unitGradients[idx % unitGradients.length];
                    const unitColor = isDone ? '#34d399' : (u.pct > 0 ? '#38bdf8' : '#fbbf24');
                    const uCircum = 2 * Math.PI * 18;
                    const uOffset = uCircum - (u.pct / 100) * uCircum;
                    
                    const unitTopics = cachedTopics.filter(t => t.unit_id === u.id);
                    let topicsHtml = '';
                    if (unitTopics.length > 0) {
                        topicsHtml = unitTopics.map(t => {
                            const isTopicDone = !!t.is_completed;
                            const dateStr = t.completed_at ? new Date(t.completed_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Covered';
                            return `
                                <div style="display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.06); font-size: 0.72rem; color: ${isTopicDone ? '#34d399' : 'rgba(255,255,255,0.6)'};">
                                    <i class="${isTopicDone ? 'fa-solid fa-circle-check' : 'fa-regular fa-circle'}" style="font-size: 11px; flex-shrink: 0; color: ${isTopicDone ? '#34d399' : 'rgba(255,255,255,0.3)'};"></i>
                                    <span style="font-family: monospace; font-weight: 800; background: rgba(255,255,255,0.1); padding: 1px 5px; border-radius: 4px; font-size: 0.68rem; color: white;">${t.topic_no}</span>
                                    <span style="flex: 1; line-height: 1.3;">${t.topic_title}</span>
                                    <span style="font-size: 0.62rem; font-weight: 700; padding: 2px 6px; border-radius: 8px; background: ${isTopicDone ? 'rgba(52,211,153,0.15)' : 'rgba(255,255,255,0.08)'}; color: ${isTopicDone ? '#34d399' : 'rgba(255,255,255,0.4)'};">${isTopicDone ? dateStr : 'Pending'}</span>
                                </div>
                            `;
                        }).join('');
                    } else {
                        topicsHtml = '<div style="font-size: 0.7rem; color: rgba(255,255,255,0.5); padding: 4px 0;">Curriculum topics synced directly with faculty lecture schedule.</div>';
                    }

                    html += `
                        <div style="background:${grad};border-radius:14px;padding:1rem;box-shadow:0 6px 16px rgba(0,0,0,0.1);margin-bottom:0.6rem;cursor:pointer;" onclick="toggleStudentUnitTopics('${u.id}')">
                            <div style="display:flex;align-items:center;justify-content:space-between;width:100%;">
                                <div style="flex:1;min-width:0;padding-right:1rem;">
                                    <div style="font-size:0.85rem;font-weight:800;color:white;font-family:var(--font-head);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${u.name}</div>
                                    <div style="font-size:0.65rem;font-weight:600;color:rgba(255,255,255,0.7);margin-top:4px;display:flex;align-items:center;gap:6px;">
                                        <span>${isDone ? '✨ 100% Completed' : (unitTopics.length > 0 ? `${unitTopics.filter(t => t.is_completed).length} of ${unitTopics.length} Topics Covered` : 'In Progress')}</span>
                                        <span>•</span>
                                        <span style="color:rgba(255,255,255,0.5);font-size:0.6rem;">Tap to view topics <i class="fa-solid fa-chevron-down" id="student-syl-chev-${u.id}" style="font-size:9px;transition:transform 0.2s;"></i></span>
                                    </div>
                                </div>
                                <div style="position:relative;width:44px;height:44px;flex-shrink:0;">
                                    <svg width="44" height="44" viewBox="0 0 44 44" style="transform:rotate(-90deg);">
                                        <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="4" />
                                        <circle cx="22" cy="22" r="18" fill="none" stroke="${unitColor}" stroke-width="4" stroke-linecap="round" 
                                            stroke-dasharray="${uCircum}" stroke-dashoffset="${uOffset}" style="transition: stroke-dashoffset 1.5s cubic-bezier(0.4, 0, 0.2, 1);"></circle>
                                    </svg>
                                    <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;">
                                        <span style="font-size:0.65rem;font-weight:900;color:white;font-family:var(--font-head);">${u.pct}%</span>
                                    </div>
                                </div>
                            </div>
                            <div id="student-topics-${u.id}" style="display:none;margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.1);" onclick="event.stopPropagation();">
                                <div style="font-size:0.62rem;font-weight:800;text-transform:uppercase;color:rgba(255,255,255,0.5);letter-spacing:0.05em;margin-bottom:4px;">MSBTE Topics Breakdown</div>
                                ${topicsHtml}
                            </div>
                        </div>
                    `;
                });

                if (typeof window.toggleStudentUnitTopics !== 'function') {
                    window.toggleStudentUnitTopics = function(unitId) {
                        const el = document.getElementById('student-topics-' + unitId);
                        const chev = document.getElementById('student-syl-chev-' + unitId);
                        if (!el) return;
                        if (el.style.display === 'none') {
                            el.style.display = 'block';
                            if (chev) chev.style.transform = 'rotate(180deg)';
                        } else {
                            el.style.display = 'none';
                            if (chev) chev.style.transform = 'rotate(0deg)';
                        }
                    };
                }

                html += '</div>';
            }

            container.innerHTML = html || '<div style="text-align:center; padding: 2rem; color: var(--text-4); font-size: 0.9rem;">No syllabus progress to show.</div>';
            lucide.createIcons();
            
            // Trigger animation on next frame
            setTimeout(() => {
                const circles = container.querySelectorAll('circle[stroke-dashoffset]');
                circles.forEach(c => {
                    const original = c.getAttribute('stroke-dashoffset');
                    c.style.strokeDashoffset = c.getAttribute('stroke-dasharray');
                    setTimeout(() => {
                        c.style.strokeDashoffset = original;
                    }, 50);
                });
            }, 0);
        };

        function escapeStudentHtml(str) {
            if (!str) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        function parseStudentSyllabusTopics(noteStr, availableTopics = [], rawTopicsCovered = null) {
            let topics = [];
            let remarks = '';

            // 0. High priority: Direct JSONB column topics_covered
            if (rawTopicsCovered) {
                let parsedArr = rawTopicsCovered;
                if (typeof parsedArr === 'string') {
                    try { parsedArr = JSON.parse(parsedArr); } catch(e) {}
                }
                if (Array.isArray(parsedArr) && parsedArr.length > 0) {
                    topics = parsedArr.map(t => {
                        const no = String(t.no || t.topic_no || '').trim();
                        let title = String(t.title || t.topic_title || '').trim();
                        if (!title && availableTopics.length > 0) {
                            const found = availableTopics.find(at => String(at.topic_no).trim() === no);
                            if (found) title = found.topic_title;
                        }
                        return { no, title };
                    });
                }
            }

            if (!noteStr) return { topics, remarks };

            const cleanStr = String(noteStr).trim();

            if (topics.length > 0) {
                if (/Topics Covered/i.test(cleanStr)) {
                    const parts = cleanStr.split(/\s*\|\s*Remarks:\s*/i);
                    if (parts.length > 1) remarks = parts[1].trim();
                } else {
                    remarks = cleanStr;
                }
                return { topics, remarks };
            }

            // Fallback for historical notes
            if (/Topics Covered/i.test(cleanStr)) {
                const parts = cleanStr.split(/\s*\|\s*Remarks:\s*/i);
                const topicsPart = parts[0];
                if (parts.length > 1) remarks = parts[1].trim();

                const regex = /\[([^\]]+)\]\s*([^,\]|]+(?:\([^)]*\))?[^,\]|]*)/g;
                let match;
                while ((match = regex.exec(topicsPart)) !== null) {
                    const no = match[1].trim();
                    let title = match[2].trim().replace(/^[:-]\s*/, '');
                    if (!title && availableTopics.length > 0) {
                        const found = availableTopics.find(t => String(t.topic_no).trim() === no);
                        if (found) title = found.topic_title;
                    }
                    topics.push({ no, title });
                }
            } else if (cleanStr.includes('[') && cleanStr.includes(']')) {
                const bracketMatch = cleanStr.match(/\[(.*?)\]/);
                if (bracketMatch && bracketMatch[1] && bracketMatch[1].trim().toLowerCase() !== 'none') {
                    const nos = bracketMatch[1].split(',').map(s => s.trim()).filter(Boolean);
                    nos.forEach(no => {
                        const found = availableTopics.find(t => String(t.topic_no).trim() === no);
                        topics.push({ no, title: found ? found.topic_title : '' });
                    });
                }
            }
            return { topics, remarks };
        }

        async function loadDateSyllabus() {
            const container = document.getElementById('syl-date-container');
            const dateStr = document.getElementById('syl-filter-date').value;
            if(!dateStr) return;

            container.innerHTML = '<div style="text-align:center; padding: 2rem; color: var(--text-3);"><i data-lucide="loader-2" style="animation: spin 1s linear infinite; width:24px; height:24px;"></i></div>';
            lucide.createIcons();

            try {
                const sylData = await fetchStudentSyllabusData();
                if(!sylData || sylData.unitIds.length === 0) {
                    container.innerHTML = `
                        <div style="text-align:center; padding: 3rem 1rem;">
                            <div style="width:60px;height:60px;border-radius:18px;background:var(--surface-3);display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;color:var(--text-4);">
                                <i data-lucide="book-x" style="width:28px;height:28px;"></i>
                            </div>
                            <div style="font-size:0.95rem;font-weight:800;color:var(--text-2);font-family:var(--font-head);margin-bottom:4px;">No Progress Found</div>
                            <div style="font-size:0.8rem;color:var(--text-4);">No syllabus updates recorded for this date.</div>
                        </div>`;
                    lucide.createIcons();
                    return;
                }

                const { data: progData, error: progErr } = await supabaseClient
                    .from('syllabus_progress')
                    .select('unit_id, previous_percent, added_percent, total_percent, note, topics_covered, attendance_session_id')
                    .eq('progress_date', dateStr)
                    .in('unit_id', sylData.unitIds)
                    .is('deleted_at', null);
                if(progErr) throw progErr;

                if(!progData || progData.length === 0) {
                    container.innerHTML = `
                        <div style="text-align:center; padding: 3rem 1rem;">
                            <div style="width:60px;height:60px;border-radius:18px;background:var(--surface-3);display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;color:var(--text-4);">
                                <i data-lucide="book-x" style="width:28px;height:28px;"></i>
                            </div>
                            <div style="font-size:0.95rem;font-weight:800;color:var(--text-2);font-family:var(--font-head);margin-bottom:4px;">No Updates Found</div>
                            <div style="font-size:0.8rem;color:var(--text-4);">No syllabus was covered on this date.</div>
                        </div>`;
                    lucide.createIcons();
                    return;
                }

                const unitMap = {};
                sylData.unitsData.forEach(u => {
                    unitMap[u.id] = { unitName: u.unit_name, subjName: sylData.subjectsObj[u.subject_id] };
                });

                const allTopics = sylData.topicsData || [];

                const dateGradients = [
                    'linear-gradient(135deg, #1e3a5f, #2d6aa5)',
                    'linear-gradient(135deg, #2e1d52, #4a2d85)',
                    'linear-gradient(135deg, #1a4731, #276749)',
                    'linear-gradient(135deg, #4a1942, #7c2d6e)',
                    'linear-gradient(135deg, #0f3443, #1a6b5a)',
                ];

                let html = '<div style="display:flex;flex-direction:column;gap:0.7rem;">';
                progData.forEach((p, idx) => {
                    const info = unitMap[p.unit_id];
                    if(!info) return;

                    const grad = dateGradients[idx % dateGradients.length];
                    const isDone = p.total_percent === 100;
                    const cColor = isDone ? '#34d399' : (p.total_percent > 0 ? '#38bdf8' : '#fbbf24');
                    const cCircum = 2 * Math.PI * 18;
                    const cOffset = cCircum - (p.total_percent / 100) * cCircum;

                    const unitTopics = allTopics.filter(t => t.unit_id === p.unit_id);
                    const parsed = parseStudentSyllabusTopics(p.note, unitTopics, p.topics_covered);

                    let topicsPillsHtml = '';
                    if (parsed.topics && parsed.topics.length > 0) {
                        topicsPillsHtml = `
                            <div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:6px;">
                                ${parsed.topics.map(t => `
                                    <span style="display:inline-flex; align-items:center; gap:4px; background:rgba(255,255,255,0.18); border:1px solid rgba(255,255,255,0.25); color:white; padding:2px 7px; border-radius:6px; font-size:0.65rem; font-weight:700;">
                                        <span style="background:rgba(255,255,255,0.3); border-radius:3px; padding:0 3px; font-size:0.6rem; font-weight:800;">${escapeStudentHtml(t.no)}</span>
                                        <span style="max-width:180px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeStudentHtml(t.title || ('Topic ' + t.no))}</span>
                                    </span>
                                `).join('')}
                            </div>
                        `;
                    }

                    html += `
                        <div style="display:flex;align-items:center;justify-content:space-between;width:100%;box-sizing:border-box;background:${grad};border-radius:16px;padding:1rem 1.1rem;box-shadow:0 8px 20px rgba(0,0,0,0.12);">
                            <div style="flex:1;min-width:0;padding-right:1rem;">
                                <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px; flex-wrap: wrap;">
                                    <span style="background:rgba(255,255,255,0.15);color:white;padding:3px 8px;border-radius:6px;font-size:0.55rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;">${info.subjName}</span>
                                    <span style="background:rgba(52, 211, 153, 0.25);color:#6ee7b7;padding:3px 8px;border-radius:6px;font-size:0.55rem;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;">+${p.added_percent}% Today</span>
                                </div>
                                <div style="font-size:0.9rem;font-weight:800;color:white;font-family:var(--font-head);line-height:1.3;">${info.unitName}</div>
                                ${topicsPillsHtml}
                            </div>
                            <div style="position:relative;width:44px;height:44px;flex-shrink:0;">
                                <svg width="44" height="44" viewBox="0 0 44 44" style="transform:rotate(-90deg);">
                                    <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="4" />
                                    <circle cx="22" cy="22" r="18" fill="none" stroke="${cColor}" stroke-width="4" stroke-linecap="round" 
                                        stroke-dasharray="${cCircum}" stroke-dashoffset="${cOffset}" style="transition: stroke-dashoffset 1.5s cubic-bezier(0.4, 0, 0.2, 1);"></circle>
                                </svg>
                                <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;">
                                    <span style="font-size:0.65rem;font-weight:900;color:white;font-family:var(--font-head);">${p.total_percent}%</span>
                                </div>
                            </div>
                        </div>
                    `;
                });
                
                html += '</div>';
                container.innerHTML = html;
                lucide.createIcons();
            } catch(e) {
                console.error(e);
                container.innerHTML = '<div style="text-align:center; padding: 2rem; color: var(--rose); font-size: 0.9rem;">Error loading data.</div>';
            }
        }
        
        function shiftMiniCalendar(days) {
            const datePicker = document.getElementById('home-date-picker');
            const curVal = datePicker?.value || new Date().toISOString().split('T')[0];
            const d = new Date(curVal + 'T00:00:00');
            d.setDate(d.getDate() + days);
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            const newDateStr = `${yyyy}-${mm}-${dd}`;
            viewDateRecord(newDateStr);
        }

        function renderMiniCalendar(selectedDateStr) {
            // Slidable dates removed to keep a single date selector
            return;
        }

        let _urgentAssignmentsPromise = null;
        async function checkUrgentAssignments(forceRefresh = false) {
            if(!currentEnrolmentId) return;
            const alertContainer = document.getElementById('home-urgent-alerts');
            if(!alertContainer) return;

            if (_urgentAssignmentsPromise && !forceRefresh) return _urgentAssignmentsPromise;

            _urgentAssignmentsPromise = (async () => {
                const urgentCacheKey = 'student_urgent_assign_' + currentEnrolmentId;
                if (!forceRefresh) {
                    try {
                        const raw = sessionStorage.getItem(urgentCacheKey);
                        if (raw) {
                            const parsed = JSON.parse(raw);
                            if (parsed && (Date.now() - parsed.timestamp < 5 * 60 * 1000)) {
                                alertContainer.innerHTML = parsed.html || '';
                                if (parsed.html && window.lucide) lucide.createIcons();
                                return; // Zero API queries!
                            }
                        }
                    } catch (ce) {}
                }

                try {
                    let stdSubjData = window.__studentSubjects;
                    if (!stdSubjData || stdSubjData.length === 0) {
                        const { data: sData } = await supabaseClient
                            .from('student_subjects')
                            .select('subject_id, subjects(id, subject_name)')
                            .eq('student_enrolment_id', currentEnrolmentId)
                            .is('deleted_at', null);
                        stdSubjData = sData || [];
                        window.__studentSubjects = stdSubjData;
                    }
                        
                    const globalSubjectIds = stdSubjData.map(s => s.subject_id || s.subjects?.id).filter(Boolean);
                    if(globalSubjectIds.length === 0) return;
                    
                    const subjectNamesMap = {};
                    stdSubjData.forEach(s => {
                        const sId = s.subject_id || s.subjects?.id;
                        if (sId) subjectNamesMap[sId] = s.subjects?.subject_name || 'Class';
                    });

                    const { data: assignmentsData } = await supabaseClient
                        .from('unit_assignments')
                        .select('id, subject_id, title, due_date')
                        .in('subject_id', globalSubjectIds)
                        .is('deleted_at', null);
                        
                    if(!assignmentsData || assignmentsData.length === 0) return;
                    
                    const { data: submissions } = await supabaseClient
                        .from('student_assignment_submissions')
                        .select('assignment_id, is_completed')
                        .eq('student_enrolment_id', currentEnrolmentId);
                        
                    const subMap = {};
                    if(submissions) submissions.forEach(s => subMap[s.assignment_id] = s);
                    
                    const today = new Date();
                    today.setHours(0,0,0,0);
                    const threeDaysFromNow = new Date();
                    threeDaysFromNow.setDate(today.getDate() + 3);
                    
                    const urgentAssignments = assignmentsData.filter(a => {
                        const sub = subMap[a.id];
                        if (sub && sub.is_completed) return false;
                        if (!a.due_date) return false;
                        
                        const due = new Date(a.due_date);
                        return due >= today && due <= threeDaysFromNow;
                    });
                    
                    if (urgentAssignments.length > 0) {
                        let alertHtml = '';
                        urgentAssignments.forEach(a => {
                            const dueObj = new Date(a.due_date);
                            const isToday = dueObj.toDateString() === today.toDateString();
                            const dueText = isToday ? 'Due Today' : `Due on ${dueObj.toLocaleDateString('en-US', {month: 'short', day: 'numeric'})}`;
                            
                            alertHtml += `
                                <div style="background: linear-gradient(135deg, #fee2e2, #fecaca); border-radius: 12px; padding: 0.8rem 1rem; margin-bottom: 0.8rem; border: 1.5px solid #f87171; display: flex; align-items: center; gap: 0.8rem; box-shadow: 0 4px 12px rgba(239, 68, 68, 0.15);">
                                    <div style="width: 36px; height: 36px; border-radius: 10px; background: #ef4444; color: white; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                                        <i data-lucide="alert-circle" style="width: 18px; height: 18px;"></i>
                                    </div>
                                    <div style="flex: 1; min-width: 0;">
                                        <div style="font-size: 0.85rem; font-weight: 800; color: #991b1b; font-family: var(--font-head); margin-bottom: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${a.title || a.assignment_title}</div>
                                        <div style="font-size: 0.65rem; font-weight: 700; color: #b91c1c;">${subjectNamesMap[a.subject_id]} • ${dueText}</div>
                                    </div>
                                    <button onclick="switchHomeTab('assignments'); document.getElementById('btn-htab-assignments').scrollIntoView({behavior: 'smooth', block: 'start'});" style="background: white; color: #ef4444; border: none; padding: 6px 12px; border-radius: 8px; font-size: 0.7rem; font-weight: 800; cursor: pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">View</button>
                                </div>
                            `;
                        });
                        alertContainer.innerHTML = alertHtml;
                        lucide.createIcons();
                    } else {
                        alertContainer.innerHTML = '';
                    }

                    try {
                        sessionStorage.setItem(urgentCacheKey, JSON.stringify({
                            html: alertContainer.innerHTML,
                            timestamp: Date.now()
                        }));
                    } catch (ce) {}
                } catch(e) {
                    console.error("Error checking urgent assignments", e);
                }
            })().finally(() => {
                _urgentAssignmentsPromise = null;
            });
            return _urgentAssignmentsPromise;
        }

        // Home Dashboard Calendar Link
        function viewDateRecord(dateStr) {
            if(!dateStr) return;
            const datePicker = document.getElementById('home-date-picker');
            if (datePicker && datePicker.value !== dateStr) {
                datePicker.value = dateStr;
            }
            renderMiniCalendar(dateStr);
            loadDailySchedule();
        }

        // Home Tabs Logic
        function switchHomeTab(tabName) {
            const tabs = ['attendance', 'syllabus', 'notes', 'video', 'assignments'];
            tabs.forEach(t => {
                const btn = document.getElementById('btn-htab-' + t);
                const sec = document.getElementById('home-sec-' + t);
                if(btn && sec) {
                    if(t === tabName) {
                        btn.classList.add('active');
                        sec.style.display = 'block';
                    } else {
                        btn.classList.remove('active');
                        sec.style.display = 'none';
                    }
                }
            });
        }
        
        // --- NOTES LOGIC ---
        let globalNotesData = [];
        let globalSubjectsData = [];
        let activeSubjectIdForNotes = null;
        const colorPalette = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];

        function openNotes(e) {
            if (e && e.preventDefault) e.preventDefault();
            const curTab = document.querySelector('.view-section.active')?.id?.replace('view-', '') || 'hub';
            window.__overlaySourceTab = curTab;
            const view = document.getElementById('view-notes');
            if (view) {
                view.style.display = 'block';
                document.body.style.overflow = 'hidden';
            }
            loadNotes();
        }
        function closeNotes(e) {
            if (e) {
                if (e.preventDefault) e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
            }
            const view = document.getElementById('view-notes');
            if (view) view.style.display = 'none';
            document.body.style.overflow = '';
            if (typeof window.switchTab === 'function') {
                window.switchTab(window.__overlaySourceTab || 'hub');
            }
            if (typeof window.guardAgainstGhostClick === 'function') window.guardAgainstGhostClick();
        }
        
        let _loadNotesPromise = null;
        async function loadNotes(forceRefresh = false) {
            if(!currentEnrolmentId) return;

            const notesCacheKey = `student_notes_${currentEnrolmentId}`;
            const now = Date.now();
            if (!forceRefresh) {
                try {
                    const cachedStr = sessionStorage.getItem(notesCacheKey);
                    if (cachedStr) {
                        const parsed = JSON.parse(cachedStr);
                        if (now - (parsed._ts || 0) < 5 * 60 * 1000 && parsed.data) {
                            globalSubjectsData = parsed.data.subjects;
                            globalNotesData = parsed.data.notes;
                            if (globalSubjectsData.length > 0 && !activeSubjectIdForNotes) {
                                activeSubjectIdForNotes = globalSubjectsData[0].id;
                            }
                            renderNotesUI();
                            return;
                        }
                    }
                } catch(e) {}
            }

            const cache = window.__studentCache;
            if (!forceRefresh && cache && cache.notes && (now - (cache.notesTime || 0) < cache.ttl)) {
                globalSubjectsData = cache.notes.subjects;
                globalNotesData = cache.notes.notes;
                if (globalSubjectsData.length > 0 && !activeSubjectIdForNotes) {
                    activeSubjectIdForNotes = globalSubjectsData[0].id;
                }
                renderNotesUI();
                return;
            }

            if (_loadNotesPromise && !forceRefresh) {
                return _loadNotesPromise;
            }

            const container = document.getElementById('notes-list-container');
            if (container) {
                container.innerHTML = '<div style="text-align:center; padding: 2rem; color: var(--text-muted);"><i data-lucide="loader-2" style="animation: spin 2s linear infinite;"></i></div>';
                lucide.createIcons();
            }
            
            _loadNotesPromise = (async () => {
            try {
                // Fetch subjects - reuse in-memory context if available
                let assignments = window.__studentSubjects;
                if (!assignments || assignments.length === 0) {
                    const { data: aData, error: aErr } = await supabaseClient
                        .from('student_subjects')
                        .select('subject_id, subjects(id, subject_name)')
                        .eq('student_enrolment_id', currentEnrolmentId)
                        .is('deleted_at', null);
                        
                    if (aErr) throw aErr;
                    assignments = aData || [];
                    window.__studentSubjects = assignments;
                }
                    
                if (!assignments || assignments.length === 0) {
                    if (container) container.innerHTML = '<div style="text-align: center; padding: 3rem 1rem; color: var(--text-muted);">No subjects assigned yet.</div>';
                    return;
                }
                
                globalSubjectsData = assignments.map((a, index) => ({
                    id: a.subject_id || a.subjects?.id,
                    name: a.subjects?.subject_name || 'Subject',
                    color: colorPalette[index % colorPalette.length]
                })).filter(s => s.id);
                
                const subjectIds = globalSubjectsData.map(s => s.id);
                
                const { data, error } = await supabaseClient
                    .from('unit_study_materials')
                    .select('id, subject_id, notes_title, notes_url, material_type, is_exam_important, created_at, syllabus_units(unit_name)')
                    .in('subject_id', subjectIds)
                    .is('deleted_at', null)
                    .order('created_at', { ascending: false });
                    
                if (error) throw error;
                
                globalNotesData = data || [];
                
                const notesPayload = {
                    subjects: globalSubjectsData,
                    notes: globalNotesData
                };

                try {
                    sessionStorage.setItem(notesCacheKey, JSON.stringify({ _ts: Date.now(), data: notesPayload }));
                } catch(e) {}

                if (window.__studentCache) {
                    window.__studentCache.notes = notesPayload;
                    window.__studentCache.notesTime = Date.now();
                }

                if (globalSubjectsData.length > 0 && !activeSubjectIdForNotes) {
                    activeSubjectIdForNotes = globalSubjectsData[0].id;
                }
                
                renderNotesUI();
                
            } catch (e) {
                console.error(e);
                if (container) container.innerHTML = '<div style="text-align: center; padding: 2rem; color: #ef4444;">Error loading notes.</div>';
            } finally {
                _loadNotesPromise = null;
            }
            })();
            return _loadNotesPromise;
        }
        
        function renderNotesUI() {
            renderNotesFilters();
            renderNotesList();
        }
        
        let currentNotesSearchQuery = '';

        function renderNotesFilters() {
            const chipsContainer = document.getElementById('notes-chips');
            let html = '';
            
            globalSubjectsData.forEach(subj => {
                const isActive = subj.id === activeSubjectIdForNotes;
                const bg = isActive ? 'linear-gradient(135deg, #2e1d52, #4a2d85)' : 'var(--surface-1)';
                const col = isActive ? 'white' : 'var(--text-2)';
                const border = isActive ? 'transparent' : 'var(--border)';
                const shadow = isActive ? '0 6px 16px rgba(46, 29, 82, 0.3)' : 'none';
                
                html += `<button onclick="window.switchNotesSubject('${subj.id}')" style="flex-shrink: 0; padding: 0.6rem 1.2rem; font-size: 0.82rem; font-weight: 800; border-radius: 99px; font-family: var(--font-head); background: ${bg}; color: ${col}; border: 1.5px solid ${border}; cursor: pointer; transition: all 0.2s; box-shadow: ${shadow};">${subj.name}</button>`;
            });
            
            if(chipsContainer) {
                chipsContainer.innerHTML = html;
            }
        }
        
        window.switchNotesSubject = function(subjectId) {
            activeSubjectIdForNotes = subjectId;
            renderNotesUI();
        };
        
        window.filterNotesBySearch = function(query) {
            currentNotesSearchQuery = query.toLowerCase();
            renderNotesList();
        };
        
        
        const STUDENT_MATERIAL_TYPES = {
            'PPT': { label: 'Lecture Slides', icon: 'presentation', color: '#ea580c' },
            'NOTES': { label: 'Class Notes', icon: 'notebook-text', color: '#4338ca' },
            'EBOOK': { label: 'E-Book / Reference', icon: 'book-open', color: '#047857' },
            'QUESTION_BANK': { label: 'Question Bank', icon: 'help-circle', color: '#7c3aed' },
            'FORMULA_SHEET': { label: 'Formula Sheet', icon: 'calculator', color: '#b45309' },
            'LAB_MANUAL': { label: 'Lab Manual', icon: 'flask-conical', color: '#0e7490' },
            'VIDEO': { label: 'Video Lecture', icon: 'play-circle', color: '#be123c' }
        };

        function getStudentMaterialMeta(type) {
            const key = (type || 'NOTES').toUpperCase();
            return STUDENT_MATERIAL_TYPES[key] || STUDENT_MATERIAL_TYPES['NOTES'];
        }

        function renderNotesList() {
            const container = document.getElementById('notes-list-container');
            const summaryContainer = document.getElementById('notes-summary');
            
            // Build the Recently Added Carousel Summary
            if (globalNotesData.length > 0) {
                const recentNotes = [...globalNotesData].sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0,3);
                summaryContainer.style.display = 'block';
                
                let carouselHtml = `
                    <div style="font-size: 0.85rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head); margin-bottom: 0.75rem;">Recently Added</div>
                    <div style="display: flex; gap: 0.6rem; overflow-x: auto; padding-bottom: 0.8rem; scrollbar-width: none; -ms-overflow-style: none;">
                `;
                
                recentNotes.forEach(n => {
                    const subj = globalSubjectsData.find(s => s.id === n.subject_id);
                    const subjName = subj ? subj.name : 'General';
                    const dateStr = n.created_at ? new Date(n.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Recent';
                    
                    carouselHtml += `
                        <a href="${n.notes_url}" target="_blank" style="flex: 0 0 180px; background: linear-gradient(145deg, #6366f1, #4f46e5); border-radius: 14px; padding: 0.85rem 1rem; text-decoration: none; border: 1px solid rgba(255,255,255,0.2); box-shadow: 0 8px 20px rgba(99, 102, 241, 0.25); display: flex; flex-direction: column; gap: 0.4rem; transition: transform 0.2s, box-shadow 0.2s;"
                           onmouseover="this.style.transform='translateY(-3px)'; this.style.boxShadow='0 12px 24px rgba(99, 102, 241, 0.4)';"
                           onmouseout="this.style.transform='none'; this.style.boxShadow='0 8px 20px rgba(99, 102, 241, 0.25)';">
                            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                                <div style="font-size: 0.55rem; font-weight: 800; color: #fff; background: rgba(255, 255, 255, 0.25); padding: 3px 6px; border-radius: 6px; text-transform: uppercase; letter-spacing: 0.05em; box-shadow: 0 2px 5px rgba(0,0,0,0.1);">${subjName}</div>
                            </div>
                            <div style="font-size: 0.85rem; font-weight: 800; color: white; line-height: 1.25; font-family: var(--font-head); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin: 2px 0;">${n.notes_title}</div>
                            
                            <div style="margin-top: auto; display: flex; align-items: center; justify-content: space-between; border-top: 1px solid rgba(255,255,255,0.2); padding-top: 0.5rem;">
                                <span style="font-size: 0.65rem; color: rgba(255,255,255,0.8); font-weight: 700; display: flex; align-items: center; gap: 4px;">
                                    ${dateStr}
                                </span>
                                <span style="font-size: 0.65rem; font-weight: 800; color: #a5b4fc; display: flex; align-items: center; gap: 4px;">
                                    Open
                                </span>
                            </div>
                        </a>
                    `;
                });
                carouselHtml += `</div>`;
                summaryContainer.innerHTML = carouselHtml;
            } else {
                summaryContainer.style.display = 'none';
            }

            const activeSubject = globalSubjectsData.find(s => s.id === activeSubjectIdForNotes);
            if (!activeSubject) return;
            
            let filteredNotes = globalNotesData.filter(n => n.subject_id === activeSubject.id);
            if (currentNotesSearchQuery) {
                filteredNotes = filteredNotes.filter(n => (n.notes_title || '').toLowerCase().includes(currentNotesSearchQuery) || (n.syllabus_units?.unit_name || '').toLowerCase().includes(currentNotesSearchQuery));
            }
            
            let html = `
                <div style="position: relative; margin-bottom: 1.5rem;">
                    <i data-lucide="search" style="position: absolute; left: 1.1rem; top: 50%; transform: translateY(-50%); color: var(--text-4); width: 20px; height: 20px;"></i>
                    <input type="text" placeholder="Search notes in ${activeSubject.name}..." oninput="filterNotesBySearch(this.value)" value="${currentNotesSearchQuery}"
                        style="width: 100%; box-sizing: border-box; padding: 1rem 1rem 1rem 3.2rem; border-radius: 16px; border: 2px solid var(--border); background: white; font-family: inherit; font-size: 0.95rem; font-weight: 700; color: var(--text-1); outline: none; transition: all 0.2s; box-shadow: 0 4px 12px rgba(0,0,0,0.02);"
                        onfocus="this.style.borderColor='var(--brand)'; this.style.boxShadow='0 4px 15px rgba(110, 89, 214, 0.15)';"
                        onblur="this.style.borderColor='var(--border)'; this.style.boxShadow='0 4px 12px rgba(0,0,0,0.02)';">
                </div>
            `;

            if (filteredNotes.length === 0) {
                html += `
                    <div style="text-align: center; padding: 4rem 1rem;">
                        <div style="width: 72px; height: 72px; border-radius: 24px; background: var(--surface-3); display: flex; align-items: center; justify-content: center; margin: 0 auto 1.25rem; color: var(--text-4); box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);">
                            <i data-lucide="search-x" style="width: 32px; height: 32px;"></i>
                        </div>
                        <div style="font-weight: 800; font-size: 1.1rem; color: var(--text-2); font-family: var(--font-head); margin-bottom: 0.4rem;">No Results Found</div>
                        <div style="font-size: 0.9rem; color: var(--text-4);">Try adjusting your search query.</div>
                    </div>
                `;
                container.innerHTML = html;
                lucide.createIcons();
                return;
            }
            
            const grouped = {};
            filteredNotes.forEach(note => {
                const unit = note.syllabus_units?.unit_name || 'General Resources';
                if (!grouped[unit]) grouped[unit] = [];
                grouped[unit].push(note);
            });

            Object.entries(grouped).forEach(([unitName, notes]) => {
                html += `<div style="margin-bottom: 1.5rem;">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 0.8rem; padding-left: 4px;">
                        <div style="width: 6px; height: 16px; background: var(--brand); border-radius: 4px;"></div>
                        <div style="font-size: 0.75rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; color: var(--text-2); font-family: var(--font-head);">${unitName}</div>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 0.8rem;">`;

                notes.forEach(note => {
                    const meta = getStudentMaterialMeta(note.material_type);
                    const icon = meta.icon;
                    const examBadge = note.is_exam_important ? 
                        '<span style="font-size: 0.62rem; font-weight: 800; background: #fef3c7; color: #b45309; padding: 2px 7px; border-radius: 6px; display:inline-flex; align-items:center; gap:3px;"><i data-lucide="star" style="width:10px; height:10px; color:#f59e0b;"></i>EXAM PREP</span>' : '';

                    const dateStr = note.created_at ? new Date(note.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';

                    // Vibrant Indigo Premium Card
                    html += `
                        <a href="${note.notes_url}" target="_blank" rel="noopener noreferrer"
                           style="text-decoration: none; display: flex; align-items: center; gap: 1rem; background: linear-gradient(135deg, #6366f1, #4f46e5); border-radius: 16px; padding: 1.15rem; border: 1px solid rgba(255,255,255,0.2); box-shadow: 0 6px 16px rgba(99, 102, 241, 0.2); transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1); position: relative; overflow: hidden;"
                           onmouseover="this.style.transform='translateY(-3px)'; this.style.boxShadow='0 12px 25px rgba(99, 102, 241, 0.4)'; this.style.borderColor='rgba(255,255,255,0.4)';"
                           onmouseout="this.style.transform='none'; this.style.boxShadow='0 6px 16px rgba(99, 102, 241, 0.2)'; this.style.borderColor='rgba(255,255,255,0.2)';">
                            
                            <!-- Left Accent Bar -->
                            <div style="position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: rgba(255,255,255,0.5);"></div>

                            <div style="width: 44px; height: 44px; border-radius: 12px; background: rgba(255,255,255,0.2); color: white; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 1px solid rgba(255,255,255,0.3); box-shadow: 0 4px 10px rgba(0,0,0,0.1);">
                                <i data-lucide="${icon}" style="width: 22px; height: 22px;"></i>
                            </div>
                            
                            <div style="flex: 1; min-width: 0; padding-right: 0.5rem;">
                                <div style="display:flex; align-items:center; gap:6px; margin-bottom:4px; flex-wrap:wrap;">
                                    <span style="font-size: 0.62rem; font-weight: 800; background: rgba(255, 255, 255, 0.25); color: #fff; padding: 2px 7px; border-radius: 6px; text-transform: uppercase; letter-spacing: 0.05em;">${meta.label}</span>
                                    ${examBadge}
                                </div>
                                <div style="font-size: 1rem; font-weight: 800; color: white; font-family: var(--font-head); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.2; margin-bottom: 4px;">${note.notes_title || meta.label}</div>
                                <div style="font-size: 0.72rem; color: rgba(255,255,255,0.8); font-weight: 700; display: flex; align-items: center; gap: 6px;">
                                    ${dateStr ? `<i data-lucide="calendar" style="width: 12px; height: 12px;"></i> ${dateStr}` : ''}
                                </div>
                            </div>
                            
                            <div class="dl-hover-btn" style="width: 34px; height: 34px; border-radius: 50%; background: rgba(255,255,255,0.2); color: white; display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: all 0.2s; box-shadow: 0 4px 10px rgba(0,0,0,0.1);">
                                <i data-lucide="download" style="width: 16px; height: 16px; stroke-width: 2.5;"></i>
                            </div>
                        </a>
                    `;
                });

                html += `</div></div>`;
            });
            
            container.innerHTML = html;
            
            setTimeout(() => {
                const links = container.querySelectorAll('a');
                links.forEach(l => {
                    const btn = l.querySelector('.dl-hover-btn');
                    if (btn) {
                        l.addEventListener('mouseenter', () => {
                            btn.style.background = 'white';
                            btn.style.color = '#4f46e5';
                        });
                        l.addEventListener('mouseleave', () => {
                            btn.style.background = 'rgba(255,255,255,0.2)';
                            btn.style.color = 'white';
                        });
                    }
                });
            }, 50);
            
            lucide.createIcons();
        }

        // --- COMPLAINTS LOGIC ---
        function openComplaints(e) {
            if (e && e.preventDefault) e.preventDefault();
            const curTab = document.querySelector('.view-section.active')?.id?.replace('view-', '') || 'hub';
            window.__overlaySourceTab = curTab;
            const view = document.getElementById('view-complaints');
            if (view) {
                view.style.display = 'block';
                document.body.style.overflow = 'hidden';
            }
            loadComplaints();
        }
        function closeComplaints(e) {
            if (e) {
                if (e.preventDefault) e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
            }
            const view = document.getElementById('view-complaints');
            if (view) view.style.display = 'none';
            document.body.style.overflow = '';
            if (typeof window.switchTab === 'function') {
                window.switchTab(window.__overlaySourceTab || 'hub');
            }
            if (typeof window.guardAgainstGhostClick === 'function') window.guardAgainstGhostClick();
        }
        
        let globalComplaintsData = [];
        let currentComplaintPage = 1;
        const complaintsPerPage = 10;

        async function loadComplaints() {
            const container = document.getElementById('complaints-container');
            container.innerHTML = '<div style="text-align:center; padding: 2rem; color: #9ca3af;"><i data-lucide="loader-2" style="animation: spin 2s linear infinite;"></i></div>';
            lucide.createIcons();
            
            try {
                const { data, error } = await supabaseClient
                    .from('student_complaints')
                    .select('id, created_at, title, description, status, profiles!student_complaints_teacher_profile_id_fkey(full_name)')
                    .eq('student_enrolment_id', currentEnrolmentId)
                    .is('deleted_at', null)
                    .order('created_at', { ascending: false });
                    
                if (error) throw error;
                
                globalComplaintsData = data || [];
                currentComplaintPage = 1;
                renderComplaintsUI();
                
            } catch(e) {
                console.error(e);
                container.innerHTML = '<div style="text-align: center; padding: 2rem; color: #ef4444;">Error loading records.</div>';
            }
        }
        
        function renderComplaintsUI() {
            const container = document.getElementById('complaints-container');
            
            if (globalComplaintsData.length === 0) {
                container.innerHTML = `
                    <div style="text-align: center; padding: 4rem 1rem;">
                        <div style="width: 64px; height: 64px; border-radius: 50%; background: white; border: 1px solid #e5e7eb; display: flex; align-items: center; justify-content: center; margin: 0 auto 1rem; color: #10b981;">
                            <i data-lucide="shield-check"></i>
                        </div>
                        <div style="font-weight: 800; font-size: 1.15rem; color: #111827; margin-bottom: 0.5rem;">All Clear!</div>
                        <div style="font-size: 0.95rem; color: #4b5563;">You have no disciplinary records.</div>
                    </div>
                `;
                lucide.createIcons();
                return;
            }
            
            const totalPages = Math.ceil(globalComplaintsData.length / complaintsPerPage);
            const startIndex = (currentComplaintPage - 1) * complaintsPerPage;
            const paginatedData = globalComplaintsData.slice(startIndex, startIndex + complaintsPerPage);
            
            let html = '<div style="display: flex; flex-direction: column; gap: 1rem; margin-bottom: 2rem;">';
            
            paginatedData.forEach(c => {
                const date = new Date(c.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
                // Clean up teacher name repetition
                let teacher = c.profiles?.full_name || 'Faculty';
                teacher = teacher.replace(/Prof\.\s*Prof\./ig, 'Prof.').trim();
                
                const isResolved = c.status === 'RESOLVED';
                const statusColor = isResolved ? '#10b981' : '#f59e0b';
                const statusBg = isResolved ? '#ecfdf5' : '#fffbeb';
                const icon = isResolved ? 'check-circle' : 'alert-circle';
                
                html += `
                    <div style="background: white; border-radius: 20px; padding: 1.25rem; border: 1px solid #f3f4f6; box-shadow: 0 4px 12px rgba(0,0,0,0.02); position: relative; overflow: hidden;">
                        <div style="position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: ${statusColor};"></div>
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.5rem;">
                            <h3 style="font-size: 1.05rem; font-weight: 800; color: #111827; margin: 0; padding-right: 1rem; line-height: 1.3;">${c.title}</h3>
                            <div style="display: flex; align-items: center; gap: 6px; font-size: 0.75rem; font-weight: 800; color: ${statusColor}; background: ${statusBg}; padding: 4px 10px; border-radius: 12px; text-transform: uppercase; flex-shrink: 0;">
                                <i data-lucide="${icon}" style="width: 12px; height: 12px;"></i>
                                ${c.status}
                            </div>
                        </div>
                        <p style="font-size: 0.9rem; color: #4b5563; line-height: 1.5; margin: 0 0 1rem 0;">${c.description}</p>
                        
                        <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 1rem; border-top: 1px solid #f3f4f6;">
                            <div style="display: flex; align-items: center; gap: 6px; font-size: 0.8rem; font-weight: 600; color: #9ca3af;">
                                <i data-lucide="user" style="width: 14px; height: 14px;"></i> By ${teacher}
                            </div>
                            <div style="display: flex; align-items: center; gap: 6px; font-size: 0.8rem; font-weight: 600; color: #9ca3af; font-family: monospace;">
                                <i data-lucide="calendar" style="width: 14px; height: 14px;"></i> ${date}
                            </div>
                        </div>
                    </div>
                `;
            });
            html += '</div>';
            
            // Pagination UI
            if (totalPages > 1) {
                html += `
                    <div style="display: flex; justify-content: center; align-items: center; gap: 1rem; margin-top: 1rem;">
                        <button onclick="changeComplaintPage(${currentComplaintPage - 1})" ${currentComplaintPage === 1 ? 'disabled' : ''} style="background: white; border: 1px solid #e5e7eb; border-radius: 12px; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; cursor: ${currentComplaintPage === 1 ? 'not-allowed' : 'pointer'}; opacity: ${currentComplaintPage === 1 ? '0.5' : '1'}; transition: all 0.2s;">
                            <i data-lucide="chevron-left" style="width: 20px; height: 20px; color: #4b5563;"></i>
                        </button>
                        
                        <div style="font-size: 0.9rem; font-weight: 700; color: #111827;">
                            Page ${currentComplaintPage} of ${totalPages}
                        </div>
                        
                        <button onclick="changeComplaintPage(${currentComplaintPage + 1})" ${currentComplaintPage === totalPages ? 'disabled' : ''} style="background: white; border: 1px solid #e5e7eb; border-radius: 12px; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; cursor: ${currentComplaintPage === totalPages ? 'not-allowed' : 'pointer'}; opacity: ${currentComplaintPage === totalPages ? '0.5' : '1'}; transition: all 0.2s;">
                            <i data-lucide="chevron-right" style="width: 20px; height: 20px; color: #4b5563;"></i>
                        </button>
                    </div>
                `;
            }
            
            container.innerHTML = html;
            lucide.createIcons();
        }
        
        window.changeComplaintPage = function(page) {
            const totalPages = Math.ceil(globalComplaintsData.length / complaintsPerPage);
            if (page >= 1 && page <= totalPages) {
                currentComplaintPage = page;
                renderComplaintsUI();
                document.getElementById('view-complaints').scrollTo({top: 0, behavior: 'smooth'});
            }
        };
        
        // --- TIMELINE LOGIC ---
        let _loadDailySchedulePromise = null;
        async function loadDailySchedule(forceRefresh = false) {
            if(!currentEnrolmentId) return;
            const container = document.getElementById('home-timeline-container');
            const dateStr = document.getElementById('home-date-picker')?.value;
            if(!dateStr) return;

            if (_loadDailySchedulePromise && !forceRefresh) return _loadDailySchedulePromise;

            _loadDailySchedulePromise = (async () => {
                // Compute descriptive strings based on selected date
                const todayStr = new Date().toISOString().split('T')[0];
                const isToday = dateStr === todayStr;
                const dateObj = new Date(dateStr);
                const shortDate = isToday ? 'Today' : dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                
                // Update top header date
                const topDateEl = document.getElementById('home-current-date-top');
                if (topDateEl) topDateEl.textContent = dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });            
                
                // Update section titles
                const agendaTitle = document.getElementById('agenda-title');
                if (agendaTitle) agendaTitle.textContent = isToday ? "Attendance — Today" : `Attendance — ${shortDate}`;
                const syllabusTitle = document.getElementById('syllabus-title');
                if(syllabusTitle) syllabusTitle.textContent = isToday ? "Syllabus Covered Today" : `Syllabus Covered on ${shortDate}`;
                const notesTitle = document.getElementById('notes-title');
                if(notesTitle) notesTitle.textContent = isToday ? "New Notes Added Today" : `Notes Added on ${shortDate}`;

                const scheduleCacheKey = 'student_schedule_' + currentEnrolmentId + '_' + dateStr;
                if (!forceRefresh) {
                    try {
                        const raw = sessionStorage.getItem(scheduleCacheKey);
                        if (raw) {
                            const parsed = JSON.parse(raw);
                            if (parsed && (Date.now() - parsed.timestamp < 5 * 60 * 1000)) {
                                if (container) container.innerHTML = parsed.timelineHtml || '';
                                const progContainer = document.getElementById('home-progress-container');
                                if (progContainer) progContainer.innerHTML = parsed.progHtml || '';
                                const periodCountEl = document.getElementById('home-period-count');
                                if (periodCountEl) periodCountEl.textContent = parsed.periodCount || '';
                                const syllabusContainer = document.getElementById('home-syllabus-container');
                                const syllabusHeader = document.getElementById('syllabus-section-header');
                                if (syllabusHeader) syllabusHeader.style.display = 'flex';
                                if (syllabusContainer) syllabusContainer.innerHTML = parsed.syllabusHtml || '';
                                const notesContainer = document.getElementById('home-notes-container');
                                const notesHeader = document.getElementById('notes-section-header');
                                if (notesHeader) notesHeader.style.display = 'flex';
                                if (notesContainer) notesContainer.innerHTML = parsed.notesHtml || '';
                                const videoContainer = document.getElementById('home-video-container');
                                const videoHeader = document.getElementById('video-section-header');
                                if (videoHeader) videoHeader.style.display = 'flex';
                                if (videoContainer) videoContainer.innerHTML = parsed.videoHtml || '';
                                const assignContainer = document.getElementById('home-assign-container');
                                const assignHeader = document.getElementById('assign-section-header');
                                if (assignHeader) assignHeader.style.display = 'flex';
                                if (assignContainer) assignContainer.innerHTML = parsed.assignHtml || '';
                                if (window.lucide) window.lucide.createIcons();
                                return; // Zero network queries!
                            }
                        }
                    } catch (ce) {}
                }

                container.innerHTML = '<div style="text-align:center; padding: 2rem; color: var(--text-muted);"><i data-lucide="loader-2" style="animation: spin 2s linear infinite;"></i></div>';
                lucide.createIcons();

            try {
                // 1. Resolve student's subjects (from memory if available)
                let stdSubjData = window.__studentSubjects;
                if (!stdSubjData || stdSubjData.length === 0) {
                    const { data: sData } = await supabaseClient
                        .from('student_subjects')
                        .select('subject_id, subjects(id, subject_name)')
                        .eq('student_enrolment_id', currentEnrolmentId)
                        .is('deleted_at', null);
                    stdSubjData = sData || [];
                    window.__studentSubjects = stdSubjData;
                }
                    
                const globalSubjectIds = stdSubjData.map(s => s.subject_id || s.subjects?.id).filter(Boolean);
                const subjectNamesMap = {};
                stdSubjData.forEach(s => {
                    const sId = s.subject_id || s.subjects?.id;
                    if (sId) subjectNamesMap[sId] = s.subjects?.subject_name || 'Class';
                });
                
                // 2. Fetch Teacher Assignments to map TA -> Subject & Teacher
                let allTaIds = [];
                let taMap = {}; 
                if (globalSubjectIds.length > 0) {
                    const { data: taData } = await supabaseClient
                        .from('teacher_assignments')
                        .select('id, subject_id, subjects(subject_name), profiles!teacher_assignments_profile_id_fkey(full_name)')
                        .in('subject_id', globalSubjectIds)
                        .is('deleted_at', null);
                        
                    if (taData) {
                        taData.forEach(t => {
                            allTaIds.push(t.id);
                            taMap[t.id] = {
                                subjectName: t.subjects?.subject_name || subjectNamesMap[t.subject_id] || 'Class',
                                teacherName: t.profiles?.full_name || 'Faculty',
                                subjectId: t.subject_id
                            };
                        });
                    }
                }

                // 3. Fetch Attendance Records for the day
                const { data, error } = await supabaseClient
                    .from('attendance_records')
                    .select(`
                        status,
                        attendance_sessions!inner (
                            attendance_date, start_time, end_time,
                            teacher_assignments!inner (
                                id, subject_id,
                                subjects ( subject_name ),
                                profiles!teacher_assignments_profile_id_fkey(full_name, phone)
                            )
                        )
                    `)
                    .eq('student_enrolment_id', currentEnrolmentId)
                    .eq('attendance_sessions.attendance_date', dateStr)
                    .is('deleted_at', null);

                if (error) throw error;
                
                // Process Attendance UI
                const container = document.getElementById('home-timeline-container');
                const progContainer = document.getElementById('home-progress-container');
                const attHeader = document.getElementById('attendance-section-header');

                if (!data || data.length === 0) {
                    // Hide progress bar
                    if(progContainer) progContainer.innerHTML = '';
                    document.getElementById('home-period-count').textContent = '';
                    
                    if (attHeader) attHeader.style.display = 'flex';
                    container.innerHTML = `
                        <div style="text-align:center; padding: 3rem 1rem;">
                            <div style="width:60px;height:60px;border-radius:18px;background:var(--surface-3);display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;color:var(--text-4);">
                                <i data-lucide="coffee" style="width:28px;height:28px;"></i>
                            </div>
                            <div style="font-size:0.95rem;font-weight:800;color:var(--text-2);font-family:var(--font-head);margin-bottom:4px;">No Sessions Scheduled</div>
                            <div style="font-size:0.8rem;color:var(--text-4);">A great day for self-study and catching up!</div>
                        </div>
                    `;
                } else {
                    if (attHeader) attHeader.style.display = 'flex';

                    // Sort data in JS
                    data.sort((a, b) => {
                        const tA = a.attendance_sessions.start_time || '00:00';
                        const tB = b.attendance_sessions.start_time || '00:00';
                        return tA.localeCompare(tB);
                    });
                    
                    // Calculate Progress
                    const totalClasses = data.length;
                    const attendedClasses = data.filter(d => d.status === 'PRESENT').length;
                    const progressPct = totalClasses > 0 ? Math.round((attendedClasses / totalClasses) * 100) : 0;
                    
                    document.getElementById('home-period-count').textContent = `${totalClasses} period${totalClasses !== 1 ? 's' : ''}`;
                    
                    if(progContainer) {
                        progContainer.innerHTML = `
                            <div style="background: white; border-radius: 9px; padding: 0.45rem 0.75rem; margin-bottom: 0.5rem; border: 1.5px solid var(--border); display: flex; align-items: center; gap: 0.65rem; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
                                <div style="flex: 1; height: 5px; background: var(--surface-3); border-radius: 99px; overflow: hidden;">
                                    <div style="height: 100%; width: ${progressPct}%; background: var(--emerald); border-radius: 99px; transition: width 0.5s;"></div>
                                </div>
                                <div style="font-size: 0.75rem; font-weight: 800; color: ${progressPct > 0 ? 'var(--emerald)' : 'var(--text-3)'}; font-family: var(--font-head); white-space: nowrap;">
                                    ${attendedClasses}/${totalClasses}
                                </div>
                            </div>
                        `;
                    }
                    
                    let html = '<div style="display: flex; flex-direction: column; gap: 0.5rem; margin-top: 0.2rem;">';
                    data.forEach(rec => {
                        const session = rec.attendance_sessions;
                        const ta = session.teacher_assignments;
                        const subject = ta.subjects?.subject_name || 'Class';
                        const teacher = ta.profiles?.full_name ? (ta.profiles.full_name.includes(' ') ? (ta.profiles.full_name.startsWith('Mr') || ta.profiles.full_name.startsWith('Mrs') ? ta.profiles.full_name : 'Prof. ' + ta.profiles.full_name) : 'Prof. ' + ta.profiles.full_name) : 'Faculty';
                        const isPresent = rec.status === 'PRESENT';
                        const teacherPhone = ta.profiles?.phone || '';

                        const statusColor = isPresent ? 'var(--emerald)' : 'var(--rose)';
                        const statusBg = isPresent ? 'var(--emerald-soft)' : 'var(--rose-soft)';
                        const statusText = isPresent ? 'P' : 'A';
                        const time = (session.start_time && session.end_time)
                            ? `${formatTime12(session.start_time)} – ${formatTime12(session.end_time)}`
                            : session.start_time ? formatTime12(session.start_time) : 'N/A';
                        
                        html += `
                            <div style="display:flex;align-items:center;gap:0.7rem;background:white;border-radius:13px;padding:0.75rem 0.9rem;border:1.5px solid var(--border);">
                                <div style="width:34px;height:34px;border-radius:10px;background:${statusBg};color:${statusColor};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                                    <span style="font-size:1.15rem;font-weight:900;font-family:var(--font-head);">${statusText}</span>
                                </div>
                                <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;">
                                    <div style="display: flex; align-items: baseline; gap: 0.4rem;">
                                        <div style="font-size:0.88rem;font-weight:800;color:var(--text-1);font-family:var(--font-head);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${subject}</div>
                                        <div style="font-size:0.68rem;font-weight:600;color:var(--text-3);white-space:nowrap;flex-shrink:0;">• ${time}</div>
                                    </div>
                                    <div style="font-size:0.75rem;font-weight:500;color:var(--text-4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${teacher}</div>
                                </div>
                                ${(teacherPhone && !isPresent) ? `
                                <a href="tel:${teacherPhone}" style="width:32px;height:32px;border-radius:10px;background:var(--bg);color:var(--brand);display:flex;align-items:center;justify-content:center;border:1px solid var(--border);flex-shrink:0;cursor:pointer;transition:all 0.2s;" onmouseover="this.style.background='rgba(99,102,241,0.1)';this.style.borderColor='rgba(99,102,241,0.3)';" onmouseout="this.style.background='var(--bg)';this.style.borderColor='var(--border)';">
                                    <i data-lucide="phone-call" style="width:15px;height:15px;"></i>
                                </a>
                                ` : ''}
                            </div>
                        `;
                    });
                    html += '</div>';
                    container.innerHTML = html;
                }
                
                // 4. Fetch Syllabus Progress, Notes, Videos, Assignments for globalSubjectIds
                const syllabusMap = {};
                const notesMap = {};
                const videosMap = {};
                const assignMap = {};
                
                if (allTaIds.length > 0) {
                    const { data: progData } = await supabaseClient
                        .from('syllabus_progress')
                        .select('teacher_assignment_id, unit_id, added_percent, total_percent, previous_percent, topics_covered, note, attendance_session_id, syllabus_units(unit_name, unit_no)')
                        .in('teacher_assignment_id', allTaIds)
                        .eq('progress_date', dateStr)
                        .is('deleted_at', null);
                        
                    if (progData) {
                        progData.forEach(p => {
                            const taInfo = taMap[p.teacher_assignment_id];
                            const subjectName = taInfo ? taInfo.subjectName : 'Class';
                            const teacherName = taInfo ? taInfo.teacherName : 'Faculty';
                            const unitName = p.syllabus_units?.unit_name || 'Unknown Unit';
                            
                            let startTime = '';
                            let endTime = '';
                            if (data && data.length > 0) {
                                const rec = data.find(d => (p.attendance_session_id && d.attendance_sessions.id === p.attendance_session_id) || d.attendance_sessions.teacher_assignments.id === p.teacher_assignment_id);
                                if (rec) {
                                    startTime = rec.attendance_sessions.start_time || '';
                                    endTime = rec.attendance_sessions.end_time || '';
                                }
                            }
                            
                            const key = subjectName + '|' + unitName;
                            const parsedTopics = parseStudentSyllabusTopics(p.note, [], p.topics_covered);
                            
                            if (!syllabusMap[key]) {
                                syllabusMap[key] = {
                                    subjectName: subjectName,
                                    teacherName: teacherName,
                                    startTime: startTime,
                                    endTime: endTime,
                                    unit: unitName,
                                    unitNo: p.syllabus_units?.unit_no || '',
                                    added: 0,
                                    total: 0,
                                    topics: [],
                                    note: ''
                                };
                            }
                            
                            syllabusMap[key].added = Math.max(syllabusMap[key].added, parseFloat(p.added_percent || 0));
                            syllabusMap[key].total = Math.max(syllabusMap[key].total, parseFloat(p.total_percent || 0));
                            
                            if (parsedTopics.topics && parsedTopics.topics.length > 0) {
                                parsedTopics.topics.forEach(t => {
                                    if (!syllabusMap[key].topics.some(ex => ex.no === t.no && ex.title === t.title)) {
                                        syllabusMap[key].topics.push(t);
                                    }
                                });
                            }
                            if (parsedTopics.remarks && !syllabusMap[key].note) {
                                syllabusMap[key].note = parsedTopics.remarks;
                            } else if (p.note && !syllabusMap[key].note && p.note !== 'Logged via 1-Tap Daily Task') {
                                syllabusMap[key].note = p.note;
                            }
                        });
                    }
                }
                
                if (globalSubjectIds.length > 0) {
                    const { data: notesData } = await supabaseClient
                        .from('unit_study_materials')
                        .select('subject_id, created_at, notes_title, notes_url, material_type, is_exam_important')
                        .in('subject_id', globalSubjectIds)
                        .gte('created_at', dateStr + 'T00:00:00')
                        .lte('created_at', dateStr + 'T23:59:59.999Z')
                        .is('deleted_at', null);
                    if (notesData) {
                        notesData.forEach(n => {
                            if(!notesMap[n.subject_id]) notesMap[n.subject_id] = [];
                            notesMap[n.subject_id].push(n);
                        });
                    }
                    
                    const { data: videosData } = await supabaseClient
                        .from('lecture_videos')
                        .select('subject_id, created_at, video_title, video_url')
                        .in('subject_id', globalSubjectIds)
                        .gte('created_at', dateStr + 'T00:00:00')
                        .lte('created_at', dateStr + 'T23:59:59.999Z')
                        .is('deleted_at', null);
                    if (videosData) {
                        videosData.forEach(v => {
                            if(!videosMap[v.subject_id]) videosMap[v.subject_id] = [];
                            videosMap[v.subject_id].push(v);
                        });
                    }
                    
                    const { data: assignmentsData } = await supabaseClient
                        .from('unit_assignments')
                        .select('subject_id, created_at, title, due_date')
                        .in('subject_id', globalSubjectIds)
                        .gte('created_at', dateStr + 'T00:00:00')
                        .lte('created_at', dateStr + 'T23:59:59.999Z')
                        .is('deleted_at', null);
                    if (assignmentsData) {
                        assignmentsData.forEach(a => {
                            if(!assignMap[a.subject_id]) assignMap[a.subject_id] = [];
                            assignMap[a.subject_id].push(a);
                        });
                    }
                }

                // Build Syllabus HTML separately
                let syllabusHtmlOut = '';
                let hasSyllabus = false;
                
                Object.values(syllabusMap).forEach(u => {
                    hasSyllabus = true;
                    // format numbers nicely
                    const addedStr = Number.isInteger(u.added) ? u.added : u.added.toFixed(0);
                    const totalStr = Number.isInteger(u.total) ? u.total : u.total.toFixed(0);
                    const prevStr = Number.isInteger(u.total - u.added) ? (u.total - u.added) : (u.total - u.added).toFixed(0);
                    const remStr = Number.isInteger(100 - u.total) ? (100 - u.total) : (100 - u.total).toFixed(0);
                    
                    const timeStr = u.startTime ? formatTime12(u.startTime) + (u.endTime ? ' - ' + formatTime12(u.endTime) : '') : '';
                    let timeHtml = '';
                    if (timeStr) {
                        timeHtml = `
                            <span style="color: var(--border);">|</span>
                            <span style="display: flex; align-items: center; gap: 3px;"><i data-lucide="clock" style="width: 10px; height: 10px;"></i> ${timeStr}</span>
                        `;
                    }

                    let tName = u.teacherName;
                    if(tName !== 'Faculty' && !tName.startsWith('Mr') && !tName.startsWith('Mrs') && !tName.startsWith('Prof')) tName = 'Prof. ' + tName;
                    
                    let topicsHtml = '';
                    if (u.topics && u.topics.length > 0) {
                        topicsHtml = `
                            <div style="margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--border);">
                                <div style="font-size: 0.65rem; font-weight: 800; color: var(--text-3); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px; display: flex; align-items: center; gap: 4px;">
                                    <i data-lucide="check-circle-2" style="width: 12px; height: 12px; color: var(--emerald);"></i>
                                    <span>Topics Completed That Day (${u.topics.length})</span>
                                </div>
                                <div style="display: flex; flex-direction: column; gap: 5px;">
                                    ${u.topics.map(t => `
                                        <div style="background: rgba(14, 165, 233, 0.05); border: 1px solid rgba(14, 165, 233, 0.15); border-radius: 8px; padding: 6px 9px; display: flex; align-items: flex-start; gap: 6px;">
                                            ${t.no ? `<span style="background: var(--sky); color: white; border-radius: 4px; padding: 1px 5px; font-size: 0.6rem; font-weight: 800; font-family: var(--font-head); flex-shrink: 0; margin-top: 1px;">${escapeStudentHtml(t.no)}</span>` : '<span style="color: var(--sky); font-weight: 800; font-size: 0.7rem; flex-shrink: 0;">•</span>'}
                                            <span style="font-size: 0.74rem; font-weight: 700; color: var(--text-1); line-height: 1.25;">${escapeStudentHtml(t.title || ('Topic ' + (t.no || '')))}</span>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        `;
                    }

                    let noteHtml = '';
                    if (u.note && u.note.trim() && u.note !== 'Logged via 1-Tap Daily Task') {
                        noteHtml = `
                            <div style="margin-top: 8px; font-size: 0.7rem; color: var(--text-3); background: #f8fafc; border-radius: 8px; padding: 6px 9px; display: flex; align-items: flex-start; gap: 6px; border-left: 3px solid var(--sky);">
                                <i data-lucide="message-square" style="width: 12px; height: 12px; flex-shrink: 0; margin-top: 1px; color: var(--sky);"></i>
                                <span style="font-style: italic; line-height: 1.3;">${escapeStudentHtml(u.note)}</span>
                            </div>
                        `;
                    }

                    syllabusHtmlOut += `
                        <div style="background: white; border-radius: 13px; padding: 1rem; border: 1.5px solid var(--border); margin-bottom: 0.6rem; box-shadow: 0 2px 8px rgba(0,0,0,0.02);">
                            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
                                <div style="display: flex; gap: 0.75rem;">
                                    <div style="width: 32px; height: 32px; border-radius: 8px; background: var(--sky-soft); color: var(--sky); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                                        <i data-lucide="book-check" style="width: 16px; height: 16px;"></i>
                                    </div>
                                    <div style="flex: 1; min-width: 0;">
                                        <h3 style="font-size: 0.88rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head); margin: 0 0 4px 0; line-height: 1.1;">${u.subjectName}</h3>
                                        <div style="font-size: 0.68rem; font-weight: 600; color: var(--text-3); display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                            <span style="display: flex; align-items: center; gap: 3px;"><i data-lucide="user" style="width: 10px; height: 10px;"></i> ${tName}</span>
                                            ${timeHtml}
                                        </div>
                                    </div>
                                </div>
                                <div style="font-size: 0.65rem; font-weight: 800; color: var(--sky); background: var(--sky-soft); padding: 3px 8px; border-radius: 12px; font-family: var(--font-head); flex-shrink: 0;">+${addedStr}% Added</div>
                            </div>
                            <div style="margin-bottom: 10px; font-size: 0.78rem; font-weight: 700; color: var(--text-2); padding-left: 2px;">
                                ${u.unit}
                            </div>
                            <div style="display: flex; justify-content: space-between; font-size: 0.65rem; font-weight: 600; color: var(--text-4); margin-bottom: 6px; padding-left: 2px;">
                                <span>Prev: ${prevStr}%</span>
                                <span style="color: var(--text-1); font-weight: 700;">Total: ${totalStr}%</span>
                                <span>Rem: ${remStr}%</span>
                            </div>
                            <div style="height: 6px; background: var(--surface-3); border-radius: 99px; overflow: hidden; display: flex;">
                                <div style="height: 100%; width: ${prevStr}%; background: var(--sky); opacity: 0.3;"></div>
                                <div style="height: 100%; width: ${addedStr}%; background: var(--sky);"></div>
                            </div>
                            ${topicsHtml}
                            ${noteHtml}
                        </div>
                    `;
                });
                
                const syllabusContainer = document.getElementById('home-syllabus-container');
                const syllabusHeader = document.getElementById('syllabus-section-header');
                
                if (hasSyllabus) {
                    syllabusHeader.style.display = 'flex';
                    syllabusContainer.innerHTML = syllabusHtmlOut;
                } else {
                    syllabusHeader.style.display = 'flex';
                    syllabusContainer.innerHTML = `
                        <div style="text-align:center; padding: 2rem 1rem; background: white; border-radius: 16px; border: 1.5px solid var(--border);">
                            <div style="color: var(--text-4); font-size: 0.85rem;">No syllabus updates for this date.</div>
                        </div>
                    `;
                }

                // Build Notes HTML separately
                let notesHtmlOut = '';
                let hasNotes = false;
                
                Object.keys(notesMap).forEach(subjectId => {
                    const notesList = notesMap[subjectId];
                    if (notesList && notesList.length > 0) {
                        hasNotes = true;
                        const rec = (data && data.length > 0) ? data.find(d => d.attendance_sessions.teacher_assignments.subject_id === subjectId) : null;
                        const subjectName = rec ? (rec.attendance_sessions.teacher_assignments.subjects?.subject_name || 'Class') : (subjectNamesMap[subjectId] || 'Class');
                        
                        notesList.forEach(note => {
                            notesHtmlOut += `
                                <div style="background: white; border-radius: 13px; padding: 0.85rem 1rem; border: 1.5px solid var(--border); margin-bottom: 0.6rem; display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; box-shadow: 0 2px 8px rgba(0,0,0,0.02);">
                                    <div style="display: flex; align-items: center; gap: 0.75rem; flex: 1; min-width: 0;">
                                        <div style="width: 36px; height: 36px; border-radius: 8px; background: var(--amber-soft); color: var(--amber); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                                            <i data-lucide="file-text" style="width: 16px; height: 16px;"></i>
                                        </div>
                                        <div style="flex: 1; min-width: 0;">
                                            <h3 style="font-size: 0.85rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head); margin: 0 0 3px 0; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${note.notes_title}</h3>
                                            <div style="font-size: 0.65rem; font-weight: 600; color: var(--text-4); display: flex; align-items: center; gap: 4px;"><i data-lucide="book-open" style="width: 10px; height: 10px;"></i> ${subjectName}</div>
                                        </div>
                                    </div>
                                    <a href="${note.notes_url}" target="_blank" style="background: var(--brand); color: white; border-radius: 8px; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; text-decoration: none; box-shadow: 0 2px 6px rgba(79,70,229,0.3);">
                                        <i data-lucide="download" style="width: 14px; height: 14px;"></i>
                                    </a>
                                </div>
                            `;
                        });
                    }
                });
                
                const notesContainer = document.getElementById('home-notes-container');
                const notesHeader = document.getElementById('notes-section-header');
                
                if (hasNotes) {
                    notesHeader.style.display = 'flex';
                    notesContainer.innerHTML = notesHtmlOut;
                } else {
                    notesHeader.style.display = 'flex';
                    notesContainer.innerHTML = `
                        <div style="text-align:center; padding: 2rem 1rem; background: white; border-radius: 16px; border: 1.5px solid var(--border);">
                            <div style="color: var(--text-4); font-size: 0.85rem;">No new notes for this date.</div>
                        </div>
                    `;
                }
                
                // Build Videos HTML separately
                let videosHtmlOut = '';
                let hasVideos = false;
                
                Object.keys(videosMap).forEach(subjectId => {
                    const videoList = videosMap[subjectId];
                    if (videoList && videoList.length > 0) {
                        hasVideos = true;
                        const rec = (data && data.length > 0) ? data.find(d => d.attendance_sessions.teacher_assignments.subject_id === subjectId) : null;
                        const subjectName = rec ? (rec.attendance_sessions.teacher_assignments.subjects?.subject_name || 'Class') : (subjectNamesMap[subjectId] || 'Class');
                        
                        videoList.forEach(vid => {
                            videosHtmlOut += `
                                <div style="background: white; border-radius: 13px; overflow: hidden; border: 1.5px solid var(--border); margin-bottom: 0.8rem; box-shadow: 0 2px 8px rgba(0,0,0,0.02);">
                                    <div style="position: relative; aspect-ratio: 16/9; background: #e2e8f0; cursor: pointer; display: flex; align-items: center; justify-content: center;" onclick="playVideo('${vid.video_url}', '${vid.video_title.replace(/'/g, "\\'")}')">
                                        <div style="width: 48px; height: 48px; background: rgba(0,0,0,0.6); border-radius: 50%; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);">
                                            <i data-lucide="play" style="width: 24px; height: 24px; color: white; margin-left: 3px;"></i>
                                        </div>
                                        <div style="position: absolute; bottom: 8px; right: 8px; background: rgba(0,0,0,0.7); color: white; font-size: 0.6rem; font-weight: 700; padding: 2px 6px; border-radius: 4px; backdrop-filter: blur(4px);">Video</div>
                                    </div>
                                    <div style="padding: 0.8rem 1rem;">
                                        <h3 style="font-size: 0.85rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head); margin: 0 0 3px 0; line-height: 1.2;">${vid.video_title}</h3>
                                        <div style="font-size: 0.65rem; font-weight: 600; color: var(--text-4); display: flex; align-items: center; gap: 4px;"><i data-lucide="book-open" style="width: 10px; height: 10px;"></i> ${subjectName}</div>
                                    </div>
                                </div>
                            `;
                        });
                    }
                });
                
                const videoContainer = document.getElementById('home-video-container');
                const videoHeader = document.getElementById('video-section-header');
                
                if(videoContainer && videoHeader) {
                    if(hasVideos) {
                        videoHeader.style.display = 'flex';
                        videoContainer.innerHTML = videosHtmlOut;
                    } else {
                        videoHeader.style.display = 'flex';
                        videoContainer.innerHTML = `
                            <div style="text-align:center; padding: 3rem 1rem; background: white; border-radius: 16px; border: 1.5px solid var(--border);">
                                <div style="width:60px;height:60px;border-radius:18px;background:var(--surface-3);display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;color:var(--text-4);">
                                    <i data-lucide="video-off" style="width:28px;height:28px;"></i>
                                </div>
                                <div style="font-size:0.95rem;font-weight:800;color:var(--text-2);font-family:var(--font-head);margin-bottom:4px;">No Videos Today</div>
                                <div style="color: var(--text-4); font-size: 0.85rem;">No new video lectures scheduled for this date.</div>
                            </div>
                        `;
                    }
                }

                // Build Assignments HTML separately
                let assignHtmlOut = '';
                let hasAssign = false;
                
                Object.keys(assignMap).forEach(subjectId => {
                    const assignList = assignMap[subjectId];
                    if (assignList && assignList.length > 0) {
                        hasAssign = true;
                        const subjectName = subjectNamesMap[subjectId] || 'Class';
                        
                        assignList.forEach(a => {
                            assignHtmlOut += `
                                <div style="background: white; border-radius: 13px; padding: 0.85rem 1rem; border: 1.5px solid var(--border); margin-bottom: 0.6rem; display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; box-shadow: 0 2px 8px rgba(0,0,0,0.02);">
                                    <div style="display: flex; align-items: center; gap: 0.75rem; flex: 1; min-width: 0;">
                                        <div style="width: 36px; height: 36px; border-radius: 8px; background: #e0e7ff; color: #4f46e5; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                                            <i data-lucide="clipboard-list" style="width: 16px; height: 16px;"></i>
                                        </div>
                                        <div style="flex: 1; min-width: 0;">
                                            <h3 style="font-size: 0.85rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head); margin: 0 0 3px 0; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${a.title || a.assignment_title}</h3>
                                            <div style="font-size: 0.65rem; font-weight: 600; color: var(--text-4); display: flex; align-items: center; gap: 4px;"><i data-lucide="book-open" style="width: 10px; height: 10px;"></i> ${subjectName}</div>
                                        </div>
                                    </div>
                                    <div style="font-size: 0.6rem; font-weight: 800; color: #ef4444; background: #fee2e2; padding: 4px 8px; border-radius: 12px; font-family: var(--font-head); white-space: nowrap;">Due: ${a.due_date}</div>
                                </div>
                            `;
                        });
                    }
                });
                
                const assignContainer = document.getElementById('home-assign-container');
                const assignHeader = document.getElementById('assign-section-header');
                
                if (assignContainer && assignHeader) {
                    if (hasAssign) {
                        assignHeader.style.display = 'flex';
                        assignContainer.innerHTML = assignHtmlOut;
                    } else {
                        assignHeader.style.display = 'flex';
                        assignContainer.innerHTML = `
                            <div style="text-align:center; padding: 2rem 1rem; background: white; border-radius: 16px; border: 1.5px solid var(--border);">
                                <div style="color: var(--text-4); font-size: 0.85rem;">No assignments given for this date.</div>
                            </div>
                        `;
                    }
                }
                lucide.createIcons();

                // Save to 5-minute session cache
                try {
                    const progContainer = document.getElementById('home-progress-container');
                    const periodCountEl = document.getElementById('home-period-count');
                    sessionStorage.setItem(scheduleCacheKey, JSON.stringify({
                        timelineHtml: container ? container.innerHTML : '',
                        progHtml: progContainer ? progContainer.innerHTML : '',
                        periodCount: periodCountEl ? periodCountEl.textContent : '',
                        syllabusHtml: syllabusContainer ? syllabusContainer.innerHTML : '',
                        notesHtml: notesContainer ? notesContainer.innerHTML : '',
                        videoHtml: videoContainer ? videoContainer.innerHTML : '',
                        assignHtml: assignContainer ? assignContainer.innerHTML : '',
                        timestamp: Date.now()
                    }));
                } catch (ce) {}
            } catch(e) {
                console.error(e);
                container.innerHTML = '<div style="text-align:center; padding: 2rem; color: #ef4444;">Error loading schedule.</div>';
            }
            })().finally(() => {
                _loadDailySchedulePromise = null;
            });
            return _loadDailySchedulePromise;
        }

        // Change Password Form
        const passwordForm = document.getElementById('password-form');
        if (passwordForm) {
            passwordForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const pwInput = document.getElementById('new-password').value;
            const msgDiv = document.getElementById('password-msg');
            const btn = document.getElementById('btn-change-password');
            
            if (pwInput.length < 6) {
                msgDiv.style.display = 'block';
                msgDiv.textContent = 'Password must be at least 6 characters.';
                msgDiv.style.background = '#fee2e2';
                msgDiv.style.color = '#ef4444';
                return;
            }
            
            btn.innerHTML = '<i data-lucide="loader-2" style="width:18px;height:18px;animation: spin 2s linear infinite;"></i> Updating...';
            btn.disabled = true;
            lucide.createIcons();
            
            const { error } = await supabaseClient.auth.updateUser({ password: pwInput });
            
            if (error) {
                msgDiv.style.display = 'block';
                msgDiv.style.background = '#fee2e2';
                msgDiv.style.color = '#ef4444';
                msgDiv.textContent = error.message;
            } else {
                msgDiv.style.display = 'block';
                msgDiv.style.background = '#d1fae5';
                msgDiv.style.color = '#059669';
                msgDiv.textContent = 'Password updated successfully!';
                document.getElementById('new-password').value = '';
            }
            
            btn.innerHTML = 'Update Password';
            btn.disabled = false;
        });
        }

        // --- FEEDBACK LOGIC ---
        let currentFbCampaigns = [];
        let currentFbTeachers = [];
        let currentFbQuestions = [];
        let selectedFbCampaignId = null;
        let selectedFbTeacherId = null;

        function openFeedback(e) {
            if (e && e.preventDefault) e.preventDefault();
            const curTab = document.querySelector('.view-section.active')?.id?.replace('view-', '') || 'hub';
            window.__overlaySourceTab = curTab;
            const view = document.getElementById('view-feedback');
            if (view) {
                view.style.display = 'block';
                document.body.style.overflow = 'hidden';
            }
            showFbHome();
            loadFeedbackData();
        }
        function closeFeedback(e) {
            if (e) {
                if (e.preventDefault) e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
            }
            // Strict 100% Mandatory Feedback Gate check
            if (window.__isFeedbackMandatory) {
                const rem = window.__mandatoryRemainingCount || 1;
                const msg = `🔒 Mandatory Evaluation: Please evaluate all assigned faculty (${rem} remaining) to unlock your portal.`;
                if (typeof showToast === 'function') {
                    showToast(msg, 'warning');
                } else {
                    alert(msg);
                }
                return false;
            }
            const view = document.getElementById('view-feedback');
            if (view) view.style.display = 'none';
            document.body.style.overflow = '';
            if (typeof window.switchTab === 'function') {
                window.switchTab(window.__overlaySourceTab || 'hub');
            }
            if (typeof window.guardAgainstGhostClick === 'function') window.guardAgainstGhostClick();
        }

        function showFbHome() {
            document.getElementById('fb-home-view').style.display = 'block';
            document.getElementById('fb-teachers-view').style.display = 'none';
            document.getElementById('fb-form-view').style.display = 'none';
            const vf = document.getElementById('view-feedback');
            if (vf) vf.scrollTop = 0;

            const closeBtn = document.getElementById('fb-home-close-btn');
            const lockIcon = document.getElementById('fb-home-lock-icon');
            const subTitle = document.getElementById('fb-home-header-subtitle');
            if (window.__isFeedbackMandatory) {
                if (closeBtn) closeBtn.style.display = 'none';
                if (lockIcon) lockIcon.style.display = 'flex';
                if (subTitle) subTitle.innerHTML = `<span style="color:#fde047; font-weight:800;">🔒 MANDATORY • ${window.__mandatoryRemainingCount || ''} FACULTY PENDING</span>`;
            } else {
                if (closeBtn) closeBtn.style.display = 'flex';
                if (lockIcon) lockIcon.style.display = 'none';
                if (subTitle) subTitle.textContent = 'Hub Section';
            }
            if (window.lucide) lucide.createIcons();
        }
        function showFbTeachers() {
            document.getElementById('fb-home-view').style.display = 'none';
            document.getElementById('fb-teachers-view').style.display = 'block';
            document.getElementById('fb-form-view').style.display = 'none';
            const vf = document.getElementById('view-feedback');
            if (vf) vf.scrollTop = 0;
            if (window.lucide) lucide.createIcons();
        }
        function showFbForm() {
            document.getElementById('fb-home-view').style.display = 'none';
            document.getElementById('fb-teachers-view').style.display = 'none';
            document.getElementById('fb-form-view').style.display = 'block';
            const vf = document.getElementById('view-feedback');
            if (vf) vf.scrollTop = 0;
            if (window.lucide) lucide.createIcons();
        }

        function switchFbTab(tab) {
            const btnNew = document.getElementById('fb-tab-new');
            const btnPast = document.getElementById('fb-tab-past');
            const secNew = document.getElementById('fb-new-section');
            const secPast = document.getElementById('fb-past-section');
            
            btnNew.style.color = 'var(--text-4)';
            btnNew.style.borderBottom = '2.5px solid transparent';
            btnPast.style.color = 'var(--text-4)';
            btnPast.style.borderBottom = '2.5px solid transparent';

            if(tab === 'new') {
                btnNew.style.color = 'var(--brand)';
                btnNew.style.borderBottom = '2.5px solid var(--brand)';
                secNew.style.display = 'block';
                secPast.style.display = 'none';
            } else {
                btnPast.style.color = 'var(--brand)';
                btnPast.style.borderBottom = '2.5px solid var(--brand)';
                secNew.style.display = 'none';
                secPast.style.display = 'block';
            }
        }

        function isSubjectMatchingCampaign(subject, targetSubjectType) {
            if (!subject) return false;
            const target = (targetSubjectType || 'BOTH').toUpperCase();
            if (target === 'BOTH') return true;

            let sType = (subject.subject_type || '').toUpperCase();
            if (!sType) {
                const name = (subject.subject_name || '').toLowerCase();
                if (name.includes('practical') || name.includes('lab') || name.includes('workshop')) {
                    sType = 'PRACTICAL';
                } else {
                    sType = 'THEORY';
                }
            }
            return sType === target;
        }

        function isValidUUID(str) {
            return typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str.trim());
        }

        // --- 100% MANDATORY FACULTY FEEDBACK GATE ---
        async function checkAndEnforceMandatoryFeedback() {
            try {
                const context = await ensureStudentContext();
                if (!context || !context.instituteId || !context.enrolmentId) return false;

                const instituteId = context.instituteId;
                const enrolmentId = context.enrolmentId;
                const studentProfileId = context.profileId;
                const now = new Date();

                // 1. Fetch active feedback campaigns for student's institute
                const { data: campaigns, error: campErr } = await supabaseClient
                    .from('feedback_campaigns')
                    .select('*, feedback_questions(*)')
                    .eq('institute_id', instituteId)
                    .eq('is_active', true)
                    .gte('expires_at', now.toISOString())
                    .is('deleted_at', null)
                    .order('created_at', { ascending: false });

                if (campErr || !campaigns || campaigns.length === 0) {
                    window.__isFeedbackMandatory = false;
                    window.__mandatoryRemainingCount = 0;
                    document.body.classList.remove('feedback-locked');
                    const closeBtn = document.getElementById('fb-home-close-btn');
                    if (closeBtn) closeBtn.style.display = 'flex';
                    const lockIcon = document.getElementById('fb-home-lock-icon');
                    if (lockIcon) lockIcon.style.display = 'none';
                    return false;
                }

                // 2. Filter campaigns targeting student's department, class, semester
                const enr = window.currentStudentEnrolmentData;
                const deptId = enr?.department_id || window.currentDepartmentId;
                const clsId = enr?.class_id || window.currentClassId;
                const semId = enr?.semester_id || window.currentSemesterId;

                const targetedCampaigns = campaigns.filter(c => {
                    if (c.target_departments && c.target_departments.length > 0) {
                        if (deptId && !c.target_departments.includes(deptId)) return false;
                    }
                    if (c.target_classes && c.target_classes.length > 0) {
                        if (clsId && !c.target_classes.includes(clsId)) return false;
                    }
                    if (c.target_semesters && c.target_semesters.length > 0) {
                        if (semId && !c.target_semesters.includes(semId)) return false;
                    }
                    return true;
                });

                if (targetedCampaigns.length === 0) {
                    window.__isFeedbackMandatory = false;
                    window.__mandatoryRemainingCount = 0;
                    document.body.classList.remove('feedback-locked');
                    const closeBtn = document.getElementById('fb-home-close-btn');
                    if (closeBtn) closeBtn.style.display = 'flex';
                    const lockIcon = document.getElementById('fb-home-lock-icon');
                    if (lockIcon) lockIcon.style.display = 'none';
                    return false;
                }

                // 3. Concurrently fetch student's teacher assignments and existing responses
                const [rawTeacherAssignments, myResponses] = await Promise.all([
                    fetchStudentTeacherAssignments(enrolmentId),
                    studentProfileId ? (async () => {
                        const { data } = await supabaseClient
                            .from('feedback_responses')
                            .select('campaign_id, teacher_assignment_id')
                            .eq('student_profile_id', studentProfileId);
                        return data || [];
                    })() : Promise.resolve([])
                ]);

                // Store in memory for instant high-speed UI render (0 network overhead)
                window.__cachedTeacherAssignments = rawTeacherAssignments || [];
                window.__cachedFeedbackResponses = myResponses || [];
                window.__allCampaignsCache = targetedCampaigns;
                currentFbCampaigns = targetedCampaigns;

                // 4. Verify completion for each targeted campaign
                let firstPendingCampaign = null;
                let totalPendingFaculty = 0;

                for (const c of targetedCampaigns) {
                    const targetType = (c.target_subject_type || 'BOTH').toUpperCase();
                    const matchingAssignments = (rawTeacherAssignments || []).filter(t => isSubjectMatchingCampaign(t.subjects, targetType));
                    const eligibleFacultyIds = [...new Set(matchingAssignments.map(t => t.profile_id))];

                    if (eligibleFacultyIds.length === 0) continue; // No matching faculty assigned

                    const campResp = (myResponses || []).filter(r => r.campaign_id === c.id);
                    const respondedAssignIds = new Set(campResp.map(r => r.teacher_assignment_id));
                    const evaluatedFacultyIds = eligibleFacultyIds.filter(fId => {
                        const assigns = matchingAssignments.filter(m => m.profile_id === fId);
                        return assigns.some(a => respondedAssignIds.has(a.id));
                    });

                    const evaluatedCount = eligibleFacultyIds.length > 0 ? evaluatedFacultyIds.length : respondedAssignIds.size;
                    const totalFaculty = eligibleFacultyIds.length;
                    const remaining = Math.max(0, totalFaculty - evaluatedCount);

                    if (remaining > 0) {
                        totalPendingFaculty += remaining;
                        if (!firstPendingCampaign) {
                            firstPendingCampaign = c;
                        }
                    }
                }

                // 5. Enforce gate if pending faculty exist
                if (firstPendingCampaign && totalPendingFaculty > 0) {
                    window.__isFeedbackMandatory = true;
                    window.__mandatoryRemainingCount = totalPendingFaculty;
                    window.__mandatoryCampaignId = firstPendingCampaign.id;
                    document.body.classList.add('feedback-locked');

                    const closeBtn = document.getElementById('fb-home-close-btn');
                    if (closeBtn) closeBtn.style.display = 'none';
                    const lockIcon = document.getElementById('fb-home-lock-icon');
                    if (lockIcon) lockIcon.style.display = 'flex';
                    const subTitle = document.getElementById('fb-home-header-subtitle');
                    if (subTitle) subTitle.innerHTML = `<span style="color:#fde047; font-weight:800;">🔒 MANDATORY • ${totalPendingFaculty} FACULTY PENDING</span>`;

                    const view = document.getElementById('view-feedback');
                    if (view) {
                        view.style.display = 'block';
                        document.body.style.overflow = 'hidden';
                    }

                    if (targetedCampaigns.length === 1) {
                        await openFeedbackCampaign(firstPendingCampaign.id);
                    } else {
                        showFbHome();
                        loadFeedbackData();
                    }

                    if (typeof showToast === 'function') {
                        showToast(`🔒 Mandatory Faculty Evaluation: Please evaluate your assigned faculty (${totalPendingFaculty} remaining) to unlock your portal.`, 'warning');
                    }
                    return true;
                } else {
                    // All faculty evaluated (100% complete) or no campaigns requiring feedback
                    window.__isFeedbackMandatory = false;
                    window.__mandatoryRemainingCount = 0;
                    document.body.classList.remove('feedback-locked');
                    const closeBtn = document.getElementById('fb-home-close-btn');
                    if (closeBtn) closeBtn.style.display = 'flex';
                    const lockIcon = document.getElementById('fb-home-lock-icon');
                    if (lockIcon) lockIcon.style.display = 'none';
                    return false;
                }
            } catch (err) {
                console.warn("checkAndEnforceMandatoryFeedback error:", err);
                return false;
            }
        }
        window.checkAndEnforceMandatoryFeedback = checkAndEnforceMandatoryFeedback;

        async function ensureStudentContext() {
            // Check in-memory variables if already valid UUIDs
            let instId = isValidUUID(globalInstituteId) ? globalInstituteId : (isValidUUID(window.globalInstituteId) ? window.globalInstituteId : null);
            let enrolId = isValidUUID(currentEnrolmentId) ? currentEnrolmentId : (isValidUUID(window.currentEnrolmentId) ? window.currentEnrolmentId : null);
            let profId = isValidUUID(window.globalProfileId) ? window.globalProfileId : null;

            if (instId && enrolId && profId) {
                globalInstituteId = instId;
                window.globalInstituteId = instId;
                currentEnrolmentId = enrolId;
                window.currentEnrolmentId = enrolId;
                window.globalProfileId = profId;
                return { instituteId: instId, enrolmentId: enrolId, profileId: profId };
            }

            // Fetch current auth user & profile
            const { data: { user } } = await supabaseClient.auth.getUser();
            if (!user) throw new Error("Student is not authenticated");

            if (!profId) {
                const { data: prof, error: pErr } = await supabaseClient
                    .from('profiles')
                    .select('id')
                    .eq('auth_user_id', user.id)
                    .maybeSingle();
                if (pErr) console.warn("Error fetching student profile:", pErr);
                if (prof?.id && isValidUUID(prof.id)) profId = prof.id;
            }

            if (!profId) throw new Error("Student profile record not found");
            window.globalProfileId = profId;

            // Resolve student enrolment & institute_id from student_enrolments joined with student_admissions
            if (!enrolId || !instId) {
                const { data: enrols, error: eErr } = await supabaseClient
                    .from('student_enrolments')
                    .select(`
                        id, institute_id, department_id, class_id, semester_id, academic_year_id,
                        student_admissions!inner(id, profile_id, institute_id)
                    `)
                    .eq('student_admissions.profile_id', profId)
                    .is('deleted_at', null)
                    .order('created_at', { ascending: false })
                    .limit(1);

                if (eErr) console.warn("Error resolving student enrolment:", eErr);

                if (enrols && enrols.length > 0) {
                    const e = enrols[0];
                    if (isValidUUID(e.id)) enrolId = e.id;
                    const candInst = e.institute_id || (e.student_admissions && e.student_admissions.institute_id);
                    if (isValidUUID(candInst)) instId = candInst;
                    window.currentStudentEnrolmentData = e;
                }
            }

            // Fallback: resolve institute_id directly from student_admissions
            if (!instId) {
                const { data: adm, error: aErr } = await supabaseClient
                    .from('student_admissions')
                    .select('id, institute_id')
                    .eq('profile_id', profId)
                    .is('deleted_at', null)
                    .order('created_at', { ascending: false })
                    .limit(1)
                    .maybeSingle();

                if (aErr) console.warn("Error resolving student admission:", aErr);
                if (adm && isValidUUID(adm.institute_id)) {
                    instId = adm.institute_id;
                }
            }

            // Fallback: if enrolId missing, resolve enrolment via student_admission_id
            if (!enrolId && instId) {
                const { data: admList } = await supabaseClient
                    .from('student_admissions')
                    .select('id')
                    .eq('profile_id', profId)
                    .is('deleted_at', null);

                if (admList && admList.length > 0) {
                    const admIds = admList.map(a => a.id).filter(id => isValidUUID(id));
                    if (admIds.length > 0) {
                        const { data: subEnrols } = await supabaseClient
                            .from('student_enrolments')
                            .select('id, institute_id, department_id, class_id, semester_id')
                            .in('student_admission_id', admIds)
                            .is('deleted_at', null)
                            .limit(1);

                        if (subEnrols && subEnrols.length > 0) {
                            if (isValidUUID(subEnrols[0].id)) enrolId = subEnrols[0].id;
                            if (!instId && isValidUUID(subEnrols[0].institute_id)) instId = subEnrols[0].institute_id;
                            window.currentStudentEnrolmentData = subEnrols[0];
                        }
                    }
                }
            }

            if (!isValidUUID(instId)) {
                throw new Error("No institute ID found for student");
            }

            globalInstituteId = instId;
            window.globalInstituteId = instId;
            if (isValidUUID(enrolId)) {
                currentEnrolmentId = enrolId;
                window.currentEnrolmentId = enrolId;
            }

            return { instituteId: instId, enrolmentId: enrolId, profileId: profId };
        }

        // Resilient, high-performance teacher assignments resolver with strict Batch, Class, and Semester filtering
        async function fetchStudentTeacherAssignments(enrolmentId) {
            if (!enrolmentId) return [];
            try {
                // 1. Fetch student's assigned subjects and active batches in parallel
                let subjectIds = [];
                let myBatchIds = Array.isArray(window.myBatchIds) && window.myBatchIds.length > 0 ? window.myBatchIds : [];

                const [subRes, batchRes] = await Promise.all([
                    supabaseClient
                        .from('student_subjects')
                        .select('subject_id, subjects(id, subject_name, subject_type)')
                        .eq('student_enrolment_id', enrolmentId)
                        .is('deleted_at', null),
                    myBatchIds.length === 0 ? supabaseClient
                        .from('student_batches')
                        .select('batch_id')
                        .eq('student_enrolment_id', enrolmentId)
                        .is('deleted_at', null) : Promise.resolve({ data: [] })
                ]);

                if (subRes.data && subRes.data.length > 0) {
                    subjectIds = subRes.data.map(s => s.subject_id).filter(id => isValidUUID(id));
                }

                if (myBatchIds.length === 0 && batchRes.data && batchRes.data.length > 0) {
                    myBatchIds = batchRes.data.map(b => b.batch_id).filter(id => isValidUUID(id));
                    window.myBatchIds = myBatchIds;
                }

                // 2. Query teacher assignments including batch metadata
                let query = supabaseClient
                    .from('teacher_assignments')
                    .select('id, profile_id, department_id, class_id, semester_id, batch_id, batches(id, batch_name, batch_type), subjects(id, subject_name, subject_type)')
                    .is('deleted_at', null);

                if (subjectIds.length > 0) {
                    query = query.in('subject_id', subjectIds);
                } else {
                    // Fallback to student's semester or class if student_subjects is not yet populated
                    const semId = window.currentSemesterId || window.currentStudentEnrolmentData?.semester_id;
                    const clsId = window.currentClassId || window.currentStudentEnrolmentData?.class_id;
                    if (semId) query = query.eq('semester_id', semId);
                    else if (clsId) query = query.eq('class_id', clsId);
                    else return [];
                }

                const { data: teacherData, error: tErr } = await query;
                if (tErr || !teacherData || teacherData.length === 0) return [];

                // 3. Strict Batch, Class, and Semester Enforcement
                const studentClassId = window.currentClassId || window.currentStudentEnrolmentData?.class_id;
                const studentSemId = window.currentSemesterId || window.currentStudentEnrolmentData?.semester_id;

                const validTeachers = teacherData.filter(t => {
                    // Filter by class if both assignment and student enrolment define class_id
                    if (t.class_id && studentClassId && t.class_id !== studentClassId) {
                        return false;
                    }

                    // Filter by semester if both assignment and student enrolment define semester_id
                    if (t.semester_id && studentSemId && t.semester_id !== studentSemId) {
                        return false;
                    }

                    // Strict Batch check: If teacher teaches a specific batch (not All Batches/Common),
                    // only students belonging to that specific batch must be shown this teacher.
                    if (t.batch_id) {
                        const bName = (t.batches?.batch_name || '').trim().toUpperCase();
                        const isAllBatch = bName === 'ALL' || bName === 'ALL BATCHES' || bName === 'COMMON' || bName === 'ENTIRE CLASS';
                        
                        if (!isAllBatch) {
                            // If student has assigned batches, verify they belong to this teacher's batch
                            if (myBatchIds.length > 0 && !myBatchIds.includes(t.batch_id)) {
                                return false;
                            }
                        }
                    }

                    return true;
                });

                if (validTeachers.length === 0) return [];

                // 4. Batch fetch faculty names from profiles to guarantee 100% reliable names without join constraint errors
                const profIds = [...new Set(validTeachers.map(t => t.profile_id).filter(id => isValidUUID(id)))];
                let profMap = {};
                if (profIds.length > 0) {
                    const { data: profs } = await supabaseClient.from('profiles').select('id, full_name').in('id', profIds);
                    (profs || []).forEach(p => profMap[p.id] = p.full_name);
                }

                return validTeachers.map(t => ({
                    ...t,
                    profiles: { full_name: profMap[t.profile_id] || 'Faculty Member' }
                }));
            } catch (e) {
                console.warn("fetchStudentTeacherAssignments error:", e);
                return [];
            }
        }

        async function loadFeedbackData() {
            const newContainer = document.getElementById('fb-new-container');
            const pastContainer = document.getElementById('fb-past-container');
            const badgeNew = document.getElementById('fb-badge-new');
            const badgePast = document.getElementById('fb-badge-past');
            
            newContainer.innerHTML = '<div style="text-align:center; padding: 3rem 1rem;"><i data-lucide="loader-2" style="width:28px; height:28px; animation: spin 2s linear infinite; color: var(--brand); margin: 0 auto 10px;"></i><div style="font-size:0.85rem; font-weight:700; color:var(--text-3);">Loading feedback campaigns...</div></div>';
            pastContainer.innerHTML = '<div style="text-align:center; padding: 3rem 1rem;"><i data-lucide="loader-2" style="width:28px; height:28px; animation: spin 2s linear infinite; color: var(--brand); margin: 0 auto 10px;"></i><div style="font-size:0.85rem; font-weight:700; color:var(--text-3);">Loading past feedback...</div></div>';
            lucide.createIcons();

            try {
                const context = await ensureStudentContext();
                const instituteId = context.instituteId;
                const enrolmentId = context.enrolmentId;
                const studentProfileId = context.profileId;

                // Zero-redundancy memory cache reuse: eliminates duplicate network requests and egress
                let rawTeacherAssignments = window.__cachedTeacherAssignments;
                let myResponses = window.__cachedFeedbackResponses;
                let campaigns = window.__allCampaignsCache;

                if (!rawTeacherAssignments || !myResponses || !campaigns) {
                    const [tData, rData, campResponse] = await Promise.all([
                        rawTeacherAssignments ? Promise.resolve(rawTeacherAssignments) : fetchStudentTeacherAssignments(enrolmentId),
                        myResponses ? Promise.resolve(myResponses) : (studentProfileId ? (async () => {
                            const { data } = await supabaseClient
                                .from('feedback_responses')
                                .select('campaign_id, teacher_assignment_id')
                                .eq('student_profile_id', studentProfileId);
                            return data || [];
                        })() : Promise.resolve([])),
                        campaigns ? Promise.resolve({ data: campaigns }) : supabaseClient
                            .from('feedback_campaigns')
                            .select('*, feedback_questions(*)')
                            .eq('institute_id', instituteId)
                            .is('deleted_at', null)
                            .order('created_at', { ascending: false })
                    ]);

                    if (campResponse && campResponse.error) throw campResponse.error;
                    rawTeacherAssignments = tData || [];
                    myResponses = rData || [];
                    campaigns = (campResponse && campResponse.data) ? campResponse.data : (campaigns || []);

                    window.__cachedTeacherAssignments = rawTeacherAssignments;
                    window.__cachedFeedbackResponses = myResponses;
                    window.__allCampaignsCache = campaigns;
                }
                
                const now = new Date();
                
                // Helper to compute progress for any campaign with strict target_subject_type check
                const computeCampaignProgress = (c) => {
                    const targetType = (c.target_subject_type || 'BOTH').toUpperCase();
                    const matchingAssignments = rawTeacherAssignments.filter(t => isSubjectMatchingCampaign(t.subjects, targetType));
                    const eligibleFacultyIds = [...new Set(matchingAssignments.map(t => t.profile_id))];

                    const campResp = myResponses.filter(r => r.campaign_id === c.id);
                    const respondedAssignIds = new Set(campResp.map(r => r.teacher_assignment_id));
                    
                    const evaluatedFacultyIds = eligibleFacultyIds.filter(fId => {
                        const assigns = matchingAssignments.filter(m => m.profile_id === fId);
                        return assigns.some(a => respondedAssignIds.has(a.id));
                    });

                    const evaluatedCount = eligibleFacultyIds.length > 0
                        ? evaluatedFacultyIds.length
                        : respondedAssignIds.size;
                    
                    const totalFaculty = eligibleFacultyIds.length;
                    const progressPct = totalFaculty > 0 ? Math.min(100, Math.round((evaluatedCount / totalFaculty) * 100)) : 0;
                    const remainingFaculty = Math.max(0, totalFaculty - evaluatedCount);
                    const isCompleted = totalFaculty > 0 && evaluatedCount >= totalFaculty;
                    
                    return { evaluatedCount, totalFaculty, progressPct, remainingFaculty, isCompleted, respondedTeacherIds: evaluatedFacultyIds, targetType };
                };

                // Helper to check if campaign targets this student's department, class, or semester
                const isCampaignTargetingStudent = (c) => {
                    const enr = window.currentStudentEnrolmentData;
                    if (!enr) return true; // fallback if no enrollment record

                    // Check department target
                    if (c.target_departments && c.target_departments.length > 0) {
                        if (!c.target_departments.includes(enr.department_id)) return false;
                    }
                    // Check class target
                    if (c.target_classes && c.target_classes.length > 0) {
                        if (!c.target_classes.includes(enr.class_id)) return false;
                    }
                    // Check semester target
                    if (c.target_semesters && c.target_semesters.length > 0) {
                        if (!c.target_semesters.includes(enr.semester_id)) return false;
                    }
                    return true;
                };

                // Split campaigns and filter to student's department/class/semester scope
                currentFbCampaigns = (campaigns || []).filter(c => c.is_active && new Date(c.expires_at) >= now && isCampaignTargetingStudent(c));
                const pastFbCampaigns = (campaigns || []).filter(c => (!c.is_active || new Date(c.expires_at) < now) && isCampaignTargetingStudent(c));

                // Update tab count badges
                if (badgeNew) {
                    badgeNew.textContent = currentFbCampaigns.length;
                    badgeNew.style.display = currentFbCampaigns.length > 0 ? 'inline-block' : 'none';
                }
                if (badgePast) {
                    badgePast.textContent = pastFbCampaigns.length;
                    badgePast.style.display = pastFbCampaigns.length > 0 ? 'inline-block' : 'none';
                }

                // Render New Campaigns
                if (currentFbCampaigns.length === 0) {
                    newContainer.innerHTML = `
                        <div style="text-align:center; padding: 3.5rem 1.5rem; background:white; border-radius:20px; border:1.5px solid var(--border); box-shadow:0 4px 18px rgba(0,0,0,0.02);">
                            <div style="width:64px;height:64px;border-radius:20px;background:var(--brand-soft);display:flex;align-items:center;justify-content:center;margin:0 auto 1.25rem;color:var(--brand);">
                                <i data-lucide="check-check" style="width:30px;height:30px;"></i>
                            </div>
                            <div style="font-size:1.05rem;font-weight:800;color:var(--text-1);font-family:var(--font-head);margin-bottom:6px;">All Caught Up!</div>
                            <div style="font-size:0.82rem;color:var(--text-4);max-width:280px;margin:0 auto;line-height:1.4;">There are no active feedback campaigns requiring your response right now.</div>
                        </div>
                    `;
                } else {
                    let html = '';

                    // Mandatory Portal Lock Banner
                    if (window.__isFeedbackMandatory) {
                        html += `
                            <div style="background: linear-gradient(135deg, #fffbeb, #fef3c7); border: 1.5px solid #fde68a; border-radius: 18px; padding: 1.15rem 1.25rem; margin-bottom: 1.25rem; display: flex; align-items: flex-start; gap: 12px; box-shadow: 0 4px 14px rgba(245, 158, 11, 0.15);">
                                <div style="width:40px; height:40px; border-radius:12px; background:linear-gradient(135deg, #f59e0b, #d97706); color:white; display:flex; align-items:center; justify-content:center; flex-shrink:0; box-shadow:0 6px 14px rgba(245, 158, 11, 0.3); margin-top:2px;">
                                    <i data-lucide="lock" style="width:20px; height:20px;"></i>
                                </div>
                                <div style="flex: 1; min-width: 0;">
                                    <div style="font-size:0.92rem; font-weight:800; color:#92400e; font-family:var(--font-head); line-height:1.35; margin-bottom:4px;">
                                        Mandatory Faculty Feedback Required
                                    </div>
                                    <div style="font-size:0.77rem; color:#b45309; font-weight:600; line-height:1.45;">
                                        Your student portal is locked until 100% of your faculty feedback is completed. Please evaluate all assigned faculty members below to access your dashboard, attendance, and records.
                                    </div>
                                </div>
                            </div>
                        `;
                    }

                    // Top Hero Banner
                    html += `
                        <div style="background: linear-gradient(135deg, rgba(67,24,255,0.06), rgba(124,58,237,0.08)); border: 1.5px solid rgba(67,24,255,0.14); border-radius: 18px; padding: 1.15rem 1.25rem; margin-bottom: 1.25rem; display: flex; align-items: flex-start; gap: 12px;">
                            <div style="width:40px; height:40px; border-radius:12px; background:linear-gradient(135deg, #4318ff, #7c3aed); color:white; display:flex; align-items:center; justify-content:center; flex-shrink:0; box-shadow:0 6px 14px rgba(67,24,255,0.25); margin-top:2px;">
                                <i data-lucide="shield-check" style="width:20px; height:20px;"></i>
                            </div>
                            <div style="flex: 1; min-width: 0;">
                                <div style="font-size:0.88rem; font-weight:800; color:#1e1b4b; font-family:var(--font-head); line-height:1.35; margin-bottom:5px;">
                                    तुम्ही दिलेला फीडबॅक पूर्णपणे गुप्त ठेवला जाईल. तुमचे नाव किंवा ओळख कोणालाही सांगितली जाणार नाही.
                                </div>
                                <div style="font-size:0.75rem; color:#475569; font-weight:600; line-height:1.45;">
                                    तुमचा फीडबॅक मनमोकळेपणाने द्या. तो खरा आणि प्रामाणिक असेल, तर शिक्षकांना सुधारणा करण्यास नक्कीच मदत होईल.
                                </div>
                            </div>
                        </div>
                    `;

                    currentFbCampaigns.forEach(c => {
                        const progress = computeCampaignProgress(c);
                        
                        // Expiry & Countdown Calculation
                        const expDate = c.expires_at ? new Date(c.expires_at) : null;
                        let expFormatted = 'No deadline';
                        let timeRemainingText = '';
                        let isUrgent = false;

                        if (expDate && !isNaN(expDate.getTime())) {
                            expFormatted = expDate.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
                            const diffMs = expDate.getTime() - now.getTime();
                            const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
                            const diffDays = Math.floor(diffHours / 24);

                            if (diffMs <= 0) {
                                timeRemainingText = 'Expired';
                            } else if (diffDays === 0) {
                                isUrgent = true;
                                timeRemainingText = `Ends in ${diffHours}h (Today)`;
                            } else if (diffDays === 1) {
                                isUrgent = true;
                                timeRemainingText = 'Ends tomorrow';
                            } else if (diffDays <= 3) {
                                isUrgent = true;
                                timeRemainingText = `${diffDays} days left`;
                            } else {
                                timeRemainingText = `${diffDays} days left`;
                            }
                        }

                        // Status Badge
                        let statusBadgeHtml = '';
                        if (progress.isCompleted) {
                            statusBadgeHtml = `<span style="font-size:0.7rem; font-weight:800; background:#ecfdf5; color:#059669; padding:4px 10px; border-radius:20px; font-family:var(--font-head); display:inline-flex; align-items:center; gap:4px;"><i data-lucide="check" style="width:12px;height:12px;"></i> ALL EVALUATED</span>`;
                        } else if (isUrgent) {
                            statusBadgeHtml = `<span style="font-size:0.7rem; font-weight:800; background:#fffbeb; color:#d97706; padding:4px 10px; border-radius:20px; font-family:var(--font-head); display:inline-flex; align-items:center; gap:4px;"><i data-lucide="clock" style="width:12px;height:12px;"></i> CLOSING SOON</span>`;
                        } else {
                            statusBadgeHtml = `<span style="font-size:0.7rem; font-weight:800; background:rgba(16,185,129,0.1); color:#10b981; padding:4px 10px; border-radius:20px; font-family:var(--font-head); display:inline-flex; align-items:center; gap:5px;"><span style="width:6px; height:6px; border-radius:50%; background:#10b981;"></span> ACTIVE</span>`;
                        }

                        // Button Label & Action
                        let btnHtml = '';
                        if (progress.isCompleted) {
                            btnHtml = `
                                <button onclick="openFeedbackCampaign('${c.id}')" style="background:#ecfdf5; color:#059669; border:1.5px solid #a7f3d0; padding:0.6rem 1.15rem; border-radius:12px; font-size:0.8rem; font-weight:800; font-family:var(--font-head); cursor:pointer; display:inline-flex; align-items:center; gap:6px;">
                                    <span>Review</span> <i data-lucide="check-circle" style="width:14px; height:14px;"></i>
                                </button>
                            `;
                        } else if (progress.evaluatedCount > 0) {
                            btnHtml = `
                                <button onclick="openFeedbackCampaign('${c.id}')" class="btn-fb-pulse" style="background:linear-gradient(135deg, #4318ff, #7c3aed); color:white; border:none; padding:0.7rem 1.35rem; border-radius:14px; font-size:0.84rem; font-weight:800; font-family:var(--font-head); cursor:pointer; display:inline-flex; align-items:center; gap:8px; transition:all 0.2s;">
                                    <span>Continue (${progress.evaluatedCount}/${progress.totalFaculty})</span> <i data-lucide="arrow-right" style="width:15px; height:15px;"></i>
                                </button>
                            `;
                        } else {
                            btnHtml = `
                                <button onclick="openFeedbackCampaign('${c.id}')" class="btn-fb-pulse" style="background:linear-gradient(135deg, #4318ff, #7c3aed); color:white; border:none; padding:0.7rem 1.4rem; border-radius:14px; font-size:0.86rem; font-weight:800; font-family:var(--font-head); cursor:pointer; display:inline-flex; align-items:center; gap:8px; transition:all 0.2s;">
                                    <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#4ade80; box-shadow:0 0 8px #4ade80;"></span>
                                    <span>Start Feedback</span> <i data-lucide="arrow-right" style="width:15px; height:15px;"></i>
                                </button>
                            `;
                        }

                        // Progress Bar Section
                        let progressSectionHtml = '';
                        if (progress.totalFaculty > 0) {
                            progressSectionHtml = `
                                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; padding:12px 14px; margin-bottom:14px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                                        <div style="display:flex; align-items:center; gap:6px;">
                                            <i data-lucide="users" style="width:15px; height:15px; color:#4318ff;"></i>
                                            <span style="font-size:0.82rem; font-weight:700; color:#1e293b; font-family:var(--font-head);">Faculty Evaluations</span>
                                        </div>
                                        <span style="font-size:0.8rem; font-weight:800; color:${progress.isCompleted ? '#10b981' : '#4318ff'}; font-family:var(--font-head);">${progress.evaluatedCount} of ${progress.totalFaculty} Given</span>
                                    </div>
                                    <div style="width:100%; height:8px; background:#e2e8f0; border-radius:999px; overflow:hidden;">
                                        <div style="height:100%; width:${progress.progressPct}%; background:${progress.isCompleted ? 'linear-gradient(90deg, #10b981, #059669)' : 'linear-gradient(90deg, #4318ff, #7c3aed)'}; border-radius:999px; transition:width 0.4s ease;"></div>
                                    </div>
                                    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px; font-size:0.72rem; color:#64748b; font-weight:600;">
                                        <span>${progress.progressPct}% Completed</span>
                                        <span>${progress.remainingFaculty === 0 ? '✨ All faculty evaluated' : `${progress.remainingFaculty} faculty remaining`}</span>
                                    </div>
                                </div>
                            `;
                        }

                        // Subject Type Badge
                        let typeBadge = '';
                        const tType = (c.target_subject_type || 'BOTH').toUpperCase();
                        if (tType === 'THEORY') {
                            typeBadge = `<span style="font-size:0.68rem; font-weight:800; background:#eff6ff; color:#2563eb; padding:3px 9px; border-radius:12px; display:inline-flex; align-items:center; gap:4px; font-family:var(--font-head);"><i data-lucide="book-open" style="width:11px;height:11px;"></i> Theory Only</span>`;
                        } else if (tType === 'PRACTICAL') {
                            typeBadge = `<span style="font-size:0.68rem; font-weight:800; background:#f5f3ff; color:#7c3aed; padding:3px 9px; border-radius:12px; display:inline-flex; align-items:center; gap:4px; font-family:var(--font-head);"><i data-lucide="flask-conical" style="width:11px;height:11px;"></i> Practical Only</span>`;
                        } else {
                            typeBadge = `<span style="font-size:0.68rem; font-weight:800; background:#f0fdf4; color:#16a34a; padding:3px 9px; border-radius:12px; display:inline-flex; align-items:center; gap:4px; font-family:var(--font-head);"><i data-lucide="layers" style="width:11px;height:11px;"></i> Theory & Practical</span>`;
                        }

                        html += `
                            <div style="background:white; border-radius:20px; padding:1.35rem; margin-bottom:1.15rem; border:1.5px solid var(--border); box-shadow:0 4px 20px rgba(0,0,0,0.03); transition:transform 0.2s, box-shadow 0.2s;">
                                <!-- Top Row: Topic & Status -->
                                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">
                                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                                        ${typeBadge}
                                    </div>
                                    ${statusBadgeHtml}
                                </div>

                                <!-- Campaign Title -->
                                <h3 style="font-size:1.15rem; font-weight:800; color:#0f172a; font-family:var(--font-head); line-height:1.25; margin:0 0 6px;">${c.title}</h3>
                                ${c.description ? `<p style="font-size:0.78rem; color:#64748b; margin:0 0 14px; line-height:1.4;">${c.description}</p>` : '<div style="margin-bottom:12px;"></div>'}

                                <!-- Progress Section -->
                                ${progressSectionHtml}

                                <!-- Footer Meta & Action Button -->
                                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-top:1px solid #f1f5f9; padding-top:12px;">
                                    <div style="display:flex; flex-direction:column; gap:2px;">
                                        <div style="font-size:0.65rem; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:#94a3b8;">Submission Deadline</div>
                                        <div style="display:flex; align-items:center; gap:5px; font-size:0.78rem; font-weight:700; color:${isUrgent ? '#d97706' : '#334155'};">
                                            <i data-lucide="calendar" style="width:13px; height:13px;"></i>
                                            <span>${expFormatted}</span>
                                            ${timeRemainingText ? `<span style="font-size:0.7rem; font-weight:800; background:${isUrgent ? '#fef3c7' : '#f1f5f9'}; color:${isUrgent ? '#b45309' : '#64748b'}; padding:1px 7px; border-radius:10px; margin-left:2px;">${timeRemainingText}</span>` : ''}
                                        </div>
                                    </div>
                                    <div>
                                        ${btnHtml}
                                    </div>
                                </div>
                            </div>
                        `;
                    });

                    newContainer.innerHTML = html;
                }

                // Render Past Feedback
                if (pastFbCampaigns.length === 0) {
                    pastContainer.innerHTML = `
                        <div style="text-align:center; padding: 3.5rem 1.5rem; background:white; border-radius:20px; border:1.5px solid var(--border); box-shadow:0 4px 18px rgba(0,0,0,0.02);">
                            <div style="width:64px;height:64px;border-radius:20px;background:var(--surface-3);display:flex;align-items:center;justify-content:center;margin:0 auto 1.25rem;color:var(--text-4);">
                                <i data-lucide="history" style="width:30px;height:30px;"></i>
                            </div>
                            <div style="font-size:1.05rem;font-weight:800;color:var(--text-1);font-family:var(--font-head);margin-bottom:6px;">No Past History</div>
                            <div style="font-size:0.82rem;color:var(--text-4);max-width:260px;margin:0 auto;line-height:1.4;">Completed feedback submissions will appear here for your academic record.</div>
                        </div>
                    `;
                } else {
                    let html = '';
                    pastFbCampaigns.forEach(c => {
                        const progress = computeCampaignProgress(c);
                        const edate = c.expires_at ? new Date(c.expires_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : 'N/A';
                        
                        html += `
                            <div style="background:white; border-radius:20px; padding:1.25rem; margin-bottom:1rem; border:1.5px solid var(--border); box-shadow:0 4px 15px rgba(0,0,0,0.02);">
                                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:6px;">
                                    <h3 style="font-size:1.05rem; font-weight:800; color:var(--text-1); font-family:var(--font-head); margin:0;">${c.title}</h3>
                                    <span style="font-size:0.68rem; font-weight:800; background:#f1f5f9; color:#64748b; padding:3px 9px; border-radius:12px;">CLOSED</span>
                                </div>
                                <div style="display:flex; align-items:center; gap:12px; margin-top:10px; font-size:0.75rem; color:var(--text-3); font-weight:600; flex-wrap:wrap;">
                                    <div style="display:flex; align-items:center; gap:5px;">
                                        <i data-lucide="check-circle" style="width:14px; height:14px; color:#10b981;"></i>
                                        <span>${progress.evaluatedCount} of ${progress.totalFaculty} faculty evaluated</span>
                                    </div>
                                    <span style="color:#cbd5e1;">•</span>
                                    <div style="display:flex; align-items:center; gap:5px;">
                                        <i data-lucide="calendar" style="width:13px; height:13px;"></i>
                                        <span>Concluded on ${edate}</span>
                                    </div>
                                </div>
                            </div>
                        `;
                    });
                    pastContainer.innerHTML = html;
                }

                lucide.createIcons();
            } catch (e) {
                console.error("Feedback error", e);
                newContainer.innerHTML = '<div style="color: #ef4444; padding: 2.5rem 1rem; text-align: center; font-weight:700;">Unable to load feedback campaigns. Please pull to refresh.</div>';
                pastContainer.innerHTML = '<div style="color: #ef4444; padding: 2.5rem 1rem; text-align: center; font-weight:700;">Unable to load past feedback.</div>';
            }
        }

        async function openFeedbackCampaign(campaignId) {
            const campaign = currentFbCampaigns.find(c => c.id === campaignId) || (window.__allCampaignsCache || []).find(c => c.id === campaignId);
            if (!campaign) return;
            selectedFbCampaignId = campaignId;
            currentFbQuestions = campaign.feedback_questions || [];

            showFbTeachers();
            const campTitleEl = document.getElementById('fb-teachers-camp-title');
            if (campTitleEl) campTitleEl.textContent = campaign.title;

            const container = document.getElementById('fb-teachers-container');
            const progressBanner = document.getElementById('fb-teachers-progress-banner');
            
            container.innerHTML = '<div style="text-align:center; padding: 3rem 1rem;"><i data-lucide="loader-2" style="width:28px; height:28px; animation: spin 2s linear infinite; color: var(--brand); margin:0 auto 10px;"></i><div style="font-size:0.85rem; font-weight:700; color:var(--text-3);">Loading course faculties...</div></div>';
            if (progressBanner) progressBanner.innerHTML = '';
            lucide.createIcons();

            try {
                const context = await ensureStudentContext();
                const enrolmentId = context.enrolmentId;
                const studentProfileId = context.profileId;

                // Instant high-speed memory lookup if teacher assignments & responses were already fetched
                let teachers = window.__cachedTeacherAssignments;
                let myResponses = window.__cachedFeedbackResponses;

                if (!teachers || teachers.length === 0) {
                    const [tData, rData] = await Promise.all([
                        fetchStudentTeacherAssignments(enrolmentId),
                        studentProfileId ? (async () => {
                            const { data } = await supabaseClient
                                .from('feedback_responses')
                                .select('campaign_id, teacher_assignment_id')
                                .eq('student_profile_id', studentProfileId);
                            return data || [];
                        })() : Promise.resolve([])
                    ]);
                    teachers = tData || [];
                    myResponses = rData || [];
                    window.__cachedTeacherAssignments = teachers;
                    window.__cachedFeedbackResponses = myResponses;
                }

                if (!teachers || teachers.length === 0) {
                    container.innerHTML = '<div style="padding: 3rem 1rem; text-align: center; color: var(--text-muted); font-weight:600;">No subjects or course faculties currently assigned to your enrolment.</div>';
                    return;
                }

                // Check responses for this campaign
                const campResp = (myResponses || []).filter(r => r.campaign_id === campaignId);
                const respondedAssignIds = new Set(campResp.map(r => r.teacher_assignment_id));

                // STRICT FILTER: Match campaign's target_subject_type (THEORY / PRACTICAL / BOTH)
                const targetType = (campaign.target_subject_type || 'BOTH').toUpperCase();
                const matchingAssignments = (teachers || []).filter(t => isSubjectMatchingCampaign(t.subjects, targetType));

                // Filter out duplicates (one teacher might teach multiple matching subjects)
                const uniqueTeachers = {};
                matchingAssignments.forEach(t => {
                    const isResponded = respondedAssignIds.has(t.id);
                    if (uniqueTeachers[t.profile_id]) {
                        if (t.subjects && !uniqueTeachers[t.profile_id].subjects.some(s => s.id === t.subjects.id)) {
                            uniqueTeachers[t.profile_id].subjects.push(t.subjects);
                        }
                        if (!uniqueTeachers[t.profile_id].assignment_ids.includes(t.id)) {
                            uniqueTeachers[t.profile_id].assignment_ids.push(t.id);
                        }
                        if (isResponded) {
                            uniqueTeachers[t.profile_id].hasResponded = true;
                        }
                    } else {
                        uniqueTeachers[t.profile_id] = {
                            id: t.profile_id,
                            name: t.profiles?.full_name || 'Faculty Member',
                            assignment_id: t.id,
                            assignment_ids: [t.id],
                            subjects: t.subjects ? [t.subjects] : [],
                            hasResponded: isResponded
                        };
                    }
                });
                
                currentFbTeachers = Object.values(uniqueTeachers);

                if (currentFbTeachers.length === 0) {
                    const typeLabel = targetType === 'BOTH' ? 'Course' : (targetType === 'THEORY' ? 'Theory' : 'Practical');
                    container.innerHTML = `
                        <div style="text-align: center; padding: 3rem 1.5rem; background: white; border-radius: 20px; border: 1.5px solid var(--border); box-shadow: 0 4px 18px rgba(0,0,0,0.02);">
                            <div style="width: 56px; height: 56px; border-radius: 18px; background: var(--surface-2); display: flex; align-items: center; justify-content: center; margin: 0 auto 12px; color: var(--text-4);">
                                <i data-lucide="info" style="width: 26px; height: 26px;"></i>
                            </div>
                            <div style="font-size: 1rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head); margin-bottom: 4px;">No ${typeLabel} Faculties Found</div>
                            <div style="font-size: 0.8rem; color: var(--text-4); max-width: 280px; margin: 0 auto; line-height: 1.45;">There are no enrolled faculty members matching this campaign's ${typeLabel.toLowerCase()} criteria.</div>
                        </div>
                    `;
                    lucide.createIcons();
                    return;
                }

                // Render Live Progress Banner
                const evaluatedCount = currentFbTeachers.filter(t => t.hasResponded).length;
                const totalCount = currentFbTeachers.length;
                const pct = totalCount > 0 ? Math.round((evaluatedCount / totalCount) * 100) : 0;
                const allDone = totalCount > 0 && evaluatedCount >= totalCount;

                const teachersBackBtn = document.getElementById('fb-teachers-back-btn');
                if (teachersBackBtn) {
                    if (window.__isFeedbackMandatory && currentFbCampaigns.length <= 1) {
                        teachersBackBtn.classList.add('hide-on-lock');
                    } else {
                        teachersBackBtn.classList.remove('hide-on-lock');
                    }
                }

                if (progressBanner) {
                    progressBanner.innerHTML = `
                        ${window.__isFeedbackMandatory && !allDone ? `
                            <div style="background: linear-gradient(135deg, #fffbeb, #fef3c7); border: 1.5px solid #fde68a; border-radius: 16px; padding: 12px 14px; margin-bottom: 12px; display: flex; align-items: center; gap: 10px; box-shadow: 0 4px 12px rgba(245, 158, 11, 0.12);">
                                <div style="width: 32px; height: 32px; border-radius: 10px; background: #f59e0b; color: white; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                                    <i data-lucide="lock" style="width: 16px; height: 16px;"></i>
                                </div>
                                <div style="flex: 1; min-width: 0;">
                                    <div style="font-size: 0.85rem; font-weight: 800; color: #92400e; font-family: var(--font-head); line-height: 1.25;">
                                        100% Faculty Evaluation Required
                                    </div>
                                    <div style="font-size: 0.74rem; color: #b45309; font-weight: 600; line-height: 1.35; margin-top: 2px;">
                                        Please evaluate all <b>${totalCount}</b> faculty members (${totalCount - evaluatedCount} remaining) to unlock your portal.
                                    </div>
                                </div>
                            </div>
                        ` : ''}
                        <div style="background: white; border-radius: 18px; padding: 1.15rem 1.25rem; border: 1.5px solid var(--border); box-shadow: 0 4px 15px rgba(0,0,0,0.02); margin-bottom: 1.2rem;">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                                <div style="display:flex; align-items:center; gap:8px;">
                                    <div style="width:28px; height:28px; border-radius:8px; background:var(--brand-soft); color:var(--brand); display:flex; align-items:center; justify-content:center;">
                                        <i data-lucide="bar-chart-2" style="width:16px; height:16px;"></i>
                                    </div>
                                    <span style="font-size:0.88rem; font-weight:800; color:#0f172a; font-family:var(--font-head);">Faculty Evaluation Progress</span>
                                </div>
                                <span style="font-size:0.82rem; font-weight:800; color:${allDone ? '#10b981' : 'var(--brand)'}; font-family:var(--font-head);">${evaluatedCount} of ${totalCount} Evaluated</span>
                            </div>
                            <div style="width:100%; height:8px; background:#e2e8f0; border-radius:999px; overflow:hidden;">
                                <div style="height:100%; width:${pct}%; background:${allDone ? 'linear-gradient(90deg, #10b981, #059669)' : 'linear-gradient(90deg, #4318ff, #7c3aed)'}; border-radius:999px; transition:width 0.4s ease;"></div>
                            </div>
                            <div style="margin-top:6px; font-size:0.72rem; color:#64748b; font-weight:600; display:flex; justify-content:space-between;">
                                <span>${pct}% Completed</span>
                                <span>${allDone ? '🎉 All faculty evaluated!' : `${totalCount - evaluatedCount} remaining`}</span>
                            </div>
                        </div>
                    `;
                }

                // Populate filter
                const allSubjMap = {};
                currentFbTeachers.forEach(t => {
                    t.subjects.forEach(s => {
                        if (s && s.id) allSubjMap[s.id] = s.subject_name;
                    });
                });
                const filterSel = document.getElementById('fb-subject-filter');
                if (filterSel) {
                    filterSel.innerHTML = '<option value="ALL">All Subjects</option>';
                    Object.keys(allSubjMap).forEach(sId => {
                        filterSel.innerHTML += `<option value="${sId}">${allSubjMap[sId]}</option>`;
                    });
                }

                filterFbTeachers();
            } catch (e) {
                console.error(e);
                container.innerHTML = '<div style="color: #ef4444; padding: 2rem; text-align: center; font-weight:600;">Error loading faculty list.</div>';
            }
        }

        function filterFbTeachers() {
            const container = document.getElementById('fb-teachers-container');
            const filterVal = document.getElementById('fb-subject-filter')?.value || 'ALL';
            
            let filtered = currentFbTeachers;
            if (filterVal !== 'ALL') {
                filtered = currentFbTeachers.filter(t => t.subjects.some(s => s && s.id === filterVal));
            }

            if (filtered.length === 0) {
                container.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 3rem 1rem; font-weight:600;">No teachers found for selected subject.</div>';
                return;
            }

            let html = '';
            filtered.forEach(t => {
                const subjs = t.subjects.map(s => s.subject_name).filter(Boolean).join(', ') || 'Assigned Subject';
                const statusBadge = t.hasResponded 
                    ? `<span style="color: #059669; background: #ecfdf5; border:1px solid #a7f3d0; padding: 6px 12px; border-radius: 12px; font-size: 0.72rem; font-weight: 800; display:inline-flex; align-items:center; gap:4px;"><i data-lucide="check" style="width:13px;height:13px;"></i> EVALUATED</span>` 
                    : `<button onclick="selectFbTeacher('${t.id}', '${t.name.replace(/'/g, "\\'")}')" class="btn-fb-pulse" style="background: linear-gradient(135deg, #4318ff, #7c3aed); color: white; border: none; padding: 8px 18px; border-radius: 12px; font-size: 0.82rem; font-weight: 800; font-family: var(--font-head); cursor: pointer; display:inline-flex; align-items:center; gap:6px; transition:all 0.2s;"><span>Rate Faculty</span> <i data-lucide="arrow-right" style="width:14px;height:14px;"></i></button>`;
                
                html += `
                    <div style="background: white; border-radius: 18px; padding: 1.15rem 1.25rem; margin-bottom: 0.95rem; border: 1.5px solid var(--border); box-shadow: 0 4px 15px rgba(0,0,0,0.02); display: flex; justify-content: space-between; align-items: center; opacity: ${t.hasResponded ? '0.78' : '1'}; transition: all 0.2s;">
                        <div style="display: flex; gap: 0.95rem; align-items: center; min-width: 0;">
                            <div style="width: 44px; height: 44px; border-radius: 14px; background: ${t.hasResponded ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #4318ff, #7c3aed)'}; color: white; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 1.15rem; flex-shrink: 0; box-shadow: 0 4px 12px ${t.hasResponded ? 'rgba(16,185,129,0.25)' : 'rgba(67,24,255,0.25)'};">
                                ${t.name.charAt(0).toUpperCase()}
                            </div>
                            <div style="min-width: 0;">
                                <h3 style="font-size: 1rem; font-weight: 800; color: #0f172a; margin: 0 0 2px; font-family: var(--font-head); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${t.name}</h3>
                                <div style="font-size: 0.76rem; color: #64748b; font-weight: 600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${subjs}</div>
                            </div>
                        </div>
                        <div style="flex-shrink: 0; margin-left: 8px;">
                            ${statusBadge}
                        </div>
                    </div>
                `;
            });
            container.innerHTML = html;
            lucide.createIcons();
        }

        function selectFbTeacher(tId, tName) {
            const teacherObj = (currentFbTeachers || []).find(t => t.id === tId);
            if (teacherObj && teacherObj.hasResponded) {
                if (typeof showToast === 'function') {
                    showToast('You have already submitted feedback for this faculty. Responses are locked.', 'info');
                } else {
                    alert('You have already submitted feedback for this faculty. Evaluations cannot be edited once submitted.');
                }
                return;
            }

            selectedFbTeacherId = tId;
            const titleEl = document.getElementById('fb-form-teacher-name');
            if (titleEl) titleEl.textContent = tName;
            const headerTitleEl = document.getElementById('fb-form-header-title');
            if (headerTitleEl) headerTitleEl.textContent = tName;
            
            const submitBtn = document.getElementById('fb-submit-btn');
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.style.display = 'block';
                submitBtn.innerHTML = 'Submit Feedback';
            }
            
            const qContainer = document.getElementById('fb-questions-container');
            if (currentFbQuestions.length === 0) {
                qContainer.innerHTML = '<div style="padding: 3rem 1rem; color: var(--text-muted); text-align: center; font-weight:600;">No evaluation questions found for this campaign.</div>';
            } else {
                let html = '';
                currentFbQuestions.forEach((q, idx) => {
                    const qType = q.question_type;
                    html += `
                        <div class="fb-question" data-qid="${q.id}" data-type="${qType}" style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:16px; padding:1.25rem; margin-bottom:1.25rem;">
                            <div style="font-size: 0.95rem; font-weight: 800; color: #0f172a; font-family: var(--font-head); margin-bottom: 0.95rem; line-height:1.35;">
                                <span style="color:var(--brand); font-weight:900; margin-right:4px;">Q${idx + 1}.</span> ${q.question_text}
                            </div>
                    `;

                    if (qType === 'RATING_1_5' || qType === 'RATING') {
                        html += `
                            <div style="display: flex; gap: 0.5rem; justify-content: space-between; max-width: 320px; margin: 0 auto;">
                        `;
                        for(let i=1; i<=5; i++) {
                            html += `
                                <button type="button" onclick="setFbRating(this, ${i})" style="flex:1; height: 46px; border-radius: 12px; border: 1.5px solid #cbd5e1; background: white; font-size: 1.05rem; font-weight: 800; color: #475569; cursor: pointer; transition: all 0.15s; font-family: var(--font-head);" class="rating-btn" data-val="${i}">${i}</button>
                            `;
                        }
                        html += `
                            </div>
                            <div style="display: flex; justify-content: space-between; margin-top: 0.5rem; font-size: 0.72rem; color: #94a3b8; font-weight: 700; max-width: 320px; margin: 0.5rem auto 0; padding: 0 4px;">
                                <span>1 - Poor</span>
                                <span>5 - Outstanding</span>
                            </div>
                        `;
                    } else if (qType === 'YES_NO') {
                        html += `
                            <div style="display: flex; gap: 10px; max-width: 320px; margin: 0 auto;">
                                <button type="button" onclick="setFbChoice(this, 'Yes')" class="choice-btn" data-val="Yes" style="flex:1; padding: 10px 16px; border-radius: 12px; border: 1.5px solid #cbd5e1; background: white; font-size: 0.88rem; font-weight: 800; color: #334155; cursor: pointer; transition: all 0.15s; display:inline-flex; align-items:center; justify-content:center; gap:6px;">
                                    <span>👍 Yes</span>
                                </button>
                                <button type="button" onclick="setFbChoice(this, 'No')" class="choice-btn" data-val="No" style="flex:1; padding: 10px 16px; border-radius: 12px; border: 1.5px solid #cbd5e1; background: white; font-size: 0.88rem; font-weight: 800; color: #334155; cursor: pointer; transition: all 0.15s; display:inline-flex; align-items:center; justify-content:center; gap:6px;">
                                    <span>👎 No</span>
                                </button>
                            </div>
                        `;
                    } else if (qType === 'PROGRESS') {
                        html += `
                            <div style="padding: 0 4px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                                    <span style="font-size:0.75rem; color:#64748b; font-weight:700;">Percentage Score (0 - 100%) <span style="color:#ef4444;">*</span></span>
                                    <span id="slider_val_${q.id}" class="fb-slider-badge-unselected" style="font-size:0.78rem; font-weight:800; color:#b45309; font-family:var(--font-head); background:#fef3c7; border:1.5px dashed #f59e0b; padding:3px 10px; border-radius:10px; transition:all 0.2s; display:inline-flex; align-items:center; gap:5px;">
                                        <i class="fa-solid fa-hand-pointer" style="font-size:11px;"></i> Touch to Select %
                                    </span>
                                </div>
                                <input type="range" class="progress-slider" min="0" max="100" value="0" data-touched="false" oninput="updateFbSlider('${q.id}', this)" onchange="updateFbSlider('${q.id}', this)" style="width:100%; accent-color:var(--brand); cursor:pointer; height:8px; border-radius:4px;">
                                
                                <!-- Quick preset tap pills for fast selection -->
                                <div style="display:flex; justify-content:space-between; gap:6px; margin-top:10px;">
                                    <button type="button" class="fb-progress-pill" onclick="setFbSliderPreset('${q.id}', 0, this)" style="flex:1; padding:7px 0; font-size:0.72rem; font-weight:800; border-radius:8px; border:1px solid #cbd5e1; background:white; color:#64748b; cursor:pointer; transition:all 0.15s;">0%</button>
                                    <button type="button" class="fb-progress-pill" onclick="setFbSliderPreset('${q.id}', 25, this)" style="flex:1; padding:7px 0; font-size:0.72rem; font-weight:800; border-radius:8px; border:1px solid #cbd5e1; background:white; color:#64748b; cursor:pointer; transition:all 0.15s;">25%</button>
                                    <button type="button" class="fb-progress-pill" onclick="setFbSliderPreset('${q.id}', 50, this)" style="flex:1; padding:7px 0; font-size:0.72rem; font-weight:800; border-radius:8px; border:1px solid #cbd5e1; background:white; color:#64748b; cursor:pointer; transition:all 0.15s;">50%</button>
                                    <button type="button" class="fb-progress-pill" onclick="setFbSliderPreset('${q.id}', 75, this)" style="flex:1; padding:7px 0; font-size:0.72rem; font-weight:800; border-radius:8px; border:1px solid #cbd5e1; background:white; color:#64748b; cursor:pointer; transition:all 0.15s;">75%</button>
                                    <button type="button" class="fb-progress-pill" onclick="setFbSliderPreset('${q.id}', 100, this)" style="flex:1; padding:7px 0; font-size:0.72rem; font-weight:800; border-radius:8px; border:1px solid #cbd5e1; background:white; color:#64748b; cursor:pointer; transition:all 0.15s;">100%</button>
                                </div>
                            </div>
                        `;
                    } else if (qType === 'MCQ') {
                        let opts = [];
                        try { opts = q.options ? JSON.parse(q.options) : []; } catch(e) { opts = []; }
                        if (opts.length === 0) opts = ['Strongly Agree', 'Agree', 'Neutral', 'Disagree'];
                        
                        html += `<div style="display:flex; flex-direction:column; gap:8px;">`;
                        opts.forEach(opt => {
                            html += `
                                <button type="button" onclick="setFbChoice(this, '${opt.replace(/'/g, "\\'")}')" class="choice-btn" data-val="${opt.replace(/'/g, "\\'")}" style="width:100%; text-align:left; padding: 10px 14px; border-radius: 12px; border: 1.5px solid #cbd5e1; background: white; font-size: 0.84rem; font-weight: 700; color: #334155; cursor: pointer; transition: all 0.15s;">
                                    ${opt}
                                </button>
                            `;
                        });
                        html += `</div>`;
                    } else if (qType === 'TEXT') {
                        html += `
                            <div style="position: relative;">
                                <textarea id="q_${q.id}_text" maxlength="100" rows="3" placeholder="Share your constructive feedback (max 100 characters)..." oninput="updateFbCharCount('${q.id}', this)" style="width: 100%; box-sizing: border-box; padding: 12px; border: 1.5px solid #cbd5e1; border-radius: 12px; background: white; font-family: inherit; font-size: 0.9rem; resize: none; outline: none; transition: border-color 0.2s, box-shadow 0.2s; line-height: 1.45;" onfocus="this.style.borderColor='var(--brand)'; this.style.boxShadow='0 0 0 3px rgba(79, 70, 229, 0.12)'" onblur="this.style.borderColor='#cbd5e1'; this.style.boxShadow='none'"></textarea>
                                <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px; padding: 0 4px;">
                                    <span style="font-size: 0.72rem; color: #94a3b8; font-weight: 600;">Max 100 characters (optional remarks)</span>
                                    <span id="char_count_${q.id}" style="font-size: 0.76rem; font-weight: 800; color: #64748b; font-family: var(--font-head); transition: color 0.2s;"><span id="char_num_${q.id}">0</span> / 100</span>
                                </div>
                            </div>
                        `;
                    }
                    html += '</div>';
                });
                qContainer.innerHTML = html;
            }
            
            showFbForm();
        }

        function markFbQuestionError(div, qNum) {
            if (!div) return;
            div.style.border = '2px solid #ef4444';
            div.style.background = '#fff5f5';
            div.style.boxShadow = '0 0 0 4px rgba(239, 68, 68, 0.15)';
            div.classList.add('fb-question-error');

            let alertBadge = div.querySelector('.fb-unanswered-alert');
            if (!alertBadge) {
                alertBadge = document.createElement('div');
                alertBadge.className = 'fb-unanswered-alert';
                alertBadge.style.cssText = 'display:flex; align-items:center; gap:6px; color:#b91c1c; font-size:0.75rem; font-weight:800; margin-top:12px; background:#fef2f2; border:1px solid #fecaca; padding:7px 12px; border-radius:10px; animation:fadeIn 0.2s ease;';
                alertBadge.innerHTML = '<span style="font-size:13px;">⚠️</span> <span>Please answer Question ' + qNum + ' to proceed</span>';
                div.appendChild(alertBadge);
            }
            div.classList.remove('fb-question-shake');
            void div.offsetWidth;
            div.classList.add('fb-question-shake');
        }
        window.markFbQuestionError = markFbQuestionError;

        function clearFbQuestionError(div) {
            if (!div) return;
            div.style.border = '1px solid #e2e8f0';
            div.style.background = '#f8fafc';
            div.style.boxShadow = 'none';
            div.classList.remove('fb-question-error');
            div.classList.remove('fb-question-shake');
            const alertBadge = div.querySelector('.fb-unanswered-alert');
            if (alertBadge) alertBadge.remove();
        }
        window.clearFbQuestionError = clearFbQuestionError;

        function updateFbCharCount(qId, textarea) {
            if (!textarea) return;
            if (textarea.value.length > 100) {
                textarea.value = textarea.value.slice(0, 100);
            }
            const len = textarea.value.length;
            const numEl = document.getElementById(`char_num_${qId}`);
            const countBox = document.getElementById(`char_count_${qId}`);
            if (numEl) numEl.textContent = len;
            if (countBox) {
                if (len >= 100) {
                    countBox.style.color = '#ef4444';
                    countBox.style.fontWeight = '900';
                } else if (len >= 85) {
                    countBox.style.color = '#f59e0b';
                    countBox.style.fontWeight = '800';
                } else {
                    countBox.style.color = '#64748b';
                    countBox.style.fontWeight = '700';
                }
            }
            const parent = textarea.closest('.fb-question');
            if (parent) clearFbQuestionError(parent);
        }
        window.updateFbCharCount = updateFbCharCount;

        function updateFbSlider(qId, input) {
            if (!input) return;
            input.dataset.touched = 'true';
            const val = parseInt(input.value, 10);
            const valEl = document.getElementById(`slider_val_${qId}`);
            if (valEl) {
                valEl.textContent = val + '%';
                valEl.style.border = '1px solid transparent';
                if (val === 0) {
                    valEl.style.color = '#475569';
                    valEl.style.background = '#e2e8f0';
                } else if (val < 40) {
                    valEl.style.color = '#b91c1c';
                    valEl.style.background = '#fee2e2';
                } else if (val < 70) {
                    valEl.style.color = '#b45309';
                    valEl.style.background = '#fef3c7';
                } else if (val < 90) {
                    valEl.style.color = 'var(--brand)';
                    valEl.style.background = 'var(--brand-soft)';
                } else {
                    valEl.style.color = '#047857';
                    valEl.style.background = '#d1fae5';
                }
            }

            const parent = input.closest('.fb-question');
            if (parent) {
                clearFbQuestionError(parent);
                parent.querySelectorAll('.fb-progress-pill').forEach(btn => {
                    const pVal = parseInt(btn.textContent, 10);
                    if (pVal === val) {
                        btn.style.background = 'var(--brand)';
                        btn.style.color = 'white';
                        btn.style.borderColor = 'var(--brand)';
                    } else {
                        btn.style.background = 'white';
                        btn.style.color = '#64748b';
                        btn.style.borderColor = '#cbd5e1';
                    }
                });
            }
        }
        window.updateFbSlider = updateFbSlider;

        function setFbSliderPreset(qId, val, btn) {
            const parent = btn ? btn.closest('.fb-question') : document.querySelector(`.fb-question[data-qid="${qId}"]`);
            if (!parent) return;
            const slider = parent.querySelector('.progress-slider');
            if (slider) {
                slider.value = val;
                slider.dataset.touched = 'true';
                updateFbSlider(qId, slider);
            }
        }
        window.setFbSliderPreset = setFbSliderPreset;

        function setFbRating(btn, val) {
            const container = btn.parentElement;
            container.querySelectorAll('.rating-btn').forEach(b => {
                b.style.background = 'white';
                b.style.color = '#475569';
                b.style.borderColor = '#cbd5e1';
                b.dataset.selected = 'false';
            });
            btn.style.background = 'var(--brand)';
            btn.style.color = 'white';
            btn.style.borderColor = 'var(--brand)';
            btn.dataset.selected = 'true';
            btn.dataset.ans = val;

            const card = btn.closest('.fb-question');
            if (card) clearFbQuestionError(card);
        }

        function setFbChoice(btn, val) {
            const container = btn.parentElement;
            container.querySelectorAll('.choice-btn').forEach(b => {
                b.style.background = 'white';
                b.style.color = '#334155';
                b.style.borderColor = '#cbd5e1';
                b.dataset.selected = 'false';
            });
            btn.style.background = 'var(--brand)';
            btn.style.color = 'white';
            btn.style.borderColor = 'var(--brand)';
            btn.dataset.selected = 'true';
            btn.dataset.ans = val;

            const card = btn.closest('.fb-question');
            if (card) clearFbQuestionError(card);
        }

        async function submitFeedback() {
            const btn = document.getElementById('fb-submit-btn');
            if (!selectedFbCampaignId || !selectedFbTeacherId) return;

            // Security check: Never allow re-evaluating or editing an already submitted faculty feedback
            const teacherObj = (currentFbTeachers || []).find(t => t.id === selectedFbTeacherId);
            if (teacherObj && teacherObj.hasResponded) {
                alert('You have already submitted feedback for this faculty. Evaluations cannot be edited or resubmitted.');
                showFbTeachers();
                return;
            }

            const targetAssignmentId = teacherObj?.assignment_id;
            if (!targetAssignmentId) {
                alert('Error: Could not determine teacher assignment record.');
                return;
            }

            const context = await ensureStudentContext();
            const studentProfileId = context.profileId;
            if (!studentProfileId) {
                alert('Error: Could not identify student profile. Please re-login.');
                return;
            }

            const qDivs = document.querySelectorAll('.fb-question');
            const responses = [];
            let valid = true;
            let firstUnansweredDiv = null;
            let firstUnansweredNum = null;
            let unansweredCount = 0;

            qDivs.forEach((div, idx) => {
                const qId = div.dataset.qid;
                const qType = div.dataset.type;
                const qNum = idx + 1;
                let qAnswered = true;
                let answerStr = '';
                let respVal = null;
                let respBool = null;
                let respOpt = null;

                if (qType === 'RATING_1_5' || qType === 'RATING') {
                    const sel = div.querySelector('.rating-btn[data-selected="true"]');
                    if (!sel) qAnswered = false;
                    else {
                        answerStr = sel.dataset.ans;
                        respVal = parseFloat(answerStr);
                    }
                } else if (qType === 'YES_NO') {
                    const sel = div.querySelector('.choice-btn[data-selected="true"]');
                    if (!sel) qAnswered = false;
                    else {
                        answerStr = sel.dataset.ans;
                        respBool = answerStr.toUpperCase() === 'YES' || answerStr === 'true';
                        respOpt = answerStr;
                    }
                } else if (qType === 'MCQ') {
                    const sel = div.querySelector('.choice-btn[data-selected="true"]');
                    if (!sel) qAnswered = false;
                    else {
                        answerStr = sel.dataset.ans;
                        respOpt = answerStr;
                    }
                } else if (qType === 'PROGRESS') {
                    const slider = div.querySelector('.progress-slider');
                    // Strict verification: Student must have explicitly slid or tapped a preset percentage
                    if (!slider || slider.dataset.touched !== 'true') {
                        qAnswered = false;
                    } else {
                        answerStr = slider.value + '%';
                        respVal = parseFloat(slider.value);
                    }
                } else if (qType === 'TEXT') {
                    const rawTxt = div.querySelector(`#q_${qId}_text`)?.value || '';
                    answerStr = rawTxt.slice(0, 100);
                }

                if (!qAnswered) {
                    valid = false;
                    unansweredCount++;
                    markFbQuestionError(div, qNum);
                    if (!firstUnansweredDiv) {
                        firstUnansweredDiv = div;
                        firstUnansweredNum = qNum;
                    }
                } else {
                    clearFbQuestionError(div);
                }

                responses.push({
                    campaign_id: selectedFbCampaignId,
                    student_profile_id: studentProfileId,
                    teacher_assignment_id: targetAssignmentId,
                    question_id: qId,
                    response_text: answerStr,
                    response_value: respVal,
                    response_boolean: respBool,
                    response_option: respOpt
                });
            });

            if (!valid) {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = 'Submit Feedback';
                }
                if (firstUnansweredDiv) {
                    firstUnansweredDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                const msg = unansweredCount === 1 
                    ? `Please answer Question ${firstUnansweredNum} to complete your feedback.`
                    : `Please answer all required questions (${unansweredCount} remaining).`;
                if (typeof showToast === 'function') {
                    showToast(msg, 'warning');
                } else {
                    alert(msg);
                }
                return;
            }

            btn.disabled = true;
            btn.innerHTML = '<i data-lucide="loader-2" style="width:18px;height:18px;animation:spin 2s linear infinite;margin-right:6px;"></i> Submitting...';
            lucide.createIcons();

            try {
                // High-performance single-roundtrip insert: Postgres unique index prevents duplicates instantly
                const { error } = await supabaseClient.from('feedback_responses').insert(responses);
                if (error) {
                    if (error.code === '23505') {
                        alert('Feedback for this faculty was already submitted. Evaluations are final and cannot be modified.');
                        if (teacherObj) teacherObj.hasResponded = true;
                        await openFeedbackCampaign(selectedFbCampaignId);
                        return;
                    }
                    throw error;
                }
                
                // 1. Mark this teacher as evaluated in local cache & response cache
                if (window.__cachedFeedbackResponses) {
                    window.__cachedFeedbackResponses.push({
                        campaign_id: selectedFbCampaignId,
                        teacher_assignment_id: targetAssignmentId
                    });
                }
                const evaluatedTeacher = currentFbTeachers.find(t => t.id === selectedFbTeacherId);
                if (evaluatedTeacher) evaluatedTeacher.hasResponded = true;
                const submittedName = evaluatedTeacher ? evaluatedTeacher.name : 'Faculty Member';

                // 2. Find next pending teacher in this campaign
                const nextTeacher = currentFbTeachers.find(t => !t.hasResponded && t.id !== selectedFbTeacherId);

                // 3. Trigger celebration confetti animation
                if (typeof confetti === 'function') {
                    if (nextTeacher) {
                        confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
                    } else {
                        confetti({ particleCount: 120, spread: 80, origin: { y: 0.5 } });
                        setTimeout(() => {
                            if (typeof confetti === 'function') confetti({ particleCount: 80, angle: 60, spread: 55, origin: { x: 0 } });
                        }, 250);
                        setTimeout(() => {
                            if (typeof confetti === 'function') confetti({ particleCount: 80, angle: 120, spread: 55, origin: { x: 1 } });
                        }, 400);
                    }
                }

                // 4. Show the animated modal with the option to rate next faculty
                showFbSuccessModal(submittedName, nextTeacher);

            } catch (e) {
                console.error(e);
                alert('Failed to save feedback: ' + (e.message || 'Please check your connection'));
            } finally {
                btn.disabled = false;
                btn.innerHTML = 'Submit Feedback';
            }
        }

        function showFbSuccessModal(submittedTeacherName, nextTeacher) {
            const modal = document.getElementById('fb-success-modal');
            const content = document.getElementById('fb-success-modal-content');
            if (!modal || !content) return;

            if (nextTeacher) {
                const initial = (nextTeacher.name || 'F').charAt(0).toUpperCase();
                const nextSubjs = nextTeacher.subjects.map(s => s.subject_name).filter(Boolean).join(', ') || 'Course Subject';
                const escapedName = (nextTeacher.name || '').replace(/'/g, "\\'");
                const remainingCount = currentFbTeachers.filter(t => !t.hasResponded).length;

                content.innerHTML = `
                    <div style="width: 64px; height: 64px; border-radius: 50%; background: linear-gradient(135deg, #10b981, #059669); color: white; display: flex; align-items: center; justify-content: center; margin: 0 auto 1.1rem; animation: fbSuccessPulse 2s infinite; box-shadow: 0 8px 24px rgba(16, 185, 129, 0.35);">
                        <i data-lucide="check" style="width: 32px; height: 32px; stroke-width: 3;"></i>
                    </div>

                    <h3 style="font-size: 1.25rem; font-weight: 800; color: #0f172a; font-family: var(--font-head); margin-bottom: 6px;">Evaluation Submitted!</h3>
                    <p style="font-size: 0.84rem; color: #64748b; margin-bottom: 1.35rem; line-height: 1.45;">
                        Your evaluation for <b style="color: #0f172a;">${submittedTeacherName}</b> has been securely recorded.
                    </p>

                    <!-- Next Faculty Spotlight Card -->
                    <div style="background: linear-gradient(135deg, #f8fafc, #f1f5f9); border: 1.5px solid #e2e8f0; border-radius: 18px; padding: 1.15rem 1rem; margin-bottom: 1.35rem; text-align: left; position: relative;">
                        <div style="position: absolute; top: 10px; right: 10px;">
                            <span style="font-size: 0.65rem; font-weight: 800; background: var(--amber-soft); color: var(--amber); padding: 3px 8px; border-radius: 10px; font-family: var(--font-head); display: inline-flex; align-items: center; gap: 3px;">
                                <span style="width: 5px; height: 5px; border-radius: 50%; background: var(--amber);"></span> UP NEXT
                            </span>
                        </div>
                        <div style="display: flex; align-items: center; gap: 12px;">
                            <div style="width: 44px; height: 44px; border-radius: 14px; background: linear-gradient(135deg, #4318ff, #7c3aed); color: white; display: flex; align-items: center; justify-content: center; font-size: 1.1rem; font-weight: 800; font-family: var(--font-head); flex-shrink: 0; box-shadow: 0 4px 14px rgba(67, 24, 255, 0.28);">
                                ${initial}
                            </div>
                            <div style="flex: 1; min-width: 0; padding-right: 50px;">
                                <div style="font-size: 0.95rem; font-weight: 800; color: #0f172a; font-family: var(--font-head); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    ${nextTeacher.name}
                                </div>
                                <div style="font-size: 0.74rem; color: #64748b; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px;">
                                    ${nextSubjs}
                                </div>
                            </div>
                        </div>
                        <div style="margin-top: 10px; padding-top: 8px; border-top: 1px dashed #cbd5e1; display: flex; justify-content: space-between; align-items: center; font-size: 0.72rem; color: #64748b; font-weight: 600;">
                            <span>${window.__isFeedbackMandatory ? 'Remaining to unlock portal' : 'Remaining in this survey'}</span>
                            <span style="font-weight: 800; color: ${remainingCount === 1 ? '#e11d48' : 'var(--brand)'}; font-family: var(--font-head);">${remainingCount} faculty left</span>
                        </div>
                    </div>

                    <!-- Action Buttons -->
                    <div style="display: flex; flex-direction: column; gap: 9px;">
                        <button type="button" onclick="handleRateNextFaculty('${nextTeacher.id}', '${escapedName}')" style="width: 100%; background: linear-gradient(135deg, #4318ff, #7c3aed); color: white; border: none; border-radius: 14px; padding: 0.9rem; font-size: 0.92rem; font-weight: 800; font-family: var(--font-head); cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 6px 18px rgba(67, 24, 255, 0.32); transition: all 0.2s;">
                            <span>Rate Next: ${nextTeacher.name.split(' ')[0]}</span>
                            <i data-lucide="arrow-right" style="width: 16px; height: 16px;"></i>
                        </button>
                        <button type="button" onclick="handleCloseFbSuccessModal(true)" style="width: 100%; background: white; color: #64748b; border: 1.5px solid #cbd5e1; border-radius: 14px; padding: 0.75rem; font-size: 0.84rem; font-weight: 700; font-family: var(--font-head); cursor: pointer; transition: all 0.2s;">
                            Return to Faculty List (${remainingCount} left)
                        </button>
                    </div>
                `;
            } else {
                const totalEvaluated = currentFbTeachers.length;

                // Check if any other active campaign still has pending faculty
                let anyOtherPending = false;
                if (Array.isArray(currentFbCampaigns)) {
                    for (const camp of currentFbCampaigns) {
                        if (camp.id === selectedFbCampaignId) continue;
                        const targetType = (camp.target_subject_type || 'BOTH').toUpperCase();
                        const matching = (window.__cachedTeacherAssignments || []).filter(t => isSubjectMatchingCampaign(t.subjects, targetType));
                        const eligIds = [...new Set(matching.map(t => t.profile_id))];
                        const campResp = (window.__cachedFeedbackResponses || []).filter(r => r.campaign_id === camp.id);
                        const respAssignIds = new Set(campResp.map(r => r.teacher_assignment_id));
                        const evalIds = eligIds.filter(fId => matching.filter(m => m.profile_id === fId).some(a => respAssignIds.has(a.id)));
                        if (eligIds.length > 0 && evalIds.length < eligIds.length) {
                            anyOtherPending = true;
                            break;
                        }
                    }
                }

                if (!anyOtherPending) {
                    // 100% OF ALL FACULTY EVALUATED! COMPLETELY UNLOCK PORTAL!
                    window.__isFeedbackMandatory = false;
                    window.__mandatoryRemainingCount = 0;
                    document.body.classList.remove('feedback-locked');
                    const closeBtn = document.getElementById('fb-home-close-btn');
                    if (closeBtn) closeBtn.style.display = 'flex';
                    const lockIcon = document.getElementById('fb-home-lock-icon');
                    if (lockIcon) lockIcon.style.display = 'none';

                    content.innerHTML = `
                        <div style="width: 70px; height: 70px; border-radius: 50%; background: linear-gradient(135deg, #10b981, #059669); color: white; display: flex; align-items: center; justify-content: center; margin: 0 auto 1.1rem; animation: fbSuccessPulse 2s infinite; box-shadow: 0 8px 26px rgba(16, 185, 129, 0.4);">
                            <i data-lucide="unlock" style="width: 36px; height: 36px;"></i>
                        </div>

                        <h3 style="font-size: 1.3rem; font-weight: 800; color: #0f172a; font-family: var(--font-head); margin-bottom: 6px;">100% Faculty Evaluated! 🎉</h3>
                        <p style="font-size: 0.84rem; color: #64748b; margin-bottom: 1.35rem; line-height: 1.45;">
                            Outstanding! You have completed feedback for all <b>${totalEvaluated}</b> course faculties. Your student portal is now completely unlocked.
                        </p>

                        <div style="background: #f0fdf4; border: 1.5px solid #bbf7d0; border-radius: 16px; padding: 0.95rem; margin-bottom: 1.35rem; display: flex; align-items: center; justify-content: center; gap: 8px; color: #166534; font-size: 0.84rem; font-weight: 800; font-family: var(--font-head);">
                            <i data-lucide="check-circle" style="width: 18px; height: 18px; color: #16a34a;"></i>
                            <span>Portal Unlocked • Full Access Granted</span>
                        </div>

                        <button type="button" onclick="handleFinishFbCampaign()" style="width: 100%; background: linear-gradient(135deg, #10b981, #059669); color: white; border: none; border-radius: 14px; padding: 0.95rem; font-size: 0.95rem; font-weight: 800; font-family: var(--font-head); cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 6px 18px rgba(16, 185, 129, 0.35); transition: all 0.2s;">
                            <span>Enter Student Dashboard</span>
                            <i data-lucide="arrow-right" style="width: 18px; height: 18px;"></i>
                        </button>
                    `;
                } else {
                    // Campaign completed, but another campaign still has pending faculty
                    content.innerHTML = `
                        <div style="width: 70px; height: 70px; border-radius: 50%; background: linear-gradient(135deg, #10b981, #059669); color: white; display: flex; align-items: center; justify-content: center; margin: 0 auto 1.1rem; animation: fbSuccessPulse 2s infinite; box-shadow: 0 8px 26px rgba(16, 185, 129, 0.4);">
                            <i data-lucide="check-check" style="width: 36px; height: 36px;"></i>
                        </div>

                        <h3 style="font-size: 1.3rem; font-weight: 800; color: #0f172a; font-family: var(--font-head); margin-bottom: 6px;">Campaign Completed!</h3>
                        <p style="font-size: 0.84rem; color: #64748b; margin-bottom: 1.35rem; line-height: 1.45;">
                            You completed feedback for all <b>${totalEvaluated}</b> faculties in this campaign. Please complete the remaining campaign to unlock your portal.
                        </p>

                        <button type="button" onclick="handleFinishFbCampaign()" style="width: 100%; background: linear-gradient(135deg, #4318ff, #7c3aed); color: white; border: none; border-radius: 14px; padding: 0.9rem; font-size: 0.92rem; font-weight: 800; font-family: var(--font-head); cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 6px 18px rgba(67, 24, 255, 0.35); transition: all 0.2s;">
                            <span>Continue to Remaining Campaign</span>
                            <i data-lucide="arrow-right" style="width: 16px; height: 16px;"></i>
                        </button>
                    `;
                }
            }

            modal.style.display = 'flex';
            if (window.lucide) lucide.createIcons();
        }

        function handleRateNextFaculty(tId, tName) {
            const modal = document.getElementById('fb-success-modal');
            if (modal) modal.style.display = 'none';
            selectFbTeacher(tId, tName);
        }

        function handleCloseFbSuccessModal(refresh) {
            const modal = document.getElementById('fb-success-modal');
            if (modal) modal.style.display = 'none';
            if (refresh && selectedFbCampaignId) {
                openFeedbackCampaign(selectedFbCampaignId);
            } else {
                showFbTeachers();
            }
        }

        function handleFinishFbCampaign() {
            const modal = document.getElementById('fb-success-modal');
            if (modal) modal.style.display = 'none';
            if (window.__isFeedbackMandatory) {
                showFbHome();
                loadFeedbackData();
            } else {
                const view = document.getElementById('view-feedback');
                if (view) view.style.display = 'none';
                document.body.style.overflow = '';
                document.body.classList.remove('feedback-locked');

                // If dashboard loading was deferred during mandatory lock, load it now!
                if (window.__dashboardDeferred) {
                    window.__dashboardDeferred = false;
                    const today = new Date().toISOString().split('T')[0];
                    if (typeof loadDashboardData === 'function') loadDashboardData();
                    if (typeof renderMiniCalendar === 'function') renderMiniCalendar(today);
                    if (typeof checkUrgentAssignments === 'function') checkUrgentAssignments();
                    if (typeof loadDailySchedule === 'function') loadDailySchedule();
                }

                if (typeof window.switchTab === 'function') {
                    window.switchTab('home');
                }
                if (typeof showToast === 'function') {
                    showToast('🎉 All feedback completed! Welcome to your dashboard.', 'success');
                }
            }
        }

        window.handleRateNextFaculty = handleRateNextFaculty;
        window.handleCloseFbSuccessModal = handleCloseFbSuccessModal;
        window.handleFinishFbCampaign = handleFinishFbCampaign;
        window.showFbSuccessModal = showFbSuccessModal;


        function togglePasswordVisibility() {
            const pwdInput = document.getElementById('login-password');
            if (!pwdInput) return;
            const btn = pwdInput.nextElementSibling;
            if (pwdInput.type === 'text') {
                pwdInput.type = 'password';
                if (btn) btn.innerHTML = '<i data-lucide="eye" style="width: 20px; height: 20px;"></i>';
            } else {
                pwdInput.type = 'text';
                if (btn) btn.innerHTML = '<i data-lucide="eye-off" style="width: 20px; height: 20px;"></i>';
            }
            if (window.lucide) lucide.createIcons();
        }

        // --- ASSIGNMENTS HUB LOGIC ---
        let currentSAssignments = [];
        let currentSAssignStatus = 'pending';

        async function openAssignments(e) {
            if (e && e.preventDefault) e.preventDefault();
            const curTab = document.querySelector('.view-section.active')?.id?.replace('view-', '') || 'hub';
            window.__overlaySourceTab = curTab;
            const view = document.getElementById('view-assignments');
            if (view) {
                view.style.display = 'block';
                document.body.style.overflow = 'hidden';
            }
            
            const chipContainer = document.getElementById('assign-chips');
            if (chipContainer && chipContainer.children.length === 0) {
                await loadSAssignSubjects();
            }
        }

        function closeAssignments(e) {
            if (e) {
                if (e.preventDefault) e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
            }
            const view = document.getElementById('view-assignments');
            if (view) view.style.display = 'none';
            document.body.style.overflow = '';
            if (typeof window.switchTab === 'function') {
                window.switchTab(window.__overlaySourceTab || 'hub');
            }
            if (typeof window.guardAgainstGhostClick === 'function') window.guardAgainstGhostClick();
        }

        async function loadSAssignSubjects() {
            try {
                const subsCacheKey = `student_assign_subs_${currentEnrolmentId}`;
                let taSubjects = null;
                try {
                    const cachedStr = sessionStorage.getItem(subsCacheKey);
                    if (cachedStr) {
                        const parsed = JSON.parse(cachedStr);
                        if (Date.now() - (parsed._ts || 0) < 5 * 60 * 1000 && parsed.data) {
                            taSubjects = parsed.data;
                        }
                    }
                } catch(e) {}

                if (!taSubjects) {
                    let classId = window.currentClassId || currentClassId;
                    let academicYearId = window.currentAcademicYearId || currentAcademicYearId;

                    if (!classId || !academicYearId) {
                        const { data: enrolment, error: enrolErr } = await supabaseClient
                            .from('student_enrolments')
                            .select('class_id, academic_year_id')
                            .eq('id', currentEnrolmentId)
                            .single();
                        if (enrolErr) throw enrolErr;
                        classId = enrolment?.class_id;
                        academicYearId = enrolment?.academic_year_id;
                    }

                    // Let's get subjects specifically from teacher_assignments for this class
                    const { data: fetchedSubjects, error: taError } = await supabaseClient
                        .from('teacher_assignments')
                        .select('subject_id, subjects(subject_name)')
                        .eq('class_id', classId)
                        .eq('academic_year_id', academicYearId)
                        .is('deleted_at', null);

                    if (taError) throw taError;
                    taSubjects = fetchedSubjects || [];

                    try {
                        sessionStorage.setItem(subsCacheKey, JSON.stringify({ _ts: Date.now(), data: taSubjects }));
                    } catch(e) {}
                }

                const chipContainer = document.getElementById('assign-chips');
                if (!chipContainer) return;
                chipContainer.innerHTML = '';
                
                if (taSubjects && taSubjects.length > 0) {
                    const uniqueSubjects = {};
                    let firstSubId = null;
                    taSubjects.forEach(ta => {
                        if (ta.subjects && !uniqueSubjects[ta.subject_id]) {
                            uniqueSubjects[ta.subject_id] = true;
                            if (!firstSubId) firstSubId = ta.subject_id;
                            
                            const chip = document.createElement('div');
                            chip.className = 'notes-chip';
                            chip.innerHTML = ta.subjects.subject_name;
                            chip.onclick = function() {
                                document.querySelectorAll('#assign-chips .notes-chip').forEach(c => c.classList.remove('notes-chip-active'));
                                chip.classList.add('notes-chip-active');
                                currentSAssignSubId = ta.subject_id;
                                loadStudentAssignmentsData();
                            };
                            chipContainer.appendChild(chip);
                        }
                    });
                    
                    if (firstSubId) {
                        const firstChip = chipContainer.querySelector('.notes-chip');
                        if (firstChip) firstChip.click();
                    }
                } else {
                    chipContainer.innerHTML = '<div style="font-size: 0.8rem; color: var(--text-muted);">No subjects found.</div>';
                }
            } catch (e) {
                console.error("Failed to load subjects", e);
            }
        }

        // ============ SKELETON PLACEHOLDERS ============
        function getAssignmentSkeletonHTML(count = 3) {
            let skHtml = '';
            for (let i = 0; i < count; i++) {
                skHtml += `
                    <div class="skeleton-card" style="margin-bottom: 1.1rem; border-left: 5px solid #e2e8f0;">
                        <div style="display: flex; gap: 1rem; align-items: flex-start;">
                            <div class="skeleton" style="width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0; margin-top: 2px;"></div>
                            <div style="flex: 1; min-width: 0;">
                                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.6rem;">
                                    <div class="skeleton skeleton-line" style="width: 32%; height: 11px; margin-bottom: 0;"></div>
                                    <div class="skeleton" style="width: 75px; height: 22px; border-radius: 8px;"></div>
                                </div>
                                <div class="skeleton skeleton-line" style="width: 65%; height: 18px; margin-bottom: 8px;"></div>
                                <div class="skeleton skeleton-line" style="width: 88%; height: 12px; margin-bottom: 6px;"></div>
                                <div class="skeleton skeleton-line" style="width: 45%; height: 12px; margin-bottom: 10px;"></div>
                                <div class="skeleton" style="width: 120px; height: 28px; border-radius: 8px;"></div>
                            </div>
                        </div>
                    </div>
                `;
            }
            return skHtml;
        }

        function getCardSkeletonHTML(count = 3) {
            let skHtml = '';
            for (let i = 0; i < count; i++) {
                skHtml += `
                    <div class="skeleton-card" style="margin-bottom: 0.9rem;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
                            <div class="skeleton skeleton-line" style="width: 45%; height: 14px; margin-bottom: 0;"></div>
                            <div class="skeleton" style="width: 60px; height: 18px; border-radius: 6px;"></div>
                        </div>
                        <div class="skeleton skeleton-line" style="width: 85%; height: 12px; margin-bottom: 6px;"></div>
                        <div class="skeleton skeleton-line" style="width: 65%; height: 12px; margin-bottom: 0;"></div>
                    </div>
                `;
            }
            return skHtml;
        }

        let _loadAssignmentsPromise = null;
        async function loadStudentAssignmentsData(forceRefresh = false) {
            const container = document.getElementById('s-assign-list');
            const summaryContainer = document.getElementById('assign-summary');

            try {
                if (!currentSAssignSubId) {
                    if (container) container.innerHTML = '<div style="text-align: center; padding: 2rem; color: var(--text-muted); font-size: 0.9rem;">Select a subject to view assignments.</div>';
                    if (summaryContainer) summaryContainer.style.display = 'none';
                    return;
                }

                const assignDataKey = `student_assign_data_${currentEnrolmentId}_${currentSAssignSubId}`;
                const now = Date.now();
                if (!forceRefresh) {
                    try {
                        const cachedStr = sessionStorage.getItem(assignDataKey);
                        if (cachedStr) {
                            const parsed = JSON.parse(cachedStr);
                            if (now - (parsed._ts || 0) < 5 * 60 * 1000 && parsed.data) {
                                currentSAssignments = parsed.data;
                                renderAssignmentsSummaryUI(currentSAssignments, summaryContainer);
                                filterSAssignments(currentSAssignStatus);
                                return;
                            }
                        }
                    } catch(e) {}
                }

                const cache = window.__studentCache;
                if (!forceRefresh && cache && cache.assignments && cache.assignments[currentSAssignSubId] && (now - (cache.assignmentsTime?.[currentSAssignSubId] || 0) < cache.ttl)) {
                    currentSAssignments = cache.assignments[currentSAssignSubId];
                    renderAssignmentsSummaryUI(currentSAssignments, summaryContainer);
                    filterSAssignments(currentSAssignStatus);
                    return;
                }

                if (_loadAssignmentsPromise && !forceRefresh) {
                    return _loadAssignmentsPromise;
                }
            
                // Show shimmering skeleton placeholders only when fetching fresh
                if (container) container.innerHTML = getAssignmentSkeletonHTML(3);

                _loadAssignmentsPromise = (async () => {
                    // Fetch assignments for this subject
                    const { data: assignments, error } = await supabaseClient
                        .from('unit_assignments')
                        .select('id, title, description, due_date, attachment_url, syllabus_units(unit_no, unit_name)')
                        .eq('subject_id', currentSAssignSubId)
                        .is('deleted_at', null);
                        
                    if (error) throw error;

                    // Fetch submissions for this student with minimal projected columns
                    const { data: submissions, error: subErr } = await supabaseClient
                        .from('student_assignment_submissions')
                        .select('id, assignment_id, is_completed, completed_at')
                        .eq('student_enrolment_id', currentEnrolmentId);
                        
                    if (subErr) throw subErr;

                    const subMap = {};
                    if (submissions) {
                        submissions.forEach(s => subMap[s.assignment_id] = s);
                    }

                    currentSAssignments = (assignments || []).map(a => {
                        const sub = subMap[a.id];
                        return {
                            ...a,
                            is_completed: sub ? sub.is_completed : false
                        };
                    });

                    try {
                        sessionStorage.setItem(assignDataKey, JSON.stringify({ _ts: Date.now(), data: currentSAssignments }));
                    } catch(e) {}

                    if (window.__studentCache) {
                        if (!window.__studentCache.assignments) window.__studentCache.assignments = {};
                        if (!window.__studentCache.assignmentsTime) window.__studentCache.assignmentsTime = {};
                        window.__studentCache.assignments[currentSAssignSubId] = currentSAssignments;
                        window.__studentCache.assignmentsTime[currentSAssignSubId] = Date.now();
                    }

                    // Update Summary Dashboard
                    renderAssignmentsSummaryUI(currentSAssignments, summaryContainer);
                    filterSAssignments(currentSAssignStatus);
                })().finally(() => {
                    _loadAssignmentsPromise = null;
                });

                return _loadAssignmentsPromise;
            } catch (e) {
                console.error(e);
                if (container) container.innerHTML = '<div style="text-align: center; padding: 2rem; color: var(--danger); font-size: 0.9rem;">Failed to load assignments.</div>';
            }
        }

        function renderAssignmentsSummaryUI(assignmentsList, summaryContainer) {
            if (!summaryContainer) return;
            const total = assignmentsList.length;
            const completed = assignmentsList.filter(a => a.is_completed).length;
            const pending = total - completed;
            
            if (total > 0) {
                const pct = Math.round((completed / total) * 100);
                const cColor = pct === 100 ? '#34d399' : '#818cf8';
                const cCircum = 2 * Math.PI * 25;
                const cOffset = cCircum - (pct / 100) * cCircum;
                
                summaryContainer.style.display = 'block';
                summaryContainer.innerHTML = `
                    <div style="background: linear-gradient(135deg, #1e1b4b, #312e81); border-radius: 18px; padding: 1.25rem; border: 1px solid rgba(255,255,255,0.1); box-shadow: 0 10px 25px rgba(30, 27, 75, 0.15); display: flex; align-items: center; justify-content: space-between; position: relative; overflow: hidden;">
                        <div style="position: absolute; right: -20px; top: -20px; width: 100px; height: 100px; border-radius: 50%; background: radial-gradient(circle, ${cColor}25 0%, transparent 70%); pointer-events: none;"></div>
                        
                        <div style="display: flex; flex-direction: column; z-index: 1;">
                            <div style="font-size: 0.65rem; font-weight: 800; color: rgba(255,255,255,0.7); text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 4px;">Subject Assignments</div>
                            <div style="font-size: 1.15rem; color: white; font-weight: 800; font-family: var(--font-head); line-height: 1.2;">${completed} of ${total} Done</div>
                            <div style="font-size: 0.75rem; color: ${pending > 0 ? '#fca5a5' : '#6ee7b7'}; font-weight: 700; margin-top: 4px;">${pending > 0 ? `${pending} pending tasks` : 'All caught up! ✨'}</div>
                        </div>
                        
                        <div style="position: relative; width: 60px; height: 60px; display: flex; align-items: center; justify-content: center; z-index: 1;">
                            <svg width="60" height="60" viewBox="0 0 60 60" style="transform: rotate(-90deg);">
                                <circle cx="30" cy="30" r="25" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="5" stroke-linecap="round"></circle>
                                <circle cx="30" cy="30" r="25" fill="none" stroke="${cColor}" stroke-width="5" stroke-linecap="round" 
                                    stroke-dasharray="${cCircum}" stroke-dashoffset="${cOffset}" style="transition: stroke-dashoffset 1s ease-out;"></circle>
                            </svg>
                            <div style="position: absolute; font-size: 0.8rem; font-weight: 800; color: white; font-family: var(--font-head);">${pct}%</div>
                        </div>
                    </div>
                `;
            } else {
                summaryContainer.style.display = 'none';
            }
        }

        function filterSAssignments(status) {
            currentSAssignStatus = status;
            
            document.getElementById('s-assign-tab-all').style.background = status === 'all' ? '#ede9fe' : 'white';
            document.getElementById('s-assign-tab-all').style.color = status === 'all' ? '#7c3aed' : 'var(--text-4)';
            
            document.getElementById('s-assign-tab-pending').style.background = status === 'pending' ? '#fee2e2' : 'white';
            document.getElementById('s-assign-tab-pending').style.color = status === 'pending' ? '#dc2626' : 'var(--text-4)';
            
            document.getElementById('s-assign-tab-completed').style.background = status === 'completed' ? '#dcfce7' : 'white';
            document.getElementById('s-assign-tab-completed').style.color = status === 'completed' ? '#16a34a' : 'var(--text-4)';

            renderSAssignments();
        }

        function renderSAssignments() {
            const container = document.getElementById('s-assign-list');
            
            let filtered = currentSAssignments;
            if (currentSAssignStatus !== 'all') {
                const isCompletedTarget = currentSAssignStatus === 'completed';
                filtered = currentSAssignments.filter(a => a.is_completed === isCompletedTarget);
            }

            if (filtered.length === 0) {
                container.innerHTML = `<div style="text-align: center; padding: 3rem 1rem; color: var(--text-muted);">
                    <div style="width:50px;height:50px;background:var(--surface-3);border-radius:14px;display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;color:var(--text-4);">
                        <i data-lucide="check-circle" style="width:24px;height:24px;"></i>
                    </div>
                    <div style="font-size:0.9rem;font-weight:700;color:var(--text-2);">No ${currentSAssignStatus === 'all' ? '' : currentSAssignStatus} assignments.</div>
                </div>`;
                lucide.createIcons();
                return;
            }

            let html = '';
            const today = new Date();
            today.setHours(0,0,0,0);

            // Sort: Pending first, then by due date
            filtered.sort((a, b) => {
                if (a.is_completed !== b.is_completed) return a.is_completed ? 1 : -1;
                const d1 = a.due_date ? new Date(a.due_date).getTime() : Infinity;
                const d2 = b.due_date ? new Date(b.due_date).getTime() : Infinity;
                return d1 - d2;
            });

            filtered.forEach(a => {
                const isDone = a.is_completed;
                let dateStr = 'No Due Date';
                let formattedDueDate = '';
                let urgencyBadge = '';
                let dateBadgeStyle = 'background: #f1f5f9; color: var(--text-3); border: 1px solid #e2e8f0;';
                let cardBorderAccent = 'border: 1.5px solid var(--border);';
                let cardBg = 'background: white;';
                let isOverdue = false;

                if (a.due_date) {
                    const dueDate = new Date(a.due_date);
                    formattedDueDate = dueDate.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
                    
                    if (!isDone) {
                        const diffTime = dueDate.getTime() - today.getTime();
                        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                        
                        if (diffDays < 0) {
                            isOverdue = true;
                            const daysAgo = Math.abs(diffDays);
                            const overdueText = daysAgo === 1 ? '1d ago' : `${daysAgo}d ago`;
                            dateStr = `Overdue (${overdueText})`;
                            urgencyBadge = `<div class="badge-urgent-pulse" style="position:absolute;top:-10px;right:18px;background:linear-gradient(135deg, #ef4444, #b91c1c);color:white;font-size:0.62rem;font-weight:800;padding:4px 10px;border-radius:20px;letter-spacing:0.04em;box-shadow:0 4px 12px rgba(239,68,68,0.38);display:flex;align-items:center;gap:4px;">🚨 OVERDUE</div>`;
                            dateBadgeStyle = 'background: #fef2f2; color: #dc2626; border: 1px solid #fca5a5;';
                            cardBorderAccent = 'border: 1.5px solid #fca5a5; border-left: 5px solid #ef4444;';
                            cardBg = 'background: #fffafa;';
                        } else if (diffDays === 0) {
                            dateStr = 'Due Today';
                            urgencyBadge = `<div class="badge-urgent-pulse" style="position:absolute;top:-10px;right:18px;background:linear-gradient(135deg, #f59e0b, #d97706);color:white;font-size:0.62rem;font-weight:800;padding:4px 10px;border-radius:20px;letter-spacing:0.04em;box-shadow:0 4px 12px rgba(245,158,11,0.38);display:flex;align-items:center;gap:4px;">🔥 DUE TODAY</div>`;
                            dateBadgeStyle = 'background: #fffbeb; color: #b45309; border: 1px solid #fde68a;';
                            cardBorderAccent = 'border: 1.5px solid #fde68a; border-left: 5px solid #f59e0b;';
                            cardBg = 'background: #fffdf5;';
                        } else if (diffDays === 1) {
                            dateStr = 'Due Tomorrow';
                            urgencyBadge = `<div style="position:absolute;top:-10px;right:18px;background:linear-gradient(135deg, #f97316, #ea580c);color:white;font-size:0.62rem;font-weight:800;padding:4px 10px;border-radius:20px;letter-spacing:0.04em;box-shadow:0 4px 12px rgba(249,115,22,0.32);display:flex;align-items:center;gap:4px;">⚡ DUE TOMORROW</div>`;
                            dateBadgeStyle = 'background: #fff7ed; color: #c2410c; border: 1px solid #fed7aa;';
                            cardBorderAccent = 'border: 1.5px solid #fed7aa; border-left: 5px solid #f97316;';
                            cardBg = 'background: #fffaf5;';
                        } else if (diffDays <= 3) {
                            dateStr = `Due in ${diffDays} days`;
                            urgencyBadge = `<div style="position:absolute;top:-10px;right:18px;background:linear-gradient(135deg, #6366f1, #4f46e5);color:white;font-size:0.62rem;font-weight:800;padding:4px 10px;border-radius:20px;letter-spacing:0.04em;box-shadow:0 4px 12px rgba(99,102,241,0.28);display:flex;align-items:center;gap:4px;">⏳ DUE IN ${diffDays} DAYS</div>`;
                            dateBadgeStyle = 'background: #eef2ff; color: #4338ca; border: 1px solid #c7d2fe;';
                            cardBorderAccent = 'border: 1.5px solid #c7d2fe; border-left: 5px solid #6366f1;';
                            cardBg = 'background: white;';
                        } else {
                            dateStr = `In ${diffDays} days`;
                            urgencyBadge = `<div style="position:absolute;top:-10px;right:18px;background:linear-gradient(135deg, #0ea5e9, #0284c7);color:white;font-size:0.62rem;font-weight:800;padding:4px 10px;border-radius:20px;letter-spacing:0.04em;box-shadow:0 4px 12px rgba(14,165,233,0.25);display:flex;align-items:center;gap:4px;">📅 ${diffDays} DAYS LEFT</div>`;
                            dateBadgeStyle = 'background: #f0fdf4; color: #047857; border: 1px solid #bbf7d0;';
                            cardBorderAccent = 'border: 1.5px solid var(--border); border-left: 5px solid #0ea5e9;';
                            cardBg = 'background: white;';
                        }
                    } else {
                        // Completed state
                        dateStr = 'Completed';
                        urgencyBadge = `<div style="position:absolute;top:-10px;right:18px;background:linear-gradient(135deg, #10b981, #059669);color:white;font-size:0.62rem;font-weight:800;padding:4px 10px;border-radius:20px;letter-spacing:0.04em;box-shadow:0 4px 10px rgba(16,185,129,0.25);display:flex;align-items:center;gap:4px;">✨ COMPLETED</div>`;
                        dateBadgeStyle = 'background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0;';
                        cardBorderAccent = 'border: 1.5px solid #a7f3d0; border-left: 5px solid #10b981;';
                        cardBg = 'background: #fcfdfd;';
                    }
                } else {
                    if (isDone) {
                        dateStr = 'Completed';
                        urgencyBadge = `<div style="position:absolute;top:-10px;right:18px;background:linear-gradient(135deg, #10b981, #059669);color:white;font-size:0.62rem;font-weight:800;padding:4px 10px;border-radius:20px;letter-spacing:0.04em;box-shadow:0 4px 10px rgba(16,185,129,0.25);display:flex;align-items:center;gap:4px;">✨ COMPLETED</div>`;
                        dateBadgeStyle = 'background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0;';
                        cardBorderAccent = 'border: 1.5px solid #a7f3d0; border-left: 5px solid #10b981;';
                    }
                }

                const cardStyle = `${cardBg} ${cardBorderAccent} box-shadow: 0 4px 15px rgba(0,0,0,0.03);`;

                html += `
                    <div style="border-radius: 18px; padding: 1.25rem; margin-bottom: 1.2rem; ${cardStyle} position: relative; transition: all 0.25s ease;">
                        ${urgencyBadge}
                        
                        <div style="display: flex; gap: 1rem;">
                            <!-- Interactive Checkbox -->
                            <button onclick="toggleAssignmentStatus('${a.id}', ${isDone})" title="${isDone ? 'Mark as pending' : 'Mark as completed'}" style="all:unset; cursor:pointer; flex-shrink:0; width: 28px; height: 28px; border-radius: 8px; border: 2.5px solid ${isDone ? '#10b981' : (isOverdue ? '#ef4444' : 'var(--text-muted)')}; background: ${isDone ? '#10b981' : 'transparent'}; display: flex; align-items: center; justify-content: center; transition: all 0.2s; margin-top: 2px;">
                                ${isDone ? '<i data-lucide="check" style="color: white; width: 16px; height: 16px; stroke-width: 3;"></i>' : ''}
                            </button>
                            
                            <div style="flex: 1; min-width: 0;">
                                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.5rem; gap: 0.5rem;">
                                    <div style="padding-right: 0.5rem;">
                                        <div style="font-size: 0.65rem; font-weight: 800; color: ${isDone ? '#10b981' : 'var(--brand)'}; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">
                                            Unit ${a.syllabus_units?.unit_no || ''}: ${a.syllabus_units?.unit_name || ''}
                                        </div>
                                        <h3 style="font-size: 1.05rem; font-weight: 800; color: var(--text-1); margin: 0; text-decoration: ${isDone ? 'line-through' : 'none'}; opacity: ${isDone ? 0.6 : 1};">${a.title}</h3>
                                    </div>
                                    <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 3px; flex-shrink: 0;">
                                        <span style="font-size: 0.65rem; font-weight: 800; padding: 4px 9px; border-radius: 8px; ${dateBadgeStyle} white-space: nowrap;">${dateStr}</span>
                                        ${formattedDueDate ? `<span style="font-size: 0.62rem; color: var(--text-4); font-weight: 600;">Due: ${formattedDueDate}</span>` : ''}
                                    </div>
                                </div>
                                <p style="font-size: 0.85rem; color: var(--text-3); margin-bottom: 1rem; line-height: 1.4; opacity: ${isDone ? 0.6 : 1};">${a.description || 'No description provided.'}</p>
                                ${a.attachment_url ? `<a href="${a.attachment_url}" target="_blank" style="display: inline-flex; align-items: center; gap: 6px; font-size: 0.75rem; font-weight: 800; color: ${isDone ? '#059669' : 'var(--brand)'}; background: ${isDone ? '#d1fae5' : 'var(--brand-soft)'}; padding: 6px 12px; border-radius: 8px; text-decoration: none; transition: all 0.2s;"><i data-lucide="link" style="width: 14px; height: 14px;"></i> View Attachment</a>` : ''}
                            </div>
                        </div>
                    </div>
                `;
            });
            container.innerHTML = html;
            lucide.createIcons();
        }

        window.toggleAssignmentStatus = async function(assignmentId, currentStatus) {
            if (!currentEnrolmentId) {
                console.error("Missing currentEnrolmentId for assignment toggle");
                if (typeof showToast === 'function') showToast("Student enrolment not loaded", "error");
                return;
            }
            const newStatus = !currentStatus;
            
            // Optimistic UI update
            const assign = currentSAssignments.find(a => a.id === assignmentId);
            if(assign) assign.is_completed = newStatus;
            renderSAssignments(); // re-render immediately for snappiness

            try {
                // First check if a submission record already exists
                const { data: existing, error: fetchErr } = await supabaseClient
                    .from('student_assignment_submissions')
                    .select('id')
                    .eq('student_enrolment_id', currentEnrolmentId)
                    .eq('assignment_id', assignmentId)
                    .maybeSingle();

                if (fetchErr) throw fetchErr;

                if (existing) {
                    const { error } = await supabaseClient
                        .from('student_assignment_submissions')
                        .update({
                            is_completed: newStatus,
                            completed_at: newStatus ? new Date().toISOString() : null,
                            updated_at: new Date().toISOString()
                        })
                        .eq('id', existing.id);
                    if (error) throw error;
                } else {
                    const { error } = await supabaseClient
                        .from('student_assignment_submissions')
                        .insert([{
                            student_enrolment_id: currentEnrolmentId,
                            assignment_id: assignmentId,
                            is_completed: newStatus,
                            completed_at: newStatus ? new Date().toISOString() : null,
                            updated_at: new Date().toISOString()
                        }]);
                    if (error) throw error;
                }
                // Update local memory cache if present
                if (window.__studentCache && window.__studentCache.assignments && currentSAssignSubId && window.__studentCache.assignments[currentSAssignSubId]) {
                    const itm = window.__studentCache.assignments[currentSAssignSubId].find(a => a.id === assignmentId);
                    if (itm) itm.is_completed = newStatus;
                }

                // Re-calculate summary with force refresh
                if (typeof loadStudentAssignmentsData === 'function') loadStudentAssignmentsData(true); 
            } catch (err) {
                console.error("Error toggling assignment", err);
                if (err && err.code === '42501') {
                    if (typeof showToast === 'function') {
                        showToast("Database RLS permission denied for submissions. Please run the SQL policy fix.", "error");
                    } else {
                        alert("Database RLS permission denied. Please add RLS policy in Supabase.");
                    }
                } else {
                    alert("Failed to update assignment status.");
                }
                // Revert optimistic update
                if(assign) assign.is_completed = currentStatus;
                renderSAssignments();
            }
        }

        // Boot
        init();

    
// Extracted Block

        let gpClockInterval = null;
        let gpQrCodeInstance = null;

        function updateGpClock() {
            const now = new Date();
            let hours = now.getHours();
            const minutes = String(now.getMinutes()).padStart(2, '0');
            const seconds = String(now.getSeconds()).padStart(2, '0');
            const ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12;
            hours = hours ? hours : 12;
            const strHours = String(hours).padStart(2, '0');
            document.getElementById('gp-clock').textContent = `${strHours}:${minutes}:${seconds} ${ampm}`;
        }

        window.showVirtualId = function() {
            const overlay = document.getElementById('virtualIdOverlay');
            if (overlay) {
                overlay.style.display = 'flex';
                const bottomNav = document.querySelector('.bottom-nav');
                if (bottomNav) bottomNav.style.display = 'none';
                if (window.lucide) window.lucide.createIcons();
            }
        };

        window.closeVirtualId = function(e) {
            if (e && e.stopPropagation) e.stopPropagation();
            const overlay = document.getElementById('virtualIdOverlay');
            if (overlay) {
                overlay.style.display = 'none';
                const bottomNav = document.querySelector('.bottom-nav');
                if (bottomNav) bottomNav.style.display = 'flex';
            }
        };

        window.openSosModal = function() {
            const modal = document.getElementById('sosModal');
            if (modal) {
                modal.style.display = 'flex';
                const bottomNav = document.querySelector('.bottom-nav');
                if (bottomNav) bottomNav.style.display = 'none';
                if (window.lucide) window.lucide.createIcons();
            }
        };

        window.closeSosModal = function() {
            const modal = document.getElementById('sosModal');
            if (modal) {
                modal.style.display = 'none';
                const bottomNav = document.querySelector('.bottom-nav');
                if (bottomNav) bottomNav.style.display = 'flex';
            }
        };

        window.shareSosLocation = function() {
            const btn = document.getElementById('btn-sos-gps');
            if (!navigator.geolocation) {
                alert("Geolocation is not supported by your browser or device.");
                return;
            }
            const origHtml = btn ? btn.innerHTML : '';
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i data-lucide="loader-2" style="width: 16px; height: 16px; animation: spin 1s linear infinite;"></i> Locating...';
                if (window.lucide) window.lucide.createIcons();
            }
            navigator.geolocation.getCurrentPosition(
                function(pos) {
                    if (btn) {
                        btn.disabled = false;
                        btn.innerHTML = origHtml;
                        if (window.lucide) window.lucide.createIcons();
                    }
                    const lat = pos.coords.latitude;
                    const lng = pos.coords.longitude;
                    const mapsUrl = 'https://maps.google.com/?q=' + lat + ',' + lng;
                    const studentName = (document.getElementById('profile-name')?.textContent || 'Student').trim();
                    const msg = encodeURIComponent('🚨 EMERGENCY SOS: I need urgent assistance!\n👤 Student: ' + studentName + '\n📍 My Live GPS Location: ' + mapsUrl);
                    window.open('https://wa.me/?text=' + msg, '_blank');
                },
                function(err) {
                    if (btn) {
                        btn.disabled = false;
                        btn.innerHTML = origHtml;
                        if (window.lucide) window.lucide.createIcons();
                    }
                    alert("Could not access GPS location. Please check your device location permissions.");
                },
                { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
            );
        };

        window.openRank = async function(forceRefresh = false) {
            const overlay = document.getElementById('rankOverlay');
            if (overlay) overlay.style.display = 'flex';
            const bottomNav = document.querySelector('.bottom-nav');
            if (bottomNav) bottomNav.style.display = 'none';

            document.getElementById('rank-loading').style.display = 'block';
            try {
                const rankCacheKey = `student_exam_ranks_${currentEnrolmentId}`;
                let myRanks = null;
                if (!forceRefresh) {
                    try {
                        const cachedStr = sessionStorage.getItem(rankCacheKey);
                        if (cachedStr) {
                            const parsed = JSON.parse(cachedStr);
                            if (Date.now() - (parsed._ts || 0) < 5 * 60 * 1000 && parsed.data) {
                                myRanks = parsed.data;
                            }
                        }
                    } catch(e) {}
                }

                if (!myRanks) {
                    const { data } = await supabaseClient.from('student_exam_ranks')
                        .select('exam_id, rank_type, class_id, semester_id, exams(title)')
                        .eq('student_enrolment_id', currentEnrolmentId)
                        .eq('is_published', true)
                        .order('created_at', { ascending: false });
                    myRanks = data || [];
                    try {
                        sessionStorage.setItem(rankCacheKey, JSON.stringify({ _ts: Date.now(), data: myRanks }));
                    } catch(e) {}
                }
                
                const select = document.getElementById('student-rank-select');
                if (select) {
                    select.innerHTML = '<option value="" style="color: black;">Select Exam...</option>';
                    
                    if (myRanks && myRanks.length > 0) {
                        myRanks.forEach(r => {
                            const val = r.rank_type === 'CUSTOM_COMBINED' ? 'COMBINED' : r.exam_id;
                            const label = r.rank_type === 'CUSTOM_COMBINED' ? 'Semester Combined' : (r.exams?.title || 'Unknown Exam');
                            if (!select.querySelector(`option[value="${val}"]`)) {
                                select.innerHTML += `<option value="${val}" style="color: black;" data-type="${r.rank_type}" data-class="${r.class_id}" data-sem="${r.semester_id}">${label}</option>`;
                            }
                        });
                        select.selectedIndex = 1;
                        loadLeaderboard();
                    } else {
                        document.getElementById('rank-loading').style.display = 'none';
                        document.getElementById('leaderboard-list').innerHTML = `
                            <div style="text-align: center; padding: 2.5rem 1rem; color: #64748b;">
                                <div style="width: 44px; height: 44px; margin: 0 auto 0.65rem auto; border-radius: 12px; background: rgba(99, 102, 241, 0.08); display: flex; align-items: center; justify-content: center; color: #6366f1;">
                                    <i data-lucide="award" style="width: 22px; height: 22px;"></i>
                                </div>
                                <div style="font-size: 0.92rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head);">No Rankings Published Yet</div>
                                <div style="font-size: 0.72rem; color: var(--text-3); margin-top: 3px; max-width: 240px; margin-left: auto; margin-right: auto; line-height: 1.4;">Class ranks will appear here once examination results are published.</div>
                            </div>
                        `;
                        if (window.lucide) lucide.createIcons();
                    }
                }
            } catch (e) {
                console.error(e);
            }
        };

        window.loadLeaderboard = async function() {
            const select = document.getElementById('student-rank-select');
            if (!select || !select.value) return;
            
            const selectedOpt = select.options[select.selectedIndex];
            const type = selectedOpt.getAttribute('data-type');
            const clsId = selectedOpt.getAttribute('data-class');
            const semId = selectedOpt.getAttribute('data-sem');
            const val = select.value;
            
            document.getElementById('my-rank-card').style.display = 'none';
            document.getElementById('leaderboard-title').style.display = 'none';
            document.getElementById('leaderboard-list').innerHTML = '';
            document.getElementById('rank-loading').style.display = 'block';
            
            const lbCacheKey = `student_leaderboard_${clsId}_${semId}_${type}_${val}`;
            let ranks = null;
            try {
                const cachedStr = sessionStorage.getItem(lbCacheKey);
                if (cachedStr) {
                    const parsed = JSON.parse(cachedStr);
                    if (Date.now() - (parsed._ts || 0) < 5 * 60 * 1000 && parsed.data) {
                        ranks = parsed.data;
                    }
                }
            } catch(e) {}

            try {
                if (!ranks) {
                    let query = supabaseClient.from('student_exam_ranks')
                        .select('rank_number, total_marks, percentage, student_enrolment_id, student_enrolments(roll_no, student_admissions(profiles!student_admissions_profile_id_fkey(full_name, profile_url)))')
                        .eq('class_id', clsId)
                        .eq('semester_id', semId)
                        .eq('rank_type', type)
                        .eq('is_published', true)
                        .order('rank_number', { ascending: true })
                        .limit(100);
                        
                    if (type === 'OVERALL_EXAM') query = query.eq('exam_id', val);
                    else query = query.is('exam_id', null);
                    
                    const { data } = await query;
                    ranks = data || [];
                    try {
                        sessionStorage.setItem(lbCacheKey, JSON.stringify({ _ts: Date.now(), data: ranks }));
                    } catch(e) {}
                }
                document.getElementById('rank-loading').style.display = 'none';
                
                if (!ranks || ranks.length === 0) return;
                
                const myRank = ranks.find(r => r.student_enrolment_id === currentEnrolmentId);
                if (myRank) {
                    document.getElementById('my-rank-card').style.display = 'block';
                    document.getElementById('my-rank-number').textContent = myRank.rank_number;
                    
                    let suffix = 'th';
                    if (myRank.rank_number % 10 === 1 && myRank.rank_number % 100 !== 11) suffix = 'st';
                    if (myRank.rank_number % 10 === 2 && myRank.rank_number % 100 !== 12) suffix = 'nd';
                    if (myRank.rank_number % 10 === 3 && myRank.rank_number % 100 !== 13) suffix = 'rd';
                    document.getElementById('my-rank-suffix').textContent = suffix;
                    
                    document.getElementById('my-rank-marks').textContent = myRank.total_marks;
                    
                    // Calculate max marks using percentage
                    const maxMarks = myRank.percentage > 0 ? Math.round((myRank.total_marks / myRank.percentage) * 100) : 0;
                    const totalEl = document.getElementById('my-rank-total');
                    if (totalEl) totalEl.textContent = maxMarks || '--';
                    
                    document.getElementById('my-rank-percentage').textContent = myRank.percentage;
                    
                    const circle = document.getElementById('my-rank-progress-circle');
                    if (circle) {
                        const radius = 21;
                        const circumference = 2 * Math.PI * radius;
                        const offset = circumference - (myRank.percentage / 100) * circumference;
                        circle.style.strokeDasharray = circumference;
                        circle.style.strokeDashoffset = circumference;
                        setTimeout(() => {
                            circle.style.strokeDashoffset = offset;
                        }, 50);
                    }
                    
                    // Fetch Subject Breakdown
                    const breakdownContainer = document.getElementById('my-rank-breakdown');
                    breakdownContainer.style.display = 'none';
                    breakdownContainer.innerHTML = '<div style="font-size:0.75rem; opacity:0.8;"><i class="fa-solid fa-spinner fa-spin"></i> Loading subject marks...</div>';
                    
                    if (type === 'OVERALL_EXAM' && val) {
                        breakdownContainer.style.display = 'flex';
                        
                        // Fetch assigned subjects to filter out unassigned subjects (like TY subjects for SY students)
                        const { data: assignments } = await supabaseClient
                            .from('student_subjects')
                            .select('subject_id')
                            .eq('student_enrolment_id', currentEnrolmentId)
                            .is('deleted_at', null);
                        const assignedSubjectIds = assignments ? assignments.map(a => a.subject_id) : [];

                        const { data: subjectMarks } = await supabaseClient.from('exam_student_marks')
                            .select('marks_obtained, exam_subjects!inner(subject_id, max_marks, passing_marks, exam_id, subjects(subject_name, subject_code))')
                            .eq('student_enrolment_id', currentEnrolmentId)
                            .eq('exam_subjects.exam_id', val);
                            
                        if (subjectMarks && subjectMarks.length > 0) {
                            let marksHtml = `<div style="font-size: 0.72rem; font-weight: 800; color: #818cf8; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 0.45rem; display: flex; align-items: center; gap: 5px;"><i data-lucide="bar-chart-2" style="width: 12px; height: 12px;"></i> Subject Breakdown</div>`;
                            
                            let hasValidSubjects = false;
                            
                            subjectMarks.forEach(sm => {
                                const subj = sm.exam_subjects?.subjects;
                                if (!subj) return;
                                
                                const subId = sm.exam_subjects.subject_id;
                                if (subId && !assignedSubjectIds.includes(subId)) return;
                                
                                hasValidSubjects = true;
                                const max = sm.exam_subjects.max_marks || 100;
                                const isPass = sm.marks_obtained >= (sm.exam_subjects.passing_marks || 0);
                                const color = isPass ? '#34d399' : '#f87171';
                                marksHtml += `
                                    <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(0, 0, 0, 0.22); padding: 7px 11px; border-radius: 9px; border: 1px solid rgba(255, 255, 255, 0.06); margin-bottom: 3px;">
                                        <span style="font-size: 0.75rem; font-weight: 700; color: white; display: flex; align-items: center; gap: 6px;">
                                            <div style="width: 5px; height: 5px; background: ${color}; border-radius: 50%;"></div>
                                            ${subj.subject_name} 
                                            <span style="background: rgba(255,255,255,0.1); padding: 1.5px 5px; border-radius: 5px; color: rgba(255,255,255,0.7); font-size: 0.6rem;">${subj.subject_code}</span>
                                        </span>
                                        <span style="font-size: 0.9rem; font-weight: 800; font-family: var(--font-head); color: ${color};">${sm.marks_obtained} <span style="opacity: 0.6; font-size: 0.68rem; font-weight: 700; color: rgba(255,255,255,0.5);">/ ${max}</span></span>
                                    </div>
                                `;
                            });
                            breakdownContainer.innerHTML = marksHtml;
                        } else {
                            breakdownContainer.innerHTML = '<div style="font-size:0.75rem; color:rgba(255,255,255,0.7); background: rgba(0,0,0,0.2); padding: 10px; border-radius: 8px; text-align: center; border: 1px solid rgba(255,255,255,0.05);">No subject data found.</div>';
                        }
                    }
                }
                
                document.getElementById('leaderboard-title').style.display = 'flex';
                
                // Save ranks in memory for zero-database expansion
                window.__currentLeaderboardRanks = ranks;
                const INITIAL_LIMIT = 20;
                const initialSlice = ranks.slice(0, INITIAL_LIMIT);
                
                let listHtml = initialSlice.map((r, index) => buildPerformerCardHtml(r, index, r.student_enrolment_id === currentEnrolmentId)).join('');
                
                if (ranks.length > INITIAL_LIMIT) {
                    listHtml += `
                        <div id="leaderboard-load-more-wrap" style="text-align: center; margin-top: 0.45rem; margin-bottom: 0.45rem;">
                            <button onclick="renderAllLeaderboardRanks()" style="background: white; border: 1.5px solid var(--border); color: var(--brand); padding: 7px 18px; border-radius: 999px; font-size: 0.72rem; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 2px 8px rgba(0,0,0,0.03); transition: all 0.2s;" onmouseover="this.style.background='var(--brand-soft)';" onmouseout="this.style.background='white';">
                                <span>View Full Class (${ranks.length} Students)</span>
                                <i data-lucide="chevron-down" style="width: 13px; height: 13px;"></i>
                            </button>
                        </div>
                    `;
                }
                
                document.getElementById('leaderboard-list').innerHTML = listHtml;
                if (window.lucide) lucide.createIcons();
                
                // Celebration Confetti
                if (myRank && (myRank.rank_number === 1 || myRank.rank_number === 2 || myRank.rank_number === 3)) {
                    if (window.confetti) {
                        setTimeout(() => {
                            confetti({
                                particleCount: 150,
                                spread: 80,
                                origin: { y: 0.6 },
                                zIndex: 9999,
                                colors: myRank.rank_number === 1 ? ['#fbbf24', '#f59e0b', '#fff'] : undefined
                            });
                        }, 400);
                    }
                }
                
            } catch(e) {
                console.error(e);
            }
        };

        function buildPerformerCardHtml(r, index, isMe) {
            const name = r.student_enrolments?.student_admissions?.profiles?.full_name || 'Unknown Student';
            const roll = r.student_enrolments?.roll_no || 'N/A';
            const pic = r.student_enrolments?.student_admissions?.profiles?.profile_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`;
            
            let badge = `<div style="font-size: 0.8rem; font-weight: 800; color: var(--text-2); width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.03); border: 1px solid rgba(0,0,0,0.06); border-radius: 9px; font-family: var(--font-head); flex-shrink: 0;">${r.rank_number}</div>`;
            if (r.rank_number === 1) badge = `<div style="display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; background: linear-gradient(135deg, #fbbf24, #d97706); border-radius: 9px; box-shadow: 0 2px 8px rgba(245, 158, 11, 0.35); color: white; flex-shrink: 0;"><i data-lucide="crown" style="width: 16px; height: 16px;"></i></div>`;
            if (r.rank_number === 2) badge = `<div style="display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; background: linear-gradient(135deg, #e2e8f0, #94a3b8); border-radius: 9px; box-shadow: 0 2px 8px rgba(148, 163, 184, 0.35); color: white; flex-shrink: 0;"><i data-lucide="medal" style="width: 16px; height: 16px;"></i></div>`;
            if (r.rank_number === 3) badge = `<div style="display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; background: linear-gradient(135deg, #fcd34d, #b45309); border-radius: 9px; box-shadow: 0 2px 8px rgba(180, 83, 9, 0.35); color: white; flex-shrink: 0;"><i data-lucide="medal" style="width: 16px; height: 16px;"></i></div>`;
            
            return `
                <div style="background: ${isMe ? 'linear-gradient(to right, rgba(99, 102, 241, 0.06), rgba(79, 70, 229, 0.02))' : 'white'}; border: 1.5px solid ${isMe ? 'rgba(99, 102, 241, 0.35)' : 'var(--border)'}; border-radius: 13px; padding: 0.55rem 0.75rem; display: flex; align-items: center; gap: 0.65rem; box-shadow: ${isMe ? '0 4px 14px rgba(99, 102, 241, 0.1)' : '0 2px 6px rgba(0, 0, 0, 0.02)'}; opacity: 0; transform: translateY(12px); animation: slideUpFadeIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards; animation-delay: ${Math.min(index * 0.04, 0.6)}s; cursor: pointer;" onmouseover="this.style.transform='translateY(-1px)'; this.style.boxShadow='0 6px 16px rgba(0,0,0,0.06)';" onmouseout="this.style.transform='none'; this.style.boxShadow='${isMe ? '0 4px 14px rgba(99, 102, 241, 0.1)' : '0 2px 6px rgba(0, 0, 0, 0.02)'}';">
                    ${badge}
                    <div style="position: relative; flex-shrink: 0;">
                        <img src="${pic}" style="width: 34px; height: 34px; border-radius: 50%; object-fit: cover; border: 1.5px solid ${isMe ? '#818cf8' : 'white'}; box-shadow: 0 2px 6px rgba(0,0,0,0.06);">
                        ${isMe ? '<div style="position: absolute; bottom: -1px; right: -1px; width: 10px; height: 10px; background: #10b981; border: 1.5px solid white; border-radius: 50%;"></div>' : ''}
                    </div>
                    <div style="flex: 1; min-width: 0;">
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <div style="font-size: 0.82rem; font-weight: 800; color: var(--text-1); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: var(--font-head); letter-spacing: -0.01em;">
                                ${name}
                            </div>
                            ${isMe ? '<span style="font-size: 0.52rem; background: linear-gradient(135deg, #6366f1, #4f46e5); color: white; padding: 1px 6px; border-radius: 6px; font-weight: 800; letter-spacing: 0.3px;">YOU</span>' : ''}
                        </div>
                        <div style="display: flex; align-items: center; gap: 8px; margin-top: 2px;">
                            <div style="font-size: 0.68rem; color: var(--text-3); font-weight: 600; display: flex; align-items: center; gap: 3px;">
                                <i data-lucide="hash" style="width: 10px; height: 10px;"></i> ${roll}
                            </div>
                            <div style="width: 3px; height: 3px; background: var(--border); border-radius: 50%;"></div>
                            <div style="font-size: 0.68rem; font-weight: 800; color: ${isMe ? '#4f46e5' : '#059669'}; display: flex; align-items: center; gap: 3px;">
                                <i data-lucide="target" style="width: 10px; height: 10px;"></i> ${r.percentage}%
                            </div>
                        </div>
                    </div>
                    <div style="display: flex; flex-direction: column; align-items: flex-end; line-height: 1.1; flex-shrink: 0;">
                        <div style="font-size: 1.05rem; font-weight: 900; color: var(--text-1); font-family: var(--font-head);">
                            ${r.total_marks}
                        </div>
                        <div style="font-size: 0.55rem; color: var(--text-3); font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; margin-top: 1px;">Marks</div>
                    </div>
                </div>
            `;
        }

        window.renderAllLeaderboardRanks = function() {
            const ranks = window.__currentLeaderboardRanks || [];
            const listEl = document.getElementById('leaderboard-list');
            if (!listEl) return;
            
            listEl.innerHTML = ranks.map((r, index) => buildPerformerCardHtml(r, index, r.student_enrolment_id === currentEnrolmentId)).join('');
            if (window.lucide) lucide.createIcons();
        };

        window.closeRank = function() {
            const overlay = document.getElementById('rankOverlay');
            if (overlay) overlay.style.display = 'none';
            const bottomNav = document.querySelector('.bottom-nav');
            if (bottomNav) bottomNav.style.display = 'flex';
        };

        async function openGatePass() {
            const overlay = document.getElementById('gatePassOverlay');
            overlay.style.display = 'flex';
            
            // Explicitly hide the bottom navigation menu
            const bottomNav = document.querySelector('.bottom-nav');
            if (bottomNav) bottomNav.style.display = 'none';
            
            // small delay to allow display block to apply before adding class for animation
            setTimeout(() => overlay.classList.add('active'), 10);
            
            // Start live clock
            updateGpClock();
            gpClockInterval = setInterval(updateGpClock, 1000);

            // Populate Synchronous Data
            let enrolId = (typeof currentEnrolmentId !== 'undefined' && currentEnrolmentId) ? currentEnrolmentId : 'STUDENT-DEMO';
            
            const nameEl = document.getElementById('profile-name');
            const studentName = (nameEl && nameEl.textContent && nameEl.textContent !== 'Loading...') ? nameEl.textContent : 'Student User';
            document.getElementById('gp-name').textContent = studentName;
            
            const phoneEl = document.getElementById('info-phone');
            const studentPhone = (phoneEl && phoneEl.textContent && phoneEl.textContent !== 'Loading...') ? phoneEl.textContent : '+91 XXXXX XXXXX';
            document.getElementById('gp-phone').textContent = studentPhone;
            
            // Fetch Asynchronous Data for QR Code
            let collegeName = window.currentInstituteName || 'OneCollege';
            const instituteIdToUse = (typeof globalInstituteId !== 'undefined') ? globalInstituteId : null;
            if (!window.currentInstituteName && instituteIdToUse && window.supabase) {
                try {
                    const { data } = await supabaseClient.from('institutes').select('institute_name').eq('id', instituteIdToUse).single();
                    if (data) {
                        collegeName = data.institute_name;
                        window.currentInstituteName = collegeName;
                    }
                } catch(e) {}
            }
            document.getElementById('gp-college').textContent = collegeName;

            let className = window.currentClassName || 'Class';
            let deptName = window.currentDeptName || 'Department';
            const classIdToUse = (typeof currentClassId !== 'undefined') ? currentClassId : null;
            if ((!window.currentClassName || !window.currentDeptName) && classIdToUse && window.supabase) {
                try {
                    const { data } = await supabaseClient.from('classes').select('class_name, departments(department_name)').eq('id', classIdToUse).single();
                    if (data) {
                        className = data.class_name;
                        deptName = (data.departments && data.departments.department_name) ? data.departments.department_name : 'Department';
                        window.currentClassName = className;
                        window.currentDeptName = deptName;
                    }
                } catch(e) {}
            }
            document.getElementById('gp-class').textContent = className;
            if (document.getElementById('gp-department')) document.getElementById('gp-department').textContent = deptName;
            
            // Generate QR Code with Full Data
            const qrContainer = document.getElementById('gp-qrcode');
            qrContainer.innerHTML = ''; // clear previous
            
            const qrData = `--- DIGITAL ID ---\nName: ${studentName}\nClass: ${className}\nDept: ${deptName}\nCollege: ${collegeName}\nPhone: ${studentPhone}\nVerified: ${new Date().toLocaleString()}`;

            gpQrCodeInstance = new QRCode(qrContainer, {
                text: qrData,
                width: 160,
                height: 160,
                colorDark : "#111827",
                colorLight : "#ffffff",
                correctLevel : QRCode.CorrectLevel.M
            });
        }

        function closeGatePass() {
            const overlay = document.getElementById('gatePassOverlay');
            overlay.classList.remove('active');
            
            // Explicitly show the bottom navigation menu again
            const bottomNav = document.querySelector('.bottom-nav');
            if (bottomNav) bottomNav.style.display = 'flex';
            
            setTimeout(() => {
                overlay.style.display = 'none';
                if (gpClockInterval) clearInterval(gpClockInterval);
            }, 400); // match transition duration
        }
        
        // Show FAB when app is visible and on home view
        const originalInit = window.init;
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                const homeView = document.getElementById('view-home');
                const appContainer = document.getElementById('app-container');
                const gatePassOverlay = document.getElementById('gatePassOverlay');
                
                const chatWindow = document.getElementById('ai-chat-window');
                
                const isAppVisible = appContainer && appContainer.classList.contains('visible');
                const isHomeActive = homeView && homeView.classList.contains('active');
                const isGatePassOpen = gatePassOverlay && gatePassOverlay.classList.contains('active');
                const isChatOpen = chatWindow && chatWindow.classList.contains('open');
                
                const fabBtn = document.getElementById('ai-fab-btn');
                if (fabBtn) {
                    if (isAppVisible && isHomeActive && !isGatePassOpen && !isChatOpen) {
                        fabBtn.style.display = 'flex';
                    } else {
                        fabBtn.style.display = 'none';
                    }
                }
                
                const bottomNav = document.querySelector('.bottom-nav');
                if (bottomNav) {
                    if (isGatePassOpen) {
                        bottomNav.style.display = 'none';
                    } else {
                        bottomNav.style.display = 'flex';
                    }
                }
            });
        });
        observer.observe(document.getElementById('app-container'), { attributes: true, attributeFilter: ['class'] });
        if (document.getElementById('view-home')) {
            observer.observe(document.getElementById('view-home'), { attributes: true, attributeFilter: ['class'] });
        }
        if (document.getElementById('gatePassOverlay')) {
            observer.observe(document.getElementById('gatePassOverlay'), { attributes: true, attributeFilter: ['class'] });
        }
        if (document.getElementById('ai-chat-window')) {
            observer.observe(document.getElementById('ai-chat-window'), { attributes: true, attributeFilter: ['class'] });
        }

        // --- STUDENT APPLICATION HUB ---
        function handleAppTypeChange() {
            const type = document.getElementById('s-app-type').value;
            const dateRow = document.getElementById('s-app-date-row');
            if (type === 'Medical Leave' || type === 'Casual Leave') {
                dateRow.style.display = 'grid';
            } else {
                dateRow.style.display = 'none';
            }
        }

        function openStudentAppHub(e) {
            if (e && e.preventDefault) e.preventDefault();
            window.__overlaySourceTab = 'hub';
            document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
            document.getElementById('student-app-hub').classList.add('active');
            lucide.createIcons();
            
            const today = new Date().toISOString().split('T')[0];
            document.getElementById('s-app-start-date').value = today;
            document.getElementById('s-app-end-date').value = today;
            handleAppTypeChange();
        }

        function closeStudentAppHub(e) {
            if (e) {
                if (e.preventDefault) e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
            }
            const hub = document.getElementById('student-app-hub');
            if (hub) hub.classList.remove('active');
            if (typeof window.switchTab === 'function') {
                window.switchTab(window.__overlaySourceTab || 'hub');
            }
            if (typeof window.guardAgainstGhostClick === 'function') window.guardAgainstGhostClick();
        }

        async function generateStudentApplicationPDF(action = 'download') {
            const btnD = document.getElementById('btn-generate-s-app');
            const btnS = document.getElementById('btn-share-s-app');
            const type = document.getElementById('s-app-type').value;
            const startDate = document.getElementById('s-app-start-date').value;
            const endDate = document.getElementById('s-app-end-date').value;
            const reason = document.getElementById('s-app-reason').value.trim();
            
            if (btnD) btnD.disabled = true;
            if (btnS) btnS.disabled = true;
            if (action === 'share' && btnS) {
                btnS.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Generating...';
            } else if (btnD) {
                btnD.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Generating...';
            }
            
            try {
                // FORCE RESYNC: Ensure we have the profile and institute IDs dynamically on the fly without needing a page refresh
                if (supabaseClient) {
                    try {
                        const { data: { session } } = await supabaseClient.auth.getSession();
                        if (session && session.user) {
                            const { data: dynProfile } = await supabaseClient.from('profiles').select('id').eq('auth_user_id', session.user.id).single();
                            if (dynProfile) {
                                window.globalProfileId = dynProfile.id;
                                
                                // Fetch institute_id from student_admissions
                                if (!globalInstituteId) {
                                    const { data: admData } = await supabaseClient.from('student_admissions').select('institute_id').eq('profile_id', dynProfile.id).is('deleted_at', null).limit(1).single();
                                    if (admData && admData.institute_id) {
                                        globalInstituteId = admData.institute_id;
                                    }
                                }
                            }
                        }
                    } catch (e) {
                        console.error('Dynamic profile sync failed', e);
                    }
                }
                
                const now = new Date();
                document.getElementById('s-pdf-date').textContent = now.toLocaleDateString();
                
                let studentName = 'Student User';
                let className = 'N/A';
                let rollNo = 'N/A';
                
                const nameEl = document.getElementById('profile-name');
                if (nameEl && nameEl.textContent && nameEl.textContent !== 'Loading...') {
                    studentName = nameEl.textContent;
                }
                
                // First attempt: try using currentEnrolmentId if available
                if (typeof currentEnrolmentId !== 'undefined' && currentEnrolmentId && supabaseClient) {
                    try {
                        const { data: enrData } = await supabaseClient
                            .from('student_enrolments')
                            .select('roll_no, class_id')
                            .eq('id', currentEnrolmentId)
                            .single();
                            
                        if (enrData) {
                            if (enrData.roll_no) rollNo = enrData.roll_no;
                            if (enrData.class_id) {
                                const { data: clsData } = await supabaseClient
                                    .from('classes')
                                    .select('class_name')
                                    .eq('id', enrData.class_id)
                                    .single();
                                if (clsData && clsData.class_name) className = clsData.class_name;
                            }
                        }
                    } catch (e) {
                        console.error('Failed to fetch class/roll for PDF via currentEnrolmentId', e);
                    }
                }
                
                // FALLBACK: If rollNo is still N/A, try fetching using globalProfileId
                if (rollNo === 'N/A' && window.globalProfileId && supabaseClient) {
                    try {
                        const { data: profileEnr } = await supabaseClient
                            .from('student_admissions')
                            .select('id, student_enrolments(roll_no, class_id)')
                            .eq('profile_id', window.globalProfileId)
                            .is('deleted_at', null)
                            .limit(1)
                            .single();
                            
                        if (profileEnr && profileEnr.student_enrolments && profileEnr.student_enrolments.length > 0) {
                            const enr = profileEnr.student_enrolments[0];
                            if (enr.roll_no) rollNo = enr.roll_no;
                            if (enr.class_id && className === 'N/A') {
                                const { data: clsData } = await supabaseClient
                                    .from('classes')
                                    .select('class_name')
                                    .eq('id', enr.class_id)
                                    .single();
                                if (clsData && clsData.class_name) className = clsData.class_name;
                            }
                        }
                    } catch (e) {
                        console.error('Failed fallback fetch for class/roll via sessionProfileId', e);
                    }
                }
                
                let collegeName = 'College Administration';
                if (typeof globalInstituteId !== 'undefined' && globalInstituteId && supabaseClient) {
                    try {
                        const { data } = await supabaseClient.from('institutes').select('institute_name').eq('id', globalInstituteId).single();
                        if (data && data.institute_name) collegeName = data.institute_name;
                    } catch(e) {}
                }
                
                document.getElementById('s-pdf-from-name').textContent = studentName;
                document.getElementById('s-pdf-sign-name').textContent = studentName;
                document.getElementById('s-pdf-from-class').textContent = className;
                document.getElementById('s-pdf-from-roll').textContent = rollNo;
                
                const needsReason = (t) => {
                    if (t.includes('Leaving Certificate') || t.includes('TC') || t.includes('Transfer Certificate') || t.includes('Bonafide')) return false;
                    return true;
                };

                let introText = '';
                let closingText = '<p style="margin: 0 0 15px 0;">I kindly request you to process my application and grant the necessary approval.</p><p style="margin: 0;">Thank you for your time and consideration.</p>';

                if (type.includes('Leave')) {
                    introText = `<p style="margin: 0 0 15px 0;">Respected Sir/Madam,</p>
                                <p style="margin: 0 0 15px 0;">I am writing to formally submit my request for ${type}. Please find the details of my leave duration and reason outlined below:</p>`;
                    closingText = `<p style="margin: 0 0 15px 0;">I assure you that I will catch up on the missed syllabus upon my return. I request you to kindly grant me leave for the specified duration.</p><p style="margin: 0;">Thank you.</p>`;
                } else if (type.includes('Bonafide')) {
                    introText = `<p style="margin: 0 0 15px 0;">Respected Sir/Madam,</p>
                                <p style="margin: 0 0 15px 0;">I am a bonafide student of this institution currently studying in the above-mentioned class. I am writing to formally request a Bonafide Certificate.</p>
                                <p style="margin: 0 0 15px 0;">I require this certificate for official documentation purposes. I have ensured all my college records are up to date.</p>`;
                    closingText = `<p style="margin: 0 0 15px 0;">I kindly request you to issue the certificate at your earliest convenience.</p><p style="margin: 0;">Thank you.</p>`;
                } else if (type.includes('Leaving Certificate') || type.includes('TC') || type.includes('Transfer Certificate')) {
                    introText = `<p style="margin: 0 0 15px 0;">Respected Sir/Madam,</p>
                                <p style="margin: 0 0 15px 0;">I am writing to formally request my Transfer Certificate (TC) and Migration Certificate. I have completed my academic requirements / am withdrawing my admission from the college.</p>
                                <p style="margin: 0 0 15px 0;">I have cleared all my dues with the respective departments, including the library and accounts.</p>`;
                    closingText = `<p style="margin: 0 0 15px 0;">I kindly request you to issue my Transfer Certificate and other relevant documents so I can proceed with my future endeavors.</p><p style="margin: 0;">Thank you.</p>`;
                } else if (type.includes('Railway')) {
                    introText = `<p style="margin: 0 0 15px 0;">Respected Sir/Madam,</p>
                                <p style="margin: 0 0 15px 0;">I am writing to formally request a Railway Concession Pass for my daily commute to the college. My details are authentic and recorded in the college registry.</p>`;
                } else {
                    introText = `<p style="margin: 0 0 15px 0;">Respected Sir/Madam,</p>
                                <p style="margin: 0 0 15px 0;">I am writing to formally submit my request regarding the subject mentioned above. Please find the details of my application outlined below:</p>`;
                }
                
                let bodyHtml = introText;
                
                if (type === 'Medical Leave' || type === 'Casual Leave') {
                    bodyHtml += `<div style="margin-bottom: 15px;">
                                <p style="margin: 0;"><strong>Applicable Duration:</strong> From <span style="font-weight: 700; color: #0f172a;">${new Date(startDate).toLocaleDateString()}</span> to <span style="font-weight: 700; color: #0f172a;">${new Date(endDate).toLocaleDateString()}</span>.</p>
                            </div>`;
                }

                if (reason && needsReason(type)) {
                    bodyHtml += `<div style="margin-bottom: 20px;">
                                <p style="margin: 0 0 8px 0; font-weight: 600;">Statement of Reason / Request Details:</p>
                                <p style="margin: 0; padding: 15px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-style: italic; color: #475569;">${reason}</p>
                            </div>`;
                }
                
                bodyHtml += closingText;
                
                document.getElementById('s-pdf-dynamic-wrapper').innerHTML = bodyHtml;
                document.getElementById('s-pdf-from-roll').textContent = rollNo;
                document.getElementById('s-pdf-to-college').textContent = collegeName;
                document.getElementById('s-pdf-to-college-2').textContent = collegeName;
                
                document.getElementById('s-pdf-type-inline').textContent = type;
                document.getElementById('s-pdf-ref').textContent = 'REQ-' + Math.floor(100000 + Math.random() * 900000);
                
                document.getElementById('s-pdf-wrapper').style.display = 'block';
                
                // Clone template for flawless A4 rendering without breaking UI
                const template = document.getElementById('s-pdf-template').cloneNode(true);
                template.style.display = 'block';
                template.style.width = '794px'; // EXACT A4 pixel width
                template.style.minHeight = '1123px'; // EXACT A4 pixel height
                template.style.background = 'white';
                
                const opt = {
                    margin:       0, // No margins, let the template padding handle it
                    filename:     `${studentName.replace(/\s+/g, '_')}_${type.replace(/\s+/g, '_')}.pdf`,
                    image:        { type: 'jpeg', quality: 0.98 },
                    html2canvas:  { scale: 2, useCORS: true, windowWidth: 794 },
                    jsPDF:        { unit: 'px', format: [794, 1123], orientation: 'portrait' }
                };
                
                if (typeof html2pdf !== 'undefined') {
                    if (action === 'share') {
                        if (window.flutter_inappwebview && window.flutter_inappwebview.callHandler) {
                            const pdfBase64 = await html2pdf().set(opt).from(template).outputPdf('datauristring');
                            window.flutter_inappwebview.callHandler('downloadOrSharePDF', pdfBase64, opt.filename, true);
                            showToast("Opening Share Menu...", "success");
                        } else {
                            const pdfBlob = await html2pdf().set(opt).from(template).output('blob');
                            const file = new File([pdfBlob], opt.filename, { type: 'application/pdf' });
                            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                                try {
                                    await navigator.share({
                                        files: [file],
                                        title: opt.filename,
                                        text: 'Please find my official application document attached.'
                                    });
                                    showToast("PDF Shared Successfully!", "success");
                                } catch (e) {
                                    if (e.name !== 'AbortError') {
                                        console.error('Share failed:', e);
                                        showToast("Failed to share PDF. Downloading instead...", "error");
                                        await html2pdf().set(opt).from(template).save();
                                    }
                                }
                            } else {
                                showToast("Sharing files is not supported on this device. Downloading instead...", "info");
                                await html2pdf().set(opt).from(template).save();
                            }
                        }
                    } else {
                        if (window.flutter_inappwebview && window.flutter_inappwebview.callHandler) {
                            const pdfBase64 = await html2pdf().set(opt).from(template).outputPdf('datauristring');
                            window.flutter_inappwebview.callHandler('downloadOrSharePDF', pdfBase64, opt.filename, false);
                            showToast("Opening PDF...", "success");
                        } else {
                            await html2pdf().set(opt).from(template).save();
                            showToast("Application PDF Downloaded Successfully!", "success");
                        }
                    }
                } else {
                    showToast("PDF generator library not loaded.", "error");
                }
            } catch (err) {
                console.error(err);
                showToast("Failed to generate PDF.", "error");
            } finally {
                document.getElementById('s-pdf-wrapper').style.display = 'none';
                const btnD = document.getElementById('btn-generate-s-app');
                const btnS = document.getElementById('btn-share-s-app');
                if (btnD) {
                    btnD.disabled = false;
                    btnD.innerHTML = '<i data-lucide="download" style="width: 18px; height: 18px;"></i> Download PDF';
                }
                if (btnS) {
                    btnS.disabled = false;
                    btnS.innerHTML = '<i data-lucide="share-2" style="width: 18px; height: 18px;"></i> Share (WhatsApp)';
                }
                lucide.createIcons();
            }
        }
        function showToast(message, type = 'info') {
            const container = document.getElementById('toast-container');
            if (!container) return;
            const toast = document.createElement('div');
            toast.className = `toast ${type}`;
            
            let icon = '<i data-lucide="info"></i>';
            let title = 'Notification';
            if (type === 'error') { icon = '<i data-lucide="alert-circle"></i>'; title = 'Error'; }
            if (type === 'success') { icon = '<i data-lucide="check-circle-2"></i>'; title = 'Success'; }
            
            toast.innerHTML = `
                <div class="toast-icon">${icon}</div>
                <div class="toast-content">
                    <div class="toast-title">${title}</div>
                    <div class="toast-msg">${message}</div>
                </div>
            `;
            container.appendChild(toast);
            lucide.createIcons();
            
            setTimeout(() => { toast.classList.add('show'); }, 10);
            setTimeout(() => {
                toast.classList.remove('show');
                setTimeout(() => toast.remove(), 300);
            }, 3500);
        }

// --- MARKS SECTION LOGIC ---
let currentMarksData = [];

function openMarks() {
    const viewMarks = document.getElementById('view-marks');
    if (viewMarks) {
        viewMarks.style.display = 'block';
        fetchExamsForMarks();
    }
}

function closeMarks() {
    const viewMarks = document.getElementById('view-marks');
    if (viewMarks) {
        viewMarks.style.display = 'none';
    }
}

let _fetchExamsPromise = null;
async function fetchExamsForMarks(forceRefresh = false) {
      try {
          if (typeof supabaseClient === 'undefined') return;
          
          const enrolId = window.globalEnrolmentId || (typeof currentEnrolmentId !== 'undefined' ? currentEnrolmentId : null);
          if (!enrolId) return;

          const examsCacheKey = `student_exams_map_${enrolId}`;
          const examSelect = document.getElementById('s-marks-exam');

          if (!forceRefresh) {
              try {
                  const cachedStr = sessionStorage.getItem(examsCacheKey);
                  if (cachedStr) {
                      const parsed = JSON.parse(cachedStr);
                      if (Date.now() - (parsed._ts || 0) < 5 * 60 * 1000 && parsed.data) {
                          window.studentExamsMap = parsed.data;
                          const exams = Object.values(window.studentExamsMap);
                          if (examSelect && exams.length > 0) {
                              let optionsHtml = '';
                              exams.forEach(ex => {
                                  optionsHtml += '<option value="' + ex.id + '">' + ex.title + ' (' + (ex.type || 'Exam') + ')</option>';
                              });
                              examSelect.innerHTML = optionsHtml;
                              examSelect.value = exams[0].id;
                              loadStudentMarks();
                              return;
                          }
                      }
                  }
              } catch(e) {}
          }

          if (_fetchExamsPromise && !forceRefresh) {
              return _fetchExamsPromise;
          }

          _fetchExamsPromise = (async () => {
              // Fetch student's assigned subjects - reuse in-memory context if available
              let assignedSubjectIds = [];
              if (window.__studentSubjects && window.__studentSubjects.length > 0) {
                  assignedSubjectIds = window.__studentSubjects.map(a => a.subject_id || a.subjects?.id).filter(Boolean);
              } else {
                  const { data: assignments } = await supabaseClient
                      .from('student_subjects')
                      .select('subject_id')
                      .eq('student_enrolment_id', enrolId)
                      .is('deleted_at', null);
                  assignedSubjectIds = assignments ? assignments.map(a => a.subject_id) : [];
              }
      
              // Fetch results for this student using the correct schema
              const { data, error } = await supabaseClient
                  .from('exam_student_marks')
                  .select(`
                      id, marks_obtained, is_pass, remarks, grade,
                      exams (id, title, type, status),
                      exam_subjects (id, max_marks, passing_marks, subjects(id, subject_name, subject_code))
                  `)
                  .eq('student_enrolment_id', enrolId);
      
              if (error) throw error;
      
              // Group by exam
              const examsMap = {};
              if (data) {
                  data.forEach(result => {
                      const ex = result.exams;
                      const paperSubjectId = result.exam_subjects?.subjects?.id;
                      
                      if (!ex || ex.status !== 'PUBLISHED') return;
                      
                      // Only show results for subjects the student is explicitly assigned to
                      if (paperSubjectId && assignedSubjectIds.length > 0 && !assignedSubjectIds.includes(paperSubjectId)) return;
                      
                      if (!examsMap[ex.id]) {
                          examsMap[ex.id] = {
                              id: ex.id,
                              title: ex.title,
                              type: ex.type,
                              results: []
                          };
                      }
                      
                      // Map schema differences
                      examsMap[ex.id].results.push({
                          id: result.id,
                          score_obtained: result.marks_obtained,
                          grading_status: result.is_pass ? "PASSED" : "FAILED",
                          teacher_remarks: result.remarks,
                          examination_papers: {
                              paper_name: result.exam_subjects?.subjects?.subject_name || 'Subject',
                              max_score: result.exam_subjects?.max_marks || 100,
                              passing_score: result.exam_subjects?.passing_marks || 35
                          }
                      });
                  });
              }

              try {
                  sessionStorage.setItem(examsCacheKey, JSON.stringify({ _ts: Date.now(), data: examsMap }));
              } catch(e) {}
      
              const exams = Object.values(examsMap);
              
              if (exams.length === 0) {
                  if (examSelect) examSelect.innerHTML = '<option value="">No exams found</option>';
                  return;
              }
      
              let optionsHtml = '';
              exams.forEach(ex => {
                  optionsHtml += '<option value="' + ex.id + '">' + ex.title + ' (' + (ex.type || 'Exam') + ')</option>';
              });
              if (examSelect) examSelect.innerHTML = optionsHtml;
              
              window.studentExamsMap = examsMap;
              
              if (exams.length > 0) {
                  if (examSelect) examSelect.value = exams[0].id;
                  loadStudentMarks();
              }
          })().finally(() => {
              _fetchExamsPromise = null;
          });

          return _fetchExamsPromise;
      } catch (e) {
          console.error("Error fetching exams:", e);
      }
}

function loadStudentMarks() {
    const examSelect = document.getElementById('s-marks-exam');
    const examId = examSelect ? examSelect.value : null;
    if (!examId || !window.studentExamsMap) return;

    currentMarksData = window.studentExamsMap[examId].results;
    const tabs = document.getElementById('s-marks-tabs');
    if (tabs) tabs.style.display = 'block';
    
    filterMarksTab('all');
}

function filterMarksTab(status) {
    const tabs = ['all', 'pass', 'fail'];
    tabs.forEach(t => {
        const btn = document.getElementById('s-marks-tab-' + t);
        if (btn) {
            if (t === status) {
                btn.style.background = 'white';
                btn.style.color = 'var(--text-1)';
                btn.style.boxShadow = '0 2px 8px rgba(0,0,0,0.06)';
            } else {
                btn.style.background = 'transparent';
                btn.style.color = 'var(--text-3)';
                btn.style.boxShadow = 'none';
            }
        }
    });

    let filtered = currentMarksData;
    if (status === 'pass') {
        filtered = currentMarksData.filter(r => parseFloat(r.score_obtained || 0) >= parseFloat(r.examination_papers?.passing_score || 0));
    } else if (status === 'fail') {
        filtered = currentMarksData.filter(r => parseFloat(r.score_obtained || 0) < parseFloat(r.examination_papers?.passing_score || 0));
    }

    renderStudentMarks(filtered, status);
}

function renderStudentMarks(results, currentTab) {
    const listContainer = document.getElementById('s-marks-list');
    const heroContainer = document.getElementById('s-marks-hero');
    const analyticsContainer = document.getElementById('s-marks-analytics');
    
    if (!listContainer || !heroContainer || !analyticsContainer) return;

    if (!results || results.length === 0) {
        if (currentTab === 'all') {
            heroContainer.style.display = 'none';
            analyticsContainer.style.display = 'none';
        }
        listContainer.innerHTML = `
            <div style="text-align: center; padding: 4rem 1rem; color: var(--text-4); font-size: 0.9rem;">
                <div style="width: 70px; height: 70px; border-radius: 20px; background: #f8fafc; border: 1px dashed var(--border); display: flex; align-items: center; justify-content: center; margin: 0 auto 1.2rem; color: var(--text-4);">
                    <i data-lucide="file-x" style="width: 28px; height: 28px; opacity: 0.5;"></i>
                </div>
                <div style="font-weight: 800; color: var(--text-2); margin-bottom: 0.3rem;">No Results Found</div>
                There are no marks in this category.
            </div>`;
        if (window.lucide) lucide.createIcons();
        return;
    }

    // Only render Hero and Analytics if we are on the 'all' tab
    if (currentTab === 'all' && currentMarksData.length > 0) {
        let totalObtained = 0;
        let totalMax = 0;
        let hasFail = false;
        
        let bestSubject = null;
        let worstSubject = null;
        let bestPct = -1;
        let worstPct = 101;
        
        currentMarksData.forEach(r => {
            const obt = parseFloat(r.score_obtained || 0);
            const max = parseFloat(r.examination_papers?.max_score || 0);
            const pass = parseFloat(r.examination_papers?.passing_score || 0);
            const subName = r.examination_papers?.subjects?.subject_name || r.examination_papers?.paper_name || 'Subject';
            
            totalObtained += obt;
            totalMax += max;
            if (obt < pass) hasFail = true;
            
            const pct = max > 0 ? (obt / max) * 100 : 0;
            if (pct > bestPct) { bestPct = pct; bestSubject = subName; }
            if (pct < worstPct) { worstPct = pct; worstSubject = subName; }
        });

        const overallPct = totalMax > 0 ? Math.round((totalObtained / totalMax) * 100) : 0;
        const ringColor = hasFail ? '#ef4444' : (overallPct >= 75 ? '#10b981' : '#f59e0b');
        const badgeColor = hasFail ? '#fee2e2' : (overallPct >= 75 ? '#d1fae5' : '#fef3c7');
        const badgeTextCol = hasFail ? '#b91c1c' : (overallPct >= 75 ? '#047857' : '#b45309');
        const badgeText = hasFail ? 'FAILED' : (overallPct >= 75 ? 'DISTINCTION' : 'PASSED');
        
        // Circular progress calc
        const circumference = 2 * Math.PI * 45;
        const offset = circumference - (overallPct / 100) * circumference;

        heroContainer.innerHTML = `
            <div style="background: linear-gradient(135deg, #1e1b4b, #4c1d95); border-radius: 24px; padding: 1.5rem; position: relative; overflow: hidden; box-shadow: 0 20px 40px -10px rgba(76, 29, 149, 0.4); color: white;">
                <!-- Decorative BG elements -->
                <div style="position: absolute; top: -50px; right: -20px; width: 150px; height: 150px; background: rgba(139, 92, 246, 0.2); filter: blur(40px); border-radius: 50%;"></div>
                
                <div style="display: flex; align-items: center; justify-content: space-between;">
                    <div>
                        <div style="background: ${badgeColor}; color: ${badgeTextCol}; font-size: 0.65rem; font-weight: 800; padding: 4px 10px; border-radius: 20px; display: inline-block; margin-bottom: 0.8rem; letter-spacing: 0.05em;">${badgeText}</div>
                        <div style="font-size: 0.85rem; color: #a78bfa; margin-bottom: 2px;">Overall Score</div>
                        <div style="font-size: 2rem; font-weight: 900; font-family: var(--font-head);">${totalObtained} <span style="font-size: 1rem; color: #8b5cf6;">/ ${totalMax}</span></div>
                    </div>
                    
                    <div style="position: relative; width: 100px; height: 100px;">
                        <svg width="100" height="100" viewBox="0 0 100 100" style="transform: rotate(-90deg);">
                            <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="8"></circle>
                            <circle cx="50" cy="50" r="45" fill="none" stroke="${ringColor}" stroke-width="8" stroke-dasharray="${circumference}" stroke-dashoffset="${offset}" style="transition: stroke-dashoffset 1s ease-out; stroke-linecap: round;"></circle>
                        </svg>
                        <div style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font-size: 1.25rem; font-weight: 800; font-family: var(--font-head);">${overallPct}%</div>
                    </div>
                </div>
            </div>
        `;
        heroContainer.style.display = 'block';

        if (bestSubject && worstSubject && bestSubject !== worstSubject) {
            analyticsContainer.innerHTML = `
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
                    <div style="background: rgba(16, 185, 129, 0.05); border: 1px solid rgba(16, 185, 129, 0.2); border-radius: 16px; padding: 1rem; position: relative; overflow: hidden;">
                        <div style="font-size: 0.65rem; font-weight: 800; color: #059669; text-transform: uppercase; margin-bottom: 4px;">Top Subject</div>
                        <div style="font-size: 0.95rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${bestSubject}</div>
                        <i data-lucide="trending-up" style="position: absolute; right: 10px; bottom: 10px; width: 24px; height: 24px; color: #10b981; opacity: 0.2;"></i>
                    </div>
                    <div style="background: rgba(244, 63, 94, 0.05); border: 1px solid rgba(244, 63, 94, 0.2); border-radius: 16px; padding: 1rem; position: relative; overflow: hidden;">
                        <div style="font-size: 0.65rem; font-weight: 800; color: #e11d48; text-transform: uppercase; margin-bottom: 4px;">Weakest Subject</div>
                        <div style="font-size: 0.95rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${worstSubject}</div>
                        <i data-lucide="trending-down" style="position: absolute; right: 10px; bottom: 10px; width: 24px; height: 24px; color: #f43f5e; opacity: 0.2;"></i>
                    </div>
                </div>
            `;
            analyticsContainer.style.display = 'block';
        } else {
            analyticsContainer.style.display = 'none';
        }
    } else if (currentTab !== 'all') {
        heroContainer.style.display = 'none';
        analyticsContainer.style.display = 'none';
    }

    // Render Subject Cards
    let html = '';
    results.forEach((r, idx) => {
        const subName = r.examination_papers?.subjects?.subject_name || r.examination_papers?.paper_name || 'Subject';
        const subCode = r.examination_papers?.subjects?.subject_code || 'N/A';
        const obt = parseFloat(r.score_obtained || 0);
        const max = parseFloat(r.examination_papers?.max_score || 0);
        const pass = parseFloat(r.examination_papers?.passing_score || 0);
        const isPass = obt >= pass;
        
        const cardBg = isPass ? 'white' : '#fff1f2';
        const borderCol = isPass ? 'rgba(0,0,0,0.05)' : '#fecdd3';
        const iconCol = isPass ? '#10b981' : '#e11d48';
        const iconBg = isPass ? '#d1fae5' : '#ffe4e6';
        const iconName = isPass ? 'check-circle-2' : 'x-circle';
        
        const pct = max > 0 ? (obt / max) * 100 : 0;
        
        html += `
            <div style="background: ${cardBg}; border: 1px solid ${borderCol}; border-radius: 20px; padding: 1.25rem; margin-bottom: 1rem; box-shadow: 0 4px 15px rgba(0,0,0,0.02); display: flex; flex-direction: column; gap: 1rem; animation: slideUp 0.3s ease forwards; opacity: 0; animation-delay: ${idx * 0.05}s;">
                <div style="display: flex; align-items: center; gap: 1rem;">
                    <div style="width: 44px; height: 44px; border-radius: 14px; background: ${iconBg}; color: ${iconCol}; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                        <i data-lucide="${iconName}" style="width: 22px; height: 22px;"></i>
                    </div>
                    <div style="flex: 1; min-width: 0;">
                        <div style="font-size: 1.05rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${subName}</div>
                        <div style="font-size: 0.75rem; color: var(--text-3); font-weight: 600;">Code: ${subCode}</div>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-size: 1.2rem; font-weight: 800; color: ${isPass ? 'var(--text-1)' : '#be123c'}; font-family: var(--font-head);">${obt}</div>
                        <div style="font-size: 0.7rem; color: var(--text-4);">out of ${max}</div>
                    </div>
                </div>
                
                <!-- Mini Progress Bar -->
                <div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.7rem; color: var(--text-4); margin-bottom: 4px; font-weight: 600;">
                        <span>Progress</span>
                        <span style="color: ${isPass ? '#059669' : '#e11d48'};">${Math.round(pct)}%</span>
                    </div>
                    <div style="width: 100%; height: 6px; background: #f1f5f9; border-radius: 10px; overflow: hidden;">
                        <div style="width: ${pct}%; height: 100%; background: ${isPass ? '#10b981' : '#f43f5e'}; border-radius: 10px;"></div>
                    </div>
                </div>
            </div>
        `;
    });

    listContainer.innerHTML = html;
    if (window.lucide) lucide.createIcons();
}

// --- FACULTY CONNECT LOGIC ---
let globalFacultyList = [];

async function openFacultyConnect() {
    // Show the view
    const viewFc = document.getElementById('view-faculty-connect');
    const viewHome = document.getElementById('view-home');
    if (viewFc && viewHome) {
        // Faculty Connect is a standalone view, not a bottom tab, so we toggle classes
        document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
        viewFc.classList.add('active');
    }
    
    await loadFacultyConnect();
}

let _loadFacultyPromise = null;
async function loadFacultyConnect(forceRefresh = false) {
    const listContainer = document.getElementById('faculty-list-container');
    const loading = document.getElementById('fc-loading');
    const statsTotal = document.getElementById('fc-stat-total');
    const statsSubj = document.getElementById('fc-stat-subjects');
    const statsCont = document.getElementById('fc-stat-contactable');
    
    if (!listContainer || typeof supabaseClient === 'undefined') return;

    const enrolId = window.globalEnrolmentId || (typeof currentEnrolmentId !== 'undefined' ? currentEnrolmentId : null);
    if (!enrolId) return;

    const fcCacheKey = `student_faculty_${enrolId}`;
    if (!forceRefresh) {
        try {
            const cachedStr = sessionStorage.getItem(fcCacheKey);
            if (cachedStr) {
                const parsed = JSON.parse(cachedStr);
                if (Date.now() - (parsed._ts || 0) < 5 * 60 * 1000 && parsed.data) {
                    globalFacultyList = parsed.data.list || [];
                    if (statsTotal) statsTotal.textContent = globalFacultyList.length;
                    if (statsSubj) statsSubj.textContent = parsed.data.subjectsCount || 0;
                    if (statsCont) statsCont.textContent = parsed.data.contactableCount || 0;
                    if (document.getElementById('fc-stats')) document.getElementById('fc-stats').style.display = 'grid';
                    if (document.getElementById('fc-search-wrap')) document.getElementById('fc-search-wrap').style.display = 'block';
                    renderFacultyList(globalFacultyList);
                    if (loading) loading.style.display = 'none';
                    return;
                }
            }
        } catch(e) {}
    }

    if (_loadFacultyPromise && !forceRefresh) {
        return _loadFacultyPromise;
    }

    listContainer.innerHTML = '';
    if (loading) loading.style.display = 'block';

    _loadFacultyPromise = (async () => {
    try {
        // 0. Get student's department - reuse in-memory if available
        let studentDepartmentId = window.currentDepartmentId;
        if (!studentDepartmentId) {
            const { data: enrolData, error: eErr } = await supabaseClient
                .from('student_enrolments')
                .select('department_id')
                .eq('id', enrolId)
                .single();
            studentDepartmentId = enrolData ? enrolData.department_id : null;
            if (studentDepartmentId) window.currentDepartmentId = studentDepartmentId;
        }

        // 1. Get subjects assigned to student - reuse in-memory context if available
        let subjectIds = [];
        if (window.__studentSubjects && window.__studentSubjects.length > 0) {
            subjectIds = window.__studentSubjects.map(a => a.subject_id || a.subjects?.id).filter(Boolean);
        } else {
            const { data: assignments, error: aErr } = await supabaseClient
                .from('student_subjects')
                .select('subject_id')
                .eq('student_enrolment_id', enrolId)
                .is('deleted_at', null);

            if (aErr) throw aErr;
            subjectIds = assignments ? assignments.map(a => a.subject_id) : [];
        }

        if (subjectIds.length === 0) {
            if (loading) loading.style.display = 'none';
            listContainer.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--text-muted);">No faculty found for your subjects.</div>';
            return;
        }

        // 2. Fetch teacher profiles via teacher_assignments
        const { data: teachers, error: tErr } = await supabaseClient
            .from('teacher_assignments')
            .select('profile_id, subjects(id, subject_name), profiles!teacher_assignments_profile_id_fkey(full_name, email, phone, profile_url)')
            .in('subject_id', subjectIds)
            .is('deleted_at', null);

        if (tErr) throw tErr;

        // Group by teacher profile_id
        const uniqueTeachers = {};
        let contactableCount = 0;
        let subjectsCount = new Set();
        
        if (teachers) {
            teachers.forEach(t => {
                if (t.subjects && t.subjects.id) subjectsCount.add(t.subjects.id);
                
                if (uniqueTeachers[t.profile_id]) {
                    if (t.subjects && !uniqueTeachers[t.profile_id].subjects.includes(t.subjects.subject_name)) {
                        uniqueTeachers[t.profile_id].subjects.push(t.subjects.subject_name);
                    }
                } else {
                    const hasContact = t.profiles?.email || t.profiles?.phone;
                    if (hasContact) contactableCount++;
                    
                    uniqueTeachers[t.profile_id] = {
                        id: t.profile_id,
                        name: t.profiles?.full_name || 'Faculty',
                        email: t.profiles?.email || '',
                        phone: t.profiles?.phone || '',
                        avatar: t.profiles?.profile_url || '',
                        subjects: t.subjects ? [t.subjects.subject_name] : []
                    };
                }
            });
        }

        // 3. Fetch HOD and Admin for the department
        if (studentDepartmentId) {
            const { data: deptStaff, error: dsErr } = await supabaseClient
                .from('department_assignments')
                .select(`
                    staff_admissions!inner (
                        profile_id,
                        role,
                        profiles!staff_admissions_profile_id_fkey (
                            full_name,
                            email,
                            phone,
                            profile_url
                        )
                    )
                `)
                .eq('department_id', studentDepartmentId)
                .in('staff_admissions.role', ['HOD', 'ADMIN'])
                .is('deleted_at', null);
            
            if (!dsErr && deptStaff) {
                deptStaff.forEach(d => {
                    const s = d.staff_admissions;
                    if (!s) return;
                    
                    const pid = s.profile_id;
                    if (!uniqueTeachers[pid]) {
                        const hasContact = s.profiles?.email || s.profiles?.phone;
                        if (hasContact) contactableCount++;
                        
                        uniqueTeachers[pid] = {
                            id: pid,
                            name: s.profiles?.full_name || 'Faculty',
                            email: s.profiles?.email || '',
                            phone: s.profiles?.phone || '',
                            avatar: s.profiles?.profile_url || '',
                            subjects: [s.role]
                        };
                    } else {
                        if (!uniqueTeachers[pid].subjects.includes(s.role)) {
                            uniqueTeachers[pid].subjects.push(s.role);
                        }
                    }
                });
            }
        }

        globalFacultyList = Object.values(uniqueTeachers);
        
        // Sort: HOD first, then ADMIN, then others
        globalFacultyList.sort((a, b) => {
            const getRank = (f) => {
                if (f.subjects.includes('HOD')) return 1;
                if (f.subjects.includes('ADMIN')) return 2;
                return 3;
            };
            return getRank(a) - getRank(b);
        });

        try {
            sessionStorage.setItem(fcCacheKey, JSON.stringify({
                _ts: Date.now(),
                data: {
                    list: globalFacultyList,
                    subjectsCount: subjectsCount.size,
                    contactableCount: contactableCount
                }
            }));
        } catch(e) {}

        if (statsTotal) statsTotal.textContent = globalFacultyList.length;
        if (statsSubj) statsSubj.textContent = subjectsCount.size;
        if (statsCont) statsCont.textContent = contactableCount;
        
        if (document.getElementById('fc-stats')) document.getElementById('fc-stats').style.display = 'grid';
        if (document.getElementById('fc-search-wrap')) document.getElementById('fc-search-wrap').style.display = 'block';

        renderFacultyList(globalFacultyList);
    } catch (e) {
        console.error("Error loading faculty connect:", e);
        listContainer.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--rose);">Failed to load faculty details.</div>';
    } finally {
        if (loading) loading.style.display = 'none';
        _loadFacultyPromise = null;
    }
    })();
    return _loadFacultyPromise;
}

function filterFaculty() {
    const searchInput = document.getElementById('fc-search');
    if (!searchInput) return;
    const query = searchInput.value.toLowerCase();
    
    const filtered = globalFacultyList.filter(f => {
        return f.name.toLowerCase().includes(query) || f.subjects.some(s => s.toLowerCase().includes(query));
    });
    
    renderFacultyList(filtered);
}

function renderFacultyList(facultyList) {
    const listContainer = document.getElementById('faculty-list-container');
    if (!listContainer) return;
    
    if (facultyList.length === 0) {
        listContainer.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--text-muted);">No faculty match your search.</div>';
        return;
    }

    let html = '';
    facultyList.forEach(f => {
        let title = 'Prof. ';
        if (f.name.startsWith('Mr') || f.name.startsWith('Mrs') || f.name.startsWith('Dr')) title = '';
        const displayName = title + f.name;
        
        const avatarHtml = f.avatar 
            ? `<img src="${f.avatar}" alt="Avatar" style="width: 100%; height: 100%; object-fit: cover;">`
            : `<span style="font-size: 1.2rem; font-weight: 800;">${f.name.charAt(0)}</span>`;

        const isHod = f.subjects.includes('HOD');
        const isAdmin = f.subjects.includes('ADMIN');
        
        let cardBg = 'white';
        let cardBorder = 'var(--border)';
        let avatarBg = 'linear-gradient(135deg, var(--violet-soft), #e9d5ff)';
        let avatarColor = 'var(--violet)';
        let subjectPillBg = 'var(--violet-soft)';
        let subjectPillBorder = 'rgba(139, 92, 246, 0.2)';
        let subjectPillColor = 'var(--violet)';
        let labelIcon = '';
        
        if (isHod) {
            cardBg = '#fffbeb';
            cardBorder = '#fde68a';
            avatarBg = 'linear-gradient(135deg, #fef3c7, #fde68a)';
            avatarColor = '#d97706';
            subjectPillBg = '#fef3c7';
            subjectPillBorder = 'rgba(217, 119, 6, 0.2)';
            subjectPillColor = '#d97706';
            labelIcon = '<i data-lucide="crown" style="width: 12px; height: 12px; margin-right: 4px;"></i>';
        } else if (isAdmin) {
            cardBg = '#f0f9ff';
            cardBorder = '#bae6fd';
            avatarBg = 'linear-gradient(135deg, #e0f2fe, #bae6fd)';
            avatarColor = '#0284c7';
            subjectPillBg = '#e0f2fe';
            subjectPillBorder = 'rgba(2, 132, 199, 0.2)';
            subjectPillColor = '#0284c7';
            labelIcon = '<i data-lucide="shield" style="width: 12px; height: 12px; margin-right: 4px;"></i>';
        }

        html += `
            <div style="background: ${cardBg}; border-radius: 16px; padding: 1.25rem; border: 1px solid ${cardBorder}; box-shadow: 0 2px 10px rgba(0,0,0,0.02); display: flex; flex-direction: column; gap: 1rem; transition: transform 0.2s;"
                onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 8px 20px rgba(0,0,0,0.05)'"
                onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 10px rgba(0,0,0,0.02)'">
                
                <div style="display: flex; gap: 1rem; align-items: center;">
                    <div style="width: 50px; height: 50px; border-radius: 50%; background: ${avatarBg}; color: ${avatarColor}; display: flex; align-items: center; justify-content: center; flex-shrink: 0; overflow: hidden; border: 2px solid white; box-shadow: 0 4px 10px ${subjectPillBorder};">
                        ${avatarHtml}
                    </div>
                    <div style="flex: 1; min-width: 0;">
                        <h3 style="margin: 0 0 4px 0; font-size: 1.05rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${displayName}</h3>
                        <div style="font-size: 0.75rem; font-weight: 600; color: ${subjectPillColor}; display: flex; flex-wrap: wrap; gap: 4px; align-items: center;">
                            ${f.subjects.map(s => {
                                const showIcon = (s === 'HOD' || s === 'ADMIN') ? labelIcon : '';
                                return `<span style="background: ${subjectPillBg}; padding: 2px 8px; border-radius: 12px; border: 1px solid ${subjectPillBorder}; display: inline-flex; align-items: center;">${showIcon}${s}</span>`;
                            }).join('')}
                        </div>
                    </div>
                </div>
                
                <div style="display: flex; gap: 0.5rem;">
                    <a ${f.phone ? `href="https://wa.me/${String(f.phone).replace(/\\D/g, '')}" target="_blank"` : ''} style="flex: 1; padding: 0.6rem 0; border-radius: 12px; background: ${f.phone ? '#f0fdf4' : '#f1f5f9'}; border: 1px solid ${f.phone ? '#bbf7d0' : 'var(--border)'}; color: ${f.phone ? '#16a34a' : 'var(--text-muted)'}; display: flex; align-items: center; justify-content: center; gap: 6px; text-decoration: none; font-size: 0.8rem; font-weight: 700; cursor: ${f.phone ? 'pointer' : 'not-allowed'}; pointer-events: ${f.phone ? 'auto' : 'none'}; transition: all 0.2s;" onmouseover="this.style.background='white'; this.style.boxShadow='0 2px 8px rgba(22, 163, 74, 0.15)';" onmouseout="this.style.background='${f.phone ? '#f0fdf4' : '#f1f5f9'}'; this.style.boxShadow='none';">
                        <i data-lucide="message-circle" style="width: 16px; height: 16px;"></i> WhatsApp
                    </a>
                    <a ${f.phone ? `href="tel:${f.phone}"` : ''} style="flex: 1; padding: 0.6rem 0; border-radius: 12px; background: ${f.phone ? '#f8fafc' : '#f1f5f9'}; border: 1px solid var(--border); color: ${f.phone ? 'var(--text-2)' : 'var(--text-muted)'}; display: flex; align-items: center; justify-content: center; gap: 6px; text-decoration: none; font-size: 0.8rem; font-weight: 700; cursor: ${f.phone ? 'pointer' : 'not-allowed'}; pointer-events: ${f.phone ? 'auto' : 'none'}; transition: all 0.2s;" onmouseover="this.style.background='white'; this.style.color='var(--emerald)'; this.style.boxShadow='0 2px 8px rgba(0, 0, 0, 0.05)';" onmouseout="this.style.background='${f.phone ? '#f8fafc' : '#f1f5f9'}'; this.style.color='${f.phone ? 'var(--text-2)' : 'var(--text-muted)'}'; this.style.boxShadow='none';">
                        <i data-lucide="phone" style="width: 16px; height: 16px;"></i> Call
                    </a>
                </div>
            </div>
        `;
    });

    listContainer.innerHTML = html;
    if (window.lucide) lucide.createIcons();
}

// --- AI ASSISTANT LOGIC ---

function toggleAIChat() {
    const chatWindow = document.getElementById('ai-chat-window');
    const fabBtn = document.getElementById('ai-fab-btn');
    if (!chatWindow) return;

    chatWindow.classList.toggle('active');
    
    // Manage FAB visibility
    if (chatWindow.classList.contains('active')) {
        if (fabBtn) fabBtn.style.transform = 'scale(0)';
        setTimeout(() => {
            const input = document.getElementById('ai-input-field');
            if (input) input.focus();
        }, 300);
    } else {
        if (fabBtn) fabBtn.style.transform = 'scale(1)';
    }
}

async function sendAIMessage() {
    const input = document.getElementById('ai-input-field');
    const container = document.getElementById('ai-messages-container');
    if (!input || !container) return;

    const messageText = input.value.trim();
    if (!messageText) return;

    // 1. Add User Message to UI
    input.value = '';
    input.style.height = '';
    
    const userMsg = document.createElement('div');
    userMsg.className = 'ai-message user';
    userMsg.textContent = messageText;
    container.appendChild(userMsg);
    
    // Scroll to bottom
    container.scrollTop = container.scrollHeight;

    // 2. Add Loading Indicator for AI
    const loadingMsg = document.createElement('div');
    loadingMsg.className = 'ai-message bot';
    loadingMsg.innerHTML = '<i data-lucide="loader-2" class="spin" style="width: 14px; height: 14px;"></i> Thinking...';
    container.appendChild(loadingMsg);
    if (window.lucide) lucide.createIcons();
    container.scrollTop = container.scrollHeight;

    let response = "";

    try {
        if (typeof supabaseClient === 'undefined') throw new Error("Supabase not initialized");
        
        // Attempt Real API Integration calling a Supabase Edge Function ('chat_with_ai')
        const aiPromise = supabaseClient.functions.invoke('chat_with_ai', {
            body: {
                query: messageText,
                studentId: window.globalEnrolmentId || (typeof currentEnrolmentId !== 'undefined' ? currentEnrolmentId : null),
                instituteId: window.globalInstituteId || null
            }
        });

        // 5-second timeout for responsive mobile performance
        const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("AI timeout")), 5000));
        const { data, error } = await Promise.race([aiPromise, timeoutPromise]);

        if (error || !data || (!data.reply && !data.answer)) {
            throw new Error(error?.message || "No AI reply payload");
        }

        response = data.reply || data.answer;

    } catch (e) {
        // Resilient Fallback: Seamlessly query local student stats and academic rules
        console.warn("AI Edge Function unavailable, falling back to local assistant:", e.message);
        response = await generateLocalAIResponse(messageText);
    } finally {
        if (container.contains(loadingMsg)) container.removeChild(loadingMsg);
    }

    const aiMsg = document.createElement('div');
    aiMsg.className = 'ai-message bot';
    aiMsg.innerHTML = (response || "I am here to assist with your academic progress and course questions.").replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
    container.appendChild(aiMsg);
    if (window.lucide) lucide.createIcons();
    
    container.scrollTop = container.scrollHeight;
}

// --- VIDEO LIBRARY LOGIC ---
let globalVideosList = [];

function openVideos(e) {
    if (e && e.preventDefault) e.preventDefault();
    const curTab = document.querySelector('.view-section.active')?.id?.replace('view-', '') || 'hub';
    window.__overlaySourceTab = curTab;
    const view = document.getElementById('view-videos');
    if (view) {
        view.style.display = 'block';
        document.body.style.overflow = 'hidden';
    }
    loadVideos();
}

function closeVideos(e) {
    if (e) {
        if (e.preventDefault) e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
    }
    const view = document.getElementById('view-videos');
    if (view) view.style.display = 'none';
    document.body.style.overflow = '';
    if (typeof window.switchTab === 'function') {
        window.switchTab(window.__overlaySourceTab || 'hub');
    }
    if (typeof window.guardAgainstGhostClick === 'function') window.guardAgainstGhostClick();
}

let activeSubjectNameForVideos = 'all';
let currentVideosSearchQuery = '';

window.filterVideosBySearch = function(query) {
    currentVideosSearchQuery = query.toLowerCase();
    filterVideos(activeSubjectNameForVideos);
};

// Simple hash function for fake duration
function hashCode(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; 
    }
    return Math.abs(hash);
}

let _loadVideosPromise = null;
async function loadVideos(forceRefresh = false) {
    const listContainer = document.getElementById('videos-list-container');
    const badge = document.getElementById('videos-count-badge');
    const chipsContainer = document.getElementById('videos-chips');
    
    if (!listContainer || typeof supabaseClient === 'undefined') return;

    const enrolId = window.globalEnrolmentId || (typeof currentEnrolmentId !== 'undefined' ? currentEnrolmentId : null);
    if (!enrolId) return;

    const vCacheKey = `student_videos_${enrolId}`;
    const now = Date.now();
    if (!forceRefresh) {
        try {
            const cachedStr = sessionStorage.getItem(vCacheKey);
            if (cachedStr) {
                const parsed = JSON.parse(cachedStr);
                if (now - (parsed._ts || 0) < 5 * 60 * 1000 && parsed.data) {
                    globalVideosList = parsed.data;
                    if (badge) {
                        badge.style.display = 'block';
                        badge.textContent = globalVideosList.length + ' Videos';
                    }
                    renderVideosChipsUI(chipsContainer, globalVideosList);
                    renderVideosList(globalVideosList);
                    return;
                }
            }
        } catch(e) {}
    }

    const cache = window.__studentCache;
    if (!forceRefresh && cache && cache.videos && (now - (cache.videosTime || 0) < cache.ttl)) {
        globalVideosList = cache.videos;
        if (badge) {
            badge.style.display = 'block';
            badge.textContent = globalVideosList.length + ' Videos';
        }
        renderVideosChipsUI(chipsContainer, globalVideosList);
        renderVideosList(globalVideosList);
        return;
    }

    if (_loadVideosPromise && !forceRefresh) {
        return _loadVideosPromise;
    }

    listContainer.innerHTML = '<div style="text-align: center; padding: 3rem 1rem; color: var(--text-4); font-size: 0.85rem;"><i data-lucide="loader-2" class="spin" style="margin-bottom:10px; display:block; color:var(--pink);"></i> Loading videos...</div>';
    if (window.lucide) lucide.createIcons();

    _loadVideosPromise = (async () => {
    try {
        // 1. Get subjects assigned to student - reuse in-memory context if available
        let subjectIds = [];
        if (window.__studentSubjects && window.__studentSubjects.length > 0) {
            subjectIds = window.__studentSubjects.map(a => a.subject_id || a.subjects?.id).filter(Boolean);
        } else {
            const { data: assignments, error: aErr } = await supabaseClient
                .from('student_subjects')
                .select('subject_id')
                .eq('student_enrolment_id', enrolId)
                .is('deleted_at', null);

            if (aErr) throw aErr;
            subjectIds = assignments ? assignments.map(a => a.subject_id) : [];
        }

        if (subjectIds.length === 0) {
            listContainer.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--text-muted);">No videos available for your subjects.</div>';
            return;
        }

        // 2. Fetch videos
        const { data: videos, error: vErr } = await supabaseClient
            .from('lecture_videos')
            .select('id, video_title, video_url, is_exam_important, created_at, subjects(id, subject_name), profiles!lecture_videos_author_id_fkey(full_name)')
            .in('subject_id', subjectIds)
            .is('deleted_at', null);

        if (vErr) throw vErr;

        globalVideosList = videos || [];
        
        try {
            sessionStorage.setItem(vCacheKey, JSON.stringify({ _ts: Date.now(), data: globalVideosList }));
        } catch(e) {}

        if (window.__studentCache) {
            window.__studentCache.videos = globalVideosList;
            window.__studentCache.videosTime = Date.now();
        }

        if (badge) {
            badge.style.display = 'block';
            badge.textContent = globalVideosList.length + ' Videos';
        }

        renderVideosChipsUI(chipsContainer, globalVideosList);
        renderVideosList(globalVideosList);
    } catch (e) {
        console.error("Error loading videos:", e);
        listContainer.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--rose);">Failed to load video library.</div>';
    } finally {
        _loadVideosPromise = null;
    }
    })();
    return _loadVideosPromise;
}

function renderVideosChipsUI(chipsContainer, videosList) {
    if (!chipsContainer) return;
    const uniqueSubjects = new Set();
    videosList.forEach(v => {
        if (v.subjects && v.subjects.subject_name) {
            uniqueSubjects.add(v.subjects.subject_name);
        }
    });

    if (uniqueSubjects.size > 0) {
        let chipsHtml = `<button onclick="filterVideos('all')" class="vid-chip active" style="padding: 6px 14px; border-radius: 20px; border: 1.5px solid var(--pink); background: var(--pink-soft); color: var(--pink); font-size: 0.75rem; font-weight: 800; font-family: var(--font-head); cursor: pointer; white-space: nowrap; transition: all 0.2s;">All Subjects</button>`;
        uniqueSubjects.forEach(sub => {
            chipsHtml += `<button onclick="filterVideos('${sub}')" class="vid-chip" style="padding: 6px 14px; border-radius: 20px; border: 1px solid var(--border); background: white; color: var(--text-3); font-size: 0.75rem; font-weight: 700; font-family: var(--font-head); cursor: pointer; white-space: nowrap; transition: all 0.2s;">${sub}</button>`;
        });
        chipsContainer.innerHTML = chipsHtml;
        chipsContainer.style.display = 'flex';
        chipsContainer.style.gap = '10px';
        chipsContainer.style.overflowX = 'auto';
        chipsContainer.style.paddingBottom = '8px';
        chipsContainer.style.scrollbarWidth = 'none';
    }
}

function filterVideos(subjectName) {
    activeSubjectNameForVideos = subjectName;
    document.querySelectorAll('.vid-chip').forEach(btn => {
        if ((subjectName === 'all' && btn.textContent === 'All Subjects') || btn.textContent === subjectName) {
            btn.style.border = '1.5px solid var(--pink)';
            btn.style.background = 'var(--pink-soft)';
            btn.style.color = 'var(--pink)';
            btn.style.fontWeight = '800';
            btn.style.boxShadow = '0 4px 12px rgba(219, 39, 119, 0.15)';
        } else {
            btn.style.border = '1px solid var(--border)';
            btn.style.background = 'white';
            btn.style.color = 'var(--text-3)';
            btn.style.fontWeight = '700';
            btn.style.boxShadow = 'none';
        }
    });

    let filtered = globalVideosList;
    if (subjectName !== 'all') {
        filtered = filtered.filter(v => v.subjects && v.subjects.subject_name === subjectName);
    }
    renderVideosList(filtered);
}

function renderVideosList(videos) {
    const listContainer = document.getElementById('videos-list-container');
    const summaryContainer = document.getElementById('videos-summary');
    if (!listContainer) return;
    
    // 1. Build Recently Added Carousel
    if (globalVideosList.length > 0) {
        const recentVids = [...globalVideosList].sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0,3);
        if (summaryContainer) {
            summaryContainer.style.display = 'block';
            
            let carouselHtml = `
                <div style="font-size: 0.85rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head); margin-bottom: 0.75rem;">Recently Added</div>
                <div style="display: flex; gap: 0.6rem; overflow-x: auto; padding-bottom: 0.8rem; scrollbar-width: none; -ms-overflow-style: none;">
            `;
            
            recentVids.forEach(v => {
                const subjName = v.subjects?.subject_name || 'General';
                let thumbUrl = 'https://images.unsplash.com/photo-1616499370260-485b3e5ed653?w=500&q=80';
                const ytMatch = v.video_url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/);
                if (ytMatch && ytMatch[1]) thumbUrl = `https://img.youtube.com/vi/${ytMatch[1]}/maxresdefault.jpg`;

                // Fake progress bar logic based on string hash for persistency per video
                const hash = hashCode(v.video_title);
                const hasProgress = hash % 3 === 0;
                const progressPct = hasProgress ? (hash % 80) + 10 : 0;
                const duration = `${(hash % 45) + 5}:${(hash % 50).toString().padStart(2, '0')}`;

                carouselHtml += `
                    <div onclick="playVideo('${v.video_url}', '${v.video_title.replace(/'/g, "\\'")}')" style="flex: 0 0 200px; background: linear-gradient(145deg, #db2777, #9d174d); border-radius: 14px; text-decoration: none; border: 1px solid rgba(255,255,255,0.2); box-shadow: 0 8px 20px rgba(219, 39, 119, 0.25); display: flex; flex-direction: column; overflow: hidden; transition: transform 0.2s, box-shadow 0.2s; cursor: pointer;"
                       onmouseover="this.style.transform='translateY(-3px)'; this.style.boxShadow='0 12px 24px rgba(219, 39, 119, 0.4)';"
                       onmouseout="this.style.transform='none'; this.style.boxShadow='0 8px 20px rgba(219, 39, 119, 0.25)';">
                        <div style="position: relative; height: 90px; background: #e2e8f0;">
                            <img src="${thumbUrl}" style="width:100%; height:100%; object-fit:cover;" />
                            
                            <!-- Badges -->
                            <div style="position:absolute; top:8px; left:8px; font-size: 0.55rem; font-weight: 800; color: #fff; background: rgba(219, 39, 119, 0.8); padding: 3px 6px; border-radius: 6px; text-transform: uppercase; letter-spacing: 0.05em; backdrop-filter: blur(4px);">${subjName}</div>
                            <div style="position:absolute; bottom:8px; right:8px; font-size: 0.55rem; font-weight: 800; color: #fff; background: rgba(0, 0, 0, 0.75); padding: 2px 5px; border-radius: 4px; letter-spacing: 0.05em;">${duration}</div>
                            <div style="position:absolute; top:8px; right:8px; font-size: 0.55rem; font-weight: 800; color: #fff; background: #ef4444; padding: 2px 5px; border-radius: 4px; animation: pulse 2s infinite;">NEW</div>
                            
                            <div style="position:absolute; inset:0; background: rgba(0,0,0,0.3); display:flex; align-items:center; justify-content:center;">
                                <div style="width:32px; height:32px; border-radius:50%; background:rgba(255,255,255,0.25); border:1px solid rgba(255,255,255,0.5); display:flex; align-items:center; justify-content:center; color:white;"><i data-lucide="play" style="width:14px; height:14px; margin-left:2px;"></i></div>
                            </div>
                            
                            <!-- Progress Bar -->
                            ${hasProgress ? `
                            <div style="position: absolute; bottom: 0; left: 0; right: 0; height: 4px; background: rgba(255,255,255,0.3);">
                                <div style="height: 100%; width: ${progressPct}%; background: #ef4444;"></div>
                            </div>
                            ` : ''}
                        </div>
                        <div style="padding: 0.6rem 0.75rem; flex:1; display:flex; flex-direction:column;">
                            <div style="font-size: 0.85rem; font-weight: 800; color: white; line-height: 1.2; font-family: var(--font-head); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin-bottom: auto;">${v.video_title}</div>
                        </div>
                    </div>
                `;
            });
            carouselHtml += `</div>`;
            summaryContainer.innerHTML = carouselHtml;
        }
    }

    // 2. Apply search filter
    if (currentVideosSearchQuery) {
        videos = videos.filter(v => (v.video_title || '').toLowerCase().includes(currentVideosSearchQuery) || (v.subjects?.subject_name || '').toLowerCase().includes(currentVideosSearchQuery));
    }

    // 3. Render Search Bar
    let html = `
        <div style="position: relative; margin-bottom: 1.5rem;">
            <i data-lucide="search" style="position: absolute; left: 1.1rem; top: 50%; transform: translateY(-50%); color: var(--text-4); width: 20px; height: 20px;"></i>
            <input type="text" placeholder="Search videos in ${activeSubjectNameForVideos === 'all' ? 'All Subjects' : activeSubjectNameForVideos}..." oninput="filterVideosBySearch(this.value)" value="${currentVideosSearchQuery}"
                style="width: 100%; box-sizing: border-box; padding: 1rem 1rem 1rem 3.2rem; border-radius: 16px; border: 2px solid var(--border); background: white; font-family: inherit; font-size: 0.95rem; font-weight: 700; color: var(--text-1); outline: none; transition: all 0.2s; box-shadow: 0 4px 12px rgba(0,0,0,0.02);"
                onfocus="this.style.borderColor='var(--pink)'; this.style.boxShadow='0 4px 15px rgba(219, 39, 119, 0.15)';"
                onblur="this.style.borderColor='var(--border)'; this.style.boxShadow='0 4px 12px rgba(0,0,0,0.02)';">
        </div>
    `;

    if (videos.length === 0) {
        html += `
            <div style="text-align: center; padding: 4rem 1rem;">
                <div style="width: 72px; height: 72px; border-radius: 24px; background: var(--surface-3); display: flex; align-items: center; justify-content: center; margin: 0 auto 1.25rem; color: var(--text-4); box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);">
                    <i data-lucide="search-x" style="width: 32px; height: 32px;"></i>
                </div>
                <div style="font-weight: 800; font-size: 1.1rem; color: var(--text-2); font-family: var(--font-head); margin-bottom: 0.4rem;">No Videos Found</div>
                <div style="font-size: 0.9rem; color: var(--text-4);">Try adjusting your search query or subject.</div>
            </div>
        `;
        listContainer.innerHTML = html;
        lucide.createIcons();
        return;
    }

    // 4. Group by Subject
    const grouped = {};
    videos.forEach(v => {
        const sub = v.subjects?.subject_name || 'General Videos';
        if (!grouped[sub]) grouped[sub] = [];
        grouped[sub].push(v);
    });

    Object.entries(grouped).forEach(([subjectName, subjVideos]) => {
        html += `
            <div style="margin-bottom: 2rem;">
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 1rem; padding-left: 4px;">
                    <div style="width: 6px; height: 18px; background: var(--pink); border-radius: 4px;"></div>
                    <div style="font-size: 0.9rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; color: var(--text-2); font-family: var(--font-head);">${subjectName}</div>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.2rem;">
        `;
        
        subjVideos.forEach(v => {
            const author = v.profiles?.full_name || 'Faculty';
            const dateStr = v.created_at ? new Date(v.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
            
            let thumbUrl = 'https://images.unsplash.com/photo-1616499370260-485b3e5ed653?w=500&q=80';
            const ytMatch = v.video_url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/);
            if (ytMatch && ytMatch[1]) {
                thumbUrl = `https://img.youtube.com/vi/${ytMatch[1]}/maxresdefault.jpg`;
            }

            const hash = hashCode(v.video_title);
            const hasProgress = hash % 2 === 0;
            const progressPct = hasProgress ? (hash % 90) + 5 : 0;
            const duration = `${(hash % 50) + 2}:${(hash % 59).toString().padStart(2, '0')}`;

            const isNew = Date.now() - new Date(v.created_at).getTime() < 14 * 24 * 60 * 60 * 1000; // within 14 days

            // Deep Rose/Pink Premium Video Card
            html += `
                <div style="background: linear-gradient(145deg, #be185d, #831843); border-radius: 16px; overflow: hidden; border: 1px solid rgba(255,255,255,0.2); box-shadow: 0 6px 16px rgba(219, 39, 119, 0.2); transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1); display: flex; flex-direction: column;"
                    onmouseover="this.style.transform='translateY(-4px)'; this.style.boxShadow='0 12px 25px rgba(219, 39, 119, 0.4)'; this.style.borderColor='rgba(255,255,255,0.4)';"
                    onmouseout="this.style.transform='none'; this.style.boxShadow='0 6px 16px rgba(219, 39, 119, 0.2)'; this.style.borderColor='rgba(255,255,255,0.2)';">
                    
                    <div style="position: relative; aspect-ratio: 16/9; background: #000; cursor: pointer;" onclick="playVideo('${v.video_url}', '${v.video_title.replace(/'/g, "\\'")}')">
                        <img src="${thumbUrl}" alt="Thumbnail" style="width: 100%; height: 100%; object-fit: cover;" />
                        
                        <!-- Play Button Overlay -->
                        <div style="position: absolute; inset: 0; background: rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center;">
                            <div style="width: 44px; height: 44px; border-radius: 50%; background: rgba(255,255,255,0.25); border: 1px solid rgba(255,255,255,0.5); display: flex; align-items: center; justify-content: center; color: white;">
                                <i data-lucide="play" style="width: 20px; height: 20px; margin-left: 3px;"></i>
                            </div>
                        </div>

                        <!-- Duration Badge -->
                        <div style="position: absolute; bottom: 8px; right: 8px; font-size: 0.65rem; font-weight: 800; color: #fff; background: rgba(0, 0, 0, 0.75); padding: 3px 6px; border-radius: 4px; letter-spacing: 0.05em;">${duration}</div>

                        ${isNew ? `
                        <div style="position: absolute; top: 8px; right: 8px; font-size: 0.6rem; font-weight: 800; color: #fff; background: #ef4444; padding: 2px 6px; border-radius: 4px; animation: pulse 2s infinite;">NEW</div>
                        ` : ''}

                        <!-- Progress Bar -->
                        ${hasProgress ? `
                        <div style="position: absolute; bottom: 0; left: 0; right: 0; height: 4px; background: rgba(255,255,255,0.3);">
                            <div style="height: 100%; width: ${progressPct}%; background: #ef4444;"></div>
                        </div>
                        ` : ''}
                    </div>

                    <div style="padding: 1rem; display: flex; flex-direction: column; flex: 1;">
                        <h4 style="margin: 0 0 6px 0; font-size: 0.95rem; font-weight: 800; color: white; font-family: var(--font-head); line-height: 1.3;">${v.video_title}</h4>
                        <div style="display: flex; align-items: center; justify-content: space-between; margin-top: auto; padding-top: 8px; font-size: 0.75rem; color: rgba(255,255,255,0.8);">
                            <span>${author}</span>
                            <span>${dateStr}</span>
                        </div>
                    </div>
                </div>
            `;
        });

        html += `
                </div>
            </div>
        `;
    });

    listContainer.innerHTML = html;
    if (window.lucide) lucide.createIcons();
}

function playVideo(videoUrl, title) {
    const modal = document.getElementById('video-player-modal');
    const iframeCont = document.getElementById('video-iframe-container');
    const titleEl = document.getElementById('video-player-title');
    
    if (!modal || !iframeCont) return;

    if (titleEl) titleEl.textContent = title || 'Video Lecture';

    let embedUrl = videoUrl;
    const ytMatch = videoUrl.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/);
    if (ytMatch && ytMatch[1]) {
        embedUrl = `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=1&rel=0`;
        iframeCont.innerHTML = `<iframe src="${embedUrl}" style="width: 100%; height: 100%; border: none;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    } else {
        iframeCont.innerHTML = `<video src="${embedUrl}" controls autoplay style="width: 100%; height: 100%; object-fit: contain;"></video>`;
    }

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    if (window.lucide) lucide.createIcons();
}

function closeVideoPlayer() {
    const modal = document.getElementById('video-player-modal');
    const iframeCont = document.getElementById('video-iframe-container');
    if (iframeCont) iframeCont.innerHTML = '';
    if (modal) modal.style.display = 'none';
    document.body.style.overflow = '';
}

window.openVideos = openVideos;
window.closeVideos = closeVideos;
window.playVideo = playVideo;
window.closeVideoPlayer = closeVideoPlayer;
window.loadVideos = loadVideos;
