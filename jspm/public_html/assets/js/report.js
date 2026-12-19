const SUPABASE_URL = 'https://nlaubmgnlzzrieybrkak.supabase.co';
            const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5sYXVibWdubHp6cmlleWJya2FrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMjg4NjQsImV4cCI6MjA5OTcwNDg2NH0.rPHyUX403TnEvnJ0BiFd2cC97yMnnlr9GAgcdUbsRCE';
            try {
                if (!localStorage.getItem('onecollege_auth_token') && localStorage.getItem('jspmapp_auth_token')) {
                    localStorage.setItem('onecollege_auth_token', localStorage.getItem('jspmapp_auth_token'));
                }
            } catch(e) {}
            const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
                auth: {
                    storageKey: 'onecollege_auth_token',
                    autoRefreshToken: true,
                    persistSession: true,
                }
            });

            
            window.reportCache = {};
            const CACHE_TTL_MS = 5 * 60 * 1000;
            const chartInstances = {};
            function destroyChart(key) { if (chartInstances[key]) { try { chartInstances[key].destroy(); } catch(e) {} delete chartInstances[key]; } }
            async function cachedFetch(cacheKey, fetchFn) {
                if (window.reportCache[cacheKey] && Date.now() - window.reportCache[cacheKey].timestamp < CACHE_TTL_MS) {
                    return window.reportCache[cacheKey].data;
                }
                try {
                    const result = await fetchFn();
                    if (result && !result.error) {
                        window.reportCache[cacheKey] = { timestamp: Date.now(), data: result };
                    }
                    return result;
                } catch (e) {
                    console.error('cachedFetch error for key:', cacheKey, e);
                    throw e; // rethrow so calling function can handle it
                }
            }

            let currentSession = null;

            lucide.createIcons();

            // Set topbar date
            (function setTopbarDate() {
                const el = document.getElementById('topbar-date');
                if (el) {
                    const now = new Date();
                    el.textContent = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
                }
            })();

            function formatTime12(time24) {
                if (!time24) return 'N/A';
                const [h, m] = time24.split(':');
                let hours = parseInt(h, 10);
                const ampm = hours >= 12 ? 'PM' : 'AM';
                hours = hours % 12;
                hours = hours ? hours : 12;
                return `${hours.toString().padStart(2, '0')}:${m} ${ampm}`;
            }

            // --- DATA FETCHING UTILS FOR LARGE DATASETS ---
            async function fetchAllRecords(queryFactory) {
                let allData = [];
                let start = 0;
                const LIMIT = 1000;
                while (true) {
                    const query = queryFactory();
                    const { data, error } = await query.range(start, start + LIMIT - 1);
                    if (error) throw error;
                    if (!data || data.length === 0) break;
                    allData.push(...data);
                    if (data.length < LIMIT) break;
                    start += LIMIT;
                }
                return allData;
            }

            async function fetchInChunks(idArray, queryFactory) {
                const CHUNK_SIZE = 40;
                let allData = [];
                for (let i = 0; i < idArray.length; i += CHUNK_SIZE) {
                    const chunk = idArray.slice(i, i + CHUNK_SIZE);
                    const query = queryFactory(chunk);
                    const { data, error } = await query;
                    if (error) throw error;
                    if (data) allData.push(...data);
                }
                return allData;
            }

            function showToast(message, type = 'success') {
                const toast = document.createElement('div');
                toast.className = 'toast ' + type;
                toast.style.position = 'fixed';
                toast.style.bottom = '20px';
                toast.style.right = '20px';
                toast.style.zIndex = '9999';

                let icon = type === 'success' ? 'check-circle' : 'alert-circle';
                toast.innerHTML = '<i data-lucide="' + icon + '"></i> <span>' + message + '</span>';

                document.body.appendChild(toast);
                lucide.createIcons();

                setTimeout(() => {
                    if (toast.parentElement) toast.remove();
                }, 4300);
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
                    backdrop.classList.toggle('active', sidebar.classList.contains('mobile-open'));
                }
            }

            // Forcibly remove mobile-open on load if screen is small
            function initMobileNav() {
                const sidebar = document.querySelector('.sidebar');
                // Ensure sidebar starts closed on mobile — belt-and-suspenders
                if (sidebar && window.innerWidth <= 1024) {
                    sidebar.classList.remove('mobile-open');
                    const backdrop = document.getElementById('sidebar-backdrop');
                    if (backdrop) backdrop.classList.remove('active');
                }

                document.getElementById('mobile-menu-btn')?.addEventListener('click', () => toggleMobileSidebar(true));
                document.getElementById('sidebar-close-btn')?.addEventListener('click', () => toggleMobileSidebar(false));
                document.getElementById('sidebar-backdrop')?.addEventListener('click', () => toggleMobileSidebar(false));
            }

            // Run immediately and also on DOMContentLoaded for safety
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', initMobileNav);
            } else {
                initMobileNav();
            }

            // Also close sidebar when window resizes to desktop
            window.addEventListener('resize', () => {
                if (window.innerWidth > 1024) {
                    toggleMobileSidebar(false);
                }
            });

            function switchMenu(viewId, btn) {
                // Update Active Menu
                document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
                btn.classList.add('active');

                // Update Topbar Title
                const titles = {
                    'dashboard': 'Dashboard Overview',
                    'today-attendance': "Today's Attendance",
                    'today-syllabus': "Today's Syllabus Progress",
                    'student-attendance': 'Student Attendance Report',
                    'unit-report': 'Unit Progress Report',
                    'academic-summary': 'Academic Summary',
                    'till-date-unit': 'Till Date Unit',
                    'master-marks-report': 'Master Marks & Attendance Report',
                    'students-master': 'Students 360° Master Dossier',
                    'lecture-history': 'Lecture History',
                    'teachers-report': 'Teachers Performance Report',
                    'attendance-trends': 'Institute Attendance Trends',
                    'syllabus-trends': 'Institute Syllabus Trends'
                };
                document.getElementById('topbar-title').innerText = titles[viewId] || 'Reports';

                // Switch Views
                document.querySelectorAll('.view-section').forEach(el => {
                    el.classList.remove('active');
                });
                document.getElementById(viewId + '-view').classList.add('active');

                // Close sidebar on mobile after selection
                if (window.innerWidth <= 1024) {
                    toggleMobileSidebar(false);
                }

                // Lazy load / cascade data for tabs when first opened
                if (viewId === 'today-attendance' && !window._todayStatsLoaded) {
                    window._todayStatsLoaded = true;
                    loadTodayStats();
                } else if (viewId === 'today-syllabus' && !window._todayProgressLoaded) {
                    window._todayProgressLoaded = true;
                    loadTodayProgress();
                } else if (viewId === 'dashboard' && !window._dashboardLoaded) {
                    window._dashboardLoaded = true;
                    loadDashboard();
                } else if (viewId === 'master-marks-report') {
                    if (typeof cascadeMMR === 'function') cascadeMMR();
                } else if (viewId === 'students-master') {
                    if (typeof cascadeSMR === 'function') cascadeSMR();
                }
            }

            // --- AUTHENTICATION & ROLE CHECK ---
            let _dataLoading = false;

            supabaseClient.auth.getSession().then(({ data: { session } }) => {
                if (session) {
                    if (!_dataLoading) { _dataLoading = true; showDashboard(session); }
                } else {
                    showLogin();
                }
            });

            supabaseClient.auth.onAuthStateChange((event, session) => {
                if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
                    if (!_dataLoading) { _dataLoading = true; showDashboard(session); }
                } else if (event === 'SIGNED_OUT') {
                    _dataLoading = false;
                    showLogin();
                }
            });

            function showLogin() {
                try {
                    document.documentElement.classList.add('auth-cleared');
                    document.documentElement.classList.remove('has-stored-session');
                } catch(e) {}
                const overlay = document.getElementById('login-overlay');
                if (overlay) {
                    overlay.classList.remove('hidden');
                    overlay.style.display = '';
                }
                document.getElementById('app-container')?.classList.remove('visible');
            }

            async function showDashboard(session) {
                currentSession = session;

                // Fetch correct profile ID from auth.users.id
                const authUserId = session.user.id;
                const { data: profile } = await supabaseClient.from('profiles').select('id, full_name').eq('auth_user_id', authUserId).maybeSingle();

                if (!profile) {
                    showToast('Profile loading or not found. Please verify connection.', 'danger');
                    _dataLoading = false;
                    document.getElementById('login-btn').disabled = false;
                    document.getElementById('login-btn').innerText = 'Secure Login';
                    return;
                }

                const profileId = profile.id;

                // Check Authorization
                try {
                    let isAuthorized = false;
                    window.currentUserRole = null;
                    window.currentUserInstitutes = [];
                    window.currentUserDepartments = [];

                    // 1. Check RPC get_caller_context and system_roles
                    let resolvedRole = null;
                    try {
                        const { data: ctx } = await supabaseClient.rpc('get_caller_context', { p_auth_user_id: session.user.id });
                        if (ctx && ctx.role && ctx.role !== 'UNKNOWN') resolvedRole = ctx.role;
                    } catch(e) {}
                    if (!resolvedRole) {
                        try {
                            const { data: sysRole } = await supabaseClient.from('system_roles').select('role').eq('profile_id', profileId).maybeSingle();
                            if (sysRole?.role) resolvedRole = sysRole.role;
                        } catch(e) {}
                    }
                    if (!resolvedRole) {
                        const emailLower = (session?.user?.email || '').toLowerCase();
                        const metaRole = session?.user?.user_metadata?.role || session?.user?.app_metadata?.role;
                        if (metaRole === 'SUPERADMIN' || emailLower.includes('superadmin') || emailLower.startsWith('super.')) {
                            resolvedRole = 'SUPERADMIN';
                        }
                    }
                    if (resolvedRole) {
                        const allowedSysRoles = ['SUPERADMIN', 'TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL', 'ADMIN', 'HOD', 'STAFF_MANAGER'];
                        if (allowedSysRoles.includes(resolvedRole)) {
                            isAuthorized = true;
                            window.currentUserRole = resolvedRole;
                            if (resolvedRole === 'SUPERADMIN') {
                                try {
                                    await supabaseClient.from('system_roles').upsert([{ profile_id: profileId, role: 'SUPERADMIN' }], { onConflict: 'profile_id' });
                                } catch(e) {}
                            }
                        }
                    }

                    // 2. Check if Staff with allowed role and resolve institute and department assignments
                    const { data: staffRoles } = await supabaseClient.from('staff_admissions')
                        .select('id, role, institute_id')
                        .eq('profile_id', profileId)
                        .is('deleted_at', null)
                        .order('created_at', { ascending: false });

                    if (staffRoles && staffRoles.length > 0) {
                        const allowedRoles = ['SUPERADMIN', 'TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL', 'ADMIN', 'HOD', 'STAFF_MANAGER'];
                        const priority = { 'SUPERADMIN': 7, 'TRUSTEE': 6, 'PRINCIPAL': 5, 'DEAN': 4, 'VICE_PRINCIPAL': 3, 'ADMIN': 2, 'HOD': 1, 'STAFF_MANAGER': 1 };
                        let maxPriority = 0;

                        for (let staff of staffRoles) {
                            const isStaffRoleAllowed = allowedRoles.includes(staff.role);
                            if (isStaffRoleAllowed || isAuthorized) {
                                if (isStaffRoleAllowed) isAuthorized = true;
                                if (staff.institute_id) {
                                    window.currentUserInstitutes.push(staff.institute_id);
                                }

                                if (isStaffRoleAllowed && (priority[staff.role] || 0) > maxPriority) {
                                    maxPriority = priority[staff.role] || 0;
                                    if (!window.currentUserRole || window.currentUserRole !== 'SUPERADMIN') {
                                        window.currentUserRole = staff.role;
                                    }
                                }

                                // Fetch department assignments for this staff
                                const { data: deptAsg } = await supabaseClient.from('department_assignments')
                                    .select('department_id, institute_id')
                                    .eq('staff_admission_id', staff.id)
                                    .is('deleted_at', null);

                                if (deptAsg) {
                                    deptAsg.forEach(d => {
                                        if (d.department_id) window.currentUserDepartments.push(d.department_id);
                                        if (d.institute_id) window.currentUserInstitutes.push(d.institute_id);
                                    });
                                }
                            }
                        }
                    }

                    window.currentUserInstitutes = [...new Set(window.currentUserInstitutes.filter(Boolean))];
                    window.currentUserDepartments = [...new Set(window.currentUserDepartments.filter(Boolean))];

                    if (!isAuthorized) {
                        showToast('Access Denied. You do not have permission to view Reports.', 'danger');
                        _dataLoading = false;
                        document.getElementById('login-btn').disabled = false;
                        document.getElementById('login-btn').innerText = 'Secure Login';
                        return;
                    }

                } catch (e) {
                    console.error("Auth check failed", e);
                    showToast('Authentication verification failed.', 'danger');
                    _dataLoading = false;
                    document.getElementById('login-btn').disabled = false;
                    document.getElementById('login-btn').innerText = 'Secure Login';
                    return;
                }

                // Update profile in topbar & popup
                updateUserProfileUI(profile, session.user, window.currentUserRole);

                document.getElementById('login-overlay').classList.add('hidden');
                document.getElementById('app-container').classList.add('visible');
                document.getElementById('login-btn').disabled = false;
                document.getElementById('login-btn').innerText = 'Secure Login';

                await initAppData();
            }

            document.getElementById('login-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const email = document.getElementById('login-email').value;
                const password = document.getElementById('login-password').value;
                const btn = document.getElementById('login-btn');

                if (!email || !password) {
                    showToast('Please enter email and password', 'danger');
                    return;
                }

                btn.disabled = true;
                btn.innerText = 'Logging in...';

                try {
                    const { data, error } = await supabaseClient.auth.signInWithPassword({
                        email: email,
                        password: password
                    });

                    if (error) {
                        showToast('Login failed: ' + error.message, 'danger');
                        btn.disabled = false;
                        btn.innerText = 'Secure Login';
                        return;
                    }

                    // Directly call showDashboard — don't rely on onAuthStateChange
                    _dataLoading = true;
                    await showDashboard(data.session);
                } catch (err) {
                    console.error('Login error:', err);
                    showToast('Login failed. Please try again.', 'danger');
                    btn.disabled = false;
                    btn.innerText = 'Secure Login';
                }
            });

            let isReportLoggingOut = false;
            async function handleLogout() {
                if (isReportLoggingOut) return;
                isReportLoggingOut = true;

                const btn = document.querySelector('.popup-logout-btn, #topbar-logout-btn');
                if (btn) {
                    btn.disabled = true;
                    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Logging Out...</span>';
                }

                if (typeof closeProfilePopup === 'function') closeProfilePopup();

                try {
                    document.documentElement.classList.add('auth-cleared');
                    document.documentElement.classList.remove('has-stored-session');
                } catch(e) {}

                if (supabaseClient && supabaseClient.auth && typeof supabaseClient.auth.signOut === 'function') {
                    try {
                        await Promise.race([
                            supabaseClient.auth.signOut({ scope: 'local' }),
                            new Promise(r => setTimeout(r, 1200))
                        ]);
                    } catch(e) {}
                }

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
                } catch(e) {}

                window.location.replace(window.location.pathname);
            }
            window.handleLogout = handleLogout;

            // --- TOPBAR PROFILE POPUP CONTROLS ---
            function toggleProfilePopup(e) {
                if (e) e.stopPropagation();
                const popup = document.getElementById('profile-popup-card');
                const trigger = document.getElementById('topbar-profile-trigger');
                if (!popup) return;
                const isOpen = popup.classList.toggle('open');
                if (trigger) {
                    trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
                    trigger.classList.toggle('active', isOpen);
                }
            }
            window.toggleProfilePopup = toggleProfilePopup;

            function closeProfilePopup() {
                const popup = document.getElementById('profile-popup-card');
                const trigger = document.getElementById('topbar-profile-trigger');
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

            function updateUserProfileUI(profile, user, role) {
                let displayName = 'Report Admin';
                if (profile && profile.full_name) {
                    displayName = profile.full_name;
                } else if (user && user.user_metadata && user.user_metadata.full_name) {
                    displayName = user.user_metadata.full_name;
                }

                const displayEmail = (user && user.email) ? user.email : 'admin@institute.edu';
                const displayRole = role || 'Analytics Access';

                const initials = displayName
                    .split(' ')
                    .filter(Boolean)
                    .map(p => p[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase() || 'RA';

                const tbAvatar = document.getElementById('topbar-avatar');
                if (tbAvatar) tbAvatar.textContent = initials;
                const tbName = document.getElementById('topbar-user-name');
                if (tbName) tbName.textContent = displayName;
                const tbRole = document.getElementById('topbar-user-role');
                if (tbRole) tbRole.textContent = displayRole;

                const popAvatar = document.getElementById('popup-avatar');
                if (popAvatar) popAvatar.textContent = initials;
                const popName = document.getElementById('popup-user-name');
                if (popName) popName.textContent = displayName;
                const popRole = document.getElementById('popup-user-role');
                if (popRole) popRole.textContent = displayRole;
                const popEmail = document.getElementById('popup-user-email');
                if (popEmail) popEmail.textContent = displayEmail;
                const popAccess = document.getElementById('popup-access-level');
                if (popAccess) {
                    popAccess.textContent = role === 'SUPERADMIN' ? 'Full System Access' : 'Institutional Reports';
                }
                if (displayEmail && typeof window.updateSavedAccountProfile === 'function') {
                    try { window.updateSavedAccountProfile(displayEmail, displayName, displayRole); } catch(e) {}
                }
            }

            // --- DATA CACHE ---
            const metaCache = {
                institutes: [], academic_years: [],
                departments: [], classes: [], semesters: [], batches: [], subjects: []
            };

            // Pagination state for Student Attendance
            const SA_PAGE_SIZE = 50;
            let saState = { page: 0, total: 0 };
            let saCache = { sessions: [], sessionToSubject: {}, fromDate: '', toDate: '', assignments: [] };

            async function initAppData() {
                await fetchMetadata();

                // Initialize default dates for Lecture History
                const todayStr = getTodayStr();
                const lhStart = document.getElementById('lh-start-date');
                const lhEnd = document.getElementById('lh-end-date');
                if (lhStart) lhStart.value = todayStr;
                if (lhEnd) lhEnd.value = todayStr;

                // Load initial dashboard view only (other tabs load on demand)
                window._dashboardLoaded = true;
                loadDashboard();

                // Check if URL hash requests a specific tab (e.g. #students-master)
                if (window.location.hash) {
                    const hashTarget = window.location.hash.replace('#', '');
                    const navEl = document.querySelector(`.nav-item[onclick*="${hashTarget}"]`);
                    if (navEl) {
                        setTimeout(() => switchMenu(hashTarget, navEl), 100);
                    }
                }
            }

            // --- 1. FETCH METADATA (CACHED & PRUNED) ---
            const META_STORAGE_KEY = 'onecollege_report_meta_v4';
            const META_STORAGE_TTL = 15 * 60 * 1000; // 15 mins

            async function fetchMetadata() {
                try {
                    // 1. Try sessionStorage first for 0ms loading
                    try {
                        const raw = sessionStorage.getItem(META_STORAGE_KEY);
                        if (raw) {
                            const parsed = JSON.parse(raw);
                            if (parsed.timestamp && (Date.now() - parsed.timestamp < META_STORAGE_TTL) && parsed.data && parsed.data.academic_years?.length > 0 && parsed.data.institutes?.length > 0) {
                                Object.assign(metaCache, parsed.data);
                                populateFilters();
                                setupInitialDates();
                                onGlobalFilterChange();
                                return;
                            }
                        }
                    } catch(ce) { /* ignore cache read errors */ }

                    // 2. Fetch with exact database column names
                    const [iRes, ayRes, dRes, clRes, seRes, bRes, suRes] = await Promise.all([
                        supabaseClient.from('institutes').select('id, institute_name').is('deleted_at', null),
                        supabaseClient.from('academic_years').select('id, year_name, institute_id, is_current, is_active').is('deleted_at', null),
                        supabaseClient.from('departments').select('id, department_name, institute_id').is('deleted_at', null),
                        supabaseClient.from('classes').select('id, class_name, department_id, institute_id').is('deleted_at', null),
                        supabaseClient.from('semesters').select('id, semester_name, class_id, institute_id').is('deleted_at', null),
                        supabaseClient.from('batches').select('id, batch_name, semester_id, institute_id').is('deleted_at', null),
                        supabaseClient.from('subjects').select('id, subject_name, subject_code, semester_id, institute_id').is('deleted_at', null)
                    ]);

                    let institutesData = iRes.data || [];
                    let departmentsData = dRes.data || [];

                    if (window.currentUserRole !== 'SUPERADMIN') {
                        if (window.currentUserInstitutes && window.currentUserInstitutes.length > 0) {
                            const filteredInst = institutesData.filter(inst => window.currentUserInstitutes.includes(inst.id));
                            if (filteredInst.length > 0) {
                                institutesData = filteredInst;
                            }
                        }

                        if (window.currentUserRole !== 'TRUSTEE' && window.currentUserRole !== 'PRINCIPAL' && window.currentUserRole !== 'ADMIN') {
                            if (window.currentUserDepartments && window.currentUserDepartments.length > 0) {
                                departmentsData = departmentsData.filter(dept => window.currentUserDepartments.includes(dept.id));
                            } else {
                                departmentsData = [];
                            }
                        }
                    }

                    metaCache.institutes = institutesData;
                    metaCache.academic_years = ayRes.data || [];
                    metaCache.departments = departmentsData;
                    metaCache.classes = clRes.data || [];
                    metaCache.semesters = seRes.data || [];
                    metaCache.batches = bRes.data || [];
                    metaCache.subjects = suRes.data || [];

                    // Save to sessionStorage
                    try {
                        sessionStorage.setItem(META_STORAGE_KEY, JSON.stringify({
                            timestamp: Date.now(),
                            data: metaCache
                        }));
                    } catch(se) { /* storage quota or private mode */ }

                    populateFilters();
                    setupInitialDates();
                    onGlobalFilterChange();
                } catch (e) {
                    console.error("Error fetching metadata:", e);
                }
            }

            function setupInitialDates() {
                const todayStr = getTodayStr();
                const daDate = document.getElementById('daily-attendance-date');
                if (daDate) daDate.value = todayStr;
                const dp = document.getElementById('daily-progress-date');
                if (dp) dp.value = todayStr;

                const saFrom = document.getElementById('sa-from-date');
                const saTo = document.getElementById('sa-to-date');
                const urFrom = document.getElementById('ur-from-date');
                const urTo = document.getElementById('ur-to-date');

                if (saFrom) saFrom.value = todayStr;
                if (saTo) saTo.value = todayStr;
                if (urFrom) urFrom.value = todayStr;
                if (urTo) urTo.value = todayStr;
            }


            function filterSelect(id, data, filterKey, filterVal, label = 'name') {
                const el = document.getElementById(id);
                if (!el) return;
                const prevVal = el.value;
                const entity = label.split('_')[0];
                const defaultText = 'Select ' + entity.charAt(0).toUpperCase() + entity.slice(1);
                el.innerHTML = `<option value="">${defaultText}</option>`;
                if (filterKey && filterVal) {
                    data.forEach(item => {
                        if (item[filterKey] === filterVal) {
                            el.innerHTML += `<option value="${item.id}">${item[label]}</option>`;
                        }
                    });
                }
                if (prevVal && el.querySelector(`option[value="${prevVal}"]`)) {
                    el.value = prevVal;
                }
            }

            function cascadeSA() {
                const deptId = document.getElementById('sa-dept').value;
                filterSelect('sa-class', metaCache.classes, 'department_id', deptId || null, 'class_name');
                const classId = document.getElementById('sa-class').value;
                filterSelect('sa-sem', metaCache.semesters, 'class_id', classId || null, 'semester_name');
                const semId = document.getElementById('sa-sem').value;
                filterSelect('sa-batch', metaCache.batches, 'semester_id', semId || null, 'batch_name');
            }

            function cascadeUR() {
                const deptId = document.getElementById('ur-dept').value;
                filterSelect('ur-class', metaCache.classes, 'department_id', deptId || null, 'class_name');
                const classId = document.getElementById('ur-class').value;
                filterSelect('ur-sem', metaCache.semesters, 'class_id', classId || null, 'semester_name');
                const semId = document.getElementById('ur-sem').value;
                filterSelect('ur-batch', metaCache.batches, 'semester_id', semId || null, 'batch_name');
            }

            function cascadeTDU() {
                const deptId = document.getElementById('tdu-dept').value;
                filterSelect('tdu-class', metaCache.classes, 'department_id', deptId || null, 'class_name');
                const classId = document.getElementById('tdu-class').value;
                filterSelect('tdu-sem', metaCache.semesters, 'class_id', classId || null, 'semester_name');
                const semId = document.getElementById('tdu-sem').value;
                filterSelect('tdu-batch', metaCache.batches, 'semester_id', semId || null, 'batch_name');
            }

            function cascadeAS() {
                const deptId = document.getElementById('as-dept').value;
                filterSelect('as-class', metaCache.classes, 'department_id', deptId || null, 'class_name');
                const classId = document.getElementById('as-class').value;
                filterSelect('as-sem', metaCache.semesters, 'class_id', classId || null, 'semester_name');
                const semId = document.getElementById('as-sem').value;
                filterSelect('as-batch', metaCache.batches, 'semester_id', semId || null, 'batch_name');
            }

            function populateFilters() {
                fill('global-institute', metaCache.institutes, 'institute_name');
                const instEl = document.getElementById('global-institute');
                if (instEl && metaCache.institutes.length > 0) {
                    const preferred = (window.currentUserInstitutes && window.currentUserInstitutes.find(id => metaCache.institutes.some(i => i.id === id))) 
                        || metaCache.institutes[0].id;
                    instEl.value = preferred;
                }
                filterAcademicYears();
                populateDepartments();
                setupCascadeListeners();
                cascadeSA(); cascadeUR(); cascadeAS(); cascadeTDU(); cascadeMMR(); cascadeSMR();
            }

            function populateDepartments() {
                const instId = document.getElementById('global-institute').value;
                const depts = instId ? metaCache.departments.filter(d => d.institute_id === instId) : metaCache.departments;
                fill('sa-dept', depts, 'department_name');
                fill('ur-dept', depts, 'department_name');
                fill('as-dept', depts, 'department_name');
                fill('tdu-dept', depts, 'department_name');
                fill('lh-dept', depts, 'department_name');
                fill('tr-dept', depts, 'department_name');
                fill('lh2-dept', depts, 'department_name');
                fill('mmr-dept', depts, 'department_name');
                fill('smr-dept', depts, 'department_name');

                // Auto-select the first department if available so cascades trigger
                if (depts.length > 0) {
                    const singleId = depts[0].id;
                    if (document.getElementById('sa-dept')) document.getElementById('sa-dept').value = singleId;
                    if (document.getElementById('ur-dept')) document.getElementById('ur-dept').value = singleId;
                    if (document.getElementById('as-dept')) document.getElementById('as-dept').value = singleId;
                    if (document.getElementById('tdu-dept')) document.getElementById('tdu-dept').value = singleId;
                    if (document.getElementById('lh-dept')) document.getElementById('lh-dept').value = singleId;
                    if (document.getElementById('at-dept')) document.getElementById('at-dept').value = singleId;
                    if (document.getElementById('mmr-dept')) document.getElementById('mmr-dept').value = singleId;
                    if (document.getElementById('smr-dept')) document.getElementById('smr-dept').value = singleId;
                    
                    const trDept = document.getElementById('tr-dept');
                    if (trDept) {
                        trDept.value = singleId;
                        if (trDept.onchange) trDept.onchange();
                    }
                    
                    const lh2Dept = document.getElementById('lh2-dept');
                    if (lh2Dept) {
                        lh2Dept.value = singleId;
                        if (lh2Dept.onchange) lh2Dept.onchange();
                    }

                    // Trigger cascade for core reports to populate class/sem/batch dropdowns automatically
                    cascadeSA();
                    cascadeUR();
                    cascadeAS();
                    cascadeTDU();
                    cascadeMMR();
                    cascadeSMR();
                }
            }

            function fill(id, data, label = 'name') {
                const el = document.getElementById(id);
                if (el) {
                    const entity = label.split('_')[0];
                    const defaultText = 'Select ' + entity.charAt(0).toUpperCase() + entity.slice(1);
                    el.innerHTML = `<option value="">${defaultText}</option>`;
                    data.forEach(item => {
                        el.innerHTML += `<option value="${item.id}">${item[label]}</option>`;
                    });
                }
            }

            function setupCascadeListeners() {
                document.getElementById('sa-dept')?.addEventListener('change', cascadeSA);
                document.getElementById('sa-class')?.addEventListener('change', cascadeSA);
                document.getElementById('sa-sem')?.addEventListener('change', cascadeSA);

                document.getElementById('ur-dept')?.addEventListener('change', cascadeUR);
                document.getElementById('ur-class')?.addEventListener('change', cascadeUR);
                document.getElementById('ur-sem')?.addEventListener('change', cascadeUR);

                document.getElementById('as-dept')?.addEventListener('change', cascadeAS);
                document.getElementById('as-class')?.addEventListener('change', cascadeAS);
                document.getElementById('as-sem')?.addEventListener('change', cascadeAS);

                document.getElementById('tdu-dept')?.addEventListener('change', cascadeTDU);
                document.getElementById('tdu-class')?.addEventListener('change', cascadeTDU);
                document.getElementById('tdu-sem')?.addEventListener('change', cascadeTDU);
                
                document.getElementById('mmr-dept')?.addEventListener('change', cascadeMMR);
                document.getElementById('mmr-class')?.addEventListener('change', cascadeMMR);
                document.getElementById('mmr-sem')?.addEventListener('change', cascadeMMR);

                document.getElementById('smr-dept')?.addEventListener('change', cascadeSMR);
                document.getElementById('smr-class')?.addEventListener('change', cascadeSMR);
                document.getElementById('smr-sem')?.addEventListener('change', cascadeSMR);
            }
            
            function cascadeMMR() {
                const deptId = document.getElementById('mmr-dept')?.value;
                filterSelect('mmr-class', metaCache.classes, 'department_id', deptId || null, 'class_name');
                const classId = document.getElementById('mmr-class')?.value;

                // Semester dropdown for Master Marks Report (Entire Semester Data)
                const semEl = document.getElementById('mmr-sem');
                if (semEl) {
                    const prevSem = semEl.value;
                    const semList = classId ? metaCache.semesters.filter(s => s.class_id === classId) : metaCache.semesters;
                    semEl.innerHTML = '<option value="">All Semesters</option>';
                    semList.forEach(s => {
                        semEl.innerHTML += `<option value="${s.id}">${s.semester_name}</option>`;
                    });
                    if (prevSem && semEl.querySelector(`option[value="${prevSem}"]`)) {
                        semEl.value = prevSem;
                    }
                }

                // Batch dropdown for Master Marks Report
                const semId = document.getElementById('mmr-sem')?.value;
                const batchEl = document.getElementById('mmr-batch');
                if (batchEl) {
                    const prevBatch = batchEl.value;
                    let batchList = metaCache.batches;
                    if (semId) {
                        batchList = batchList.filter(b => b.semester_id === semId);
                    } else if (classId) {
                        const semIds = metaCache.semesters.filter(s => s.class_id === classId).map(s => s.id);
                        batchList = batchList.filter(b => semIds.includes(b.semester_id));
                    }
                    batchEl.innerHTML = '<option value="">All Batches</option>';
                    batchList.forEach(b => {
                        batchEl.innerHTML += `<option value="${b.id}">${b.batch_name}</option>`;
                    });
                    if (prevBatch && batchEl.querySelector(`option[value="${prevBatch}"]`)) {
                        batchEl.value = prevBatch;
                    }
                }
                
                const ayEl = document.getElementById('mmr-year');
                if (ayEl) {
                    const instId = document.getElementById('global-institute')?.value;
                    const filtered = instId ? metaCache.academic_years.filter(y => y.institute_id === instId) : metaCache.academic_years;
                    ayEl.innerHTML = '<option value="">Select Year</option>';
                    filtered.forEach(y => { ayEl.innerHTML += `<option value="${y.id}">${y.year_name}</option>`; });
                    
                    const current = filtered.find(y => y.is_current);
                    if (current) ayEl.value = current.id;
                    else if (filtered.length > 0) ayEl.value = filtered[0].id;
                }
            }

            function cascadeSMR() {
                const deptId = document.getElementById('smr-dept')?.value;
                filterSelect('smr-class', metaCache.classes, 'department_id', deptId || null, 'class_name');
                const classId = document.getElementById('smr-class')?.value;
                
                // Semester dropdown with optional "All Semesters"
                const semEl = document.getElementById('smr-sem');
                if (semEl) {
                    const prevSem = semEl.value;
                    const semList = classId ? metaCache.semesters.filter(s => s.class_id === classId) : metaCache.semesters;
                    semEl.innerHTML = '<option value="">All Semesters</option>';
                    semList.forEach(s => {
                        semEl.innerHTML += `<option value="${s.id}">${s.semester_name}</option>`;
                    });
                    if (prevSem && semEl.querySelector(`option[value="${prevSem}"]`)) {
                        semEl.value = prevSem;
                    }
                }

                // Batch dropdown with "All Batches"
                const semId = document.getElementById('smr-sem')?.value;
                const batchEl = document.getElementById('smr-batch');
                if (batchEl) {
                    const prevBatch = batchEl.value;
                    let batchList = metaCache.batches;
                    if (semId) {
                        batchList = batchList.filter(b => b.semester_id === semId);
                    } else if (classId) {
                        const semIds = metaCache.semesters.filter(s => s.class_id === classId).map(s => s.id);
                        batchList = batchList.filter(b => semIds.includes(b.semester_id));
                    }
                    batchEl.innerHTML = '<option value="">All Batches</option>';
                    batchList.forEach(b => {
                        batchEl.innerHTML += `<option value="${b.id}">${b.batch_name}</option>`;
                    });
                    if (prevBatch && batchEl.querySelector(`option[value="${prevBatch}"]`)) {
                        batchEl.value = prevBatch;
                    }
                }

                // Academic Year sync
                const ayEl = document.getElementById('smr-year');
                if (ayEl) {
                    const instId = document.getElementById('global-institute')?.value;
                    const filtered = instId ? metaCache.academic_years.filter(y => y.institute_id === instId) : metaCache.academic_years;
                    const prevYear = ayEl.value;
                    ayEl.innerHTML = '<option value="">Select Year</option>';
                    filtered.forEach(y => { ayEl.innerHTML += `<option value="${y.id}">${y.year_name}</option>`; });
                    
                    const globalAy = document.getElementById('global-academic-year')?.value;
                    if (prevYear && ayEl.querySelector(`option[value="${prevYear}"]`)) {
                        ayEl.value = prevYear;
                    } else if (globalAy && ayEl.querySelector(`option[value="${globalAy}"]`)) {
                        ayEl.value = globalAy;
                    } else {
                        const current = filtered.find(y => y.is_current);
                        if (current) ayEl.value = current.id;
                        else if (filtered.length > 0) ayEl.value = filtered[0].id;
                    }
                }
            }

            function filterAcademicYears() {
                const instId = document.getElementById('global-institute')?.value;
                const ayEl = document.getElementById('global-academic-year');
                if (!ayEl) return;

                const prevAy = ayEl.value;
                const filtered = instId 
                    ? metaCache.academic_years.filter(y => String(y.institute_id) === String(instId)) 
                    : metaCache.academic_years;

                ayEl.innerHTML = '<option value="">Select Year</option>';
                filtered.forEach(y => {
                    const label = y.year_name || y.academic_year_name || 'Academic Year';
                    ayEl.innerHTML += `<option value="${y.id}">${label}</option>`;
                });

                // If previous year belongs to the selected institute, keep it
                if (prevAy && filtered.some(y => String(y.id) === String(prevAy))) {
                    ayEl.value = prevAy;
                    return;
                }

                // Auto-select: 1st preference is_current, 2nd matched current calendar year, 3rd first available
                const current = filtered.find(y => y.is_current);
                if (current) {
                    ayEl.value = current.id;
                } else {
                    const currentYearStr = String(new Date().getFullYear());
                    const matched = filtered.find(y => (y.year_name || '').includes(currentYearStr));
                    if (matched) ayEl.value = matched.id;
                    else if (filtered.length > 0) ayEl.value = filtered[0].id;
                }
            }

            function onGlobalFilterChange() {
                filterAcademicYears();
                populateDepartments();
                cascadeSA();
                cascadeUR();
                cascadeAS();
                cascadeTDU();
                cascadeMMR();
                cascadeSMR();
                loadDashboard();
                loadTodayStats();
                loadTodayProgress();
            }

            function getTodayStr() {
                const d = new Date();
                let month = '' + (d.getMonth() + 1), day = '' + d.getDate(), year = d.getFullYear();
                if (month.length < 2) month = '0' + month;
                if (day.length < 2) day = '0' + day;
                return [year, month, day].join('-');
            }

            window.showToast = function(msg, type = 'success') {
                let toastContainer = document.getElementById('toast-container');
                if (!toastContainer) {
                    toastContainer = document.createElement('div');
                    toastContainer.id = 'toast-container';
                    toastContainer.style.cssText = 'position:fixed; bottom:20px; right:20px; z-index:9999; display:flex; flex-direction:column; gap:10px; pointer-events:none;';
                    document.body.appendChild(toastContainer);
                }
                const toast = document.createElement('div');
                toast.style.cssText = `background: ${type === 'danger' || type === 'error' ? '#ef4444' : '#10b981'}; color: white; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); opacity: 0; transform: translateY(20px); transition: all 0.3s ease;`;
                toast.innerText = msg;
                toastContainer.appendChild(toast);
                
                requestAnimationFrame(() => {
                    toast.style.opacity = '1';
                    toast.style.transform = 'translateY(0)';
                });
                
                setTimeout(() => {
                    toast.style.opacity = '0';
                    toast.style.transform = 'translateY(-20px)';
                    setTimeout(() => toast.remove(), 300);
                }, 3000);
            };

            
            window.setLH2DateRange = function(type) { setDateRangeFilters('lh2', type); };
            window.setTRDateRange = function(type) { setDateRangeFilters('tr', type); };

            function setDateRangeFilters(prefix, type) {
                const end = new Date();
                const start = new Date();
                if (type === 'week') start.setDate(end.getDate() - 7);
                else if (type === 'month') start.setMonth(end.getMonth() - 1);
                else if (type === 'semester') start.setMonth(end.getMonth() - 4); // roughly 4 months
                
                document.getElementById(prefix + '-start-date').value = start.toISOString().split('T')[0];
                document.getElementById(prefix + '-end-date').value = end.toISOString().split('T')[0];
                
                // Trigger auto-load if teacher is selected
                if (document.getElementById(prefix + '-teacher').value) {
                    if (prefix === 'lh2') window.loadLH2Report();
                    if (prefix === 'tr') window.loadTeachersReport();
                }
            }

            function initDateFilters() {
                const end = new Date();
                const start = new Date();
                start.setMonth(end.getMonth() - 1);
                const startStr = start.toISOString().split('T')[0];
                const endStr = end.toISOString().split('T')[0];
                
                ['lh2', 'tr'].forEach(prefix => {
                    const elStart = document.getElementById(prefix + '-start-date');
                    const elEnd = document.getElementById(prefix + '-end-date');
                    if (elStart) elStart.value = startStr;
                    if (elEnd) elEnd.value = endStr;
                });
            }
            
            // Run init immediately if DOM is ready, or wait for it
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', initDateFilters);
            } else {
                initDateFilters();
            }


            window.exportToExcel = function(tableSelector, filename, format = 'xlsx') {
                const table = document.querySelector(tableSelector);
                if (!table) { showToast('Table not found', 'danger'); return; }
                try {
                    const wb = XLSX.utils.table_to_book(table, { sheet: 'Report', raw: true });
                    if (format === 'csv') {
                        const exportName = (filename || 'Report') + '_' + getTodayStr() + '.csv';
                        XLSX.writeFile(wb, exportName, { bookType: 'csv' });
                        showToast('CSV exported: ' + exportName);
                    } else {
                        const exportName = (filename || 'Report') + '_' + getTodayStr() + '.xlsx';
                        XLSX.writeFile(wb, exportName);
                        showToast('Excel exported: ' + exportName);
                    }
                } catch (e) {
                    console.error('Export error:', e);
                    showToast('Export failed. Please try again.', 'danger');
                }
            };

            function escapeSyllabusHtml(str) {
                if (!str) return '';
                return String(str)
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;')
                    .replace(/'/g, '&#39;');
            }

            function parseSyllabusTopicsAndNote(noteStr, availableUnitTopics = [], rawTopicsCovered = null) {
                let topics = [];
                let remarks = '';

                // 0. High priority: Check direct JSONB column topics_covered
                if (rawTopicsCovered) {
                    let parsedArr = rawTopicsCovered;
                    if (typeof parsedArr === 'string') {
                        try { parsedArr = JSON.parse(parsedArr); } catch(e) {}
                    }
                    if (Array.isArray(parsedArr) && parsedArr.length > 0) {
                        topics = parsedArr.map(t => {
                            const no = String(t.no || t.topic_no || '').trim();
                            let title = String(t.title || t.topic_title || '').trim();
                            if (!title && availableUnitTopics.length > 0) {
                                const found = availableUnitTopics.find(at => String(at.topic_no).trim() === no);
                                if (found) title = found.topic_title;
                            }
                            return { no, title };
                        });
                    }
                }

                if (!noteStr) return { topics, remarks };

                const cleanStr = String(noteStr).trim();

                // If topics were loaded from topics_covered JSONB, only extract remarks from noteStr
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
                // 1. Structured format: "Topics Covered (4): [1.1] Intro, [1.2] Arch | Remarks: Note"
                if (/Topics Covered/i.test(cleanStr)) {
                    const parts = cleanStr.split(/\s*\|\s*Remarks:\s*/i);
                    const topicsPart = parts[0];
                    if (parts.length > 1) remarks = parts[1].trim();

                    const regex = /\[([^\]]+)\]\s*([^,\]|]+(?:\([^)]*\))?[^,\]|]*)/g;
                    let match;
                    while ((match = regex.exec(topicsPart)) !== null) {
                        const no = match[1].trim();
                        let title = match[2].trim().replace(/^[:-]\s*/, '');
                        if (!title && availableUnitTopics.length > 0) {
                            const found = availableUnitTopics.find(t => String(t.topic_no).trim() === no);
                            if (found) title = found.topic_title;
                        }
                        topics.push({ no, title });
                    }
                }
                // 2. Bracketed topic numbers: "Covered 4 of 6 topics [1.1, 1.2, 1.3, 1.4] (67%)"
                else if (cleanStr.includes('[') && cleanStr.includes(']')) {
                    const bracketMatch = cleanStr.match(/\[(.*?)\]/);
                    if (bracketMatch && bracketMatch[1] && bracketMatch[1].trim().toLowerCase() !== 'none') {
                        const nos = bracketMatch[1].split(',').map(s => s.trim()).filter(Boolean);
                        nos.forEach(no => {
                            const found = availableUnitTopics.find(t => String(t.topic_no).trim() === no);
                            topics.push({
                                no: no,
                                title: found ? found.topic_title : ''
                            });
                        });
                    }
                    const cleaned = cleanStr.replace(/Covered \d+ of \d+ topics \[.*?\] \(\d+%\)/i, '').trim();
                    if (cleaned) remarks = cleaned;
                } else {
                    remarks = cleanStr;
                }

                return { topics, remarks };
            }

            window.exportSyllabusProgress = function() {
                if (!window.lastSyllabusProgressList) {
                    showToast('No syllabus data to export.', 'danger');
                    return;
                }
                const data = window.lastSyllabusProgressList;
                const unitTopicsMap = window.lastSyllabusUnitTopicsMap || {};
                const exportData = [];
                
                data.forEach(p => {
                    const asgn = Array.isArray(p.assignment) ? p.assignment[0] : (p.assignment || {});
                    if (window.currentUserRole === 'HOD' && (!window.currentUserDepartments || !window.currentUserDepartments.some(id => String(id) === String(asgn.department_id)))) return;
                    
                    const dept = metaCache.departments.find(d => d.id === asgn.department_id);
                    const batch = metaCache.batches.find(b => b.id === asgn.batch_id);
                    const classObj = metaCache.classes.find(c => c.id === (batch ? batch.class_id : null));
                    const semObj = metaCache.semesters.find(s => s.id === (batch ? batch.semester_id : null));
                    const subj = metaCache.subjects.find(s => s.id === asgn.subject_id);
                    const prof = Array.isArray(asgn.profiles) ? asgn.profiles[0] : asgn.profiles;
                    const unitObj = Array.isArray(p.unit) ? p.unit[0] : (p.unit || {});
                    
                    const d = new Date(p.created_at);
                    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
                    
                    const availableTopics = unitTopicsMap[p.unit_id] || [];
                    const parsed = parseSyllabusTopicsAndNote(p.note, availableTopics, p.topics_covered);
                    const topicsText = parsed.topics.length > 0 
                        ? parsed.topics.map(t => `${t.no}${t.title ? ': ' + t.title : ''}`).join('; ')
                        : (p.note || 'Progress Logged');

                    exportData.push({
                        'Time': timeStr,
                        'Department': dept ? dept.department_name : 'Unknown',
                        'Class': classObj ? classObj.class_name : 'Unknown',
                        'Semester': semObj ? semObj.semester_name : 'Unknown',
                        'Div / Batch': batch ? batch.batch_name : 'Unknown',
                        'Subject': subj ? subj.subject_name : 'Unknown',
                        'Faculty': prof?.full_name || 'Teacher',
                        'Unit': unitObj.unit_name || 'Unknown',
                        'Topics Covered': topicsText,
                        'Teacher Remarks': parsed.remarks || '',
                        'Previous %': p.previous_percent + '%',
                        'Added %': p.added_percent + '%',
                        'Total Completed %': Math.min(100, p.previous_percent + p.added_percent) + '%',
                        'Remaining %': Math.max(0, 100 - (p.previous_percent + p.added_percent)) + '%'
                    });
                });

                if (exportData.length === 0) {
                    showToast('No updates to export.', 'danger');
                    return;
                }

                try {
                    const ws = XLSX.utils.json_to_sheet(exportData);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, "Syllabus Progress");
                    const exportName = 'Syllabus_Progress_' + document.getElementById('daily-progress-date').value + '.xlsx';
                    XLSX.writeFile(wb, exportName);
                    showToast('Excel exported: ' + exportName);
                } catch(e) {
                    console.error(e);
                    showToast('Export failed. Please try again.', 'danger');
                }
            };

            window.exportDailyAttendance = function() {
                if (!window.lastDailyAttendanceData) {
                    showToast('No attendance data to export.', 'danger');
                    return;
                }
                const exportData = [];
                const sortedDepartments = Object.values(window.lastDailyAttendanceData).sort((a, b) => a.name.localeCompare(b.name));
                
                sortedDepartments.forEach(d => {
                    const sortedClasses = Object.values(d.classes).sort((a, b) => a.name.localeCompare(b.name));
                    sortedClasses.forEach(c => {
                        c.rows.forEach(r => {
                            const rTotal = r.P + r.A;
                            const rPct = rTotal > 0 ? Math.round((r.P / rTotal) * 100) : 0;
                            exportData.push({
                                'Department': d.name,
                                'Class': c.name,
                                'Faculty': r.teacher,
                                'Subject': r.subject,
                                'Batch': r.batch,
                                'Time': r.time,
                                'Present': r.P,
                                'Absent': r.A,
                                'Attendance %': rPct + '%'
                            });
                        });
                    });
                });

                if (exportData.length === 0) {
                    showToast('No updates to export.', 'danger');
                    return;
                }

                try {
                    const ws = XLSX.utils.json_to_sheet(exportData);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, "Daily Attendance");
                    const exportName = 'Daily_Attendance_' + document.getElementById('daily-attendance-date').value + '.xlsx';
                    XLSX.writeFile(wb, exportName);
                    showToast('Excel exported: ' + exportName);
                } catch(e) {
                    console.error(e);
                    showToast('Export failed. Please try again.', 'danger');
                }
            };

            // --- 2. TODAY'S ATTENDANCE STATS ---

            async function loadTodayStats() {
                const today = document.getElementById('daily-attendance-date').value || getTodayStr();
                const instId = document.getElementById('global-institute').value;
                const yearId = document.getElementById('global-academic-year').value;

                if (!instId || !yearId) return;

                try {
                    document.getElementById('dept-attendance-list').innerHTML = `
                        <div style="display: flex; flex-direction: column; gap: 16px;">
                            ${[1,2,3].map(() => `
                                <div class="skeleton" style="height: 180px; border-radius: 20px;"></div>
                            `).join('')}
                        </div>`;

                    const { data: stats, error } = await supabaseClient.rpc('get_daily_attendance_detailed', {
                        p_institute_id: instId,
                        p_academic_year_id: yearId,
                        p_date: today
                    });

                    if (error) {
                        console.error("RPC Error:", error);
                        document.getElementById('dept-attendance-list').innerHTML = `
                            <div style="text-align:center; padding:60px 20px; background: var(--surface-color); border-radius: 20px; border: 1px solid var(--border-light);">
                                <div style="width:64px; height:64px; border-radius:16px; background:var(--danger-bg); color:var(--danger-color); display:inline-flex; align-items:center; justify-content:center; margin-bottom:16px;">
                                    <i data-lucide="alert-triangle" size="28"></i>
                                </div>
                                <h3 style="font-size:1.05rem; color:var(--text-main); margin-bottom:6px;">Failed to Load Data</h3>
                                <p style="color:var(--text-muted); font-size:0.875rem;">Ensure the SQL RPC is created in Supabase.</p>
                            </div>`;
                        lucide.createIcons({root: document.getElementById('dept-attendance-list')});
                        return;
                    }

                    if (!stats || stats.length === 0) {
                        document.getElementById('dept-attendance-list').innerHTML = `
                            <div style="text-align:center; padding:80px 20px; background: var(--surface-color); border-radius: 20px; border: 1px solid var(--border-light);">
                                <div style="width:80px; height:80px; border-radius:20px; background:var(--primary-gradient-soft); color:var(--primary-color); display:inline-flex; align-items:center; justify-content:center; margin-bottom:20px;">
                                    <i data-lucide="calendar-x" size="36"></i>
                                </div>
                                <h3 style="font-size:1.15rem; color:var(--text-main); margin-bottom:8px; font-family:'Outfit',sans-serif;">No Attendance Logged</h3>
                                <p style="color:var(--text-muted); font-size:0.9rem; max-width:360px; margin:0 auto;">No attendance sessions have been recorded for ${new Date(today + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.</p>
                            </div>`;
                        lucide.createIcons({root: document.getElementById('dept-attendance-list')});
                        return;
                    }

                    // Group by Department -> Class
                    const grouped = {};
                    let totalP = 0, totalA = 0, totalSessions = 0;

                    stats.forEach(row => {
                        if (window.currentUserRole === 'HOD' && (!window.currentUserDepartments || !window.currentUserDepartments.some(id => String(id) === String(row.department_id)))) {
                            return;
                        }

                        const rowP = parseInt(row.total_present, 10) || 0;
                        const rowA = parseInt(row.total_absent, 10) || 0;

                        totalP += rowP;
                        totalA += rowA;
                        totalSessions++;

                        if (!grouped[row.department_id]) {
                            const dObj = metaCache.departments.find(d => d.id === row.department_id);
                            grouped[row.department_id] = {
                                name: dObj ? dObj.department_name : 'Unknown Department',
                                P: 0, A: 0, classes: {}
                            };
                        }

                        const dGroup = grouped[row.department_id];
                        dGroup.P += rowP;
                        dGroup.A += rowA;

                        const classId = row.class_id || 'unassigned';
                        if (!dGroup.classes[classId]) {
                            const cObj = metaCache.classes.find(c => c.id === classId);
                            dGroup.classes[classId] = {
                                name: cObj ? cObj.class_name : 'Unknown Class',
                                P: 0, A: 0, rows: []
                            };
                        }

                        const cGroup = dGroup.classes[classId];
                        cGroup.P += rowP;
                        cGroup.A += rowA;

                        const sObj = metaCache.subjects.find(s => s.id === row.subject_id);
                        const bObj = metaCache.batches.find(b => b.id === row.batch_id);

                        cGroup.rows.push({
                            teacher: row.teacher_name || 'Unknown Teacher',
                            subject: sObj ? sObj.subject_name : 'Unknown Subject',
                            batch: bObj ? bObj.batch_name : '-',
                            time: (row.start_time && row.end_time) ? `${formatTime12(row.start_time)} - ${formatTime12(row.end_time)}` : '-',
                            P: rowP,
                            A: rowA
                        });
                    });

                    window.lastDailyAttendanceData = grouped;
                    window.renderDailyAttendance();

                } catch (e) {
                    console.error("Error loading today stats", e);
                    document.getElementById('dept-attendance-list').innerHTML = `
                        <div style="text-align:center; padding:60px 20px; background:var(--surface-color); border-radius:20px; border:1px solid var(--border-light);">
                            <div style="width:64px; height:64px; border-radius:16px; background:var(--danger-bg); color:var(--danger-color); display:inline-flex; align-items:center; justify-content:center; margin-bottom:16px;">
                                <i data-lucide="alert-octagon" size="28"></i>
                            </div>
                            <h3 style="font-size:1.05rem; color:var(--text-main); margin-bottom:6px;">Something Went Wrong</h3>
                            <p style="font-size:0.85rem; color:var(--text-muted); margin:0;">Failed to load daily attendance data. Please try refreshing.</p>
                        </div>
                    `;
                    lucide.createIcons();
                }
            }

            let dailyAttendanceSortMode = 'az';

            window.toggleDailyAttendanceSort = function() {
                dailyAttendanceSortMode = dailyAttendanceSortMode === 'az' ? 'lowest' : 'az';
                const btn = document.getElementById('da-sort-btn');
                if (btn) {
                    btn.innerHTML = dailyAttendanceSortMode === 'az' 
                        ? `<i class="fa-solid fa-arrow-down-a-z" style="margin-right:4px;"></i> Sort: A-Z`
                        : `<i class="fa-solid fa-arrow-down-9-1" style="margin-right:4px;"></i> Sort: Lowest %`;
                }
                window.renderDailyAttendance();
            };

            window.renderDailyAttendance = function() {
                if (!window.lastDailyAttendanceData) return;
                
                const grouped = window.lastDailyAttendanceData;
                const searchQuery = (document.getElementById('da-search')?.value || '').toLowerCase();
                const today = document.getElementById('daily-attendance-date')?.value || getTodayStr();

                let totalP = 0, totalA = 0;
                let allLectures = [];
                const filteredGrouped = {};

                Object.values(grouped).forEach(d => {
                    const filteredClasses = {};
                    let dP = 0, dA = 0;

                    Object.values(d.classes).forEach(c => {
                        const filteredRows = c.rows.filter(r => {
                            if (!searchQuery) return true;
                            return r.teacher.toLowerCase().includes(searchQuery) || 
                                   r.subject.toLowerCase().includes(searchQuery) ||
                                   c.name.toLowerCase().includes(searchQuery);
                        });

                        if (filteredRows.length > 0) {
                            let cP = 0, cA = 0;
                            filteredRows.forEach(r => {
                                cP += r.P; cA += r.A;
                                const rTotal = r.P + r.A;
                                const rPct = rTotal > 0 ? Math.round((r.P / rTotal) * 100) : 0;
                                allLectures.push({ ...r, pct: rPct, className: c.name, deptName: d.name });
                            });
                            filteredClasses[c.name] = { ...c, rows: filteredRows, P: cP, A: cA, name: c.name };
                            dP += cP; dA += cA;
                        }
                    });

                    if (Object.keys(filteredClasses).length > 0) {
                        filteredGrouped[d.name] = { ...d, classes: filteredClasses, P: dP, A: dA, name: d.name };
                        totalP += dP; totalA += dA;
                    }
                });

                const totalCount = totalP + totalA;
                const attPct = totalCount > 0 ? Math.round((totalP / totalCount) * 100) : 0;
                const attColor = attPct >= 85 ? '#10b981' : attPct >= 70 ? '#f59e0b' : '#ef4444';

                allLectures.sort((a, b) => a.pct - b.pct);
                const criticalLectures = allLectures.filter(l => l.pct < 70).slice(0, 3);
                
                let criticalHtml = '';
                if (criticalLectures.length > 0 && !searchQuery) {
                    criticalHtml = `
                        <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:16px; padding:20px 24px; margin-bottom:28px;">
                            <div style="display:flex; align-items:center; gap:10px; margin-bottom:16px;">
                                <div style="width:32px; height:32px; border-radius:8px; background:#fee2e2; color:#ef4444; display:flex; align-items:center; justify-content:center;">
                                    <i data-lucide="alert-triangle" size="18"></i>
                                </div>
                                <div>
                                    <h3 style="margin:0; font-size:14px; font-weight:800; color:#991b1b; font-family:'Outfit',sans-serif;">Critical Alerts</h3>
                                    <div style="font-size:11px; color:#b91c1c; font-weight:600;">Lectures with lowest attendance today</div>
                                </div>
                            </div>
                            <div style="display:flex; flex-wrap:wrap; gap:16px;">
                                ${criticalLectures.map(l => `
                                    <div style="flex:1; min-width:200px; background:#fff; border:1px solid #fecaca; border-radius:12px; padding:12px 16px;">
                                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                                            <span style="font-size:11px; font-weight:700; color:#7f1d1d; text-transform:uppercase;">${l.className}</span>
                                            <span style="font-size:14px; font-weight:800; color:#ef4444; font-family:'Outfit',sans-serif;">${l.pct}%</span>
                                        </div>
                                        <div style="font-size:13px; font-weight:700; color:var(--text-main); margin-bottom:4px; line-height: 1.2;">${l.teacher}</div>
                                        <div style="font-size:11px; font-weight:600; color:var(--text-muted);"><i data-lucide="book" size="10"></i> ${l.subject}</div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    `;
                }

                let deptHtml = '';

                if (totalCount > 0 || searchQuery) {
                    deptHtml += `
                        <div style="background: var(--surface-color); border: 1px solid var(--border-light); border-radius: 20px; padding: 28px 32px; margin-bottom: 28px; box-shadow: var(--shadow-sm); position: relative; overflow: hidden;">
                            <div style="position:absolute; top:0; left:0; right:0; height:3px; background: linear-gradient(90deg, ${attColor}, ${attPct >= 70 ? '#34d399' : '#fbbf24'});"></div>
                            <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 20px;">
                                <div style="display: flex; align-items: center; gap: 18px;">
                                    <div style="width: 56px; height: 56px; border-radius: 16px; background: ${attColor}12; color: ${attColor}; display: flex; align-items: center; justify-content: center;">
                                        <i data-lucide="calendar-check" size="26"></i>
                                    </div>
                                    <div>
                                        <div style="font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); margin-bottom: 2px;">Daily Attendance Summary</div>
                                        <div style="font-size: 1.3rem; font-weight: 800; color: var(--text-main); font-family: 'Outfit', sans-serif; letter-spacing: -0.02em;">
                                            ${new Date(today + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                                        </div>
                                    </div>
                                </div>
                                <div style="display: flex; gap: 24px; flex-wrap: wrap;">
                                    <div style="text-align: center;">
                                        <div style="font-size: 1.6rem; font-weight: 800; color: var(--text-main); font-family: 'Outfit', sans-serif; line-height: 1;">${totalCount.toLocaleString()}</div>
                                        <div style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted); margin-top: 4px;">Total Sessions</div>
                                    </div>
                                    <div style="width:1px; background:var(--border-color); align-self: stretch;"></div>
                                    <div style="text-align: center;">
                                        <div style="font-size: 1.6rem; font-weight: 800; color: var(--success-color); font-family: 'Outfit', sans-serif; line-height: 1;">${totalP.toLocaleString()}</div>
                                        <div style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted); margin-top: 4px;">Present</div>
                                    </div>
                                    <div style="width:1px; background:var(--border-color); align-self: stretch;"></div>
                                    <div style="text-align: center;">
                                        <div style="font-size: 1.6rem; font-weight: 800; color: var(--danger-color); font-family: 'Outfit', sans-serif; line-height: 1;">${totalA.toLocaleString()}</div>
                                        <div style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted); margin-top: 4px;">Absent</div>
                                    </div>
                                    <div style="width:1px; background:var(--border-color); align-self: stretch;"></div>
                                    <div style="text-align: center; min-width: 80px;">
                                        <div style="font-size: 1.6rem; font-weight: 800; color: ${attColor}; font-family: 'Outfit', sans-serif; line-height: 1;">${attPct}%</div>
                                        <div style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted); margin-top: 4px;">Attendance</div>
                                    </div>
                                </div>
                            </div>
                            <!-- Progress Bar -->
                            <div style="margin-top: 20px; background: #f1f5f9; border-radius: 8px; height: 8px; overflow: hidden;">
                                <div style="height: 100%; width: ${attPct}%; background: linear-gradient(90deg, ${attColor}, ${attPct >= 70 ? '#34d399' : '#fbbf24'}); border-radius: 8px; transition: width 0.8s cubic-bezier(0.16, 1, 0.3, 1);"></div>
                            </div>
                        </div>
                    `;
                }

                deptHtml += criticalHtml;

                let sortedDepartments = Object.values(filteredGrouped);
                
                if (dailyAttendanceSortMode === 'lowest') {
                    sortedDepartments.sort((a, b) => {
                        const aPct = (a.P + a.A) > 0 ? (a.P / (a.P + a.A)) : 1;
                        const bPct = (b.P + b.A) > 0 ? (b.P / (b.P + b.A)) : 1;
                        return aPct - bPct;
                    });
                } else {
                    sortedDepartments.sort((a, b) => a.name.localeCompare(b.name));
                }

                if (sortedDepartments.length === 0) {
                    deptHtml += `
                        <div style="text-align:center; padding:60px 20px; background:var(--surface-color); border-radius:20px; border:1px dashed var(--border-color);">
                            <div style="width:64px; height:64px; border-radius:16px; background:var(--surface-color); color:var(--text-muted); display:inline-flex; align-items:center; justify-content:center; margin-bottom:16px;">
                                <i data-lucide="search-x" size="28"></i>
                            </div>
                            <h3 style="font-size:1.05rem; color:var(--text-main); margin-bottom:6px;">No Records Found</h3>
                            <p style="font-size:0.85rem; color:var(--text-muted); margin:0;">Adjust your search or select a different date.</p>
                        </div>
                    `;
                }

                sortedDepartments.forEach(d => {
                    let classHtml = '';
                    let sortedClasses = Object.values(d.classes);
                    
                    if (dailyAttendanceSortMode === 'lowest') {
                        sortedClasses.sort((a, b) => {
                            const aPct = (a.P + a.A) > 0 ? (a.P / (a.P + a.A)) : 1;
                            const bPct = (b.P + b.A) > 0 ? (b.P / (b.P + b.A)) : 1;
                            return aPct - bPct;
                        });
                    } else {
                        sortedClasses.sort((a, b) => a.name.localeCompare(b.name));
                    }

                    const dTotal = d.P + d.A;
                    const dPct = dTotal > 0 ? Math.round((d.P / dTotal) * 100) : 0;

                    sortedClasses.forEach(c => {
                        let rowsHtml = '';
                        const cTotal = c.P + c.A;
                        const cPct = cTotal > 0 ? Math.round((c.P / cTotal) * 100) : 0;
                        const cPctColor = cPct >= 85 ? '#10b981' : cPct >= 70 ? '#f59e0b' : '#ef4444';

                        c.rows.forEach(r => {
                            const initials = r.teacher.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
                            const rTotal = r.P + r.A;
                            const rPct = rTotal > 0 ? Math.round((r.P / rTotal) * 100) : 0;
                            const rPctColor = rPct >= 85 ? '#10b981' : rPct >= 70 ? '#f59e0b' : '#ef4444';
                            
                            let badgeHtml = '';
                            if (rPct < 50 && rTotal > 0) {
                                badgeHtml = `<span style="background:var(--danger-color); color:#fff; font-size:0.65rem; font-weight:800; padding:4px 8px; border-radius:8px; margin-left:8px; text-transform:uppercase; letter-spacing:0.5px; display:inline-flex; align-items:center; box-shadow:0 2px 6px rgba(239,68,68,0.3);"><i class="fa-solid fa-triangle-exclamation" style="margin-right:4px;"></i> Low Attendance</span>`;
                            }

                            rowsHtml += `
                                <tr style="transition: background-color 0.2s;" onmouseover="this.style.backgroundColor='#f8fafc'" onmouseout="this.style.backgroundColor='transparent'">
                                    <td style="padding: 14px 20px; border-bottom: 1px solid var(--border-light); vertical-align: middle;">
                                        <div style="display:flex; align-items:center; gap:12px;">
                                            <div style="width:36px; height:36px; border-radius:10px; background:var(--primary-gradient-soft); color:var(--primary-color); display:flex; align-items:center; justify-content:center; font-size:0.75rem; font-weight:800; flex-shrink:0;">${initials}</div>
                                            <span style="font-weight:700; color:var(--text-main); font-size: 0.9rem;">${r.teacher}</span>
                                        </div>
                                    </td>
                                    <td style="padding: 14px 20px; border-bottom: 1px solid var(--border-light); vertical-align: middle;">
                                        <div style="display:flex; align-items:center; flex-wrap: wrap; gap: 6px;">
                                            <span style="display:inline-flex; align-items:center; gap:6px; background:#f1f5f9; color:#475569; padding:5px 12px; border-radius:8px; font-size:0.75rem; font-weight:700; text-transform: uppercase; letter-spacing: 0.5px;">
                                                <i data-lucide="book" size="12"></i> ${r.subject}
                                            </span>
                                            ${badgeHtml}
                                        </div>
                                    </td>
                                    <td style="padding: 14px 20px; border-bottom: 1px solid var(--border-light); vertical-align: middle;">
                                        <span style="font-weight:600; color:var(--text-muted); font-size:0.85rem; background: var(--surface-color); padding: 4px 10px; border-radius: 6px; border: 1px solid var(--border-light);">${r.batch}</span>
                                    </td>
                                    <td style="padding: 14px 20px; border-bottom: 1px solid var(--border-light); vertical-align: middle;">
                                        <span style="font-family:'Outfit', monospace; font-size:0.85rem; font-weight: 600; color:var(--text-muted); display:flex; align-items:center; gap:5px;">
                                            <i data-lucide="clock" size="13" style="color:var(--primary-color);"></i> ${r.time}
                                        </span>
                                    </td>
                                    <td style="padding: 14px 20px; border-bottom: 1px solid var(--border-light); vertical-align: middle; text-align:right;">
                                        <span style="display:inline-flex; justify-content:center; align-items:center; min-width:40px; height:32px; border-radius:8px; font-weight:800; font-size:0.9rem; background:#dcfce7; color:#166534; box-shadow: 0 2px 4px rgba(22, 101, 52, 0.1);">${r.P}</span>
                                    </td>
                                    <td style="padding: 14px 20px; border-bottom: 1px solid var(--border-light); vertical-align: middle; text-align:right;">
                                        <span style="display:inline-flex; justify-content:center; align-items:center; min-width:40px; height:32px; border-radius:8px; font-weight:800; font-size:0.9rem; background:#fee2e2; color:#991b1b; box-shadow: 0 2px 4px rgba(153, 27, 27, 0.1);">${r.A}</span>
                                    </td>
                                    <td style="padding: 14px 20px; border-bottom: 1px solid var(--border-light); vertical-align: middle; text-align:right; min-width:100px;">
                                        <div style="display:flex; align-items:center; gap:10px; justify-content:flex-end;">
                                            <div style="flex:1; max-width:60px; height:6px; background:#e2e8f0; border-radius:4px; overflow:hidden;">
                                                <div style="height:100%; width:${rPct}%; background:${rPctColor}; border-radius:4px; transition: width 0.5s ease;"></div>
                                            </div>
                                            <span style="font-size:0.8rem; font-weight:800; color:${rPctColor}; min-width:36px; text-align:right; font-family:'Outfit', sans-serif;">${rPct}%</span>
                                        </div>
                                    </td>
                                </tr>
                            `;
                        });

                        classHtml += `
                            <div style="margin-bottom:20px; background:#fff; border-radius:12px; border:1px solid var(--border-color); overflow:hidden;">
                                <div style="display:flex; justify-content:space-between; align-items:center; padding:16px 24px; border-bottom:1px solid var(--border-color); background: #f8fafc; cursor:pointer; user-select:none;" onclick="this.nextElementSibling.style.display = this.nextElementSibling.style.display === 'none' ? 'block' : 'none'; this.querySelector('.toggle-icon').style.transform = this.nextElementSibling.style.display === 'none' ? 'rotate(-90deg)' : 'rotate(0deg)';">
                                    <div style="display:flex; align-items:center; gap:10px;">
                                        <i class="fa-solid fa-users" style="color:var(--text-muted); font-size:14px;"></i>
                                        <span style="font-size:15px; font-weight:700; color:var(--text-main); font-family:'Outfit',sans-serif; letter-spacing:-0.2px;">${c.name}</span>
                                        <i class="fa-solid fa-chevron-down toggle-icon" style="color:var(--text-muted); font-size:12px; margin-left:8px; transition:transform 0.2s;"></i>
                                    </div>
                                    <div style="display:flex; align-items:center; gap:12px;">
                                        <div class="trend up" style="font-size:11px;"><i class="fa-solid fa-check"></i> ${c.P} Present</div>
                                        <div class="trend down" style="font-size:11px;"><i class="fa-solid fa-xmark"></i> ${c.A} Absent</div>
                                        <div class="trend flat" style="font-size:11px; background:#e0e7ff; color:#4f46e5;"><i class="fa-solid fa-percent"></i> ${cPct}%</div>
                                    </div>
                                </div>
                                <div style="display:block;">
                                    <div style="overflow-x:auto;">
                                    <table style="width:100%; border-collapse:collapse;">
                                        <thead>
                                            <tr>
                                                <th style="padding:12px 20px; text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Faculty</th>
                                                <th style="padding:12px 20px; text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Subject</th>
                                                <th style="padding:12px 20px; text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Batch</th>
                                                <th style="padding:12px 20px; text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Time</th>
                                                <th style="padding:12px 20px; text-align:right; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-color); width:90px;">Present</th>
                                                <th style="padding:12px 20px; text-align:right; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-color); width:90px;">Absent</th>
                                                <th style="padding:12px 20px; text-align:right; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-color); width:120px;">Rate</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            ${rowsHtml}
                                        </tbody>
                                    </table>
                                </div>
                                </div>
                            </div>
                        `;
                    });

                    deptHtml += `
                        <div style="background:#fff; border:1px solid var(--border-color); border-radius:16px; padding:24px 28px; margin-bottom:28px; box-shadow: 0 1px 3px rgba(0,0,0,0.04);">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; padding-bottom:20px; border-bottom:1px solid var(--border-color); flex-wrap:wrap; gap:16px; cursor:pointer; user-select:none;" onclick="this.nextElementSibling.style.display = this.nextElementSibling.style.display === 'none' ? 'block' : 'none'; this.querySelector('.toggle-icon').style.transform = this.nextElementSibling.style.display === 'none' ? 'rotate(-90deg)' : 'rotate(0deg)';">
                                <div style="display:flex; align-items:center; gap:16px;">
                                    <div class="stat-icon" style="background:#f8fafc; border:1px solid var(--border-color); color:var(--text-secondary); width:50px; height:50px; border-radius:13px; display:flex; align-items:center; justify-content:center; font-size:19px;">
                                        <i class="fa-regular fa-building"></i>
                                    </div>
                                    <div>
                                        <div style="display:flex; align-items:center; gap:8px;">
                                            <h2 style="margin:0; font-size:20px; font-weight:800; color:var(--text-main); letter-spacing:-0.5px; font-family:'Outfit',sans-serif;">${d.name}</h2>
                                            <i class="fa-solid fa-chevron-down toggle-icon" style="color:var(--text-muted); font-size:14px; transition:transform 0.2s;"></i>
                                        </div>
                                        <div style="display:flex; align-items:center; gap:10px; margin-top:10px; flex-wrap:wrap;">
                                            <span style="display:inline-flex; align-items:center; gap:6px; font-size:11.5px; font-weight:700; color:#475569; background:#f1f5f9; padding:5px 12px; border-radius:6px; text-transform:uppercase; letter-spacing:0.3px;"><i class="fa-solid fa-layer-group"></i> ${sortedClasses.length} Classes</span>
                                            <span style="display:inline-flex; align-items:center; gap:6px; font-size:11.5px; font-weight:700; color:#3b82f6; background:#eff6ff; padding:5px 12px; border-radius:6px; text-transform:uppercase; letter-spacing:0.3px;"><i class="fa-solid fa-chalkboard-user"></i> ${Object.values(d.classes).reduce((s, c) => s + c.rows.length, 0)} Sessions Conducted</span>
                                            <span style="display:inline-flex; align-items:center; gap:6px; font-size:11.5px; font-weight:700; color:${dPct >= 75 ? '#059669' : '#dc2626'}; background:${dPct >= 75 ? '#d1fae5' : '#fee2e2'}; padding:5px 12px; border-radius:6px; text-transform:uppercase; letter-spacing:0.3px;"><i class="fa-solid fa-chart-line"></i> ${dPct}% Avg Attendance</span>
                                        </div>
                                    </div>
                                </div>
                                <div style="display:flex; gap:24px;">
                                    <div class="stat-info" style="text-align:right;">
                                        <div class="stat-label">Present</div>
                                        <div class="stat-number" style="color:var(--success-color); font-size:22px; margin-top:2px;">${d.P}</div>
                                    </div>
                                    <div class="stat-info" style="text-align:right;">
                                        <div class="stat-label">Absent</div>
                                        <div class="stat-number" style="color:var(--danger-color); font-size:22px; margin-top:2px;">${d.A}</div>
                                    </div>
                                    <div class="stat-info" style="text-align:right;">
                                        <div class="stat-label">Attendance</div>
                                        <div class="stat-number" style="font-size:22px; margin-top:2px;">${dPct}%</div>
                                    </div>
                                </div>
                            </div>
                            <div style="display:block;">
                                ${classHtml}
                            </div>
                        </div>
                    `;
                });

                document.getElementById('dept-attendance-list').innerHTML = deptHtml;
                lucide.createIcons();
            };

            // --- 3. TODAY'S SYLLABUS PROGRESS ---

            async function loadTodayProgress() {
                const dpEl = document.getElementById('daily-progress-date');
                const today = dpEl ? dpEl.value : getTodayStr();
                const instId = document.getElementById('global-institute').value;
                const yearId = document.getElementById('global-academic-year').value;
                if (!instId || !yearId) return;

                try {
                    // Fetch progress with nested relationships
                    const { data: progressList } = await supabaseClient
                        .from('syllabus_progress')
                        .select('*, unit:syllabus_units(unit_name, description), assignment:teacher_assignments!inner(subject_id, batch_id, institute_id, academic_year_id, department_id, profile_id, profiles!teacher_assignments_profile_id_fkey(full_name))')
                        .eq('progress_date', today)
                        .eq('assignment.institute_id', instId)
                        .eq('assignment.academic_year_id', yearId);

                    let count = 0, unitsCompleted = 0;
                    const grouped = {};
                    let unitTopicsMap = {};

                    if (progressList) {
                        window.lastSyllabusProgressList = progressList;
                        count = progressList.length;

                        // Fetch detailed syllabus topics to enrich topic names and badges
                        const unitIds = [...new Set(progressList.map(p => p.unit_id).filter(Boolean))];
                        if (unitIds.length > 0) {
                            try {
                                const { data: dbTopics } = await supabaseClient
                                    .from('syllabus_topics')
                                    .select('id, unit_id, topic_no, topic_title')
                                    .in('unit_id', unitIds)
                                    .is('deleted_at', null);
                                if (dbTopics) {
                                    dbTopics.forEach(t => {
                                        if (!unitTopicsMap[t.unit_id]) unitTopicsMap[t.unit_id] = [];
                                        unitTopicsMap[t.unit_id].push(t);
                                    });
                                }
                            } catch (te) {
                                console.warn('Could not load topics map for daily report:', te);
                            }
                        }
                        window.lastSyllabusUnitTopicsMap = unitTopicsMap;

                        for (let p of progressList) {
                            const asgn = Array.isArray(p.assignment) ? p.assignment[0] : (p.assignment || {});
                            // ROLE CHECK: HODs can only see their assigned departments
                            if (window.currentUserRole === 'HOD' && (!window.currentUserDepartments || !window.currentUserDepartments.some(id => String(id) === String(asgn.department_id)))) {
                                count--; // Adjust count since we're skipping
                                continue;
                            }

                            if (p.added_percent > 0 && p.added_percent + p.previous_percent >= 100) {
                                unitsCompleted++;
                            }

                            const deptId = asgn.department_id;
                            const dept = metaCache.departments.find(d => d.id === deptId);
                            const deptName = dept ? dept.department_name : 'Unknown Department';
                            
                            const batch = metaCache.batches.find(b => b.id === asgn.batch_id);
                            const classId = batch ? batch.class_id : 'unknown';
                            const classObj = metaCache.classes.find(c => c.id === classId);
                            const className = classObj ? classObj.class_name : (batch ? batch.batch_name : 'Unknown Class');

                            const semId = batch ? batch.semester_id : 'unknown';
                            const semObj = metaCache.semesters ? metaCache.semesters.find(s => s.id === semId) : null;
                            const semName = semObj ? semObj.semester_name : 'Unknown Semester';

                            const divId = asgn.batch_id;
                            const divName = batch ? batch.batch_name : 'Unknown Div';

                            const subjId = asgn.subject_id;
                            const subj = metaCache.subjects.find(s => s.id === subjId);
                            const subjName = subj ? subj.subject_name : 'Unknown Subject';

                            if (!grouped[deptId]) grouped[deptId] = { name: deptName, updates: 0, classes: {} };
                            if (!grouped[deptId].classes[classId]) grouped[deptId].classes[classId] = { name: className, semesters: {} };
                            if (!grouped[deptId].classes[classId].semesters[semId]) grouped[deptId].classes[classId].semesters[semId] = { name: semName, divs: {} };
                            if (!grouped[deptId].classes[classId].semesters[semId].divs[divId]) grouped[deptId].classes[classId].semesters[semId].divs[divId] = { name: divName, subjects: {} };
                            if (!grouped[deptId].classes[classId].semesters[semId].divs[divId].subjects[subjId]) grouped[deptId].classes[classId].semesters[semId].divs[divId].subjects[subjId] = { name: subjName, rows: [] };

                            const prof = Array.isArray(asgn.profiles) ? asgn.profiles[0] : asgn.profiles;
                            const tName = prof?.full_name || 'Teacher';

                            const d = new Date(p.created_at);
                            const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });

                            const unitObj = Array.isArray(p.unit) ? p.unit[0] : (p.unit || {});
                            const uName = unitObj.unit_name || 'Unknown Unit';

                            let remaining = 100 - (p.previous_percent + p.added_percent);
                            remaining = Math.max(0, Math.round(remaining * 100) / 100);

                            const unitId = p.unit_id;
                            const availableTopics = unitTopicsMap[unitId] || [];
                            const parsed = parseSyllabusTopicsAndNote(p.note, availableTopics, p.topics_covered);

                            grouped[deptId].updates++;
                            grouped[deptId].classes[classId].semesters[semId].divs[divId].subjects[subjId].rows.push({
                                time: timeStr,
                                teacher: tName,
                                unit: uName,
                                unitId: unitId,
                                topics: parsed.topics,
                                remarks: parsed.remarks,
                                rawNote: p.note || 'Progress Logged',
                                prev: p.previous_percent,
                                added: p.added_percent,
                                remaining: remaining
                            });
                        }
                    }

                    let deptHtml = '';
                    if (count === 0) {
                        deptHtml = '<div style="text-align:center; padding: 40px; color:var(--text-muted); font-size:13px; background:#fff; border-radius:12px; border:1px solid var(--border-color);">No syllabus progress logged for this date.</div>';
                    } else {
                        const sortedDepartments = Object.values(grouped).sort((a, b) => a.name.localeCompare(b.name));
                        sortedDepartments.forEach(d => {
                            let classHtml = '';
                            const sortedClasses = Object.values(d.classes).sort((a, b) => a.name.localeCompare(b.name));
                            
                            sortedClasses.forEach(c => {
                                let semHtml = '';
                                const sortedSems = Object.values(c.semesters).sort((a, b) => a.name.localeCompare(b.name));
                                
                                sortedSems.forEach(s => {
                                    let divHtml = '';
                                    const sortedDivs = Object.values(s.divs).sort((a, b) => a.name.localeCompare(b.name));
                                    
                                    sortedDivs.forEach(div => {
                                        let subjHtml = '';
                                        const sortedSubjs = Object.values(div.subjects).sort((a, b) => a.name.localeCompare(b.name));
                                        
                                        sortedSubjs.forEach(subj => {
                                            let rowsHtml = '';
                                            subj.rows.forEach(r => {
                                                let remainingHtml = r.remaining === 0 
                                                    ? `<span style="display:inline-flex; align-items:center; justify-content:center; padding:4px 8px; border-radius:6px; background:#dcfce7; color:#166534; font-size:11px; font-weight:700;"><i data-lucide="check-circle" size="12" style="margin-right:4px;"></i> Completed</span>`
                                                    : `${r.remaining}%`;

                                                let topicsHtml = '';
                                                if (r.topics && r.topics.length > 0) {
                                                    const badgeList = r.topics.map(t => `
                                                        <div style="display:flex; align-items:flex-start; gap:6px; font-size:11.5px; line-height:1.35; color:#1e293b; margin-bottom:4px;">
                                                            <span style="display:inline-block; background:#e0e7ff; color:#3730a3; padding:1px 6px; border-radius:4px; font-size:10px; font-weight:800; flex-shrink:0; font-family:'Outfit',sans-serif;">${escapeSyllabusHtml(t.no)}</span>
                                                            <span style="font-weight:600; color:#0f172a;">${escapeSyllabusHtml(t.title || ('Topic ' + t.no))}</span>
                                                        </div>
                                                    `).join('');

                                                    const countBadge = r.topics.length > 1
                                                        ? `<div style="display:inline-flex; align-items:center; gap:4px; background:#f1f5f9; color:#475569; padding:2px 7px; border-radius:4px; font-size:9.5px; font-weight:800; text-transform:uppercase; letter-spacing:0.04em; margin-bottom:6px;">${r.topics.length} Topics Covered</div>`
                                                        : '';

                                                    const remarksLine = r.remarks
                                                        ? `<div style="margin-top:6px; font-size:11px; color:#64748b; font-style:italic; display:flex; align-items:center; gap:4px;"><i class="fa-regular fa-comment-dots" style="font-size:10px;"></i> ${escapeSyllabusHtml(r.remarks)}</div>`
                                                        : '';

                                                    topicsHtml = `
                                                        <div style="min-width:200px; max-width:360px;">
                                                            ${countBadge}
                                                            ${badgeList}
                                                            ${remarksLine}
                                                        </div>
                                                    `;
                                                } else {
                                                    topicsHtml = `<span style="font-size:11.5px; font-weight:500; color:var(--text-muted); line-height:1.35;">${escapeSyllabusHtml(r.rawNote || 'Progress Logged')}</span>`;
                                                }

                                                rowsHtml += `
                                                    <tr>
                                                        <td style="padding:10px 14px; font-size:12px; color:var(--text-muted); border-bottom:1px solid var(--border-light); width:75px; vertical-align:top;">${r.time}</td>
                                                        <td style="padding:10px 14px; font-size:13px; font-weight:600; color:var(--text-main); border-bottom:1px solid var(--border-light); width:130px; vertical-align:top;">${r.teacher}</td>
                                                        <td style="padding:10px 14px; font-size:13px; font-weight:700; color:var(--text-main); border-bottom:1px solid var(--border-light); width:150px; vertical-align:top;">${r.unit}</td>
                                                        <td style="padding:10px 14px; border-bottom:1px solid var(--border-light); vertical-align:top;">${topicsHtml}</td>
                                                        <td style="padding:10px 14px; text-align:center; font-size:12px; font-weight:600; color:var(--text-muted); border-bottom:1px solid var(--border-light); width:65px; vertical-align:top;">${r.prev}%</td>
                                                        <td style="padding:10px 14px; text-align:center; border-bottom:1px solid var(--border-light); width:85px; vertical-align:top;"><span style="display:inline-flex; align-items:center; justify-content:center; padding:4px 8px; border-radius:6px; background:#dcfce7; color:#166534; font-size:11px; font-weight:700;">+${r.added}%</span></td>
                                                        <td style="padding:10px 14px; text-align:right; font-size:12px; font-weight:600; color:var(--text-muted); border-bottom:1px solid var(--border-light); width:85px; vertical-align:top;">${remainingHtml}</td>
                                                    </tr>
                                                `;
                                            });

                                            subjHtml += `
                                                <div style="margin-left:20px; border-left:2px solid var(--border-light); padding-left:16px; margin-bottom:16px;">
                                                    <div style="display:flex; align-items:center; gap:8px; margin-bottom:10px;">
                                                        <i class="fa-solid fa-book" style="color:var(--text-muted); font-size:12px;"></i>
                                                        <span style="font-size:13px; font-weight:700; color:var(--text-main);">${subj.name}</span>
                                                    </div>
                                                    <div style="border:1px solid var(--border-light); border-radius:8px; overflow:hidden; background:#fff;">
                                                        <table style="width:100%; border-collapse:collapse;">
                                                            <thead style="background:#f8fafc;">
                                                                <tr>
                                                                    <th style="padding:8px 14px; text-align:left; font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-light); width:75px;">Time</th>
                                                                    <th style="padding:8px 14px; text-align:left; font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-light); width:130px;">Faculty</th>
                                                                    <th style="padding:8px 14px; text-align:left; font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-light); width:150px;">Unit</th>
                                                                    <th style="padding:8px 14px; text-align:left; font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-light);">Topics Covered</th>
                                                                    <th style="padding:8px 14px; text-align:center; font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-light); width:65px;">Prev</th>
                                                                    <th style="padding:8px 14px; text-align:center; font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-light); width:85px;">Added</th>
                                                                    <th style="padding:8px 14px; text-align:right; font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); border-bottom:1px solid var(--border-light); width:85px;">Remaining</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                ${rowsHtml}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            `;
                                        });

                                        divHtml += `
                                            <div style="margin-left:20px; border-left:2px solid var(--border-light); padding-left:16px; margin-bottom:16px;">
                                                <div style="display:flex; cursor:pointer; align-items:center; gap:8px; margin-bottom:12px; user-select:none;" onclick="this.nextElementSibling.style.display = this.nextElementSibling.style.display === 'none' ? 'block' : 'none'; this.querySelector('.toggle-icon').style.transform = this.nextElementSibling.style.display === 'none' ? 'rotate(-90deg)' : 'rotate(0deg)';">
                                                    <i class="fa-solid fa-layer-group" style="color:var(--text-muted); font-size:12px;"></i>
                                                    <span style="font-size:13px; font-weight:700; color:var(--text-main);">Div / Batch: ${div.name}</span>
                                                    <i class="fa-solid fa-chevron-down toggle-icon" style="color:var(--text-muted); font-size:12px; margin-left:auto; transition:transform 0.2s;"></i>
                                                </div>
                                                <div style="display:block;">
                                                    ${subjHtml}
                                                </div>
                                            </div>
                                        `;
                                    });

                                    semHtml += `
                                        <div style="margin-left:20px; border-left:2px solid var(--border-light); padding-left:16px; margin-bottom:20px;">
                                            <div style="display:flex; cursor:pointer; align-items:center; gap:8px; margin-bottom:12px; user-select:none;" onclick="this.nextElementSibling.style.display = this.nextElementSibling.style.display === 'none' ? 'block' : 'none'; this.querySelector('.toggle-icon').style.transform = this.nextElementSibling.style.display === 'none' ? 'rotate(-90deg)' : 'rotate(0deg)';">
                                                <i class="fa-solid fa-graduation-cap" style="color:var(--text-muted); font-size:13px;"></i>
                                                <span style="font-size:14px; font-weight:700; color:var(--text-main);">${s.name}</span>
                                                <i class="fa-solid fa-chevron-down toggle-icon" style="color:var(--text-muted); font-size:12px; margin-left:auto; transition:transform 0.2s;"></i>
                                            </div>
                                            <div style="display:block;">
                                                ${divHtml}
                                            </div>
                                        </div>
                                    `;
                                });

                                classHtml += `
                                    <div style="margin-bottom:24px; background:#f8fafc; border-radius:12px; border:1px solid var(--border-color); padding:20px;">
                                        <div style="display:flex; cursor:pointer; align-items:center; gap:10px; margin-bottom:16px; padding-bottom:16px; border-bottom:1px solid var(--border-color); user-select:none;" onclick="this.nextElementSibling.style.display = this.nextElementSibling.style.display === 'none' ? 'block' : 'none'; this.querySelector('.toggle-icon').style.transform = this.nextElementSibling.style.display === 'none' ? 'rotate(-90deg)' : 'rotate(0deg)';">
                                            <i class="fa-solid fa-users" style="color:var(--text-main); font-size:16px;"></i>
                                            <span style="font-size:16px; font-weight:800; color:var(--text-main); font-family:'Outfit',sans-serif; letter-spacing:-0.2px;">${c.name}</span>
                                            <i class="fa-solid fa-chevron-down toggle-icon" style="color:var(--text-muted); font-size:14px; margin-left:auto; transition:transform 0.2s;"></i>
                                        </div>
                                        <div style="display:block;">
                                            ${semHtml}
                                        </div>
                                    </div>
                                `;
                            });

                            deptHtml += `
                                <div style="background:#fff; border:1px solid var(--border-color); border-radius:16px; padding:24px 28px; margin-bottom:28px; box-shadow: 0 1px 3px rgba(0,0,0,0.04);">
                                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; padding-bottom:20px; border-bottom:1px solid var(--border-color); flex-wrap:wrap; gap:16px;">
                                        <div style="display:flex; align-items:center; gap:16px;">
                                            <div class="stat-icon" style="background:#f8fafc; border:1px solid var(--border-color); color:var(--text-secondary); width:50px; height:50px; border-radius:13px; display:flex; align-items:center; justify-content:center; font-size:19px;">
                                                <i class="fa-regular fa-building"></i>
                                            </div>
                                            <div>
                                                <h2 style="margin:0; font-size:20px; font-weight:800; color:var(--text-main); letter-spacing:-0.5px; font-family:'Outfit',sans-serif;">${d.name}</h2>
                                                <p style="margin:4px 0 0 0; font-size:11px; color:var(--text-muted); font-weight:600; text-transform:uppercase; letter-spacing:0.4px;">${sortedClasses.length} class${sortedClasses.length > 1 ? 'es' : ''} &middot; ${d.updates} update${d.updates !== 1 ? 's' : ''}</p>
                                            </div>
                                        </div>
                                    </div>
                                    ${classHtml}
                                </div>
                            `;
                        });
                    }

                    const listEl = document.getElementById('dept-progress-list');
                    if (listEl) listEl.innerHTML = deptHtml;

                    const lectureEl = document.getElementById('today-lecture-count');
                    const unitsEl = document.getElementById('today-units-completed');
                    if (lectureEl) lectureEl.textContent = count;
                    if (unitsEl) unitsEl.textContent = unitsCompleted;
                } catch (e) {
                    console.error("Error loading syllabus progress", e);
                }
            }

            // --- 4. DASHBOARD ---

             async function loadDashboard() {
                const instId = document.getElementById('global-institute').value;
                if(!instId) return;

                let dateInput = document.getElementById('dashboard-date');
                if (!dateInput.value) {
                    dateInput.value = new Date().toISOString().split('T')[0];
                }
                const selectedDate = dateInput.value;

                // 0. KPI Cards — fetch all in parallel with consolidated keys
                let attData = null;
                let sylUnitsData = null;
                try {
                    const [attRes, sylUnitsRes, sessCountRes, deptCountRes] = await Promise.all([
                        cachedFetch(`db_att_${instId}_${selectedDate}`, () => supabaseClient.rpc('get_attendance_trends', {
                            p_institute_id: instId, p_department_id: null, p_start_date: selectedDate, p_end_date: selectedDate
                        })),
                        cachedFetch(`db_syl_units_${instId}`, () => supabaseClient
                            .from('syllabus_units')
                            .select('id, current_percent')
                            .eq('institute_id', instId)
                            .is('deleted_at', null)
                        ),
                        cachedFetch(`db_sess_count_${instId}_${selectedDate}`, () => supabaseClient
                            .from('attendance_sessions')
                            .select('id, teacher_assignments!inner(institute_id)', { count: 'exact' })
                            .eq('teacher_assignments.institute_id', instId)
                            .eq('attendance_date', selectedDate)
                            .is('deleted_at', null)
                        ),
                        cachedFetch(`db_dept_count_${instId}`, () => supabaseClient
                            .from('departments')
                            .select('id', { count: 'exact' })
                            .eq('institute_id', instId)
                            .is('deleted_at', null)
                        )
                    ]);

                    attData = attRes.data;
                    sylUnitsData = sylUnitsRes.data;

                    let totalP = 0, totalA = 0;
                    if (attData) {
                        attData.forEach(d => {
                            totalP += parseInt(d.total_present || 0);
                            totalA += parseInt(d.total_absent || 0);
                        });
                    }

                    // Calculate syllabus from syllabus_units current_percent (live state)
                    let avgSyl = 0;
                    if (sylUnitsData && sylUnitsData.length > 0) {
                        const totalPct = sylUnitsData.reduce((sum, u) => sum + (parseFloat(u.current_percent) || 0), 0);
                        avgSyl = Math.min(100, Math.round(totalPct / sylUnitsData.length));
                    }
                    
                    const totalLectures = sessCountRes.count || 0;
                    const deptCount = deptCountRes.count || 0;

                    document.getElementById('kpi-present').textContent = totalP.toLocaleString();
                    document.getElementById('kpi-syllabus').textContent = avgSyl + '%';
                    document.getElementById('kpi-lectures').textContent = totalLectures;
                    document.getElementById('kpi-departments').textContent = deptCount;
                } catch(e) { console.error('KPI Error', e); }

                // 1. Attendance Pie (Reusing fetched data directly without duplicate RPC)
                try {
                    const attDiv = document.getElementById('db-attendance-chart');
                    if (attDiv) {
                        destroyChart('db-attendance');
                        attDiv.innerHTML = '';
                        if(attData && attData.length > 0) {
                            let totalP2 = 0, totalA2 = 0;
                            attData.forEach(d => { totalP2 += parseInt(d.total_present||0); totalA2 += parseInt(d.total_absent||0); });
                            
                            chartInstances['db-attendance'] = new ApexCharts(attDiv, {
                                series: [totalP2, totalA2],
                                labels: ['Present', 'Absent'],
                                chart: { type: 'donut', height: 320, background: 'transparent', fontFamily: 'Inter' },
                                colors: ['#10b981', '#ef4444'],
                                title: { show: false },
                                legend: { position: 'bottom', fontSize: '13px', fontWeight: 600, markers: { width: 12, height: 12, radius: 4 } },
                                plotOptions: {
                                    pie: {
                                        donut: {
                                            size: '72%',
                                            labels: {
                                                show: true,
                                                name: { show: true, fontSize: '13px', fontWeight: 600, color: '#94a3b8' },
                                                value: { show: true, fontSize: '22px', fontWeight: 800, color: '#1e1b4b', formatter: v => v },
                                                total: { show: true, label: 'Total Students', fontSize: '13px', fontWeight: 600, color: '#94a3b8', formatter: () => (totalP2 + totalA2).toLocaleString() }
                                            }
                                        }
                                    }
                                },
                                stroke: { width: 0 },
                                dataLabels: { enabled: false },
                                tooltip: { theme: 'light', style: { fontSize: '13px' }, y: { formatter: v => v + ' students' } }
                            });
                            chartInstances['db-attendance'].render();
                        } else {
                            attDiv.innerHTML = `<div class="chart-empty"><i data-lucide="pie-chart"></i><p>No attendance data for ${selectedDate}</p></div>`;
                            lucide.createIcons({root: attDiv});
                        }
                    }
                } catch(e) { console.error(e); }

                // 2. Syllabus Pie (Reusing fetched data directly without duplicate DB query)
                try {
                    const sylDiv = document.getElementById('db-syllabus-chart');
                    if (sylDiv) {
                        destroyChart('db-syllabus');
                        sylDiv.innerHTML = '';
                        if(sylUnitsData && sylUnitsData.length > 0) {
                            const totalPct = sylUnitsData.reduce((sum, u) => sum + (parseFloat(u.current_percent) || 0), 0);
                            const avgComp = Math.min(100, Math.round(totalPct / sylUnitsData.length));
                            
                            chartInstances['db-syllabus'] = new ApexCharts(sylDiv, {
                                series: [avgComp, 100 - avgComp],
                                labels: ['Completed', 'Remaining'],
                                chart: { type: 'donut', height: 320, background: 'transparent', fontFamily: 'Inter' },
                                colors: ['#8b5cf6', '#e5e7eb'],
                                title: { show: false },
                                legend: { position: 'bottom', fontSize: '13px', fontWeight: 600, markers: { width: 12, height: 12, radius: 4 } },
                                plotOptions: {
                                    pie: {
                                        donut: {
                                            size: '72%',
                                            labels: {
                                                show: true,
                                                name: { show: true, fontSize: '13px', fontWeight: 600, color: '#94a3b8' },
                                                value: { show: true, fontSize: '22px', fontWeight: 800, color: '#1e1b4b', formatter: v => v + '%' },
                                                total: { show: true, label: 'Avg Completion', fontSize: '13px', fontWeight: 600, color: '#94a3b8', formatter: () => avgComp + '%' }
                                            }
                                        }
                                    }
                                },
                                stroke: { width: 0 },
                                dataLabels: { enabled: false },
                                tooltip: { theme: 'light', style: { fontSize: '13px' }, y: { formatter: v => v + '%' } }
                            });
                            chartInstances['db-syllabus'].render();
                        } else {
                            sylDiv.innerHTML = `<div class="chart-empty"><i data-lucide="donut"></i><p>No syllabus units defined yet</p></div>`;
                            lucide.createIcons({root: sylDiv});
                        }
                    }
                } catch(e) { console.error(e); }
            }

            // --- 5. ADVANCED REPORTS ---

            async function generateAcademicSummary() {
                const btn = document.querySelector('#academic-summary-view .btn-primary');
                btn.innerText = 'Loading...';
                btn.disabled = true;

                const instId = document.getElementById('global-institute').value;
                const yearId = document.getElementById('global-academic-year').value;
                const semId = document.getElementById('as-sem').value;
                const classId = document.getElementById('as-class').value;
                const batchId = document.getElementById('as-batch').value;
                const deptId = document.getElementById('as-dept').value;

                try {
                    if (!classId) throw new Error("Please select a Class");
                    if (!semId) throw new Error("Please select a Semester");

                    const tableCard = document.getElementById('academic-summary-table-card');
                    tableCard.style.display = 'block';
                    tableCard.querySelector('thead').innerHTML = '<tr><th style="padding:20px;text-align:center;color:var(--text-muted);">Fetching data...</th></tr>';
                    
                    let skeletonRows = '';
                    for(let i=0; i<8; i++) {
                        skeletonRows += `<tr><td colspan="100" style="padding:12px 20px;"><div class="skeleton-row skeleton-cell" style="width:100%;"></div></td></tr>`;
                    }
                    tableCard.querySelector('tbody').innerHTML = skeletonRows;

                    const cacheKeyBase = `as_${instId}_${yearId}_${semId}_${classId}_${batchId}`;

                    // Fetch subjects, teacher assignments, academic attendance matrix, and enrolments in parallel
                    const [subjRes, assignRes, matrixRes, enrolRes] = await Promise.all([
                        cachedFetch(cacheKeyBase + '_subj', () => supabaseClient
                            .from('subjects')
                            .select('id, subject_name, subject_code')
                            .eq('semester_id', semId)
                            .is('deleted_at', null)
                        ),
                        cachedFetch(cacheKeyBase + '_assign', () => {
                            let q = supabaseClient
                                .from('teacher_assignments')
                                .select('id, subject_id, batch_id, staff_admissions(snapshot_name)')
                                .eq('class_id', classId)
                                .eq('academic_year_id', yearId)
                                .is('deleted_at', null);
                            return q;
                        }),
                        supabaseClient.rpc('get_academic_attendance_matrix', {
                            p_institute_id: instId,
                            p_year_id: yearId,
                            p_class_id: classId,
                            p_batch_id: batchId || null
                        }),
                        cachedFetch(cacheKeyBase + '_enrol', () => {
                            let eq = supabaseClient
                                .from('student_enrolments')
                                .select('id, student_admission_id, roll_no, student_admissions(id, snapshot_name, profile_id)')
                                .eq('class_id', classId)
                                .is('deleted_at', null);
                            if (instId) eq = eq.eq('institute_id', instId);
                            if (yearId) eq = eq.eq('academic_year_id', yearId);
                            return eq;
                        })
                    ]);

                    const subjects = subjRes.data || [];
                    if (subjects.length === 0) throw new Error("No subjects found for this semester");

                    // Resolve enrolments list with fallback if yearId doesn't match
                    let enrolmentsData = (enrolRes && enrolRes.data) || [];
                    if (enrolmentsData.length === 0) {
                        let retryQ = supabaseClient
                            .from('student_enrolments')
                            .select('id, student_admission_id, roll_no, student_admissions(id, snapshot_name, profile_id)')
                            .eq('class_id', classId)
                            .is('deleted_at', null);
                        if (instId) retryQ = retryQ.eq('institute_id', instId);
                        const retryRes = await retryQ;
                        if (retryRes.data && retryRes.data.length > 0) {
                            enrolmentsData = retryRes.data;
                        }
                    }

                    if (batchId && enrolmentsData.length > 0) {
                        try {
                            const { data: bStudents } = await supabaseClient
                                .from('student_batches')
                                .select('student_enrolment_id')
                                .eq('batch_id', batchId)
                                .is('deleted_at', null);
                            if (bStudents && bStudents.length > 0) {
                                const bSet = new Set(bStudents.map(b => b.student_enrolment_id));
                                enrolmentsData = enrolmentsData.filter(e => bSet.has(e.id));
                            }
                        } catch (bErr) {
                            console.warn("student_batches filter error:", bErr);
                        }
                    }

                    const assignments = assignRes.data || [];
                    const subjectTeacherMap = {};
                    assignments.forEach(a => {
                        const tName = a.staff_admissions?.snapshot_name || 'Unknown';
                        if (!subjectTeacherMap[a.subject_id]) {
                            subjectTeacherMap[a.subject_id] = new Set();
                        }
                        subjectTeacherMap[a.subject_id].add(tName);
                    });

                    // Fetch missing profile names if snapshot_name is null
                    const missingProfileIds = [...new Set(enrolmentsData.filter(e => !e.student_admissions?.snapshot_name && e.student_admissions?.profile_id).map(e => e.student_admissions.profile_id))];
                    const profileNameMap = {};
                    if (missingProfileIds.length > 0) {
                        try {
                            const { data: profs } = await supabaseClient.from('profiles').select('id, full_name').in('id', missingProfileIds);
                            (profs || []).forEach(p => { if (p.full_name) profileNameMap[p.id] = p.full_name; });
                        } catch (err) {
                            console.warn('Profile fetch warning:', err);
                        }
                    }

                    const enrolInfoMap = {};
                    enrolmentsData.forEach(e => {
                        const sName = e.student_admissions?.snapshot_name || profileNameMap[e.student_admissions?.profile_id] || (e.roll_no ? `Student ${e.roll_no}` : 'Student');
                        enrolInfoMap[e.id] = {
                            id: e.id,
                            student_admission_id: e.student_admission_id || e.id,
                            roll_no: e.roll_no || '',
                            name: sName
                        };
                    });

                    if (matrixRes.error) throw matrixRes.error;
                    const matrixData = matrixRes.data || [];

                    // Extract students, names and matrix summary directly from the RPC output + enrolInfoMap
                    const studentsMap = {};
                    const nameMap = {};
                    const summaryMap = {};

                    matrixData.forEach(row => {
                        const eInfo = enrolInfoMap[row.student_enrolment_id] || {};
                        const sName = row.student_name || eInfo.name || (row.roll_no ? `Student ${row.roll_no}` : 'Student');
                        const admId = eInfo.student_admission_id || row.student_admission_id || row.student_enrolment_id;
                        const roll = row.roll_no || eInfo.roll_no || '';

                        if (!studentsMap[row.student_enrolment_id]) {
                            studentsMap[row.student_enrolment_id] = {
                                id: row.student_enrolment_id,
                                student_admission_id: admId,
                                roll_no: roll,
                                name: sName
                            };
                        }
                        nameMap[row.student_enrolment_id] = sName;
                        nameMap[admId] = sName;

                        const key = row.student_enrolment_id + '|' + row.subject_id;
                        summaryMap[key] = { held: parseInt(row.held) || 0, att: parseInt(row.attended) || 0 };
                    });

                    // Ensure all enrolled students for this class/batch are present in the report
                    enrolmentsData.forEach(s => {
                        const admId = s.student_admission_id || s.id;
                        const sName = enrolInfoMap[s.id]?.name || s.student_admissions?.snapshot_name || (s.roll_no ? `Student ${s.roll_no}` : 'Student');
                        nameMap[s.id] = sName;
                        nameMap[admId] = sName;
                        if (!studentsMap[s.id]) {
                            studentsMap[s.id] = {
                                id: s.id,
                                student_admission_id: admId,
                                roll_no: s.roll_no || '',
                                name: sName
                            };
                        }
                    });

                    let enrolments = Object.values(studentsMap);
                    if (enrolments.length === 0) throw new Error("No students found for this class");

                    let thHtml = '<tr><th rowspan="2" class="sticky-col-0" style="position: sticky; top: 0; z-index: 12; background: var(--surface-color); border-bottom: 1px solid var(--border-color); text-align: center; width: 60px;">Sr. No.</th><th rowspan="2" class="sticky-col-1" style="position: sticky; top: 0; z-index: 12; background: var(--surface-color); border-bottom: 1px solid var(--border-color);">Roll No</th><th rowspan="2" class="sticky-col-2" style="position: sticky; top: 0; z-index: 12; background: var(--surface-color); border-bottom: 1px solid var(--border-color);">Student Name</th>';
                    subjects.forEach(s => {
                        let teachers = 'No Teacher';
                        if (subjectTeacherMap[s.id] && subjectTeacherMap[s.id].size > 0) {
                            teachers = Array.from(subjectTeacherMap[s.id]).join(' / ');
                        }
                        thHtml += `<th colspan="3" style="position: sticky; top: 0; z-index: 10; background: var(--bg-color); border-left: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color); color: var(--text-main); font-weight: 700; font-size: 0.85rem; padding: 8px; height: 56px; box-sizing: border-box;">
                            <div style="line-height: 1.2; max-width: 200px; white-space: normal; overflow: hidden; text-overflow: ellipsis;" title="${s.subject_name} (${s.subject_code})">${s.subject_name} (${s.subject_code})</div>
                            <div style="font-size: 0.7rem; font-weight: 500; color: var(--text-muted); margin-top: 4px; max-width: 150px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${teachers}">${teachers}</div>
                        </th>`;
                    });
                    thHtml += '<th colspan="3" style="position: sticky; top: 0; z-index: 10; background: #eef2ff; color: var(--primary-color); border-left: 2px solid var(--primary-color); border-bottom: 1px solid var(--primary-color); font-weight: 800; font-size: 0.85rem; height: 56px; box-sizing: border-box;">OVERALL</th></tr><tr>';
                    subjects.forEach(s => {
                        thHtml += `<th style="position: sticky; top: 55px; z-index: 10; background: var(--surface-color); border-left: 1px solid var(--border-color); font-size: 0.75rem; color: var(--text-muted); font-weight: 600; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">Held</th><th style="position: sticky; top: 55px; z-index: 10; background: var(--surface-color); font-size: 0.75rem; color: var(--text-muted); font-weight: 600; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">Att</th><th style="position: sticky; top: 55px; z-index: 10; background: var(--surface-color); font-size: 0.75rem; color: var(--text-main); font-weight: 700; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">%</th>`;
                    });
                    thHtml += '<th style="position: sticky; top: 55px; z-index: 10; background: var(--surface-color); border-left: 2px solid var(--primary-color); font-size: 0.75rem; color: var(--text-muted); font-weight: 700; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">Held</th><th style="position: sticky; top: 55px; z-index: 10; background: var(--surface-color); font-size: 0.75rem; color: var(--text-muted); font-weight: 700; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">Att</th><th style="position: sticky; top: 55px; z-index: 10; background: var(--surface-color); font-size: 0.75rem; color: var(--primary-color); font-weight: 800; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">%</th></tr>';
                    
                    document.getElementById('as-thead').innerHTML = thHtml;

                    const students = enrolments.sort((a,b) => (a.roll_no || '').localeCompare(b.roll_no || '', undefined, { numeric: true, sensitivity: 'base' }));
                    
                    window.lastASData = { students, subjects, summaryMap, nameMap };
                    
                    let safeCount = 0;
                    let dangerCount = 0;
                    students.forEach(student => {
                        let tHeld = 0, tAtt = 0;
                        subjects.forEach(subj => {
                            const key = student.id + '|' + subj.id;
                            const data = summaryMap[key] || { held: 0, att: 0 };
                            tHeld += data.held; tAtt += data.att;
                        });
                        const pct = tHeld > 0 ? (tAtt / tHeld) * 100 : 0;
                        if (tHeld > 0 && pct < 75) dangerCount++;
                        else if (tHeld > 0) safeCount++;
                    });
                    const totalCount = safeCount + dangerCount;
                    const safePct = totalCount > 0 ? (safeCount / totalCount) * 100 : 0;
                    const dangerPct = totalCount > 0 ? (dangerCount / totalCount) * 100 : 0;
                    
                    document.getElementById('as-stat-safe').innerText = safeCount;
                    document.getElementById('as-stat-danger').innerText = dangerCount;
                    document.getElementById('as-bar-safe').style.width = safePct + '%';
                    document.getElementById('as-bar-danger').style.width = dangerPct + '%';
                    document.getElementById('as-visual-summary').style.display = 'block';
                    document.getElementById('as-sort-btn').style.display = 'inline-flex';
                    document.getElementById('as-filter-btn').style.display = 'inline-flex';
                    document.getElementById('as-print-btn').style.display = 'inline-flex';
                    
                    window.asSortMode = 'default';
                    window.asFilterMode = 'all';
                    window.renderASPage();

                } catch (e) {
                    if (e.message !== "No subjects found" && e.message !== "Please select a Class" && e.message !== "Please select a Semester" && e.message !== "No students found in this class") {
                        console.error("Error", e);
                    }
                    document.getElementById('as-thead').innerHTML = '<tr><th style="padding:15px;text-align:center;color:var(--danger-color);font-size:0.9rem;">Unable to load report</th></tr>';
                    document.getElementById('as-tbody').innerHTML = `<tr><td colspan="100" style="text-align:center;color:var(--danger-color);padding:20px;font-weight:600;">${e.message || 'Error occurred while loading data'}</td></tr>`;
                    document.getElementById('as-visual-summary').style.display = 'none';
                    document.getElementById('as-sort-btn').style.display = 'none';
                    document.getElementById('as-filter-btn').style.display = 'none';
                    document.getElementById('as-print-btn').style.display = 'none';
                } finally {
                    btn.innerText = 'Generate Summary';
                    btn.disabled = false;
                }
            }

            window.toggleASSort = function() {
                window.asSortMode = window.asSortMode === 'default' ? 'lowest' : 'default';
                const btn = document.getElementById('as-sort-btn');
                if (window.asSortMode === 'lowest') {
                    btn.style.background = '#fef2f2';
                    btn.style.color = '#ef4444';
                    btn.style.borderColor = '#fca5a5';
                    btn.innerHTML = '<i class="fa-solid fa-arrow-down-9-1" style="margin-right:4px;"></i> Sort: Lowest %';
                } else {
                    btn.style.background = 'transparent';
                    btn.style.color = '';
                    btn.style.borderColor = 'var(--border-light)';
                    btn.innerHTML = '<i class="fa-solid fa-arrow-down-a-z" style="margin-right:4px;"></i> Sort: Roll No';
                }
                window.renderASPage();
            };

            window.asFilterMode = 'all';
            window.toggleASFilter = function() {
                window.asFilterMode = window.asFilterMode === 'all' ? 'defaulters' : 'all';
                const btn = document.getElementById('as-filter-btn');
                if (window.asFilterMode === 'defaulters') {
                    btn.style.background = '#fef2f2';
                    btn.style.color = '#ef4444';
                    btn.style.borderColor = '#fca5a5';
                    btn.innerHTML = '<i class="fa-solid fa-filter" style="margin-right:4px;"></i> Show All Students';
                } else {
                    btn.style.background = 'transparent';
                    btn.style.color = '';
                    btn.style.borderColor = 'var(--border-light)';
                    btn.innerHTML = '<i class="fa-solid fa-filter" style="margin-right:4px;"></i> Show Defaulters Only';
                }
                window.renderASPage();
            };

            window.printASReportCards = function() {
                if (!window.lastASData) return;
                const { students, subjects, summaryMap, nameMap } = window.lastASData;
                
                // Fetch dynamic labels
                const selClass = document.getElementById('as-class');
                const className = selClass.options[selClass.selectedIndex]?.text || 'N/A';
                const selBatch = document.getElementById('as-batch');
                const batchName = selBatch.options[selBatch.selectedIndex]?.text || 'All Batches';
                const selDept = document.getElementById('as-dept');
                const deptName = selDept.options[selDept.selectedIndex]?.text || 'Department';
                const selInst = document.getElementById('global-institute');
                const instName = selInst ? (selInst.options[selInst.selectedIndex]?.text || 'Academic Institution') : 'Academic Institution';
                
                let printHtml = `
                    <html>
                    <head>
                        <title>Report Cards - Academic Summary</title>
                        <style>
                            @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap');
                            body { font-family: 'Outfit', sans-serif, Arial; color: #1e293b; margin:0; padding:0; background: #e2e8f0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                            
                            .page-wrapper {
                                width: 210mm;
                                background: white;
                                margin: 0 auto 20px auto;
                                padding: 15mm;
                                box-sizing: border-box;
                                position: relative;
                            }

                            .report-card-container {
                                border: 2px solid #0f172a;
                                border-radius: 12px;
                                padding: 20px;
                                position: relative;
                                background: #ffffff;
                                height: 100%;
                            }

                            .rc-header {
                                display: flex;
                                justify-content: space-between;
                                align-items: flex-start;
                                border-bottom: 2px solid #cbd5e1;
                                padding-bottom: 15px;
                                margin-bottom: 20px;
                            }

                            .rc-inst-info { flex: 1; text-align: center; }
                            .rc-inst-info h1 { margin: 0 0 4px 0; font-size: 24px; color: #0f172a; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; }
                            .rc-inst-info h2 { margin: 0 0 6px 0; font-size: 13px; color: #3b82f6; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; }
                            .rc-inst-info p { margin: 0; font-size: 11px; color: #64748b; font-weight: 600; }

                            .rc-qr {
                                width: 65px; height: 65px;
                                background: #f8fafc;
                                border: 1px solid #e2e8f0;
                                border-radius: 8px;
                                padding: 4px;
                                display: flex; align-items: center; justify-content: center;
                            }
                            .rc-qr img { width: 100%; height: 100%; object-fit: contain; }

                            .rc-student-details {
                                display: grid;
                                grid-template-columns: repeat(4, 1fr);
                                background: #f8fafc;
                                border-radius: 8px;
                                border: 1px solid #e2e8f0;
                                margin-bottom: 20px;
                            }
                            .detail-group { padding: 12px 15px; border-right: 1px solid #e2e8f0; display: flex; flex-direction: column; justify-content: center; }
                            .detail-group:last-child { border-right: none; }
                            .detail-group label { font-size: 9px; color: #64748b; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 3px; }
                            .detail-group div { font-size: 13px; color: #0f172a; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                            
                            .rc-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
                            .rc-table th, .rc-table td { padding: 8px 12px; text-align: left; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
                            .rc-table th { background: #0f172a; color: #ffffff; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; font-size: 10px; }
                            .rc-table tr:nth-child(even) { background: #f8fafc; }
                            
                            .safe { color: #10b981; font-weight: 800; }
                            .danger { color: #ef4444; font-weight: 800; }

                            .rc-footer {
                                display: flex;
                                justify-content: space-between;
                                align-items: center;
                                margin-top: 20px;
                                padding-top: 15px;
                                border-top: 2px dashed #cbd5e1;
                            }

                            .summary-box {
                                display: flex;
                                align-items: center;
                                gap: 15px;
                            }
                            .summary-box-info h3 { margin: 0 0 2px 0; font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 700; }
                            .summary-box-info p { margin: 0; color: #0f172a; font-size: 11px; font-weight: 600; }
                            .summary-box .pct { font-size: 28px; font-weight: 800; line-height: 1; padding: 10px 15px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px;}

                            .signatures {
                                display: flex;
                                gap: 30px;
                            }
                            .sig-line {
                                display: flex;
                                flex-direction: column;
                                align-items: center;
                                width: 100px;
                            }
                            .sig-line .line { width: 100%; height: 1px; background: #94a3b8; margin-bottom: 6px; }
                            .sig-line span { font-size: 9px; color: #475569; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }

                            @media print {
                                body { background: white; margin: 0; padding: 0; }
                                .page-wrapper { 
                                    padding: 0; 
                                    margin: 0; 
                                    width: 100%; 
                                    height: 100%;
                                    box-shadow: none; 
                                    page-break-after: always;
                                    page-break-inside: avoid;
                                }
                                .report-card-container { border: 1px solid #0f172a; }
                                /* Remove margin from last page to avoid blank trailing page */
                                .page-wrapper:last-child { page-break-after: auto; }
                                @page { margin: 10mm; }
                            }
                        </style>
                    </head>
                    <body>
                `;

                students.forEach((student, index) => {
                    const sName = (nameMap && (nameMap[student.student_admission_id] || nameMap[student.id])) || student.name || 'Unknown';
                    const qrData = encodeURIComponent(`Student: ${sName} | Roll: ${student.roll_no} | Class: ${className}`);
                    
                    let totalHeld = 0, totalAtt = 0;
                    let tableRows = '';
                    
                    subjects.forEach(subj => {
                        const key = student.id + '|' + subj.id;
                        const data = summaryMap[key] || { held: 0, att: 0 };
                        const p = data.held > 0 ? Math.round((data.att / data.held) * 100) : 0;
                        const pClass = (data.held > 0 && p < 75) ? 'danger' : 'safe';
                        
                        tableRows += `
                            <tr>
                                <td>
                                    <div style="font-weight:700; color:#0f172a; font-size:12px;">${subj.subject_name}</div>
                                    <div style="font-size:10px;color:#64748b;margin-top:1px;">${subj.subject_code}</div>
                                </td>
                                <td>${data.held}</td>
                                <td>${data.att}</td>
                                <td class="${pClass}" style="font-size:14px;">${data.held > 0 ? p + '%' : '-'}</td>
                            </tr>
                        `;
                        totalHeld += data.held;
                        totalAtt += data.att;
                    });
                    
                    const overallP = totalHeld > 0 ? Math.round((totalAtt / totalHeld) * 100) : 0;
                    const ovClass = (totalHeld > 0 && overallP < 75) ? 'danger' : 'safe';

                    printHtml += `
                        <div class="page-wrapper">
                            <div class="report-card-container">
                                <div class="rc-header">
                                    <div style="width:65px;"></div> <!-- Spacer for center alignment -->
                                    <div class="rc-inst-info">
                                        <h1>${instName}</h1>
                                        <h2>${deptName} - Official Academic Report</h2>
                                        <p>Generated on ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                                    </div>
                                    <div class="rc-qr">
                                        <img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${qrData}" alt="QR Code">
                                    </div>
                                </div>
                                
                                <div class="rc-student-details">
                                    <div class="detail-group">
                                        <label>Student Name</label>
                                        <div style="color: #2563eb;">${sName}</div>
                                    </div>
                                    <div class="detail-group">
                                        <label>Roll Number</label>
                                        <div>${student.roll_no || 'N/A'}</div>
                                    </div>
                                    <div class="detail-group">
                                        <label>Class & Batch</label>
                                        <div title="${className} / ${batchName}">${className}</div>
                                    </div>
                                    <div class="detail-group">
                                        <label>Mobile Number</label>
                                        <div>+91 (Registered)</div>
                                    </div>
                                </div>
                                
                                <table class="rc-table">
                                    <thead>
                                        <tr>
                                            <th>Subject Details</th>
                                            <th>Total Sessions</th>
                                            <th>Attended</th>
                                            <th>Percentage</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${tableRows}
                                    </tbody>
                                </table>
                                
                                <div class="rc-footer">
                                    <div class="summary-box">
                                        <div class="pct ${ovClass}">${totalHeld > 0 ? overallP + '%' : '0%'}</div>
                                        <div class="summary-box-info">
                                            <h3>Cumulative Attendance</h3>
                                            <p>${totalAtt} out of ${totalHeld} total sessions</p>
                                        </div>
                                    </div>
                                    
                                    <div class="signatures">
                                        <div class="sig-line">
                                            <div class="line"></div>
                                            <span>Class Teacher</span>
                                        </div>
                                        <div class="sig-line">
                                            <div class="line"></div>
                                            <span>Head of Dept</span>
                                        </div>
                                        <div class="sig-line">
                                            <div class="line"></div>
                                            <span>Principal</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    `;
                });

                printHtml += '</body></html>';

                const printWindow = window.open('', '_blank');
                printWindow.document.write(printHtml);
                printWindow.document.close();
                
                setTimeout(() => {
                    printWindow.focus();
                    printWindow.print();
                }, 800);
            };

            window.openStudentProfile = async function(studentId) {
                const drawer = document.getElementById('student-profile-drawer');
                const overlay = document.getElementById('profile-drawer-overlay');
                
                // Show Drawer
                overlay.style.pointerEvents = 'auto';
                overlay.style.opacity = '1';
                drawer.style.right = '0';
                
                // Reset loading state
                document.getElementById('spd-name').innerText = 'Loading...';
                document.getElementById('spd-roll').innerText = 'Roll No: -';
                document.getElementById('spd-avatar').innerText = '?';
                document.getElementById('spd-contact').innerText = 'Loading...';
                document.getElementById('spd-admin-id').innerText = '-';
                document.getElementById('spd-class').innerText = '-';
                document.getElementById('spd-overall-fraction').innerText = '0 / 0 sessions';
                document.getElementById('spd-overall-pct').innerText = '0%';
                document.getElementById('spd-overall-pct').style.color = 'var(--primary-color)';
                document.getElementById('spd-subjects-list').innerHTML = '<div style="padding:15px; text-align:center; color:#94a3b8; font-size:13px;"><i class="fa-solid fa-spinner fa-spin" style="margin-right:5px;"></i> Fetching matrix...</div>';

                // Look up student from active view context (saPageData or lastASData or smrData)
                let studentData = null;
                let dataCache = null;

                const isCustomAttendanceActive = document.getElementById('student-attendance-view')?.classList.contains('active');
                const isSMRActive = document.getElementById('students-master-view')?.classList.contains('active');
                const activeSaData = window.saPageData || (typeof saPageData !== 'undefined' ? saPageData : null);

                // Priority 1: Check active view first
                if (isSMRActive && window.smrData && window.smrData.students) {
                    studentData = window.smrData.students.find(s => String(s.id) === String(studentId));
                    if (studentData) dataCache = window.smrData;
                } else if (isCustomAttendanceActive && activeSaData && activeSaData.students) {
                    studentData = activeSaData.students.find(s => String(s.id) === String(studentId));
                    if (studentData) dataCache = activeSaData;
                } else if (window.lastASData && window.lastASData.students) {
                    studentData = window.lastASData.students.find(s => String(s.id) === String(studentId));
                    if (studentData) dataCache = window.lastASData;
                }

                // Priority 2: Fallback check across all datasets
                if (!studentData && window.smrData && window.smrData.students) {
                    studentData = window.smrData.students.find(s => String(s.id) === String(studentId));
                    if (studentData) dataCache = window.smrData;
                }
                if (!studentData && activeSaData && activeSaData.students) {
                    studentData = activeSaData.students.find(s => String(s.id) === String(studentId));
                    if (studentData) dataCache = activeSaData;
                }
                if (!studentData && window.lastASData && window.lastASData.students) {
                    studentData = window.lastASData.students.find(s => String(s.id) === String(studentId));
                    if (studentData) dataCache = window.lastASData;
                }
                
                if (!studentData) {
                    document.getElementById('spd-name').innerText = 'Student Not Found';
                    document.getElementById('spd-subjects-list').innerHTML = '<div style="padding:15px; text-align:center; color:#ef4444; font-size:13px;">Student record not found in active report.</div>';
                    return;
                }
                
                const sName = (dataCache.nameMap && (dataCache.nameMap[studentData.student_admission_id] || dataCache.nameMap[studentData.id])) || studentData.name || studentData.full_name || 'Unknown';
                const sRoll = studentData.roll_no || studentData.roll_number || 'N/A';
                
                document.getElementById('spd-name').innerText = sName;
                document.getElementById('spd-roll').innerText = `Roll No: ${sRoll}`;
                document.getElementById('spd-avatar').innerText = sName.charAt(0).toUpperCase();
                document.getElementById('spd-admin-id').innerText = studentData.student_admission_id || studentData.pnr_no || studentData.id || '-';
                
                // If loaded from Students Master 360° Dossier
                if (dataCache === window.smrData && studentData.attendance) {
                    const att = studentData.attendance;
                    const exams = studentData.exams || { marks_obtained: 0, max_marks: 0, pct: 0, details: [] };
                    const assign = studentData.assignments || { assigned: 0, completed: 0, pct: 0 };
                    const comp = studentData.complaints || { total: 0, pending: 0, details: [] };

                    const className = (window.smrData.meta && window.smrData.meta.className) ? window.smrData.meta.className : (document.getElementById('smr-class')?.options[document.getElementById('smr-class').selectedIndex]?.text || '-');
                    document.getElementById('spd-class').innerText = className;
                    
                    const parentPhone = studentData.parent_phone || studentData.mobile;
                    document.getElementById('spd-contact').innerText = parentPhone ? (parentPhone.startsWith('+91') ? parentPhone : '+91 ' + parentPhone) : '+91 (Not Provided)';

                    document.getElementById('spd-overall-fraction').innerText = `${att.attended} / ${att.held} sessions`;
                    document.getElementById('spd-overall-pct').innerText = `${att.pct}%`;
                    document.getElementById('spd-overall-pct').style.color = att.pct >= 75 ? 'var(--success-color)' : (att.pct >= 50 ? 'var(--warning-color)' : 'var(--danger-color)');

                    let dossierHtml = `
                        <div style="background:#f8fafc; border-radius:12px; padding:14px; margin-bottom:12px; border:1px solid #e2e8f0;">
                            <div style="font-size:12px; font-weight:700; color:var(--text-main); margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
                                <span><i class="fa-solid fa-award" style="color:var(--primary-color); margin-right:6px;"></i> Exam Performance</span>
                                <span class="badge" style="background:${exams.pct >= 75 ? 'var(--success-bg)' : (exams.pct >= 40 ? 'rgba(99,102,241,0.1)' : 'var(--danger-bg)')}; color:${exams.pct >= 75 ? 'var(--success-color)' : (exams.pct >= 40 ? 'var(--primary-color)' : 'var(--danger-color)')};">${exams.status || 'Active'}</span>
                            </div>
                            <div style="font-size:14px; font-weight:800; color:var(--text-main);">${exams.marks_obtained} / ${exams.max_marks} Marks (${exams.pct}%)</div>
                        </div>

                        <div style="background:#f8fafc; border-radius:12px; padding:14px; margin-bottom:12px; border:1px solid #e2e8f0;">
                            <div style="font-size:12px; font-weight:700; color:var(--text-main); margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
                                <span><i class="fa-solid fa-list-check" style="color:var(--warning-color); margin-right:6px;"></i> Assignments Tracker</span>
                                <span class="badge" style="background:var(--warning-bg); color:var(--warning-color);">${assign.completed}/${assign.assigned} Done</span>
                            </div>
                            <div style="font-size:14px; font-weight:800; color:var(--text-main);">${assign.pct}% Completion Rate</div>
                        </div>

                        <div style="background:#f8fafc; border-radius:12px; padding:14px; border:1px solid #e2e8f0;">
                            <div style="font-size:12px; font-weight:700; color:var(--text-main); margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
                                <span><i class="fa-solid fa-shield-halved" style="color:${comp.total === 0 ? 'var(--success-color)' : 'var(--danger-color)'}; margin-right:6px;"></i> Disciplinary Status</span>
                                <span class="badge" style="background:${comp.total === 0 ? 'var(--success-bg)' : 'var(--danger-bg)'}; color:${comp.total === 0 ? 'var(--success-color)' : 'var(--danger-color)'};">${comp.total === 0 ? 'Clean Record' : comp.pending + ' Open'}</span>
                            </div>
                            <div style="font-size:12px; color:var(--text-muted);">${comp.total === 0 ? 'Zero active grievances or behavioral flags.' : `${comp.total} total complaint(s) logged.`}</div>
                        </div>
                    `;
                    document.getElementById('spd-subjects-list').innerHTML = dossierHtml;
                    return;
                }

                // Fetch guardian/parent contact from admissions if available
                const admId = studentData.student_admission_id;
                if (admId) {
                    try {
                        const { data: admRow } = await supabaseClient
                            .from('student_admissions')
                            .select('parent_phone, emergency_contact, contact_number, phone')
                            .eq('id', admId)
                            .maybeSingle();
                        const phone = admRow?.parent_phone || admRow?.contact_number || admRow?.emergency_contact || admRow?.phone || 'Not Provided';
                        document.getElementById('spd-contact').innerText = phone !== 'Not Provided' ? (phone.startsWith('+91') ? phone : '+91 ' + phone) : '+91 (Not Provided)';
                    } catch(e) {
                        document.getElementById('spd-contact').innerText = '+91 (Not Provided)';
                    }
                } else {
                    document.getElementById('spd-contact').innerText = '+91 (Not Provided)';
                }
                
                const selClass = isCustomAttendanceActive 
                    ? (document.getElementById('sa-class') || document.getElementById('as-class')) 
                    : (document.getElementById('as-class') || document.getElementById('sa-class'));
                if (selClass) document.getElementById('spd-class').innerText = selClass.options[selClass.selectedIndex]?.text || '-';

                // Render Subject Matrix
                if (dataCache.subjects && dataCache.summaryMap) {
                    let listHtml = '';
                    let tHeld = 0;
                    let tAtt = 0;

                    dataCache.subjects.forEach(subj => {
                        const key = studentId + '|' + subj.id;
                        const d = dataCache.summaryMap[key] || { held: 0, att: 0 };
                        const p = d.held > 0 ? Math.round((d.att / d.held) * 100) : 0;
                        const pColor = (d.held > 0 && p < 75) ? 'var(--danger-color)' : 'var(--success-color)';
                        const pBg = (d.held > 0 && p < 75) ? '#fef2f2' : '#f0fdf4';
                        
                        listHtml += `
                            <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 15px; border-radius:8px; border:1px solid #e2e8f0; background:#ffffff;">
                                <div style="flex:1;">
                                    <div style="font-size:12px; font-weight:700; color:#1e293b; margin-bottom:2px;">${subj.subject_name}</div>
                                    <div style="font-size:10px; color:#64748b;">${d.att} / ${d.held} Sessions</div>
                                </div>
                                <div style="font-size:14px; font-weight:800; color:${pColor}; background:${pBg}; padding:4px 10px; border-radius:6px; min-width:45px; text-align:center;">
                                    ${d.held > 0 ? p + '%' : '-'}
                                </div>
                            </div>
                        `;
                        
                        tHeld += d.held;
                        tAtt += d.att;
                    });
                    
                    document.getElementById('spd-subjects-list').innerHTML = listHtml;
                    
                    const oPct = tHeld > 0 ? Math.round((tAtt / tHeld) * 100) : 0;
                    document.getElementById('spd-overall-fraction').innerText = `${tAtt} / ${tHeld} sessions`;
                    document.getElementById('spd-overall-pct').innerText = tHeld > 0 ? `${oPct}%` : '0%';
                    document.getElementById('spd-overall-pct').style.color = (tHeld > 0 && oPct < 75) ? 'var(--danger-color)' : 'var(--success-color)';
                }
            };

            window.closeStudentProfile = function() {
                const drawer = document.getElementById('student-profile-drawer');
                const overlay = document.getElementById('profile-drawer-overlay');
                overlay.style.opacity = '0';
                overlay.style.pointerEvents = 'none';
                drawer.style.right = '-100%';
            };

            window.renderASPage = function() {
                if (!window.lastASData) return;
                const { students, subjects, summaryMap, nameMap } = window.lastASData;
                
                let displayStudents = [...students];
                
                if (window.asFilterMode === 'defaulters') {
                    displayStudents = displayStudents.filter(student => {
                        let aH = 0, aA = 0;
                        subjects.forEach(s => {
                            const ak = student.id + '|' + s.id;
                            aH += (summaryMap[ak]?.held || 0);
                            aA += (summaryMap[ak]?.att || 0);
                        });
                        const pct = aH > 0 ? (aA / aH) * 100 : 0;
                        return aH > 0 && pct < 75;
                    });
                }

                if (window.asSortMode === 'lowest') {
                    displayStudents.sort((a, b) => {
                        let aH = 0, aA = 0, bH = 0, bA = 0;
                        subjects.forEach(s => {
                            const ak = a.id + '|' + s.id;
                            const bk = b.id + '|' + s.id;
                            aH += (summaryMap[ak]?.held || 0); aA += (summaryMap[ak]?.att || 0);
                            bH += (summaryMap[bk]?.held || 0); bA += (summaryMap[bk]?.att || 0);
                        });
                        const aPct = aH > 0 ? (aA / aH) : 1;
                        const bPct = bH > 0 ? (bA / bH) : 1;
                        return aPct - bPct;
                    });
                } else {
                    displayStudents.sort((a,b) => (a.roll_no || '').localeCompare(b.roll_no || '', undefined, { numeric: true, sensitivity: 'base' }));
                }

                let tbHtml = '';
                if (displayStudents.length === 0) {
                    tbHtml = '<tr><td colspan="100" style="text-align:center;padding:20px;color:var(--text-muted);">No students found in this class</td></tr>';
                } else {
                    displayStudents.forEach((student, index) => {
                        const sName = (nameMap && (nameMap[student.student_admission_id] || nameMap[student.id])) || student.name || 'Unknown';
                        let totalHeld = 0;
                        let totalAtt = 0;
                        let rowInnerHtml = '';
                        
                        subjects.forEach(subj => {
                            const key = student.id + '|' + subj.id;
                            const data = summaryMap[key] || { held: 0, att: 0 };
                            const p = data.held > 0 ? Math.round((data.att / data.held) * 100) : 0;
                            
                            let pBadge = '-';
                            let tdBg = 'transparent';
                            if (data.held > 0) {
                                if (p < 75) {
                                    pBadge = `<span style="color: var(--danger-color); font-weight: 800; border-bottom: 2px solid var(--danger-color);" title="Subject Defaulter">${p}% <i class="fa-solid fa-triangle-exclamation" style="font-size:10px;"></i></span>`;
                                    tdBg = '#fff0f0';
                                } else {
                                    pBadge = `<span style="color: var(--success-color); font-weight: 700;">${p}%</span>`;
                                }
                            }
                            
                            rowInnerHtml += `<td style="border-left: 1px solid var(--border-color); color: var(--text-muted); font-size: 0.85rem; background: ${tdBg};">${data.held}</td>
                                       <td style="color: var(--text-main); font-weight: 600; font-size: 0.85rem; background: ${tdBg};">${data.att}</td>
                                       <td style="font-size: 0.85rem; background: ${tdBg};">${pBadge}</td>`;
                            
                            totalHeld += data.held;
                            totalAtt += data.att;
                        });
                        
                        const overallP = totalHeld > 0 ? Math.round((totalAtt / totalHeld) * 100) : 0;
                        let ovBadge = '-';
                        if (totalHeld > 0) {
                            if (overallP < 75) {
                                ovBadge = `<span style="background: var(--red-bg); color: var(--danger-color); padding: 4px 8px; border-radius: 6px; font-weight: 800; font-size: 0.8rem;">${overallP}%</span>`;
                            } else {
                                ovBadge = `<span style="background: var(--green-bg); color: var(--success-color); padding: 4px 8px; border-radius: 6px; font-weight: 800; font-size: 0.8rem;">${overallP}%</span>`;
                            }
                        }
                        
                        const rowBg = (totalHeld > 0 && overallP < 75) ? '#fff0f0' : 'transparent';
                        const stickyBg = (totalHeld > 0 && overallP < 75) ? '#fff0f0' : 'var(--surface-color)';
                        const cellBg = (totalHeld > 0 && overallP < 75) ? '#fff0f0' : 'var(--bg-color)';
                        
                        tbHtml += `<tr style="background: ${rowBg}; border-bottom: 1px solid ${rowBg === 'transparent' ? 'var(--border-light)' : '#fca5a5'};">
                            <td class="td-center sticky-col-0" style="background: ${stickyBg}; text-align: center; border-right: 1px solid var(--border-color);">${index + 1}</td>
                            <td class="td-left sticky-col-1" style="background: ${stickyBg}; border-right: 1px solid var(--border-color); font-family: monospace; font-size: 0.85rem;">${student.roll_no || '-'}</td>
                            <td class="td-left sticky-col-2" style="background: ${stickyBg}; font-weight:700; white-space:nowrap; border-right: 1px solid var(--border-color); color:var(--text-main);">
                                <a href="#" onclick="openStudentProfile('${student.id}'); return false;" style="color:var(--primary-color); text-decoration:none;" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">${sName}</a>
                            </td>
                            ${rowInnerHtml}
                            <td style="border-left: 2px solid var(--primary-color); background: ${cellBg}; color: var(--text-muted); font-weight: 600;">${totalHeld}</td>
                            <td style="background: ${cellBg}; color: var(--text-main); font-weight: 800;">${totalAtt}</td>
                            <td style="background: ${cellBg};">${ovBadge}</td>
                        </tr>`;
                    });
                }
                
                document.getElementById('as-tbody').innerHTML = tbHtml;
                document.getElementById('academic-summary-table-card').style.display = 'block';

            };


            // --- Student Attendance (Custom date range report) ---
            let saPageData = { students: [], subjects: [], summaryMap: {}, nameMap: {}, page: 0, perPage: 50, totalPages: 1 };
            window.saPageData = saPageData;

            async function generateStudentAttendance() {
                const btn = document.querySelector('#student-attendance-view .btn-primary');
                btn.innerText = 'Loading...';
                btn.disabled = true;

                const instId = document.getElementById('global-institute').value;
                const yearId = document.getElementById('global-academic-year').value;
                const classId = document.getElementById('sa-class').value;
                const semId = document.getElementById('sa-sem').value;
                const batchId = document.getElementById('sa-batch').value;
                const fromDate = document.getElementById('sa-from-date').value;
                const toDate = document.getElementById('sa-to-date').value;

                try {
                    if (!classId) throw new Error("Please select a Class");
                    if (!semId) throw new Error("Please select a Semester");
                    if (!fromDate || !toDate) throw new Error("Please select From and To dates");

                    const tableCard = document.getElementById('student-attendance-table-card');
                    tableCard.style.display = 'block';
                    tableCard.querySelector('thead').innerHTML = '<tr><th style="padding:20px;text-align:center;color:var(--text-muted);">Fetching data...</th></tr>';
                    
                    let skeletonRows = '';
                    for(let i=0; i<8; i++) {
                        skeletonRows += `<tr><td colspan="100" style="padding:12px 20px;"><div class="skeleton-row skeleton-cell" style="width:100%;"></div></td></tr>`;
                    }
                    tableCard.querySelector('tbody').innerHTML = skeletonRows;

                    const cacheKeyBase = `sa_${instId}_${yearId}_${classId}_${semId}_${batchId}_${fromDate}_${toDate}`;

                    // Fetch subjects, teacher assignments, matrix RPC, and enrolments in parallel
                    const [subjRes, assignRes, matrixRes, enrolRes] = await Promise.all([
                        cachedFetch(cacheKeyBase + '_subj', () => supabaseClient
                            .from('subjects')
                            .select('id, subject_name, subject_code')
                            .eq('semester_id', semId)
                            .is('deleted_at', null)
                        ),
                        cachedFetch(cacheKeyBase + '_assign', () => {
                            let q = supabaseClient
                                .from('teacher_assignments')
                                .select('id, subject_id, batch_id, staff_admissions(snapshot_name)')
                                .eq('class_id', classId)
                                .eq('academic_year_id', yearId)
                                .is('deleted_at', null);
                            return q;
                        }),
                        supabaseClient.rpc('get_custom_attendance_matrix', {
                            p_institute_id: instId,
                            p_year_id: yearId,
                            p_class_id: classId,
                            p_batch_id: batchId || null,
                            p_from_date: fromDate,
                            p_to_date: toDate
                        }),
                        cachedFetch(cacheKeyBase + '_enrol', () => {
                            let eq = supabaseClient
                                .from('student_enrolments')
                                .select('id, student_admission_id, roll_no, student_admissions(id, snapshot_name, profile_id)')
                                .eq('class_id', classId)
                                .is('deleted_at', null);
                            if (instId) eq = eq.eq('institute_id', instId);
                            if (yearId) eq = eq.eq('academic_year_id', yearId);
                            return eq;
                        })
                    ]);

                    const subjects = subjRes.data || [];
                    if (subjects.length === 0) throw new Error("No subjects found for this semester");

                    // Resolve enrolments list with fallback if yearId doesn't match
                    let enrolmentsData = (enrolRes && enrolRes.data) || [];
                    if (enrolmentsData.length === 0) {
                        let retryQ = supabaseClient
                            .from('student_enrolments')
                            .select('id, student_admission_id, roll_no, student_admissions(id, snapshot_name, profile_id)')
                            .eq('class_id', classId)
                            .is('deleted_at', null);
                        if (instId) retryQ = retryQ.eq('institute_id', instId);
                        const retryRes = await retryQ;
                        if (retryRes.data && retryRes.data.length > 0) {
                            enrolmentsData = retryRes.data;
                        }
                    }

                    if (batchId && enrolmentsData.length > 0) {
                        try {
                            const { data: bStudents } = await supabaseClient
                                .from('student_batches')
                                .select('student_enrolment_id')
                                .eq('batch_id', batchId)
                                .is('deleted_at', null);
                            if (bStudents && bStudents.length > 0) {
                                const bSet = new Set(bStudents.map(b => b.student_enrolment_id));
                                enrolmentsData = enrolmentsData.filter(e => bSet.has(e.id));
                            }
                        } catch (bErr) {
                            console.warn("student_batches filter error:", bErr);
                        }
                    }

                    const assignments = assignRes.data || [];
                    const subjectTeacherMap = {};
                    assignments.forEach(a => {
                        const tName = a.staff_admissions?.snapshot_name || 'Unknown';
                        if (!subjectTeacherMap[a.subject_id]) {
                            subjectTeacherMap[a.subject_id] = new Set();
                        }
                        subjectTeacherMap[a.subject_id].add(tName);
                    });

                    // Fetch missing profile names if snapshot_name is null
                    const missingProfileIds = [...new Set(enrolmentsData.filter(e => !e.student_admissions?.snapshot_name && e.student_admissions?.profile_id).map(e => e.student_admissions.profile_id))];
                    const profileNameMap = {};
                    if (missingProfileIds.length > 0) {
                        try {
                            const { data: profs } = await supabaseClient.from('profiles').select('id, full_name').in('id', missingProfileIds);
                            (profs || []).forEach(p => { if (p.full_name) profileNameMap[p.id] = p.full_name; });
                        } catch (err) {
                            console.warn('Profile fetch warning:', err);
                        }
                    }

                    const enrolInfoMap = {};
                    enrolmentsData.forEach(e => {
                        const sName = e.student_admissions?.snapshot_name || profileNameMap[e.student_admissions?.profile_id] || (e.roll_no ? `Student ${e.roll_no}` : 'Student');
                        enrolInfoMap[e.id] = {
                            id: e.id,
                            student_admission_id: e.student_admission_id || e.id,
                            roll_no: e.roll_no || '',
                            name: sName
                        };
                    });

                    if (matrixRes.error) throw matrixRes.error;
                    const matrixData = matrixRes.data || [];

                    // Extract students, names and matrix summary directly from the RPC output + enrolInfoMap
                    const studentsMap = {};
                    const nameMap = {};
                    const summaryMap = {};

                    matrixData.forEach(row => {
                        const eInfo = enrolInfoMap[row.student_enrolment_id] || {};
                        const sName = row.student_name || eInfo.name || (row.roll_no ? `Student ${row.roll_no}` : 'Student');
                        const admId = eInfo.student_admission_id || row.student_admission_id || row.student_enrolment_id;
                        const roll = row.roll_no || eInfo.roll_no || '';

                        if (!studentsMap[row.student_enrolment_id]) {
                            studentsMap[row.student_enrolment_id] = {
                                id: row.student_enrolment_id,
                                student_admission_id: admId,
                                roll_no: roll,
                                name: sName
                            };
                        }
                        nameMap[row.student_enrolment_id] = sName;
                        nameMap[admId] = sName;

                        const key = row.student_enrolment_id + '|' + row.subject_id;
                        summaryMap[key] = { held: parseInt(row.held) || 0, att: parseInt(row.attended) || 0 };
                    });

                    // Ensure all enrolled students for this class/batch are present in the report
                    enrolmentsData.forEach(s => {
                        const admId = s.student_admission_id || s.id;
                        const sName = enrolInfoMap[s.id]?.name || s.student_admissions?.snapshot_name || (s.roll_no ? `Student ${s.roll_no}` : 'Student');
                        nameMap[s.id] = sName;
                        nameMap[admId] = sName;
                        if (!studentsMap[s.id]) {
                            studentsMap[s.id] = {
                                id: s.id,
                                student_admission_id: admId,
                                roll_no: s.roll_no || '',
                                name: sName
                            };
                        }
                    });

                    let enrolments = Object.values(studentsMap);
                    if (enrolments.length === 0) throw new Error("No students found for this class");

                    // Store for pagination and sorting
                    const students = enrolments.sort((a, b) => (a.roll_no || '').localeCompare(b.roll_no || '', undefined, { numeric: true, sensitivity: 'base' }));
                    saPageData = { originalStudents: students, students: students, subjects, summaryMap, nameMap, subjectTeacherMap, page: 0, perPage: 50, totalPages: Math.ceil(students.length / 50) };
                    window.saPageData = saPageData;
                    
                    // Reset Sort/Search state
                    saSortMode = 'default';
                    document.getElementById('sa-search').value = '';
                    const sortBtn = document.getElementById('sa-sort-btn');
                    sortBtn.style.background = 'transparent';
                    sortBtn.style.color = '';
                    sortBtn.style.borderColor = 'var(--border-light)';
                    document.getElementById('sa-sort-icon').setAttribute('data-lucide', 'arrow-down-az');
                    if (window.lucide) lucide.createIcons({ root: sortBtn });

                    // Visual Summary Logic
                    let safeCount = 0;
                    let dangerCount = 0;
                    students.forEach(student => {
                        let tHeld = 0, tAtt = 0;
                        subjects.forEach(subj => {
                            const key = student.id + '|' + subj.id;
                            const data = summaryMap[key] || { held: 0, att: 0 };
                            tHeld += data.held; tAtt += data.att;
                        });
                        const pct = tHeld > 0 ? (tAtt / tHeld) * 100 : 0;
                        if (tHeld > 0 && pct < 75) dangerCount++;
                        else if (tHeld > 0) safeCount++;
                    });
                    const totalCount = safeCount + dangerCount;
                    const safePct = totalCount > 0 ? (safeCount / totalCount) * 100 : 0;
                    const dangerPct = totalCount > 0 ? (dangerCount / totalCount) * 100 : 0;
                    
                    document.getElementById('sa-stat-safe').innerText = safeCount;
                    document.getElementById('sa-stat-danger').innerText = dangerCount;
                    document.getElementById('sa-bar-safe').style.width = safePct + '%';
                    document.getElementById('sa-bar-danger').style.width = dangerPct + '%';
                    document.getElementById('sa-visual-summary').style.display = 'block';

                    renderSAPage();
                    document.getElementById('student-attendance-table-card').style.display = 'block';

                } catch (e) {
                    if (e.message !== "No attendance data found in this date range" && e.message !== "Please select a Class" && e.message !== "Please select a Semester" && e.message !== "Please select From and To dates" && e.message !== "No subjects found for this semester" && e.message !== "No students found") {
                        console.error("Error", e);
                    }
                    const tableCard = document.getElementById('student-attendance-table-card');
                    tableCard.style.display = 'block';
                    tableCard.querySelector('tbody').innerHTML = `<tr><td colspan="100" style="text-align:center;color:var(--danger-color);padding:20px;">${e.message}</td></tr>`;
                    tableCard.querySelector('thead').innerHTML = '<tr><th>Attendance Register</th></tr>';
                    document.getElementById('sa-pagination').style.display = 'none';
                } finally {
                    btn.innerText = 'Generate Report';
                    btn.disabled = false;
                }
            }

            function renderSAPage() {
                const { students, subjects, summaryMap, nameMap, subjectTeacherMap, page, perPage, totalPages } = saPageData;
                const start = page * perPage;
                const pageStudents = students.slice(start, start + perPage);

                // Header matches Academic Summary exactly
                let thHtml = '<tr><th rowspan="2" class="sticky-col-0" style="position: sticky; top: 0; z-index: 12; background: var(--surface-color); border-bottom: 1px solid var(--border-color); text-align: center; width: 60px;">Sr. No.</th><th rowspan="2" class="sticky-col-1" style="position: sticky; top: 0; z-index: 12; background: var(--surface-color); border-bottom: 1px solid var(--border-color);">Roll No</th><th rowspan="2" class="sticky-col-2" style="position: sticky; top: 0; z-index: 12; background: var(--surface-color); border-bottom: 1px solid var(--border-color);">Student Name</th>';
                subjects.forEach(s => {
                    let teachers = 'No Teacher';
                    if (subjectTeacherMap[s.id] && subjectTeacherMap[s.id].size > 0) {
                        teachers = Array.from(subjectTeacherMap[s.id]).join(' / ');
                    }
                    thHtml += `<th colspan="3" style="position: sticky; top: 0; z-index: 10; background: var(--bg-color); border-left: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color); color: var(--text-main); font-weight: 700; font-size: 0.85rem; padding: 8px; height: 56px; box-sizing: border-box;">
                        <div style="line-height: 1.2; max-width: 200px; white-space: normal; overflow: hidden; text-overflow: ellipsis;" title="${s.subject_name} (${s.subject_code})">${s.subject_name} (${s.subject_code})</div>
                        <div style="font-size: 0.7rem; font-weight: 500; color: var(--text-muted); margin-top: 4px; max-width: 150px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${teachers}">${teachers}</div>
                    </th>`;
                });
                thHtml += '<th colspan="3" style="position: sticky; top: 0; z-index: 10; background: #eef2ff; color: var(--primary-color); border-left: 2px solid var(--primary-color); border-bottom: 1px solid var(--primary-color); font-weight: 800; font-size: 0.85rem; height: 56px; box-sizing: border-box;">OVERALL</th></tr><tr>';
                subjects.forEach(s => {
                    thHtml += `<th style="position: sticky; top: 55px; z-index: 10; background: var(--surface-color); border-left: 1px solid var(--border-color); font-size: 0.75rem; color: var(--text-muted); font-weight: 600; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">Held</th><th style="position: sticky; top: 55px; z-index: 10; background: var(--surface-color); font-size: 0.75rem; color: var(--text-muted); font-weight: 600; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">Att</th><th style="position: sticky; top: 55px; z-index: 10; background: var(--surface-color); font-size: 0.75rem; color: var(--text-main); font-weight: 700; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">%</th>`;
                });
                thHtml += '<th style="position: sticky; top: 55px; z-index: 10; background: var(--surface-color); border-left: 2px solid var(--primary-color); font-size: 0.75rem; color: var(--text-muted); font-weight: 700; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">Held</th><th style="position: sticky; top: 55px; z-index: 10; background: var(--surface-color); font-size: 0.75rem; color: var(--text-muted); font-weight: 700; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">Att</th><th style="position: sticky; top: 55px; z-index: 10; background: var(--surface-color); font-size: 0.75rem; color: var(--primary-color); font-weight: 800; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">%</th></tr>';

                const tableCard = document.getElementById('student-attendance-table-card');
                tableCard.querySelector('thead').innerHTML = thHtml;

                // Body matches Academic Summary exactly
                let tbHtml = '';
                if (pageStudents.length === 0) {
                    tbHtml = '<tr><td colspan="100" style="text-align:center;padding:20px;color:var(--text-muted);">No students found</td></tr>';
                } else {
                    pageStudents.forEach((student, index) => {
                        const sName = (nameMap && (nameMap[student.student_admission_id] || nameMap[student.id])) || student.name || 'Unknown';
                        let totalHeld = 0, totalAtt = 0;
                        let rowInnerHtml = '';
                        
                        subjects.forEach(subj => {
                            const key = student.id + '|' + subj.id;
                            const data = summaryMap[key] || { held: 0, att: 0 };
                            const p = data.held > 0 ? Math.round((data.att / data.held) * 100) : 0;
                            
                            let pBadge = '-';
                            if (data.held > 0) {
                                pBadge = p < 75 
                                    ? `<span style="color: var(--danger-color); font-weight: 800; cursor: help;" title="Defaulter: Attended ${data.att} out of ${data.held} sessions">${p}%</span>` 
                                    : `<span style="color: var(--success-color); font-weight: 700; cursor: help;" title="Attended ${data.att} out of ${data.held} sessions">${p}%</span>`;
                            }
                            
                            rowInnerHtml += `<td style="border-left: 1px solid var(--border-color); color: var(--text-muted); font-size: 0.85rem;" title="${data.held} Sessions Held">${data.held}</td>
                                       <td style="color: var(--text-main); font-weight: 600; font-size: 0.85rem;" title="${data.att} Sessions Attended">${data.att}</td>
                                       <td style="font-size: 0.85rem;">${pBadge}</td>`;
                            
                            totalHeld += data.held;
                            totalAtt += data.att;
                        });

                        const overallP = totalHeld > 0 ? Math.round((totalAtt / totalHeld) * 100) : 0;
                        let ovBadge = '-';
                        if (totalHeld > 0) {
                            if (overallP < 75) {
                                ovBadge = `<span style="background: var(--red-bg); color: var(--danger-color); padding: 4px 8px; border-radius: 6px; font-weight: 800; font-size: 0.8rem; cursor: help;" title="Defaulter: Attended ${totalAtt} out of ${totalHeld} total sessions">${overallP}%</span>`;
                            } else {
                                ovBadge = `<span style="background: var(--green-bg); color: var(--success-color); padding: 4px 8px; border-radius: 6px; font-weight: 800; font-size: 0.8rem; cursor: help;" title="Attended ${totalAtt} out of ${totalHeld} total sessions">${overallP}%</span>`;
                            }
                        }

                        const isDefaulter = (totalHeld > 0 && overallP < 75);
                        const rowBg = isDefaulter ? '#fef2f2' : 'transparent';
                        const stickyBg = isDefaulter ? '#fef2f2' : 'var(--surface-color)';
                        const cellBg = isDefaulter ? '#fef2f2' : 'var(--bg-color)';
                        const nameLinkColor = isDefaulter ? 'var(--danger-color)' : 'var(--primary-color)';
                        
                        tbHtml += `<tr style="background: ${rowBg}; border-bottom: 1px solid ${isDefaulter ? '#fca5a5' : 'var(--border-light)'};">
                            <td class="td-center sticky-col-0" style="background: ${stickyBg}; text-align: center; border-right: 1px solid var(--border-color);">${start + index + 1}</td>
                            <td class="td-left sticky-col-1" style="background: ${stickyBg}; border-right: 1px solid var(--border-color); font-family: monospace; font-size: 0.85rem;">${student.roll_no || '-'}</td>
                            <td class="td-left sticky-col-2" style="background: ${stickyBg}; font-weight:700; white-space:nowrap; border-right: 1px solid var(--border-color);">
                                <a href="javascript:void(0)" onclick="openStudentProfile('${student.id}')" style="color: ${nameLinkColor}; text-decoration: none; display: flex; align-items: center; gap: 6px;" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">
                                    ${isDefaulter ? '<i class="fa-solid fa-triangle-exclamation" style="font-size: 11px;"></i>' : '<i class="fa-solid fa-user-graduate" style="font-size: 11px;"></i>'} 
                                    ${sName}
                                </a>
                            </td>
                            ${rowInnerHtml}
                            <td style="border-left: 2px solid var(--primary-color); background: ${cellBg}; color: var(--text-muted); font-weight: 600;" title="Total Sessions Held">${totalHeld}</td>
                            <td style="background: ${cellBg}; color: var(--text-main); font-weight: 800;" title="Total Sessions Attended">${totalAtt}</td>
                            <td style="background: ${cellBg};">${ovBadge}</td>
                        </tr>`;
                    });
                }

                tableCard.querySelector('tbody').innerHTML = tbHtml;

                // Pagination
                const pagDiv = document.getElementById('sa-pagination');
                if (totalPages > 1) {
                    pagDiv.style.display = 'block';
                    document.getElementById('sa-page-info').textContent = `Page ${page + 1} of ${totalPages}`;
                    document.getElementById('sa-prev-btn').disabled = page === 0;
                    document.getElementById('sa-next-btn').disabled = page >= totalPages - 1;
                } else {
                    pagDiv.style.display = 'none';
                }
            }

            function saPrevPage() {
                if (saPageData.page > 0) { saPageData.page--; renderSAPage(); }
            }
            function saNextPage() {
                if (saPageData.page < saPageData.totalPages - 1) { saPageData.page++; renderSAPage(); }
            }

            let saSortMode = 'default';
            window.toggleSASort = function() {
                const btn = document.getElementById('sa-sort-btn');
                const icon = document.getElementById('sa-sort-icon');
                if (saSortMode === 'default') {
                    saSortMode = 'asc'; // lowest % first
                    btn.style.background = 'var(--primary-gradient-soft)';
                    btn.style.color = 'var(--primary-color)';
                    btn.style.borderColor = 'var(--primary-color)';
                    icon.setAttribute('data-lucide', 'arrow-up-narrow-wide');
                } else if (saSortMode === 'asc') {
                    saSortMode = 'desc'; // highest % first
                    icon.setAttribute('data-lucide', 'arrow-down-wide-narrow');
                } else {
                    saSortMode = 'default';
                    btn.style.background = 'transparent';
                    btn.style.color = '';
                    btn.style.borderColor = 'var(--border-light)';
                    icon.setAttribute('data-lucide', 'arrow-down-az');
                }
                if (window.lucide) lucide.createIcons({ root: btn });
                applySAFilters();
            }

            window.applySAFilters = function() {
                const searchVal = document.getElementById('sa-search').value.toLowerCase();
                if (!saPageData || !saPageData.originalStudents) return;
                
                let filtered = [...saPageData.originalStudents];
                
                if (searchVal) {
                    filtered = filtered.filter(s => {
                        const name = ((saPageData.nameMap && (saPageData.nameMap[s.student_admission_id] || saPageData.nameMap[s.id])) || s.name || '').toLowerCase();
                        const roll = (s.roll_no || '').toLowerCase();
                        return name.includes(searchVal) || roll.includes(searchVal);
                    });
                }
                
                if (saSortMode !== 'default') {
                    filtered.sort((a, b) => {
                        let aH = 0, aA = 0, bH = 0, bA = 0;
                        saPageData.subjects.forEach(subj => {
                            const aData = saPageData.summaryMap[a.id + '|' + subj.id] || { held: 0, att: 0 };
                            const bData = saPageData.summaryMap[b.id + '|' + subj.id] || { held: 0, att: 0 };
                            aH += aData.held; aA += aData.att;
                            bH += bData.held; bA += bData.att;
                        });
                        const aPct = aH > 0 ? (aA / aH) * 100 : 0;
                        const bPct = bH > 0 ? (bA / bH) * 100 : 0;
                        if (saSortMode === 'asc') return aPct - bPct;
                        return bPct - aPct;
                    });
                }
                
                saPageData.students = filtered;
                saPageData.page = 0;
                saPageData.totalPages = Math.ceil(filtered.length / saPageData.perPage);
                renderSAPage();
            }

            window.setSADateRange = function(range) {
                const today = new Date();
                let start = new Date();
                if (range === '7d') {
                    start.setDate(today.getDate() - 7);
                } else if (range === '30d') {
                    start.setDate(today.getDate() - 30);
                } else if (range === 'month') {
                    start = new Date(today.getFullYear(), today.getMonth(), 1);
                }
                document.getElementById('sa-to-date').value = today.toISOString().split('T')[0];
                document.getElementById('sa-from-date').value = start.toISOString().split('T')[0];
            }

            window.exportCustomAttendance = function(format = 'xlsx') {
                const cache = window.saPageData || (typeof saPageData !== 'undefined' ? saPageData : null);
                if (!cache || !cache.students || cache.students.length === 0) {
                    showToast('No attendance data to export. Please generate a report first.', 'warning');
                    return;
                }

                const { students, subjects, summaryMap, nameMap, subjectTeacherMap } = cache;

                // Header Row 1: Merged title headers
                const row1 = ['Sr. No.', 'Roll No', 'Student Name'];
                subjects.forEach(s => {
                    let teachers = 'No Teacher';
                    if (subjectTeacherMap && subjectTeacherMap[s.id] && subjectTeacherMap[s.id].size > 0) {
                        teachers = Array.from(subjectTeacherMap[s.id]).join(' / ');
                    }
                    const subjHeader = `${s.subject_name} (${s.subject_code}) [${teachers}]`;
                    row1.push(subjHeader, '', ''); // Colspan 3
                });
                row1.push('OVERALL', '', '');

                // Header Row 2: Sub-headers
                const row2 = ['', '', ''];
                subjects.forEach(() => {
                    row2.push('Held', 'Attended', 'Attendance %');
                });
                row2.push('Held', 'Attended', 'Attendance %');

                // Data rows for ALL students in dataset (not truncated to 50 rows)
                const dataRows = [];
                students.forEach((student, index) => {
                    const sName = (nameMap && (nameMap[student.student_admission_id] || nameMap[student.id])) || student.name || 'Unknown';
                    const row = [
                        index + 1,
                        student.roll_no || '',
                        sName
                    ];

                    let totalHeld = 0;
                    let totalAtt = 0;

                    subjects.forEach(subj => {
                        const key = student.id + '|' + subj.id;
                        const data = summaryMap[key] || { held: 0, att: 0 };
                        const p = data.held > 0 ? Math.round((data.att / data.held) * 100) : 0;
                        const pStr = data.held > 0 ? `${p}%` : '-';

                        row.push(data.held, data.att, pStr);
                        totalHeld += data.held;
                        totalAtt += data.att;
                    });

                    const overallP = totalHeld > 0 ? Math.round((totalAtt / totalHeld) * 100) : 0;
                    const overallStr = totalHeld > 0 ? `${overallP}%` : '-';
                    row.push(totalHeld, totalAtt, overallStr);

                    dataRows.push(row);
                });

                const fullSheetData = [row1, row2, ...dataRows];
                const ws = XLSX.utils.aoa_to_sheet(fullSheetData);

                // Apply header merges for Subject and Overall columns
                ws['!merges'] = [
                    { s: { r: 0, c: 0 }, e: { r: 1, c: 0 } }, // Sr. No
                    { s: { r: 0, c: 1 }, e: { r: 1, c: 1 } }, // Roll No
                    { s: { r: 0, c: 2 }, e: { r: 1, c: 2 } }, // Student Name
                ];
                let colIdx = 3;
                subjects.forEach(() => {
                    ws['!merges'].push({ s: { r: 0, c: colIdx }, e: { r: 0, c: colIdx + 2 } });
                    colIdx += 3;
                });
                // Overall merge
                ws['!merges'].push({ s: { r: 0, c: colIdx }, e: { r: 0, c: colIdx + 2 } });

                // Column widths
                const colWidths = [{ wch: 8 }, { wch: 12 }, { wch: 28 }];
                for (let c = 3; c < row1.length; c++) {
                    colWidths.push({ wch: 12 });
                }
                ws['!cols'] = colWidths;

                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, "Attendance Register");

                const selClass = document.getElementById('sa-class');
                const className = (selClass && selClass.options[selClass.selectedIndex]?.text) || 'Class';
                const cleanClassName = className.replace(/[^a-zA-Z0-9_-]/g, '_');
                const filename = `Student_Attendance_${cleanClassName}_${getTodayStr()}.${format === 'csv' ? 'csv' : 'xlsx'}`;

                if (format === 'csv') {
                    XLSX.writeFile(wb, filename, { bookType: 'csv' });
                    showToast(`Full CSV exported (${students.length} students): ${filename}`);
                } else {
                    XLSX.writeFile(wb, filename);
                    showToast(`Full Excel exported (${students.length} students): ${filename}`);
                }
            };

            window.printCustomAttendance = function() {
                const cache = window.saPageData || (typeof saPageData !== 'undefined' ? saPageData : null);
                if (!cache || !cache.students || cache.students.length === 0) {
                    showToast('No attendance data to print. Please generate a report first.', 'warning');
                    return;
                }
                const originalPerPage = saPageData.perPage;
                const originalPage = saPageData.page;
                saPageData.perPage = 999999;
                saPageData.page = 0;
                renderSAPage();
                setTimeout(() => {
                    window.print();
                    saPageData.perPage = originalPerPage;
                    saPageData.page = originalPage;
                    renderSAPage();
                }, 150);
            };

            async function generateUnifiedUnitReport(mode) {
                // mode is 'ur' (Custom Unit Report) or 'tdu' (Till Date Unit Report)
                const viewPrefix = mode === 'ur' ? 'unit-report' : 'till-date-unit';
                const prefix = mode === 'ur' ? 'ur' : 'tdu';
                
                const btn = document.querySelector(`#${viewPrefix}-view .btn-primary`);
                const originalBtnText = btn ? btn.innerText : 'Generate Report';
                if (btn) {
                    btn.innerText = 'Loading...';
                    btn.disabled = true;
                }

                const instId = document.getElementById('global-institute').value;
                const yearId = document.getElementById('global-academic-year').value;
                const semId = document.getElementById(`${prefix}-sem`).value;
                const classId = document.getElementById(`${prefix}-class`).value;
                const typeFilter = document.getElementById(`${prefix}-type`).value;
                const batchId = document.getElementById(`${prefix}-batch`).value;
                const deptId = mode === 'ur' ? document.getElementById('ur-dept').value : null;

                try {
                    if (!classId) throw new Error("Please select a Class");
                    if (!semId) throw new Error("Please select a Semester");

                    const cacheKeyBase = `${prefix}_${instId}_${yearId}_${semId}_${classId}_${typeFilter}_${batchId}`;

                    let subjQ = supabaseClient.from('subjects').select('id, subject_name, subject_code, subject_type').eq('semester_id', semId);
                    if (typeFilter) subjQ = subjQ.eq('subject_type', typeFilter);
                    const { data: subjects } = await cachedFetch(cacheKeyBase + '_subj', () => subjQ);

                    if (!subjects || subjects.length === 0) throw new Error("No subjects found for this semester");

                    const subjectMap = {};
                    const subjectIds = [];
                    subjects.forEach(s => {
                        subjectMap[s.id] = { name: s.subject_name, code: s.subject_code, assignIds: [], units: [], teachers: [] };
                        subjectIds.push(s.id);
                    });

                    let assignQ = supabaseClient.from('teacher_assignments')
                        .select('id, subject_id, profile_id')
                        .eq('institute_id', instId)
                        .eq('academic_year_id', yearId)
                        .in('subject_id', subjectIds)
                        .is('deleted_at', null);

                    if (mode === 'ur' && deptId) assignQ = assignQ.eq('department_id', deptId);
                    if (classId) assignQ = assignQ.eq('class_id', classId);

                    if (batchId) {
                        assignQ = assignQ.or(`batch_id.eq.${batchId},batch_id.is.null`);
                    }

                    const { data: assignments } = await cachedFetch(cacheKeyBase + '_assign', () => assignQ);

                    const profIds = assignments ? [...new Set(assignments.map(a => a.profile_id).filter(Boolean))] : [];
                    let profilesData = [];
                    if (profIds.length > 0) {
                        const { data: p } = await cachedFetch(cacheKeyBase + '_prof', () => supabaseClient.from('profiles').select('id, full_name').in('id', profIds));
                        if (p) profilesData = p;
                    }

                    if (assignments) {
                        assignments.forEach(a => {
                            const prof = profilesData.find(p => p.id === a.profile_id);
                            const tName = prof ? prof.full_name : 'Unknown';
                            if (subjectMap[a.subject_id]) {
                                subjectMap[a.subject_id].assignIds.push(a.id);
                                if (!subjectMap[a.subject_id].teachers.includes(tName)) {
                                    subjectMap[a.subject_id].teachers.push(tName);
                                }
                            }
                        });
                    }

                    const { data: units } = await cachedFetch(cacheKeyBase + '_units', () => supabaseClient.from('syllabus_units')
                        .select('id, subject_id, unit_no, unit_name, current_percent')
                        .in('subject_id', subjectIds)
                        .order('unit_no', { ascending: true }));

                    let maxUnits = 0;
                    let unitProgress = {};
                    if (units) {
                        units.forEach(u => {
                            if (subjectMap[u.subject_id]) {
                                subjectMap[u.subject_id].units.push(u);
                                if (u.unit_no > maxUnits) maxUnits = u.unit_no;
                            }
                            unitProgress[u.id] = parseFloat(u.current_percent) || 0;
                        });
                    }

                    if (maxUnits === 0) throw new Error("No syllabus units defined for these subjects");

                    let thHtml = '<tr><th style="text-align: left;">Subject</th><th style="text-align: left;">Teacher Name</th>';
                    for (let i = 1; i <= maxUnits; i++) {
                        thHtml += `<th>Unit ${i}</th>`;
                    }
                    thHtml += '<th>Overall</th></tr>';
                    document.querySelector(`#${viewPrefix}-view thead`).innerHTML = thHtml;

                    let tbHtml = '';
                    Object.values(subjectMap).forEach(s => {
                        tbHtml += `<tr><td class="td-left" style="font-weight:600;">${s.name} <br><small style="color:var(--text-muted);">${s.code}</small></td>`;
                        const teachersStr = s.teachers.length > 0 ? s.teachers.join(', ') : 'Not Assigned';
                        tbHtml += `<td class="td-left">${teachersStr}</td>`;
                        
                        let totalP = 0;
                        let count = 0;
                        
                        for (let i = 1; i <= maxUnits; i++) {
                            const u = s.units.find(un => un.unit_no === i);
                            if (u) {
                                const p = Math.min(100, unitProgress[u.id] || 0);
                                totalP += p;
                                count++;
                                const cls = p < 50 ? 'td-bad' : (p >= 100 ? 'td-good' : 'td-sub');
                                tbHtml += `<td class="${cls}">${p}%</td>`;
                            } else {
                                tbHtml += `<td style="color:#cbd5e1;">-</td>`;
                            }
                        }
                        
                        const avg = count > 0 ? Math.round(totalP / count) : 0;
                        const ovCls = avg < 50 ? 'td-bad' : (avg >= 100 ? 'td-good' : 'td-sub');
                        tbHtml += `<td class="td-overall ${ovCls}">${avg}%</td></tr>`;
                    });
                    
                    document.querySelector(`#${viewPrefix}-view tbody`).innerHTML = tbHtml;
                    document.getElementById(`${viewPrefix}-table-card`).style.display = 'block';

                } catch (e) {
                    console.error("Unit Report Error", e);
                    showToast(e.message, 'danger');
                } finally {
                    if (btn) {
                        btn.innerText = originalBtnText; // Keeps the original text, fixing the text mismatch bug
                        btn.disabled = false;
                    }
                    lucide.createIcons();
                }
            }

            async function generateUnitReport() { await generateUnifiedUnitReport('ur'); }
            async function generateTillDateUnitReport() { await generateUnifiedUnitReport('tdu'); }

            // --- LECTURE HISTORY ---
            // --- ORIGINAL TEACHER REPORT LOGIC ---
            async function loadLH2Teachers() {
                const deptId = document.getElementById('lh2-dept').value;
                const sel = document.getElementById('lh2-teacher');
                sel.innerHTML = '<option value="">Loading teachers...</option>';
                if (!deptId) {
                    sel.innerHTML = '<option value="">-- Select Teacher --</option>';
                    return;
                }
                try {
                    const { data, error } = await supabaseClient
                        .from('teacher_assignments')
                        .select('profile_id, profiles:profiles!teacher_assignments_profile_id_fkey(full_name)')
                        .eq('department_id', deptId)
                        .is('deleted_at', null);
                    if (error) throw error;

                    const uniqueMap = {};
                    (data || []).forEach(row => {
                        if (row.profile_id && row.profiles) {
                            uniqueMap[row.profile_id] = row.profiles.full_name;
                        }
                    });

                    let html = '<option value="">-- Select Teacher --</option>';
                    for (const [id, name] of Object.entries(uniqueMap)) {
                        html += `<option value="${id}">${name}</option>`;
                    }
                    sel.innerHTML = html;
                } catch (e) {
                    console.error(e);
                    sel.innerHTML = '<option value="">Error loading teachers</option>';
                }
            }

            async function loadLH2Report() {
                const teacherId = document.getElementById('lh2-teacher').value;
                const deptId = document.getElementById('lh2-dept').value;
                const startDate = document.getElementById('lh2-start-date').value || null;
                const endDate = document.getElementById('lh2-end-date').value || null;
                const container = document.getElementById('lh2-results-container');
                const teacherName = document.getElementById('lh2-teacher').options[document.getElementById('lh2-teacher').selectedIndex]?.text || '';

                if (!teacherId) {
                    showToast('Please select a teacher', 'danger');
                    return;
                }

                container.innerHTML = `<div style="padding:40px; text-align:center; color:var(--text-muted); font-size:0.85rem;">Loading...</div>`;

                try {
                    const rpcParams = { p_profile_id: teacherId };
                    if (startDate) rpcParams.p_start_date = startDate;
                    if (endDate) rpcParams.p_end_date = endDate;
                    const cacheKey = `lh2_${teacherId}_${startDate}_${endDate}`;
                    const { data, error } = await cachedFetch(cacheKey, () => supabaseClient.rpc('get_teacher_performance_report', rpcParams));

                    if (error) throw error;
                    if (!data || data.length === 0) {
                        container.innerHTML = `
                            <div style="text-align:center; padding:40px 20px; background:var(--surface-color); border-radius:12px; border:1px solid var(--border-light);">
                                <i data-lucide="user-x" size="24" style="color:var(--text-muted); margin-bottom:8px;"></i>
                                <p style="color:var(--text-muted); font-size:0.85rem; margin:0;">No assignments found for this teacher.</p>
                            </div>`;
                        lucide.createIcons({root: container});
                        return;
                    }

                    // Compute summary stats
                    let totalLectures = 0, totalAttWeighted = 0, totalSylWeighted = 0, assignCount = data.length;
                    data.forEach(row => {
                        const lec = row.total_lectures_conducted || 0;
                        totalLectures += lec;
                        totalAttWeighted += (row.average_attendance_percent || 0) * lec;
                        totalSylWeighted += (row.syllabus_completed_percent || 0);
                    });
                    const avgAtt = totalLectures > 0 ? Math.round(totalAttWeighted / totalLectures) : 0;
                    const avgSyl = assignCount > 0 ? Math.round(totalSylWeighted / assignCount) : 0;

                    let deptAvgAtt = 0;
                    if (deptId) {
                        const yearId = document.getElementById('global-academic-year')?.value || null;
                        const deptParams = { p_dept_id: deptId, p_academic_year_id: yearId };
                        if (startDate) deptParams.p_start_date = startDate;
                        if (endDate) deptParams.p_end_date = endDate;
                        try {
                            const { data: deptAvg } = await supabaseClient.rpc('get_dept_avg_attendance', deptParams);
                            if (deptAvg) deptAvgAtt = deptAvg;
                        } catch(e) { console.warn('Dept avg not available:', e); }
                    }

                    let html = '';

                    // Compact Summary Header with export buttons
                    html += `
                        <div style="background:var(--surface-color); border:1px solid var(--border-light); border-radius:12px; padding:14px 20px; margin-bottom:16px;">
                            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;">
                                <div style="display:flex; align-items:center; gap:10px;">
                                    <i data-lucide="user" size="18" style="color:var(--text-muted);"></i>
                                    <div>
                                        <div style="font-size:0.95rem; font-weight:700; color:var(--text-main);">${teacherName}</div>
                                        <div style="font-size:0.7rem; color:var(--text-muted);">${assignCount} assignment${assignCount !== 1 ? 's' : ''}</div>
                                    </div>
                                </div>
                                <div style="display:flex; gap:20px; align-items:center; font-size:0.78rem;">
                                    <div style="display:flex; align-items:center; gap:6px;">
                                        <i data-lucide="presentation" size="14" style="color:var(--text-muted);"></i>
                                        <span style="font-weight:700; color:var(--text-main);">${totalLectures}</span>
                                        <span style="color:var(--text-muted);">lectures</span>
                                    </div>
                                    <div style="width:1px; height:16px; background:var(--border-light);"></div>
                                    <div style="display:flex; align-items:center; gap:6px;">
                                        <i data-lucide="users" size="14" style="color:var(--text-muted);"></i>
                                        <span style="font-weight:700; color:${avgAtt >= 75 ? '#16a34a' : '#dc2626'};">${avgAtt}%</span>
                                        <span style="color:var(--text-muted);">att</span>
                                        ${deptAvgAtt ? `<span style="font-size:0.65rem; font-weight:600; padding:2px 6px; border-radius:10px; background:${avgAtt >= deptAvgAtt ? '#dcfce7' : '#fee2e2'}; color:${avgAtt >= deptAvgAtt ? '#16a34a' : '#dc2626'}; margin-left:4px;" title="Department Average: ${deptAvgAtt}%">${avgAtt >= deptAvgAtt ? '+' : ''}${avgAtt - deptAvgAtt}% vs Dept Avg</span>` : ''}
                                    </div>
                                    <div style="width:1px; height:16px; background:var(--border-light);"></div>
                                    <div style="display:flex; align-items:center; gap:6px;">
                                        <i data-lucide="book-open" size="14" style="color:var(--text-muted);"></i>
                                        <span style="font-weight:700; color:${avgSyl >= 50 ? '#16a34a' : '#dc2626'};">${avgSyl}%</span>
                                        <span style="color:var(--text-muted);">syl</span>
                                    </div>
                                </div>
                            </div>
                            <div style="display:flex; gap:8px; margin-top:12px; padding-top:12px; border-top:1px solid var(--border-light); flex-wrap:wrap;">
                                <button onclick="exportLH2TeacherLectureHistory('pdf')" style="display:flex; align-items:center; gap:5px; padding:6px 12px; border:1px solid var(--border-light); border-radius:8px; background:var(--surface-color); color:var(--text-main); font-size:0.72rem; font-weight:600; cursor:pointer; transition:background 0.15s;" onmouseenter="this.style.background='#f1f5f9'" onmouseleave="this.style.background='var(--surface-color)'">
                                    <i data-lucide="file-text" size="13" style="color:#dc2626;"></i> PDF
                                </button>
                                <button onclick="exportLH2TeacherLectureHistory('xlsx')" style="display:flex; align-items:center; gap:5px; padding:6px 12px; border:1px solid var(--border-light); border-radius:8px; background:var(--surface-color); color:var(--text-main); font-size:0.72rem; font-weight:600; cursor:pointer; transition:background 0.15s;" onmouseenter="this.style.background='#f1f5f9'" onmouseleave="this.style.background='var(--surface-color)'">
                                    <i data-lucide="file-spreadsheet" size="13" style="color:#16a34a;"></i> Excel
                                </button>
                                <button onclick="exportLH2TeacherLectureHistory('csv')" style="display:flex; align-items:center; gap:5px; padding:6px 12px; border:1px solid var(--border-light); border-radius:8px; background:var(--surface-color); color:var(--text-main); font-size:0.72rem; font-weight:600; cursor:pointer; transition:background 0.15s;" onmouseenter="this.style.background='#f1f5f9'" onmouseleave="this.style.background='var(--surface-color)'">
                                    <i data-lucide="file" size="13" style="color:#0ea5e9;"></i> CSV
                                </button>
                            </div>
                        </div>
                    `;

                    // Tree-like assignment rows grouped by Class -> Semester
                    const tree = {};
                    data.forEach(row => {
                        const c = row.class_name || 'Unknown Class';
                        const s = row.semester_name || 'Unknown Semester';
                        if (!tree[c]) tree[c] = {};
                        if (!tree[c][s]) tree[c][s] = [];
                        tree[c][s].push(row);
                    });

                    html += `<div style="background:var(--surface-color); border:1px solid var(--border-light); border-radius:12px; overflow:hidden;">`;

                    for (const [cls, sems] of Object.entries(tree)) {
                        html += `
                            <div style="background:#f8fafc; padding:10px 20px; font-weight:700; color:var(--text-main); font-size:0.9rem; border-bottom:1px solid var(--border-light); display:flex; align-items:center; gap:8px;">
                                <i data-lucide="building" size="14" style="color:var(--text-muted);"></i> ${cls}
                            </div>
                        `;
                        for (const [sem, rows] of Object.entries(sems)) {
                            html += `
                                <div style="padding:8px 20px 8px 35px; font-weight:600; color:var(--text-muted); font-size:0.75rem; text-transform:uppercase; letter-spacing:0.05em; border-bottom:1px solid var(--border-light); display:flex; align-items:center; gap:8px; background:#fff;">
                                    <i data-lucide="layers" size="12"></i> ${sem}
                                </div>
                            `;
                            rows.forEach((row, idx) => {
                                const attPct = row.total_lectures_conducted > 0 ? Math.round(row.average_attendance_percent || 0) : 0;
                                const sylPct = Math.min(100, Math.round(row.syllabus_completed_percent || 0));
                                const lectures = row.total_lectures_conducted || 0;
                                const isLast = idx === rows.length - 1;
                                const attClr = attPct >= 75 ? '#16a34a' : '#dc2626';
                                const sylClr = sylPct >= 50 ? '#16a34a' : '#dc2626';
                                const isLowAtt = attPct < 50;
                                const rowBg = isLowAtt ? '#fff1f2' : '#fff';
                                const borderLeft = isLowAtt ? '4px solid #ef4444' : 'none';
                                const safeSubj = (row.subject_name || 'Unknown').replace(/'/g, "\\'").replace(/"/g, '&quot;');
                                const safeCls = (row.class_name || 'Unknown Class').replace(/'/g, "\\'").replace(/"/g, '&quot;');

                                html += `
                                    <div style="display:flex; align-items:center; padding:10px 20px 10px 50px; gap:12px; border-bottom:${isLast ? 'none' : '1px solid var(--border-light)'}; border-left:${borderLeft}; font-size:0.82rem; transition:background 0.15s; background:${rowBg};" onmouseenter="this.style.background='#f8fafc'" onmouseleave="this.style.background='${rowBg}'">
                                        <!-- Tree connector -->
                                        <div style="display:flex; align-items:center; gap:0; flex-shrink:0; width:20px; position:relative; height:36px;">
                                            <div style="width:1px; height:${isLast ? '50%' : '100%'}; background:var(--border-light); position:absolute; top:0; left:1px;"></div>
                                            <div style="width:12px; height:1px; background:var(--border-color); position:absolute; top:50%; left:2px;"></div>
                                            <div style="width:6px; height:6px; border-radius:50%; background:var(--border-color); position:absolute; top:50%; left:14px; transform:translateY(-50%);"></div>
                                        </div>

                                        <!-- Subject + Batch -->
                                        <div style="flex:1; min-width:0;">
                                            <div style="font-weight:600; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:flex; align-items:center; gap:6px;" title="${row.subject_name || 'Unknown'}">
                                                ${row.subject_name || 'Unknown'}
                                                ${isLowAtt ? '<i data-lucide="alert-triangle" size="14" style="color:#ef4444;" title="Low Attendance Warning"></i>' : ''}
                                            </div>
                                            <div style="font-size:0.7rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${row.batch_name ? 'Batch: ' + row.batch_name : 'All Batches'}</div>
                                        </div>

                                        <!-- Lectures -->
                                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0; min-width:65px; justify-content:flex-end;" title="Total Lectures">
                                            <i data-lucide="hash" size="12" style="color:var(--text-muted); opacity:0.6;"></i>
                                            <span style="font-weight:700; color:var(--text-main);">${lectures}</span>
                                        </div>

                                        <!-- Attendance -->
                                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0; min-width:55px; justify-content:flex-end;" title="Average Attendance">
                                            <i data-lucide="users" size="12" style="color:var(--text-muted); opacity:0.6;"></i>
                                            <span style="font-weight:700; color:${attClr};">${attPct}%</span>
                                        </div>

                                        <!-- Syllabus -->
                                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0; min-width:55px; justify-content:flex-end;" title="Syllabus Completed">
                                            <i data-lucide="book-open" size="12" style="color:var(--text-muted); opacity:0.6;"></i>
                                            <span style="font-weight:700; color:${sylClr}; cursor:pointer; text-decoration:underline; text-decoration-style:dotted;" onclick="viewSyllabusProgress('${row.assignment_id}', '${safeSubj} - ${safeCls}')" title="View Syllabus Breakdown">${sylPct}%</span>
                                        </div>

                                        <button onclick="viewAssignmentHistory('${row.assignment_id}', '${safeSubj} - ${safeCls}')" style="background:none; border:none; padding:4px 8px; cursor:pointer; color:var(--primary-color); border-radius:4px; margin-left:12px; transition:background 0.2s;" onmouseenter="this.style.background='var(--primary-gradient-soft)'" onmouseleave="this.style.background='none'" title="View Lecture History">
                                            <i data-lucide="eye" size="14"></i>
                                        </button>
                                    </div>
                                `;
                            });
                        }
                    }

                    html += `</div>`;
                    container.innerHTML = html;
                    lucide.createIcons();

                } catch (e) {
                    console.error(e);
                    container.innerHTML = `
                        <div style="text-align:center; padding:40px 20px; background:var(--surface-color); border-radius:12px; border:1px solid var(--border-light);">
                            <i data-lucide="alert-triangle" size="22" style="color:#dc2626; margin-bottom:8px;"></i>
                            <p style="color:var(--text-muted); font-size:0.85rem; margin:0;">Failed to load teacher report.</p>
                        </div>`;
                    lucide.createIcons({root: container});
                }
            }

            // --- Teacher Lecture History Export (LH2) ---
            async function fetchLH2TeacherLectureHistory() {
                const teacherId = document.getElementById('lh2-teacher').value;
                const deptId = document.getElementById('lh2-dept').value;
                const startDate = document.getElementById('lh2-start-date').value || null;
                const endDate = document.getElementById('lh2-end-date').value || null;
                const teacherName = document.getElementById('lh2-teacher').options[document.getElementById('lh2-teacher').selectedIndex]?.text || 'Teacher';
                const deptName = document.getElementById('lh2-dept').options[document.getElementById('lh2-dept').selectedIndex]?.text || 'Department';

                if (!teacherId) {
                    showToast('Please select a teacher first', 'warning');
                    return null;
                }

                showToast('Fetching lecture history...', 'info');

                try {
                    // Get all teacher_assignments for this teacher
                    const { data: assignments, error: aErr } = await supabaseClient
                        .from('teacher_assignments')
                        .select('id, subject_id, subjects(subject_name), class_id, classes(class_name), batch_id, batches(batch_name)')
                        .eq('profile_id', teacherId)
                        .is('deleted_at', null);

                    if (aErr) throw aErr;
                    if (!assignments || assignments.length === 0) return { teacherName, deptName, records: [] };

                    const assignIds = assignments.map(a => a.id);
                    const assignMap = {};
                    assignments.forEach(a => {
                        assignMap[a.id] = {
                            subject: a.subjects?.subject_name || 'Unknown',
                            class: a.classes?.class_name || 'Unknown',
                            batch: a.batches?.batch_name || ''
                        };
                    });

                    // Get all sessions for these assignments with date filters applied
                    const allSessions = [];
                    const chunkSize = 20;
                    for (let i = 0; i < assignIds.length; i += chunkSize) {
                        const chunk = assignIds.slice(i, i + chunkSize);
                        let sQuery = supabaseClient
                            .from('attendance_sessions')
                            .select('id, teacher_assignment_id, attendance_date, start_time, end_time')
                            .in('teacher_assignment_id', chunk)
                            .eq('status', 'COMPLETED')
                            .is('deleted_at', null);

                        if (startDate) sQuery = sQuery.gte('attendance_date', startDate);
                        if (endDate) sQuery = sQuery.lte('attendance_date', endDate);

                        const { data: sessions, error: sErr } = await sQuery
                            .order('attendance_date', { ascending: false })
                            .order('start_time', { ascending: true });

                        if (sErr) throw sErr;
                        if (sessions) allSessions.push(...sessions);
                    }

                    // Get attendance counts for sessions in parallel
                    const sessionIds = allSessions.map(s => s.id);
                    const countMap = {};
                    const countChunkSize = 100;
                    const countPromises = [];
                    for (let i = 0; i < sessionIds.length; i += countChunkSize) {
                        const chunk = sessionIds.slice(i, i + countChunkSize);
                        countPromises.push(supabaseClient.rpc('get_session_attendance_counts', { p_session_ids: chunk }));
                    }
                    if (countPromises.length > 0) {
                        const countResults = await Promise.all(countPromises);
                        for (const res of countResults) {
                            if (res.error) throw res.error;
                            if (res.data) {
                                res.data.forEach(c => {
                                    countMap[c.session_id] = { P: parseInt(c.present_count) || 0, A: parseInt(c.absent_count) || 0 };
                                });
                            }
                        }
                    }

                    const rows = allSessions.map((s, i) => {
                        const aInfo = assignMap[s.teacher_assignment_id] || {};
                        const counts = countMap[s.id] || { P: 0, A: 0 };
                        const total = counts.P + counts.A;
                        const pct = total > 0 ? Math.round((counts.P / total) * 100) : 0;
                        return {
                            sr: i + 1,
                            date: s.attendance_date,
                            subject: aInfo.subject,
                            className: aInfo.class,
                            batch: aInfo.batch,
                            startTime: s.start_time ? formatTime12(s.start_time) : '-',
                            endTime: s.end_time ? formatTime12(s.end_time) : '-',
                            present: counts.P,
                            absent: counts.A,
                            pct: pct
                        };
                    });

                    // Sort by date desc, then time
                    rows.sort((a, b) => {
                        if (a.date !== b.date) return b.date.localeCompare(a.date);
                        return a.startTime.localeCompare(b.startTime);
                    });
                    rows.forEach((r, i) => r.sr = i + 1);

                    return { teacherName, deptName, records: rows };
                } catch (e) {
                    console.error('Teacher lecture history error:', e);
                    showToast('Failed to fetch lecture history', 'danger');
                    return null;
                }
            }

            window.exportLH2TeacherLectureHistory = async function(format) {
                const data = await fetchLH2TeacherLectureHistory();
                if (!data) return;
                if (data.records.length === 0) {
                    showToast('No lecture history found for this teacher', 'warning');
                    return;
                }

                const { teacherName, deptName, records } = data;

                if (format === 'xlsx' || format === 'csv') {
                    const excelData = records.map(r => ({
                        'Sr.No': r.sr,
                        'Date': r.date,
                        'Subject': r.subject,
                        'Class': r.className,
                        'Batch': r.batch || '-',
                        'Start Time': r.startTime,
                        'End Time': r.endTime,
                        'Present': r.present,
                        'Absent': r.absent,
                        'Attendance %': r.pct + '%'
                    }));

                    const ws = XLSX.utils.json_to_sheet(excelData);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, "Lecture History");

                    ws['!cols'] = [
                        {wch: 6}, {wch: 12}, {wch: 25}, {wch: 15}, {wch: 12},
                        {wch: 12}, {wch: 12}, {wch: 8}, {wch: 8}, {wch: 12}
                    ];

                    const ext = format === 'csv' ? 'csv' : 'xlsx';
                    const bookType = format === 'csv' ? 'csv' : 'xlsx';
                    XLSX.writeFile(wb, `${teacherName}_Lecture_History.${ext}`, { bookType });
                    showToast(`${ext.toUpperCase()} exported successfully`, 'success');

                } else if (format === 'pdf') {
                    showToast('Generating PDF...', 'info');

                    const wrapper = document.createElement('div');
                    wrapper.style.padding = '30px';
                    wrapper.style.background = '#fff';
                    wrapper.style.color = '#000';
                    wrapper.style.fontFamily = 'Inter, sans-serif';

                    let tableRows = '';
                    records.forEach(r => {
                        tableRows += `
                            <tr>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:center; font-size:12px; color:#475569;">${r.sr}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; font-size:12px; color:#0f172a; white-space:nowrap;">${r.date}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; font-size:12px; font-weight:600; color:#0f172a;">${r.subject}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; font-size:12px; color:#475569;">${r.className}${r.batch ? ' · ' + r.batch : ''}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; font-size:12px; color:#475569; white-space:nowrap;">${r.startTime} – ${r.endTime}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:center; font-size:12px; color:#16a34a; font-weight:700;">${r.present}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:center; font-size:12px; color:#dc2626; font-weight:700;">${r.absent}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:center; font-size:12px; font-weight:700; color:${r.pct >= 75 ? '#16a34a' : '#dc2626'};">${r.pct}%</td>
                            </tr>
                        `;
                    });

                    wrapper.innerHTML = `
                        <div style="text-align:center; margin-bottom:24px;">
                            <h2 style="margin:0 0 4px 0; font-size:18px; color:#0f172a;">${teacherName}</h2>
                            <p style="margin:0; font-size:13px; color:#64748b;">${deptName} Department · Lecture History</p>
                            <p style="margin:4px 0 0 0; font-size:11px; color:#94a3b8;">Generated on ${new Date().toLocaleDateString()} · ${records.length} sessions</p>
                        </div>
                        <table style="width:100%; border-collapse:collapse; font-size:12px;">
                            <thead>
                                <tr style="background:#f1f5f9;">
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:center; font-size:11px; width:40px;">Sr</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:left; font-size:11px;">Date</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:left; font-size:11px;">Subject</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:left; font-size:11px;">Class</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:left; font-size:11px;">Timing</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:center; font-size:11px; width:45px;">P</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:center; font-size:11px; width:45px;">A</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:center; font-size:11px; width:50px;">%</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${tableRows}
                            </tbody>
                        </table>
                    `;

                    wrapper.style.position = 'fixed';
                    wrapper.style.top = '0';
                    wrapper.style.left = '0';
                    wrapper.style.width = '800px';
                    wrapper.style.opacity = '0.01';
                    wrapper.style.zIndex = '-9999';
                    wrapper.style.pointerEvents = 'none';
                    document.body.appendChild(wrapper);

                    const opt = {
                        margin: [0.4, 0.3, 0.4, 0.3],
                        filename: `${teacherName}_Lecture_History.pdf`,
                        image: { type: 'jpeg', quality: 0.98 },
                        html2canvas: { scale: 2, useCORS: true },
                        jsPDF: { unit: 'in', format: 'a4', orientation: 'landscape' }
                    };

                    html2pdf().set(opt).from(wrapper).save().then(() => {
                        document.body.removeChild(wrapper);
                        showToast('PDF downloaded successfully', 'success');
                    }).catch(err => {
                        if (document.body.contains(wrapper)) document.body.removeChild(wrapper);
                        showToast('Error generating PDF', 'danger');
                        console.error(err);
                    });
                }
            };

            window.viewAssignmentHistory = async function(assignmentId, titleStr) {
                if (!assignmentId) return;
                
                // Create overlay modal
                const modalOverlay = document.createElement('div');
                modalOverlay.style.position = 'fixed';
                modalOverlay.style.top = '0';
                modalOverlay.style.left = '0';
                modalOverlay.style.width = '100vw';
                modalOverlay.style.height = '100vh';
                modalOverlay.style.background = 'rgba(15,23,42,0.4)';
                modalOverlay.style.backdropFilter = 'blur(4px)';
                modalOverlay.style.zIndex = '999999';
                modalOverlay.style.display = 'flex';
                modalOverlay.style.alignItems = 'center';
                modalOverlay.style.justifyContent = 'center';
                modalOverlay.style.animation = 'fadeIn 0.2s ease';

                const modalBox = document.createElement('div');
                modalBox.style.background = '#fff';
                modalBox.style.width = '96%';
                modalBox.style.maxWidth = '1200px';
                modalBox.style.height = '94vh';
                modalBox.style.maxHeight = '94vh';
                modalBox.style.borderRadius = '16px';
                modalBox.style.boxShadow = '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)';
                modalBox.style.display = 'flex';
                modalBox.style.flexDirection = 'column';
                modalBox.style.overflow = 'hidden';

                modalBox.innerHTML = `
                    <div style="padding:16px 24px; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; background:#f8fafc;">
                        <div>
                            <h3 style="margin:0; font-size:1.1rem; color:#0f172a; font-family:'Outfit',sans-serif;">Lecture History</h3>
                            <p style="margin:2px 0 0 0; font-size:0.75rem; color:#64748b;">${titleStr}</p>
                        </div>
                        <button id="close-assign-modal" style="background:none; border:none; cursor:pointer; color:#64748b; padding:4px; border-radius:8px; transition:background 0.2s;" onmouseenter="this.style.background='#e2e8f0'" onmouseleave="this.style.background='none'">
                            <i data-lucide="x" size="20"></i>
                        </button>
                    </div>
                    <div id="assign-history-content" style="padding:24px; overflow-y:auto; flex:1; max-height: calc(90vh - 70px);">
                        <div style="text-align:center; color:#64748b; font-size:0.85rem;">Loading lectures...</div>
                    </div>
                `;

                modalOverlay.appendChild(modalBox);
                document.body.appendChild(modalOverlay);
                lucide.createIcons({root: modalBox});

                document.getElementById('close-assign-modal').onclick = () => {
                    modalOverlay.style.animation = 'fadeOut 0.2s ease';
                    setTimeout(() => document.body.removeChild(modalOverlay), 180);
                };

                try {
                    const { data: sessions, error: sErr } = await supabaseClient
                        .from('attendance_sessions')
                        .select('id, attendance_date, start_time, end_time, topic, note, status')
                        .eq('teacher_assignment_id', assignmentId)
                        .eq('status', 'COMPLETED')
                        .is('deleted_at', null)
                        .order('attendance_date', { ascending: false })
                        .order('start_time', { ascending: true });

                    if (sErr) throw sErr;
                    
                    const contentDiv = document.getElementById('assign-history-content');
                    if (!sessions || sessions.length === 0) {
                        contentDiv.innerHTML = '<div style="text-align:center; padding:40px 20px; color:#64748b; font-size:0.85rem;">No completed lectures recorded for this assignment yet.</div>';
                        return;
                    }

                    const sessionIds = sessions.map(s => s.id);
                    const countMap = {};
                    const chunkSize = 20;
                    for (let i = 0; i < sessionIds.length; i += chunkSize) {
                        const chunk = sessionIds.slice(i, i + chunkSize);
                        try {
                            const { data: counts, error: rErr } = await supabaseClient
                                .rpc('get_session_attendance_counts', { p_session_ids: chunk });
                            
                            if (!rErr && counts) {
                                counts.forEach(c => {
                                    countMap[c.session_id] = { P: parseInt(c.present_count) || 0, A: parseInt(c.absent_count) || 0 };
                                });
                            }
                        } catch (e) {
                            console.warn("RPC get_session_attendance_counts warning:", e);
                        }
                    }

                    // Direct fallback for missing sessions
                    const missingSids = sessionIds.filter(sid => !countMap[sid]);
                    if (missingSids.length > 0) {
                        for (let i = 0; i < missingSids.length; i += 50) {
                            const mChunk = missingSids.slice(i, i + 50);
                            const { data: recs } = await supabaseClient
                                .from('attendance_records')
                                .select('attendance_session_id, status')
                                .in('attendance_session_id', mChunk)
                                .is('deleted_at', null);

                            if (recs) {
                                recs.forEach(r => {
                                    if (!countMap[r.attendance_session_id]) countMap[r.attendance_session_id] = { P: 0, A: 0 };
                                    if (r.status === 'PRESENT') countMap[r.attendance_session_id].P++;
                                    else if (r.status === 'ABSENT') countMap[r.attendance_session_id].A++;
                                });
                            }
                        }
                    }

                    const groupedByDate = {};
                    sessions.forEach(s => {
                        if (!groupedByDate[s.attendance_date]) groupedByDate[s.attendance_date] = [];
                        groupedByDate[s.attendance_date].push(s);
                    });

                    let treeHtml = `<div style="background:var(--surface-color); border:1px solid var(--border-light); border-radius:12px; overflow:hidden;">`;

                    for (const [date, lects] of Object.entries(groupedByDate)) {
                        const dateObj = new Date(date);
                        const dateStr = dateObj.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
                        
                        // Date Header
                        treeHtml += `
                            <div style="background:#f8fafc; padding:10px 20px; font-weight:700; color:var(--text-main); font-size:0.9rem; border-bottom:1px solid var(--border-light); display:flex; align-items:center; gap:8px;">
                                <i data-lucide="calendar" size="14" style="color:var(--primary-color);"></i> ${dateStr}
                                <span style="font-size:0.7rem; color:var(--text-muted); background:#e2e8f0; padding:2px 6px; border-radius:12px; margin-left:auto;">${lects.length} Lecture${lects.length > 1 ? 's' : ''}</span>
                            </div>
                        `;

                        lects.forEach((s, idx) => {
                            const counts = countMap[s.id] || { P: 0, A: 0 };
                            const total = counts.P + counts.A;
                            const pct = total > 0 ? Math.round((counts.P / total) * 100) : 0;
                            const attClr = pct >= 75 ? '#16a34a' : '#dc2626';
                            const timeStr = (s.start_time && s.end_time) ? `${formatTime12(s.start_time)} - ${formatTime12(s.end_time)}` : 'Unknown Time';
                            const isLast = idx === lects.length - 1;

                            treeHtml += `
                                <div style="display:flex; align-items:center; padding:10px 20px 10px 40px; gap:12px; border-bottom:${isLast ? 'none' : '1px solid var(--border-light)'}; font-size:0.85rem; transition:background 0.15s; background:#fff;" onmouseenter="this.style.background='#f1f5f9'" onmouseleave="this.style.background='#fff'">
                                    <!-- Tree connector -->
                                    <div style="display:flex; align-items:center; gap:0; flex-shrink:0; width:20px; position:relative; height:36px;">
                                        <div style="width:1px; height:${isLast ? '50%' : '100%'}; background:var(--border-light); position:absolute; top:0; left:1px;"></div>
                                        <div style="width:12px; height:1px; background:var(--border-color); position:absolute; top:50%; left:2px;"></div>
                                        <div style="width:6px; height:6px; border-radius:50%; background:var(--border-color); position:absolute; top:50%; left:14px; transform:translateY(-50%);"></div>
                                    </div>

                                    <!-- Timing & Details -->
                                    <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:4px;">
                                        <div style="display:flex; align-items:center; gap:8px;">
                                            <div style="background:#f1f5f9; padding:4px 8px; border-radius:6px; font-weight:600; color:var(--text-main); font-family:'SFMono-Regular',Consolas,monospace; font-size:0.8rem;">
                                                <i data-lucide="clock" size="12" style="color:var(--text-muted); margin-right:4px;"></i>${timeStr}
                                            </div>
                                            ${s.status === 'CANCELLED' ? '<span style="font-size:0.65rem; font-weight:700; padding:2px 6px; border-radius:10px; background:#fee2e2; color:#dc2626;">CANCELLED</span>' : ''}
                                            ${s.status === 'SCHEDULED' ? '<span style="font-size:0.65rem; font-weight:700; padding:2px 6px; border-radius:10px; background:#fef3c7; color:#d97706;">SCHEDULED</span>' : ''}
                                        </div>
                                        ${(s.topic || s.note) ? `
                                            <div style="display:flex; align-items:center; gap:6px; font-size:0.75rem; color:var(--text-muted); margin-top:2px;">
                                                <i data-lucide="book-open" size="12"></i>
                                                <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${(s.topic||'').replace(/"/g,'&quot;')} ${(s.note ? ' - '+s.note : '').replace(/"/g,'&quot;')}">
                                                    <span style="font-weight:600;">${s.topic || 'Topic not specified'}</span> ${s.note ? `<span style="opacity:0.7">&bull; ${s.note}</span>` : ''}
                                                </span>
                                            </div>
                                        ` : ''}
                                    </div>

                                    ${(s.status === 'COMPLETED' || s.status === 'PUBLISHED' || total > 0) ? `
                                        <!-- Attendance Present -->
                                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0; min-width:65px; justify-content:flex-end;" title="Present">
                                            <i data-lucide="check-circle" size="12" style="color:#16a34a; opacity:0.8;"></i>
                                            <span style="font-weight:700; color:#16a34a;">${counts.P} P</span>
                                        </div>

                                        <!-- Attendance Absent -->
                                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0; min-width:65px; justify-content:flex-end;" title="Absent">
                                            <i data-lucide="x-circle" size="12" style="color:#dc2626; opacity:0.8;"></i>
                                            <span style="font-weight:700; color:#dc2626;">${counts.A} A</span>
                                        </div>

                                        <!-- Overall % -->
                                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0; min-width:60px; justify-content:flex-end;" title="Overall Attendance %">
                                            <i data-lucide="pie-chart" size="12" style="color:var(--text-muted); opacity:0.8;"></i>
                                            <span style="font-weight:700; color:${attClr}; font-size:0.9rem;">${pct}%</span>
                                        </div>
                                    ` : `
                                        <div style="flex-shrink:0; color:var(--text-muted); font-size:0.75rem; font-style:italic; padding-right:10px;">No Attendance Data</div>
                                    `}
                                </div>
                            `;
                        });
                    }

                    treeHtml += `</div>`;
                    contentDiv.innerHTML = treeHtml;
                    lucide.createIcons({root: contentDiv});

                } catch (e) {
                    console.error(e);
                    document.getElementById('assign-history-content').innerHTML = '<div style="text-align:center; padding:40px 20px; color:#dc2626; font-size:0.85rem;">Error loading history.</div>';
                }
            };

            
async function loadTRTeachers() {
                const deptId = document.getElementById('tr-dept').value;
                const sel = document.getElementById('tr-teacher');
                sel.innerHTML = '<option value="">Loading teachers...</option>';
                if (!deptId) {
                    sel.innerHTML = '<option value="">-- Select Teacher --</option>';
                    return;
                }
                try {
                    const { data, error } = await supabaseClient
                        .from('teacher_assignments')
                        .select('profile_id, profiles:profiles!teacher_assignments_profile_id_fkey(full_name)')
                        .eq('department_id', deptId)
                        .is('deleted_at', null);
                    if (error) throw error;

                    const uniqueMap = {};
                    (data || []).forEach(row => {
                        if (row.profile_id && row.profiles) {
                            uniqueMap[row.profile_id] = row.profiles.full_name;
                        }
                    });

                    let html = '<option value="">-- Select Teacher --</option>';
                    for (const [id, name] of Object.entries(uniqueMap)) {
                        html += `<option value="${id}">${name}</option>`;
                    }
                    sel.innerHTML = html;
                } catch (e) {
                    console.error(e);
                    sel.innerHTML = '<option value="">Error loading teachers</option>';
                }
            }

            async function loadTeachersReport() {
                const teacherId = document.getElementById('tr-teacher').value;
                const deptId = document.getElementById('tr-dept').value;
                const startDate = document.getElementById('tr-start-date').value || null;
                const endDate = document.getElementById('tr-end-date').value || null;
                const container = document.getElementById('tr-results-container');
                const teacherName = document.getElementById('tr-teacher').options[document.getElementById('tr-teacher').selectedIndex]?.text || '';

                if (!teacherId) {
                    showToast('Please select a teacher', 'danger');
                    return;
                }

                container.innerHTML = `<div style="padding:40px; text-align:center; color:var(--text-muted); font-size:0.85rem;">Loading...</div>`;

                try {
                    const rpcParams = { p_profile_id: teacherId };
                    if (startDate) rpcParams.p_start_date = startDate;
                    if (endDate) rpcParams.p_end_date = endDate;
                    const cacheKey = `tr_${teacherId}_${startDate}_${endDate}`;
                    const { data, error } = await cachedFetch(cacheKey, () => supabaseClient.rpc('get_teacher_performance_report', rpcParams));

                    if (error) throw error;
                    if (!data || data.length === 0) {
                        container.innerHTML = `
                            <div style="text-align:center; padding:40px 20px; background:var(--surface-color); border-radius:12px; border:1px solid var(--border-light);">
                                <i data-lucide="user-x" size="24" style="color:var(--text-muted); margin-bottom:8px;"></i>
                                <p style="color:var(--text-muted); font-size:0.85rem; margin:0;">No assignments found for this teacher.</p>
                            </div>`;
                        lucide.createIcons({root: container});
                        return;
                    }

                    // Compute summary stats
                    let totalLectures = 0, totalAttWeighted = 0, totalSylWeighted = 0, assignCount = data.length;
                    data.forEach(row => {
                        const lec = row.total_lectures_conducted || 0;
                        totalLectures += lec;
                        totalAttWeighted += (row.average_attendance_percent || 0) * lec;
                        totalSylWeighted += (row.syllabus_completed_percent || 0);
                    });
                    const avgAtt = totalLectures > 0 ? Math.round(totalAttWeighted / totalLectures) : 0;
                    const avgSyl = assignCount > 0 ? Math.round(totalSylWeighted / assignCount) : 0;

                    let deptAvgAtt = 0;
                    if (deptId) {
                        const yearId = document.getElementById('global-academic-year')?.value || null;
                        const deptParams = { p_dept_id: deptId, p_academic_year_id: yearId };
                        if (startDate) deptParams.p_start_date = startDate;
                        if (endDate) deptParams.p_end_date = endDate;
                        try {
                            const { data: deptAvg } = await supabaseClient.rpc('get_dept_avg_attendance', deptParams);
                            if (deptAvg) deptAvgAtt = deptAvg;
                        } catch(e) { console.warn('Dept avg not available:', e); }
                    }

                    let html = '';

                    // Compact Summary Header with export buttons
                    html += `
                        <div style="background:var(--surface-color); border:1px solid var(--border-light); border-radius:12px; padding:14px 20px; margin-bottom:16px;">
                            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;">
                                <div style="display:flex; align-items:center; gap:10px;">
                                    <i data-lucide="user" size="18" style="color:var(--text-muted);"></i>
                                    <div>
                                        <div style="font-size:0.95rem; font-weight:700; color:var(--text-main);">${teacherName}</div>
                                        <div style="font-size:0.7rem; color:var(--text-muted);">${assignCount} assignment${assignCount !== 1 ? 's' : ''}</div>
                                    </div>
                                </div>
                                <div style="display:flex; gap:20px; align-items:center; font-size:0.78rem;">
                                    <div style="display:flex; align-items:center; gap:6px;">
                                        <i data-lucide="presentation" size="14" style="color:var(--text-muted);"></i>
                                        <span style="font-weight:700; color:var(--text-main);">${totalLectures}</span>
                                        <span style="color:var(--text-muted);">lectures</span>
                                    </div>
                                    <div style="width:1px; height:16px; background:var(--border-light);"></div>
                                    <div style="display:flex; align-items:center; gap:6px;">
                                        <i data-lucide="users" size="14" style="color:var(--text-muted);"></i>
                                        <span style="font-weight:700; color:${avgAtt >= 75 ? '#16a34a' : '#dc2626'};">${avgAtt}%</span>
                                        <span style="color:var(--text-muted);">att</span>
                                        ${deptAvgAtt ? `<span style="font-size:0.65rem; font-weight:600; padding:2px 6px; border-radius:10px; background:${avgAtt >= deptAvgAtt ? '#dcfce7' : '#fee2e2'}; color:${avgAtt >= deptAvgAtt ? '#16a34a' : '#dc2626'}; margin-left:4px;" title="Department Average: ${deptAvgAtt}%">${avgAtt >= deptAvgAtt ? '+' : ''}${avgAtt - deptAvgAtt}% vs Dept Avg</span>` : ''}
                                    </div>
                                    <div style="width:1px; height:16px; background:var(--border-light);"></div>
                                    <div style="display:flex; align-items:center; gap:6px;">
                                        <i data-lucide="book-open" size="14" style="color:var(--text-muted);"></i>
                                        <span style="font-weight:700; color:${avgSyl >= 50 ? '#16a34a' : '#dc2626'};">${avgSyl}%</span>
                                        <span style="color:var(--text-muted);">syl</span>
                                    </div>
                                </div>
                            </div>
                            <div style="display:flex; gap:8px; margin-top:12px; padding-top:12px; border-top:1px solid var(--border-light); flex-wrap:wrap;">
                                <button onclick="exportTRTeacherLectureHistory('pdf')" style="display:flex; align-items:center; gap:5px; padding:6px 12px; border:1px solid var(--border-light); border-radius:8px; background:var(--surface-color); color:var(--text-main); font-size:0.72rem; font-weight:600; cursor:pointer; transition:background 0.15s;" onmouseenter="this.style.background='#f1f5f9'" onmouseleave="this.style.background='var(--surface-color)'">
                                    <i data-lucide="file-text" size="13" style="color:#dc2626;"></i> PDF
                                </button>
                                <button onclick="exportTRTeacherLectureHistory('xlsx')" style="display:flex; align-items:center; gap:5px; padding:6px 12px; border:1px solid var(--border-light); border-radius:8px; background:var(--surface-color); color:var(--text-main); font-size:0.72rem; font-weight:600; cursor:pointer; transition:background 0.15s;" onmouseenter="this.style.background='#f1f5f9'" onmouseleave="this.style.background='var(--surface-color)'">
                                    <i data-lucide="file-spreadsheet" size="13" style="color:#16a34a;"></i> Excel
                                </button>
                                <button onclick="exportTRTeacherLectureHistory('csv')" style="display:flex; align-items:center; gap:5px; padding:6px 12px; border:1px solid var(--border-light); border-radius:8px; background:var(--surface-color); color:var(--text-main); font-size:0.72rem; font-weight:600; cursor:pointer; transition:background 0.15s;" onmouseenter="this.style.background='#f1f5f9'" onmouseleave="this.style.background='var(--surface-color)'">
                                    <i data-lucide="file" size="13" style="color:#0ea5e9;"></i> CSV
                                </button>
                            </div>
                        </div>
                    `;

                    // Tree-like assignment rows grouped by Class -> Semester
                    const tree = {};
                    data.forEach(row => {
                        const c = row.class_name || 'Unknown Class';
                        const s = row.semester_name || 'Unknown Semester';
                        if (!tree[c]) tree[c] = {};
                        if (!tree[c][s]) tree[c][s] = [];
                        tree[c][s].push(row);
                    });

                    html += `<div style="background:var(--surface-color); border:1px solid var(--border-light); border-radius:12px; overflow:hidden;">`;

                    for (const [cls, sems] of Object.entries(tree)) {
                        html += `
                            <div style="background:#f8fafc; padding:10px 20px; font-weight:700; color:var(--text-main); font-size:0.9rem; border-bottom:1px solid var(--border-light); display:flex; align-items:center; gap:8px;">
                                <i data-lucide="building" size="14" style="color:var(--text-muted);"></i> ${cls}
                            </div>
                        `;
                        for (const [sem, rows] of Object.entries(sems)) {
                            html += `
                                <div style="padding:8px 20px 8px 35px; font-weight:600; color:var(--text-muted); font-size:0.75rem; text-transform:uppercase; letter-spacing:0.05em; border-bottom:1px solid var(--border-light); display:flex; align-items:center; gap:8px; background:#fff;">
                                    <i data-lucide="layers" size="12"></i> ${sem}
                                </div>
                            `;
                            rows.forEach((row, idx) => {
                                const attPct = row.total_lectures_conducted > 0 ? Math.round(row.average_attendance_percent || 0) : 0;
                                const sylPct = Math.min(100, Math.round(row.syllabus_completed_percent || 0));
                                const lectures = row.total_lectures_conducted || 0;
                                const isLast = idx === rows.length - 1;
                                const attClr = attPct >= 75 ? '#16a34a' : '#dc2626';
                                const sylClr = sylPct >= 50 ? '#16a34a' : '#dc2626';
                                const isLowAtt = attPct < 50;
                                const rowBg = isLowAtt ? '#fff1f2' : '#fff';
                                const borderLeft = isLowAtt ? '4px solid #ef4444' : 'none';
                                const safeSubj = (row.subject_name || 'Unknown').replace(/'/g, "\\'").replace(/"/g, '&quot;');
                                const safeCls = (row.class_name || 'Unknown Class').replace(/'/g, "\\'").replace(/"/g, '&quot;');

                                html += `
                                    <div style="display:flex; align-items:center; padding:10px 20px 10px 50px; gap:12px; border-bottom:${isLast ? 'none' : '1px solid var(--border-light)'}; border-left:${borderLeft}; font-size:0.82rem; transition:background 0.15s; background:${rowBg};" onmouseenter="this.style.background='#f8fafc'" onmouseleave="this.style.background='${rowBg}'">
                                        <!-- Tree connector -->
                                        <div style="display:flex; align-items:center; gap:0; flex-shrink:0; width:20px; position:relative; height:36px;">
                                            <div style="width:1px; height:${isLast ? '50%' : '100%'}; background:var(--border-light); position:absolute; top:0; left:1px;"></div>
                                            <div style="width:12px; height:1px; background:var(--border-color); position:absolute; top:50%; left:2px;"></div>
                                            <div style="width:6px; height:6px; border-radius:50%; background:var(--border-color); position:absolute; top:50%; left:14px; transform:translateY(-50%);"></div>
                                        </div>

                                        <!-- Subject + Batch -->
                                        <div style="flex:1; min-width:0;">
                                            <div style="font-weight:600; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:flex; align-items:center; gap:6px;" title="${row.subject_name || 'Unknown'}">
                                                ${row.subject_name || 'Unknown'}
                                                ${isLowAtt ? '<i data-lucide="alert-triangle" size="14" style="color:#ef4444;" title="Low Attendance Warning"></i>' : ''}
                                            </div>
                                            <div style="font-size:0.7rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${row.batch_name ? 'Batch: ' + row.batch_name : 'All Batches'}</div>
                                        </div>

                                        <!-- Lectures -->
                                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0; min-width:65px; justify-content:flex-end;" title="Total Lectures">
                                            <i data-lucide="hash" size="12" style="color:var(--text-muted); opacity:0.6;"></i>
                                            <span style="font-weight:700; color:var(--text-main);">${lectures}</span>
                                        </div>

                                        <!-- Attendance -->
                                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0; min-width:55px; justify-content:flex-end;" title="Average Attendance">
                                            <i data-lucide="users" size="12" style="color:var(--text-muted); opacity:0.6;"></i>
                                            <span style="font-weight:700; color:${attClr};">${attPct}%</span>
                                        </div>

                                        <!-- Syllabus -->
                                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0; min-width:55px; justify-content:flex-end;" title="Syllabus Completed">
                                            <i data-lucide="book-open" size="12" style="color:var(--text-muted); opacity:0.6;"></i>
                                            <span style="font-weight:700; color:${sylClr}; cursor:pointer; text-decoration:underline; text-decoration-style:dotted;" onclick="viewSyllabusProgress('${row.assignment_id}', '${safeSubj} - ${safeCls}')" title="View Syllabus Breakdown">${sylPct}%</span>
                                        </div>

                                        <button onclick="viewAssignmentHistory('${row.assignment_id}', '${safeSubj} - ${safeCls}')" style="background:none; border:none; padding:4px 8px; cursor:pointer; color:var(--primary-color); border-radius:4px; margin-left:12px; transition:background 0.2s;" onmouseenter="this.style.background='var(--primary-gradient-soft)'" onmouseleave="this.style.background='none'" title="View Lecture History">
                                            <i data-lucide="eye" size="14"></i>
                                        </button>
                                    </div>
                                `;
                            });
                        }
                    }

                    html += `</div>`;
                    container.innerHTML = html;
                    lucide.createIcons();

                } catch (e) {
                    console.error(e);
                    container.innerHTML = `
                        <div style="text-align:center; padding:40px 20px; background:var(--surface-color); border-radius:12px; border:1px solid var(--border-light);">
                            <i data-lucide="alert-triangle" size="22" style="color:#dc2626; margin-bottom:8px;"></i>
                            <p style="color:var(--text-muted); font-size:0.85rem; margin:0;">Failed to load teacher report.</p>
                        </div>`;
                    lucide.createIcons({root: container});
                }
            }

            // --- Teacher Lecture History Export (TR) ---
            async function fetchTRTeacherLectureHistory() {
                const teacherId = document.getElementById('tr-teacher').value;
                const deptId = document.getElementById('tr-dept').value;
                const startDate = document.getElementById('tr-start-date').value || null;
                const endDate = document.getElementById('tr-end-date').value || null;
                const teacherName = document.getElementById('tr-teacher').options[document.getElementById('tr-teacher').selectedIndex]?.text || 'Teacher';
                const deptName = document.getElementById('tr-dept').options[document.getElementById('tr-dept').selectedIndex]?.text || 'Department';

                if (!teacherId) {
                    showToast('Please select a teacher first', 'warning');
                    return null;
                }

                showToast('Fetching lecture history...', 'info');

                try {
                    // Get all teacher_assignments for this teacher
                    const { data: assignments, error: aErr } = await supabaseClient
                        .from('teacher_assignments')
                        .select('id, subject_id, subjects(subject_name), class_id, classes(class_name), batch_id, batches(batch_name)')
                        .eq('profile_id', teacherId)
                        .is('deleted_at', null);

                    if (aErr) throw aErr;
                    if (!assignments || assignments.length === 0) return { teacherName, deptName, records: [] };

                    const assignIds = assignments.map(a => a.id);
                    const assignMap = {};
                    assignments.forEach(a => {
                        assignMap[a.id] = {
                            subject: a.subjects?.subject_name || 'Unknown',
                            class: a.classes?.class_name || 'Unknown',
                            batch: a.batches?.batch_name || ''
                        };
                    });

                    // Get all sessions for these assignments with date filters applied
                    const allSessions = [];
                    const chunkSize = 20;
                    for (let i = 0; i < assignIds.length; i += chunkSize) {
                        const chunk = assignIds.slice(i, i + chunkSize);
                        let sQuery = supabaseClient
                            .from('attendance_sessions')
                            .select('id, teacher_assignment_id, attendance_date, start_time, end_time')
                            .in('teacher_assignment_id', chunk)
                            .is('deleted_at', null);

                        if (startDate) sQuery = sQuery.gte('attendance_date', startDate);
                        if (endDate) sQuery = sQuery.lte('attendance_date', endDate);

                        const { data: sessions, error: sErr } = await sQuery
                            .order('attendance_date', { ascending: false })
                            .order('start_time', { ascending: true });

                        if (sErr) throw sErr;
                        if (sessions) allSessions.push(...sessions);
                    }

                    // Get attendance counts for sessions in parallel
                    const sessionIds = allSessions.map(s => s.id);
                    const countMap = {};
                    const countChunkSize = 100;
                    const countPromises = [];
                    for (let i = 0; i < sessionIds.length; i += countChunkSize) {
                        const chunk = sessionIds.slice(i, i + countChunkSize);
                        countPromises.push(supabaseClient.rpc('get_session_attendance_counts', { p_session_ids: chunk }));
                    }
                    if (countPromises.length > 0) {
                        const countResults = await Promise.all(countPromises);
                        for (const res of countResults) {
                            if (res.error) throw res.error;
                            if (res.data) {
                                res.data.forEach(c => {
                                    countMap[c.session_id] = { P: parseInt(c.present_count) || 0, A: parseInt(c.absent_count) || 0 };
                                });
                            }
                        }
                    }

                    const rows = allSessions.map((s, i) => {
                        const aInfo = assignMap[s.teacher_assignment_id] || {};
                        const counts = countMap[s.id] || { P: 0, A: 0 };
                        const total = counts.P + counts.A;
                        const pct = total > 0 ? Math.round((counts.P / total) * 100) : 0;
                        return {
                            sr: i + 1,
                            date: s.attendance_date,
                            subject: aInfo.subject,
                            className: aInfo.class,
                            batch: aInfo.batch,
                            startTime: s.start_time ? formatTime12(s.start_time) : '-',
                            endTime: s.end_time ? formatTime12(s.end_time) : '-',
                            present: counts.P,
                            absent: counts.A,
                            pct: pct
                        };
                    });

                    // Sort by date desc, then time
                    rows.sort((a, b) => {
                        if (a.date !== b.date) return b.date.localeCompare(a.date);
                        return a.startTime.localeCompare(b.startTime);
                    });
                    rows.forEach((r, i) => r.sr = i + 1);

                    return { teacherName, deptName, records: rows };
                } catch (e) {
                    console.error('Teacher lecture history error:', e);
                    showToast('Failed to fetch lecture history', 'danger');
                    return null;
                }
            }

            window.exportTRTeacherLectureHistory = async function(format) {
                const data = await fetchTRTeacherLectureHistory();
                if (!data) return;
                if (data.records.length === 0) {
                    showToast('No lecture history found for this teacher', 'warning');
                    return;
                }

                const { teacherName, deptName, records } = data;

                if (format === 'xlsx' || format === 'csv') {
                    const excelData = records.map(r => ({
                        'Sr.No': r.sr,
                        'Date': r.date,
                        'Subject': r.subject,
                        'Class': r.className,
                        'Batch': r.batch || '-',
                        'Start Time': r.startTime,
                        'End Time': r.endTime,
                        'Present': r.present,
                        'Absent': r.absent,
                        'Attendance %': r.pct + '%'
                    }));

                    const ws = XLSX.utils.json_to_sheet(excelData);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, "Lecture History");

                    ws['!cols'] = [
                        {wch: 6}, {wch: 12}, {wch: 25}, {wch: 15}, {wch: 12},
                        {wch: 12}, {wch: 12}, {wch: 8}, {wch: 8}, {wch: 12}
                    ];

                    const ext = format === 'csv' ? 'csv' : 'xlsx';
                    const bookType = format === 'csv' ? 'csv' : 'xlsx';
                    XLSX.writeFile(wb, `${teacherName}_Lecture_History.${ext}`, { bookType });
                    showToast(`${ext.toUpperCase()} exported successfully`, 'success');

                } else if (format === 'pdf') {
                    showToast('Generating PDF...', 'info');

                    const wrapper = document.createElement('div');
                    wrapper.style.padding = '30px';
                    wrapper.style.background = '#fff';
                    wrapper.style.color = '#000';
                    wrapper.style.fontFamily = 'Inter, sans-serif';

                    let tableRows = '';
                    records.forEach(r => {
                        tableRows += `
                            <tr>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:center; font-size:12px; color:#475569;">${r.sr}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; font-size:12px; color:#0f172a; white-space:nowrap;">${r.date}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; font-size:12px; font-weight:600; color:#0f172a;">${r.subject}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; font-size:12px; color:#475569;">${r.className}${r.batch ? ' · ' + r.batch : ''}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; font-size:12px; color:#475569; white-space:nowrap;">${r.startTime} – ${r.endTime}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:center; font-size:12px; color:#16a34a; font-weight:700;">${r.present}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:center; font-size:12px; color:#dc2626; font-weight:700;">${r.absent}</td>
                                <td style="padding:8px 10px; border:1px solid #e2e8f0; text-align:center; font-size:12px; font-weight:700; color:${r.pct >= 75 ? '#16a34a' : '#dc2626'};">${r.pct}%</td>
                            </tr>
                        `;
                    });

                    wrapper.innerHTML = `
                        <div style="text-align:center; margin-bottom:24px;">
                            <h2 style="margin:0 0 4px 0; font-size:18px; color:#0f172a;">${teacherName}</h2>
                            <p style="margin:0; font-size:13px; color:#64748b;">${deptName} Department · Lecture History</p>
                            <p style="margin:4px 0 0 0; font-size:11px; color:#94a3b8;">Generated on ${new Date().toLocaleDateString()} · ${records.length} sessions</p>
                        </div>
                        <table style="width:100%; border-collapse:collapse; font-size:12px;">
                            <thead>
                                <tr style="background:#f1f5f9;">
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:center; font-size:11px; width:40px;">Sr</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:left; font-size:11px;">Date</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:left; font-size:11px;">Subject</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:left; font-size:11px;">Class</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:left; font-size:11px;">Timing</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:center; font-size:11px; width:45px;">P</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:center; font-size:11px; width:45px;">A</th>
                                    <th style="padding:8px 10px; border:1px solid #cbd5e1; font-weight:700; text-align:center; font-size:11px; width:50px;">%</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${tableRows}
                            </tbody>
                        </table>
                    `;

                    wrapper.style.position = 'fixed';
                    wrapper.style.top = '0';
                    wrapper.style.left = '0';
                    wrapper.style.width = '800px';
                    wrapper.style.opacity = '0.01';
                    wrapper.style.zIndex = '-9999';
                    wrapper.style.pointerEvents = 'none';
                    document.body.appendChild(wrapper);

                    const opt = {
                        margin: [0.4, 0.3, 0.4, 0.3],
                        filename: `${teacherName}_Lecture_History.pdf`,
                        image: { type: 'jpeg', quality: 0.98 },
                        html2canvas: { scale: 2, useCORS: true },
                        jsPDF: { unit: 'in', format: 'a4', orientation: 'landscape' }
                    };

                    html2pdf().set(opt).from(wrapper).save().then(() => {
                        document.body.removeChild(wrapper);
                        showToast('PDF downloaded successfully', 'success');
                    }).catch(err => {
                        if (document.body.contains(wrapper)) document.body.removeChild(wrapper);
                        showToast('Error generating PDF', 'danger');
                        console.error(err);
                    });
                }
            };

            // Universal smart router for backward compatibility
            window.exportTeacherLectureHistory = function(format) {
                const lhTeacher = document.getElementById('lh2-teacher')?.value;
                const trTeacher = document.getElementById('tr-teacher')?.value;
                const lhActive = document.getElementById('lecture-history-view')?.classList.contains('active');
                if (lhActive || (lhTeacher && !trTeacher)) {
                    return window.exportLH2TeacherLectureHistory(format);
                }
                return window.exportTRTeacherLectureHistory(format);
            };

            window.viewAssignmentHistory = async function(assignmentId, titleStr) {
                if (!assignmentId) return;
                
                // Create overlay modal
                const modalOverlay = document.createElement('div');
                modalOverlay.style.position = 'fixed';
                modalOverlay.style.top = '0';
                modalOverlay.style.left = '0';
                modalOverlay.style.width = '100vw';
                modalOverlay.style.height = '100vh';
                modalOverlay.style.background = 'rgba(15,23,42,0.4)';
                modalOverlay.style.backdropFilter = 'blur(4px)';
                modalOverlay.style.zIndex = '999999';
                modalOverlay.style.display = 'flex';
                modalOverlay.style.alignItems = 'center';
                modalOverlay.style.justifyContent = 'center';
                modalOverlay.style.animation = 'fadeIn 0.2s ease';

                const modalBox = document.createElement('div');
                modalBox.style.background = '#fff';
                modalBox.style.width = '96%';
                modalBox.style.maxWidth = '1200px';
                modalBox.style.height = '94vh';
                modalBox.style.maxHeight = '94vh';
                modalBox.style.borderRadius = '16px';
                modalBox.style.boxShadow = '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)';
                modalBox.style.display = 'flex';
                modalBox.style.flexDirection = 'column';
                modalBox.style.overflow = 'hidden';

                modalBox.innerHTML = `
                    <div style="padding:16px 24px; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; background:#f8fafc;">
                        <div>
                            <h3 style="margin:0; font-size:1.1rem; color:#0f172a; font-family:'Outfit',sans-serif;">Lecture History</h3>
                            <p style="margin:2px 0 0 0; font-size:0.75rem; color:#64748b;">${titleStr}</p>
                        </div>
                        <button id="close-assign-modal" style="background:none; border:none; cursor:pointer; color:#64748b; padding:4px; border-radius:8px; transition:background 0.2s;" onmouseenter="this.style.background='#e2e8f0'" onmouseleave="this.style.background='none'">
                            <i data-lucide="x" size="20"></i>
                        </button>
                    </div>
                    <div id="assign-history-content" style="padding:24px; overflow-y:auto; flex:1; max-height: calc(90vh - 70px);">
                        <div style="text-align:center; color:#64748b; font-size:0.85rem;">Loading lectures...</div>
                    </div>
                `;

                modalOverlay.appendChild(modalBox);
                document.body.appendChild(modalOverlay);
                lucide.createIcons({root: modalBox});

                document.getElementById('close-assign-modal').onclick = () => {
                    modalOverlay.style.animation = 'fadeOut 0.2s ease';
                    setTimeout(() => document.body.removeChild(modalOverlay), 180);
                };

                try {
                    const { data: sessions, error: sErr } = await supabaseClient
                        .from('attendance_sessions')
                        .select('id, attendance_date, start_time, end_time, topic, note, status')
                        .eq('teacher_assignment_id', assignmentId)
                        .is('deleted_at', null)
                        .order('attendance_date', { ascending: false })
                        .order('start_time', { ascending: true });

                    if (sErr) throw sErr;
                    
                    const contentDiv = document.getElementById('assign-history-content');
                    if (!sessions || sessions.length === 0) {
                        contentDiv.innerHTML = '<div style="text-align:center; padding:40px 20px; color:#64748b; font-size:0.85rem;">No lectures recorded for this assignment yet.</div>';
                        return;
                    }

                    const sessionIds = sessions.map(s => s.id);
                    const countMap = {};
                    const chunkSize = 20;
                    for (let i = 0; i < sessionIds.length; i += chunkSize) {
                        const chunk = sessionIds.slice(i, i + chunkSize);
                        const { data: counts, error: rErr } = await supabaseClient
                            .rpc('get_session_attendance_counts', { p_session_ids: chunk });
                        
                        if (rErr) throw rErr;
                        if (counts) {
                            counts.forEach(c => {
                                countMap[c.session_id] = { P: parseInt(c.present_count) || 0, A: parseInt(c.absent_count) || 0 };
                            });
                        }
                    }

                    const groupedByDate = {};
                    sessions.forEach(s => {
                        if (!groupedByDate[s.attendance_date]) groupedByDate[s.attendance_date] = [];
                        groupedByDate[s.attendance_date].push(s);
                    });

                    let treeHtml = `<div style="background:var(--surface-color); border:1px solid var(--border-light); border-radius:12px; overflow:hidden;">`;

                    for (const [date, lects] of Object.entries(groupedByDate)) {
                        const dateObj = new Date(date);
                        const dateStr = dateObj.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
                        
                        // Date Header
                        treeHtml += `
                            <div style="background:#f8fafc; padding:10px 20px; font-weight:700; color:var(--text-main); font-size:0.9rem; border-bottom:1px solid var(--border-light); display:flex; align-items:center; gap:8px;">
                                <i data-lucide="calendar" size="14" style="color:var(--primary-color);"></i> ${dateStr}
                                <span style="font-size:0.7rem; color:var(--text-muted); background:#e2e8f0; padding:2px 6px; border-radius:12px; margin-left:auto;">${lects.length} Lecture${lects.length > 1 ? 's' : ''}</span>
                            </div>
                        `;

                        lects.forEach((s, idx) => {
                            const counts = countMap[s.id] || { P: 0, A: 0 };
                            const total = counts.P + counts.A;
                            const pct = total > 0 ? Math.round((counts.P / total) * 100) : 0;
                            const attClr = pct >= 75 ? '#16a34a' : '#dc2626';
                            const timeStr = (s.start_time && s.end_time) ? `${formatTime12(s.start_time)} - ${formatTime12(s.end_time)}` : 'Unknown Time';
                            const isLast = idx === lects.length - 1;

                            treeHtml += `
                                <div style="display:flex; align-items:center; padding:10px 20px 10px 40px; gap:12px; border-bottom:${isLast ? 'none' : '1px solid var(--border-light)'}; font-size:0.85rem; transition:background 0.15s; background:#fff;" onmouseenter="this.style.background='#f1f5f9'" onmouseleave="this.style.background='#fff'">
                                    <!-- Tree connector -->
                                    <div style="display:flex; align-items:center; gap:0; flex-shrink:0; width:20px; position:relative; height:36px;">
                                        <div style="width:1px; height:${isLast ? '50%' : '100%'}; background:var(--border-light); position:absolute; top:0; left:1px;"></div>
                                        <div style="width:12px; height:1px; background:var(--border-color); position:absolute; top:50%; left:2px;"></div>
                                        <div style="width:6px; height:6px; border-radius:50%; background:var(--border-color); position:absolute; top:50%; left:14px; transform:translateY(-50%);"></div>
                                    </div>

                                    <!-- Timing & Details -->
                                    <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:4px;">
                                        <div style="display:flex; align-items:center; gap:8px;">
                                            <div style="background:#f1f5f9; padding:4px 8px; border-radius:6px; font-weight:600; color:var(--text-main); font-family:'SFMono-Regular',Consolas,monospace; font-size:0.8rem;">
                                                <i data-lucide="clock" size="12" style="color:var(--text-muted); margin-right:4px;"></i>${timeStr}
                                            </div>
                                            ${s.status === 'CANCELLED' ? '<span style="font-size:0.65rem; font-weight:700; padding:2px 6px; border-radius:10px; background:#fee2e2; color:#dc2626;">CANCELLED</span>' : ''}
                                            ${s.status === 'SCHEDULED' ? '<span style="font-size:0.65rem; font-weight:700; padding:2px 6px; border-radius:10px; background:#fef3c7; color:#d97706;">SCHEDULED</span>' : ''}
                                        </div>
                                        ${(s.topic || s.note) ? `
                                            <div style="display:flex; align-items:center; gap:6px; font-size:0.75rem; color:var(--text-muted); margin-top:2px;">
                                                <i data-lucide="book-open" size="12"></i>
                                                <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${(s.topic||'').replace(/"/g,'&quot;')} ${(s.note ? ' - '+s.note : '').replace(/"/g,'&quot;')}">
                                                    <span style="font-weight:600;">${s.topic || 'Topic not specified'}</span> ${s.note ? `<span style="opacity:0.7">&bull; ${s.note}</span>` : ''}
                                                </span>
                                            </div>
                                        ` : ''}
                                    </div>

                                    ${(s.status === 'COMPLETED' || s.status === 'PUBLISHED' || total > 0) ? `
                                        <!-- Attendance Present -->
                                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0; min-width:65px; justify-content:flex-end;" title="Present">
                                            <i data-lucide="check-circle" size="12" style="color:#16a34a; opacity:0.8;"></i>
                                            <span style="font-weight:700; color:#16a34a;">${counts.P} P</span>
                                        </div>

                                        <!-- Attendance Absent -->
                                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0; min-width:65px; justify-content:flex-end;" title="Absent">
                                            <i data-lucide="x-circle" size="12" style="color:#dc2626; opacity:0.8;"></i>
                                            <span style="font-weight:700; color:#dc2626;">${counts.A} A</span>
                                        </div>

                                        <!-- Overall % -->
                                        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0; min-width:60px; justify-content:flex-end;" title="Overall Attendance %">
                                            <i data-lucide="pie-chart" size="12" style="color:var(--text-muted); opacity:0.8;"></i>
                                            <span style="font-weight:700; color:${attClr}; font-size:0.9rem;">${pct}%</span>
                                        </div>
                                    ` : `
                                        <div style="flex-shrink:0; color:var(--text-muted); font-size:0.75rem; font-style:italic; padding-right:10px;">No Attendance Data</div>
                                    `}
                                </div>
                            `;
                        });
                    }

                    treeHtml += `</div>`;
                    contentDiv.innerHTML = treeHtml;
                    lucide.createIcons({root: contentDiv});

                } catch (e) {
                    console.error(e);
                    document.getElementById('assign-history-content').innerHTML = '<div style="text-align:center; padding:40px 20px; color:#dc2626; font-size:0.85rem;">Error loading history.</div>';
                }
            };

            async function fetchDeptTeacherData() {
    const deptSelect = document.getElementById('tr-dept');
    const deptId = deptSelect.value;
    const deptName = deptSelect.options[deptSelect.selectedIndex]?.text || 'Department';
    const teacherDropdown = document.getElementById('tr-teacher');
    const yearId = document.getElementById('global-academic-year')?.value || null;
    
    if (!deptId) {
        showToast('Please select a department first', 'warning');
        return null;
    }

    showToast('Fetching data...', 'info');

    // 1. Fast Batch RPC (1 single query for all teachers in department)
    try {
        const cacheKey = `tr_dept_counts_${deptId}_${yearId}`;
        const { data: rpcData, error: rpcErr } = await cachedFetch(cacheKey, () => supabaseClient.rpc('get_dept_teacher_lecture_counts', {
            p_dept_id: deptId,
            p_academic_year_id: yearId
        }));

        if (!rpcErr && rpcData && rpcData.length > 0) {
            const results = rpcData.map(r => ({
                name: r.teacher_name || 'Unknown',
                count: parseInt(r.lecture_count, 10) || 0
            }));
            results.sort((a, b) => a.name.localeCompare(b.name));
            return { deptName, results };
        }
    } catch (e) {
        console.warn('Batch RPC not available, falling back to individual queries', e);
    }

    // 2. Fallback if RPC is not present
    const teachers = [];
    for (let i = 1; i < teacherDropdown.options.length; i++) {
        teachers.push({
            id: teacherDropdown.options[i].value,
            name: teacherDropdown.options[i].text
        });
    }

    if (teachers.length === 0) {
        showToast('No teachers found in this department', 'warning');
        return null;
    }

    const promises = teachers.map(async (t) => {
        try {
            const cacheKey = `tr_${t.id}`;
            const { data, error } = await cachedFetch(cacheKey, () => supabaseClient.rpc('get_teacher_performance_report', {
                p_profile_id: t.id
            }));
            
            let total = 0;
            if (data && !error) {
                total = data.reduce((sum, row) => sum + (parseInt(row.total_lectures_conducted) || 0), 0);
            }
            return { name: t.name, count: total };
        } catch (e) {
            return { name: t.name, count: 0 };
        }
    });

    const results = await Promise.all(promises);
    results.sort((a, b) => a.name.localeCompare(b.name));
    return { deptName, results };
}

async function downloadDeptTeacherPDF() {
    const data = await fetchDeptTeacherData();
    if (!data) return;
    
    showToast('Generating PDF...', 'info');

    const wrapper = document.createElement('div');
    wrapper.style.padding = '40px';
    wrapper.style.background = '#fff';
    wrapper.style.color = '#000';
    wrapper.style.fontFamily = 'Inter, sans-serif';

    let html = `
        <div style="text-align:center; margin-bottom:30px;">
            <h2 style="margin:0; font-family:'Outfit',sans-serif; color:#0f172a;">${data.deptName} Department</h2>
            <p style="margin:5px 0 0 0; color:#64748b; font-size:14px;">Teacher Lecture Count Report</p>
            <p style="margin:5px 0 0 0; color:#94a3b8; font-size:12px;">Generated on ${new Date().toLocaleDateString()}</p>
        </div>
        <table style="width:100%; border-collapse:collapse; font-size:14px;">
            <thead>
                <tr style="background:#f1f5f9;">
                    <th style="padding:12px; text-align:left; border:1px solid #cbd5e1; font-weight:600; width:60px;">Sr.No</th>
                    <th style="padding:12px; text-align:left; border:1px solid #cbd5e1; font-weight:600;">Teacher Name</th>
                    <th style="padding:12px; text-align:center; border:1px solid #cbd5e1; font-weight:600; width:150px;">Total Lectures</th>
                </tr>
            </thead>
            <tbody>
    `;

    data.results.forEach((res, index) => {
        html += `
            <tr>
                <td style="padding:12px; border:1px solid #cbd5e1; text-align:left; color:#334155;">${index + 1}</td>
                <td style="padding:12px; border:1px solid #cbd5e1; text-align:left; font-weight:500; color:#0f172a;">${res.name}</td>
                <td style="padding:12px; border:1px solid #cbd5e1; text-align:center; color:#334155; font-weight:600;">${res.count}</td>
            </tr>
        `;
    });

    html += `
            </tbody>
        </table>
    `;
    
    wrapper.innerHTML = html;
    
    // Append to DOM visibly but transparently to ensure 100% reliable rendering by html2canvas
    wrapper.style.position = 'fixed';
    wrapper.style.top = '0';
    wrapper.style.left = '0';
    wrapper.style.width = '800px';
    wrapper.style.opacity = '0.01'; // Sometimes absolute 0 causes culling in some browsers
    wrapper.style.zIndex = '-9999';
    wrapper.style.pointerEvents = 'none';
    document.body.appendChild(wrapper);

    const opt = {
        margin:       [0.5, 0.5, 0.5, 0.5],
        filename:     `${data.deptName}_Teacher_Lectures.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true },
        jsPDF:        { unit: 'in', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opt).from(wrapper).save().then(() => {
        document.body.removeChild(wrapper);
        showToast('PDF downloaded successfully', 'success');
    }).catch(err => {
        if(document.body.contains(wrapper)) document.body.removeChild(wrapper);
        showToast('Error generating PDF', 'danger');
        console.error(err);
    });
}

async function downloadDeptTeacherExcel() {
    const data = await fetchDeptTeacherData();
    if (!data) return;

    const excelData = data.results.map((res, i) => ({
        'Sr.No': i + 1,
        'Teacher Name': res.name,
        'Total Lectures': res.count
    }));

    const ws = XLSX.utils.json_to_sheet(excelData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Teachers");

    // Auto-size columns
    const wscols = [
        {wch: 8}, // Sr.No
        {wch: 35}, // Name
        {wch: 15}  // Lectures
    ];
    ws['!cols'] = wscols;

    XLSX.writeFile(wb, `${data.deptName}_Teacher_Lectures.xlsx`);
    showToast('Excel downloaded successfully', 'success');
}

// --- ATTENDANCE TRENDS ---
            function toggleCustomDates() {
                const val = document.getElementById('at-range').value;
                document.getElementById('at-custom-start-div').style.display = val === 'custom' ? 'block' : 'none';
                document.getElementById('at-custom-end-div').style.display = val === 'custom' ? 'block' : 'none';
            }

            async function loadAttendanceTrends() {
                const instId = document.getElementById('global-institute').value;
                const deptId = document.getElementById('at-dept').value;
                const rangeVal = document.getElementById('at-range').value;
                const container = document.getElementById('at-chart-container');

                let startDate, endDate;
                const today = new Date();
                endDate = today.toISOString().split('T')[0];

                if (rangeVal === 'custom') {
                    startDate = document.getElementById('at-start-date').value;
                    endDate = document.getElementById('at-end-date').value;
                    if (!startDate || !endDate) { showToast('Please select both dates', 'danger'); return; }
                } else if (rangeVal === 'all') {
                    startDate = '2020-01-01';
                } else {
                    const d = new Date();
                    d.setDate(d.getDate() - parseInt(rangeVal));
                    startDate = d.toISOString().split('T')[0];
                }

                container.innerHTML = '<div style="text-align:center; padding:40px; color:var(--text-muted);">Loading chart data...</div>';

                try {
                    const cacheKey = `at_${instId}_${deptId}_${startDate}_${endDate}`;
                    const { data, error } = await cachedFetch(cacheKey, () => supabaseClient.rpc('get_attendance_trends', {
                        p_institute_id: instId,
                        p_department_id: deptId || null,
                        p_start_date: startDate,
                        p_end_date: endDate
                    }));

                    if (error) throw error;
                    if (!data || data.length === 0) {
                        container.innerHTML = '<div style="text-align:center; padding:40px; color:var(--text-muted);">No attendance data found for this range.</div>';
                        return;
                    }

                    destroyChart('attendance-trends');
                    container.innerHTML = '';
                    container.style.display = 'block'; // Reset from flex center
                    const chartDiv = document.createElement('div');
                    chartDiv.id = 'at-apex-chart';
                    chartDiv.style.width = '100%';
                    chartDiv.style.minHeight = '400px';
                    container.appendChild(chartDiv);

                    const categories = data.map(d => d.attendance_date);
                    const presentData = data.map(d => d.total_present || 0);
                    const absentData = data.map(d => d.total_absent || 0);
                    const pctData = data.map(d => {
                        const total = (d.total_present || 0) + (d.total_absent || 0);
                        return total > 0 ? Math.round(((d.total_present || 0) / total) * 100) : 0;
                    });

                    chartInstances['attendance-trends'] = new ApexCharts(chartDiv, {
                        chart: { type: 'line', height: 400, toolbar: { show: true } },
                        series: [
                            { name: 'Attendance %', type: 'line', data: pctData },
                            { name: 'Present', type: 'column', data: presentData },
                            { name: 'Absent', type: 'column', data: absentData }
                        ],
                        xaxis: { categories: categories, labels: { rotate: -45, style: { fontSize: '11px' } } },
                        yaxis: [
                            { title: { text: 'Attendance %' }, min: 0, max: 100 },
                            { opposite: true, title: { text: 'Count' } }
                        ],
                        colors: ['#6366f1', '#22c55e', '#ef4444'],
                        stroke: { width: [3, 0, 0] },
                        plotOptions: { bar: { columnWidth: '50%' } },
                        tooltip: { shared: true }
                    });
                    chartInstances['attendance-trends'].render();

                } catch (e) {
                    console.error(e);
                    container.innerHTML = '<div style="color:var(--danger-color); text-align:center; padding: 20px;">Failed to load attendance trends.</div>';
                }
            }

            // --- SYLLABUS TRENDS ---
            function toggleCustomDatesST() {
                const val = document.getElementById('st-range').value;
                document.getElementById('st-custom-start-div').style.display = val === 'custom' ? 'block' : 'none';
                document.getElementById('st-custom-end-div').style.display = val === 'custom' ? 'block' : 'none';
            }

            async function loadSyllabusTrends() {
                const instId = document.getElementById('global-institute').value;
                const rangeVal = document.getElementById('st-range').value;
                const container = document.getElementById('st-chart-container');

                let startDate, endDate;
                const today = new Date();
                endDate = today.toISOString().split('T')[0];

                if (rangeVal === 'custom') {
                    startDate = document.getElementById('st-start-date').value;
                    endDate = document.getElementById('st-end-date').value;
                    if (!startDate || !endDate) { showToast('Please select both dates', 'danger'); return; }
                } else if (rangeVal === 'all') {
                    startDate = '2020-01-01';
                } else {
                    const d = new Date();
                    d.setDate(d.getDate() - parseInt(rangeVal));
                    startDate = d.toISOString().split('T')[0];
                }

                container.innerHTML = '<div style="text-align:center; padding:40px; color:var(--text-muted);">Loading chart data...</div>';

                try {
                    const cacheKey = `st_${instId}_${startDate}_${endDate}`;
                    const { data, error } = await cachedFetch(cacheKey, () => supabaseClient.rpc('get_syllabus_trends', {
                        p_institute_id: instId,
                        p_start_date: startDate,
                        p_end_date: endDate
                    }));

                    if (error) throw error;
                    if (!data || data.length === 0) {
                        container.innerHTML = '<div style="text-align:center; padding:40px; color:var(--text-muted);">No syllabus data found for this range.</div>';
                        return;
                    }

                    destroyChart('syllabus-trends');
                    container.innerHTML = '';
                    container.style.display = 'block'; // Reset from flex center
                    const chartDiv = document.createElement('div');
                    chartDiv.id = 'st-apex-chart';
                    chartDiv.style.width = '100%';
                    chartDiv.style.minHeight = '400px';
                    container.appendChild(chartDiv);

                    const categories = data.map(d => d.progress_date);
                    const avgData = data.map(d => Math.min(100, Math.round(d.avg_completion_percent || 0)));

                    chartInstances['syllabus-trends'] = new ApexCharts(chartDiv, {
                        chart: { type: 'area', height: 400, toolbar: { show: true } },
                        series: [{ name: 'Avg Syllabus Completion %', data: avgData }],
                        xaxis: { categories: categories, labels: { rotate: -45, style: { fontSize: '11px' } } },
                        yaxis: { title: { text: 'Completion %' }, min: 0, max: 100 },
                        colors: ['#8b5cf6'],
                        stroke: { curve: 'smooth', width: 3 },
                        fill: { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: 0.5, opacityTo: 0.1 } },
                        tooltip: { y: { formatter: v => v + '%' } }
                    });
                    chartInstances['syllabus-trends'].render();

                } catch (e) {
                    console.error(e);
                    container.innerHTML = '<div style="color:var(--danger-color); text-align:center; padding: 20px;">Failed to load syllabus trends.</div>';
                }
            }

            window.viewSyllabusProgress = async function(assignmentId, titleStr) {
                if (!assignmentId) return;
                
                const modalOverlay = document.createElement('div');
                modalOverlay.style.position = 'fixed';
                modalOverlay.style.top = '0';
                modalOverlay.style.left = '0';
                modalOverlay.style.width = '100vw';
                modalOverlay.style.height = '100vh';
                modalOverlay.style.background = 'rgba(15,23,42,0.4)';
                modalOverlay.style.backdropFilter = 'blur(4px)';
                modalOverlay.style.zIndex = '999999';
                modalOverlay.style.display = 'flex';
                modalOverlay.style.alignItems = 'center';
                modalOverlay.style.justifyContent = 'center';
                modalOverlay.style.animation = 'fadeIn 0.2s ease';

                const modalBox = document.createElement('div');
                modalBox.style.background = '#fff';
                modalBox.style.width = '90%';
                modalBox.style.maxWidth = '600px';
                modalBox.style.maxHeight = '80vh';
                modalBox.style.borderRadius = '16px';
                modalBox.style.boxShadow = '0 20px 25px -5px rgba(0,0,0,0.1)';
                modalBox.style.display = 'flex';
                modalBox.style.flexDirection = 'column';
                modalBox.style.overflow = 'hidden';

                modalBox.innerHTML = `
                    <div style="padding:16px 24px; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; background:#f8fafc;">
                        <div>
                            <h3 style="margin:0; font-size:1.1rem; color:#0f172a; font-family:'Outfit',sans-serif;">Syllabus Progress Breakdown</h3>
                            <p style="margin:2px 0 0 0; font-size:0.75rem; color:#64748b;">${titleStr}</p>
                        </div>
                        <button id="close-syl-modal" style="background:none; border:none; cursor:pointer; color:#64748b; padding:4px; border-radius:8px; transition:background 0.2s;" onmouseenter="this.style.background='#e2e8f0'" onmouseleave="this.style.background='none'">
                            <i data-lucide="x" size="20"></i>
                        </button>
                    </div>
                    <div id="syl-history-content" style="padding:24px; overflow-y:auto; flex:1; max-height: calc(80vh - 70px);">
                        <div style="text-align:center; color:#64748b; font-size:0.85rem;">Loading syllabus...</div>
                    </div>
                `;

                modalOverlay.appendChild(modalBox);
                document.body.appendChild(modalOverlay);
                lucide.createIcons({root: modalBox});

                document.getElementById('close-syl-modal').onclick = () => {
                    modalOverlay.style.animation = 'fadeOut 0.2s ease';
                    setTimeout(() => document.body.removeChild(modalOverlay), 180);
                };

                try {
                    // Fetch syllabus units and progress
                    // 1. Get the subject id from assignment
                    const { data: assignData } = await supabaseClient
                        .from('teacher_assignments')
                        .select('subject_id')
                        .eq('id', assignmentId)
                        .single();

                    if (!assignData) throw new Error('Assignment not found');

                    // 2. Get units
                    const { data: units } = await supabaseClient
                        .from('syllabus_units')
                        .select('id, unit_name, unit_no')
                        .eq('subject_id', assignData.subject_id)
                        .is('deleted_at', null)
                        .order('unit_no', {ascending: true});

                    if (!units || units.length === 0) {
                         document.getElementById('syl-history-content').innerHTML = '<div style="text-align:center; padding:40px 20px; color:#64748b; font-size:0.85rem;">No syllabus units found for this subject.</div>';
                         return;
                    }

                    // 3. Get max progress for this assignment
                    const { data: progress } = await supabaseClient
                        .from('syllabus_progress')
                        .select('unit_id, total_percent')
                        .eq('teacher_assignment_id', assignmentId)
                        .is('deleted_at', null);

                    const progMap = {};
                    (progress || []).forEach(p => {
                        if (!progMap[p.unit_id]) progMap[p.unit_id] = 0;
                        if (p.total_percent > progMap[p.unit_id]) progMap[p.unit_id] = p.total_percent;
                    });

                    let treeHtml = `<div style="background:var(--surface-color); border:1px solid var(--border-light); border-radius:12px; overflow:hidden;">`;
                    
                    units.forEach((u, idx) => {
                        const pct = Math.min(100, Math.round(progMap[u.id] || 0));
                        const isLast = idx === units.length - 1;
                        const isComplete = pct === 100;
                        const barColor = isComplete ? '#16a34a' : (pct > 0 ? '#0ea5e9' : '#cbd5e1');

                        treeHtml += `
                            <div style="padding:16px 20px; border-bottom:${isLast ? 'none' : '1px solid var(--border-light)'}; transition:background 0.15s;" onmouseenter="this.style.background='#f8fafc'" onmouseleave="this.style.background='transparent'">
                                <div style="display:flex; justify-content:space-between; margin-bottom:8px; align-items:center;">
                                    <div style="font-size:0.85rem; font-weight:600; color:var(--text-main); display:flex; align-items:center; gap:8px;">
                                        <div style="width:24px; height:24px; background:${isComplete ? '#dcfce7' : '#f1f5f9'}; color:${isComplete ? '#16a34a' : '#64748b'}; border-radius:6px; display:flex; align-items:center; justify-content:center; font-size:0.75rem;">${u.unit_no}</div>
                                        ${u.unit_name}
                                    </div>
                                    <div style="font-weight:700; color:${barColor}; font-size:0.85rem;">${pct}%</div>
                                </div>
                                <div style="width:100%; height:6px; background:#e2e8f0; border-radius:3px; overflow:hidden;">
                                    <div style="height:100%; background:${barColor}; width:${pct}%; border-radius:3px; transition:width 0.5s ease;"></div>
                                </div>
                            </div>
                        `;
                    });

                    treeHtml += `</div>`;
                    document.getElementById('syl-history-content').innerHTML = treeHtml;

                } catch (e) {
                    console.error(e);
                    document.getElementById('syl-history-content').innerHTML = '<div style="text-align:center; padding:40px 20px; color:#dc2626; font-size:0.85rem;">Error loading syllabus breakdown.</div>';
                }
            };


window.loadLH2Teachers = typeof loadLH2Teachers !== 'undefined' ? loadLH2Teachers : window.loadLH2Teachers;
window.loadLH2Report = typeof loadLH2Report !== 'undefined' ? loadLH2Report : window.loadLH2Report;
window.loadTRTeachers = typeof loadTRTeachers !== 'undefined' ? loadTRTeachers : window.loadTRTeachers;
window.loadTeachersReport = typeof loadTeachersReport !== 'undefined' ? loadTeachersReport : window.loadTeachersReport;

// ==========================================
// MASTER MARKS & ATTENDANCE REPORT LOGIC
// ==========================================
let masterReportData = [];
let masterReportHeaders = []; // { id, name, exams: [{id, name, max}] }
let mmrDefaultersOnly = false;

async function generateMasterMarksReport() {
    const yearId = document.getElementById('mmr-year')?.value;
    const classId = document.getElementById('mmr-class')?.value;
    const semId = document.getElementById('mmr-sem')?.value || null;
    const batchId = document.getElementById('mmr-batch')?.value || null;

    if (!yearId || !classId) {
        showToast("Please select Academic Year and Class", "error");
        return;
    }

    const tableCard = document.getElementById('master-marks-table-card');
    const tableContainer = document.getElementById('master-marks-table-container');
    const statsContainer = document.getElementById('mmr-stats-container');
    tableCard.style.display = 'block';
    if (statsContainer) statsContainer.style.display = 'none';
    tableContainer.innerHTML = '<div style="padding:40px; text-align:center;"><i class="fa-solid fa-spinner fa-spin fa-2x" style="color:var(--primary-color);"></i><br><br>Generating Master Report (Entire Semester Data)...</div>';

    try {
        const { students, scheduledExams } = await fetchMasterMarksDirectly(classId, yearId, semId, batchId);
        masterReportData = students || [];
        
        // Build the pivot headers from both scheduled exams and recorded student marks
        const subjectMap = {}; // subjectId -> { name, exams: { examId -> {name, max} } }
        
        // 1. From scheduled exams for this class
        (scheduledExams || []).forEach(es => {
            if (!subjectMap[es.subject_id]) {
                subjectMap[es.subject_id] = { name: es.subject_name, exams: {} };
            }
            if (!subjectMap[es.subject_id].exams[es.exam_id]) {
                subjectMap[es.subject_id].exams[es.exam_id] = { name: es.exam_name, max: es.max_marks };
            }
        });

        // 2. From actual marks data
        masterReportData.forEach(student => {
            if (student.marks_data && Array.isArray(student.marks_data)) {
                student.marks_data.forEach(m => {
                    if (!subjectMap[m.subject_id]) {
                        subjectMap[m.subject_id] = { name: m.subject_name, exams: {} };
                    }
                    if (!subjectMap[m.subject_id].exams[m.exam_id]) {
                        subjectMap[m.subject_id].exams[m.exam_id] = { name: m.exam_name, max: m.max_marks };
                    }
                });
            }
        });
        
        masterReportHeaders = Object.keys(subjectMap).map(subjId => {
            const subj = subjectMap[subjId];
            const examsList = Object.keys(subj.exams).map(exId => ({
                id: exId,
                name: subj.exams[exId].name,
                max: subj.exams[exId].max
            })).sort((a,b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
            
            return { id: subjId, name: subj.name, exams: examsList };
        }).sort((a,b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

        // Update KPI Stats Cards
        updateMMRStats(batchId);

        renderMasterMarksTable();

        if (window.lucide) window.lucide.createIcons();

    } catch (err) {
        console.error("Master Marks Report error:", err);
        showToast("Notice: " + (err.message || "Failed to load report"), "error");
        tableContainer.innerHTML = '<div style="padding:40px; text-align:center; color:red;">Failed to load report: ' + (err.message || 'Unknown error') + '</div>';
    }
}

function updateMMRStats(batchId) {
    const statsContainer = document.getElementById('mmr-stats-container');
    if (!statsContainer) return;

    if (!masterReportData || masterReportData.length === 0) {
        statsContainer.style.display = 'none';
        return;
    }

    const totalStudents = masterReportData.length;
    let totalAttPct = 0;
    let studentsWithAtt = 0;
    let defaultersCount = 0;
    let totalOverallMarks = 0;
    let studentsWithMarks = 0;

    masterReportData.forEach(st => {
        if (st.total_lectures > 0) {
            const pct = (st.total_present / st.total_lectures) * 100;
            totalAttPct += pct;
            studentsWithAtt++;
            if (pct < 75) defaultersCount++;
        }
        if (st.marks_data && st.marks_data.length > 0) {
            let stTotal = 0;
            let hasMark = false;
            st.marks_data.forEach(m => {
                const num = parseFloat(m.marks_obtained);
                if (!isNaN(num)) {
                    stTotal += num;
                    hasMark = true;
                }
            });
            if (hasMark) {
                totalOverallMarks += stTotal;
                studentsWithMarks++;
            }
        }
    });

    const avgAtt = studentsWithAtt > 0 ? Math.round(totalAttPct / studentsWithAtt) : 0;
    const avgMarks = studentsWithMarks > 0 ? Math.round((totalOverallMarks / studentsWithMarks) * 10) / 10 : 0;
    let totalScheduledExamsCount = 0;
    masterReportHeaders.forEach(s => { totalScheduledExamsCount += (s.exams ? s.exams.length : 0); });

    const statStudentsEl = document.getElementById('mmr-stat-students');
    const statBatchNoteEl = document.getElementById('mmr-stat-batch-note');
    const statAttAvgEl = document.getElementById('mmr-stat-att-avg');
    const statDefaultersEl = document.getElementById('mmr-stat-defaulters');
    const statSubjectsEl = document.getElementById('mmr-stat-subjects');
    const statExamsNoteEl = document.getElementById('mmr-stat-exams-note');
    const statMarksAvgEl = document.getElementById('mmr-stat-marks-avg');

    if (statStudentsEl) statStudentsEl.innerText = totalStudents;
    if (statBatchNoteEl) {
        const batchEl = document.getElementById('mmr-batch');
        const batchText = (batchEl && batchEl.selectedIndex > 0) ? batchEl.options[batchEl.selectedIndex].text : 'All Batches';
        statBatchNoteEl.innerText = batchText;
    }
    if (statAttAvgEl) statAttAvgEl.innerText = `${avgAtt}%`;
    if (statDefaultersEl) statDefaultersEl.innerText = `${defaultersCount} Defaulters (<75%)`;
    if (statSubjectsEl) statSubjectsEl.innerText = masterReportHeaders.length;
    if (statExamsNoteEl) statExamsNoteEl.innerText = `${totalScheduledExamsCount} Scheduled Exams`;
    if (statMarksAvgEl) statMarksAvgEl.innerText = avgMarks;

    statsContainer.style.display = 'block';
}

async function fetchMasterMarksDirectly(classId, yearId, semId, batchId) {
    const instId = document.getElementById('global-institute')?.value || null;

    // 1. Fetch all active student enrolments for this class & year (with resilient fallback)
    let enrolQuery = supabaseClient
        .from('student_enrolments')
        .select(`
            id, roll_no, student_admission_id, status, academic_year_id, semester_id,
            student_admissions (
                id, snapshot_name, parent_phone, snapshot_phone, profile_id,
                profiles:profile_id (full_name, parent_phone, phone)
            )
        `)
        .eq('class_id', classId)
        .is('deleted_at', null)
        .order('roll_no');

    if (yearId) enrolQuery = enrolQuery.eq('academic_year_id', yearId);
    if (semId) enrolQuery = enrolQuery.eq('semester_id', semId);

    let { data: enrols, error: enrolErr } = await enrolQuery;
    
    // Fallback if 0 enrolments returned with semester_id or yearId
    if ((!enrols || enrols.length === 0) && (semId || yearId)) {
        let retryQ = supabaseClient
            .from('student_enrolments')
            .select(`
                id, roll_no, student_admission_id, status, academic_year_id, semester_id,
                student_admissions (
                    id, snapshot_name, parent_phone, snapshot_phone, profile_id,
                    profiles:profile_id (full_name, parent_phone, phone)
                )
            `)
            .eq('class_id', classId)
            .is('deleted_at', null)
            .order('roll_no');
        if (yearId) retryQ = retryQ.eq('academic_year_id', yearId);
        const retry = await retryQ;
        if (retry.data && retry.data.length > 0) {
            enrols = retry.data;
        } else {
            const retryAll = await supabaseClient
                .from('student_enrolments')
                .select(`
                    id, roll_no, student_admission_id, status, academic_year_id, semester_id,
                    student_admissions (
                        id, snapshot_name, parent_phone, snapshot_phone, profile_id,
                        profiles:profile_id (full_name, parent_phone, phone)
                    )
                `)
                .eq('class_id', classId)
                .is('deleted_at', null)
                .order('roll_no');
            if (retryAll.data && retryAll.data.length > 0) {
                enrols = retryAll.data;
            }
        }
    }

    if (enrolErr && (!enrols || enrols.length === 0)) throw enrolErr;
    if (!enrols || enrols.length === 0) return { students: [], scheduledExams: [] };

    // Batch filtering (if batchId selected)
    if (batchId) {
        try {
            const { data: bStudents, error: bErr } = await supabaseClient
                .from('student_batches')
                .select('student_enrolment_id')
                .eq('batch_id', batchId)
                .is('deleted_at', null);
            if (!bErr && bStudents) {
                const bSet = new Set(bStudents.map(b => b.student_enrolment_id));
                enrols = enrols.filter(e => bSet.has(e.id));
            }
        } catch (bCatch) {
            console.warn("fetchMasterMarksDirectly batch filter warning:", bCatch);
        }
    }

    if (enrols.length === 0) return { students: [], scheduledExams: [] };

    const enrolIds = enrols.map(e => e.id);

    // Fetch batch assignments for all enrolled students
    const batchNameMap = new Map();
    try {
        const { data: bData } = await supabaseClient
            .from('student_batches')
            .select('student_enrolment_id, batch_id, batches(id, batch_name, batch_type)')
            .in('student_enrolment_id', enrolIds)
            .is('deleted_at', null);

        (bData || []).forEach(b => {
            const bName = b.batches?.batch_name;
            if (bName) {
                if (!batchNameMap.has(b.student_enrolment_id)) {
                    batchNameMap.set(b.student_enrolment_id, []);
                }
                const arr = batchNameMap.get(b.student_enrolment_id);
                if (!arr.includes(bName)) arr.push(bName);
            }
        });
    } catch (bErr) {
        console.warn("fetchMasterMarksDirectly batch names fetch warning:", bErr);
    }

    // Deduplicate students into studentMap
    const studentMap = new Map();
    enrols.forEach(e => {
        const adm = e.student_admissions || {};
        const prof = adm.profiles || {};
        const key = e.student_admission_id || e.id;
        const bNames = batchNameMap.get(e.id);
        const batchDisplay = bNames && bNames.length > 0 ? bNames.join(', ') : '-';

        if (!studentMap.has(key)) {
            studentMap.set(key, {
                student_enrolment_id: e.id,
                roll_number: e.roll_no || '-',
                full_name: adm.snapshot_name || prof.full_name || 'Student',
                batch_name: batchDisplay,
                parent_phone: adm.parent_phone || prof.parent_phone || adm.snapshot_phone || prof.phone || '-',
                total_present: 0,
                total_lectures: 0,
                marks_data: []
            });
        }
    });

    // 2. Fetch Attendance via get_academic_attendance_matrix (100% Academic Summary Parity)
    // First, if semId is specified, fetch the subjects belonging to that semester
    let semSubjectIds = null;
    if (semId) {
        try {
            const { data: semSubjs } = await supabaseClient
                .from('subjects')
                .select('id')
                .eq('semester_id', semId)
                .is('deleted_at', null);
            if (semSubjs && semSubjs.length > 0) {
                semSubjectIds = new Set(semSubjs.map(s => s.id));
            }
        } catch (sErr) {
            console.warn("fetchMasterMarksDirectly sem subjects fetch warning:", sErr);
        }
    }

    let rpcSucceeded = false;
    try {
        const { data: matrixData, error: matrixErr } = await supabaseClient.rpc('get_academic_attendance_matrix', {
            p_institute_id: instId || null,
            p_year_id: yearId || null,
            p_class_id: classId,
            p_batch_id: batchId || null
        });

        if (!matrixErr && Array.isArray(matrixData)) {
            rpcSucceeded = true;
            // Build attendance totals per student_enrolment_id
            const attTotals = new Map();
            matrixData.forEach(row => {
                if (semSubjectIds && !semSubjectIds.has(row.subject_id)) return;
                if (!attTotals.has(row.student_enrolment_id)) {
                    attTotals.set(row.student_enrolment_id, { held: 0, att: 0 });
                }
                const st = attTotals.get(row.student_enrolment_id);
                st.held += (parseInt(row.held, 10) || 0);
                st.att += (parseInt(row.attended, 10) || 0);
            });

            studentMap.forEach(student => {
                const totals = attTotals.get(student.student_enrolment_id);
                if (totals) {
                    student.total_lectures = totals.held;
                    student.total_present = totals.att;
                }
            });
        } else if (matrixErr) {
            console.warn("get_academic_attendance_matrix RPC error, falling back to direct query:", matrixErr);
        }
    } catch (rpcErr) {
        console.warn("get_academic_attendance_matrix execution exception, falling back:", rpcErr);
    }

    // Direct query fallback for attendance if RPC fails
    if (!rpcSucceeded) {
        try {
            let taQuery = supabaseClient
                .from('teacher_assignments')
                .select('id, subject_id, batch_id, academic_year_id, subjects(id, semester_id)')
                .eq('class_id', classId)
                .is('deleted_at', null);

            if (yearId) taQuery = taQuery.eq('academic_year_id', yearId);
            if (batchId) taQuery = taQuery.or(`batch_id.is.null,batch_id.eq.${batchId}`);

            let { data: tas } = await taQuery;
            if ((!tas || tas.length === 0) && yearId) {
                const fallbackTas = await supabaseClient
                    .from('teacher_assignments')
                    .select('id, subject_id, batch_id, academic_year_id, subjects(id, semester_id)')
                    .eq('class_id', classId)
                    .is('deleted_at', null);
                if (fallbackTas.data && fallbackTas.data.length > 0) tas = fallbackTas.data;
            }

            let matchingTas = tas || [];
            if (semId) {
                const semFiltered = matchingTas.filter(ta => ta.subjects && ta.subjects.semester_id === semId);
                if (semFiltered.length > 0) matchingTas = semFiltered;
            }

            const taIds = matchingTas.map(t => t.id);
            if (taIds.length > 0) {
                const { data: sessions } = await supabaseClient
                    .from('attendance_sessions')
                    .select('id, attendance_date, status')
                    .in('teacher_assignment_id', taIds)
                    .eq('status', 'COMPLETED')
                    .is('deleted_at', null);

                const sessIds = (sessions || []).map(s => s.id);
                if (sessIds.length > 0) {
                    const chunkSize = 200;
                    for (let i = 0; i < sessIds.length; i += chunkSize) {
                        const chunk = sessIds.slice(i, i + chunkSize);
                        const { data: attRecs } = await supabaseClient
                            .from('attendance_records')
                            .select('student_enrolment_id, status')
                            .in('attendance_session_id', chunk)
                            .in('student_enrolment_id', enrolIds)
                            .is('deleted_at', null);

                        (attRecs || []).forEach(r => {
                            for (let st of studentMap.values()) {
                                if (st.student_enrolment_id === r.student_enrolment_id) {
                                    st.total_lectures++;
                                    if (r.status === 'PRESENT' || r.status === 'LATE') {
                                        st.total_present++;
                                    }
                                    break;
                                }
                            }
                        });
                    }
                }
            }
        } catch (fbErr) {
            console.warn("Direct attendance fallback query error:", fbErr);
        }
    }

    // 3. Fetch scheduled exams for this class (entire semester)
    const examSubjDict = new Map();
    try {
        let esQuery = supabaseClient
            .from('exam_subjects')
            .select(`
                id, exam_id, subject_id, semester_id, max_marks,
                exams (id, title, status, deleted_at, academic_year_id),
                subjects (id, subject_name, semester_id)
            `)
            .eq('class_id', classId)
            .is('deleted_at', null);

        if (semId) esQuery = esQuery.eq('semester_id', semId);

        const { data: classExamSubjs } = await esQuery;

        (classExamSubjs || []).forEach(es => {
            if (!es.exams || es.exams.deleted_at || es.exams.status === 'CANCELLED') return;
            if (yearId && es.exams.academic_year_id && es.exams.academic_year_id !== yearId) return;
            const exTitle = (es.exams.title || 'Exam').trim();
            const sName = es.subjects ? es.subjects.subject_name : 'Subject';
            examSubjDict.set(es.id, {
                exam_id: es.exam_id,
                exam_name: exTitle,
                subject_id: es.subject_id,
                subject_name: sName,
                max_marks: parseFloat(es.max_marks) || 100
            });
        });
    } catch (eErr) {
        console.warn("fetchMasterMarksDirectly classExamSubjs error:", eErr);
    }

    // 4. Fetch marks directly for enrolled students (in chunks)
    try {
        const chunkSize = 200;
        let allMarks = [];
        for (let i = 0; i < enrolIds.length; i += chunkSize) {
            const chunk = enrolIds.slice(i, i + chunkSize);
            const { data: marks, error: marksErr } = await supabaseClient
                .from('exam_student_marks')
                .select(`
                    id, student_enrolment_id, exam_subject_id, exam_id, marks_obtained, attendance_status,
                    exam_subjects (
                        id, exam_id, subject_id, semester_id, max_marks,
                        exams (id, title, status, deleted_at, academic_year_id),
                        subjects (id, subject_name, semester_id)
                    )
                `)
                .in('student_enrolment_id', chunk)
                .is('deleted_at', null)
                .limit(5000);

            if (marksErr) console.warn("fetchMasterMarksDirectly marks chunk error:", marksErr);
            if (marks && marks.length > 0) allMarks = allMarks.concat(marks);
        }

        const marksByEnrol = new Map();

        allMarks.forEach(m => {
            const es = m.exam_subjects;
            const ex = es ? es.exams : null;
            const subj = es ? es.subjects : null;
            const cachedInfo = examSubjDict.get(m.exam_subject_id);

            if (ex && (ex.deleted_at || ex.status === 'CANCELLED')) return;

            // If semId chosen, filter marks to this semester
            if (semId) {
                const sId = es ? es.semester_id : (subj ? subj.semester_id : null);
                if (sId && sId !== semId) return;
            }

            const examId = m.exam_id || (cachedInfo ? cachedInfo.exam_id : (es ? es.exam_id : (ex ? ex.id : 'exam')));
            const examTitle = cachedInfo ? cachedInfo.exam_name : ((ex && ex.title) ? ex.title.trim() : 'Exam');
            const subjId = cachedInfo ? cachedInfo.subject_id : (subj ? subj.id : (es ? es.subject_id : null));
            const subjName = cachedInfo ? cachedInfo.subject_name : (subj ? subj.subject_name : 'Subject');
            const maxMarks = cachedInfo ? cachedInfo.max_marks : (parseFloat(es ? es.max_marks : 100) || 100);

            if (!subjId) return;

            if (!marksByEnrol.has(m.student_enrolment_id)) {
                marksByEnrol.set(m.student_enrolment_id, []);
            }

            const isAb = m.attendance_status === 'ABSENT' || m.attendance_status === 'AB';
            let markVal = '-';
            if (isAb) {
                markVal = 'AB';
            } else if (m.marks_obtained !== null && m.marks_obtained !== undefined && m.marks_obtained !== '') {
                markVal = String(m.marks_obtained);
            }

            marksByEnrol.get(m.student_enrolment_id).push({
                exam_id: examId,
                exam_name: examTitle,
                subject_id: subjId,
                subject_name: subjName,
                marks_obtained: markVal,
                max_marks: maxMarks
            });
        });

        studentMap.forEach(student => {
            student.marks_data = marksByEnrol.get(student.student_enrolment_id) || [];
        });
    } catch (mErr) {
        console.warn("fetchMasterMarksDirectly marks query error:", mErr);
    }

    const studentsList = Array.from(studentMap.values()).sort((a, b) => {
        const rA = parseInt(a.roll_number, 10);
        const rB = parseInt(b.roll_number, 10);
        if (!isNaN(rA) && !isNaN(rB)) return rA - rB;
        return (a.roll_number || '').localeCompare(b.roll_number || '', undefined, { numeric: true });
    });

    return {
        students: studentsList,
        scheduledExams: Array.from(examSubjDict.values())
    };
}

function renderMasterMarksTable() {
    const container = document.getElementById('master-marks-table-container');
    
    if (masterReportData.length === 0) {
        container.innerHTML = '<table><thead><tr><th>Master Report</th></tr></thead><tbody><tr><td style="text-align:center; padding:40px; color:var(--text-muted);">No students found for this class / batch.</td></tr></tbody></table>';
        return;
    }
    
    // Top Row Headers (Sticky left columns: Roll No, Name, Batch, Parent Phone)
    let thead1 = '<tr>' +
        '<th rowspan="2" style="position:sticky; left:0; z-index:4; background:#f8fafc; text-align:center; min-width:60px; box-shadow: 1px 0 0 #e2e8f0;">Roll No</th>' +
        '<th rowspan="2" style="position:sticky; left:60px; z-index:4; background:#f8fafc; min-width:160px; box-shadow: 1px 0 0 #e2e8f0;">Student Name</th>' +
        '<th rowspan="2" style="position:sticky; left:220px; z-index:4; background:#f8fafc; min-width:85px; text-align:center; box-shadow: 1px 0 0 #e2e8f0;">Batch</th>' +
        '<th rowspan="2" style="position:sticky; left:305px; z-index:4; background:#f8fafc; min-width:115px; border-right:2px solid #cbd5e1; box-shadow: 2px 0 3px rgba(0,0,0,0.04);">Parent Phone</th>';
    
    // Second Row Headers
    let thead2 = '<tr>';
    
    masterReportHeaders.forEach(subj => {
        // Colspan = number of exams + 1 (for Subject Total)
        thead1 += `<th colspan="${subj.exams.length + 1}" style="text-align:center; border-right:2px solid #e2e8f0; background:rgba(99,102,241,0.06); color:#4f46e5; font-weight:700; padding:10px 8px;">
            <div style="line-height:1.2; font-size:12px;" title="${subj.name}">${subj.name}</div>
        </th>`;
        
        subj.exams.forEach(ex => {
            thead2 += `<th style="text-align:center; font-size:11px; padding:6px 8px;">${ex.name} <br> <span style="color:var(--text-muted); font-size:10px;">Max: ${ex.max}</span></th>`;
        });
        thead2 += `<th style="text-align:center; border-right:2px solid #e2e8f0; background:#f1f5f9; font-weight:700; font-size:11px; color:#475569; padding:6px 8px;">Subj Total</th>`;
    });
    
    thead1 += '<th rowspan="2" style="text-align:center; background:#eef2ff; color:#3730a3; font-weight:800; min-width:100px; border-left:2px solid #c7d2fe;">Overall Total</th>' +
              '<th rowspan="2" style="text-align:center; background:#f0fdf4; color:#166534; font-weight:800; min-width:110px; border-left:1px solid #bbf7d0;">Attendance %</th></tr>';
    thead2 += '</tr>';
    
    let tbody = '';
    
    masterReportData.forEach(student => {
        const smap = {};
        if (student.marks_data && Array.isArray(student.marks_data)) {
            student.marks_data.forEach(m => {
                if(!smap[m.subject_id]) smap[m.subject_id] = {};
                smap[m.subject_id][m.exam_id] = m.marks_obtained;
            });
        }
        
        let overallTotal = 0;
        let hasAnyOverallMark = false;
        
        const bName = student.batch_name || '-';
        const batchBadge = bName !== '-' 
            ? `<span style="background:rgba(99,102,241,0.1); color:#4f46e5; font-weight:700; padding:2px 8px; border-radius:6px; font-size:11px; display:inline-block; border:1px solid rgba(99,102,241,0.2);">${bName}</span>`
            : '<span style="color:#cbd5e1;">-</span>';

        const hasLectures = student.total_lectures > 0;
        const attPct = hasLectures ? Math.round((student.total_present / student.total_lectures) * 100) : null;
        const isDefaulter = hasLectures && attPct < 75;

        let rowCols = `
            <td style="position:sticky; left:0; z-index:2; background:#fff; font-weight:700; text-align:center; box-shadow: 1px 0 0 #e2e8f0;">${student.roll_number || '-'}</td>
            <td style="position:sticky; left:60px; z-index:2; background:#fff; font-weight:600; box-shadow: 1px 0 0 #e2e8f0;">${student.full_name || '-'}</td>
            <td style="position:sticky; left:220px; z-index:2; background:#fff; text-align:center; box-shadow: 1px 0 0 #e2e8f0;">${batchBadge}</td>
            <td style="position:sticky; left:305px; z-index:2; background:#fff; border-right:2px solid #cbd5e1; box-shadow: 2px 0 3px rgba(0,0,0,0.04); font-size:12px; color:var(--text-muted);">${student.parent_phone || '-'}</td>`;
            
        masterReportHeaders.forEach(subj => {
            let subjTotal = 0;
            let hasAnyMarkInSubj = false;
            subj.exams.forEach(ex => {
                const mark = smap[subj.id] && smap[subj.id][ex.id] !== undefined ? smap[subj.id][ex.id] : '-';
                const numMark = parseFloat(mark);
                if (!isNaN(numMark)) {
                    subjTotal += numMark;
                    overallTotal += numMark;
                    hasAnyMarkInSubj = true;
                    hasAnyOverallMark = true;
                }
                const markDisplay = mark === 'AB' 
                    ? '<span style="color:#ef4444; font-weight:800; background:#fef2f2; padding:2px 6px; border-radius:4px; font-size:11px; border:1px solid #fecaca;">AB</span>'
                    : (mark !== '-' ? `<span style="font-weight:700; color:#0f172a; font-size:12px;">${mark}</span>` : '<span style="color:#cbd5e1;">-</span>');
                rowCols += `<td style="text-align:center; padding:6px 8px;">${markDisplay}</td>`;
            });
            const subjTotalDisplay = hasAnyMarkInSubj 
                ? `<span style="font-weight:700; color:#4338ca; font-size:12px;">${Math.round(subjTotal * 10) / 10}</span>`
                : '<span style="color:#cbd5e1;">-</span>';
            rowCols += `<td style="text-align:center; border-right:2px solid #e2e8f0; background:#f8fafc; padding:6px 8px;">${subjTotalDisplay}</td>`;
        });
        
        let attDisplay = hasLectures 
            ? `<div style="display:inline-flex; flex-direction:column; align-items:center;">
                 <span style="font-weight:800; padding:2px 8px; border-radius:6px; font-size:12px; background:${attPct >= 75 ? 'rgba(34,197,94,0.14)' : (attPct >= 50 ? 'rgba(245,158,11,0.14)' : 'rgba(239,68,68,0.14)')}; color:${attPct >= 75 ? '#15803d' : (attPct >= 50 ? '#b45309' : '#b91c1c')}; border:1px solid ${attPct >= 75 ? 'rgba(34,197,94,0.25)' : (attPct >= 50 ? 'rgba(245,158,11,0.25)' : 'rgba(239,68,68,0.25)')};">${attPct}%</span>
                 <span style="font-size:10px; color:var(--text-muted); margin-top:2px; font-weight:500;">${student.total_present}/${student.total_lectures}</span>
               </div>` 
            : '<span style="color:#cbd5e1;">-</span>';
        
        const overallDisplay = hasAnyOverallMark 
            ? `<span style="font-weight:800; font-size:13px; color:#1e1b4b; background:#eef2ff; padding:3px 8px; border-radius:6px;">${Math.round(overallTotal * 10) / 10}</span>`
            : '<span style="color:#cbd5e1;">-</span>';
        
        rowCols += `<td style="text-align:center; background:#faf5ff; border-left:2px solid #e9d5ff;">${overallDisplay}</td>
                    <td style="text-align:center; background:#f0fdf4; border-left:1px solid #dcfce7;">${attDisplay}</td>`;

        const searchKeywords = `${student.roll_number} ${student.full_name} ${student.batch_name} ${student.parent_phone}`.toLowerCase();
        tbody += `<tr class="mmr-row" data-search="${searchKeywords}" data-defaulter="${isDefaulter ? '1' : '0'}" style="border-bottom:1px solid var(--border-light);">${rowCols}</tr>`;
    });
    
    container.innerHTML = `<div style="overflow-x:auto; width:100%; max-height:650px;">
        <table id="master-marks-table" style="border-collapse:separate; border-spacing:0; min-width:100%; white-space:nowrap;">
            <thead style="position:sticky; top:0; z-index:10; box-shadow:0 2px 4px rgba(0,0,0,0.06);">${thead1}${thead2}</thead>
            <tbody>${tbody}</tbody>
        </table>
    </div>`;

    filterMMRTable();
}

function filterMMRTable() {
    const query = (document.getElementById('mmr-search-input')?.value || '').trim().toLowerCase();
    const rows = document.querySelectorAll('#master-marks-table tbody .mmr-row');
    let visibleCount = 0;

    rows.forEach(r => {
        const search = r.getAttribute('data-search') || '';
        const isDefaulter = r.getAttribute('data-defaulter') === '1';

        const matchQuery = !query || search.includes(query);
        const matchDefaulter = !mmrDefaultersOnly || isDefaulter;

        if (matchQuery && matchDefaulter) {
            r.style.display = '';
            visibleCount++;
        } else {
            r.style.display = 'none';
        }
    });

    const subEl = document.getElementById('mmr-table-subtitle');
    if (subEl) {
        subEl.innerText = `Showing ${visibleCount} of ${masterReportData.length} Students`;
    }
}

function toggleMMRDefaulters() {
    mmrDefaultersOnly = !mmrDefaultersOnly;
    const btn = document.getElementById('mmr-defaulter-btn');
    if (btn) {
        if (mmrDefaultersOnly) {
            btn.style.background = '#fef2f2';
            btn.style.color = '#ef4444';
            btn.style.borderColor = '#fca5a5';
            btn.innerHTML = '<i data-lucide="filter" size="14"></i> Show All Students';
        } else {
            btn.style.background = 'transparent';
            btn.style.color = '';
            btn.style.borderColor = 'var(--border-light)';
            btn.innerHTML = '<i data-lucide="filter" size="14"></i> Defaulters (<75%)';
        }
        if (window.lucide) window.lucide.createIcons();
    }
    filterMMRTable();
}

function exportMasterCSV() {
    if (masterReportData.length === 0) return;
    
    let csv = [];
    
    // Row 1: Subjects
    let row1 = ['Roll No', 'Student Name', 'Batch', 'Parent Phone'];
    masterReportHeaders.forEach(subj => {
        row1.push(`"${subj.name}"`);
        for(let i=0; i<subj.exams.length; i++) row1.push(''); // blank cols for exams + total
    });
    row1.push('Overall Total', 'Attendance %', 'Attended', 'Held');
    csv.push(row1.join(','));
    
    // Row 2: Exams
    let row2 = ['', '', '', ''];
    masterReportHeaders.forEach(subj => {
        subj.exams.forEach(ex => row2.push(`"${ex.name} (Max:${ex.max})"`));
        row2.push('Subj Total');
    });
    row2.push('', '', '', '');
    csv.push(row2.join(','));
    
    // Data Rows
    masterReportData.forEach(student => {
        const smap = {};
        if (student.marks_data && Array.isArray(student.marks_data)) {
            student.marks_data.forEach(m => {
                if(!smap[m.subject_id]) smap[m.subject_id] = {};
                smap[m.subject_id][m.exam_id] = m.marks_obtained;
            });
        }
        
        let row = [
            `"${student.roll_number || ''}"`,
            `"${student.full_name || ''}"`,
            `"${student.batch_name || ''}"`,
            `"${student.parent_phone || ''}"`
        ];
        
        let overallTotal = 0;
        masterReportHeaders.forEach(subj => {
            let subjTotal = 0;
            subj.exams.forEach(ex => {
                const mark = smap[subj.id] && smap[subj.id][ex.id] !== undefined ? smap[subj.id][ex.id] : '';
                if(mark !== '' && mark !== 'AB') {
                    const parsed = parseFloat(mark);
                    if (!isNaN(parsed)) {
                        subjTotal += parsed;
                        overallTotal += parsed;
                    }
                }
                row.push(`"${mark}"`);
            });
            row.push(`"${Math.round(subjTotal * 10) / 10}"`);
        });
        
        const attPct = student.total_lectures > 0 ? Math.round((student.total_present / student.total_lectures) * 100) : 0;
        row.push(
            `"${Math.round(overallTotal * 10) / 10}"`,
            `"${attPct}%"`,
            `"${student.total_present}"`,
            `"${student.total_lectures}"`
        );
        
        csv.push(row.join(','));
    });
    
    let csvContent = "data:text/csv;charset=utf-8," + csv.join("\n");
    let encodedUri = encodeURI(csvContent);
    let link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Master_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function exportMasterPDF() {
    window.print();
}

// Add Master Marks Report to window scope for HTML onclick events
window.generateMasterMarksReport = generateMasterMarksReport;
window.renderMasterMarksTable = renderMasterMarksTable;
window.filterMMRTable = filterMMRTable;
window.toggleMMRDefaulters = toggleMMRDefaulters;
window.exportMasterCSV = exportMasterCSV;
window.exportMasterPDF = exportMasterPDF;
window.cascadeMMR = cascadeMMR;

// Note: Students 360 Master Dossier logic is modularized in assets/js/students_master_report.js

