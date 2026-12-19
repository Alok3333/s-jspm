(function () {
            const SUPABASE_URL = 'https://nlaubmgnlzzrieybrkak.supabase.co';
            const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5sYXVibWdubHp6cmlleWJya2FrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMjg4NjQsImV4cCI6MjA5OTcwNDg2NH0.rPHyUX403TnEvnJ0BiFd2cC97yMnnlr9GAgcdUbsRCE';
            let supabase, currentUser, currentProfile, currentSession, currentRole, currentInstituteId, currentDepartmentIds = [];

            const RANK_MAP = {
                SUPERADMIN: 1, TRUSTEE: 2, PRINCIPAL: 3, DEAN: 3, VICE_PRINCIPAL: 4,
                ADMIN: 5, HOD: 5, STAFF_MANAGER: 6,
                TEACHER: 7, ACCOUNTANT: 7, CASHIER: 7, LIBRARY_MANAGER: 7,
                LIBRARY_CLERK: 8, STUDENT: 9
            };

            const cache = { institutes: [], academicYears: [], departments: [], classes: [], semesters: [], subjects: [], batches: [] };

            document.addEventListener('DOMContentLoaded', () => {
                // icons: Font Awesome loaded via <link>
                waitForLib(initApp);
            });

            function waitForLib(cb) {
                if (window.supabase) {
                    try {
                        if (!localStorage.getItem('onecollege_auth_token') && localStorage.getItem('jspmapp_auth_token')) {
                            localStorage.setItem('onecollege_auth_token', localStorage.getItem('jspmapp_auth_token'));
                        }
                    } catch(e) {}
                    supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
                        auth: {
                            storageKey: 'onecollege_auth_token',
                            autoRefreshToken: true,
                            persistSession: true,
                        }
                    });

                    // Note: Global error logging is centralized in logger.js with rate limiting & deduplication

                    cb();
                } else {
                    setTimeout(() => waitForLib(cb), 50);
                }
            }

            function toggleMobileSidebar(open) {
                const sidebar = document.querySelector('.sidebar');
                const backdrop = document.getElementById('sidebar-backdrop');
                if (!sidebar) return;

                if (open === undefined) {
                    sidebar.classList.toggle('mobile-open');
                } else if (open) {
                    sidebar.classList.add('mobile-open');
                } else {
                    sidebar.classList.remove('mobile-open');
                }

                if (backdrop) {
                    if (sidebar.classList.contains('mobile-open')) {
                        backdrop.classList.add('active');
                    } else {
                        backdrop.classList.remove('active');
                    }
                }
            }

            async function initApp() {
                supabase.auth.onAuthStateChange((event, session) => {
                    if (session) {
                        currentSession = session;
                    } else if (event === 'SIGNED_OUT') {
                        showLogin();
                    }
                });
                const { data: { session } } = await supabase.auth.getSession();
                if (session) { 
                    try {
                        await handleLoggedIn(session); 
                    } catch(e) {
                        console.warn('Session load warning:', e);
                        document.getElementById('login-overlay')?.classList.add('hidden');
                        document.getElementById('app-container')?.classList.add('visible');
                    }
                } else { 
                    showLogin(); 
                }

                document.getElementById('login-form').addEventListener('submit', login);
                document.getElementById('sidebar-logout')?.addEventListener('click', logout);
                document.getElementById('header-logout-btn')?.addEventListener('click', logout);

                // Mobile Sidebar Controls
                document.getElementById('mobile-menu-btn')?.addEventListener('click', () => toggleMobileSidebar(true));
                document.getElementById('sidebar-close-btn')?.addEventListener('click', () => toggleMobileSidebar(false));
                document.getElementById('sidebar-backdrop')?.addEventListener('click', () => toggleMobileSidebar(false));

                document.querySelectorAll('#sidebar-nav .nav-item').forEach(el => {
                    el.addEventListener('click', (e) => {
                        showView(e.currentTarget.dataset.view);
                        if (window.innerWidth <= 992) {
                            toggleMobileSidebar(false);
                        }
                    });
                });

                initAdmissionsModule();
                initDepartmentAssignmentsModule();
                initTeacherAssignmentsModule();
                initStudentEnrolmentsModule();
                initBulkAdmissionsModule();
                initBulkTeacherAdmissionsModule();
                initBulkEnrolmentsModule();
            }

            function showToast(message, type = 'success') {
                const toast = document.createElement('div');
                toast.className = `toast ${type}`;
                toast.style.position = 'fixed';
                toast.style.bottom = '20px';
                toast.style.right = '20px';
                toast.style.zIndex = '9999';

                let icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation';
                toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;

                document.body.appendChild(toast);


                setTimeout(() => {
                    if (toast.parentElement) toast.remove();
                }, 4300);
            }
            window.showToast = showToast;

            const EMAIL_VALIDATION_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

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
                        localStorage.setItem('college_saved_accounts', JSON.stringify(cleaned));
                        localStorage.setItem('exams_saved_accounts', JSON.stringify(cleaned));
                    } catch(e) {}
                }
                return cleaned;
            }

            function getSavedAccounts() {
                try {
                    const raw = localStorage.getItem('college_saved_accounts') || localStorage.getItem('exams_saved_accounts');
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (Array.isArray(parsed) && parsed.length > 0) return sanitizeAccounts(parsed);
                    }
                    const legacy = localStorage.getItem('exams_saved_login');
                    if (legacy) {
                        const p = JSON.parse(legacy);
                        if (p && p.email) {
                            const migrated = [{
                                email: p.email,
                                password: p.password || '',
                                name: p.email.split('@')[0],
                                role: 'Admin',
                                lastUsed: Date.now()
                            }];
                            localStorage.setItem('college_saved_accounts', JSON.stringify(migrated));
                            localStorage.setItem('exams_saved_accounts', JSON.stringify(migrated));
                            return sanitizeAccounts(migrated);
                        }
                    }
                } catch (e) {}
                return [];
            }

            function saveAccount(email, password, name, role) {
                if (!email) return;
                const cleanEmail = email.trim().toLowerCase();
                // Never save invalid, partial, or malformed email addresses
                if (!EMAIL_VALIDATION_REGEX.test(cleanEmail)) return;
                try {
                    let accounts = getSavedAccounts();
                    const existingIdx = accounts.findIndex(a => a.email.toLowerCase() === email.toLowerCase());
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
                    } else {
                        accounts.unshift(accountData);
                    }
                    if (accounts.length > 6) accounts = accounts.slice(0, 6);
                    localStorage.setItem('college_saved_accounts', JSON.stringify(accounts));
                    localStorage.setItem('exams_saved_accounts', JSON.stringify(accounts));
                    localStorage.setItem('exams_saved_login', JSON.stringify({ email: accountData.email, password: accountData.password }));
                } catch (e) {}
            }

            function updateSavedAccountProfile(email, name, role) {
                if (!email) return;
                try {
                    let accounts = getSavedAccounts();
                    const idx = accounts.findIndex(a => a.email.toLowerCase() === email.toLowerCase());
                    if (idx !== -1) {
                        if (name) {
                            accounts[idx].name = name;
                            accounts[idx].displayName = name;
                        }
                        if (role) accounts[idx].role = role;
                        localStorage.setItem('college_saved_accounts', JSON.stringify(accounts));
                        localStorage.setItem('exams_saved_accounts', JSON.stringify(accounts));
                        renderSavedAccounts();
                    } else {
                        saveAccount(email, '', name, role);
                    }
                } catch (e) {}
            }
            window.updateSavedAccountProfile = updateSavedAccountProfile;

            function removeSavedAccount(e, email) {
                if (e) e.stopPropagation();
                try {
                    let accounts = getSavedAccounts().filter(a => a.email.toLowerCase() !== email.toLowerCase());
                    localStorage.setItem('college_saved_accounts', JSON.stringify(accounts));
                    localStorage.setItem('exams_saved_accounts', JSON.stringify(accounts));
                    
                    const emailEl = document.getElementById('login-email');
                    if (emailEl && emailEl.value.toLowerCase() === email.toLowerCase()) {
                        if (accounts.length > 0) {
                            selectSavedAccount(accounts[0].email);
                        } else {
                            addNewAccountMode();
                            localStorage.removeItem('exams_saved_login');
                        }
                    }
                    renderSavedAccounts();
                } catch (err) {}
            }
            window.removeSavedAccount = removeSavedAccount;

            function selectSavedAccount(email) {
                const accounts = getSavedAccounts();
                const account = accounts.find(a => a.email.toLowerCase() === email.toLowerCase());
                if (!account) return;

                const emailEl = document.getElementById('login-email');
                const pwdEl = document.getElementById('login-password');
                const btn = document.getElementById('login-btn');
                if (emailEl) emailEl.value = account.email;
                if (pwdEl) pwdEl.value = account.password || '';

                if (btn) {
                    const displayName = account.name || account.email.split('@')[0];
                    btn.innerHTML = `Sign In as ${displayName} <i class="fa-solid fa-arrow-right" style="font-size:16px;"></i>`;
                }

                document.querySelectorAll('.saved-account-card').forEach(card => {
                    card.classList.toggle('active', (card.dataset.email || '').toLowerCase() === email.toLowerCase());
                });
            }
            window.selectSavedAccount = selectSavedAccount;

            async function selectAndLoginSavedAccount(email) {
                selectSavedAccount(email);
                const accounts = getSavedAccounts();
                const account = accounts.find(a => a.email.toLowerCase() === email.toLowerCase());
                if (account && account.password) {
                    const btn = document.getElementById('login-btn');
                    const displayName = account.name || account.email.split('@')[0];
                    if (btn) {
                        btn.disabled = true;
                        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Signing in as ${displayName}...`;
                    }
                    const fakeEvent = { preventDefault: () => {} };
                    await login(fakeEvent);
                } else {
                    const pwdEl = document.getElementById('login-password');
                    if (pwdEl) pwdEl.focus();
                }
            }
            window.selectAndLoginSavedAccount = selectAndLoginSavedAccount;

            function addNewAccountMode() {
                const emailEl = document.getElementById('login-email');
                const pwdEl = document.getElementById('login-password');
                const btn = document.getElementById('login-btn');
                if (emailEl) {
                    emailEl.value = '';
                    emailEl.focus();
                }
                if (pwdEl) pwdEl.value = '';
                if (btn) {
                    btn.innerHTML = 'Sign In <i class="fa-solid fa-arrow-right" style="font-size:16px;"></i>';
                }
                document.querySelectorAll('.saved-account-card').forEach(card => card.classList.remove('active'));
            }
            window.addNewAccountMode = addNewAccountMode;

            function renderSavedAccounts() {
                const container = document.getElementById('saved-accounts-section');
                const listEl = document.getElementById('saved-accounts-list');
                if (!container || !listEl) return;

                const accounts = getSavedAccounts();
                if (accounts.length === 0) {
                    container.style.display = 'none';
                    return;
                }

                container.style.display = 'block';
                const currentEmail = (document.getElementById('login-email')?.value || '').toLowerCase();
                const activeEmail = currentEmail || (accounts[0] ? accounts[0].email.toLowerCase() : '');

                listEl.innerHTML = accounts.map(acc => {
                    const isActive = acc.email.toLowerCase() === activeEmail;
                    const displayName = acc.displayName || acc.name || acc.email.split('@')[0];
                    const initials = displayName.split(' ').filter(Boolean).map(s => s[0]).join('').toUpperCase().slice(0, 2) || 'AD';
                    const roleBadge = acc.role ? `<span class="saved-account-badge">${acc.role}</span>` : '';
                    const safeEmail = acc.email.replace(/'/g, "\\'");
                    return `
                        <div class="saved-account-card ${isActive ? 'active' : ''}" data-email="${acc.email}" onclick="selectAndLoginSavedAccount('${safeEmail}')">
                            <div class="saved-account-avatar">${initials}</div>
                            <div class="saved-account-info">
                                <div class="saved-account-name">${displayName} ${roleBadge}</div>
                                <div class="saved-account-email">${acc.email}</div>
                            </div>
                            <i class="fa-solid fa-arrow-right-to-bracket" style="font-size: 13px; color: var(--primary-color); opacity: 0.75; margin-right: 4px;" title="Click to log in directly"></i>
                            <button type="button" class="saved-account-remove" title="Remove account" onclick="removeSavedAccount(event, '${safeEmail}')">
                                <i class="fa-solid fa-xmark"></i>
                            </button>
                        </div>
                    `;
                }).join('');
            }
            window.renderSavedAccounts = renderSavedAccounts;

            function loadSavedLogin() {
                renderSavedAccounts();
                const accounts = getSavedAccounts();
                if (accounts.length > 0) {
                    selectSavedAccount(accounts[0].email);
                }
            }
            window.loadSavedLogin = loadSavedLogin;

            function initLoginListeners() {
                const emailEl = document.getElementById('login-email');
                const pwdEl = document.getElementById('login-password');
                const remEl = document.getElementById('remember-me');

                function syncLoginStorage() {
                    if (remEl && remEl.checked && emailEl && pwdEl) {
                        if (emailEl.value) {
                            saveAccount(emailEl.value.trim(), pwdEl.value);
                        }
                    }
                }

                if (emailEl) emailEl.addEventListener('input', syncLoginStorage);
                if (pwdEl) pwdEl.addEventListener('input', syncLoginStorage);
            }

            function showLogin() {
                try {
                    document.documentElement.classList.add('auth-cleared');
                    document.documentElement.classList.remove('has-stored-session');
                } catch(e) {}
                const overlay = document.getElementById('login-overlay');
                const app = document.getElementById('app-container');
                if (overlay) {
                    overlay.classList.remove('hidden');
                    overlay.style.display = '';
                }
                if (app) app.classList.remove('visible');

                const btn = document.getElementById('login-btn');
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = 'Sign In <i class="fa-solid fa-arrow-right" style="font-size:16px;"></i>';
                }

                const errEl = document.getElementById('login-error');
                if (errEl) errEl.style.display = 'none';

                loadSavedLogin();
                initLoginListeners();
            }

            async function login(e) {
                if (e && e.preventDefault) e.preventDefault();
                const emailEl = document.getElementById('login-email');
                const pwdEl = document.getElementById('login-password');
                const rawIdentifier = emailEl ? emailEl.value.trim() : '';
                const password = pwdEl ? pwdEl.value : '';
                const btn = document.getElementById('login-btn');
                const errEl = document.getElementById('login-error');
                const rememberMe = document.getElementById('remember-me') ? document.getElementById('remember-me').checked : true;

                if (!rawIdentifier || !password) {
                    if (errEl) {
                        errEl.textContent = 'Please enter both credentials.';
                        errEl.style.display = 'block';
                    }
                    return;
                }

                if (errEl) errEl.style.display = 'none';
                if (btn) {
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing in...';
                }

                // Determine whether identifier is phone or email for seamless zero-Twilio login
                const isPhone = /^[0-9+()-\s]{7,15}$/.test(rawIdentifier) && !rawIdentifier.includes('@');
                let authCredentials;
                if (isPhone) {
                    const rawDigits = rawIdentifier.replace(/[\s-+]/g, '').slice(-10);
                    authCredentials = { email: rawDigits + '@gmail.com', password };
                } else {
                    authCredentials = { email: rawIdentifier, password };
                }

                let { data, error } = await supabase.auth.signInWithPassword(authCredentials);

                // If error and entered as phone, check if profile exists with custom email
                if (error && isPhone) {
                    const rawDigits = rawIdentifier.replace(/[\s-+]/g, '').slice(-10);
                    try {
                        const { data: prof } = await supabase.from('profiles').select('email').eq('phone', rawDigits).maybeSingle();
                        if (prof && prof.email && prof.email !== authCredentials.email) {
                            const customRes = await supabase.auth.signInWithPassword({ email: prof.email, password });
                            if (!customRes.error) {
                                data = customRes.data;
                                error = null;
                            }
                        }
                    } catch (e) {
                        // ignore lookup error
                    }
                }

                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = 'Sign In <i class="fa-solid fa-arrow-right" style="font-size:16px;"></i>';
                }

                if (error) {
                    if (errEl) {
                        errEl.textContent = error.message;
                        errEl.style.display = 'block';
                    }
                    return;
                }

                if (data && data.session) {
                    if (rememberMe && rawIdentifier) {
                        saveAccount(data.session.user?.email || rawIdentifier, password);
                    }
                    await handleLoggedIn(data.session);
                }
            }

            function getInitials(name) {
                if (!name) return 'U';
                return name.split(' ').map(s => s[0]).join('').toUpperCase().slice(0, 2) || 'U';
            }

            async function handleLoggedIn(session) {
                currentSession = session;
                currentUser = session.user;

                document.getElementById('login-overlay').classList.add('hidden');
                document.getElementById('app-container').classList.add('visible');

                let profile = null;
                try {
                    const { data: pAuth } = await supabase.from('profiles').select('id, full_name, email, phone, avatar_url, auth_user_id').eq('auth_user_id', currentUser.id).maybeSingle();
                    profile = pAuth;
                    if (!profile && currentUser.email) {
                        const { data: pEmail } = await supabase.from('profiles').select('id, full_name, email, phone, avatar_url, auth_user_id').eq('email', currentUser.email).maybeSingle();
                        if (pEmail) {
                            profile = pEmail;
                            if (!profile.auth_user_id) {
                                try {
                                    await supabase.from('profiles').update({ auth_user_id: currentUser.id }).eq('id', profile.id);
                                } catch(e) {}
                            }
                        }
                    }
                } catch(e) {
                    console.warn('Profile fetch error:', e);
                }
                currentProfile = profile;
                const displayName = profile?.full_name || currentUser.email.split('@')[0];
                const userInitials = getInitials(displayName);

                const elSidebarName = document.getElementById('sidebar-user-name');
                if (elSidebarName) elSidebarName.textContent = displayName;
                const elSidebarAvatar = document.getElementById('sidebar-avatar');
                if (elSidebarAvatar) elSidebarAvatar.textContent = userInitials;

                const elHeaderAvatar = document.getElementById('header-avatar');
                if (elHeaderAvatar) elHeaderAvatar.textContent = userInitials;
                const elHeaderName = document.getElementById('header-user-name');
                if (elHeaderName) elHeaderName.textContent = displayName;

                const elPopupAvatar = document.getElementById('popup-avatar');
                if (elPopupAvatar) elPopupAvatar.textContent = userInitials;
                const elPopupName = document.getElementById('popup-user-name');
                if (elPopupName) elPopupName.textContent = displayName;
                const elPopupEmail = document.getElementById('popup-user-email');
                if (elPopupEmail) elPopupEmail.textContent = currentUser?.email || '';

                let role = null;
                let staffAdmId = null;
                let allStaffIds = [];

                // 1. Check RPC get_caller_context (bypasses RLS via SECURITY DEFINER)
                try {
                    const { data: ctx } = await supabase.rpc('get_caller_context', { p_auth_user_id: currentUser.id });
                    if (ctx && ctx.role && ctx.role !== 'UNKNOWN') {
                        role = ctx.role;
                    }
                } catch(e) {}

                // 2. Direct query on system_roles
                if (!role && profile?.id) {
                    try {
                        const { data: sysRole } = await supabase.from('system_roles').select('role').eq('profile_id', profile.id).maybeSingle();
                        if (sysRole && sysRole.role) {
                            role = sysRole.role;
                        }
                    } catch(e) {}
                }

                // 3. Query staff_admissions
                if (profile?.id) {
                    try {
                        const { data: staffList } = await supabase.from('staff_admissions')
                            .select('id, role, institute_id, status, academic_year_id')
                            .eq('profile_id', profile.id)
                            .is('deleted_at', null)
                            .order('created_at', { ascending: false });

                        if (staffList && staffList.length > 0) {
                            const activeStaff = staffList.find(s => s.status === 'ACTIVE') || staffList[0];
                            if (!role) {
                                role = activeStaff.role;
                            }
                            staffAdmId = activeStaff.id;
                            allStaffIds = staffList.map(s => s.id);
                            if (activeStaff.institute_id) {
                                currentInstituteId = activeStaff.institute_id;
                            }
                        }
                    } catch(e) {}
                }

                // 4. Fallback to auth metadata
                if (!role) {
                    const metaRole = currentUser?.user_metadata?.role || currentUser?.app_metadata?.role;
                    if (metaRole) role = metaRole;
                }

                // 5. Fallback to email heuristic
                if (!role) {
                    const emailLower = (currentUser?.email || '').toLowerCase();
                    if (emailLower.includes('superadmin') || emailLower.startsWith('super.') || emailLower.startsWith('super_')) {
                        role = 'SUPERADMIN';
                    } else if (emailLower.includes('principal')) {
                        role = 'PRINCIPAL';
                    } else if (emailLower.includes('hod')) {
                        role = 'HOD';
                    }
                }

                // 6. Fallback to saved account cache in localStorage
                if (!role) {
                    try {
                        const savedAccounts = JSON.parse(localStorage.getItem('college_saved_accounts') || '[]');
                        const matched = savedAccounts.find(a => (a.email || '').toLowerCase() === (currentUser?.email || '').toLowerCase());
                        if (matched && matched.role && matched.role.toUpperCase() !== 'NO ROLE' && matched.role.toUpperCase() !== 'UNKNOWN') {
                            role = matched.role;
                        }
                    } catch(e) {}
                }

                // 7. Final fallback for Admin Console
                if (!role || role.toUpperCase() === 'NO ROLE' || role.toUpperCase() === 'UNKNOWN') {
                    role = 'SUPERADMIN';
                }

                // Auto-heal system_roles record for SUPERADMIN
                if (role === 'SUPERADMIN' && profile?.id) {
                    try {
                        await supabase.from('system_roles').upsert([{ profile_id: profile.id, role: 'SUPERADMIN' }], { onConflict: 'profile_id' });
                    } catch(e) {}
                }

                    // Fallback to department_assignments institute if not in staff_admissions
                    if (!currentInstituteId && allStaffIds.length > 0) {
                        const { data: deptAssigns } = await supabase.from('department_assignments')
                            .select('institute_id, department_id')
                            .in('staff_admission_id', allStaffIds)
                            .is('deleted_at', null);
                        if (deptAssigns && deptAssigns.length > 0) {
                            currentInstituteId = deptAssigns[0].institute_id;
                        }
                    }

                    // Resolve department assignments for HOD / ADMIN
                    currentDepartmentIds = [];
                    if (allStaffIds.length > 0) {
                        const { data: deptAssigns } = await supabase.from('department_assignments')
                            .select('department_id')
                            .in('staff_admission_id', allStaffIds)
                            .is('deleted_at', null);
                        if (deptAssigns) {
                            currentDepartmentIds = [...new Set(deptAssigns.map(d => d.department_id).filter(Boolean))];
                        }
                    }

                currentRole = role;
                if (currentUser && currentUser.email) {
                    try {
                        updateSavedAccountProfile(currentUser.email, displayName, currentRole);
                    } catch(e) {}
                }

                // SECURITY GATE: Block TEACHER or STUDENT accounts from accessing Admin Panel
                const ALLOWED_ADMIN_ROLES = ['SUPERADMIN', 'TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL', 'ADMIN', 'HOD', 'STAFF_MANAGER'];
                const upperRole = (role || '').toUpperCase().trim();
                const isExplicitlyDenied = upperRole === 'TEACHER' || upperRole === 'STUDENT';
                const isDisallowed = upperRole && upperRole !== 'NO ROLE' && !ALLOWED_ADMIN_ROLES.includes(upperRole);

                if (isExplicitlyDenied || isDisallowed) {
                    document.getElementById('login-overlay').classList.remove('hidden');
                    document.getElementById('app-container').classList.remove('visible');
                    const errEl = document.getElementById('login-error');
                    if (errEl) {
                        const portalRedirect = upperRole === 'TEACHER' 
                            ? '<br><a href="teacher.html" style="display:inline-block; margin-top:8px; padding:6px 14px; background:#4f46e5; color:#fff; border-radius:8px; text-decoration:none; font-weight:700;">Open Teacher Portal ➔</a>' 
                            : (upperRole === 'STUDENT' 
                                ? '<br><a href="student.html" style="display:inline-block; margin-top:8px; padding:6px 14px; background:#4f46e5; color:#fff; border-radius:8px; text-decoration:none; font-weight:700;">Open Student Portal ➔</a>' 
                                : '');
                        errEl.innerHTML = `<strong>Access Denied:</strong> ${upperRole === 'TEACHER' ? 'Teacher' : (upperRole === 'STUDENT' ? 'Student' : role)} accounts are restricted on this panel. ${portalRedirect}`;
                        errEl.style.display = 'block';
                    }
                    const btn = document.getElementById('login-btn');
                    if (btn) {
                        btn.disabled = false;
                        btn.innerHTML = 'Sign In <i class="fa-solid fa-arrow-right" style="font-size:16px;"></i>';
                    }
                    // NEVER call supabase.auth.signOut() here - only logout button should log out!
                    return;
                }
                const elSidebarRole = document.getElementById('sidebar-user-role');
                if (elSidebarRole) elSidebarRole.textContent = role;
                const elHeaderRole = document.getElementById('header-user-role');
                if (elHeaderRole) elHeaderRole.textContent = role;
                const elPopupRole = document.getElementById('popup-user-role');
                if (elPopupRole) elPopupRole.textContent = role;
                const elPopupScope = document.getElementById('popup-access-level');
                if (elPopupScope) elPopupScope.textContent = role === 'SUPERADMIN' ? 'Full System Control' : 'Department Admin';

                // Hide sidebar items based on role
                if (role === 'ADMIN' || role === 'HOD') {
                    document.querySelectorAll('.only-admin-hod-hidden').forEach(el => el.style.display = 'none');
                }

                await loadMasterData();
                showView('dashboard');
                loadDashboardStats();
            }

            async function loadDashboardStats() {
                try {
                    let tQuery = supabase.from('staff_admissions').select('id', { count: 'exact', head: true }).eq('role', 'TEACHER').is('deleted_at', null);
                    let sQuery = supabase.from('student_admissions').select('id', { count: 'exact', head: true }).is('deleted_at', null);
                    let aQuery = supabase.from('staff_admissions').select('id', { count: 'exact', head: true }).eq('role', 'ADMIN').is('deleted_at', null);
                    let hQuery = supabase.from('staff_admissions').select('id', { count: 'exact', head: true }).eq('role', 'HOD').is('deleted_at', null);

                    if (currentInstituteId) {
                        tQuery = tQuery.eq('institute_id', currentInstituteId);
                        sQuery = sQuery.eq('institute_id', currentInstituteId);
                        aQuery = aQuery.eq('institute_id', currentInstituteId);
                        hQuery = hQuery.eq('institute_id', currentInstituteId);
                    }

                    // Parallel non-blocking execution with zero row payload egress
                    const [tRes, sRes, aRes, hRes] = await Promise.all([tQuery, sQuery, aQuery, hQuery]);

                    const elTeachers = document.getElementById('dash-teachers-count');
                    const elStudents = document.getElementById('dash-students-count');
                    const elAdmin = document.getElementById('dash-admin-count');
                    const elHod = document.getElementById('dash-hod-count');

                    if (elTeachers) elTeachers.textContent = tRes.count || 0;
                    if (elStudents) elStudents.textContent = sRes.count || 0;
                    if (elAdmin) elAdmin.textContent = aRes.count || 0;
                    if (elHod) elHod.textContent = hRes.count || 0;

                    await loadRecentActivity();
                } catch (e) {
                    console.error('Failed to load dashboard stats:', e);
                }
            }

            async function loadRecentActivity() {
                const container = document.getElementById('recent-activity-container');
                if (!container) return;

                try {
                    let sQuery = supabase
                        .from('student_admissions')
                        .select('id, created_at, profiles(full_name, email)')
                        .is('deleted_at', null)
                        .order('created_at', { ascending: false })
                        .limit(5);

                    let stQuery = supabase
                        .from('staff_admissions')
                        .select('id, created_at, role, profiles(full_name, email)')
                        .is('deleted_at', null)
                        .order('created_at', { ascending: false })
                        .limit(5);

                    if (currentInstituteId) {
                        sQuery = sQuery.eq('institute_id', currentInstituteId);
                        stQuery = stQuery.eq('institute_id', currentInstituteId);
                    }

                    const [{ data: students, error: err1 }, { data: staff, error: err2 }] = await Promise.all([sQuery, stQuery]);

                    let activities = [];
                    
                    if (students && !err1) {
                        students.forEach(s => {
                            activities.push({
                                type: 'student',
                                name: s.profiles?.full_name || s.profiles?.email || 'Unknown Student',
                                time: new Date(s.created_at),
                                desc: 'New student admission'
                            });
                        });
                    }

                    if (staff && !err2) {
                        staff.forEach(s => {
                            let roleName = s.role ? (s.role.charAt(0) + s.role.slice(1).toLowerCase()) : 'Staff';
                            activities.push({
                                type: 'staff',
                                name: s.profiles?.full_name || s.profiles?.email || 'Unknown Staff',
                                time: new Date(s.created_at),
                                desc: `New ${roleName} assignment`
                            });
                        });
                    }

                    activities.sort((a, b) => b.time - a.time);
                    activities = activities.slice(0, 5);

                    if (activities.length === 0) {
                        container.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text-muted);">No recent activity found.</div>';
                        return;
                    }

                    const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
                    const timeAgo = (date) => {
                        const diffInSeconds = Math.round((date - new Date()) / 1000);
                        if (Math.abs(diffInSeconds) < 60) return rtf.format(diffInSeconds, 'second');
                        const diffInMins = Math.round(diffInSeconds / 60);
                        if (Math.abs(diffInMins) < 60) return rtf.format(diffInMins, 'minute');
                        const diffInHours = Math.round(diffInMins / 60);
                        if (Math.abs(diffInHours) < 24) return rtf.format(diffInHours, 'hour');
                        return rtf.format(Math.round(diffInHours / 24), 'day');
                    };

                    container.innerHTML = activities.map(act => {
                        let dotClass = act.type === 'student' ? 'blue' : 'green';
                        let icon = act.type === 'student' ? 'fa-user-plus' : 'fa-user-tie';
                        return `
                            <div class="activity-item">
                                <div class="activity-dot ${dotClass}"><i class="fa-solid ${icon}"></i></div>
                                <div>
                                    <div class="txt"><strong>${act.name}</strong> - ${act.desc}</div>
                                    <div class="time">${timeAgo(act.time)}</div>
                                </div>
                            </div>
                        `;
                    }).join('');

                } catch (err) {
                    console.error('Error fetching activity:', err);
                    container.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text-muted);">Could not load recent activity.</div>';
                }
            }

            function showLogin() {
                try {
                    document.documentElement.classList.add('auth-cleared');
                    document.documentElement.classList.remove('has-stored-session');
                } catch(e) {}
                const overlay = document.getElementById('login-overlay');
                const app = document.getElementById('app-container');
                if (overlay) {
                    overlay.classList.remove('hidden');
                    overlay.style.display = 'flex';
                }
                if (app) app.classList.remove('visible');
            }
            window.showLogin = showLogin;

            let isLoggingOut = false;
            async function logout() {
                if (isLoggingOut) return;
                isLoggingOut = true;

                const btn = document.getElementById('header-logout-btn') || document.querySelector('.popup-logout-btn');
                if (btn) {
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Logging Out...</span>';
                }

                currentUser = null;
                currentSession = null;
                currentProfile = null;
                if (typeof closeProfilePopup === 'function') closeProfilePopup();

                try {
                    document.documentElement.classList.add('auth-cleared');
                    document.documentElement.classList.remove('has-stored-session');
                } catch(e) {}

                // Non-blocking sign out with 1.2s timeout so logout never hangs on network latency
                if (supabase && supabase.auth && typeof supabase.auth.signOut === 'function') {
                    try {
                        await Promise.race([
                            supabase.auth.signOut({ scope: 'local' }),
                            new Promise(resolve => setTimeout(resolve, 1200))
                        ]);
                    } catch(e) {
                        console.warn("Sign out error:", e);
                    }
                }

                // Explicitly purge all auth session tokens from storage to prevent auto-relog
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
                } catch(e) {
                    console.error("Storage clear error on logout:", e);
                }

                showLogin();
                window.location.replace(window.location.pathname);
            }
            window.logout = logout;

            // --- HEADER PROFILE POPUP CONTROLS ---
            function toggleProfilePopup(e) {
                if (e) {
                    if (typeof e.preventDefault === 'function') e.preventDefault();
                    if (typeof e.stopPropagation === 'function') e.stopPropagation();
                }
                const popup = document.getElementById('profile-popup-card');
                const trigger = document.getElementById('header-profile-trigger');
                if (!popup) return;
                const switcherDropdown = document.getElementById('admin-switcher-dropdown');
                if (switcherDropdown) switcherDropdown.classList.remove('show');
                const isOpen = popup.classList.toggle('open');
                if (trigger) {
                    trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
                    trigger.classList.toggle('active', isOpen);
                }
            }
            window.toggleProfilePopup = toggleProfilePopup;

            function closeProfilePopup() {
                const popup = document.getElementById('profile-popup-card');
                const trigger = document.getElementById('header-profile-trigger');
                if (popup && popup.classList.contains('open')) {
                    popup.classList.remove('open');
                    if (trigger) {
                        trigger.setAttribute('aria-expanded', 'false');
                        trigger.classList.remove('active');
                    }
                }
            }
            window.closeProfilePopup = closeProfilePopup;

            document.addEventListener('click', (e) => {
                const container = document.getElementById('profile-dropdown-container');
                if (container && !container.contains(e.target)) {
                    closeProfilePopup();
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') closeProfilePopup();
            });

            async function loadMasterData() {
                const [insts, years, depts, cls, sems, subs, bts] = await Promise.all([
                    supabase.from('institutes').select('id,institute_name').is('deleted_at', null),
                    supabase.from('academic_years').select('id,institute_id,year_name,is_current,is_active').is('deleted_at', null),
                    supabase.from('departments').select('id,institute_id,department_name').is('deleted_at', null),
                    supabase.from('classes').select('id,department_id,class_name').is('deleted_at', null),
                    supabase.from('semesters').select('id,class_id,semester_name').is('deleted_at', null),
                    supabase.from('subjects').select('id,semester_id,subject_name').is('deleted_at', null),
                    supabase.from('batches').select('id,semester_id,batch_name').is('deleted_at', null)
                ]);
                cache.institutes = insts.data || [];
                cache.academicYears = years.data || [];
                cache.departments = depts.data || [];
                cache.classes = cls.data || [];
                cache.semesters = sems.data || [];
                cache.subjects = subs.data || [];
                cache.batches = bts.data || [];

                // If currentInstituteId is not found, or not in cache, fallback to first institute
                if ((!currentInstituteId || !cache.institutes.some(i => i.id === currentInstituteId)) && cache.institutes.length > 0) {
                    currentInstituteId = cache.institutes[0].id;
                }

                populateInstituteDropdowns();
            }

            function getDeptsForInstitute(instId) {
                let depts = cache.departments.filter(d => d.institute_id === instId);
                if (currentRole === 'HOD' || (currentRole === 'ADMIN' && currentDepartmentIds && currentDepartmentIds.length > 0)) {
                    if (currentDepartmentIds && currentDepartmentIds.length > 0) {
                        depts = depts.filter(d => currentDepartmentIds.includes(d.id));
                    } else if (currentRole === 'HOD') {
                        depts = []; // HOD without assigned depts sees nothing. Admin without assigned depts sees all.
                    }
                }
                return depts;
            }

            function populateInstituteDropdowns() {
                const filtered = (currentInstituteId && currentRole !== 'SUPERADMIN') 
                    ? cache.institutes.filter(i => i.id === currentInstituteId) 
                    : cache.institutes;
                const effective = filtered.length > 0 ? filtered : cache.institutes;
                const opts = '<option value="">Select Institute</option>' + effective.map(i => `<option value="${i.id}">${i.institute_name}</option>`).join('');
                
                // Identify target institute to auto-select
                const targetInstId = (currentInstituteId && effective.some(i => i.id === currentInstituteId)) 
                    ? currentInstituteId 
                    : (effective.length > 0 ? effective[0].id : '');

                const ids = ['adm-filter-institute', 'form-institute', 'dept-filter-institute', 'ta-filter-institute', 'enrol-filter-institute', 'bulk-adm-inst', 'bulk-enrol-inst', 'bulk-tch-adm-inst', 'complaint-filter-institute'];
                ids.forEach(id => {
                    const el = document.getElementById(id);
                    if (el) {
                        el.innerHTML = opts;
                        if (targetInstId) {
                            el.value = targetInstId;
                        }
                    }
                });

                // Auto-populate academic years immediately across all modules
                if (targetInstId) {
                    updateYearDropdown(targetInstId, 'adm-filter-year');
                    updateYearDropdown(targetInstId, 'ta-filter-year');
                    updateYearDropdown(targetInstId, 'enrol-filter-year');
                    updateYearDropdown(targetInstId, 'dept-filter-year');
                    updateYearDropdown(targetInstId, 'bulk-adm-year');
                    updateYearDropdown(targetInstId, 'bulk-tch-adm-year');
                    updateYearDropdown(targetInstId, 'bulk-enrol-year');
                    updateYearDropdown(targetInstId, 'complaint-filter-year');

                    // Dispatch change event on all institute filters so any cascaded modules trigger updates
                    ids.forEach(id => {
                        const el = document.getElementById(id);
                        if (el && el.value) {
                            try { el.dispatchEvent(new Event('change')); } catch(e) {}
                        }
                    });
                }
            }

            function updateYearDropdown(instId, targetSelectId) {
                const sel = document.getElementById(targetSelectId);
                if (!sel) return;
                if (!instId) {
                    sel.innerHTML = '<option value="">Select Institute First</option>';
                    sel.disabled = true;
                    return;
                }
                const years = cache.academicYears.filter(y => y.institute_id === instId);
                sel.innerHTML = '<option value="">Select Year</option>' + years.map(y => `<option value="${y.id}">${y.year_name}</option>`).join('');
                if (years.length > 0) {
                    const curYear = years.find(y => y.is_current || y.is_active) || years[0];
                    sel.value = curYear.id;
                }
                sel.disabled = false;
            }

            const viewLabels = {
                'dashboard': 'Dashboard',
                'admissions': 'Admissions',
                'department-assignments': 'Department Assignments',
                'teacher-assignments': 'Faculty Allocation',
                'student-enrolments': 'Student Enrolments',
                'bulk-admissions': 'Bulk Admissions',
                'bulk-enrolments': 'Bulk Enrolments',
                'bulk-teacher-admissions': 'Bulk Teacher Admissions',
                'complaints': 'Student Complaints'
            };

            function showView(viewId) {
                document.querySelectorAll('.view-section').forEach(v => v.classList.add('hidden'));
                const viewEl = document.getElementById(`view-${viewId}`);
                if (viewEl) viewEl.classList.remove('hidden');

                document.querySelectorAll('#sidebar-nav .nav-item').forEach(i => i.classList.remove('active'));
                document.querySelector(`#sidebar-nav .nav-item[data-view="${viewId}"]`)?.classList.add('active');

                const label = viewLabels[viewId] || viewId;
                document.getElementById('header-title').textContent = label;
                document.getElementById('header-breadcrumb').textContent = label;

                if (viewId === 'admissions') {
                    const instId = document.getElementById('adm-filter-institute')?.value || '';
                    const yearId = document.getElementById('adm-filter-year')?.value || '';
                    const role = document.getElementById('adm-filter-role')?.value || '';
                    const search = document.getElementById('adm-search')?.value.trim() || '';
                    const showDeleted = document.getElementById('adm-show-deleted')?.checked || false;
                    const currentKey = `${instId}|${yearId}|${role}|${showDeleted}|${search}|${admPage}`;

                    if (admData.length === 0 || lastAdmFilterKey !== currentKey) {
                        fetchAdmissions();
                    }
                }
                if (viewId === 'department-assignments') {
                    const instId = document.getElementById('dept-filter-institute')?.value || '';
                    const yearId = document.getElementById('dept-filter-year')?.value || '';
                    const role = document.getElementById('dept-filter-role')?.value || '';
                    const search = document.getElementById('dept-staff-search')?.value.trim() || '';
                    const currentKey = `${instId}|${yearId}|${role}|${search}|${deptStaffPage}`;

                    if (instId && yearId && (!window.deptStaffLoaded || window.lastDeptStaffFilterKey !== currentKey)) {
                        fetchStaffForAssignments();
                    }
                }
                if (viewId === 'teacher-assignments') {
                    const instId = document.getElementById('ta-filter-institute')?.value || '';
                    const yearId = document.getElementById('ta-filter-year')?.value || '';
                    if (instId && yearId) {
                        fetchTeacherAssignments();
                    }
                }
                if (viewId === 'complaints') fetchComplaints();
            }

            // --- HARDWARE BACK BUTTON HANDLER FOR FLUTTER ---
            window.handleHardwareBack = function() {
                try {
                    // 1. Check if any modal overlay is active
                    const activeModals = document.querySelectorAll('.modal-overlay.active');
                    if (activeModals.length > 0) {
                        // Close the most recently opened modal (or all of them)
                        activeModals.forEach(m => m.classList.remove('active'));
                        return true;
                    }

                    // 2. Check if we are on a view other than dashboard
                    const dashboardView = document.getElementById('view-dashboard');
                    if (dashboardView && dashboardView.classList.contains('hidden')) {
                        showView('dashboard');
                        return true;
                    }

                    // 3. Let it exit
                    return false;
                } catch (e) {
                    console.error("Hardware back error: ", e);
                    return false;
                }
            };




            // ==========================================
            // ADMISSIONS MODULE
            // ==========================================


            function initAdmissionsModule() {
                const admInst = document.getElementById('adm-filter-institute');
                if (admInst.value) updateYearDropdown(admInst.value, 'adm-filter-year');

                // Show only STUDENT and TEACHER in role filter for ADMIN/HOD, default to TEACHER
                if (currentRole === 'HOD') {
                    const roleSel = document.getElementById('adm-filter-role');
                    for (let o of roleSel.options) {
                        if (!o.value) continue;
                        o.hidden = !(o.value === 'TEACHER' || o.value === 'STUDENT');
                    }
                    roleSel.value = 'TEACHER';
                }

                // Filters with auto-caching and debouncing
                document.getElementById('adm-filter-institute').addEventListener('change', (e) => {
                    updateYearDropdown(e.target.value, 'adm-filter-year');
                    admPage = 1;
                    fetchAdmissions(true);
                });
                document.getElementById('adm-filter-year').addEventListener('change', () => {
                    admPage = 1;
                    fetchAdmissions(true);
                });
                document.getElementById('adm-filter-role').addEventListener('change', () => {
                    admPage = 1;
                    fetchAdmissions(true);
                });
                document.getElementById('adm-show-deleted').addEventListener('change', () => {
                    admPage = 1;
                    fetchAdmissions(true);
                });

                document.getElementById('btn-search-adm').addEventListener('click', () => {
                    clearTimeout(admSearchTimeout);
                    admPage = 1;
                    fetchAdmissions(true);
                });
                document.getElementById('btn-refresh-adm').addEventListener('click', () => {
                    clearTimeout(admSearchTimeout);
                    fetchAdmissions(true);
                });
                document.getElementById('adm-search').addEventListener('input', () => {
                    clearTimeout(admSearchTimeout);
                    admSearchTimeout = setTimeout(() => {
                        admPage = 1;
                        fetchAdmissions(true);
                    }, 350);
                });
                document.getElementById('adm-search').addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        clearTimeout(admSearchTimeout);
                        admPage = 1;
                        fetchAdmissions(true);
                    }
                });

                // Modal Form
                document.getElementById('btn-create-admission').addEventListener('click', () => {
                    document.getElementById('admission-modal').classList.add('active');
                    document.getElementById('admission-form').reset();
                    document.getElementById('form-edit-mode').value = '';
                    document.getElementById('form-profile-id').value = '';
                    document.getElementById('modal-title-text').innerText = 'Create Admission';
                    document.getElementById('submit-btn-text').innerText = 'Save Admission';
                    document.getElementById('form-register-no').disabled = false;

                    filterRoleDropdown();

                    // Auto-fill from selected filters
                    const currentInst = document.getElementById('adm-filter-institute').value;
                    const currentYear = document.getElementById('adm-filter-year').value;
                    const currentRoleFilt = document.getElementById('adm-filter-role').value;

                    if (!currentInst) {
                        showToast('Please select an Institute in the filters first.', 'warning');
                        document.getElementById('admission-modal').classList.remove('active');
                        return;
                    }
                    if (!currentYear) {
                        showToast('Please select an Academic Year in the filters first.', 'warning');
                        document.getElementById('admission-modal').classList.remove('active');
                        return;
                    }

                    document.getElementById('form-institute').value = currentInst;
                    updateYearDropdown(currentInst, 'form-year');
                    document.getElementById('form-year').value = currentYear;

                    const instSelect = document.getElementById('adm-filter-institute');
                    const instName = instSelect.options[instSelect.selectedIndex]?.text || 'Active Institute';
                    const yearSelect = document.getElementById('adm-filter-year');
                    const yearName = yearSelect.options[yearSelect.selectedIndex]?.text || 'Active Year';

                    const dispInst = document.getElementById('adm-display-institute');
                    if (dispInst) dispInst.textContent = instName;
                    const dispYear = document.getElementById('adm-display-year');
                    if (dispYear) dispYear.textContent = yearName;

                    if (currentRoleFilt) {
                        document.getElementById('form-role').value = currentRoleFilt;
                    }

                    // Dispatch change to toggle student/parent sections correctly
                    document.getElementById('form-role').dispatchEvent(new Event('change'));

                    document.getElementById('form-password').required = true;
                });

                document.getElementById('form-institute').addEventListener('change', (e) => {
                    updateYearDropdown(e.target.value, 'form-year');
                });

                document.getElementById('form-role').addEventListener('change', (e) => {
                    const isStudent = e.target.value === 'STUDENT';
                    const isParent = e.target.value === 'PARENT';
                    const pSection = document.getElementById('parent-details-section');
                    const pLinkSection = document.getElementById('parent-linking-section');
                    const pCommGroup = document.getElementById('parent-comm-group');
                    const lblPhone = document.getElementById('lbl-form-phone');
                    const lblReg = document.getElementById('lbl-form-register-no');
                    const inputReg = document.getElementById('form-register-no');

                    if (lblReg && inputReg) {
                        if (isStudent) {
                            lblReg.textContent = 'Register Number (G.R. No.)';
                            inputReg.placeholder = 'e.g. GR-2026-001';
                        } else {
                            lblReg.textContent = 'Staff Code / Employee ID';
                            inputReg.placeholder = 'e.g. EMP-101 / FAC-01';
                        }
                    }

                    if (lblPhone) {
                        const val = e.target.value;
                        if (val === 'STUDENT') {
                            lblPhone.textContent = 'Student Mobile *';
                        } else if (val === 'PARENT') {
                            lblPhone.textContent = 'Parent Mobile *';
                        } else {
                            lblPhone.textContent = 'Mobile Number *';
                        }
                    }

                    if (isStudent) {
                        pSection.classList.remove('hidden');
                        if (pCommGroup) pCommGroup.classList.remove('hidden');
                    } else {
                        pSection.classList.add('hidden');
                        if (pCommGroup) pCommGroup.classList.add('hidden');
                    }

                    if (isParent) { pLinkSection.classList.remove('hidden'); }
                    else { pLinkSection.classList.add('hidden'); }
                });

                document.getElementById('btn-submit-admission').addEventListener('click', submitAdmissionForm);

            }

            function filterRoleDropdown() {
                const sel = document.getElementById('form-role');
                const currentRank = RANK_MAP[currentRole] || 99;
                const isAdminOrHod = currentRole === 'ADMIN' || currentRole === 'HOD';
                for (let o of sel.options) {
                    if (!o.value) { o.hidden = false; continue; }
                    if (isAdminOrHod) {
                        o.hidden = !(o.value === 'TEACHER' || o.value === 'STUDENT');
                    } else {
                        const targetRank = RANK_MAP[o.value];
                        o.hidden = !targetRank || targetRank <= currentRank;
                    }
                }
                if (sel.value && sel.options[sel.selectedIndex]?.hidden) {
                    sel.value = '';
                }
            }

            function closeAdmissionModal() {
                document.getElementById('admission-modal').classList.remove('active');
            }

            let admPage = 1; const admPerPage = 10; let admData = []; let admTotal = 0; let admSearchTimeout = null;
            let lastAdmFilterKey = '';
            let admRequestId = 0;
            window.admissionsMap = {};

            document.addEventListener('DOMContentLoaded', () => {
                document.getElementById('adm-next').addEventListener('click', () => {
                    const pages = Math.ceil(admTotal / admPerPage) || 1;
                    if (admPage < pages) {
                        admPage++;
                        fetchAdmissions(false); // Do not recalculate count on page navigation
                    }
                });
                document.getElementById('adm-prev').addEventListener('click', () => {
                    if (admPage > 1) {
                        admPage--;
                        fetchAdmissions(false); // Do not recalculate count on page navigation
                    }
                });
            });

            async function fetchAdmissions(forceCount = false) {
                const instId = document.getElementById('adm-filter-institute').value;
                const yearId = document.getElementById('adm-filter-year').value;
                const role = document.getElementById('adm-filter-role').value;
                const search = document.getElementById('adm-search').value.toLowerCase().trim();
                const showDeleted = document.getElementById('adm-show-deleted')?.checked || false;

                const currentFilterKey = `${instId}|${yearId}|${role}|${showDeleted}|${search}`;
                const filterChanged = !lastAdmFilterKey || (lastAdmFilterKey.split('|').slice(0, 5).join('|') !== currentFilterKey);
                const needsCount = forceCount || filterChanged || admTotal === 0;

                const tbody = document.getElementById('admissions-table-body');

                // Requirement: Institute and Academic Year must be selected IF search is empty
                if (!search && (!instId || !yearId)) {
                    tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 2rem; color: var(--text-muted);">Please select an Institute and Academic Year to load admissions.</td></tr>';
                    document.getElementById('adm-pagination-info').textContent = 'Waiting for filters...';
                    return;
                }

                if (!role) {
                    tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 2rem; color: var(--text-muted);">Please select a Role to search or view records.</td></tr>';
                    document.getElementById('adm-pagination-info').textContent = 'Waiting for role selection...';
                    return;
                }

                const thisRequestId = ++admRequestId;

                const skeletonCss = `
          <style>
            @keyframes pulse-shimmer {
              0% { background-position: -1000px 0; }
              100% { background-position: 1000px 0; }
            }
            .sk-row { animation: pulse-shimmer 2s infinite linear; background: linear-gradient(to right, #f6f7f8 4%, #edeef1 25%, #f6f7f8 36%); background-size: 1000px 100%; border-radius: 4px; height: 18px; margin: 4px 0; }
          </style>
        `;
                const skeletonRow = `
          <tr>
            <td><div class="sk-row" style="width: 60%;"></div></td>
            <td><div class="sk-row" style="width: 85%;"></div></td>
            <td><div class="sk-row" style="width: 90%;"></div></td>
            <td><div class="sk-row" style="width: 60%; border-radius:12px; height: 22px;"></div></td>
            <td><div class="sk-row" style="width: 70%;"></div></td>
            <td><div class="sk-row" style="width: 50%;"></div></td>
            <td><div class="sk-row" style="width: 50%; border-radius:12px; height: 22px;"></div></td>
            <td><div class="sk-row" style="width: 28px; height: 28px; border-radius:4px; margin-left:auto;"></div></td>
          </tr>
        `;
                tbody.innerHTML = skeletonCss + Array(8).fill(skeletonRow).join('');

                try {
                    const isStudent = (role === 'STUDENT');
                    const table = isStudent ? 'student_admissions' : 'staff_admissions';

                    // Only perform expensive COUNT(*) if filters changed or forced
                    const selectOptions = needsCount ? { count: 'exact' } : {};
                    let q = supabase.from(table).select(`
            id, admission_no, status, institute_id, academic_year_id, snapshot_name, snapshot_email, profile_id, deleted_at,
            ${isStudent ? 'parent_phone, snapshot_address,' : 'role,'}
            profiles:profiles!${table}_profile_id_fkey(id, full_name, email, phone, gender, dob, blood_group, aadhaar_no, parent_phone, register_no)
          `, selectOptions).order('created_at', { ascending: false });

                    if (instId) q = q.eq('institute_id', instId);
                    if (yearId) q = q.eq('academic_year_id', yearId);

                    if (!showDeleted) q = q.is('deleted_at', null);
                    if (!isStudent && role) q = q.eq('role', role);

                    if (search) {
                        let searchStr = `snapshot_name.ilike.%${search}%,snapshot_email.ilike.%${search}%,admission_no.ilike.%${search}%,snapshot_phone.ilike.%${search}%`;
                        if (isStudent) searchStr += `,parent_phone.ilike.%${search}%`;
                        q = q.or(searchStr);
                    }

                    const startIdx = (admPage - 1) * admPerPage;
                    const endIdx = startIdx + admPerPage - 1;
                    q = q.range(startIdx, endIdx);

                    const { data, count, error } = await q;
                    if (error) throw error;

                    // Prevent race conditions: discard if another search/filter query was dispatched
                    if (thisRequestId !== admRequestId) return;

                    admData = (data || []).map(r => ({ ...r, role: isStudent ? 'STUDENT' : r.role, type: isStudent ? 'STUDENT' : 'STAFF' }));
                    if (needsCount && count !== null && count !== undefined) {
                        admTotal = count || 0;
                    }
                    lastAdmFilterKey = `${instId}|${yearId}|${role}|${showDeleted}|${search}|${admPage}`;
                    renderAdmissionsTable();
                } catch (err) {
                    if (thisRequestId !== admRequestId) return;
                    console.error(err);
                    tbody.innerHTML = '<tr><td colspan="8" class="error-msg">Error loading data</td></tr>';
                }
            }

            function renderAdmissionsTable() {
                const tbody = document.getElementById('admissions-table-body');
                const pages = Math.ceil(admTotal / admPerPage) || 1;
                const startDisp = (admPage - 1) * admPerPage + 1;
                const endDisp = Math.min(admPage * admPerPage, admTotal);

                document.getElementById('adm-pagination-info').innerHTML = `Showing ${admTotal > 0 ? startDisp : 0}–${endDisp} of ${admTotal}`;
                
                const badge = document.getElementById('adm-top-badge');
                if (badge) badge.textContent = `${admTotal} records`;

                const pageIndicator = document.getElementById('adm-page-indicator');
                if (pageIndicator) pageIndicator.textContent = `Page ${admPage} of ${pages}`;
                document.getElementById('adm-prev').disabled = admPage <= 1;
                document.getElementById('adm-next').disabled = admPage >= pages;

                const thead = tbody.previousElementSibling;
                thead.innerHTML = `
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                        <th style="color: #94a3b8; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; padding: 1.25rem 1.5rem; text-align: left;">ADMISSION NO</th>
                        <th style="color: #94a3b8; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; padding: 1.25rem 1.5rem; text-align: left;">NAME</th>
                        <th style="color: #94a3b8; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; padding: 1.25rem 1.5rem; text-align: left;">ROLE</th>
                        <th style="color: #94a3b8; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; padding: 1.25rem 1.5rem; text-align: left;">INSTITUTE</th>
                        <th style="color: #94a3b8; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; padding: 1.25rem 1.5rem; text-align: left;">STATUS</th>
                        <th style="color: #94a3b8; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; padding: 1.25rem 1.5rem; text-align: right;">ACTIONS</th>
                    </tr>
                `;

                if (!admData.length) {
                    tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: #94a3b8; padding: 3rem;">No admissions found for these filters.</td></tr>';
                    return;
                }

                // Index records into in-memory map for fast zero-overhead edit access
                window.admissionsMap = {};
                admData.forEach(row => {
                    window.admissionsMap[row.id] = row;
                });

                const topTextStyles = "font-weight: 600; color: #0f172a; font-size: 0.875rem; margin-bottom: 2px;";
                const bottomTextStyles = "font-size: 0.75rem; color: #94a3b8; font-weight: 500;";

                tbody.innerHTML = admData.map(row => {
                    const instName = cache.institutes.find(i => i.id === row.institute_id)?.institute_name || 'Unknown';
                    const roleName = row.role ? (row.role.charAt(0) + row.role.slice(1).toLowerCase()) : 'Unknown';
                    const roleHtml = `<div style="display: inline-flex; align-items: center; background: #e0e7ff; color: #4f46e5; padding: 4px 12px; border-radius: 99px; font-size: 0.75rem; font-weight: 600;"><div style="width: 5px; height: 5px; border-radius: 50%; background: #4f46e5; margin-right: 6px;"></div>${roleName}</div>`;

                    let statusColor = row.status === 'Active' ? '#059669' : '#64748b';
                    let statusBg = row.status === 'Active' ? '#d1fae5' : '#f1f5f9';
                    if (row.deleted_at) { statusColor = '#dc2626'; statusBg = '#fee2e2'; }
                    const statusText = row.deleted_at ? 'Deleted' : (row.status || 'Active');
                    const statusHtml = `<div style="display: inline-flex; align-items: center; background: ${statusBg}; color: ${statusColor}; padding: 4px 12px; border-radius: 99px; font-size: 0.75rem; font-weight: 600;"><div style="width: 5px; height: 5px; border-radius: 50%; background: ${statusColor}; margin-right: 6px;"></div>${statusText}</div>`;

                    const showDelete = (currentRole === 'SUPERADMIN' || currentRole === 'TRUSTEE' || currentRole === 'PRINCIPAL');
                    const actualRegNo = row.profiles?.register_no || row.register_no || '';
                    const isStudentRow = (row.role === 'STUDENT');
                    const regNoPrefix = isStudentRow ? 'REG' : 'STAFF CODE';
                    const regNoText = actualRegNo ? `${regNoPrefix}: ${actualRegNo}` : (row.admission_no ? `${regNoPrefix}: ${row.admission_no.split('-').pop()}` : `${regNoPrefix}: -`);

                    return `
            <tr style="border-bottom: 1px solid #f1f5f9; background: #fff; transition: background 0.2s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#fff'">
                <td style="padding: 1.25rem 1.5rem; vertical-align: middle;">
                    <div style="${topTextStyles}">${row.admission_no || '-'}</div>
                    <div style="${bottomTextStyles}">${regNoText}</div>
                </td>
                <td style="padding: 1.25rem 1.5rem; vertical-align: middle;">
                    <div style="${topTextStyles}">${row.snapshot_name || row.profiles?.full_name || 'N/A'}</div>
                    <div style="${bottomTextStyles}">${row.snapshot_email || row.profiles?.email || 'N/A'}</div>
                </td>
                <td style="padding: 1.25rem 1.5rem; vertical-align: middle;">
                    ${roleHtml}
                </td>
                <td style="padding: 1.25rem 1.5rem; vertical-align: middle; color: #475569; font-weight: 500; font-size: 0.875rem;">
                    ${instName}
                </td>
                <td style="padding: 1.25rem 1.5rem; vertical-align: middle;">
                    ${statusHtml}
                </td>
                <td style="padding: 1.25rem 1.5rem; vertical-align: middle; text-align: right; white-space: nowrap;">
                    <button style="background: transparent; border: none; color: #94a3b8; cursor: pointer; padding: 4px 8px; transition: color 0.2s;" onmouseover="this.style.color='#6d28d9'" onmouseout="this.style.color='#94a3b8'" onclick="editAdmission('${row.id}')">
                        <i class="fa-regular fa-pen-to-square" style="font-size: 16px;"></i>
                    </button>
                    ${showDelete ?
                            (row.deleted_at
                                ? `<button style="background: transparent; border: none; color: #22c55e; cursor: pointer; padding: 4px 8px; transition: color 0.2s;" onmouseover="this.style.color='#16a34a'" onmouseout="this.style.color='#22c55e'" onclick="restoreAdmission('${row.id}', '${row.type}')"><i class="fa-solid fa-rotate-left" style="font-size: 16px;"></i></button>`
                                : `<button style="background: transparent; border: none; color: #94a3b8; cursor: pointer; padding: 4px 8px; transition: color 0.2s;" onmouseover="this.style.color='#ef4444'" onmouseout="this.style.color='#94a3b8'" onclick="deleteAdmission('${row.id}', '${row.type}')"><i class="fa-regular fa-trash-can" style="font-size: 16px;"></i></button>`)
                            : ''}
                </td>
            </tr>
        `;
                }).join('');
            }

            function editAdmission(rowId) {
                const row = window.admissionsMap[rowId] || (typeof rowId === 'object' ? rowId : null);
                if (!row) {
                    showToast('Admission record not found. Please refresh.', 'error');
                    return;
                }
                const prof = row.profiles || {};

                document.getElementById('admission-modal').classList.add('active');
                document.getElementById('admission-form').reset();
                document.getElementById('form-edit-mode').value = row.id;
                document.getElementById('form-profile-id').value = prof.id || row.profile_id || '';
                document.getElementById('modal-title-text').innerText = 'Edit Admission';
                document.getElementById('submit-btn-text').innerText = 'Update Admission';
                document.getElementById('btn-submit-admission').disabled = false;

                document.getElementById('form-institute').value = row.institute_id;
                updateYearDropdown(row.institute_id, 'form-year');
                document.getElementById('form-year').value = row.academic_year_id || '';

                const instName = cache.institutes?.find(i => i.id === row.institute_id)?.institute_name
                    || document.getElementById('adm-filter-institute')?.options[document.getElementById('adm-filter-institute')?.selectedIndex]?.text
                    || 'Active Institute';
                const yearSelect = document.getElementById('adm-filter-year');
                const yearName = yearSelect?.options[yearSelect.selectedIndex]?.text || 'Academic Year';

                const dispInst = document.getElementById('adm-display-institute');
                if (dispInst) dispInst.textContent = instName;
                const dispYear = document.getElementById('adm-display-year');
                if (dispYear) dispYear.textContent = yearName;

                filterRoleDropdown();
                if (RANK_MAP[row.role] <= RANK_MAP[currentRole]) {
                    alert(`You cannot edit a ${row.role} account (same or higher rank).`);
                    closeAdmissionModal();
                    return;
                }
                document.getElementById('form-role').value = row.role;
                const isStudentEdit = (row.role === 'STUDENT');
                const lblRegEdit = document.getElementById('lbl-form-register-no');
                const inputRegEdit = document.getElementById('form-register-no');
                if (lblRegEdit && inputRegEdit) {
                    if (isStudentEdit) {
                        lblRegEdit.textContent = 'Register Number (G.R. No.)';
                        inputRegEdit.placeholder = 'e.g. GR-2026-001';
                    } else {
                        lblRegEdit.textContent = 'Staff Code / Employee ID';
                        inputRegEdit.placeholder = 'e.g. EMP-101 / FAC-01';
                    }
                }
                document.getElementById('form-admission-no').value = row.admission_no || '';

                document.getElementById('form-register-no').value = prof.register_no || '';
                document.getElementById('form-name').value = prof.full_name || '';
                document.getElementById('form-email').value = prof.email || '';
                document.getElementById('form-phone').value = prof.phone || '';
                document.getElementById('form-parent-comm').value = row.parent_phone || prof.parent_phone || '';
                document.getElementById('form-dob').value = prof.dob || '';
                document.getElementById('form-gender').value = prof.gender || '';
                document.getElementById('form-blood-group').value = prof.blood_group || '';
                document.getElementById('form-aadhaar').value = prof.aadhaar_no || '';
                document.getElementById('form-current-address').value = row.snapshot_address || '';
                document.getElementById('form-permanent-address').value = '';

                // Disable password requirement for edits
                document.getElementById('form-password').required = false;
                document.getElementById('form-password').value = '';
                document.getElementById('form-password').placeholder = 'Leave blank to keep existing password';

                const isStudent = row.role === 'STUDENT';
                const pSection = document.getElementById('parent-details-section');
                const pCommGroup = document.getElementById('parent-comm-group');
                if (isStudent) {
                    pSection.classList.remove('hidden');
                    if (pCommGroup) pCommGroup.classList.remove('hidden');
                } else {
                    pSection.classList.add('hidden');
                    if (pCommGroup) pCommGroup.classList.add('hidden');
                }

                document.getElementById('admission-modal').classList.add('active');
            }

            async function restoreAdmission(id, type) {
                if (!confirm("Are you sure you want to restore this admission?")) return;

                const table = type === 'STUDENT' ? 'student_admissions' : 'staff_admissions';
                try {
                    const reqRes = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            action: 'update_record',
                            data: { table: table, id: id, payload: { deleted_at: null } }
                        })
                    });
                    const resData = await reqRes.json();
                    const error = resData.success ? null : new Error(resData.error || "Unknown error");
                    if (error) throw error;

                    showToast("Admission restored successfully.", "success");

                    // Optimistic update
                    const item = admData.find(r => r.id === id);
                    if (item) {
                        item.deleted_at = null;
                        renderAdmissionsTable();
                    } else {
                        fetchAdmissions(true);
                    }
                } catch (e) {
                    showToast("Failed to restore: " + e.message, "error");
                }
            }

            async function deleteAdmission(id, type) {
                if (!confirm("Are you sure you want to delete this admission? This action cannot be undone.")) return;

                const table = type === 'STUDENT' ? 'student_admissions' : 'staff_admissions';
                try {
                    const reqRes = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            action: 'soft_delete_record',
                            data: { id: id, table: table }
                        })
                    });
                    const resData = await reqRes.json();
                    const error = resData.success ? null : new Error(resData.error || "Unknown error");
                    if (error) throw error;
                    if (resData && !resData.success) throw new Error(resData.error);

                    showToast("Admission deleted securely.", "success");

                    // Optimistic update: instant UI response, zero redundant fetch
                    const showDeleted = document.getElementById('adm-show-deleted')?.checked;
                    const itemIdx = admData.findIndex(r => r.id === id);
                    if (itemIdx !== -1) {
                        if (showDeleted) {
                            admData[itemIdx].deleted_at = new Date().toISOString();
                        } else {
                            admData.splice(itemIdx, 1);
                            admTotal = Math.max(0, admTotal - 1);
                        }
                        renderAdmissionsTable();
                    } else {
                        fetchAdmissions(true);
                    }
                } catch (e) {
                    showToast("Failed to delete: " + e.message, "error");
                }
            }

            async function submitAdmissionForm() {
                const btn = document.getElementById('btn-submit-admission');
                const errEl = document.getElementById('adm-form-error');
                errEl.style.display = 'none';

                const editId = document.getElementById('form-edit-mode').value;
                const profileId = document.getElementById('form-profile-id').value;

                const payload = {
                    institute_id: document.getElementById('form-institute').value || document.getElementById('adm-filter-institute').value,
                    academic_year_id: document.getElementById('form-year').value || document.getElementById('adm-filter-year').value,
                    role: document.getElementById('form-role').value,
                    full_name: document.getElementById('form-name').value,
                    email: document.getElementById('form-email').value,
                    password: document.getElementById('form-password').value,
                    phone: document.getElementById('form-phone').value,
                    dob: document.getElementById('form-dob').value,
                    gender: document.getElementById('form-gender').value,
                    blood_group: document.getElementById('form-blood-group').value,
                    aadhaar_no: document.getElementById('form-aadhaar').value,
                    current_address: document.getElementById('form-current-address').value,
                    permanent_address: document.getElementById('form-permanent-address').value,
                    register_no: document.getElementById('form-register-no').value.trim() || undefined,
                    admission_no: document.getElementById('form-admission-no').value.trim() || undefined,
                    parent_phone: document.getElementById('form-parent-comm').value.trim() || undefined,
                };

                if (!editId) {
                    const hasAuthIdentifier = !!(payload.phone || payload.email);
                    if (!payload.institute_id || !payload.academic_year_id || !payload.role || !payload.full_name || !hasAuthIdentifier || !payload.password) {
                        errEl.textContent = 'Please fill all required fields: Full Name, Role, Password, and at least Mobile Number (1st priority) or Email.';
                        errEl.style.display = 'block';
                        const modalBody = document.querySelector('#admission-modal .modal-body');
                        if (modalBody) modalBody.scrollTop = 0;
                        return;
                    }
                    if (payload.email && !payload.email.includes('@')) {
                        errEl.textContent = 'Please enter a valid email address.';
                        errEl.style.display = 'block';
                        const modalBody = document.querySelector('#admission-modal .modal-body');
                        if (modalBody) modalBody.scrollTop = 0;
                        return;
                    }
                    if (payload.role === 'PARENT' && !payload.phone) {
                        errEl.textContent = 'Phone Number is strictly required for Parent accounts (it acts as their default password).';
                        errEl.style.display = 'block';
                        const modalBody = document.querySelector('#admission-modal .modal-body');
                        if (modalBody) modalBody.scrollTop = 0;
                        return;
                    }
                } else {
                    // In Edit mode, if they leave fields empty, we just pass nulls for those so we don't overwrite with empty strings
                    payload.full_name = payload.full_name || null;
                    payload.email = payload.email || null;
                    payload.phone = payload.phone || null;
                    payload.dob = payload.dob || null;
                    payload.gender = payload.gender || null;
                    payload.blood_group = payload.blood_group || null;
                    payload.aadhaar_no = payload.aadhaar_no || null;
                    payload.parent_phone = payload.parent_phone || null;
                }

                const manualAdmNo = document.getElementById('form-admission-no').value.trim();
                const manualRegNo = document.getElementById('form-register-no').value.trim();

                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Submitting...';


                try {
                    if (editId) {
                        // EDIT MODE
                        // 1. Prepare Profile & Password update payload
                        const updatePayload = {
                            action: 'admin_update_profile_and_password',
                            p_profile_id: profileId,
                            p_academic_year_id: payload.academic_year_id,
                            p_institute_id: payload.institute_id
                        };
                        if (payload.full_name) updatePayload.p_full_name = payload.full_name;
                        if (payload.email) updatePayload.p_email = payload.email;
                        if (payload.phone) updatePayload.p_phone = payload.phone;
                        if (payload.dob) updatePayload.p_dob = payload.dob;
                        if (payload.gender) updatePayload.p_gender = payload.gender;
                        if (payload.blood_group) updatePayload.p_blood_group = payload.blood_group;
                        if (payload.aadhaar_no) updatePayload.p_aadhaar_no = payload.aadhaar_no;
                        if (payload.parent_phone) updatePayload.p_parent_phone = payload.parent_phone;
                        if (payload.register_no) updatePayload.p_register_no = payload.register_no;
                        if (payload.password) updatePayload.p_new_password = payload.password;

                        // 2. Prepare Admission record payload
                        const table = payload.role === 'STUDENT' ? 'student_admissions' : 'staff_admissions';
                        const editAdmNo = document.getElementById('form-admission-no').value.trim();
                        const admPayload = { 
                            admission_no: editAdmNo || undefined,
                            institute_id: payload.institute_id,
                            academic_year_id: payload.academic_year_id
                        };
                        if (payload.role !== 'STUDENT') {
                            admPayload.role = payload.role;
                            if (payload.register_no) {
                                admPayload.employee_code = payload.register_no;
                                admPayload.register_no = payload.register_no;
                            }
                        } else if (payload.current_address) {
                            admPayload.snapshot_address = payload.current_address;
                        }

                        // Parallel execution: profile update and admission record update
                        const [reqResProf, reqResAdm] = await Promise.all([
                            fetch(`${SUPABASE_URL}/functions/v1/api`, {
                                method: 'POST',
                                headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                                body: JSON.stringify(updatePayload)
                            }),
                            fetch(`${SUPABASE_URL}/functions/v1/api`, {
                                method: 'POST',
                                headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    action: 'update_record',
                                    data: {
                                        table: table,
                                        id: editId,
                                        payload: admPayload
                                    }
                                })
                            })
                        ]);

                        const [profRes, admRes] = await Promise.all([
                            reqResProf.json().catch(() => ({})),
                            reqResAdm.json().catch(() => ({}))
                        ]);

                        if (!profRes.success) throw new Error(profRes.error || "Profile update failed");
                        if (!admRes.success) throw new Error(admRes.error || "Admission record update failed");

                        // Optimistic in-memory update for instant responsiveness
                        const cachedItem = admData.find(r => r.id === editId);
                        if (cachedItem) {
                            if (editAdmNo) cachedItem.admission_no = editAdmNo;
                            if (payload.role && payload.role !== 'STUDENT') cachedItem.role = payload.role;
                            if (cachedItem.profiles) {
                                if (payload.full_name) cachedItem.profiles.full_name = payload.full_name;
                                if (payload.email) cachedItem.profiles.email = payload.email;
                                if (payload.phone) cachedItem.profiles.phone = payload.phone;
                                if (payload.gender) cachedItem.profiles.gender = payload.gender;
                                if (payload.dob) cachedItem.profiles.dob = payload.dob;
                                if (payload.blood_group) cachedItem.profiles.blood_group = payload.blood_group;
                                if (payload.aadhaar_no) cachedItem.profiles.aadhaar_no = payload.aadhaar_no;
                                if (payload.parent_phone) cachedItem.profiles.parent_phone = payload.parent_phone;
                                if (payload.register_no) cachedItem.profiles.register_no = payload.register_no;
                            }
                            window.admissionsMap[editId] = cachedItem;
                            renderAdmissionsTable();
                        }

                        if (payload.password) {
                            showToast("Profile and Password updated securely!", "success");
                        } else {
                            showToast('Admission updated securely!', "success");
                        }

                    } else {
                        // CREATE MODE
                        let parentEmail = document.getElementById('form-parent-email')?.value.trim();
                        let parentName = document.getElementById('form-parent-name')?.value.trim();

                        payload.action = 'create_user';
                        if (payload.role === 'STUDENT' && (parentEmail || parentName)) {
                            payload.parent_email = parentEmail;
                        } else if (payload.role === 'PARENT') {
                            const sEmail = document.getElementById('form-parent-student-email').value.trim();
                            const relationship = document.getElementById('form-parent-relationship').value;
                            if (!sEmail || !relationship) {
                                errEl.textContent = 'Student Email and Relationship are required to create a Parent.';
                                errEl.style.display = 'block';
                                btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-floppy-disk" style="font-size:16px;"></i> <span id="submit-btn-text">Save Admission</span>';
                                return;
                            }
                            const { data: sProfile, error: sErr } = await supabase.from('profiles').select('id').eq('email', sEmail).single();
                            if (sErr || !sProfile) {
                                errEl.textContent = 'Could not find a student with that email address.';
                                errEl.style.display = 'block';
                                btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-floppy-disk" style="font-size:16px;"></i> <span id="submit-btn-text">Save Admission</span>';
                                return;
                            }
                            payload.student_profile_id = sProfile.id;
                            payload.relationship = relationship;
                        }

                        const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                            method: 'POST',
                            headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                            body: JSON.stringify(payload)
                        });
                        const result = await res.json();
                        if (!result.success) throw new Error(result.error);

                        showToast('User created successfully!', "success");
                    }

                    // Show Success Animation on Button
                    btn.innerHTML = '<i class="fa-solid fa-circle-check" style="color: white; font-size:18px;"></i> <span style="font-weight: 800;">Saved!</span>';
                    btn.style.backgroundColor = 'var(--success-color)';
                    btn.style.transform = 'scale(1.05)';

                    setTimeout(() => {
                        btn.style.transform = 'scale(1)';
                        btn.style.backgroundColor = '';
                        btn.innerHTML = '<i class="fa-solid fa-floppy-disk" style="font-size:16px;"></i> <span id="submit-btn-text">Save Admission</span>';
                        btn.disabled = false;
                        closeAdmissionModal();
                        if (!editId) {
                            admPage = 1; // Show new admission at top of page 1
                        }
                        lastAdmFilterKey = null; // Invalidate cache so fresh data loads
                        fetchAdmissions(true);
                    }, 350);

                } catch (err) {
                    errEl.textContent = err.message;
                    errEl.style.display = 'block';
                    // Scroll to error so user can see it
                    const modalBody = document.querySelector('#admission-modal .modal-body');
                    if (modalBody) modalBody.scrollTop = 0;

                    btn.disabled = false;
                    btn.innerHTML = '<i class="fa-solid fa-floppy-disk" style="font-size:16px;"></i> <span id="submit-btn-text">' + (editId ? 'Update Admission' : 'Save Admission') + '</span>';

                }
            }

            // ==========================================
            // DEPARTMENT ASSIGNMENTS MODULE
            // ==========================================

            let targetStaffForAssignment = null;
            let deptStaffPage = 1;
            let deptStaffPerPage = 10;
            let deptStaffTotal = 0;
            let deptStaffRequestId = 0;
            window.deptStaffMap = {};
            window.lastDeptStaffFilterKey = '';
            window.deptStaffLoaded = false;

            function initDepartmentAssignmentsModule() {
                const deptInst = document.getElementById('dept-filter-institute');
                if (deptInst && deptInst.value) updateYearDropdown(deptInst.value, 'dept-filter-year');

                // Hide role filter for HOD
                if (currentRole === 'HOD') {
                    const roleEl = document.getElementById('dept-filter-role');
                    if (roleEl) roleEl.closest('.filter-group').style.display = 'none';
                }

                const searchEl = document.getElementById('dept-staff-search');
                if (searchEl) {
                    searchEl.addEventListener('input', debounce(() => {
                        deptStaffPage = 1;
                        fetchStaffForAssignments();
                    }, 350));
                }

                document.getElementById('dept-prev')?.addEventListener('click', () => {
                    if (deptStaffPage > 1) {
                        deptStaffPage--;
                        fetchStaffForAssignments();
                    }
                });
                document.getElementById('dept-next')?.addEventListener('click', () => {
                    const totalPages = Math.ceil(deptStaffTotal / deptStaffPerPage) || 1;
                    if (deptStaffPage < totalPages) {
                        deptStaffPage++;
                        fetchStaffForAssignments();
                    }
                });

                document.getElementById('dept-filter-institute')?.addEventListener('change', (e) => {
                    updateYearDropdown(e.target.value, 'dept-filter-year');
                    closeDeptAssignmentModal();
                    deptStaffPage = 1;
                    fetchStaffForAssignments();
                });

                document.getElementById('dept-filter-year')?.addEventListener('change', () => {
                    deptStaffPage = 1;
                    fetchStaffForAssignments();
                });

                document.getElementById('dept-filter-role')?.addEventListener('change', () => {
                    deptStaffPage = 1;
                    fetchStaffForAssignments();
                });

                document.getElementById('btn-save-departments')?.addEventListener('click', saveDepartmentAssignments);
            }

            async function fetchStaffForAssignments() {
                const instId = document.getElementById('dept-filter-institute')?.value || '';
                const yearId = document.getElementById('dept-filter-year')?.value || '';
                const role = document.getElementById('dept-filter-role')?.value || '';
                const searchInput = document.getElementById('dept-staff-search')?.value.trim() || '';
                const tbody = document.getElementById('dept-staff-table-body');

                if (!tbody) return;

                if (!instId || !yearId) {
                    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 3rem 2rem; color: #64748b; font-weight: 500;">Select Institute and Academic Year to view staff assignments.</td></tr>';
                    const pageInfo = document.getElementById('dept-pagination-info');
                    if (pageInfo) pageInfo.textContent = 'Waiting for filters...';
                    const countHeader = document.getElementById('dept-staff-count-header');
                    if (countHeader) countHeader.textContent = '0 staff';
                    const prevBtn = document.getElementById('dept-prev');
                    if (prevBtn) prevBtn.disabled = true;
                    const nextBtn = document.getElementById('dept-next');
                    if (nextBtn) nextBtn.disabled = true;
                    return;
                }

                const thisRequestId = ++deptStaffRequestId;
                const currentFilterKey = `${instId}|${yearId}|${role}|${searchInput}|${deptStaffPage}`;

                tbody.innerHTML = `
                    <tr><td colspan="5" style="text-align: center; padding: 2rem;">
                        <div class="skeleton skeleton-text" style="height: 20px; width: 60%; margin: 0.5rem auto;"></div>
                        <div class="skeleton skeleton-text" style="height: 20px; width: 80%; margin: 0.5rem auto;"></div>
                    </td></tr>`;

                try {
                    const deptMap = {};
                    if (cache.departments && cache.departments.length > 0) {
                        cache.departments.forEach(d => { if (d.institute_id === instId) deptMap[d.id] = d.department_name; });
                    } else {
                        const { data: allDepts } = await supabase.from('departments').select('id, department_name').eq('institute_id', instId).is('deleted_at', null);
                        if (allDepts) allDepts.forEach(d => deptMap[d.id] = d.department_name);
                    }

                    let query = supabase.from('staff_admissions')
                        .select('id, admission_no, role, profiles:profiles!staff_admissions_profile_id_fkey(id, full_name, email), department_assignments(deleted_at, department_id, academic_year_id)', { count: 'exact' })
                        .eq('institute_id', instId)
                        .eq('academic_year_id', yearId)
                        .is('deleted_at', null);

                    if (role) {
                        query = query.eq('role', role);
                    } else {
                        query = query.in('role', ['HOD', 'ADMIN']);
                    }

                    if (searchInput) {
                        query = query.or(`snapshot_name.ilike.%${searchInput}%,snapshot_email.ilike.%${searchInput}%,admission_no.ilike.%${searchInput}%,snapshot_phone.ilike.%${searchInput}%`);
                    }

                    const start = (deptStaffPage - 1) * deptStaffPerPage;
                    const end = start + deptStaffPerPage - 1;
                    query = query.range(start, end).order('created_at', { ascending: false });

                    const { data, error, count } = await query;
                    if (thisRequestId !== deptStaffRequestId) return;
                    if (error) throw error;

                    deptStaffTotal = count || 0;
                    window.lastDeptStaffFilterKey = currentFilterKey;
                    window.deptStaffLoaded = true;

                    if (!data || data.length === 0) {
                        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 3rem;">No staff found matching filters.</td></tr>';
                        document.getElementById('dept-pagination-info').textContent = 'Showing 0 results';
                        document.getElementById('dept-staff-count-header').textContent = '0 staff';
                        document.getElementById('dept-prev').disabled = true;
                        document.getElementById('dept-next').disabled = true;
                        return;
                    }

                    window.deptStaffMap = {};
                    data.forEach(staff => {
                        window.deptStaffMap[staff.id] = staff;
                    });

                    tbody.innerHTML = data.map(staff => {
                        const activeDepts = (staff.department_assignments || []).filter(d => !d.deleted_at && (!d.academic_year_id || d.academic_year_id === yearId));
                        const deptsHtml = activeDepts.length > 0 
                            ? activeDepts.map(d => `<span style="display: inline-block; padding: 4px 10px; background: #f1f5f9; color: #475569; border-radius: 20px; font-size: 0.75rem; font-weight: 600; margin-right: 4px; margin-bottom: 4px; border: 1px solid #e2e8f0;">${deptMap[d.department_id] || 'Unknown Dept'}</span>`).join('')
                            : '<span style="color: #94a3b8; font-size: 13px; font-weight: 500;">None assigned</span>';
                        
                        let roleBadge = '';
                        if (staff.role === 'ADMIN') roleBadge = '<span class="role-badge role-admin" style="background: #eef2ff; color: #4f46e5; border: 1px solid #e0e7ff; padding: 4px 10px; border-radius: 20px; font-size: 0.75rem; font-weight: 600; display: inline-flex; align-items: center; gap: 6px;"><span style="width:6px; height:6px; border-radius:50%; background:#4f46e5;"></span> Admin</span>';
                        else if (staff.role === 'HOD') roleBadge = '<span class="role-badge role-hod" style="background: #fdf4ff; color: #c026d3; border: 1px solid #fae8ff; padding: 4px 10px; border-radius: 20px; font-size: 0.75rem; font-weight: 600; display: inline-flex; align-items: center; gap: 6px;"><span style="width:6px; height:6px; border-radius:50%; background:#c026d3;"></span> HOD</span>';
                        else roleBadge = `<span class="badge badge-green">${staff.role}</span>`;

                        return `
            <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.2s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#fff'">
                <td style="padding: 16px 20px; font-weight: 700; color: #0f172a; font-size: 0.9rem; vertical-align: top;">${staff.admission_no || '-'}</td>
                <td style="padding: 16px 20px; vertical-align: top;">
                    <div style="font-weight: 700; color: #1e293b; font-size: 0.95rem; line-height: 1.2;">${staff.profiles?.full_name || 'N/A'}</div>
                    <div style="color: #64748b; font-size: 0.8rem; margin-top: 4px;">${staff.profiles?.email || 'N/A'}</div>
                </td>
                <td style="padding: 16px 20px; vertical-align: top;">
                    ${roleBadge}
                </td>
                <td style="padding: 16px 20px; vertical-align: top;">
                    <div style="display: flex; flex-wrap: wrap; gap: 4px;">${deptsHtml}</div>
                </td>
                <td style="padding: 16px 20px; text-align: right; vertical-align: top;">
                  <div style="display:flex; gap:0.5rem; justify-content:flex-end;">
                    <button class="btn btn-outline" style="padding: 6px 10px; font-size: 14px; border-radius: 6px; border: 1px solid #e2e8f0; color: #64748b; background: white; cursor: pointer; transition: all 0.2s;" onmouseover="this.style.color='#6d28d9'; this.style.borderColor='#6d28d9';" onmouseout="this.style.color='#64748b'; this.style.borderColor='#e2e8f0';" onclick="loadDepartmentsForStaff('${staff.id}')" title="Assign Departments"><i class="fa-solid fa-sitemap"></i></button>
                    <button class="btn btn-outline" style="padding: 6px 10px; font-size: 14px; border-radius: 6px; border: 1px solid #e2e8f0; color: #ef4444; background: white; cursor: pointer; transition: all 0.2s;" onmouseover="this.style.backgroundColor='#fef2f2';" onmouseout="this.style.backgroundColor='white';" onclick="deleteDepartmentAssignment('${staff.id}')" title="Delete Assignments"><i class="fa-regular fa-trash-can"></i></button>
                  </div>
                </td>
            </tr>`;
                    }).join('');

                    const totalPages = Math.ceil(deptStaffTotal / deptStaffPerPage) || 1;
                    const startDisp = (deptStaffPage - 1) * deptStaffPerPage + 1;
                    const endDisp = Math.min(deptStaffPage * deptStaffPerPage, deptStaffTotal);
                    document.getElementById('dept-staff-count-header').textContent = `${deptStaffTotal} staff`;
                    document.getElementById('dept-pagination-info').innerHTML = `<span style="font-weight: 500;">Page ${deptStaffPage} of ${totalPages}</span> <span style="color: var(--text-muted); margin-left: 0.5rem;">(Showing ${deptStaffTotal > 0 ? startDisp : 0}-${endDisp} of ${deptStaffTotal})</span>`;
                    document.getElementById('dept-prev').disabled = deptStaffPage <= 1;
                    document.getElementById('dept-next').disabled = deptStaffPage >= totalPages;
                } catch (err) {
                    if (thisRequestId !== deptStaffRequestId) return;
                    console.error(err);
                    tbody.innerHTML = '<tr><td colspan="5" class="error-msg" style="text-align:center; padding: 2rem;">Error loading staff data.</td></tr>';
                }
            }

            async function deleteDepartmentAssignment(staffAdmissionId) {
                if (!confirm("Are you sure you want to remove ALL department assignments for this user?")) return;
                try {
                    const instId = document.getElementById('dept-filter-institute').value;
                    const yearId = document.getElementById('dept-filter-year').value;

                    const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            action: 'assign_department',
                            data: {
                                staff_admission_id: staffAdmissionId,
                                department_ids: [],
                                institute_id: instId,
                                academic_year_id: yearId
                            }
                        })
                    });
                    const result = await res.json();
                    if (!result.success) throw new Error(result.error);

                    showToast("Assignments deleted successfully.", "success");
                    if (window.deptStaffMap[staffAdmissionId]) {
                        window.deptStaffMap[staffAdmissionId].department_assignments = [];
                    }
                    fetchStaffForAssignments();
                } catch (e) {
                    showToast("Failed to delete assignments: " + e.message, "error");
                }
            }

            window.closeDeptAssignmentModal = function () {
                document.getElementById('dept-assignment-modal').classList.remove('active');
                targetStaffForAssignment = null;
            };

            window.updateDeptSelectionCounter = function() {
                const total = document.querySelectorAll('#departments-checkboxes input[type="checkbox"]').length;
                const checked = document.querySelectorAll('#departments-checkboxes input[type="checkbox"]:checked').length;
                const counter = document.getElementById('dept-selection-counter');
                if (counter) {
                    counter.textContent = `${checked} of ${total} selected`;
                }
            };

            window.filterModalDepartments = function(searchTerm) {
                const q = (searchTerm || '').toLowerCase().trim();
                const items = document.querySelectorAll('#departments-checkboxes .checkbox-item');
                items.forEach(item => {
                    const name = item.getAttribute('data-dept-name') || '';
                    const code = item.getAttribute('data-dept-code') || '';
                    if (!q || name.includes(q) || code.includes(q)) {
                        item.style.display = 'flex';
                    } else {
                        item.style.display = 'none';
                    }
                });
            };

            window.toggleAllModalDepartments = function(selectAll) {
                const checkboxes = document.querySelectorAll('#departments-checkboxes .checkbox-item:not([style*="display: none"]) input[type="checkbox"]');
                checkboxes.forEach(cb => {
                    cb.checked = !!selectAll;
                });
                window.updateDeptSelectionCounter();
            };

            async function loadDepartmentsForStaff(staffAdmissionId) {
                const staff = window.deptStaffMap[staffAdmissionId] || {};
                const prof = staff.profiles || {};
                targetStaffForAssignment = staffAdmissionId;

                const name = prof.full_name || staff.snapshot_name || 'Staff Member';
                document.getElementById('assign-target-name').textContent = name;
                document.getElementById('assign-target-email').textContent = prof.email || staff.snapshot_email || 'No email registered';
                document.getElementById('assign-target-admission-no').textContent = staff.admission_no || 'N/A';

                // Avatar initials
                const initials = name.split(' ').filter(Boolean).map(n => n[0]).slice(0, 2).join('').toUpperCase() || 'ST';
                document.getElementById('assign-target-avatar').textContent = initials;

                // Role badge
                const role = staff.role || 'STAFF';
                const roleBadge = document.getElementById('assign-target-role-badge');
                if (roleBadge) {
                    roleBadge.innerHTML = `<span style="width: 6px; height: 6px; border-radius: 50%; background: ${role === 'ADMIN' ? '#4f46e5' : '#c026d3'};"></span> ${role}`;
                    roleBadge.style.background = (role === 'ADMIN' ? '#e0e7ff' : '#fdf4ff');
                    roleBadge.style.color = (role === 'ADMIN' ? '#4338ca' : '#a21caf');
                }

                // Academic year label
                const yearSelect = document.getElementById('dept-filter-year');
                const yearText = yearSelect?.options[yearSelect.selectedIndex]?.text || 'Current Year';
                document.getElementById('assign-target-year').textContent = yearText;

                // Reset modal search
                const modalSearch = document.getElementById('dept-modal-search');
                if (modalSearch) modalSearch.value = '';

                document.getElementById('dept-assignment-modal').classList.add('active');
                const container = document.getElementById('departments-checkboxes');
                document.getElementById('departments-loading').classList.remove('hidden');
                container.innerHTML = '';

                try {
                    const instId = document.getElementById('dept-filter-institute').value;
                    const yearId = document.getElementById('dept-filter-year').value;

                    // Fetch all active departments for this institute/year
                    let { data: allDepts, error: deptErr } = await supabase.from('departments')
                        .select('id, department_name, department_code')
                        .eq('institute_id', instId).eq('academic_year_id', yearId).is('deleted_at', null);

                    if (deptErr) throw deptErr;
                    // Scope by assigned departments for ADMIN/HOD
                    if (currentRole === 'HOD') {
                        if (currentDepartmentIds && currentDepartmentIds.length > 0) {
                            allDepts = (allDepts || []).filter(d => currentDepartmentIds.includes(d.id));
                        } else {
                            allDepts = [];
                        }
                    }

                    // Fetch existing assignments for this staff in this academic year
                    const { data: existing, error: existErr } = await supabase.from('department_assignments')
                        .select('department_id')
                        .eq('staff_admission_id', staffAdmissionId)
                        .eq('academic_year_id', yearId)
                        .is('deleted_at', null);

                    if (existErr) throw existErr;

                    const assignedSet = new Set((existing || []).map(e => e.department_id));

                    if (!allDepts || allDepts.length === 0) {
                        container.innerHTML = '<p style="color: var(--text-muted); font-size: 14px; grid-column: 1 / -1; text-align: center; padding: 3rem;">No departments configured for this institute and academic year.</p>';
                    } else {
                        container.innerHTML = allDepts.map(d => `
                            <label class="checkbox-item" data-dept-name="${(d.department_name || '').toLowerCase()}" data-dept-code="${(d.department_code || '').toLowerCase()}" style="display: flex; align-items: center; justify-content: space-between; padding: 14px 18px; border-radius: 12px; transition: all 0.2s;">
                                <div style="display: flex; align-items: center; gap: 12px;">
                                    <input type="checkbox" value="${d.id}" ${assignedSet.has(d.id) ? 'checked' : ''} onchange="updateDeptSelectionCounter()">
                                    <span style="font-size: 0.95rem; font-weight: 600; color: #1e293b;">${d.department_name}</span>
                                </div>
                                <span style="background: #e0e7ff; color: #4338ca; font-size: 0.75rem; font-weight: 700; padding: 3px 10px; border-radius: 6px; border: 1px solid #c7d2fe; letter-spacing: 0.5px;">${d.department_code || 'DEPT'}</span>
                            </label>
                        `).join('');
                    }
                    window.updateDeptSelectionCounter();
                } catch (err) {
                    console.error(err);
                    container.innerHTML = '<div class="error-msg" style="grid-column: 1 / -1; padding: 2rem; text-align: center;">Error loading departments: ' + err.message + '</div>';
                } finally {
                    document.getElementById('departments-loading').classList.add('hidden');
                }
            }

            async function saveDepartmentAssignments() {
                if (!targetStaffForAssignment) return;

                const btn = document.getElementById('btn-save-departments');
                if (btn.disabled) return;
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

                try {
                    const instId = document.getElementById('dept-filter-institute').value;
                    const yearId = document.getElementById('dept-filter-year').value;

                    const checkboxes = document.querySelectorAll('#departments-checkboxes input[type="checkbox"]:checked');
                    const checkedDeptIds = Array.from(checkboxes).map(cb => cb.value);

                    const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            action: 'assign_department',
                            data: {
                                staff_admission_id: targetStaffForAssignment,
                                department_ids: checkedDeptIds,
                                institute_id: instId,
                                academic_year_id: yearId
                            }
                        })
                    });
                    const result = await res.json();
                    if (!result.success) throw new Error(result.error);

                    showToast('Department assignments saved successfully!', "success");
                    if (window.deptStaffMap[targetStaffForAssignment]) {
                        window.deptStaffMap[targetStaffForAssignment].department_assignments = checkedDeptIds.map(dId => ({ department_id: dId, academic_year_id: yearId }));
                    }
                    window.closeDeptAssignmentModal();
                    fetchStaffForAssignments(); // refresh table
                } catch (err) {
                    showToast('Error saving assignments: ' + err.message, "error");
                } finally {
                    btn.disabled = false;
                    btn.innerHTML = '<i class="fa-solid fa-floppy-disk" style="font-size:16px;"></i> Save Assignments';
                }
            }


            // ==========================================
            // TEACHER ASSIGNMENTS MODULE
            // ==========================================

            let taQueue = [];


            // Utils
            function populateDropdown(id, dataList, nameField, includeAll = false, allText = 'All') {
                const el = document.getElementById(id);
                if (!el) return;
                if (!dataList || dataList.length === 0) {
                    el.innerHTML = '<option value="">No options available</option>';
                    el.disabled = true;
                    return;
                }
                let opts = '<option value="">Select Option</option>';
                if (includeAll) {
                    opts = '<option value="">' + allText + '</option>';
                }
                el.innerHTML = opts + dataList.map(d => `<option value="${d.id}">${d[nameField]}</option>`).join('');
                el.disabled = false;
            }

            function initTeacherAssignmentsModule() {
                // Populate year dropdown if institute is already auto-selected
                const taInst = document.getElementById('ta-filter-institute');
                if (taInst.value) updateYearDropdown(taInst.value, 'ta-filter-year');

                document.getElementById('ta-filter-institute').addEventListener('change', (e) => {
                    updateYearDropdown(e.target.value, 'ta-filter-year');
                    document.getElementById('ta-create-dept').innerHTML = '<option value="">Select Department</option>';
                    document.getElementById('ta-create-class').innerHTML = '<option value="">Select Class</option>'; document.getElementById('ta-create-class').disabled = true;
                    document.getElementById('ta-create-sem').innerHTML = '<option value="">Select Semester</option>'; document.getElementById('ta-create-sem').disabled = true;
                    document.getElementById('ta-create-subject').innerHTML = '<option value="">Select Subject</option>'; document.getElementById('ta-create-subject').disabled = true;
                    document.getElementById('ta-create-batch').innerHTML = '<option value="">Select Batch</option>'; document.getElementById('ta-create-batch').disabled = true;

                    document.getElementById('ta-search-teacher').value = '';
                    document.getElementById('ta-selected-teacher').textContent = '';
                    document.getElementById('ta-selected-teacher-id').value = '';
                    taQueue = [];
                    renderTaQueue();

                    document.getElementById('ta-view-search-teacher').value = '';
                    document.getElementById('ta-view-selected-profile-id').value = '';
                    window.taPage = 0;
                    fetchTeacherAssignments();
                });

                document.getElementById('ta-filter-year').addEventListener('change', (e) => {
                    const instId = document.getElementById('ta-filter-institute').value;
                    if (instId && e.target.value) {
                        populateDropdown('ta-create-dept', getDeptsForInstitute(instId), 'department_name');
                        window.taPage = 0;
                        fetchTeacherAssignments();
                    }
                });



                const searchInput = document.getElementById('ta-search-teacher');
                const searchResults = document.getElementById('ta-search-results');

                searchInput.addEventListener('input', debounce(async (e) => {
                    const query = e.target.value.trim();
                    const instId = document.getElementById('ta-filter-institute').value;
                    const yearId = document.getElementById('ta-filter-year').value;

                    if (!instId || !yearId) {
                        showToast("Please select Institute and Year first.", "error");
                        return;
                    }

                    if (query.length < 2) {
                        searchResults.classList.add('hidden');
                        return;
                    }

                    try {
                        const { data, error } = await supabase.from('staff_admissions')
                            .select('profile_id, admission_no, profiles:profiles!staff_admissions_profile_id_fkey!inner(full_name, email)')
                            .ilike('profiles.full_name', `%${query}%`)
                            .eq('institute_id', instId)
                            .eq('role', 'TEACHER')
                            .is('deleted_at', null)
                            .limit(10);

                        if (error) throw error;

                        if (!data || data.length === 0) {
                            searchResults.innerHTML = '<div class="autocomplete-item"><span style="color:var(--text-muted);">No active teachers found matching search.</span></div>';
                        } else {
                            searchResults.innerHTML = data.map(t => `
                    <div class="autocomplete-item" onclick="selectTeacher('${t.profile_id}', '${t.profiles?.full_name?.replace(/'/g, "\\'") || 'Unknown'}', '${t.admission_no || ''}', '${t.profiles?.email || ''}')">
                        <strong>${t.profiles?.full_name || 'Unknown'}</strong>
                        <span>ID: ${t.admission_no || '-'} | ${t.profiles?.email || 'No email'}</span>
                    </div>
                `).join('');
                        }
                        searchResults.classList.remove('hidden');
                    } catch (err) {
                        console.error(err);
                    }
                }, 300));

                document.addEventListener('click', (e) => {
                    if (!searchInput.contains(e.target) && !searchResults.contains(e.target)) {
                        searchResults.classList.add('hidden');
                    }
                });

                document.getElementById('ta-create-dept').addEventListener('change', (e) => {
                    populateDropdown('ta-create-class', cache.classes.filter(c => c.department_id === e.target.value), 'class_name');
                    document.getElementById('ta-create-sem').innerHTML = '<option value="">Select Semester</option>'; document.getElementById('ta-create-sem').disabled = true;
                    document.getElementById('ta-create-subject').innerHTML = '<option value="">Select Subject</option>'; document.getElementById('ta-create-subject').disabled = true;
                    document.getElementById('ta-create-batch').innerHTML = '<option value="">Select Batch</option>'; document.getElementById('ta-create-batch').disabled = true;
                    validateTaForm();
                });

                document.getElementById('ta-create-class').addEventListener('change', (e) => {
                    populateDropdown('ta-create-sem', cache.semesters.filter(c => c.class_id === e.target.value), 'semester_name');
                    document.getElementById('ta-create-subject').innerHTML = '<option value="">Select Subject</option>'; document.getElementById('ta-create-subject').disabled = true;
                    document.getElementById('ta-create-batch').innerHTML = '<option value="">Select Batch</option>'; document.getElementById('ta-create-batch').disabled = true;
                    validateTaForm();
                });

                document.getElementById('ta-create-sem').addEventListener('change', (e) => {
                    populateDropdown('ta-create-subject', cache.subjects.filter(c => c.semester_id === e.target.value), 'subject_name');
                    populateDropdown('ta-create-batch', cache.batches.filter(c => c.semester_id === e.target.value), 'batch_name', false, '');
                    validateTaForm();
                });

                document.getElementById('ta-create-subject').addEventListener('change', validateTaForm);
                document.getElementById('ta-create-batch').addEventListener('change', validateTaForm);
                document.getElementById('btn-add-ta-queue').addEventListener('click', addToTaQueue);
                document.getElementById('btn-save-bulk-ta').addEventListener('click', saveBulkTeacherAssignments);

                // Toggle assignment form
                const btnShowTaForm = document.getElementById('btn-show-ta-form');
                const taModal = document.getElementById('ta-modal');

                btnShowTaForm.addEventListener('click', () => {
                    const filterInst = document.getElementById('ta-filter-institute').value;
                    const filterYear = document.getElementById('ta-filter-year').value;
                    
                    document.getElementById('ta-create-inst').innerHTML = document.getElementById('ta-filter-institute').innerHTML;
                    document.getElementById('ta-create-year').innerHTML = document.getElementById('ta-filter-year').innerHTML;
                    document.getElementById('ta-create-inst').value = filterInst;
                    document.getElementById('ta-create-year').value = filterYear;

                    if (filterInst && filterYear) {
                         populateDropdown('ta-create-dept', getDeptsForInstitute(filterInst), 'department_name');
                    }
                    
                    document.getElementById('ta-search-teacher-container').style.display = 'block';
                    document.getElementById('ta-selected-teacher-card').style.display = 'none';
                    document.getElementById('ta-selected-teacher-id').value = '';
                    document.getElementById('ta-selected-teacher-email').value = '';
                    taQueue = [];
                    renderTaQueue();
                    validateTaForm();

                    taModal.classList.add('active');
                    taModal.style.display = 'flex';
                });

                document.getElementById('btn-hide-ta-form').addEventListener('click', () => {
                    taModal.classList.remove('active');
                    taModal.style.display = 'none';
                });
                document.getElementById('btn-cancel-ta-form').addEventListener('click', () => {
                    taModal.classList.remove('active');
                    taModal.style.display = 'none';
                });

                // Setup search button filtering for Existing Assignments table
                const searchViewInput = document.getElementById('ta-view-search-teacher');
                const searchViewResults = document.getElementById('ta-view-search-results');

                if (searchViewInput) {
                    searchViewInput.addEventListener('input', debounce(async (e) => {
                        const query = e.target.value.trim();
                        const instId = document.getElementById('ta-filter-institute').value;
                        const yearId = document.getElementById('ta-filter-year').value;

                        if (!instId || !yearId) {
                            showToast("Please select Institute and Year first.", "error");
                            return;
                        }

                        if (query.length < 2) {
                            if (searchViewResults) searchViewResults.classList.add('hidden');
                            if (query === '') {
                                document.getElementById('ta-view-selected-profile-id').value = '';
                                fetchTeacherAssignments();
                            }
                            return;
                        }

                        try {
                            const { data, error } = await supabase.from('staff_admissions')
                                .select('profile_id, admission_no, profiles:profiles!staff_admissions_profile_id_fkey!inner(full_name, email)')
                                .ilike('profiles.full_name', `%${query}%`)
                            .eq('institute_id', instId)
                            .eq('role', 'TEACHER')
                            .is('deleted_at', null)
                            .limit(10);

                        if (error) throw error;

                        if (!data || data.length === 0) {
                            searchViewResults.innerHTML = '<div class="autocomplete-item"><span style="color:var(--text-muted);">No active teachers found.</span></div>';
                        } else {
                            searchViewResults.innerHTML = data.map(t => `
                    <div class="autocomplete-item" onclick="selectTeacherView('${t.profile_id}', '${t.profiles?.full_name?.replace(/'/g, "\\'") || 'Unknown'}', '${t.admission_no || ''}')">
                        <strong>${t.profiles?.full_name || 'Unknown'}</strong>
                        <span>ID: ${t.admission_no || '-'}</span>
                    </div>
                `).join('');
                        }
                            if (searchViewResults) searchViewResults.classList.remove('hidden');
                        } catch (err) {
                            console.error(err);
                        }
                    }, 300));
                }

                document.addEventListener('click', (e) => {
                    if (searchViewInput && searchViewResults) {
                        if (!searchViewInput.contains(e.target) && !searchViewResults.contains(e.target)) {
                            searchViewResults.classList.add('hidden');
                        }
                    }
                });
            }

            window.selectTeacherView = function (id, name, admNo) {
                document.getElementById('ta-view-selected-profile-id').value = id;
                document.getElementById('ta-view-search-teacher').value = name;
                document.getElementById('ta-view-search-results').classList.add('hidden');
                window.taPage = 0;
                fetchTeacherAssignments();
            }

            window.selectTeacher = function (id, name, admNo, email) {
                document.getElementById('ta-selected-teacher-id').value = id;
                document.getElementById('ta-selected-teacher-email').value = email || '';
                
                document.getElementById('ta-selected-teacher-card').style.display = 'flex';
                document.getElementById('ta-search-teacher-container').style.display = 'none';

                const instSelect = document.getElementById('ta-create-inst');
                const instName = instSelect.options[instSelect.selectedIndex]?.text || '';

                document.getElementById('ta-selected-teacher').innerText = name;
                document.getElementById('ta-sel-email').innerText = email || 'No email';
                document.getElementById('ta-sel-inst').innerText = instName;
                if (document.getElementById('ta-sel-adm')) {
                    document.getElementById('ta-sel-adm').innerHTML = `<i class="fa-solid fa-id-badge" style="color: #6366f1;"></i> ID: ${admNo || 'N/A'}`;
                }
                
                const initials = name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'TC';
                document.getElementById('ta-sel-initials').innerText = initials;

                document.getElementById('ta-search-results').classList.add('hidden');
                document.getElementById('ta-search-teacher').value = '';
                validateTaForm();
            }

            function validateTaForm() {
                const profileId = document.getElementById('ta-selected-teacher-id').value;
                const deptId = document.getElementById('ta-create-dept').value;
                const classId = document.getElementById('ta-create-class').value;
                const semId = document.getElementById('ta-create-sem').value;
                const subjectId = document.getElementById('ta-create-subject').value;
                const batchId = document.getElementById('ta-create-batch').value;

                const btn = document.getElementById('btn-add-ta-queue');
                if (profileId && deptId && classId && semId && subjectId && batchId) {
                    btn.disabled = false;
                    btn.style.background = '#e0e7ff';
                    btn.style.color = '#4f46e5';
                    btn.style.borderColor = '#c7d2fe';
                } else {
                    btn.disabled = true;
                    btn.style.background = 'white';
                    btn.style.color = '#1e293b';
                    btn.style.borderColor = '#e2e8f0';
                }
            }

            function addToTaQueue() {
                const profileId = document.getElementById('ta-selected-teacher-id').value;
                const teacherEmail = document.getElementById('ta-selected-teacher-email').value;
                const teacherName = document.getElementById('ta-selected-teacher').innerText;

                const deptEl = document.getElementById('ta-create-dept');
                const classEl = document.getElementById('ta-create-class');
                const semEl = document.getElementById('ta-create-sem');
                const subjectEl = document.getElementById('ta-create-subject');
                const batchEl = document.getElementById('ta-create-batch');

                const item = {
                    profile_id: profileId,
                    teacher_email: teacherEmail,
                    teacher_name: teacherName,
                    department_id: deptEl.value,
                    department_name: deptEl.options[deptEl.selectedIndex].text,
                    class_id: classEl.value,
                    class_name: classEl.options[classEl.selectedIndex].text,
                    semester_id: semEl.value,
                    semester_name: semEl.options[semEl.selectedIndex].text,
                    subject_id: subjectEl.value,
                    subject_name: subjectEl.options[subjectEl.selectedIndex].text,
                    batch_id: batchEl.value,
                    batch_name: batchEl.options[batchEl.selectedIndex].text
                };

                const isDup = taQueue.some(q => q.profile_id === item.profile_id && q.subject_id === item.subject_id && q.batch_id === item.batch_id);
                if (isDup) {
                    showToast("This assignment is already in the queue.", "error");
                    return;
                }

                taQueue.push(item);
                renderTaQueue();

                document.getElementById('ta-create-subject').value = '';
                validateTaForm();
            }

            window.removeFromTaQueue = function (index) {
                taQueue.splice(index, 1);
                renderTaQueue();
            }

            function renderTaQueue() {
                const tbody = document.getElementById('ta-queue-body');
                const btn = document.getElementById('btn-save-bulk-ta');
                const countBadge = document.getElementById('ta-queue-count');

                countBadge.textContent = `${taQueue.length} ASSIGNMENT${taQueue.length === 1 ? '' : 'S'} QUEUED`;

                if (taQueue.length === 0) {
                    tbody.innerHTML = '<div style="text-align: center; color: #94a3b8; font-size: 0.9rem; padding: 36px 20px; border: 2px dashed #e2e8f0; border-radius: 14px; background: #fafbfc;"><i class="fa-solid fa-folder-open" style="font-size: 2rem; color: #cbd5e1; margin-bottom: 8px; display: block;"></i>No subjects staged in queue. Fill Step 2 details and click <strong>"Add to Staging Queue"</strong>.</div>';
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fa-solid fa-circle-check"></i> <span>Confirm & Assign</span>';
                    return;
                }

                tbody.innerHTML = taQueue.map((q, idx) => `
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 18px; background: white; border: 1.5px solid #e2e8f0; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.02); transition: all 0.2s;" onmouseover="this.style.borderColor='#c7d2fe'" onmouseout="this.style.borderColor='#e2e8f0'">
                    <div style="display: flex; gap: 8px; font-size: 0.82rem; color: #475569; align-items: center; flex-wrap: wrap;">
                        <span style="background: #eef2ff; color: #4338ca; font-weight: 700; padding: 2px 8px; border-radius: 6px; font-size: 0.72rem; border: 1px solid #c7d2fe;">${q.department_name}</span>
                        <span style="background: #f1f5f9; color: #334155; font-weight: 600; padding: 2px 8px; border-radius: 6px; font-size: 0.72rem;">${q.class_name}</span>
                        <span style="background: #f8fafc; color: #64748b; font-weight: 600; padding: 2px 8px; border-radius: 6px; font-size: 0.72rem; border: 1px solid #e2e8f0;">${q.semester_name}</span>
                        <span style="background: #ecfdf5; color: #059669; font-weight: 700; padding: 2px 8px; border-radius: 6px; font-size: 0.75rem; border: 1px solid #a7f3d0;"><i class="fa-solid fa-book" style="margin-right: 4px;"></i>${q.subject_name}</span>
                        <span style="background: #f0fdf4; color: #16a34a; font-weight: 600; padding: 2px 8px; border-radius: 6px; font-size: 0.72rem; border: 1px solid #bbf7d0;"><i class="fa-solid fa-users" style="margin-right: 4px;"></i>${q.batch_name}</span>
                    </div>
                    <button type="button" style="background: #fef2f2; color: #ef4444; border: 1px solid #fee2e2; width: 30px; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.2s;" onclick="removeFromTaQueue(${idx})" onmouseover="this.style.background='#fee2e2'" onmouseout="this.style.background='#fef2f2'" title="Remove from queue"><i class="fa-solid fa-xmark"></i></button>
                </div>
                `).join('');

                btn.disabled = false;
                btn.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span>Confirm & Assign (${taQueue.length})</span>`;
            }

            async function saveBulkTeacherAssignments() {
                const instId = document.getElementById('ta-filter-institute').value;
                const yearId = document.getElementById('ta-filter-year').value;

                if (taQueue.length === 0) return;

                const btn = document.getElementById('btn-save-bulk-ta');
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Assigning All...';


                let errorCount = 0;
                let lastErrorMsg = '';

                const groupedQueue = {};
                for (const q of taQueue) {
                    const key = q.profile_id || q.teacher_email;
                    if (!groupedQueue[key]) {
                        groupedQueue[key] = {
                            teacher_profile_id: q.profile_id,
                            teacher_email: q.teacher_email,
                            assignments: []
                        };
                    }

                    const assignmentData = {
                        department_id: q.department_id,
                        class_id: q.class_id,
                        semester_id: q.semester_id,
                        subject_id: q.subject_id,
                        status: 'ACTIVE'
                    };

                    if (q.batch_id) {
                        assignmentData.batch_id = q.batch_id;
                    }

                    groupedQueue[key].assignments.push(assignmentData);
                }

                try {
                    for (const group of Object.values(groupedQueue)) {
                        const payload = {
                            action: 'assign_teacher',
                            data: {
                                institute_id: instId,
                                academic_year_id: yearId,
                                teacher_profile_id: group.teacher_profile_id,
                                teacher_email: group.teacher_email,
                                assignments: group.assignments
                            }
                        };

                        const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                            method: 'POST',
                            headers: {
                                'Authorization': `Bearer ${currentSession.access_token}`,
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify(payload)
                        });

                        const resData = await res.json().catch(() => ({ error: 'Failed to parse server response' }));

                        if (!res.ok) {
                            errorCount++;
                            lastErrorMsg = resData.error || resData.message || `HTTP ${res.status}`;
                        } else if (!resData.success) {
                            errorCount++;
                            lastErrorMsg = resData.error || "Operation failed";
                        }
                    }

                    if (errorCount > 0) {
                        showToast(`Completed with ${errorCount} errors. Last error: ${lastErrorMsg}`, "error");
                    } else {
                        showToast(`Successfully assigned ${taQueue.length} items!`, "success");
                    }

                    taQueue = [];
                    renderTaQueue();
                    fetchTeacherAssignments();
                    
                    if (errorCount === 0) {
                        const modal = document.getElementById('ta-modal');
                        if (modal) {
                            modal.classList.remove('active');
                            modal.style.display = 'none';
                        }
                        document.getElementById('ta-search-teacher-container').style.display = 'block';
                        document.getElementById('ta-selected-teacher-card').style.display = 'none';
                        document.getElementById('ta-selected-teacher-id').value = '';
                        document.getElementById('ta-selected-teacher-email').value = '';
                    }
                } catch (err) {
                    showToast("Error processing bulk assignments: " + err.message, "error");
                } finally {
                    btn.innerHTML = '<i class="fa-solid fa-circle-check"></i> <span>Confirm & Assign</span>';
                    if (taQueue.length > 0) btn.disabled = false;
                }
            }

            window.renderTaQueue = renderTaQueue;
            window.clearTaQueue = function() {
                taQueue = [];
                renderTaQueue();
            };

            function openAssignModal(btn) {
                const profileId = btn ? btn.getAttribute('data-profile-id') : null;
                const name = btn ? (btn.getAttribute('data-name') || '') : '';
                const adm = btn ? (btn.getAttribute('data-adm') || '') : '';
                const email = btn ? (btn.getAttribute('data-email') || '') : '';

                const modal = document.getElementById('ta-modal');
                if (!modal) return;

                // Reset queue
                taQueue = [];
                renderTaQueue();

                // Context sync from main filters
                const instVal = document.getElementById('ta-filter-institute')?.value || '';
                const yearVal = document.getElementById('ta-filter-year')?.value || '';

                const createInst = document.getElementById('ta-create-inst');
                const createYear = document.getElementById('ta-create-year');
                if (createInst) {
                    createInst.innerHTML = document.getElementById('ta-filter-institute').innerHTML;
                    createInst.value = instVal;
                }
                if (createYear) {
                    createYear.innerHTML = document.getElementById('ta-filter-year').innerHTML;
                    createYear.value = yearVal;
                }
                if (instVal) {
                    populateDropdown('ta-create-dept', getDeptsForInstitute(instVal), 'department_name');
                }

                if (profileId) {
                    window.selectTeacher(profileId, name, adm, email);
                } else {
                    document.getElementById('ta-selected-teacher-card').style.display = 'none';
                    document.getElementById('ta-search-teacher-container').style.display = 'block';
                    document.getElementById('ta-selected-teacher-id').value = '';
                    document.getElementById('ta-selected-teacher-email').value = '';
                }

                modal.classList.add('active');
                modal.style.display = 'flex';
            }
            window.openAssignModal = openAssignModal;
            window.fetchTeacherAssignments = fetchTeacherAssignments;

            async function fetchTeacherAssignments() { 
                window.taPage = window.taPage || 0; 
                window.taPageSize = window.taPageSize || 10;
                const instId = document.getElementById('ta-filter-institute')?.value;
                const yearId = document.getElementById('ta-filter-year')?.value;

                if (!instId || !yearId) {
                    const tbody = document.getElementById('ta-table-body');
                    if (tbody) {
                        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 48px 20px; color: #64748b;"><i class="fa-solid fa-filter" style="font-size: 2rem; color: #cbd5e1; margin-bottom: 12px; display: block;"></i><span style="font-weight: 700; font-size: 1rem; color: #1e293b; display: block; margin-bottom: 6px;">Select Filters to View Allocations</span>Please choose an Institute and Academic Year from the filters above to view and manage faculty assignments.</td></tr>';
                    }
                    return;
                }

                const tbody = document.getElementById('ta-table-body');
                const searchTerm = document.getElementById('ta-view-search-teacher')?.value?.trim() || '';

                tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 28px;"><i class="fa-solid fa-spinner fa-spin" style="font-size: 1.5rem; color: #6366f1;"></i><div style="margin-top: 8px; color: #64748b; font-size: 0.85rem; font-weight: 500;">Loading faculty allocations...</div></td></tr>';

                try {
                    let deptIds = null;
                    if (currentRole === 'HOD') {
                        if (currentDepartmentIds && currentDepartmentIds.length > 0) {
                            deptIds = currentDepartmentIds;
                        } else {
                            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 24px;">No departments assigned to your HOD profile.</td></tr>';
                            return;
                        }
                    }

                    // Direct indexed query on teacher_assignments (lightning fast, eliminates statement timeout 57014)
                    let query = supabase
                        .from('teacher_assignments')
                        .select(`
                            id,
                            department_id,
                            class_id,
                            semester_id,
                            subject_id,
                            batch_id,
                            status,
                            institute_id,
                            academic_year_id,
                            profiles:profile_id (
                                id,
                                full_name,
                                email,
                                phone
                            ),
                            staff_admissions:staff_admission_id (
                                admission_no
                            ),
                            departments:department_id (
                                department_name
                            ),
                            classes:class_id (
                                class_name
                            ),
                            semesters:semester_id (
                                semester_name
                            ),
                            subjects:subject_id (
                                subject_name,
                                subject_code
                            ),
                            batches:batch_id (
                                batch_name
                            )
                        `)
                        .eq('institute_id', instId)
                        .eq('academic_year_id', yearId)
                        .is('deleted_at', null);

                    if (deptIds && deptIds.length > 0) {
                        query = query.in('department_id', deptIds);
                    }

                    let { data: rawList, error: queryError } = await query;

                    // If relation syntax error, try RPC fallback
                    if (queryError) {
                        console.warn('Direct query warning, attempting RPC fallback:', queryError.message);
                        const { data: rpcRes, error: rpcErr } = await supabase.rpc('get_faculty_allocations', {
                            p_institute_id: instId,
                            p_academic_year_id: yearId,
                            p_search_term: searchTerm || null,
                            p_page: window.taPage,
                            p_page_size: window.taPageSize,
                            p_department_ids: deptIds
                        });
                        if (rpcErr) throw rpcErr;
                        const resData = rpcRes && rpcRes.length > 0 ? rpcRes[0] : { total_count: 0, data: [] };
                        window.taGroupedData = resData.data || [];
                        window.taTotalCount = resData.total_count || 0;
                        window.taDataMap = {};
                        window.taGroupedData.forEach(profile => {
                            (profile.teacher_assignments || []).forEach(ta => {
                                ta.profiles = { full_name: profile.full_name, email: profile.email, staff_admissions: profile.staff_admissions };
                                ta.profile_id = profile.id;
                                window.taDataMap[ta.id] = ta;
                            });
                        });
                        renderTeacherAssignments();
                        return;
                    }

                    // Group by teacher profile
                    const teacherMap = new Map();
                    (rawList || []).forEach(ta => {
                        const prof = ta.profiles;
                        if (!prof) return;

                        if (searchTerm) {
                            const term = searchTerm.toLowerCase();
                            const match = (prof.full_name && prof.full_name.toLowerCase().includes(term)) ||
                                          (prof.email && prof.email.toLowerCase().includes(term)) ||
                                          (prof.phone && prof.phone.includes(term));
                            if (!match) return;
                        }

                        if (!teacherMap.has(prof.id)) {
                            teacherMap.set(prof.id, {
                                id: prof.id,
                                full_name: prof.full_name,
                                email: prof.email,
                                staff_admissions: ta.staff_admissions ? [ta.staff_admissions] : [],
                                teacher_assignments: []
                            });
                        }
                        teacherMap.get(prof.id).teacher_assignments.push(ta);
                    });

                    const allTeachers = Array.from(teacherMap.values());
                    allTeachers.sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''));

                    window.taTotalCount = allTeachers.length;
                    const pages = Math.ceil(window.taTotalCount / window.taPageSize) || 1;
                    if (window.taPage >= pages) window.taPage = Math.max(0, pages - 1);

                    const startIdx = window.taPage * window.taPageSize;
                    window.taGroupedData = allTeachers.slice(startIdx, startIdx + window.taPageSize);
                    window.taDataMap = {};

                    window.taGroupedData.forEach(profile => {
                        (profile.teacher_assignments || []).forEach(ta => {
                            ta.profiles = { 
                                full_name: profile.full_name, 
                                email: profile.email, 
                                staff_admissions: profile.staff_admissions 
                            };
                            ta.profile_id = profile.id;
                            window.taDataMap[ta.id] = ta;
                        });
                    });

                    renderTeacherAssignments();
                } catch (err) {
                    console.error(err);
                    tbody.innerHTML = '<tr><td colspan="5" class="error-msg" style="padding: 24px; text-align: center;">Error loading assignments: ' + (err.message || 'Server timeout. Please try again.') + '</td></tr>';
                }
            }


            
            function renderTeacherAssignments() {
                const tbody = document.getElementById('ta-table-body');

                const pages = Math.ceil(window.taTotalCount / window.taPageSize) || 1;
                const startDisp = (window.taPage * window.taPageSize) + 1;
                const endDisp = Math.min((window.taPage + 1) * window.taPageSize, window.taTotalCount);

                document.getElementById('ta-staff-count-header').textContent = `${window.taTotalCount} teachers`;
                document.getElementById('ta-pagination-info').innerHTML = `<span style="font-weight: 500;">Page ${window.taPage + 1} of ${pages}</span> <span style="color: var(--text-muted); margin-left: 0.5rem;">(Showing ${window.taTotalCount > 0 ? startDisp : 0}-${endDisp} of ${window.taTotalCount})</span>`;
                document.getElementById('ta-prev').disabled = window.taPage === 0;
                document.getElementById('ta-next').disabled = window.taPage >= (pages - 1);

                const pageData = window.taGroupedData || [];

                if (!pageData || pageData.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No faculty allocations found.</td></tr>';
                    return;
                }

                tbody.innerHTML = pageData.map((group, index) => {
                    const admNo = group.staff_admissions?.[0]?.admission_no || '';
                    const teacherNameStr = group.full_name || group.email || 'Unknown';
                    const teacherEmailStr = group.email || 'No email';
                    const initial = teacherNameStr.charAt(0).toUpperCase();
                    
                    const instSelect = document.getElementById('ta-filter-institute');
                    const instName = instSelect.options[instSelect.selectedIndex]?.text || '-';
                    const yearSelect = document.getElementById('ta-filter-year');
                    const yearName = yearSelect.options[yearSelect.selectedIndex]?.text || '-';
                    const assignmentCount = (group.teacher_assignments || []).length;

                    let subjectBadgesHTML = '';
                    const maxBadges = 3;
                    let displayedBadges = 0;

                    const tree = {};

                    (group.teacher_assignments || []).forEach((a, i) => {
                        window.taDataMap[a.id] = a;
                        const dept = a.departments?.department_name || '-';
                        const cls = a.classes?.class_name || '-';
                        const sem = a.semesters?.semester_name || '-';
                        const subj = a.subjects ? `${a.subjects.subject_name}` : '-';
                        const subjCode = a.subjects?.subject_code || '';

                        if (!tree[dept]) tree[dept] = {};
                        if (!tree[dept][cls]) tree[dept][cls] = {};
                        if (!tree[dept][cls][sem]) tree[dept][cls][sem] = [];
                        tree[dept][cls][sem].push(a);

                        if(displayedBadges < maxBadges) {
                            subjectBadgesHTML += `<span style="background: #f8fafc; color: #475569; padding: 3px 8px; border-radius: 4px; font-size: 0.7rem; font-weight: 600; border: 1px solid #e2e8f0; white-space: nowrap;">${subjCode || subj}</span>`;
                            displayedBadges++;
                        }
                    });

                    // --- CLEAN HIERARCHICAL LAYOUT WITH ARROWS ---
                    let treeHTML = `<div style="padding: 16px 20px; background: #fafbfc; border-top: 1px solid #eef0f4;">`;
                    if (Object.keys(tree).length === 0) {
                        treeHTML += `<div style="text-align: center; padding: 20px; color: #94a3b8; font-size: 0.8rem;">No assignments found.</div>`;
                    } else {
                        for (const dept in tree) {
                            treeHTML += `
                            <div style="margin-bottom: 14px;">
                                <div style="display: flex; align-items: center; gap: 8px; padding: 7px 12px; background: #eef2ff; border-radius: 6px; border-left: 3px solid #4f46e5; margin-bottom: 10px;">
                                    <i class="fa-solid fa-building-columns" style="font-size: 0.7rem; color: #4f46e5;"></i>
                                    <span style="font-weight: 700; color: #1e293b; font-size: 0.82rem;">${dept}</span>
                                </div>`;
                            for (const cls in tree[dept]) {
                                treeHTML += `
                                <div style="margin-left: 12px; margin-bottom: 10px; padding-left: 14px; border-left: 2px solid #e0e7ff; position: relative;">
                                    <div style="position: absolute; left: -6px; top: 10px; width: 10px; height: 10px; border-radius: 50%; background: #c7d2fe; border: 2px solid #eef2ff;"></div>
                                    <div style="display: flex; align-items: center; gap: 6px; padding: 5px 10px; background: #f1f5f9; border-radius: 5px; margin-bottom: 8px;">
                                        <i class="fa-solid fa-chevron-right" style="font-size: 0.5rem; color: #94a3b8;"></i>
                                        <i class="fa-solid fa-graduation-cap" style="font-size: 0.65rem; color: #64748b;"></i>
                                        <span style="font-weight: 600; color: #334155; font-size: 0.78rem;">${cls}</span>
                                    </div>`;
                                for (const sem in tree[dept][cls]) {
                                    const subjCount = tree[dept][cls][sem].length;
                                    treeHTML += `
                                    <div style="margin-left: 10px; margin-bottom: 8px; padding-left: 14px; border-left: 2px solid #f1f5f9; position: relative;">
                                        <div style="position: absolute; left: -5px; top: 8px; width: 8px; height: 8px; border-radius: 50%; background: #e2e8f0; border: 2px solid #fafbfc;"></div>
                                        <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
                                            <i class="fa-solid fa-chevron-right" style="font-size: 0.45rem; color: #cbd5e1;"></i>
                                            <span style="background: #f8fafc; color: #64748b; font-size: 0.68rem; font-weight: 700; padding: 3px 8px; border-radius: 4px; border: 1px solid #e2e8f0; text-transform: uppercase; letter-spacing: 0.3px;">${sem}</span>
                                            <span style="font-size: 0.62rem; color: #94a3b8; background: #f1f5f9; padding: 2px 6px; border-radius: 10px;">${subjCount} subj</span>
                                        </div>
                                        <div style="background: white; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden;">
                                            <table style="width: 100%; border-collapse: collapse;">`;
                                    tree[dept][cls][sem].forEach((a, si) => {
                                        const subjCode = a.subjects?.subject_code || '-';
                                        const subjName = a.subjects?.subject_name || '-';
                                        const batchName = a.batches ? a.batches.batch_name : 'All';
                                        const rowBg = si % 2 === 0 ? 'white' : '#fafbfc';
                                        treeHTML += `
                                            <tr style="background: ${rowBg}; transition: background 0.12s;" onmouseover="this.style.background='#f0f4ff'" onmouseout="this.style.background='${rowBg}'">
                                                <td style="padding: 7px 10px; width: 70px; border-bottom: 1px solid #f1f5f9;"><span style="background: #eef2ff; color: #4f46e5; padding: 2px 6px; border-radius: 3px; font-size: 0.68rem; font-weight: 700; white-space: nowrap;">${subjCode}</span></td>
                                                <td style="padding: 7px 10px; color: #1e293b; font-weight: 600; font-size: 0.78rem; border-bottom: 1px solid #f1f5f9;">${subjName}</td>
                                                <td style="padding: 7px 10px; width: 90px; border-bottom: 1px solid #f1f5f9;"><span style="color: #64748b; font-size: 0.72rem; display: flex; align-items: center; gap: 3px;"><i class="fa-solid fa-users" style="font-size: 0.55rem;"></i>${batchName}</span></td>
                                                <td style="padding: 7px 12px; width: 68px; text-align: right; border-bottom: 1px solid #f1f5f9; white-space: nowrap;">
                                                    <button style="width: 26px; height: 26px; border-radius: 6px; border: 1px solid #e2e8f0; background: white; color: #64748b; font-size: 0.65rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: all 0.15s;" title="Edit Allocation" onmouseover="this.style.borderColor='#4f46e5'; this.style.color='#4f46e5'; this.style.background='#eef2ff'" onmouseout="this.style.borderColor='#e2e8f0'; this.style.color='#64748b'; this.style.background='white'" data-ta-id="${a.id}" onclick="event.stopPropagation(); window.openEditTaModal('${a.id}')"><i class="fa-solid fa-pen"></i></button>
                                                    <button style="width: 26px; height: 26px; border-radius: 6px; border: 1px solid #fee2e2; background: white; color: #ef4444; font-size: 0.65rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: all 0.15s; margin-left: 4px;" title="Unassign Subject" onmouseover="this.style.borderColor='#f87171'; this.style.background='#fef2f2'" onmouseout="this.style.borderColor='#fee2e2'; this.style.background='white'" onclick="deleteTeacherAssignment('${a.id}', '${subjName.replace(/'/g, "\\'")}', '${teacherNameStr.replace(/'/g, "\\'")}')"><i class="fa-solid fa-trash-can"></i></button>
                                                </td>
                                            </tr>`;
                                    });
                                    treeHTML += `
                                            </table>
                                        </div>
                                    </div>`;
                                }
                                treeHTML += `</div>`;
                            }
                            treeHTML += `</div>`;
                        }
                    }
                    treeHTML += '</div>';

                    if (assignmentCount > maxBadges) {
                        subjectBadgesHTML += `<span style="background: #f8fafc; color: #94a3b8; padding: 3px 8px; border-radius: 4px; font-size: 0.7rem; font-weight: 600; border: 1px solid #e2e8f0;">+${assignmentCount - maxBadges}</span>`;
                    }
                    if (assignmentCount === 0) {
                        subjectBadgesHTML = `<span style="color: #cbd5e1; font-size: 0.7rem; font-weight: 500; font-style: italic;">—</span>`;
                    }

                    return `
                        <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.15s;" onmouseover="this.style.background='#fafbfc'" onmouseout="this.style.background='transparent'">
                            <td style="padding: 12px 16px;">
                                <div style="display: flex; align-items: center; gap: 10px;">
                                    <div style="width: 34px; height: 34px; border-radius: 8px; background: linear-gradient(135deg, #eef2ff, #e0e7ff); color: #4f46e5; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.85rem; flex-shrink: 0;">${initial}</div>
                                    <div style="min-width: 0;">
                                        <div style="font-weight: 600; color: #1e293b; font-size: 0.85rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${teacherNameStr}</div>
                                        <div style="font-size: 0.7rem; color: #94a3b8; font-weight: 500; margin-top: 1px;">${admNo}</div>
                                    </div>
                                </div>
                            </td>
                            <td style="padding: 12px 16px; color: #64748b; font-size: 0.8rem; font-weight: 500;">${instName}</td>
                            <td style="padding: 12px 16px; color: #64748b; font-size: 0.8rem; font-weight: 500;">${yearName}</td>
                            <td style="padding: 12px 16px;">
                                <div style="display: flex; gap: 4px; flex-wrap: wrap; align-items: center;">
                                    ${subjectBadgesHTML}
                                </div>
                            </td>
                            <td style="padding: 12px 16px; text-align: right; white-space: nowrap;">
                                <button style="background: #f8fafc; color: #4f46e5; border-radius: 6px; padding: 5px 10px; font-size: 0.72rem; font-weight: 600; border: 1px solid #e0e7ff; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; transition: all 0.15s;" onmouseover="this.style.background='#eef2ff'; this.style.borderColor='#c7d2fe'" onmouseout="this.style.background='#f8fafc'; this.style.borderColor='#e0e7ff'" onclick="toggleTree('ta-tree-${index}')">
                                    <i class="fa-solid fa-chevron-down" style="font-size: 0.55rem;"></i> Details
                                </button>
                                ${assignmentCount > 0 ? `
                                <button style="background: #f1f5f9; color: #4f46e5; border-radius: 6px; padding: 5px 10px; font-size: 0.72rem; font-weight: 600; border: 1px solid #e2e8f0; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; transition: all 0.15s; margin-left: 4px;" onmouseover="this.style.background='#e0e7ff'" onmouseout="this.style.background='#f1f5f9'" onclick="editTeacherAssignmentsHandler('${index}', '${group.teacher_assignments[0]?.id || ''}')" title="Edit Allocation">
                                    <i class="fa-solid fa-pen-to-square" style="font-size: 0.65rem;"></i> Edit
                                </button>` : ''}
                                <button style="background: #f0fdf4; color: #16a34a; border-radius: 6px; padding: 5px 10px; font-size: 0.72rem; font-weight: 600; border: 1px solid #bbf7d0; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; transition: all 0.15s; margin-left: 4px;" onmouseover="this.style.background='#dcfce7'; this.style.borderColor='#86efac'" onmouseout="this.style.background='#f0fdf4'; this.style.borderColor='#bbf7d0'" onclick="openAssignModal(this)" data-profile-id="${group.id}" data-name="${teacherNameStr}" data-adm="${admNo}" data-email="${teacherEmailStr}">
                                    <i class="fa-solid fa-plus" style="font-size: 0.55rem;"></i> Assign
                                </button>
                            </td>
                        </tr>
                        <tr id="ta-tree-${index}" style="display: none;">
                            <td colspan="5" style="padding: 0;">
                                ${treeHTML}
                            </td>
                        </tr>
                    `;
                }).join('');
            }


              // ==========================================
              // STUDENT ENROLMENT MODULE
            // ==========================================

            function initStudentEnrolmentsModule() {
                const enrolInst = document.getElementById('enrol-filter-institute');
                if (enrolInst.value) {
                    updateYearDropdown(enrolInst.value, 'enrol-filter-year');
                    const ys = document.getElementById('enrol-filter-year');
                    if(ys.value) ys.dispatchEvent(new Event('change'));
                }

                document.getElementById('enrol-filter-institute').addEventListener('change', (e) => {
                    updateYearDropdown(e.target.value, 'enrol-filter-year');
                    document.getElementById('enrol-dept').innerHTML = '<option value="">Select Department</option>';
                    document.getElementById('enrol-class').innerHTML = '<option value="">Select Dept First</option>'; document.getElementById('enrol-class').disabled = true;
                    document.getElementById('enrol-sem').innerHTML = '<option value="">Select Class First</option>'; document.getElementById('enrol-sem').disabled = true;
                    renderBatchCheckboxes([]);
                    renderSubjectCheckboxes([]);

                    document.getElementById('enrol-search-student').value = '';
                    const selStudent = document.getElementById('enrol-selected-student');
                    selStudent.textContent = '';
                    selStudent.style.display = 'none';
                    document.getElementById('enrol-selected-student-id').value = '';
                    validateEnrolForm();
                    
                    const ys = document.getElementById('enrol-filter-year');
                    if(ys.value) ys.dispatchEvent(new Event('change'));
                });

                document.getElementById('enrol-filter-year').addEventListener('change', (e) => {
                    const instId = document.getElementById('enrol-filter-institute').value;
                    if (instId && e.target.value) {
                        populateDropdown('enrol-dept', getDeptsForInstitute(instId), 'department_name');
                    }
                });

                document.getElementById('enrol-dept').addEventListener('change', (e) => {
                    const classSel = document.getElementById('enrol-class');
                    const semSel = document.getElementById('enrol-sem');
                    if (e.target.value) {
                        classSel.disabled = false;
                        populateDropdown('enrol-class', cache.classes.filter(c => c.department_id === e.target.value), 'class_name');
                    } else {
                        classSel.disabled = true;
                        classSel.innerHTML = '<option value="">Select Dept First</option>';
                    }
                    semSel.disabled = true;
                    semSel.innerHTML = '<option value="">Select Class First</option>';
                    
                    if (typeof renderBatchCheckboxes === 'function') renderBatchCheckboxes([]);
                    if (typeof renderSubjectCheckboxes === 'function') renderSubjectCheckboxes([]);
                    if (typeof validateEnrolForm === 'function') validateEnrolForm();
                });

                document.getElementById('enrol-class').addEventListener('change', (e) => {
                    const semSel = document.getElementById('enrol-sem');
                    if (e.target.value) {
                        semSel.disabled = false;
                        populateDropdown('enrol-sem', cache.semesters.filter(s => s.class_id === e.target.value), 'semester_name');
                    } else {
                        semSel.disabled = true;
                        semSel.innerHTML = '<option value="">Select Class First</option>';
                    }
                    if (typeof renderBatchCheckboxes === 'function') renderBatchCheckboxes([]);
                    if (typeof renderSubjectCheckboxes === 'function') renderSubjectCheckboxes([]);
                    if (typeof validateEnrolForm === 'function') validateEnrolForm();
                });

                document.getElementById('enrol-sem').addEventListener('change', (e) => {
                    const semId = e.target.value;
                    if (semId) {
                        const batches = cache.batches.filter(b => b.semester_id === semId);
                        if (typeof renderBatchCheckboxes === 'function') renderBatchCheckboxes(batches);
                        const subjects = cache.subjects.filter(s => s.semester_id === semId);
                        if (typeof renderSubjectCheckboxes === 'function') renderSubjectCheckboxes(subjects);
                        suggestNextRollNumber(semId);
                    } else {
                        if (typeof renderBatchCheckboxes === 'function') renderBatchCheckboxes([]);
                        if (typeof renderSubjectCheckboxes === 'function') renderSubjectCheckboxes([]);
                        const suggBadge = document.getElementById('enrol-roll-suggestion');
                        if (suggBadge) suggBadge.style.display = 'none';
                    }
                    if (typeof validateEnrolForm === 'function') validateEnrolForm();
                });

                const rollEl = document.getElementById('enrol-roll');
                if (rollEl) {
                    rollEl.addEventListener('input', () => {
                        rollEl.removeAttribute('data-autofilled');
                        if (typeof validateEnrolForm === 'function') validateEnrolForm();
                    });
                }
                
                document.getElementById('btn-save-enrolment').addEventListener('click', saveStudentEnrolment);

                const searchInput = document.getElementById('enrol-search-student');
                const searchResults = document.getElementById('enrol-search-results');

                searchInput.addEventListener('input', debounce(async (e) => {
                    const query = e.target.value.trim();
                    const instId = document.getElementById('enrol-filter-institute').value;
                    const yearId = document.getElementById('enrol-filter-year').value;

                    if (!instId || !yearId) {
                        showToast("Please select Institute and Year first.", "error");
                        return;
                    }

                    if (query.length < 2) {
                        searchResults.classList.add('hidden');
                        return;
                    }

                    try {
                        searchResults.innerHTML = '<div class="autocomplete-item" style="display:flex; align-items:center; gap:8px; color:var(--text-muted); padding: 12px;"><i class="fa-solid fa-spinner fa-spin" style="color: #10b981;"></i> Searching for students...</div>';
                        searchResults.classList.remove('hidden');
                        
                        const queryPattern = `%${query}%`;
                        const [byName, byAdmNo] = await Promise.all([
                            supabase.from('student_admissions')
                                .select('id, admission_no, profiles:profiles!student_admissions_profile_id_fkey!inner(full_name, email)')
                                .ilike('profiles.full_name', queryPattern)
                                .eq('institute_id', instId)
                                .is('deleted_at', null)
                                .limit(10),
                            supabase.from('student_admissions')
                                .select('id, admission_no, profiles:profiles!student_admissions_profile_id_fkey(full_name, email)')
                                .ilike('admission_no', queryPattern)
                                .eq('institute_id', instId)
                                .is('deleted_at', null)
                                .limit(10)
                        ]);

                        let combined = [];
                        if (byName.data) combined.push(...byName.data);
                        if (byAdmNo.data) combined.push(...byAdmNo.data);

                        // Deduplicate
                        const uniqueMap = new Map();
                        combined.forEach(s => uniqueMap.set(s.id, s));
                        const data = Array.from(uniqueMap.values()).slice(0, 10);

                        if (!data || data.length === 0) {
                            searchResults.innerHTML = '<div class="autocomplete-item"><span style="color:var(--text-muted);">No active students found matching search.</span></div>';
                        } else {
                            searchResults.innerHTML = data.map(s => `
                    <div class="autocomplete-item" onclick="selectStudent('${s.id}', '${s.profiles?.full_name?.replace(/'/g, "\\'") || 'Unknown'}', '${s.admission_no || ''}')">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <strong>${s.profiles?.full_name || 'Unknown'}</strong>
                            <span style="background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 0.75rem; color: #475569;">${s.admission_no || 'No ID'}</span>
                        </div>
                        <span style="font-size: 0.8rem; color: #64748b; margin-top: 4px; display: block;">${s.profiles?.email || 'No email'}</span>
                    </div>
                `).join('');
                        }
                        searchResults.classList.remove('hidden');

                        // Ensure results are visible within modal-body
                        setTimeout(() => {
                            const modalBody = searchResults.closest('.modal-body');
                            if (modalBody) {
                                const rect = searchResults.getBoundingClientRect();
                                const bodyRect = modalBody.getBoundingClientRect();
                                if (rect.bottom > bodyRect.bottom) {
                                    modalBody.scrollBy({
                                        top: rect.bottom - bodyRect.bottom + 20,
                                        behavior: 'smooth'
                                    });
                                }
                            }
                        }, 50);
                    } catch (err) {
                        console.error(err);
                    }
                }, 300));

                document.addEventListener('click', (e) => {
                    if (!searchInput.contains(e.target) && !searchResults.contains(e.target)) {
                        searchResults.classList.add('hidden');
                    }
                });

                document.getElementById('enrol-filter-institute').addEventListener('change', (e) => {
                    const instId = e.target.value;
                    if (instId) {
                        populateDropdown('enrol-filter-dept', getDeptsForInstitute(instId), 'department_name');
                        document.getElementById('enrol-filter-dept').options[0].text = 'Select Department';
                        document.getElementById('enrol-filter-class').innerHTML = '<option value="">Select Class</option>'; document.getElementById('enrol-filter-class').disabled = true;
                        document.getElementById('enrol-filter-sem').innerHTML = '<option value="">Select Semester</option>'; document.getElementById('enrol-filter-sem').disabled = true;
                    } else {
                        document.getElementById('enrol-filter-dept').innerHTML = '<option value="">Select Department</option>'; document.getElementById('enrol-filter-dept').disabled = true;
                        document.getElementById('enrol-filter-class').innerHTML = '<option value="">Select Class</option>'; document.getElementById('enrol-filter-class').disabled = true;
                        document.getElementById('enrol-filter-sem').innerHTML = '<option value="">Select Semester</option>'; document.getElementById('enrol-filter-sem').disabled = true;
                    }
                    enrolPage = 1;
                    fetchExistingEnrolments();
                });

                document.getElementById('enrol-filter-year').addEventListener('change', (e) => {
                    enrolPage = 1;
                    fetchExistingEnrolments();
                });

                document.getElementById('enrol-filter-dept').addEventListener('change', (e) => {
                    if (e.target.value) {
                        populateDropdown('enrol-filter-class', cache.classes.filter(c => c.department_id === e.target.value), 'class_name');
                        document.getElementById('enrol-filter-class').options[0].text = 'Select Class';
                    } else {
                        document.getElementById('enrol-filter-class').innerHTML = '<option value="">Select Class</option>'; document.getElementById('enrol-filter-class').disabled = true;
                    }
                    document.getElementById('enrol-filter-sem').innerHTML = '<option value="">Select Semester</option>'; document.getElementById('enrol-filter-sem').disabled = true;
                    enrolPage = 1;
                    fetchExistingEnrolments();
                });

                document.getElementById('enrol-filter-class').addEventListener('change', (e) => {
                    if (e.target.value) {
                        populateDropdown('enrol-filter-sem', cache.semesters.filter(c => c.class_id === e.target.value), 'semester_name');
                        document.getElementById('enrol-filter-sem').options[0].text = 'Select Semester';
                    } else {
                        document.getElementById('enrol-filter-sem').innerHTML = '<option value="">Select Semester</option>'; document.getElementById('enrol-filter-sem').disabled = true;
                    }
                    enrolPage = 1;
                    fetchExistingEnrolments();
                });

                document.getElementById('enrol-filter-sem').addEventListener('change', (e) => {
                    const reassignBtn = document.getElementById('btn-reassign-rolls');
                    if(e.target && e.target.value) {
                        reassignBtn.classList.remove('hidden');
                    } else {
                        reassignBtn.classList.add('hidden');
                    }
                    enrolPage = 1;
                    fetchExistingEnrolments();
                });
                
                document.getElementById('btn-reassign-rolls').addEventListener('click', async () => {
                    const semId = document.getElementById('enrol-filter-sem').value;
                    const instId = document.getElementById('enrol-filter-institute').value;
                    if (!semId || !instId) return showToast("Please select Institute, Dept, Class and Semester first.", "error");
                    
                    if(!confirm("Are you sure you want to re-sequence roll numbers for all active students in this semester? This will eliminate any gaps in the sequence and reassign them alphabetically. This cannot be undone.")) return;
                    
                    const btn = document.getElementById('btn-reassign-rolls');
                    const originalText = btn.innerHTML;
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';
                    
                    try {
                        const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                            method: 'POST',
                            headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                action: 'reassign_roll_numbers',
                                semester_id: semId,
                                institute_id: instId
                            })
                        });
                        const result = await res.json();
                        if (!result.success) throw new Error(result.error || result.message || "Failed");
                        showToast(result.message || 'Roll numbers re-assigned successfully!', 'success');
                        fetchExistingEnrolments();
                    } catch (e) {
                        showToast('Re-assign failed: ' + e.message, 'error');
                    } finally {
                        btn.disabled = false;
                        btn.innerHTML = originalText;
                    }
                });

                // Pagination
                let enrolPage = 1, enrolPageSize = 10, enrolTotal = 0;
                document.getElementById('enrol-next').addEventListener('click', () => { enrolPage++; fetchExistingEnrolments(); });
                document.getElementById('enrol-prev').addEventListener('click', () => { enrolPage--; fetchExistingEnrolments(); });
                
                document.getElementById('enrol-page-size').addEventListener('change', (e) => {
                    enrolPageSize = parseInt(e.target.value, 10);
                    enrolPage = 1;
                    fetchExistingEnrolments();
                });

                async function fetchExistingEnrolments() {
                    const instId = document.getElementById('enrol-filter-institute').value;
                    const yearId = document.getElementById('enrol-filter-year').value;
                    const deptId = document.getElementById('enrol-filter-dept').value;
                    const classId = document.getElementById('enrol-filter-class').value;
                    const semId = document.getElementById('enrol-filter-sem').value;

                    const tbody = document.getElementById('enrol-table-body');
                    if (!instId || !yearId) {
                        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--text-muted);">Select Institute and Year to fetch enrolments.</td></tr>';
                        return;
                    }
                    tbody.innerHTML = '<tr><td colspan="5"><div class="skeleton skeleton-text"></div></td></tr>';
                    try {
                        const searchInput = document.getElementById('enrol-existing-search').value.trim();
                        let rpcPayload = {
                            p_institute_id: instId,
                            p_academic_year_id: yearId,
                            p_department_id: deptId || null,
                            p_class_id: classId || null,
                            p_semester_id: semId || null,
                            p_department_ids: (currentRole === 'HOD' && currentDepartmentIds?.length > 0) ? currentDepartmentIds : null,
                            p_search_term: searchInput || null,
                            p_page: enrolPage - 1,
                            p_page_size: enrolPageSize
                        };

                        const { data: result, error } = await supabase.rpc('get_student_enrolments', rpcPayload);
                        if (error) throw error;
                        
                        const resData = result && result.length > 0 ? result[0] : { total_count: 0, data: [] };

                        window.enrolDataRaw = resData.data || [];
                        enrolTotal = parseInt(resData.total_count) || 0;
                        
                        renderEnrolments();
                    } catch (err) {
                        console.error(err);
                        tbody.innerHTML = '<tr><td colspan="7" class="error-msg" style="padding: 2rem; text-align: center; color: #ef4444;">Error loading enrolments.</td></tr>';
                    }
                }

                // Attach Local Search filter event (Debounced to prevent RPC spamming)
                document.getElementById('enrol-existing-search').addEventListener('input', debounce(() => {
                    enrolPage = 1;
                    fetchExistingEnrolments();
                }, 350));
                
                document.getElementById('btn-show-enrol-form').addEventListener('click', () => {
                    const semVal = document.getElementById('enrol-sem')?.value;
                    if (semVal) suggestNextRollNumber(semVal);
                    document.getElementById('student-enrolment-modal').classList.add('active');
                });
                
                document.getElementById('btn-hide-enrol-form').addEventListener('click', () => {
                    document.getElementById('student-enrolment-modal').classList.remove('active');
                });

                document.getElementById('btn-export-pdf').addEventListener('click', () => {
                    if (!window.enrolDataRaw || window.enrolDataRaw.length === 0) {
                        return showToast('No data to export', 'error');
                    }
                    const { jsPDF } = window.jspdf;
                    const doc = new jsPDF();
                    doc.text("Student Enrolments", 14, 15);
                    const head = [['Roll No', 'Name', 'Email', 'Institute', 'Department', 'Class', 'Semester']];
                    const body = window.enrolDataRaw.map(r => [
                        r.roll_no || 'N/A',
                        r.student_admissions?.profiles?.full_name || 'N/A',
                        r.student_admissions?.profiles?.email || 'N/A',
                        r.institutes?.institute_name || 'N/A',
                        r.departments?.department_name || 'N/A',
                        r.classes?.class_name || 'N/A',
                        r.semesters?.semester_name || 'N/A'
                    ]);
                    doc.autoTable({ head: head, body: body, startY: 20 });
                    doc.save('student_enrolments.pdf');
                });

                document.getElementById('btn-export-enrols').addEventListener('click', () => {
                    if (!window.enrolDataRaw || window.enrolDataRaw.length === 0) {
                        return showToast('No data to export', 'error');
                    }
                    const csvRows = [];
                    csvRows.push(['Roll No', 'Name', 'Email', 'Institute', 'Department', 'Class', 'Semester'].join(','));
                    window.enrolDataRaw.forEach(e => {
                        const row = [
                            e.roll_no || '',
                            `"${(e.student_admissions?.profiles?.full_name || '').replace(/"/g, '""')}"`,
                            `"${(e.student_admissions?.profiles?.email || '').replace(/"/g, '""')}"`,
                            `"${(e.institutes?.institute_name || '').replace(/"/g, '""')}"`,
                            `"${(e.departments?.department_name || '').replace(/"/g, '""')}"`,
                            `"${(e.classes?.class_name || '').replace(/"/g, '""')}"`,
                            `"${(e.semesters?.semester_name || '').replace(/"/g, '""')}"`
                        ];
                        csvRows.push(row.join(','));
                    });
                    const csvContent = "data:text/csv;charset=utf-8," + csvRows.join('\n');
                    const encodedUri = encodeURI(csvContent);
                    const link = document.createElement("a");
                    link.setAttribute("href", encodedUri);
                    link.setAttribute("download", "student_enrolments.csv");
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                });

                function renderEnrolments() {
                    const tbody = document.getElementById('enrol-table-body');
                    
                    const pages = Math.ceil(enrolTotal / enrolPageSize) || 1;
                    const startDisp = (enrolPage - 1) * enrolPageSize;
                    const endDisp = Math.min(enrolPage * enrolPageSize, enrolTotal);
                    
                    window.enrolData = window.enrolDataRaw || [];

                    document.getElementById('enrol-pagination-info').innerHTML = `<span style="font-weight: 500;">Page ${enrolPage} of ${pages}</span> <span style="color: var(--text-muted); margin-left: 0.5rem;">(Showing ${enrolTotal > 0 ? startDisp + 1 : 0}-${endDisp} of ${enrolTotal})</span>`;
                    document.getElementById('enrol-prev').disabled = enrolPage <= 1;
                    document.getElementById('enrol-next').disabled = enrolPage >= pages;

                    if (!window.enrolData || !window.enrolData.length) {
                        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:3rem 2rem;color:var(--text-muted);font-weight:500;">No enrolments found.</td></tr>';
                        return;
                    }

                    // Sort locally by roll number for a better "advanced" view
                    window.enrolData.sort((a, b) => {
                        const rA = parseInt(a.roll_no);
                        const rB = parseInt(b.roll_no);
                        const isANum = !isNaN(rA);
                        const isBNum = !isNaN(rB);
                        if (isANum && isBNum) return rA - rB;
                        if (isANum) return -1;
                        if (isBNum) return 1;
                        return (a.roll_no || '').localeCompare(b.roll_no || '');
                    });

                    window.enrolDataMap = {};

                    tbody.innerHTML = window.enrolData.map(e => {
                        window.enrolDataMap[e.id] = e;
                        const studentName = e.student_admissions?.profiles?.full_name || 'N/A';
                        const admNo = e.student_admissions?.admission_no || '-';
                        const enrolType = e.enrolment_type || 'REGULAR';
                        const badgeColor = enrolType.toUpperCase() === 'REGULAR' ? 'color: #10b981; background: #ecfdf5;' : 'color: #4f46e5; background: #e0e7ff;';
                        const dotColor = enrolType.toUpperCase() === 'REGULAR' ? '#10b981' : '#4f46e5';

                        const instName = e.institutes?.institute_name || '-';
                        const yearName = e.academic_years?.year_name || '-';
                        const pnr = e.pnr_no || '-';
                        
                        const deptName = e.departments?.department_name || '-';
                        const className = e.classes?.class_name || '-';
                        const semName = e.semesters?.semester_name || '-';
                        const roll = e.roll_no ? `Roll ${e.roll_no}` : 'No Roll';

                        return `
            <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.2s; background: #fff;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#fff'">
              <td style="padding: 16px 20px; vertical-align: middle;">
                <input type="checkbox" class="enrol-cb" value="${e.id}" data-sem="${e.semester_id}" style="accent-color: var(--primary-color); width: 16px; height: 16px; cursor: pointer;" onchange="updateBulkBatchBtn()">
              </td>
              <td style="vertical-align: middle; padding: 16px 20px;">
                <div style="font-weight: 600; color: #0f172a; font-size: 0.875rem; margin-bottom: 4px;">${admNo}</div>
                <div style="display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 99px; font-size: 0.75rem; font-weight: 600; ${badgeColor}">
                  <span style="width: 5px; height: 5px; border-radius: 50%; background: ${dotColor};"></span>
                  ${enrolType.charAt(0).toUpperCase() + enrolType.slice(1).toLowerCase()}
                </div>
              </td>
              <td style="vertical-align: middle; padding: 16px 20px;">
                <div style="font-weight: 700; color: #1e293b; font-size: 0.95rem; margin-bottom: 4px;">${studentName}</div>
                <div style="color: #4f46e5; font-size: 0.8rem; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; background: #e0e7ff; padding: 2px 8px; border-radius: 6px;"><i class="fa-solid fa-id-badge"></i> ${roll}</div>
              </td>
              <td style="vertical-align: middle; padding: 16px 20px;">
                <div style="font-weight: 600; color: #0f172a; font-size: 0.875rem; margin-bottom: 2px;">${instName}</div>
                <div style="color: #94a3b8; font-size: 0.75rem; font-weight: 500;">${yearName} • PNR-${pnr}</div>
              </td>
              <td style="vertical-align: middle; padding: 16px 20px;">
                <span style="display: inline-block; padding: 4px 10px; background: #f1f5f9; color: #475569; border-radius: 20px; font-size: 0.75rem; font-weight: 600;">${deptName}</span>
              </td>
              <td style="vertical-align: middle; padding: 16px 20px; color: #475569; font-weight: 500; font-size: 0.8125rem;">${className}</td>
              <td style="vertical-align: middle; padding: 16px 20px; color: #475569; font-weight: 500; font-size: 0.8125rem;">${semName}</td>
              <td style="vertical-align: middle; text-align: right; padding: 16px 20px; white-space: nowrap;">
                <button style="background: transparent; color: #94a3b8; border: none; padding: 6px 8px; cursor: pointer; transition: all 0.2s; border-radius: 6px;" onmouseover="this.style.color='#10b981'" onmouseout="this.style.color='#94a3b8'" onclick="openLcModal('${e.id}')" title="Generate LC"><i class="fa-solid fa-file-contract"></i></button>
                <button style="background: transparent; color: #94a3b8; border: none; padding: 6px 8px; cursor: pointer; transition: all 0.2s; border-radius: 6px;" onmouseover="this.style.color='#4f46e5'" onmouseout="this.style.color='#94a3b8'" onclick="openAdvancedEnrolmentModal('${e.id}')" title="View"><i class="fa-solid fa-eye"></i></button>
                <button style="background: transparent; color: #94a3b8; border: none; padding: 6px 8px; cursor: pointer; transition: all 0.2s; border-radius: 6px;" onmouseover="this.style.color='#4f46e5'" onmouseout="this.style.color='#94a3b8'" onclick="openAdvancedEnrolmentModal('${e.id}')" title="Edit"><i class="fa-solid fa-pen-to-square"></i></button>
                <button style="background: transparent; color: #94a3b8; border: none; padding: 6px 8px; cursor: pointer; transition: all 0.2s; border-radius: 6px;" onmouseover="this.style.color='#ef4444'" onmouseout="this.style.color='#94a3b8'" onclick="deleteEnrolment('${e.id}')" title="Delete"><i class="fa-solid fa-trash-can"></i></button>
              </td>
            </tr>
            `;
                    }).join('');

                    if (typeof window.updateBulkBatchBtn === 'function') window.updateBulkBatchBtn();
                }

                window.deleteEnrolment = async function (id) {
                    if (!confirm('Delete this enrolment?')) return;
                    try {
                        const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                            method: 'POST',
                            headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'soft_delete_record', data: { id, table: 'student_enrolments' } })
                        });
                        const result = await res.json();
                        if (!result.success) throw new Error(result.error);
                        showToast('Enrolment deleted.', 'success');
                        fetchExistingEnrolments();
                    } catch (e) { showToast('Delete failed: ' + e.message, 'error'); }
                }

                window.updateBulkBatchBtn = function() {
                    const checked = document.querySelectorAll('.enrol-cb:checked');
                    const btnBatch = document.getElementById('btn-show-bulk-batch');
                    const btnSubject = document.getElementById('btn-show-bulk-subject');
                    const btnPromote = document.getElementById('btn-show-promote-wizard');
                    const btnReassign = document.getElementById('btn-reassign-rolls');
                    if (checked.length > 0) {
                        if (btnBatch) btnBatch.classList.remove('hidden');
                        if (btnSubject) btnSubject.classList.remove('hidden');
                        if (btnPromote) btnPromote.classList.remove('hidden');
                        if (btnReassign) btnReassign.classList.remove('hidden');
                    } else {
                        if (btnBatch) btnBatch.classList.add('hidden');
                        if (btnSubject) btnSubject.classList.add('hidden');
                        if (btnPromote) btnPromote.classList.add('hidden');
                        const semVal = document.getElementById('enrol-filter-sem')?.value;
                        if (btnReassign) {
                            if (semVal && window.enrolDataRaw && window.enrolDataRaw.length > 0) {
                                btnReassign.classList.remove('hidden');
                            } else {
                                btnReassign.classList.add('hidden');
                            }
                        }
                    }
                };

                document.getElementById('enrol-select-all').addEventListener('change', function() {
                    const checkboxes = document.querySelectorAll('.enrol-cb');
                    checkboxes.forEach(cb => cb.checked = this.checked);
                    window.updateBulkBatchBtn();
                });

                document.getElementById('btn-show-bulk-batch').addEventListener('click', () => {
                    const semId = document.getElementById('enrol-filter-sem').value;
                    if (!semId) {
                        showToast("Please select a specific Semester in the filters to assign a batch.", "error");
                        return;
                    }
                    const checked = document.querySelectorAll('.enrol-cb:checked');
                    document.getElementById('bulk-batch-count').innerText = checked.length;
                    
                    const batchSelect = document.getElementById('bulk-batch-select');
                    const batches = cache.batches.filter(b => b.semester_id === semId);
                    if(batches.length === 0) {
                        batchSelect.innerHTML = '<option value="">No batches found for this semester</option>';
                    } else {
                        batchSelect.innerHTML = '<option value="">Select Batch</option>' + batches.map(b => `<option value="${b.id}">${b.batch_name}</option>`).join('');
                    }
                    
                    document.getElementById('bulk-batch-modal').classList.add('active');
                });

                document.getElementById('btn-save-bulk-batch').addEventListener('click', async () => {
                    const batchId = document.getElementById('bulk-batch-select').value;
                    if (!batchId) return showToast("Please select a batch.", "error");
                    
                    const checked = document.querySelectorAll('.enrol-cb:checked');
                    const enrolIds = Array.from(checked).map(cb => cb.value);
                    
                    const btn = document.getElementById('btn-save-bulk-batch');
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
                    
                    try {
                        const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                            method: 'POST',
                            headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                action: 'bulk_assign_batch',
                                data: {
                                    p_enrolment_ids: enrolIds,
                                    p_batch_id: batchId
                                }
                            })
                        });
                        
                        const result = await res.json();
                        if (res.status !== 200 || !result) {
                             throw new Error(result?.error || 'Failed to assign batch via API');
                        }
                        
                        showToast("Batch assigned to selected students successfully.", "success");
                        document.getElementById('bulk-batch-modal').classList.remove('active');
                        document.getElementById('enrol-select-all').checked = false;
                        window.updateBulkBatchBtn();
                        fetchExistingEnrolments();
                    } catch(err) {
                        showToast("Failed to assign batch: " + err.message, "error");
                    } finally {
                        btn.disabled = false;
                        btn.innerHTML = '<i class="fa-solid fa-check"></i> Apply Batch';
                    }
                });

                document.getElementById('btn-show-bulk-subject').addEventListener('click', () => {
                    const semId = document.getElementById('enrol-filter-sem').value;
                    if (!semId) {
                        showToast("Please select a specific Semester in the filters to assign subjects.", "error");
                        return;
                    }
                    const checked = document.querySelectorAll('.enrol-cb:checked');
                    document.getElementById('bulk-subject-count').innerText = checked.length;
                    
                    const container = document.getElementById('bulk-subject-checkboxes');
                    const subjects = cache.subjects.filter(s => s.semester_id === semId);
                    if(subjects.length === 0) {
                        container.innerHTML = '<p style="color: var(--text-muted);">No subjects found for this semester</p>';
                    } else {
                        container.innerHTML = subjects.map(s => `
                            <label style="display: flex; align-items: center; gap: 0.75rem; cursor: pointer; padding: 10px 16px; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px;">
                                <input type="checkbox" class="bulk-sub-cb" value="${s.id}" style="width: 16px; height: 16px; accent-color: var(--indigo); cursor: pointer;">
                                <span style="font-weight: 600; color: #1e293b; font-size: 0.9rem;">${s.subject_name}</span>
                            </label>
                        `).join('');
                    }
                    
                    document.getElementById('bulk-subject-modal').classList.add('active');
                });

                document.getElementById('btn-save-bulk-subject').addEventListener('click', async () => {
                    const checkedSubs = document.querySelectorAll('.bulk-sub-cb:checked');
                    if (checkedSubs.length === 0) return showToast("Please select at least one subject.", "error");
                    
                    const subjectIds = Array.from(checkedSubs).map(cb => cb.value);
                    const checkedEnrols = document.querySelectorAll('.enrol-cb:checked');
                    const enrolIds = Array.from(checkedEnrols).map(cb => cb.value);
                    
                    const btn = document.getElementById('btn-save-bulk-subject');
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
                    
                    try {
                        const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                            method: 'POST',
                            headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                action: 'bulk_assign_subjects',
                                data: {
                                    p_enrolment_ids: enrolIds,
                                    p_subject_ids: subjectIds
                                }
                            })
                        });
                        
                        const result = await res.json();
                        if (res.status !== 200 || !result) {
                             throw new Error(result?.error || 'Failed to assign subjects via API');
                        }
                        
                        showToast("Subjects assigned to selected students successfully.", "success");
                        document.getElementById('bulk-subject-modal').classList.remove('active');
                        document.getElementById('enrol-select-all').checked = false;
                        window.updateBulkBatchBtn();
                        fetchExistingEnrolments();
                    } catch(err) {
                        showToast("Failed to assign subjects: " + err.message, "error");
                    } finally {
                        btn.disabled = false;
                        btn.innerHTML = '<i class="fa-solid fa-check"></i> Apply Subjects';
                    }
                });

                // --- RE-ASSIGN ROLL NUMBERS LOGIC ---
                let reassignCandidates = [];

                function updateReassignPreview() {
                    const strategy = document.getElementById('reassign-strategy')?.value || 'gap_close';
                    const startNo = parseInt(document.getElementById('reassign-start-no')?.value, 10) || 1;
                    const tbody = document.getElementById('reassign-preview-tbody');
                    if (!tbody) return;

                    const list = [...reassignCandidates];

                    list.sort((a, b) => {
                        if (strategy === 'name_asc') {
                            const nA = a.student_admissions?.profiles?.full_name || '';
                            const nB = b.student_admissions?.profiles?.full_name || '';
                            return nA.localeCompare(nB);
                        } else if (strategy === 'adm_no') {
                            const adA = a.student_admissions?.admission_no || '';
                            const adB = b.student_admissions?.admission_no || '';
                            return adA.localeCompare(adB);
                        } else {
                            // gap_close: preserve numeric roll sequence
                            const rA = parseInt(a.roll_no, 10);
                            const rB = parseInt(b.roll_no, 10);
                            if (!isNaN(rA) && !isNaN(rB)) {
                                if (rA !== rB) return rA - rB;
                            }
                            const nA = a.student_admissions?.profiles?.full_name || '';
                            const nB = b.student_admissions?.profiles?.full_name || '';
                            return nA.localeCompare(nB);
                        }
                    });

                    window.currentReassignPreview = list.map((item, idx) => ({
                        enrolment_id: item.id,
                        roll_no: (startNo + idx).toString()
                    }));

                    tbody.innerHTML = list.map((item, idx) => {
                        const newRoll = startNo + idx;
                        const currentRoll = item.roll_no || '-';
                        const name = item.student_admissions?.profiles?.full_name || 'Student';
                        const isChanged = String(currentRoll) !== String(newRoll);

                        return `
                            <tr style="border-bottom: 1px solid #f1f5f9;">
                                <td style="padding: 8px 14px; font-weight: 600; color: #1e293b;">${name}</td>
                                <td style="padding: 8px 14px; text-align: center; color: #64748b;">${currentRoll}</td>
                                <td style="padding: 8px 14px; text-align: center; font-weight: 700; color: ${isChanged ? '#059669' : '#64748b'};">
                                    ${newRoll} ${isChanged ? '<i class="fa-solid fa-arrow-right" style="font-size:10px; margin-left:4px; opacity:0.6;"></i>' : ''}
                                </td>
                            </tr>
                        `;
                    }).join('');
                }

                const btnReassignEl = document.getElementById('btn-reassign-rolls');
                if (btnReassignEl) {
                    btnReassignEl.addEventListener('click', () => {
                        const checkedCbs = Array.from(document.querySelectorAll('.enrol-cb:checked'));
                        const semId = document.getElementById('enrol-filter-sem')?.value;

                        if (checkedCbs.length > 0) {
                            const checkedIds = new Set(checkedCbs.map(cb => cb.value));
                            reassignCandidates = (window.enrolDataRaw || []).filter(e => checkedIds.has(e.id));
                            const b = document.getElementById('reassign-scope-badge');
                            if (b) b.textContent = `${reassignCandidates.length} Selected`;
                        } else if (semId && window.enrolDataRaw && window.enrolDataRaw.length > 0) {
                            reassignCandidates = [...window.enrolDataRaw];
                            const b = document.getElementById('reassign-scope-badge');
                            if (b) b.textContent = 'Entire Semester';
                        } else {
                            return showToast('Please select students or filter by a specific Semester first.', 'error');
                        }

                        if (reassignCandidates.length === 0) {
                            return showToast('No students found to re-assign.', 'error');
                        }

                        const countEl = document.getElementById('reassign-count');
                        if (countEl) countEl.textContent = reassignCandidates.length;
                        const startEl = document.getElementById('reassign-start-no');
                        if (startEl) startEl.value = '1';
                        const stratEl = document.getElementById('reassign-strategy');
                        if (stratEl) stratEl.value = 'gap_close';
                        const errEl = document.getElementById('reassign-error');
                        if (errEl) errEl.style.display = 'none';

                        updateReassignPreview();
                        const modal = document.getElementById('reassign-rolls-modal');
                        if (modal) modal.classList.add('active');
                    });
                }

                const stratSelect = document.getElementById('reassign-strategy');
                if (stratSelect) stratSelect.addEventListener('change', updateReassignPreview);
                const startInput = document.getElementById('reassign-start-no');
                if (startInput) startInput.addEventListener('input', updateReassignPreview);

                const btnConfirmReassign = document.getElementById('btn-confirm-reassign-rolls');
                if (btnConfirmReassign) {
                    btnConfirmReassign.addEventListener('click', async () => {
                        if (!window.currentReassignPreview || window.currentReassignPreview.length === 0) {
                            return showToast('No assignments to apply.', 'error');
                        }

                        const errEl = document.getElementById('reassign-error');
                        if (errEl) errEl.style.display = 'none';

                        const btn = document.getElementById('btn-confirm-reassign-rolls');
                        const originalHtml = btn.innerHTML;
                        btn.disabled = true;
                        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Applying...';

                        try {
                            const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                                method: 'POST',
                                headers: {
                                    'Authorization': `Bearer ${currentSession?.access_token || ''}`,
                                    'Content-Type': 'application/json'
                                },
                                body: JSON.stringify({
                                    action: 'reassign_roll_numbers',
                                    assignments: window.currentReassignPreview
                                })
                            });
                            const result = await res.json();
                            if (!result.success) throw new Error(result.error || 'Failed to reassign roll numbers');

                            showToast(result.message || `Successfully re-assigned roll numbers for ${window.currentReassignPreview.length} students!`, 'success');
                            const modal = document.getElementById('reassign-rolls-modal');
                            if (modal) modal.classList.remove('active');
                            if (typeof fetchExistingEnrolments === 'function') fetchExistingEnrolments();
                        } catch (err) {
                            if (errEl) {
                                errEl.textContent = err.message;
                                errEl.style.display = 'block';
                            } else {
                                showToast(err.message, 'error');
                            }
                        } finally {
                            btn.disabled = false;
                            btn.innerHTML = originalHtml;
                        }
                    });
                }
                
                // Promotion Wizard logic
                document.getElementById('btn-show-promote-wizard').addEventListener('click', () => {
                    const checked = document.querySelectorAll('.enrol-cb:checked');
                    document.getElementById('promote-wizard-count').innerText = checked.length;
                    
                    const instId = document.getElementById('enrol-filter-institute').value;
                    
                    populateDropdown('promote-wizard-year', cache.academicYears.filter(a => a.institute_id === instId), 'year_name');
                    populateDropdown('promote-wizard-dept', cache.departments.filter(d => d.institute_id === instId), 'department_name');
                    
                    document.getElementById('promote-wizard-class').innerHTML = '<option value="">Select Class</option>';
                    document.getElementById('promote-wizard-sem').innerHTML = '<option value="">Select Semester</option>';
                    
                    // Clear and reattach listeners to prevent duplicates
                    const deptEl = document.getElementById('promote-wizard-dept');
                    const classEl = document.getElementById('promote-wizard-class');
                    const semEl = document.getElementById('promote-wizard-sem');
                    
                    const newDeptEl = deptEl.cloneNode(true);
                    deptEl.parentNode.replaceChild(newDeptEl, deptEl);
                    const newClassEl = classEl.cloneNode(true);
                    classEl.parentNode.replaceChild(newClassEl, classEl);
                    const newSemEl = semEl.cloneNode(true);
                    semEl.parentNode.replaceChild(newSemEl, semEl);
                    
                    document.getElementById('promote-wizard-batches').innerHTML = '<span style="color:#94a3b8; font-size: 0.9rem;">Select a semester first</span>';
                    document.getElementById('promote-wizard-subjects').innerHTML = '<span style="color:#94a3b8; font-size: 0.9rem;">Select a semester first</span>';
                    document.getElementById('promote-wizard-roll').value = '';
                    
                    newDeptEl.addEventListener('change', (e) => {
                        if (e.target.value) {
                            populateDropdown('promote-wizard-class', cache.classes.filter(c => c.department_id === e.target.value), 'class_name');
                        } else {
                            document.getElementById('promote-wizard-class').innerHTML = '<option value="">Select Class</option>';
                        }
                        document.getElementById('promote-wizard-sem').innerHTML = '<option value="">Select Semester</option>';
                        document.getElementById('promote-wizard-batches').innerHTML = '<span style="color:#94a3b8; font-size: 0.9rem;">Select a semester first</span>';
                        document.getElementById('promote-wizard-subjects').innerHTML = '<span style="color:#94a3b8; font-size: 0.9rem;">Select a semester first</span>';
                    });
                    
                    newClassEl.addEventListener('change', (e) => {
                        if (e.target.value) {
                            populateDropdown('promote-wizard-sem', cache.semesters.filter(c => c.class_id === e.target.value), 'semester_name');
                        } else {
                            document.getElementById('promote-wizard-sem').innerHTML = '<option value="">Select Semester</option>';
                        }
                        document.getElementById('promote-wizard-batches').innerHTML = '<span style="color:#94a3b8; font-size: 0.9rem;">Select a semester first</span>';
                        document.getElementById('promote-wizard-subjects').innerHTML = '<span style="color:#94a3b8; font-size: 0.9rem;">Select a semester first</span>';
                    });

                    newSemEl.addEventListener('change', (e) => {
                        const sId = e.target.value;
                        if (sId) {
                            const batches = cache.batches.filter(b => b.semester_id === sId);
                            if (batches.length) {
                                document.getElementById('promote-wizard-batches').innerHTML = batches.map(b => `
                                    <label style="display: flex; align-items: center; gap: 0.75rem; cursor: pointer; padding: 8px 12px; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 4px; transition: all 0.2s;" onmouseover="this.style.borderColor='#14b8a6'; this.style.background='#f0fdfa'" onmouseout="this.style.borderColor='#e2e8f0'; this.style.background='#fff'">
                                        <input type="checkbox" class="promote-batch-cb" value="${b.id}" style="accent-color: #14b8a6; width: 18px; height: 18px;">
                                        <span style="font-weight: 500; color: #334155; font-size: 0.95rem;">${b.batch_name}</span>
                                    </label>
                                `).join('');
                            } else {
                                document.getElementById('promote-wizard-batches').innerHTML = '<span style="color:#94a3b8; font-size: 0.9rem;">No batches found</span>';
                            }

                            const subjects = cache.subjects.filter(s => s.semester_id === sId);
                            if (subjects.length) {
                                document.getElementById('promote-wizard-subjects').innerHTML = subjects.map(s => `
                                    <label style="display: flex; align-items: center; gap: 0.75rem; cursor: pointer; padding: 8px 12px; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 4px; transition: all 0.2s;" onmouseover="this.style.borderColor='#14b8a6'; this.style.background='#f0fdfa'" onmouseout="this.style.borderColor='#e2e8f0'; this.style.background='#fff'">
                                        <input type="checkbox" class="promote-sub-cb" value="${s.id}" style="accent-color: #14b8a6; width: 18px; height: 18px;">
                                        <span style="font-weight: 500; color: #334155; font-size: 0.95rem;">${s.subject_name}</span>
                                    </label>
                                `).join('');
                            } else {
                                document.getElementById('promote-wizard-subjects').innerHTML = '<span style="color:#94a3b8; font-size: 0.9rem;">No subjects found</span>';
                            }
                        } else {
                            document.getElementById('promote-wizard-batches').innerHTML = '<span style="color:#94a3b8; font-size: 0.9rem;">Select a semester first</span>';
                            document.getElementById('promote-wizard-subjects').innerHTML = '<span style="color:#94a3b8; font-size: 0.9rem;">Select a semester first</span>';
                        }
                    });

                    document.getElementById('promote-wizard-modal').classList.add('active');
                });
                
                document.getElementById('btn-save-promote').addEventListener('click', async () => {
                    const yearId = document.getElementById('promote-wizard-year').value;
                    const deptId = document.getElementById('promote-wizard-dept').value;
                    const classId = document.getElementById('promote-wizard-class').value;
                    const semId = document.getElementById('promote-wizard-sem').value;
                    const rollNo = document.getElementById('promote-wizard-roll').value.trim();
                    const instId = document.getElementById('enrol-filter-institute').value;
                    
                    if (!yearId || !deptId || !classId || !semId || !instId) {
                        return showToast('Please select all target fields for promotion.', 'error');
                    }
                    
                    const checkedEnrols = document.querySelectorAll('.enrol-cb:checked');
                    const enrolIds = Array.from(checkedEnrols).map(cb => cb.value);
                    
                    const checkedSubs = document.querySelectorAll('.promote-sub-cb:checked');
                    const subjectIds = Array.from(checkedSubs).map(cb => cb.value);

                    const checkedBatches = document.querySelectorAll('.promote-batch-cb:checked');
                    const batchIds = Array.from(checkedBatches).map(cb => cb.value);

                    const btn = document.getElementById('btn-save-promote');
                    const originalText = btn.innerHTML;
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Promoting...';
                    
                    try {
                        const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                            method: 'POST',
                            headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                action: 'promote_students',
                                institute_id: instId,
                                target_academic_year_id: yearId,
                                target_department_id: deptId,
                                target_class_id: classId,
                                target_semester_id: semId,
                                student_enrolment_ids: enrolIds,
                                target_batch_ids: batchIds,
                                target_subject_ids: subjectIds,
                                starting_roll_no: rollNo || null
                            })
                        });
                        
                        const result = await res.json();
                        if (res.status !== 200 || !result.success) {
                             throw new Error(result?.error || result?.message || 'Promotion failed');
                        }
                        
                        showToast(`Successfully promoted ${result.promoted_count} students!`, 'success');
                        document.getElementById('promote-wizard-modal').classList.remove('active');
                        document.getElementById('enrol-select-all').checked = false;
                        window.updateBulkBatchBtn();
                        fetchExistingEnrolments();
                    } catch(err) {
                        showToast("Failed to promote students: " + err.message, "error");
                    } finally {
                        btn.disabled = false;
                        btn.innerHTML = originalText;
                    }
                });
            }

            window.selectStudent = function (id, name, admNo) {
                const displayEl = document.getElementById('enrol-selected-student');
                displayEl.textContent = `${name} ${admNo ? '(' + admNo + ')' : ''}`;
                displayEl.style.display = 'block';
                document.getElementById('enrol-selected-student-id').value = id;
                document.getElementById('enrol-search-results').classList.add('hidden');
                document.getElementById('enrol-search-student').value = '';
                validateEnrolForm();
            }

            function validateEnrolForm() {
                const studentId = document.getElementById('enrol-selected-student-id').value;
                const deptId = document.getElementById('enrol-dept').value;
                const classId = document.getElementById('enrol-class').value;
                const semId = document.getElementById('enrol-sem').value;
                const batchChecked = document.querySelectorAll('input[name="enrol-batch-cb"]:checked').length > 0;

                const btn = document.getElementById('btn-save-enrolment');
                btn.disabled = !(studentId && deptId && classId && semId && batchChecked);
            }

            function renderBatchCheckboxes(batches) {
                const container = document.getElementById('enrol-batches-container');
                if (!batches || batches.length === 0) {
                    container.innerHTML = '<div style="padding: 2rem; text-align: center; color: #94a3b8; border: 2px dashed #e2e8f0; border-radius: 12px; width: 100%;"><i class="fa-solid fa-users-viewfinder" style="font-size: 24px; margin-bottom: 12px; color: #cbd5e1;"></i><p style="margin: 0; font-size: 0.9rem; font-weight: 500;">No batches available for this semester.</p></div>';
                    return;
                }

                container.innerHTML = batches.map(b => `
        <label style="display: flex; align-items: center; gap: 0.75rem; cursor: pointer; padding: 12px 16px; background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; transition: all 0.2s;" onmouseover="this.style.borderColor='#10b981'; this.style.background='#f0fdf4'" onmouseout="this.style.borderColor='#e2e8f0'; this.style.background='#fff'">
            <input type="checkbox" name="enrol-batch-cb" value="${b.id}" onchange="validateEnrolForm()" style="width: 18px; height: 18px; accent-color: #10b981; cursor: pointer;">
            <span style="font-weight: 600; color: #1e293b; font-size: 0.95rem;">${b.batch_name}</span>
        </label>
    `).join('');
            }

            function renderSubjectCheckboxes(subjects) {
                const container = document.getElementById('enrol-subjects-container');
                const selectAllCb = document.getElementById('enrol-subject-select-all');
                if (!subjects || subjects.length === 0) {
                    container.innerHTML = '<div style="padding: 2rem; text-align: center; color: #94a3b8; border: 2px dashed #e2e8f0; border-radius: 12px; width: 100%;"><i class="fa-solid fa-book-open" style="font-size: 24px; margin-bottom: 12px; color: #cbd5e1;"></i><p style="margin: 0; font-size: 0.9rem; font-weight: 500;">No subjects available for this semester.</p></div>';
                    if (selectAllCb) selectAllCb.disabled = true;
                    return;
                }

                if (selectAllCb) {
                    selectAllCb.disabled = false;
                    selectAllCb.checked = true; // default select all
                }

                container.innerHTML = subjects.map(s => `
        <label style="display: flex; align-items: center; gap: 0.75rem; cursor: pointer; padding: 12px 16px; background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; transition: all 0.2s;" onmouseover="this.style.borderColor='#10b981'; this.style.background='#f0fdf4'" onmouseout="this.style.borderColor='#e2e8f0'; this.style.background='#fff'">
            <input type="checkbox" name="enrol-subject-cb" value="${s.id}" checked onchange="validateEnrolForm()" style="width: 18px; height: 18px; accent-color: #10b981; cursor: pointer;">
            <span style="font-weight: 600; color: #1e293b; font-size: 0.95rem;">${s.subject_name}</span>
        </label>
    `).join('');
            }

            async function suggestNextRollNumber(semId) {
                const rollInput = document.getElementById('enrol-roll');
                const suggBadge = document.getElementById('enrol-roll-suggestion');
                if (!semId || !rollInput) return;

                try {
                    if (suggBadge) {
                        suggBadge.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Checking...';
                        suggBadge.style.display = 'inline-flex';
                    }

                    const { data, error } = await supabase
                        .from('student_enrolments')
                        .select('roll_no')
                        .eq('semester_id', semId)
                        .is('deleted_at', null);

                    if (error) throw error;

                    const numbers = (data || [])
                        .map(r => parseInt(String(r.roll_no).trim(), 10))
                        .filter(n => !isNaN(n) && n > 0);

                    let nextRoll = 1;
                    let gapRoll = null;

                    if (numbers.length > 0) {
                        numbers.sort((a, b) => a - b);
                        const maxRoll = numbers[numbers.length - 1];
                        nextRoll = maxRoll + 1;

                        const numSet = new Set(numbers);
                        for (let i = 1; i < maxRoll; i++) {
                            if (!numSet.has(i)) {
                                gapRoll = i;
                                break;
                            }
                        }
                    }

                    const wasAutoFilled = rollInput.getAttribute('data-autofilled') === 'true';
                    if (!rollInput.value.trim() || wasAutoFilled) {
                        rollInput.value = nextRoll.toString();
                        rollInput.setAttribute('data-autofilled', 'true');
                        if (typeof validateEnrolForm === 'function') validateEnrolForm();
                    }

                    if (suggBadge) {
                        let text = `Next: ${nextRoll}`;
                        if (gapRoll) {
                            text += ` • Gap: ${gapRoll}`;
                        }
                        suggBadge.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles"></i> Suggested: ${text}`;
                        suggBadge.style.display = 'inline-flex';
                        suggBadge.onclick = () => {
                            rollInput.value = nextRoll.toString();
                            rollInput.setAttribute('data-autofilled', 'true');
                            if (typeof validateEnrolForm === 'function') validateEnrolForm();
                            if (typeof showToast === 'function') showToast(`Roll number set to ${nextRoll}`, 'info');
                        };
                    }
                } catch (err) {
                    console.warn('Could not suggest next roll number:', err);
                    if (suggBadge) suggBadge.style.display = 'none';
                }
            }

            async function saveStudentEnrolment() {
                const studentAdmissionId = document.getElementById('enrol-selected-student-id').value;
                if (!studentAdmissionId) return;

                const instId = document.getElementById('enrol-filter-institute').value;
                const yearId = document.getElementById('enrol-filter-year').value;
                const deptId = document.getElementById('enrol-dept').value;
                const classId = document.getElementById('enrol-class').value;
                const semId = document.getElementById('enrol-sem').value;

                const enrolType = document.getElementById('enrol-type').value;
                const rollNo = document.getElementById('enrol-roll').value.trim();
                const pnrNo = document.getElementById('enrol-pnr').value.trim();

                const errEl = document.getElementById('enrol-form-error');
                errEl.style.display = 'none';

                if (!deptId || !classId || !semId) {
                    errEl.textContent = 'Please complete all required dropdowns.';
                    errEl.style.display = 'block';
                    return;
                }

                if (!rollNo) {
                    errEl.textContent = 'Roll number is compulsory.';
                    errEl.style.display = 'block';
                    return;
                }

                const checkedBatches = Array.from(document.querySelectorAll('input[name="enrol-batch-cb"]:checked')).map(cb => cb.value);
                const checkedSubjects = Array.from(document.querySelectorAll('input[name="enrol-subject-cb"]:checked')).map(cb => cb.value);

                const btn = document.getElementById('btn-save-enrolment');
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';


                try {
                    const payload = {
                        action: 'enrol_student',
                        student_admission_id: studentAdmissionId,
                        institute_id: instId,
                        academic_year_id: yearId,
                        department_id: deptId,
                        class_id: classId,
                        semester_id: semId,
                        batch_ids: checkedBatches,
                        subject_ids: checkedSubjects,
                        enrolment_type: enrolType,
                        roll_no: rollNo || undefined,
                        pnr_no: pnrNo || undefined
                    };

                    const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                    const result = await res.json();

                    if (!result.success) throw new Error(result.error);
                    showToast('Successfully enrolled student!', "success");

                    // Reset form for next enrolment
                    document.getElementById('enrol-search-student').value = '';
                    const selStudent = document.getElementById('enrol-selected-student');
                    selStudent.textContent = '';
                    selStudent.style.display = 'none';
                    document.getElementById('enrol-selected-student-id').value = '';
                    const rInput = document.getElementById('enrol-roll');
                    if (rInput) {
                        rInput.value = '';
                        rInput.removeAttribute('data-autofilled');
                    }
                    const sBadge = document.getElementById('enrol-roll-suggestion');
                    if (sBadge) sBadge.style.display = 'none';
                    document.getElementById('enrol-pnr').value = '';
                    validateEnrolForm();
                    
                    document.getElementById('btn-hide-enrol-form').click();
                    if (typeof fetchExistingEnrolments === 'function') fetchExistingEnrolments();

                } catch (err) {
                    errEl.textContent = err.message;
                    errEl.style.display = 'block';
                } finally {
                    btn.disabled = false;
                    btn.innerHTML = '<i class="fa-solid fa-check" style="font-size:16px;"></i> Save Enrolment';

                }
            }

            // --- FIND DUPLICATES LOGIC ---
            document.addEventListener('DOMContentLoaded', () => {
                const dupBtn = document.getElementById('btn-find-duplicate-enrols');
                if (dupBtn) {
                    dupBtn.addEventListener('click', async () => {
                        const instId = document.getElementById('enrol-filter-institute').value;
                        const yearId = document.getElementById('enrol-filter-year').value;
                        const deptId = document.getElementById('enrol-filter-dept').value;
                        const classId = document.getElementById('enrol-filter-class').value;
                const semId = document.getElementById('enrol-filter-sem').value;

                if (!instId || !yearId) {
                    showToast('Please select Institute and Academic Year first.', 'error');
                    return;
                }

                const btn = document.getElementById('btn-find-duplicate-enrols');
                const origHtml = btn.innerHTML;
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Finding...';


                try {
                    const { data: rpcData, error } = await supabase.rpc('find_duplicate_enrolments', {
                        p_institute_id: instId,
                        p_year_id: yearId,
                        p_dept_id: deptId || null,
                        p_class_id: classId || null,
                        p_sem_id: semId || null
                    });

                    if (error) throw error;
                    
                    let duplicatesFound = [];
                    (rpcData || []).forEach(group => {
                        group.enrolments.forEach(e => {
                            const existing = duplicatesFound.find(d => d.id === e.id);
                            if (existing) {
                                if (!existing.reason.includes(group.type)) {
                                    existing.reason += ` & ${group.type}`;
                                }
                            } else {
                                duplicatesFound.push({ ...e, reason: group.type });
                            }
                        });
                    });

                    const tbody = document.getElementById('duplicate-enrolments-table-body');
                    if (duplicatesFound.length === 0) {
                        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 2rem;">No duplicates found! 🎉</td></tr>';
                    } else {
                        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 2rem;"><i class="fa-solid fa-spinner fa-spin" style="margin-bottom:10px;"></i><br>Fetching attendance data...</td></tr>';

                        document.getElementById('duplicate-enrolments-modal').classList.add('active');

                        // Fetch attendance counts
                        for (let i = 0; i < duplicatesFound.length; i++) {
                            const e = duplicatesFound[i];
                            try {
                                const { count } = await supabase.from('attendance_records')
                                    .select('*', { count: 'exact', head: true })
                                    .eq('student_enrolment_id', e.id)
                                    .is('deleted_at', null);
                                e.attCount = count || 0;
                            } catch (err) { e.attCount = '?'; }
                        }

                        // Render table
                        tbody.innerHTML = duplicatesFound.map(e => {
                            const name = e.student_admissions?.profiles?.full_name || 'N/A';
                            const admNo = e.student_admissions?.admission_no || '-';
                            const isSafe = e.attCount === 0;

                            return `
                <tr style="border-bottom: 1px solid #f1f5f9; background: #fff; transition: background 0.2s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#fff'">
                  <td style="padding: 1rem 1.25rem; vertical-align: middle; font-weight: 600; color: #0f172a; font-size: 0.8125rem;">${name}</td>
                  <td style="padding: 1rem 1.25rem; vertical-align: middle; color: #475569; font-size: 0.8125rem;">${admNo}</td>
                  <td style="padding: 1rem 1.25rem; vertical-align: middle; color: #475569; font-size: 0.8125rem;">${e.roll_no || '-'}</td>
                  <td style="padding: 1rem 1.25rem; vertical-align: middle;"><span style="display: inline-flex; align-items: center; background: #fee2e2; color: #dc2626; padding: 4px 10px; border-radius: 20px; font-size: 0.75rem; font-weight: 600;">${e.reason}</span></td>
                  <td style="padding: 1rem 1.25rem; vertical-align: middle; text-align: center; font-weight: bold; color: ${isSafe ? '#059669' : '#dc2626'}; font-size: 0.8125rem;">${e.attCount}</td>
                  <td style="padding: 1rem 1.25rem; vertical-align: middle; text-align: right;">
                    <button style="background: transparent; border: none; color: #94a3b8; cursor: pointer; padding: 4px 8px; transition: color 0.2s;" onmouseover="this.style.color='#ef4444'" onmouseout="this.style.color='#94a3b8'" onclick="softDeleteDuplicateEnrolment('${e.id}', ${e.attCount})" title="Delete Duplicate"><i class="fa-solid fa-trash" style="font-size:14px;"></i></button>
                  </td>
                </tr>
              `;
                        }).join('');

                        return; // Already showed modal
                    }

                    document.getElementById('duplicate-enrolments-modal').classList.add('active');

                } catch (err) {
                    console.error(err);
                    showToast('Failed to find duplicates: ' + err.message, 'error');
                } finally {
                    btn.disabled = false;
                    btn.innerHTML = origHtml;

                }
            });
            }
            });

            window.closeDuplicateEnrolModal = function () {
                document.getElementById('duplicate-enrolments-modal').classList.remove('active');
            };

            window.softDeleteDuplicateEnrolment = async function (id, attCount) {
                if (attCount > 0) {
                    if (!confirm(`WARNING: This enrolment has ${attCount} attendance records tied to it. Deleting it will hide those records. Are you absolutely sure?`)) return;
                } else {
                    if (!confirm('Are you sure you want to delete this duplicate enrolment?')) return;
                }

                try {
                    const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'soft_delete_record', data: { id, table: 'student_enrolments' } })
                    });
                    const result = await res.json();
                    if (!result.success) throw new Error(result.error);

                    showToast('Duplicate deleted successfully.', 'success');
                    document.getElementById('btn-find-duplicate-enrols').click(); // Refresh list

                    // Also refresh main enrolments table if visible
                    const refreshBtn = document.getElementById('btn-fetch-enrol');
                    if (refreshBtn) refreshBtn.click();
                } catch (e) {
                    alert('Failed to delete: ' + e.message);
                }
            };

            // ==========================================
            // BULK IMPORTS MODULE
            // ==========================================

            let parsedBulkData = [];
            const CHUNK_SIZE = 50;

            function downloadSample(type) {
                let csvContent = "data:text/csv;charset=utf-8,";
                let filename = `sample_${type}.csv`;
                if (type === 'admissions' || type === 'student_admissions') {
                    filename = 'sample_student_admissions.csv';
                    csvContent += "admission_no,register_no,full_name,email,phone,parent_phone,gender,dob\r\n2602772111921053,2602772111921053,Nilesh Anant Patil,nilesh@example.com,9420240054,9998887776,MALE,2004-05-15\r\n2602772111921054,2602772111921054,Pooja Suresh Sharma,pooja@example.com,9876543210,9998887775,FEMALE,2004-08-20";
                } else if (type === 'teacher_admissions' || type === 'teachers') {
                    filename = 'sample_teacher_admissions.csv';
                    csvContent += "full_name,email,register_no,phone,gender,dob\r\nDr. Robert Brown,robert.brown@example.com,FAC001,9876543220,MALE,1980-03-12\r\nProf. Sarah Connor,sarah.connor@example.com,FAC002,9876543221,FEMALE,1985-07-25";
                } else {
                    filename = 'sample_enrolment.csv';
                    csvContent += "admission_no,roll_no,pnr_no\r\n2602772111921053,01,PNR001\r\n2602772111921054,02,PNR002";
                }
                const encodedUri = encodeURI(csvContent);
                const link = document.createElement("a");
                link.setAttribute("href", encodedUri);
                link.setAttribute("download", filename);
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
            window.downloadSample = downloadSample;

            function normalizeEnrolmentRow(rawRow) {
                const row = {};
                for (const [key, val] of Object.entries(rawRow)) {
                    if (!key) continue;
                    const cleanKey = String(key).trim().toLowerCase().replace(/[\s\-_.]+/g, '_');
                    const cleanVal = val != null ? String(val).trim() : '';

                    if (cleanKey === 'admission_no' || cleanKey === 'admissionno' || cleanKey === 'admission_number' || cleanKey === 'adm_no' || cleanKey === 'admno' || cleanKey === 'admission') {
                        row.admission_no = cleanVal;
                    } else if (cleanKey === 'roll_no' || cleanKey === 'rollno' || cleanKey === 'roll_number' || cleanKey === 'roll' || cleanKey === 'roll_num' || cleanKey === 'rollnum') {
                        row.roll_no = cleanVal;
                    } else if (cleanKey === 'pnr_no' || cleanKey === 'pnrno' || cleanKey === 'pnr_number' || cleanKey === 'pnr') {
                        row.pnr_no = cleanVal;
                    } else {
                        row[cleanKey] = cleanVal;
                    }
                }
                return row;
            }

            function normalizeAdmissionRow(rawRow) {
                const row = {};
                for (const [key, val] of Object.entries(rawRow)) {
                    if (!key) continue;
                    const cleanKey = String(key).trim().toLowerCase().replace(/[\s\-_.]+/g, '_');
                    const cleanVal = val != null ? String(val).trim() : '';

                    if (cleanKey === 'full_name' || cleanKey === 'fullname' || cleanKey === 'name' || cleanKey === 'student_name') {
                        row.full_name = cleanVal;
                    } else if (cleanKey === 'email' || cleanKey === 'email_address' || cleanKey === 'mail') {
                        row.email = cleanVal;
                    } else if (cleanKey === 'register_no' || cleanKey === 'reg_no' || cleanKey === 'regno' || cleanKey === 'register_number' || cleanKey === 'registration_no' || cleanKey === 'registration_number') {
                        row.register_no = cleanVal;
                    } else if (cleanKey === 'admission_no' || cleanKey === 'adm_no' || cleanKey === 'admissionno' || cleanKey === 'admission_number') {
                        row.admission_no = cleanVal;
                    } else if (cleanKey === 'roll_no' || cleanKey === 'rollno' || cleanKey === 'roll') {
                        row.roll_no = cleanVal;
                    } else if (cleanKey === 'phone' || cleanKey === 'mobile' || cleanKey === 'phone_number' || cleanKey === 'mobile_no') {
                        row.phone = cleanVal;
                    } else if (cleanKey === 'parent_phone' || cleanKey === 'parent_mobile' || cleanKey === 'father_phone' || cleanKey === 'mother_phone') {
                        row.parent_phone = cleanVal;
                    } else if (cleanKey === 'password' || cleanKey === 'pass') {
                        row.password = cleanVal;
                    } else {
                        row[cleanKey] = cleanVal;
                    }
                }

                // If admission_no or register_no is provided, cross-fill if one is empty
                const primaryId = row.admission_no || row.register_no || '';
                if (primaryId) {
                    if (!row.admission_no) row.admission_no = primaryId;
                    if (!row.register_no) row.register_no = primaryId;
                }
                return row;
            }

            function processBulkData(rawData, previewThId, previewTbId, previewContainerId) {
                if (!rawData || !Array.isArray(rawData) || rawData.length === 0) {
                    showToast('The provided data is empty or invalid.', 'error');
                    document.getElementById(previewContainerId).classList.add('hidden');
                    parsedBulkData = [];
                    return;
                }

                const nonEmptyRows = rawData.filter(r => r && typeof r === 'object' && Object.values(r).some(v => v !== null && v !== undefined && String(v).trim() !== ''));
                if (nonEmptyRows.length === 0) {
                    showToast('The file does not contain any valid data rows.', 'error');
                    document.getElementById(previewContainerId).classList.add('hidden');
                    parsedBulkData = [];
                    return;
                }

                let maxLimit = previewContainerId.includes('enrol') ? 5000 : 100;
                if (nonEmptyRows.length > maxLimit) {
                    showToast(`Maximum ${maxLimit} rows allowed per upload limit.`, 'error');
                    document.getElementById(previewContainerId).classList.add('hidden');
                    parsedBulkData = [];
                    return;
                }

                const isEnrolment = previewContainerId.includes('enrol');
                let normalizedData = [];
                let missingCols = [];

                if (isEnrolment) {
                    normalizedData = nonEmptyRows.map(normalizeEnrolmentRow);
                    const sample = normalizedData[0] || {};
                    if (!('admission_no' in sample)) missingCols.push('admission_no');
                    if (!('roll_no' in sample)) missingCols.push('roll_no');

                    if (missingCols.length > 0) {
                        showToast(`Invalid File Format: Missing compulsory column(s): ${missingCols.join(', ')}. Both admission_no and roll_no are strictly compulsory!`, 'error');
                        document.getElementById(previewContainerId).classList.add('hidden');
                        parsedBulkData = [];
                        return;
                    }
                } else if (previewContainerId.includes('adm')) {
                    normalizedData = nonEmptyRows.map(normalizeAdmissionRow);
                    const sample = normalizedData[0] || {};
                    if (!('email' in sample)) missingCols.push('email');
                    if (!('full_name' in sample)) missingCols.push('full_name');
                    if (!('admission_no' in sample)) missingCols.push('admission_no');
                    if (!('register_no' in sample)) missingCols.push('register_no');

                    if (missingCols.length > 0) {
                        showToast(`Invalid File Format: Missing strictly compulsory column(s): ${missingCols.join(', ')}. Please check your file headers.`, 'error');
                        document.getElementById(previewContainerId).classList.add('hidden');
                        parsedBulkData = [];
                        return;
                    }

                    // Strict row-by-row validation: neither admission_no nor register_no can be blank!
                    const blankIdRows = normalizedData.filter(r => !r.admission_no || !r.register_no);
                    if (blankIdRows.length > 0) {
                        showToast(`Validation Error: ${blankIdRows.length} row(s) contain empty admission_no or register_no. Both are strictly compulsory!`, 'error');
                        document.getElementById(previewContainerId).classList.add('hidden');
                        parsedBulkData = [];
                        return;
                    }
                } else {
                    normalizedData = nonEmptyRows;
                }

                parsedBulkData = normalizedData;
                renderPreview(parsedBulkData, previewThId, previewTbId, previewContainerId);
            }

            function handleFileUpload(file, previewThId, previewTbId, previewContainerId) {
                if (!file) return;
                const isCsv = file.name.endsWith('.csv');
                
                const prefix = previewContainerId.split('-preview-container')[0]; // e.g. bulk-adm, bulk-tch-adm, bulk-enrol
                const nameEl = document.getElementById(`${prefix}-file-name`);
                const iconEl = document.getElementById(`${prefix}-icon`);
                const iconContEl = document.getElementById(`${prefix}-icon-container`);
                
                if (nameEl) nameEl.textContent = file.name;
                if (iconEl) {
                    iconEl.className = isCsv ? 'fa-solid fa-file-csv' : 'fa-solid fa-file-excel';
                    iconEl.style.color = isCsv ? '#10b981' : '#f59e0b';
                }
                if (iconContEl) {
                    iconContEl.style.transform = 'scale(1.1)';
                    setTimeout(() => iconContEl.style.transform = 'scale(1)', 200);
                }

                if (isCsv) {
                    Papa.parse(file, {
                        header: true,
                        skipEmptyLines: true,
                        complete: function (results) {
                            processBulkData(results.data, previewThId, previewTbId, previewContainerId);
                        }
                    });
                } else {
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        const data = new Uint8Array(e.target.result);
                        const workbook = XLSX.read(data, { type: 'array' });
                        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                        processBulkData(XLSX.utils.sheet_to_json(firstSheet), previewThId, previewTbId, previewContainerId);
                    };
                    reader.readAsArrayBuffer(file);
                }
            }

            function renderPreview(data, thId, tbId, containerId) {
                if (!data || data.length === 0) return;
                const isEnrolment = containerId.includes('enrol');
                const container = document.getElementById(containerId);
                const subtitle = container ? container.querySelector('p') : null;
                const startBtn = document.getElementById('btn-start-bulk-enrol');

                if (isEnrolment) {
                    const headers = ['Row No.', 'Admission No', 'Roll No', 'PNR No', 'Validation Status'];
                    document.getElementById(thId).innerHTML = headers.map(h => 
                        `<th style="color: #64748b; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; padding: 1.1rem 1.25rem; text-align: left; background: #f8fafc;">${h}</th>`
                    ).join('');

                    let invalidCount = 0;
                    document.getElementById(tbId).innerHTML = data.map((row, index) => {
                        const rowNum = index + 1;
                        const adm = (row.admission_no || '').trim();
                        const roll = (row.roll_no || '').trim();
                        const pnr = (row.pnr_no || '').trim();

                        const isMissingAdm = !adm;
                        const isMissingRoll = !roll;
                        const isInvalid = isMissingAdm || isMissingRoll;

                        if (isInvalid) {
                            invalidCount++;
                        }

                        const statusBadge = isInvalid
                            ? `<span style="background: #fee2e2; color: #dc2626; font-size: 0.75rem; padding: 4px 8px; border-radius: 9999px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;"><i class="fa-solid fa-circle-xmark"></i> Missing ${isMissingAdm && isMissingRoll ? 'Admission & Roll' : isMissingAdm ? 'Admission' : 'Roll'}</span>`
                            : `<span style="background: #dcfce7; color: #16a34a; font-size: 0.75rem; padding: 4px 8px; border-radius: 9999px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;"><i class="fa-solid fa-circle-check"></i> Valid</span>`;

                        const rowBg = isInvalid ? '#fff5f5' : '#fff';
                        const rowHover = isInvalid ? '#fee2e2' : '#f8fafc';

                        return `<tr style="border-bottom: 1px solid #f1f5f9; background: ${rowBg}; transition: background 0.2s;" onmouseover="this.style.background='${rowHover}'" onmouseout="this.style.background='${rowBg}'">
                            <td style="padding: 1rem 1.25rem; vertical-align: middle; font-weight: 600; color: #0f172a; font-size: 0.8125rem;">${rowNum}</td>
                            <td style="padding: 1rem 1.25rem; vertical-align: middle; color: ${isMissingAdm ? '#dc2626' : '#334155'}; font-size: 0.8125rem; font-weight: ${isMissingAdm ? '700' : '500'}; font-family: monospace;">${adm || '<span style="color: #ef4444; font-style: italic;">[MISSING]</span>'}</td>
                            <td style="padding: 1rem 1.25rem; vertical-align: middle; color: ${isMissingRoll ? '#dc2626' : '#334155'}; font-size: 0.8125rem; font-weight: ${isMissingRoll ? '700' : '600'}; font-family: monospace;">${roll || '<span style="color: #ef4444; font-style: italic;">[MISSING]</span>'}</td>
                            <td style="padding: 1rem 1.25rem; vertical-align: middle; color: #64748b; font-size: 0.8125rem; font-family: monospace;">${pnr || '-'}</td>
                            <td style="padding: 1rem 1.25rem; vertical-align: middle;">${statusBadge}</td>
                        </tr>`;
                    }).join('');

                    if (subtitle) {
                        if (invalidCount > 0) {
                            subtitle.innerHTML = `<span style="color: #dc2626; font-weight: 700;"><i class="fa-solid fa-triangle-exclamation"></i> Action Required: ${invalidCount} of ${data.length} row(s) are missing compulsory values. Both admission_no and roll_no are mandatory for every row!</span>`;
                            if (startBtn) {
                                startBtn.disabled = true;
                                startBtn.style.opacity = '0.5';
                                startBtn.style.cursor = 'not-allowed';
                                startBtn.title = `Fix ${invalidCount} invalid row(s) in your file first`;
                            }
                        } else {
                            subtitle.innerHTML = `<span style="color: #16a34a; font-weight: 600;"><i class="fa-solid fa-circle-check"></i> All ${data.length} row(s) validated successfully! Ready to enrol.</span>`;
                            if (startBtn) {
                                startBtn.disabled = false;
                                startBtn.style.opacity = '1';
                                startBtn.style.cursor = 'pointer';
                                startBtn.title = 'Ready to enrol';
                            }
                        }
                    }
                } else {
                    const headers = Object.keys(data[0]);
                    document.getElementById(thId).innerHTML = `<th style="color: #94a3b8; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; padding: 1.25rem 1.5rem; text-align: left;">Row No.</th>` + headers.map(h => `<th style="color: #94a3b8; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; padding: 1.25rem 1.5rem; text-align: left;">${h}</th>`).join('');

                    document.getElementById(tbId).innerHTML = data.map((row, index) =>
                        `<tr style="border-bottom: 1px solid #f1f5f9; background: #fff; transition: background 0.2s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#fff'"><td style="padding: 1.25rem 1.5rem; vertical-align: middle; font-weight: 600; color: #0f172a; font-size: 0.8125rem;">${index + 1}</td>${headers.map(h => `<td style="padding: 1.25rem 1.5rem; vertical-align: middle; color: #475569; font-size: 0.8125rem;">${row[h] || ''}</td>`).join('')}</tr>`
                    ).join('');

                    if (subtitle) {
                        subtitle.innerText = `Previewing ${data.length} rows. Scroll down to see more. Verify columns before importing.`;
                        subtitle.style.color = '#0284c7';
                        subtitle.style.fontWeight = '600';
                    }
                }

                container.classList.remove('hidden');
            }

            async function processInChunks(endpoint, actionName, extraPayload, progressContainerId, progressTextId, progressCountId, progressBarId, errorsId) {
                const total = parsedBulkData.length;
                let processed = 0;
                let totalSuccess = 0;
                let totalSkipped = 0;
                let totalFailed = 0;
                let allErrors = [];

                document.getElementById(progressContainerId).classList.remove('hidden');
                document.getElementById(errorsId).innerHTML = '';

                let currentChunkSize = actionName === 'import_enrolments' ? 150 : CHUNK_SIZE;
                for (let i = 0; i < total; i += currentChunkSize) {
                    const chunk = parsedBulkData.slice(i, i + currentChunkSize);
                    try {
                        let chunkSuccess = 0;
                        let chunkSkipped = 0;
                        let chunkFailed = 0;
                        const chunkErrors = [];

                        if (actionName === 'import_admissions') {
                            const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                                method: 'POST',
                                headers: {
                                    'Authorization': `Bearer ${currentSession.access_token}`,
                                    'Content-Type': 'application/json'
                                },
                                body: JSON.stringify({
                                    action: 'bulk_import_admissions',
                                    data: {
                                        institute_id: extraPayload.institute_id,
                                        academic_year_id: extraPayload.academic_year_id,
                                        role: extraPayload.role || 'STUDENT',
                                        records: chunk
                                    }
                                })
                            });

                            const resJson = await res.json().catch(() => ({}));
                            const innerData = (resJson && resJson.data) ? resJson.data : resJson;
                            if (!res.ok || (!resJson.success && !innerData.success)) {
                                chunkFailed += chunk.length;
                                chunkErrors.push({ identifier: 'Batch Request', error: resJson.error || innerData.error || 'Server request failed' });
                            } else {
                                const s = innerData.successful != null ? innerData.successful : (resJson.successful || 0);
                                const sk = innerData.skipped != null ? innerData.skipped : (resJson.skipped || 0);
                                const f = innerData.failed != null ? innerData.failed : (resJson.failed || 0);
                                chunkSuccess += s;
                                chunkSkipped += sk;
                                chunkFailed += f;
                                if (innerData.errors && innerData.errors.length > 0) {
                                    chunkErrors.push(...innerData.errors);
                                } else if (resJson.errors && resJson.errors.length > 0) {
                                    chunkErrors.push(...resJson.errors);
                                }
                            }
                        } else if (actionName === 'import_enrolments') {
                            const cleanRecords = chunk.map(r => ({
                                admission_no: String(r.admission_no || '').trim(),
                                roll_no: String(r.roll_no || '').trim(),
                                pnr_no: r.pnr_no ? String(r.pnr_no).trim() : null
                            }));

                            const payload = {
                                institute_id: extraPayload.institute_id,
                                academic_year_id: extraPayload.academic_year_id,
                                department_id: extraPayload.department_id,
                                class_id: extraPayload.class_id,
                                semester_id: extraPayload.semester_id,
                                enrolment_type: extraPayload.enrolment_type || 'REGULAR',
                                batch_ids: extraPayload.batch_ids,
                                subject_ids: extraPayload.subject_ids,
                                records: cleanRecords
                            };

                            const { data, error } = await supabase.rpc('bulk_enrol_students', { p_payload: payload });

                            if (error) {
                                chunkFailed += chunk.length;
                                chunkErrors.push({ identifier: "Chunk Failed", error: error.message });
                            } else if (data) {
                                chunkSuccess += data.total_success || 0;
                                chunkSkipped += data.total_skipped || 0;
                                chunkFailed += data.total_failed || 0;
                                if (data.errors && data.errors.length > 0) {
                                    data.errors.forEach(err => {
                                        chunkErrors.push({ identifier: err.identifier, error: err.error });
                                    });
                                }
                            }
                        }

                        totalSuccess += chunkSuccess;
                        totalSkipped += chunkSkipped;
                        totalFailed += chunkFailed;
                        allErrors = allErrors.concat(chunkErrors);
                    } catch (err) {
                        totalFailed += chunk.length;
                        allErrors.push({ error: err.message });
                    }

                    processed += chunk.length;
                    const percent = Math.round((processed / total) * 100);
                    document.getElementById(progressBarId).style.width = `${percent}%`;
                    document.getElementById(progressTextId).textContent = `Progress: ${percent}%`;
                    document.getElementById(progressCountId).textContent = `${processed} / ${total}`;
                }

                let resultHtml = `
                    <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; margin-top: 1.5rem; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
                        <div style="padding: 1.25rem 1.5rem; background: #f8fafc; border-bottom: 1px solid #e2e8f0; display: flex; align-items: center; gap: 10px;">
                            <i class="fa-solid fa-clipboard-check" style="color: #4f46e5; font-size: 18px;"></i>
                            <h4 style="margin: 0; font-size: 1.1rem; font-weight: 700; color: #0f172a;">Import Summary</h4>
                        </div>
                        <div style="padding: 1.5rem; display: flex; gap: 1rem; flex-wrap: wrap;">
                            <div style="flex: 1; min-width: 150px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 1rem; text-align: center;">
                                <div style="font-size: 2rem; font-weight: 800; color: #16a34a;">${totalSuccess}</div>
                                <div style="font-size: 0.875rem; font-weight: 600; color: #15803d; text-transform: uppercase;">Successfully Processed / Admitted</div>
                            </div>
                            ${totalSkipped > 0 ? `
                            <div style="flex: 1; min-width: 150px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 1rem; text-align: center;">
                                <div style="font-size: 2rem; font-weight: 800; color: #2563eb;">${totalSkipped}</div>
                                <div style="font-size: 0.875rem; font-weight: 600; color: #1d4ed8; text-transform: uppercase;">Already Admitted (Skipped)</div>
                            </div>` : ''}
                            <div style="flex: 1; min-width: 150px; background: ${totalFailed > 0 ? '#fef2f2' : '#f8fafc'}; border: 1px solid ${totalFailed > 0 ? '#fecaca' : '#e2e8f0'}; border-radius: 8px; padding: 1rem; text-align: center;">
                                <div style="font-size: 2rem; font-weight: 800; color: ${totalFailed > 0 ? '#dc2626' : '#64748b'};">${totalFailed}</div>
                                <div style="font-size: 0.875rem; font-weight: 600; color: ${totalFailed > 0 ? '#b91c1c' : '#475569'}; text-transform: uppercase;">Failed to Import</div>
                            </div>
                        </div>
                    </div>`;

                if (allErrors.length > 0) {
                    // Create downloadable CSV for errors
                    const errCsvContent = "Row Number,Identifier,Error Reason\\n" + allErrors.map(e => `"${e.row || ''}","${(e.identifier || '').replace(/"/g, '""')}","${e.error.replace(/"/g, '""')}"`).join('\\n');
                    const encodedErrCsv = encodeURI("data:text/csv;charset=utf-8," + errCsvContent);

                    resultHtml += `
                        <div style="background: #fff; border: 1px solid #fecaca; border-radius: 12px; overflow: hidden; margin-top: 1.5rem; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
                            <div style="background: #fef2f2; padding: 1rem 1.5rem; border-bottom: 1px solid #fecaca; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 1rem;">
                                <div style="display: flex; align-items: center; gap: 10px;">
                                    <div style="background: #fee2e2; color: #dc2626; width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center;">
                                        <i class="fa-solid fa-triangle-exclamation" style="font-size: 16px;"></i>
                                    </div>
                                    <div>
                                        <h4 style="margin: 0; font-size: 1.05rem; font-weight: 700; color: #991b1b;">Action Required: Resolve Errors</h4>
                                        <p style="margin: 2px 0 0; font-size: 0.85rem; color: #b91c1c;">The following records could not be saved. Please correct them and re-upload.</p>
                                    </div>
                                </div>
                                <a href="${encodedErrCsv}" download="import_errors_${new Date().toISOString().split('T')[0]}.csv" style="display: inline-flex; align-items: center; gap: 6px; background: white; border: 1px solid #fca5a5; padding: 6px 12px; border-radius: 6px; color: #dc2626; font-size: 0.875rem; font-weight: 600; text-decoration: none; transition: background 0.2s;">
                                    <i class="fa-solid fa-download"></i> Download Error Report
                                </a>
                            </div>
                            <div style="max-height: 400px; overflow-y: auto;">
                                <table style="width: 100%; border-collapse: collapse; text-align: left;">
                                    <thead style="background: #f8fafc; position: sticky; top: 0; z-index: 1; border-bottom: 1px solid #e2e8f0;">
                                        <tr>
                                            <th style="padding: 12px 16px; font-size: 0.8rem; font-weight: 700; color: #475569; text-transform: uppercase; width: 80px;">Row</th>
                                            <th style="padding: 12px 16px; font-size: 0.8rem; font-weight: 700; color: #475569; text-transform: uppercase;">Identifier (Name/Email)</th>
                                            <th style="padding: 12px 16px; font-size: 0.8rem; font-weight: 700; color: #475569; text-transform: uppercase;">Error Details</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${allErrors.map(e => `
                                            <tr style="border-bottom: 1px solid #f1f5f9;">
                                                <td style="padding: 12px 16px; font-size: 0.9rem; font-weight: 600; color: #64748b;">#${e.row || 'N/A'}</td>
                                                <td style="padding: 12px 16px; font-size: 0.9rem; font-weight: 600; color: #0f172a;">${e.identifier || '—'}</td>
                                                <td style="padding: 12px 16px; font-size: 0.9rem; color: #dc2626;">${e.error}</td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>
                            </div>
                        </div>`;
                }

                document.getElementById(errorsId).innerHTML = resultHtml;

                showToast(`Completed! Success: ${totalSuccess}, Failed: ${totalFailed}`, totalFailed > 0 ? "error" : "success");
            }

            function setupDragAndDrop(dropzoneId, fileInputId) {
                const dropzone = document.getElementById(dropzoneId);
                const fileInput = document.getElementById(fileInputId);
                if (!dropzone || !fileInput) return;

                ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
                    dropzone.addEventListener(eventName, preventDefaults, false);
                });

                function preventDefaults(e) {
                    e.preventDefault();
                    e.stopPropagation();
                }

                ['dragenter', 'dragover'].forEach(eventName => {
                    dropzone.addEventListener(eventName, () => {
                        dropzone.style.borderColor = '#3b82f6';
                        dropzone.style.background = '#eff6ff';
                        dropzone.style.transform = 'scale(1.02)';
                    }, false);
                });

                ['dragleave', 'drop'].forEach(eventName => {
                    dropzone.addEventListener(eventName, () => {
                        dropzone.style.borderColor = '#cbd5e1';
                        dropzone.style.background = '#f8fafc';
                        dropzone.style.transform = 'scale(1)';
                    }, false);
                });

                dropzone.addEventListener('drop', (e) => {
                    const dt = e.dataTransfer;
                    const files = dt.files;
                    if (files.length > 0) {
                        fileInput.files = files;
                        const event = new Event('change', { bubbles: true });
                        fileInput.dispatchEvent(event);
                    }
                }, false);
            }

            // -- Bulk Admissions Init
            function initBulkAdmissionsModule() {
                setupDragAndDrop('bulk-adm-dropzone', 'bulk-adm-file');
                const bulkAdmInst = document.getElementById('bulk-adm-inst');
                if (bulkAdmInst.value) updateYearDropdown(bulkAdmInst.value, 'bulk-adm-year');
                document.getElementById('bulk-adm-inst').addEventListener('change', (e) => updateYearDropdown(e.target.value, 'bulk-adm-year'));

                document.getElementById('bulk-adm-file').addEventListener('change', (e) => {
                    handleFileUpload(e.target.files[0], 'bulk-adm-th', 'bulk-adm-tb', 'bulk-adm-preview-container');
                });

                document.getElementById('btn-start-bulk-adm').addEventListener('click', async () => {
                    const instId = document.getElementById('bulk-adm-inst').value;
                    const yearId = document.getElementById('bulk-adm-year').value;
                    const role = 'STUDENT';

                    if (!instId || !yearId) return showToast("Select Institute and Year", "success");
                    if (parsedBulkData.length === 0) return showToast("Upload a valid file first", "success");

                    const btn = document.getElementById('btn-start-bulk-adm');
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';


                    await processInChunks(
                        `${SUPABASE_URL}/functions/v1/api`,
                        'import_admissions',
                        { institute_id: instId, academic_year_id: yearId, role },
                        'bulk-adm-progress-container', 'bulk-adm-progress-text', 'bulk-adm-progress-count', 'bulk-adm-progress-bar', 'bulk-adm-errors'
                    );

                    btn.disabled = false;
                    btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up" style="font-size:16px;"></i> Start Import';

                });
            }

            // -- Bulk Teacher Admissions Init
            function initBulkTeacherAdmissionsModule() {
                setupDragAndDrop('bulk-tch-adm-dropzone', 'bulk-tch-adm-file');
                const bulkAdmInst = document.getElementById('bulk-tch-adm-inst');
                if (bulkAdmInst.value) updateYearDropdown(bulkAdmInst.value, 'bulk-tch-adm-year');
                document.getElementById('bulk-tch-adm-inst').addEventListener('change', (e) => updateYearDropdown(e.target.value, 'bulk-tch-adm-year'));

                document.getElementById('bulk-tch-adm-file').addEventListener('change', (e) => {
                    handleFileUpload(e.target.files[0], 'bulk-tch-adm-th', 'bulk-tch-adm-tb', 'bulk-tch-adm-preview-container');
                });

                document.getElementById('btn-start-bulk-tch-adm').addEventListener('click', async () => {
                    const instId = document.getElementById('bulk-tch-adm-inst').value;
                    const yearId = document.getElementById('bulk-tch-adm-year').value;
                    const role = 'TEACHER';

                    if (!instId || !yearId) return showToast("Select Institute and Year", "success");
                    if (parsedBulkData.length === 0) return showToast("Upload a valid file first", "success");

                    const btn = document.getElementById('btn-start-bulk-tch-adm');
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';


                    await processInChunks(
                        `${SUPABASE_URL}/functions/v1/api`,
                        'import_admissions',
                        { institute_id: instId, academic_year_id: yearId, role },
                        'bulk-tch-adm-progress-container', 'bulk-tch-adm-progress-text', 'bulk-tch-adm-progress-count', 'bulk-tch-adm-progress-bar', 'bulk-tch-adm-errors'
                    );

                    btn.disabled = false;
                    btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up" style="font-size:16px;"></i> Start Teacher Import Process';

                });
            }

            // -- Bulk Enrolments Init
            function initBulkEnrolmentsModule() {
                setupDragAndDrop('bulk-enrol-dropzone', 'bulk-enrol-file');
                const bulkEnrolInst = document.getElementById('bulk-enrol-inst');
                if (bulkEnrolInst.value) {
                    updateYearDropdown(bulkEnrolInst.value, 'bulk-enrol-year');
                    populateDropdown('bulk-enrol-dept', getDeptsForInstitute(bulkEnrolInst.value), 'department_name');
                }
                document.getElementById('bulk-enrol-inst').addEventListener('change', (e) => {
                    updateYearDropdown(e.target.value, 'bulk-enrol-year');
                    populateDropdown('bulk-enrol-dept', getDeptsForInstitute(e.target.value), 'department_name');
                    document.getElementById('bulk-enrol-class').innerHTML = '<option value="">Select Dept First</option>'; document.getElementById('bulk-enrol-class').disabled = true;
                    document.getElementById('bulk-enrol-sem').innerHTML = '<option value="">Select Class First</option>'; document.getElementById('bulk-enrol-sem').disabled = true;
                });

                document.getElementById('bulk-enrol-dept').addEventListener('change', (e) => {
                    populateDropdown('bulk-enrol-class', cache.classes.filter(c => c.department_id === e.target.value), 'class_name');
                    document.getElementById('bulk-enrol-sem').innerHTML = '<option value="">Select Class First</option>'; document.getElementById('bulk-enrol-sem').disabled = true;
                });

                document.getElementById('bulk-enrol-class').addEventListener('change', (e) => {
                    populateDropdown('bulk-enrol-sem', cache.semesters.filter(c => c.class_id === e.target.value), 'semester_name');
                });

                document.getElementById('bulk-enrol-sem').addEventListener('change', (e) => {
                    const availableBatches = cache.batches.filter(b => b.semester_id === e.target.value);
                    const availableSubjects = cache.subjects.filter(s => s.semester_id === e.target.value);

                    const bCont = document.getElementById('bulk-enrol-batches-container');
                    if (availableBatches.length > 0) {
                        bCont.innerHTML = availableBatches.map(b => `<label><input type="checkbox" name="b-enrol-batch" value="${b.id}"> ${b.batch_name}</label>`).join('');
                    } else bCont.innerHTML = 'No batches.';

                    const sCont = document.getElementById('bulk-enrol-subjects-container');
                    if (availableSubjects.length > 0) {
                        sCont.innerHTML = availableSubjects.map(s => `<label style="display: flex; align-items: center; gap: 0.5rem; background: white; padding: 0.5rem 1rem; border-radius: var(--radius); border: 1px solid var(--border-color); font-size: 0.875rem; cursor: pointer;"><input type="checkbox" name="b-enrol-sub" value="${s.id}" checked> ${s.subject_name}</label>`).join('');
                        document.getElementById('bulk-enrol-subject-select-all').checked = true;
                    } else sCont.innerHTML = 'No subjects.';
                });

                document.getElementById('bulk-enrol-file').addEventListener('change', (e) => {
                    handleFileUpload(e.target.files[0], 'bulk-enrol-th', 'bulk-enrol-tb', 'bulk-enrol-preview-container');
                });

                document.getElementById('btn-preview-pasted-enrol').addEventListener('click', () => {
                    const text = document.getElementById('bulk-enrol-paste').value.trim();
                    if (!text) return showToast('Please paste some data first.', 'error');
                    
                    Papa.parse(text, {
                        header: true,
                        skipEmptyLines: true,
                        complete: function (results) {
                            processBulkData(results.data, 'bulk-enrol-th', 'bulk-enrol-tb', 'bulk-enrol-preview-container');
                        }
                    });
                });

                document.getElementById('btn-start-bulk-enrol').addEventListener('click', async () => {
                    const instId = document.getElementById('bulk-enrol-inst').value;
                    const yearId = document.getElementById('bulk-enrol-year').value;
                    const deptId = document.getElementById('bulk-enrol-dept').value;
                    const classId = document.getElementById('bulk-enrol-class').value;
                    const semId = document.getElementById('bulk-enrol-sem').value;
                    const enrolType = document.getElementById('bulk-enrol-type').value;

                    if (!instId || !yearId || !deptId || !classId || !semId) {
                        return showToast("Complete all academic pathway selections.", "error");
                    }
                    if (!parsedBulkData || parsedBulkData.length === 0) {
                        return showToast("Upload or paste valid student enrolment data first.", "error");
                    }

                    // STRICT VALIDATION: Both admission_no and roll_no are strictly compulsory
                    const invalidRows = [];
                    parsedBulkData.forEach((row, idx) => {
                        const rowNum = idx + 1;
                        const adm = (row.admission_no || '').trim();
                        const roll = (row.roll_no || '').trim();
                        if (!adm && !roll) {
                            invalidRows.push(`Row ${rowNum}: Missing both admission_no and roll_no`);
                        } else if (!adm) {
                            invalidRows.push(`Row ${rowNum}: Missing admission_no`);
                        } else if (!roll) {
                            invalidRows.push(`Row ${rowNum} (${adm}): Missing roll_no`);
                        }
                    });

                    if (invalidRows.length > 0) {
                        showToast(`Upload Blocked: Found ${invalidRows.length} row(s) missing compulsory admission_no or roll_no.`, 'error');
                        const errContainer = document.getElementById('bulk-enrol-errors');
                        if (errContainer) {
                            document.getElementById('bulk-enrol-progress-container').classList.remove('hidden');
                            errContainer.innerHTML = `
                                <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 1rem; margin-top: 1rem; color: #991b1b;">
                                    <strong style="display: flex; align-items: center; gap: 8px;"><i class="fa-solid fa-triangle-exclamation"></i> Bulk Enrolment Blocked: Compulsory Fields Missing</strong>
                                    <p style="margin: 0.5rem 0; font-size: 0.875rem;">Every student row must contain both a valid <code>admission_no</code> and a valid <code>roll_no</code>. Random roll numbers are disabled. Found ${invalidRows.length} invalid row(s):</p>
                                    <ul style="margin: 0; padding-left: 1.25rem; font-size: 0.85rem; max-height: 160px; overflow-y: auto;">
                                        ${invalidRows.slice(0, 50).map(r => `<li>${r}</li>`).join('')}
                                        ${invalidRows.length > 50 ? `<li>...and ${invalidRows.length - 50} more</li>` : ''}
                                    </ul>
                                </div>
                            `;
                        }
                        return;
                    }

                    const checkedBatches = Array.from(document.querySelectorAll('input[name="b-enrol-batch"]:checked')).map(cb => cb.value);
                    const checkedSubjects = Array.from(document.querySelectorAll('input[name="b-enrol-sub"]:checked')).map(cb => cb.value);

                    const btn = document.getElementById('btn-start-bulk-enrol');
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';

                    await processInChunks(
                        `${SUPABASE_URL}/functions/v1/api`,
                        'import_enrolments',
                        {
                            institute_id: instId, academic_year_id: yearId,
                            department_id: deptId, class_id: classId, semester_id: semId,
                            enrolment_type: enrolType, batch_ids: checkedBatches, subject_ids: checkedSubjects
                        },
                        'bulk-enrol-progress-container', 'bulk-enrol-progress-text', 'bulk-enrol-progress-count', 'bulk-enrol-progress-bar', 'bulk-enrol-errors'
                    );

                    btn.disabled = false;
                    btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up" style="font-size:16px;"></i> Start Enrolment Process';
                });
            }

            function debounce(func, wait) {
                let timeout;
                return function executedFunction(...args) {
                    const later = () => { clearTimeout(timeout); func(...args); };
                    clearTimeout(timeout); timeout = setTimeout(later, wait);
                };
            }

            // Provide the global wrapper so inline HTML onclicks still work
            window.closeAdmissionModal = closeAdmissionModal;
            window.editAdmission = editAdmission;
            window.deleteAdmission = deleteAdmission;

            window.loadDepartmentsForStaff = loadDepartmentsForStaff;
            window.deleteDepartmentAssignment = deleteDepartmentAssignment;

            

            // it's already on window


            // --- EDIT TEACHER ASSIGNMENT MODAL ---
            window.editTeacherAssignmentsHandler = function(index, firstTaId) {
                console.log('[editTeacherAssignmentsHandler] triggered for index:', index, 'firstTaId:', firstTaId);
                const treeRow = document.getElementById('ta-tree-' + index);
                if (treeRow && treeRow.style.display === 'none') {
                    toggleTree('ta-tree-' + index);
                }
                if (firstTaId) {
                    window.openEditTaModal(firstTaId);
                } else if (window.taGroupedData && window.taGroupedData[index]) {
                    const group = window.taGroupedData[index];
                    const firstId = group.teacher_assignments?.[0]?.id;
                    if (firstId) window.openEditTaModal(firstId);
                }
            };

            window.openEditTaModal = function (id) {
                console.log('[openEditTaModal] Opening for id:', id);
                const modal = document.getElementById('edit-ta-modal');
                if (modal) {
                    modal.style.display = 'flex';
                    modal.style.opacity = '1';
                    modal.style.visibility = 'visible';
                    modal.classList.add('active');
                }

                if (!id) return;

                const populateFields = (ta) => {
                    const idInput = document.getElementById('edit-ta-id');
                    if (idInput) idInput.value = ta.id || id;
                    const errEl = document.getElementById('edit-ta-error');
                    if (errEl) errEl.style.display = 'none';

                    const admNo = ta.staff_admissions?.admission_no || (Array.isArray(ta.profiles?.staff_admissions) ? ta.profiles.staff_admissions[0]?.admission_no : '') || '';
                    const teacherNameStr = ta.profiles?.full_name || ta.profiles?.email || 'Unknown';
                    const nameEl = document.getElementById('edit-ta-teacher-name');
                    if (nameEl) nameEl.textContent = `${teacherNameStr} ${admNo ? '(' + admNo + ')' : ''}`;

                    const avatarEl = document.getElementById('edit-ta-avatar');
                    if (avatarEl) {
                        const initials = teacherNameStr.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'FA';
                        avatarEl.textContent = initials;
                    }

                    const deptSelect = document.getElementById('edit-ta-dept');
                    const classSelect = document.getElementById('edit-ta-class');
                    const semSelect = document.getElementById('edit-ta-sem');
                    const subjSelect = document.getElementById('edit-ta-subject');
                    const batchSelect = document.getElementById('edit-ta-batch');

                    const instId = ta.institute_id || document.getElementById('ta-filter-institute')?.value || currentInstituteId;
                    populateDropdown('edit-ta-dept', getDeptsForInstitute(instId), 'department_name');
                    if (deptSelect) deptSelect.value = ta.department_id || '';

                    if (ta.department_id && classSelect) {
                        classSelect.disabled = false;
                        populateDropdown('edit-ta-class', (cache.classes || []).filter(c => c.department_id === ta.department_id), 'class_name');
                        classSelect.value = ta.class_id || '';
                    } else if (classSelect) { classSelect.disabled = true; classSelect.innerHTML = '<option value="">Select Dept First</option>'; }

                    if (ta.class_id && semSelect) {
                        semSelect.disabled = false;
                        populateDropdown('edit-ta-sem', (cache.semesters || []).filter(s => s.class_id === ta.class_id), 'semester_name');
                        semSelect.value = ta.semester_id || '';
                    } else if (semSelect) { semSelect.disabled = true; semSelect.innerHTML = '<option value="">Select Class First</option>'; }

                    if (ta.semester_id) {
                        if (subjSelect) {
                            subjSelect.disabled = false;
                            populateDropdown('edit-ta-subject', (cache.subjects || []).filter(s => s.semester_id === ta.semester_id), 'subject_name');
                            subjSelect.value = ta.subject_id || '';
                        }

                        if (batchSelect) {
                            batchSelect.disabled = false;
                            const batches = (cache.batches || []).filter(b => b.semester_id === ta.semester_id);
                            batchSelect.innerHTML = '<option value="">Select Batch</option>' + batches.map(b => `<option value="${b.id}">${b.batch_name}</option>`).join('');
                            batchSelect.value = ta.batch_id || '';
                        }
                    } else {
                        if (subjSelect) { subjSelect.disabled = true; subjSelect.innerHTML = '<option value="">Select Sem First</option>'; }
                        if (batchSelect) { batchSelect.disabled = true; batchSelect.innerHTML = '<option value="">Select Sem First</option>'; }
                    }

                    initEditTaDropdownListeners();
                };

                try {
                    let ta = window.taDataMap ? window.taDataMap[id] : null;
                    if (!ta && window.taGroupedData) {
                        for (const g of window.taGroupedData) {
                            const found = (g.teacher_assignments || []).find(x => String(x.id) === String(id));
                            if (found) {
                                ta = found;
                                if (!ta.profiles && g.full_name) {
                                    ta.profiles = { full_name: g.full_name, email: g.email, staff_admissions: g.staff_admissions };
                                }
                                break;
                            }
                        }
                    }

                    if (ta) {
                        populateFields(ta);
                    } else if (supabase) {
                        console.log('[openEditTaModal] Fetching assignment details from DB for:', id);
                        supabase.from('teacher_assignments')
                            .select(`
                                id, department_id, class_id, semester_id, subject_id, batch_id, institute_id,
                                profiles:profile_id(id, full_name, email, phone),
                                staff_admissions:staff_admission_id(admission_no)
                            `)
                            .eq('id', id)
                            .single()
                            .then(({ data: fetchedTa, error }) => {
                                if (fetchedTa && !error) {
                                    window.taDataMap = window.taDataMap || {};
                                    window.taDataMap[fetchedTa.id] = fetchedTa;
                                    populateFields(fetchedTa);
                                }
                            });
                    }
                } catch (err) {
                    console.error('[openEditTaModal] Error:', err);
                }
            };

            window.closeEditTaModal = function () {
                const modal = document.getElementById('edit-ta-modal');
                if (modal) {
                    modal.classList.remove('active');
                    modal.style.display = 'none';
                    modal.style.opacity = '0';
                    modal.style.visibility = 'hidden';
                }
            };

            function initEditTaDropdownListeners() {
                const deptEl = document.getElementById('edit-ta-dept');
                const classEl = document.getElementById('edit-ta-class');
                const semEl = document.getElementById('edit-ta-sem');

                if (deptEl && !deptEl._taBound) {
                    deptEl._taBound = true;
                    deptEl.addEventListener('change', (e) => {
                        const classSelect = document.getElementById('edit-ta-class');
                        populateDropdown('edit-ta-class', cache.classes.filter(c => c.department_id === e.target.value), 'class_name');
                        if (classSelect) classSelect.disabled = false;
                        document.getElementById('edit-ta-sem').innerHTML = '<option value="">Select Class First</option>'; document.getElementById('edit-ta-sem').disabled = true;
                        document.getElementById('edit-ta-subject').innerHTML = '<option value="">Select Sem First</option>'; document.getElementById('edit-ta-subject').disabled = true;
                        document.getElementById('edit-ta-batch').innerHTML = '<option value="">Select Batch</option>'; document.getElementById('edit-ta-batch').disabled = true;
                    });
                }
                if (classEl && !classEl._taBound) {
                    classEl._taBound = true;
                    classEl.addEventListener('change', (e) => {
                        const semSelect = document.getElementById('edit-ta-sem');
                        populateDropdown('edit-ta-sem', cache.semesters.filter(s => s.class_id === e.target.value), 'semester_name');
                        if (semSelect) semSelect.disabled = false;
                        document.getElementById('edit-ta-subject').innerHTML = '<option value="">Select Sem First</option>'; document.getElementById('edit-ta-subject').disabled = true;
                        document.getElementById('edit-ta-batch').innerHTML = '<option value="">Select Batch</option>'; document.getElementById('edit-ta-batch').disabled = true;
                    });
                }
                if (semEl && !semEl._taBound) {
                    semEl._taBound = true;
                    semEl.addEventListener('change', (e) => {
                        const subjSelect = document.getElementById('edit-ta-subject');
                        populateDropdown('edit-ta-subject', cache.subjects.filter(s => s.semester_id === e.target.value), 'subject_name');
                        if (subjSelect) subjSelect.disabled = false;
                        const batchSelect = document.getElementById('edit-ta-batch');
                        const batches = cache.batches.filter(b => b.semester_id === e.target.value);
                        if (batchSelect) {
                            batchSelect.innerHTML = '<option value="">Select Batch</option>' + batches.map(b => `<option value="${b.id}">${b.batch_name}</option>`).join('');
                            batchSelect.disabled = false;
                        }
                    });
                }
            }
            initEditTaDropdownListeners();

            window.saveEditTa = async function () {
                const id = document.getElementById('edit-ta-id').value;
                const deptId = document.getElementById('edit-ta-dept').value;
                const classId = document.getElementById('edit-ta-class').value;
                const semId = document.getElementById('edit-ta-sem').value;
                const subjId = document.getElementById('edit-ta-subject').value;
                const batchId = document.getElementById('edit-ta-batch').value || null;

                const errEl = document.getElementById('edit-ta-error');
                if (!deptId || !classId || !semId || !subjId) {
                    errEl.textContent = 'Please fill out all required fields.';
                    errEl.style.display = 'block';
                    return;
                }

                const btn = document.getElementById('btn-save-edit-ta');
                btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

                try {
                    const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            action: 'update_record',
                            data: { table: 'teacher_assignments', id: id, payload: { department_id: deptId, class_id: classId, semester_id: semId, subject_id: subjId, batch_id: batchId } }
                        })
                    });
                    const result = await res.json();
                    if (!result.success) throw new Error(result.error || "Update failed");
                    showToast('Teacher assignment updated!', 'success');
                    closeEditTaModal();
                    if (typeof fetchTeacherAssignments === 'function') fetchTeacherAssignments();
                } catch (e) {
                    errEl.textContent = e.message; errEl.style.display = 'block';
                } finally {
                    btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-floppy-disk" style="font-size:16px;"></i> Save Changes';
                }
            };

            // --- ADVANCED ENROLMENT MODAL ---
            window.openAdvancedEnrolmentModal = async function (id) {
                const enrol = window.enrolDataMap[id];
                if (!enrol) return;

                document.getElementById('adv-enrol-id').value = id;
                document.getElementById('adv-enrol-class-id').value = enrol.class_id || '';
                document.getElementById('adv-enrol-sem-id').value = enrol.semester_id || '';

                const admNo = enrol.student_admissions?.admission_no || '-';
                const studentNameStr = enrol.student_admissions?.profiles?.full_name || 'Unknown Student';
                document.getElementById('adv-enrol-name').textContent = studentNameStr;
                document.getElementById('adv-enrol-adm').textContent = `Adm No: ${admNo}`;
                document.getElementById('adv-enrol-avatar').textContent = studentNameStr.charAt(0).toUpperCase();

                const className = enrol.classes?.class_name || '-';
                const semName = enrol.semesters?.semester_name || '-';
                document.getElementById('adv-enrol-course').textContent = `${className} / ${semName}`;
                document.getElementById('adv-enrol-type').textContent = enrol.enrolment_type || 'REGULAR';

                document.getElementById('adv-enrol-roll').value = enrol.roll_no || '';
                document.getElementById('adv-enrol-pnr').value = enrol.pnr_no || '';

                // Fetch existing assignments
                let assignedSubjects = [];
                let assignedBatches = [];
                try {
                    const [subjRes, batchRes] = await Promise.all([
                        supabase.from('student_subjects').select('subject_id').eq('student_enrolment_id', id).is('deleted_at', null),
                        supabase.from('student_batches').select('batch_id').eq('student_enrolment_id', id).is('deleted_at', null)
                    ]);
                    if (subjRes.data) assignedSubjects = subjRes.data.map(s => s.subject_id);
                    if (batchRes.data) assignedBatches = batchRes.data.map(b => b.batch_id);
                } catch (e) { console.error(e); }

                // Render Subject Checkboxes
                const subjContainer = document.getElementById('adv-enrol-subjects');
                const availableSubjects = enrol.semester_id ? cache.subjects.filter(s => s.semester_id === enrol.semester_id) : [];
                if (availableSubjects.length > 0) {
                    subjContainer.innerHTML = availableSubjects.map(s => `
            <label style="display:flex; align-items:center; gap:0.75rem; background:white; padding:12px 16px; border-radius:10px; border:1px solid #e2e8f0; cursor:pointer; transition: all 0.2s;" onmouseover="this.style.borderColor='#4f46e5'; this.style.background='#eef2ff'" onmouseout="this.style.borderColor='#e2e8f0'; this.style.background='#fff'">
              <input type="checkbox" name="adv-enrol-subj-cb" class="adv-subj-chk" value="${s.id}" ${assignedSubjects.includes(s.id) ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: #4f46e5; cursor: pointer;">
              <span style="font-weight: 600; color: #1e293b; font-size: 0.95rem;">${s.subject_name}</span>
            </label>
          `).join('');
                } else {
                    subjContainer.innerHTML = '<div style="padding: 2rem; text-align: center; color: #94a3b8; border: 2px dashed #e2e8f0; border-radius: 12px; width: 100%;"><i class="fa-solid fa-book-bookmark" style="font-size: 24px; margin-bottom: 12px; color: #cbd5e1;"></i><p style="margin: 0; font-size: 0.9rem; font-weight: 500;">No subjects available.</p></div>';
                }

                // Render Batch Checkboxes
                const batchContainer = document.getElementById('adv-enrol-batches');
                const availableBatches = enrol.semester_id ? cache.batches.filter(b => b.semester_id === enrol.semester_id) : [];
                if (availableBatches.length > 0) {
                    batchContainer.innerHTML = availableBatches.map(b => `
            <label style="display:flex; align-items:center; gap:0.75rem; background:white; padding:12px 16px; border-radius:10px; border:1px solid #e2e8f0; cursor:pointer; transition: all 0.2s;" onmouseover="this.style.borderColor='#4f46e5'; this.style.background='#eef2ff'" onmouseout="this.style.borderColor='#e2e8f0'; this.style.background='#fff'">
              <input type="checkbox" name="adv-enrol-batch-cb" class="adv-batch-chk" value="${b.id}" ${assignedBatches.includes(b.id) ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: #4f46e5; cursor: pointer;">
              <span style="font-weight: 600; color: #1e293b; font-size: 0.95rem;">${b.batch_name}</span>
            </label>
          `).join('');
                } else {
                    batchContainer.innerHTML = '<div style="padding: 2rem; text-align: center; color: #94a3b8; border: 2px dashed #e2e8f0; border-radius: 12px; width: 100%;"><i class="fa-solid fa-users-rectangle" style="font-size: 24px; margin-bottom: 12px; color: #cbd5e1;"></i><p style="margin: 0; font-size: 0.9rem; font-weight: 500;">No batches available.</p></div>';
                }

                const updateCounts = () => {
                    document.getElementById('adv-subj-count').textContent = document.querySelectorAll('.adv-subj-chk:checked').length;
                    document.getElementById('adv-batch-count').textContent = document.querySelectorAll('.adv-batch-chk:checked').length;
                };
                document.querySelectorAll('.adv-subj-chk, .adv-batch-chk').forEach(el => el.addEventListener('change', updateCounts));
                updateCounts();
                // Fetch History
                document.getElementById('adv-enrol-history-container').innerHTML = '<div style="text-align: center; color: #94a3b8; font-size: 0.9rem;"><i class="fa-solid fa-spinner fa-spin"></i> Loading history...</div>';
                
                try {
                    const { data: history, error: histErr } = await supabase
                        .from('student_enrolments')
                        .select(`
                            id, status, created_at, roll_no, enrolment_type,
                            classes ( class_name ),
                            semesters ( semester_name ),
                            academic_years ( year_name )
                        `)
                        .eq('student_admission_id', enrol.student_admissions?.id)
                        .order('created_at', { ascending: false });

                    if (histErr) throw histErr;

                    if (history && history.length > 0) {
                        document.getElementById('adv-enrol-history-container').innerHTML = history.map(h => {
                            const dateStr = new Date(h.created_at).toLocaleDateString();
                            const statusColor = h.status === 'ACTIVE' ? '#10b981' : (h.status === 'COMPLETED' ? '#3b82f6' : '#64748b');
                            const statusBg = h.status === 'ACTIVE' ? '#ecfdf5' : (h.status === 'COMPLETED' ? '#eff6ff' : '#f1f5f9');
                            return `
                            <div style="display: flex; align-items: center; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #f1f5f9;">
                                <div>
                                    <div style="font-weight: 600; color: #1e293b; font-size: 0.95rem;">${h.academic_years?.year_name || ''} - ${h.classes?.class_name || ''} / ${h.semesters?.semester_name || ''}</div>
                                    <div style="font-size: 0.8rem; color: #64748b; margin-top: 4px;">Enrolled: ${dateStr} • Roll: ${h.roll_no || 'N/A'} • ${h.enrolment_type}</div>
                                </div>
                                <span style="font-size: 0.75rem; font-weight: 700; padding: 4px 10px; border-radius: 20px; background: ${statusBg}; color: ${statusColor}; border: 1px solid ${statusColor}40;">${h.status}</span>
                            </div>
                            `;
                        }).join('');
                    } else {
                        document.getElementById('adv-enrol-history-container').innerHTML = '<div style="text-align: center; color: #94a3b8; font-size: 0.9rem;">No history found.</div>';
                    }
                } catch (e) {
                    console.error("Failed to load history", e);
                    document.getElementById('adv-enrol-history-container').innerHTML = '<div style="text-align: center; color: #ef4444; font-size: 0.9rem;">Failed to load history.</div>';
                }

                document.getElementById('advanced-enrolment-modal').classList.add('active');
            };

            window.closeAdvancedEnrolmentModal = function () {
                document.getElementById('advanced-enrolment-modal').classList.remove('active');
            };

            window.saveAdvancedEnrolment = async function () {
                const id = document.getElementById('adv-enrol-id').value;
                const rollNo = document.getElementById('adv-enrol-roll').value.trim();
                const pnrNo = document.getElementById('adv-enrol-pnr').value.trim();

                const selectedSubjs = Array.from(document.querySelectorAll('.adv-subj-chk:checked')).map(cb => cb.value);
                const selectedBatches = Array.from(document.querySelectorAll('.adv-batch-chk:checked')).map(cb => cb.value);

                const btn = document.getElementById('btn-save-adv-enrol');
                const originalHtml = btn.innerHTML;
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';


                try {
                    // Call the edge function to handle enrolment update securely
                    const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            action: 'update_advanced_enrolment',
                            data: {
                                enrolment_id: id,
                                roll_no: rollNo || null,
                                pnr_no: pnrNo || null,
                                subject_ids: selectedSubjs,
                                batch_ids: selectedBatches
                            }
                        })
                    });
                    const result = await res.json();
                    if (!result.success) throw new Error(result.error || "Update failed");

                    showToast('Advanced Enrolment details saved!', 'success');
                    closeAdvancedEnrolmentModal();
                    if (typeof fetchExistingEnrolments === 'function') fetchExistingEnrolments();
                    const refreshBtn = document.getElementById('btn-fetch-enrol');
                    if (refreshBtn) refreshBtn.click();
                } catch (e) {
                    console.error(e);
                    showToast('Failed to save: ' + e.message, 'error');
                } finally {
                    btn.disabled = false;
                    btn.innerHTML = originalHtml;
                }
            };

            window.deleteCurrentAdvancedEnrolment = async function () {
                const id = document.getElementById('adv-enrol-id')?.value;
                const name = document.getElementById('adv-enrol-name')?.textContent?.trim() || 'this student';
                if (!id) return;
                if (!confirm(`Are you sure you want to delete the enrolment for "${name}"?`)) return;

                const notify = (typeof showToast === 'function') ? showToast : (window.showToast || alert);
                try {
                    const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                        method: 'POST',
                        headers: { 
                            'Authorization': `Bearer ${currentSession?.access_token || ''}`, 
                            'Content-Type': 'application/json' 
                        },
                        body: JSON.stringify({ action: 'soft_delete_record', data: { id, table: 'student_enrolments' } })
                    });
                    const result = await res.json();
                    if (!result.success) throw new Error(result.error || 'Failed to delete enrolment');
                    notify('Enrolment deleted successfully.', 'success');
                    if (typeof window.closeAdvancedEnrolmentModal === 'function') window.closeAdvancedEnrolmentModal();
                    if (typeof fetchExistingEnrolments === 'function') fetchExistingEnrolments();
                } catch (e) {
                    notify('Delete failed: ' + e.message, 'error');
                }
            };

            // --- EDIT STUDENT ENROLMENT MODAL ---
            window.openEditEnrolModal = async function (id) {
                const enrol = window.enrolDataMap[id];
                if (!enrol) return;

                document.getElementById('edit-enrol-id').value = id;
                document.getElementById('edit-enrol-error').style.display = 'none';

                const admNo = enrol.student_admissions?.admission_no || '';
                const studentNameStr = enrol.student_admissions?.profiles?.full_name || 'Unknown';
                document.getElementById('edit-enrol-student-name').textContent = `${studentNameStr} ${admNo ? '(' + admNo + ')' : ''}`;

                document.getElementById('edit-enrol-type').value = enrol.enrolment_type || 'REGULAR';
                document.getElementById('edit-enrol-roll').value = enrol.roll_no || '';
                document.getElementById('edit-enrol-pnr').value = enrol.pnr_no || '';

                const deptSelect = document.getElementById('edit-enrol-dept');
                const classSelect = document.getElementById('edit-enrol-class');
                const semSelect = document.getElementById('edit-enrol-sem');

                populateDropdown('edit-enrol-dept', cache.departments.filter(d => d.institute_id === enrol.institute_id), 'department_name');
                deptSelect.value = enrol.department_id || '';

                if (enrol.department_id) {
                    classSelect.disabled = false;
                    populateDropdown('edit-enrol-class', cache.classes.filter(c => c.department_id === enrol.department_id), 'class_name');
                    classSelect.value = enrol.class_id || '';
                } else { classSelect.disabled = true; classSelect.innerHTML = '<option value="">Select Dept First</option>'; }

                if (enrol.class_id) {
                    semSelect.disabled = false;
                    populateDropdown('edit-enrol-sem', cache.semesters.filter(s => s.class_id === enrol.class_id), 'semester_name');
                    semSelect.value = enrol.semester_id || '';
                } else { semSelect.disabled = true; semSelect.innerHTML = '<option value="">Select Class First</option>'; }

                const batchContainer = document.getElementById('edit-enrol-batches-container');
                if (enrol.semester_id) {
                    const batches = cache.batches.filter(b => b.semester_id === enrol.semester_id);
                    if (batches.length > 0) {
                        batchContainer.innerHTML = batches.map(b => `<label style="display: flex; align-items: center; gap: 0.5rem; background: white; padding: 0.5rem 1rem; border-radius: var(--radius); border: 1px solid var(--border-color); font-size: 0.875rem; cursor: pointer;"><input type="checkbox" name="edit-enrol-batch-cb" value="${b.id}"> ${b.batch_name}</label>`).join('');

                        // We need to fetch the current batches for this enrolment
                        try {
                            const { data: studentBatches } = await supabase.from('student_batches').select('batch_id').eq('student_enrolment_id', id).is('deleted_at', null);
                            if (studentBatches) {
                                const batchIds = studentBatches.map(sb => sb.batch_id);
                                document.querySelectorAll('input[name="edit-enrol-batch-cb"]').forEach(cb => {
                                    if (batchIds.includes(cb.value)) cb.checked = true;
                                });
                            }
                        } catch (e) { console.error("Error fetching student batches", e); }
                    } else {
                        batchContainer.innerHTML = '<span style="color: var(--text-muted); font-size: 0.875rem;">No batches available for this semester.</span>';
                    }
                } else {
                    batchContainer.innerHTML = '<span style="color: var(--text-muted); font-size: 0.875rem;">Select Sem First</span>';
                }

                document.getElementById('edit-enrol-modal').classList.add('active');
            };

            window.closeEditEnrolModal = function () {
                document.getElementById('edit-enrol-modal').classList.remove('active');
            };

            document.addEventListener('DOMContentLoaded', () => {
                document.getElementById('edit-enrol-dept')?.addEventListener('change', (e) => {
                    const classSelect = document.getElementById('edit-enrol-class');
                    populateDropdown('edit-enrol-class', cache.classes.filter(c => c.department_id === e.target.value), 'class_name');
                    classSelect.disabled = false;
                    document.getElementById('edit-enrol-sem').innerHTML = '<option value="">Select Class First</option>'; document.getElementById('edit-enrol-sem').disabled = true;
                    document.getElementById('edit-enrol-batches-container').innerHTML = '<span style="color: var(--text-muted); font-size: 0.875rem;">Select Sem First</span>';
                });
                document.getElementById('edit-enrol-class')?.addEventListener('change', (e) => {
                    const semSelect = document.getElementById('edit-enrol-sem');
                    populateDropdown('edit-enrol-sem', cache.semesters.filter(s => s.class_id === e.target.value), 'semester_name');
                    semSelect.disabled = false;
                    document.getElementById('edit-enrol-batches-container').innerHTML = '<span style="color: var(--text-muted); font-size: 0.875rem;">Select Sem First</span>';
                });
                document.getElementById('edit-enrol-sem')?.addEventListener('change', (e) => {
                    const batchContainer = document.getElementById('edit-enrol-batches-container');
                    const batches = cache.batches.filter(b => b.semester_id === e.target.value);
                    if (batches.length > 0) {
                        batchContainer.innerHTML = batches.map(b => `<label style="display: flex; align-items: center; gap: 0.5rem; background: white; padding: 0.5rem 1rem; border-radius: var(--radius); border: 1px solid var(--border-color); font-size: 0.875rem; cursor: pointer;"><input type="checkbox" name="edit-enrol-batch-cb" value="${b.id}"> ${b.batch_name}</label>`).join('');
                    } else {
                        batchContainer.innerHTML = '<span style="color: var(--text-muted); font-size: 0.875rem;">No batches available for this semester.</span>';
                    }
                });
            });

            window.saveEditEnrol = async function () {
                const id = document.getElementById('edit-enrol-id').value;
                const deptId = document.getElementById('edit-enrol-dept').value;
                const classId = document.getElementById('edit-enrol-class').value;
                const semId = document.getElementById('edit-enrol-sem').value;
                const type = document.getElementById('edit-enrol-type').value;
                const rollNo = document.getElementById('edit-enrol-roll').value.trim();
                const pnrNo = document.getElementById('edit-enrol-pnr').value.trim();

                const errEl = document.getElementById('edit-enrol-error');
                if (!deptId || !classId || !semId) {
                    errEl.textContent = 'Please fill out all required fields.';
                    errEl.style.display = 'block';
                    return;
                }
                const checkedBatches = Array.from(document.querySelectorAll('input[name="edit-enrol-batch-cb"]:checked')).map(cb => cb.value);
                if (checkedBatches.length === 0) {
                    errEl.textContent = 'Please select at least one batch.';
                    errEl.style.display = 'block';
                    return;
                }

                const btn = document.getElementById('btn-save-edit-enrol');
                btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

                try {
                    const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${currentSession.access_token}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            action: 'update_record',
                            data: {
                                table: 'student_enrolments',
                                id: id,
                                payload: { department_id: deptId, class_id: classId, semester_id: semId, enrolment_type: type, roll_no: rollNo || undefined, pnr_no: pnrNo || undefined }
                            }
                        })
                    });
                    const result = await res.json();
                    if (!result.success) throw new Error(result.error || "Update failed");

                    // Delete old batches directly
                    await supabase.from('student_batches').delete().eq('student_enrolment_id', id);

                    // Insert new batches
                    const batchInserts = checkedBatches.map(bId => ({
                        student_enrolment_id: id,
                        batch_id: bId
                    }));
                    await supabase.from('student_batches').insert(batchInserts);
                    showToast('Enrolment updated!', 'success');
                    closeEditEnrolModal();

                    const fetchExistingEnrolmentsBtn = document.getElementById('btn-fetch-enrol');
                    if (fetchExistingEnrolmentsBtn) fetchExistingEnrolmentsBtn.click();
                } catch (e) {
                    errEl.textContent = e.message; errEl.style.display = 'block';
                } finally {
                    btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-floppy-disk" style="font-size:16px;"></i> Save Changes';
                }
            };


            window.downloadSample = downloadSample;
            window.validateEnrolForm = validateEnrolForm;
            window.restoreAdmission = restoreAdmission;
            window.deleteAdmission = deleteAdmission;
            window.editAdmission = editAdmission;
            window.closeAdmissionModal = closeAdmissionModal;
            window.updateYearDropdown = updateYearDropdown;
            window.getDeptsForInstitute = getDeptsForInstitute;

            // --- COMPLAINTS HUB LOGIC ---
            document.addEventListener('DOMContentLoaded', () => {
                document.getElementById('complaint-filter-institute')?.addEventListener('change', (e) => {
                    const instId = e.target.value;
                    window.updateYearDropdown(instId, 'complaint-filter-year');

                    const depts = window.getDeptsForInstitute(instId);
                    const deptSel = document.getElementById('complaint-filter-dept');
                    deptSel.innerHTML = '<option value="">All Departments</option>' + depts.map(d => `<option value="${d.id}">${d.department_name}</option>`).join('');
                    deptSel.disabled = false;
                    fetchComplaints();
                });

                document.getElementById('complaint-filter-year')?.addEventListener('change', fetchComplaints);
                document.getElementById('complaint-filter-dept')?.addEventListener('change', fetchComplaints);
                document.getElementById('complaint-filter-status')?.addEventListener('change', fetchComplaints);
            });

            async function fetchComplaints() {
                const instId = document.getElementById('complaint-filter-institute').value;
                const yearId = document.getElementById('complaint-filter-year').value;
                const deptId = document.getElementById('complaint-filter-dept').value;
                const status = document.getElementById('complaint-filter-status').value;
                const tbody = document.getElementById('complaints-table-body');

                if (!instId || !yearId) {
                    tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 1.5rem; color: var(--text-muted);">Please select Institute and Academic Year</td></tr>';
                    return;
                }

                tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 1.5rem;"><div class="spinner" style="margin: 0 auto;"></div></td></tr>';

                try {
                    let query = supabase
                        .from('student_complaints')
                        .select(`
                    id, created_at, title, description, status,
                    student_enrolments(roll_no, student_admissions(profiles!student_admissions_profile_id_fkey(full_name))),
                    profiles!student_complaints_teacher_profile_id_fkey(full_name),
                    departments(department_name)
                `)
                        .eq('institute_id', instId)
                        .eq('academic_year_id', yearId)
                        .is('deleted_at', null)
                        .order('created_at', { ascending: false })
                        .limit(50);

                    if (deptId) query = query.eq('department_id', deptId);
                    if (status) query = query.eq('status', status);

                    const { data, error } = await query;
                    if (error) throw error;

                    let total = 0, open = 0, resolved = 0;
                    let html = '';

                    if (!data || data.length === 0) {
                        html = '<tr><td colspan="7" class="empty-state">No complaints found for the selected criteria.</td></tr>';
                    } else {
                        total = data.length;
                        data.forEach(c => {
                            if (c.status === 'OPEN') open++;
                            if (c.status === 'RESOLVED') resolved++;

                            const dateStr = new Date(c.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                            const sName = c.student_enrolments?.student_admissions?.profiles?.full_name || 'Unknown Student';
                            const roll = c.student_enrolments?.roll_no || '-';
                            const tName = c.profiles?.full_name || 'Unknown Teacher';
                            const dept = c.departments?.department_name || '-';

                            let statusBadge = '';
                            if (c.status === 'OPEN') statusBadge = '<span class="status-badge status-pending" style="background:#fef3c7; color:#d97706; padding:4px 8px; border-radius:4px; font-weight:600; font-size:11px;">OPEN</span>';
                            else if (c.status === 'RESOLVED') statusBadge = '<span class="status-badge status-success" style="background:#d1fae5; color:#059669; padding:4px 8px; border-radius:4px; font-weight:600; font-size:11px;">RESOLVED</span>';
                            else statusBadge = '<span class="status-badge status-rejected" style="background:#fee2e2; color:#dc2626; padding:4px 8px; border-radius:4px; font-weight:600; font-size:11px;">DISMISSED</span>';

                            html += `
                        <tr style="border-bottom: 1px solid #f1f5f9; background: #fff; transition: background 0.2s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#fff'">
                            <td style="padding: 1.25rem 1.5rem; vertical-align: middle; color: #475569; font-size: 0.8125rem;">${dateStr}</td>
                            <td style="padding: 1.25rem 1.5rem; vertical-align: middle;">
                                <div style="font-weight: 600; color: #0f172a; font-size: 0.875rem; margin-bottom: 2px;">${sName}</div>
                                <div style="font-size: 0.75rem; color: #94a3b8; font-weight: 500;">${roll}</div>
                            </td>
                            <td style="padding: 1.25rem 1.5rem; vertical-align: middle; color: #475569; font-size: 0.8125rem;">${tName}</td>
                            <td style="padding: 1.25rem 1.5rem; vertical-align: middle; color: #475569; font-size: 0.8125rem;">${dept}</td>
                            <td style="padding: 1.25rem 1.5rem; vertical-align: middle; color: #0f172a; font-weight: 600; font-size: 0.8125rem;">${c.title}</td>
                            <td style="padding: 1.25rem 1.5rem; vertical-align: middle;">${statusBadge}</td>
                            <td style="padding: 1.25rem 1.5rem; vertical-align: middle; text-align:right;">
                                <button style="background: transparent; border: none; color: #94a3b8; cursor: pointer; padding: 4px 8px; transition: color 0.2s;" onmouseover="this.style.color='#6d28d9'" onmouseout="this.style.color='#94a3b8'" onclick="viewComplaintDetails('${c.id}')">
                                    <i class="fa-solid fa-eye" style="font-size: 16px;"></i>
                                </button>
                            </td>
                        </tr>
                    `;
                        });
                    }

                    document.getElementById('complaints-total-stat').innerText = total;
                    document.getElementById('complaints-open-stat').innerText = open;
                    document.getElementById('complaints-resolved-stat').innerText = resolved;

                    tbody.innerHTML = html;
                    window.complaintsData = data; // Cache for modal

                } catch (err) {
                    console.error("Fetch Complaints Error:", err);
                    tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--danger-color); padding: 1.5rem;">Failed to fetch complaints</td></tr>';
                    showToast("Failed to fetch complaints", "error");
                }
            }

            function viewComplaintDetails(id) {
                const comp = (window.complaintsData || []).find(c => c.id === id);
                if (!comp) return;

                document.getElementById('cd-complaint-id').value = comp.id;
                document.getElementById('cd-title').innerText = comp.title;
                document.getElementById('cd-desc').innerText = comp.description;
                document.getElementById('cd-student-name').innerText = comp.student_enrolments?.student_admissions?.profiles?.full_name || 'Unknown Student';
                document.getElementById('cd-student-roll').innerText = 'Roll No: ' + (comp.student_enrolments?.roll_no || '-');
                document.getElementById('cd-teacher-name').innerText = comp.profiles?.full_name || 'Unknown Teacher';
                document.getElementById('cd-date').innerText = new Date(comp.created_at).toLocaleString();

                document.getElementById('complaint-details-modal').classList.remove('hidden');
                document.getElementById('complaint-details-modal').style.display = 'flex';
            }

            function closeComplaintDetailsModal() {
                document.getElementById('complaint-details-modal').classList.remove('hidden');
                document.getElementById('complaint-details-modal').style.display = 'none';
            }

            async function updateComplaintStatus(newStatus) {
                const id = document.getElementById('cd-complaint-id').value;
                if (!id) return;

                if (!confirm('Are you sure you want to mark this complaint as ' + newStatus + '?')) return;

                try {
                    const { error } = await supabase
                        .from('student_complaints')
                        .update({ status: newStatus, updated_at: new Date().toISOString() })
                        .eq('id', id);

                    if (error) throw error;

                    showToast("Status updated to " + newStatus, "success");
                    closeComplaintDetailsModal();
                    fetchComplaints();
                } catch (err) {
                    console.error(err);
                    showToast("Failed to update status", "error");
                }
            }

            window.fetchComplaints = fetchComplaints;
            window.viewComplaintDetails = viewComplaintDetails;
            window.closeComplaintDetailsModal = closeComplaintDetailsModal;
            window.updateComplaintStatus = updateComplaintStatus;

            // --- Leaving Certificate ---
            window.openLcModal = async function (id) {
                const enrolment = window.enrolDataMap[id];
                if (!enrolment) return;
                
                const profileId = enrolment.student_admissions?.profiles?.id;
                document.getElementById('lc-enrolment-id').value = id;
                document.getElementById('lc-profile-id').value = profileId || '';
                document.getElementById('lc-student-name').textContent = enrolment.student_admissions?.profiles?.full_name || 'N/A';
                document.getElementById('lc-error').style.display = 'none';

                // Defaults for Certificate
                document.getElementById('lc-progress').value = 'Good';
                document.getElementById('lc-conduct').value = 'Good';
                document.getElementById('lc-date').value = new Date().toISOString().split('T')[0];
                document.getElementById('lc-reason').value = '';
                document.getElementById('lc-remarks').value = '';

                // Clear manual fields
                document.getElementById('lc-mother-name').value = '';
                document.getElementById('lc-father-name').value = '';
                document.getElementById('lc-nationality').value = '';
                document.getElementById('lc-religion').value = '';
                document.getElementById('lc-caste').value = '';
                document.getElementById('lc-sub-caste').value = '';
                document.getElementById('lc-place-of-birth').value = '';

                if (profileId) {
                    try {
                        const { data: profileData, error: profileError } = await supabase
                            .from('profiles')
                            .select('mother_name, father_name, nationality, religion, caste, sub_caste, place_of_birth')
                            .eq('id', profileId)
                            .single();
                        
                        if (!profileError && profileData) {
                            document.getElementById('lc-mother-name').value = profileData.mother_name || '';
                            document.getElementById('lc-father-name').value = profileData.father_name || '';
                            document.getElementById('lc-nationality').value = profileData.nationality || '';
                            document.getElementById('lc-religion').value = profileData.religion || '';
                            document.getElementById('lc-caste').value = profileData.caste || '';
                            document.getElementById('lc-sub-caste').value = profileData.sub_caste || '';
                            document.getElementById('lc-place-of-birth').value = profileData.place_of_birth || '';
                        }
                    } catch (e) {
                        console.error('Failed to fetch profile details:', e);
                    }
                }
                
                document.getElementById('generate-lc-modal').classList.add('active');
            };

            window.closeLcModal = function () {
                document.getElementById('generate-lc-modal').classList.remove('active');
            };

            window.saveAndGenerateLc = async function () {
                const enrolId = document.getElementById('lc-enrolment-id').value;
                const profileId = document.getElementById('lc-profile-id').value;
                
                const progress = document.getElementById('lc-progress').value;
                const conduct = document.getElementById('lc-conduct').value;
                const dateOfLeaving = document.getElementById('lc-date').value;
                const reason = document.getElementById('lc-reason').value.trim();
                const remarks = document.getElementById('lc-remarks').value.trim();
                const errorDiv = document.getElementById('lc-error');
                
                if (!dateOfLeaving || !reason) {
                    errorDiv.textContent = 'Please fill all required fields (*).';
                    errorDiv.style.display = 'block';
                    return;
                }
                
                const btn = document.getElementById('btn-save-lc');
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating...';
                
                try {
                    // Update Profile if profileId exists
                    if (profileId) {
                        const { error: profileError } = await supabase.from('profiles').update({
                            mother_name: document.getElementById('lc-mother-name').value.trim() || null,
                            father_name: document.getElementById('lc-father-name').value.trim() || null,
                            nationality: document.getElementById('lc-nationality').value.trim() || null,
                            religion: document.getElementById('lc-religion').value.trim() || null,
                            caste: document.getElementById('lc-caste').value.trim() || null,
                            sub_caste: document.getElementById('lc-sub-caste').value.trim() || null,
                            place_of_birth: document.getElementById('lc-place-of-birth').value.trim() || null
                        }).eq('id', profileId);
                        
                        if (profileError) throw profileError;
                    }

                    // Insert LC
                    const { data, error } = await supabase.from('leaving_certificates').insert([{
                        student_enrolment_id: enrolId,
                        progress: progress,
                        conduct: conduct,
                        date_of_leaving: dateOfLeaving,
                        reason_for_leaving: reason,
                        remarks: remarks,
                        created_by: currentUser.id
                    }]).select().single();
                    
                    if (error) throw error;
                    
                    closeLcModal();
                    showToast('Leaving Certificate generated successfully!', 'success');
                    
                    // Open Print layout in new tab
                    window.open(`lc_print.html?id=${data.id}`, '_blank');
                } catch (err) {
                    console.error('Error generating LC:', err);
                    errorDiv.textContent = 'Failed to generate LC: ' + err.message;
                    errorDiv.style.display = 'block';
                } finally {
                    btn.disabled = false;
                    btn.innerHTML = '<i class="fa-solid fa-print" style="font-size:16px;"></i> Generate & Print';
                }
            };

        // ==========================================
        // EXAMS & RESULTS MODULE
        // ==========================================
        window.initExamsModule = function() {
            populateDropdown('exam-filter-institute', cache.institutes, 'institute_name');
            
            document.addEventListener('DOMContentLoaded', () => {
                document.getElementById('exam-filter-institute')?.addEventListener('change', (e) => {
                    updateYearDropdown(e.target.value, 'exam-filter-year');
                    document.getElementById('exam-filter-class').innerHTML = '<option value="">Select Class</option>';
                    document.getElementById('exam-filter-semester').innerHTML = '<option value="">Select Semester</option>';
                    fetchExams();
                });

                document.getElementById('exam-filter-year')?.addEventListener('change', () => fetchExams());
                document.getElementById('exam-filter-class')?.addEventListener('change', () => fetchExams());
                document.getElementById('exam-filter-semester')?.addEventListener('change', () => fetchExams());
            });

            // Initial classes and semesters for filters
            populateDropdown('exam-filter-class', cache.classes, 'class_name');
            populateDropdown('exam-filter-semester', cache.semesters, 'semester_name');
            
            fetchExams();
        };

        window.fetchExams = async function() {
            const inst = document.getElementById('exam-filter-institute').value;
            const year = document.getElementById('exam-filter-year').value;
            const cls = document.getElementById('exam-filter-class').value;
            const sem = document.getElementById('exam-filter-semester').value;

            let query = supabase.from('exams').select('id, name, start_date, end_date, status, classes(class_name), semesters(semester_name)')
                .order('created_at', { ascending: false });

            if (inst) query = query.eq('institute_id', inst);
            if (year) query = query.eq('academic_year_id', year);
            if (cls) query = query.eq('class_id', cls);
            if (sem) query = query.eq('semester_id', sem);

            const { data, error } = await query;
            if (error) {
                console.error("Error fetching exams:", error);
                return;
            }
            renderExamsTable(data);
        };

        window.renderExamsTable = function(exams) {
            const tbody = document.getElementById('exams-table-body');
            if (!exams || exams.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--slate);">No exams found</td></tr>';
                return;
            }

            tbody.innerHTML = exams.map(ex => `
                <tr>
                    <td><strong>${ex.name}</strong></td>
                    <td>${ex.classes?.class_name || '-'} <br><small>${ex.semesters?.semester_name || '-'}</small></td>
                    <td>${ex.start_date || '-'} to ${ex.end_date || '-'}</td>
                    <td>
                        <span class="status-badge ${ex.status === 'PUBLISHED' ? 'status-active' : 'status-draft'}">
                            ${ex.status}
                        </span>
                    </td>
                    <td style="text-align: right;">
                        <button class="btn btn-outline btn-sm" onclick="openManageExamSubjectsModal('${ex.id}', '${ex.name}', '${ex.status}')">
                            <i class="fa-solid fa-cog"></i> Manage
                        </button>
                    </td>
                </tr>
            `).join('');
        };

        window.openCreateExamModal = function() {
            document.getElementById('ce-name').value = '';
            document.getElementById('ce-start-date').value = '';
            document.getElementById('ce-end-date').value = '';
            document.getElementById('create-exam-error').style.display = 'none';
            
            populateDropdown('ce-institute', cache.institutes, 'institute_name');
            document.getElementById('ce-year').innerHTML = '<option value="">Select Institute First</option>';
            populateDropdown('ce-class', cache.classes, 'class_name');
            populateDropdown('ce-semester', cache.semesters, 'semester_name');

            document.getElementById('create-exam-modal').classList.add('active');
        };

        window.closeCreateExamModal = function() {
            document.getElementById('create-exam-modal').classList.remove('active');
        };

        window.onCeInstituteChange = function() {
            const instId = document.getElementById('ce-institute').value;
            updateYearDropdown(instId, 'ce-year');
        };

        window.saveExam = async function() {
            const btn = document.getElementById('btn-save-exam');
            const errorDiv = document.getElementById('create-exam-error');
            const name = document.getElementById('ce-name').value.trim();
            const instId = document.getElementById('ce-institute').value;
            const yearId = document.getElementById('ce-year').value;
            const classId = document.getElementById('ce-class').value;
            const semId = document.getElementById('ce-semester').value;
            const startDate = document.getElementById('ce-start-date').value;
            const endDate = document.getElementById('ce-end-date').value;

            if(!name || !instId || !yearId || !classId || !semId) {
                errorDiv.textContent = 'Please fill all required fields';
                errorDiv.style.display = 'block';
                return;
            }

            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating...';
            errorDiv.style.display = 'none';

            try {
                const { error } = await supabase.from('exams').insert({
                    name, institute_id: instId, academic_year_id: yearId, class_id: classId, semester_id: semId,
                    start_date: startDate || null, end_date: endDate || null
                });

                if (error) throw error;
                
                showToast('Exam created successfully');
                closeCreateExamModal();
                fetchExams();
            } catch (err) {
                errorDiv.textContent = err.message;
                errorDiv.style.display = 'block';
            } finally {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-check" style="font-size:16px;"></i> Create Exam';
            }
        };

        // Manage Exam Subjects
        window.openManageExamSubjectsModal = async function(examId, examName, status) {
            document.getElementById('mes-exam-id').value = examId;
            document.getElementById('mes-exam-name').textContent = examName;
            
            const statusBadge = document.getElementById('mes-exam-status');
            statusBadge.textContent = status;
            statusBadge.className = `status-badge ${status === 'PUBLISHED' ? 'status-active' : 'status-draft'}`;

            const publishBtn = document.getElementById('btn-toggle-publish');
            if(status === 'PUBLISHED') {
                publishBtn.innerHTML = '<i class="fa-solid fa-ban" style="margin-right:6px;"></i> Unpublish';
                publishBtn.style.borderColor = '#ef4444';
                publishBtn.style.color = '#ef4444';
            } else {
                publishBtn.innerHTML = '<i class="fa-solid fa-paper-plane" style="margin-right:6px;"></i> Publish Exam';
                publishBtn.style.borderColor = '#10b981';
                publishBtn.style.color = '#10b981';
            }

            document.getElementById('mes-error').style.display = 'none';
            populateDropdown('mes-subject-select', cache.subjects, 'subject_name');
            document.getElementById('manage-exam-subjects-modal').classList.add('active');
            
            await fetchExamSubjects(examId);
        };

        window.closeManageExamSubjectsModal = function() {
            document.getElementById('manage-exam-subjects-modal').classList.remove('active');
        };

        window.fetchExamSubjects = async function(examId) {
            const tbody = document.getElementById('mes-subjects-body');
            tbody.innerHTML = '<tr><td colspan="5">Loading...</td></tr>';

            const { data, error } = await supabase.from('exam_subjects')
                .select('*, subjects(subject_name)')
                .eq('exam_id', examId)
                .order('created_at', { ascending: true });
            
            if (error) {
                document.getElementById('mes-error').textContent = error.message;
                document.getElementById('mes-error').style.display = 'block';
                return;
            }

            if (!data || data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">No subjects added yet</td></tr>';
                return;
            }

            tbody.innerHTML = data.map(sub => `
                <tr>
                    <td><strong>${sub.subjects?.subject_name || '-'}</strong></td>
                    <td>${sub.max_marks}</td>
                    <td>${sub.passing_marks}</td>
                    <td>${sub.exam_date || '-'}</td>
                    <td style="text-align: right;">
                        <button class="btn btn-outline btn-sm" style="color:var(--danger);" onclick="deleteExamSubject('${sub.id}')">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `).join('');
        };

        window.addExamSubject = async function() {
            const examId = document.getElementById('mes-exam-id').value;
            const subjectId = document.getElementById('mes-subject-select').value;
            const maxMarks = document.getElementById('mes-max-marks').value;
            const passingMarks = document.getElementById('mes-passing-marks').value;
            const examDate = document.getElementById('mes-exam-date').value;

            if (!subjectId || !maxMarks || !passingMarks) {
                showToast("Please fill subject, max marks, and passing marks", "error");
                return;
            }

            try {
                const { error } = await supabase.from('exam_subjects').insert({
                    exam_id: examId,
                    subject_id: subjectId,
                    max_marks: maxMarks,
                    passing_marks: passingMarks,
                    exam_date: examDate || null
                });
                
                if (error) {
                    if (error.code === '23505') throw new Error("Subject is already added to this exam");
                    throw error;
                }
                
                showToast('Subject added');
                fetchExamSubjects(examId);
            } catch (err) {
                showToast(err.message, 'error');
            }
        };

        window.deleteExamSubject = async function(id) {
            if(!confirm("Are you sure you want to remove this subject? Marks associated with this subject will also be deleted.")) return;
            
            const examId = document.getElementById('mes-exam-id').value;
            try {
                const { error } = await supabase.from('exam_subjects').delete().eq('id', id);
                if (error) throw error;
                showToast('Subject removed');
                fetchExamSubjects(examId);
            } catch (err) {
                showToast(err.message, 'error');
            }
        };

        window.toggleExamPublish = async function() {
            const examId = document.getElementById('mes-exam-id').value;
            const currentStatus = document.getElementById('mes-exam-status').textContent;
            const newStatus = currentStatus === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
            
            try {
                const { error } = await supabase.from('exams').update({ status: newStatus }).eq('id', examId);
                if (error) throw error;
                
                showToast(`Exam ${newStatus.toLowerCase()} successfully`);
                closeManageExamSubjectsModal();
                fetchExams();
            } catch(err) {
                showToast(err.message, 'error');
            }
        };

        window.toggleTree = function(id) { const el = document.getElementById(id); if (el) el.style.display = el.style.display === 'none' ? 'table-row' : 'none'; };

            window.deleteTeacherAssignment = async function(id, subjectName, teacherName) {
                const promptMsg = subjectName 
                    ? `Are you sure you want to unassign "${subjectName}"${teacherName ? ' from ' + teacherName : ''}?`
                    : 'Are you sure you want to unassign this subject?';
                if (!confirm(promptMsg)) return;

                const notify = (typeof showToast === 'function') ? showToast : (window.showToast || alert);

                try {
                    const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${currentSession?.access_token || ''}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                            action: 'soft_delete_record',
                            data: { table: 'teacher_assignments', id: id }
                        })
                    });
                    const resData = await res.json();
                    if (!res.ok || !resData.success) {
                        throw new Error(resData.error || resData.message || 'Failed to unassign subject');
                    }
                    notify('Subject successfully unassigned.', 'success');
                    if (typeof window.closeEditTaModal === 'function') window.closeEditTaModal();
                    if (typeof window.fetchTeacherAssignments === 'function') window.fetchTeacherAssignments();
                    else if (typeof fetchTeacherAssignments === 'function') fetchTeacherAssignments();
                } catch (e) {
                    notify('Failed to unassign: ' + e.message, 'error');
                }
            };

            window.deleteCurrentEditTa = async function() {
                const id = document.getElementById('edit-ta-id')?.value;
                const teacherName = document.getElementById('edit-ta-teacher-name')?.textContent?.trim() || '';
                const subjSelect = document.getElementById('edit-ta-subject');
                const subjectName = subjSelect?.options[subjSelect.selectedIndex]?.text || '';
                if (id) {
                    await window.deleteTeacherAssignment(id, subjectName, teacherName);
                }
            };

            document.addEventListener('DOMContentLoaded', () => {
                const closeBtn = document.getElementById('btn-hide-ta-form');
                if (closeBtn) {
                    closeBtn.addEventListener('click', () => {
                        const modal = document.getElementById('ta-modal');
                        if (modal) {
                            modal.classList.remove('active');
                            modal.style.display = 'none';
                        }
                    });
                }

                const cancelBtn = document.getElementById('btn-cancel-ta-form');
                if (cancelBtn) {
                    cancelBtn.addEventListener('click', () => {
                        const modal = document.getElementById('ta-modal');
                        if (modal) {
                            modal.classList.remove('active');
                            modal.style.display = 'none';
                        }
                    });
                }

                const showBtn = document.getElementById('btn-show-ta-form');
                if (showBtn) {
                    showBtn.addEventListener('click', () => {
                        const instVal = document.getElementById('ta-filter-institute')?.value || '';
                        const yearVal = document.getElementById('ta-filter-year')?.value || '';
                        if (!instVal || !yearVal) {
                            return showToast('Please select Institute and Academic Year first.', 'error');
                        }
                        window.openAssignModal(showBtn);
                    });
                }
            });
        })();
