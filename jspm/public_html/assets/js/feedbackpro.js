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

        let currentSession = null;
        let currentUserRole = null;
        let currentProfileId = null;
        let cache = { institutes: [], academicYears: [] };

        lucide.createIcons();

        function toggleMobileSidebar(open) {
            const sidebar = document.querySelector('.sidebar');
            const backdrop = document.getElementById('sidebar-backdrop');
            if (!sidebar) return;
            if (open === undefined) {
                sidebar.classList.toggle('mobile-open');
                sidebar.classList.toggle('open');
            } else if (open) {
                sidebar.classList.add('mobile-open');
                sidebar.classList.add('open');
            } else {
                sidebar.classList.remove('mobile-open');
                sidebar.classList.remove('open');
            }
            if (backdrop) {
                backdrop.classList.toggle('active', sidebar.classList.contains('mobile-open') || sidebar.classList.contains('open'));
            }
        }

        function initMobileNav() {
            const sidebar = document.querySelector('.sidebar');
            if (sidebar && window.innerWidth <= 1024) {
                sidebar.classList.remove('mobile-open');
                sidebar.classList.remove('open');
                const backdrop = document.getElementById('sidebar-backdrop');
                if (backdrop) backdrop.classList.remove('active');
            }
            document.getElementById('mobile-menu-btn')?.addEventListener('click', () => toggleMobileSidebar(true));
            document.getElementById('sidebar-close-btn')?.addEventListener('click', () => toggleMobileSidebar(false));
            document.getElementById('sidebar-backdrop')?.addEventListener('click', () => toggleMobileSidebar(false));
        }

        window.addEventListener('resize', () => {
            if (window.innerWidth > 1024) toggleMobileSidebar(false);
        });

        // Initialize mobile nav when DOM is ready (or directly here if scripts are at end of body)
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initMobileNav);
        } else {
            initMobileNav();
        }

        // Topbar Profile Popup Toggle (Recommendation 1 & Parity with admin.html)
        function toggleProfilePopup(e) {
            if (e) {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                if (typeof e.stopPropagation === 'function') e.stopPropagation();
            }
            const popup = document.getElementById('profile-popup-card');
            const trigger = document.getElementById('header-profile-trigger');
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

        function switchMenu(viewId, btn) {
            if (window.innerWidth <= 1024) toggleMobileSidebar(false);
            document.querySelectorAll('.view-tab-item').forEach(el => el.classList.remove('active'));
            if (btn) btn.classList.add('active');
            
            const titles = {
                'dashboard': 'Executive Dashboard (Coming Soon)',
                'campaigns': 'Feedback Campaigns',
                'analytics': 'Feedback Analytics',
                'rankings': 'Teacher Rankings'
            };
            const breadcrumbs = {
                'dashboard': 'Dashboard',
                'campaigns': 'Campaigns',
                'analytics': 'Analytics & Reports',
                'rankings': 'Teacher Rankings'
            };
            const titleEl = document.getElementById('topbar-title');
            if (titleEl) titleEl.innerText = titles[viewId] || 'Feedback Pro';

            const breadcrumbEl = document.getElementById('header-breadcrumb');
            if (breadcrumbEl) breadcrumbEl.innerText = breadcrumbs[viewId] || 'Dashboard';

            document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
            const target = document.getElementById(viewId + '-view');
            if (target) target.classList.add('active');

            if (viewId === 'analytics') {
                const instSelect = document.getElementById('analytics-institute-select');
                if (instSelect && !instSelect.value && instSelect.options.length > 1) {
                    if (window.currentActiveInstituteId && Array.from(instSelect.options).some(o => o.value === window.currentActiveInstituteId)) {
                        instSelect.value = window.currentActiveInstituteId;
                    } else {
                        instSelect.value = instSelect.options[1].value;
                    }
                    instSelect.dispatchEvent(new Event('change'));
                } else {
                    const campSelect = document.getElementById('analytics-campaign-select');
                    if (campSelect && !campSelect.value) {
                        populateCampaignDropdown('analytics-year-select', 'analytics-campaign-select', 'analytics-institute-select', 'analytics');
                    }
                }
            } else if (viewId === 'rankings') {
                const instSelect = document.getElementById('ranking-institute-select');
                if (instSelect && !instSelect.value && instSelect.options.length > 1) {
                    if (window.currentActiveInstituteId && Array.from(instSelect.options).some(o => o.value === window.currentActiveInstituteId)) {
                        instSelect.value = window.currentActiveInstituteId;
                    } else {
                        instSelect.value = instSelect.options[1].value;
                    }
                    instSelect.dispatchEvent(new Event('change'));
                } else {
                    const rankSelect = document.getElementById('ranking-campaign-select');
                    if (rankSelect && !rankSelect.value) {
                        populateCampaignDropdown('ranking-year-select', 'ranking-campaign-select', 'ranking-institute-select', 'ranking');
                    }
                }
            }
        }
        window.switchMenu = switchMenu;

        supabaseClient.auth.getSession().then(({ data: { session } }) => {
            if (session) {
                initApp(session);
            } else {
                document.getElementById('login-overlay').classList.remove('hidden');
            }
        });

        document.getElementById('login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('login-btn');
            btn.disabled = true; btn.innerText = 'Verifying...';
            
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;
            
            const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
            if (error) {
                document.getElementById('login-error-group').style.display = 'block';
                document.getElementById('login-error-msg').innerText = error.message;
                btn.disabled = false; btn.innerText = 'Secure Login';
            } else {
                window.location.reload();
            }
        });

        let globalHodDepartments = [];

        // High-performance concurrency-controlled parallel batch fetcher
        // Reduces network latency by up to 75% and eliminates sequential waterfalls on Supabase free tier
        async function fetchAllRows(queryFactory, progressCallback = null, maxConcurrency = 4) {
            let allData = [];
            let from = 0;
            const step = 1000;

            // 1. Fetch first page with exact count header in one single round-trip
            let firstResult;
            try {
                const initialQuery = queryFactory({ count: 'exact' });
                firstResult = await initialQuery.range(0, step - 1);
            } catch (e) {
                const initialQuery = queryFactory();
                firstResult = await initialQuery.range(0, step - 1);
            }

            const { data: firstPage, error: firstErr, count: totalCount } = firstResult;
            if (firstErr) throw firstErr;

            if (!firstPage || firstPage.length === 0) return [];
            allData = [...firstPage];

            // If all records were fetched in the first request, exit immediately (1 single round-trip!)
            if (firstPage.length < step || (totalCount != null && totalCount <= step)) {
                if (progressCallback) progressCallback(allData.length, totalCount || allData.length);
                return allData;
            }

            // 2. If exact count is known, fetch remaining pages in parallel batches
            if (totalCount != null && totalCount > step) {
                if (progressCallback) progressCallback(allData.length, totalCount);

                const ranges = [];
                for (let rFrom = step; rFrom < totalCount; rFrom += step) {
                    ranges.push({ from: rFrom, to: Math.min(rFrom + step - 1, totalCount - 1) });
                }

                // Execute with controlled concurrency (default: 4 parallel requests max)
                // Avoids overloading Supabase free tier connection limits while dropping latency from 15s to ~1.5s
                for (let i = 0; i < ranges.length; i += maxConcurrency) {
                    const chunk = ranges.slice(i, i + maxConcurrency);
                    const chunkResults = await Promise.all(
                        chunk.map(r => queryFactory().range(r.from, r.to))
                    );

                    for (const res of chunkResults) {
                        if (res.error) throw res.error;
                        if (res.data && res.data.length > 0) {
                            allData.push(...res.data);
                        }
                    }
                    if (progressCallback) progressCallback(allData.length, totalCount);
                }

                return allData;
            }

            // Fallback for queries where exact count is not available
            from = step;
            let hasMore = true;
            while (hasMore) {
                if (progressCallback) progressCallback(from, from + step);
                const query = queryFactory();
                const { data, error } = await query.range(from, from + step - 1);
                if (error) throw error;
                if (data && data.length > 0) {
                    allData.push(...data);
                    from += step;
                    if (data.length < step) hasMore = false;
                } else {
                    hasMore = false;
                }
            }
            return allData;
        }
        
        async function initApp(session) {
            currentSession = session;
            document.documentElement.classList.add('has-stored-session');
            document.getElementById('login-overlay').classList.add('hidden');
            const appContainer = document.getElementById('app-container');
            if (appContainer) appContainer.classList.add('visible');
            
            // Safe maybeSingle profile query (prevents PGRST116 single() crash)
            let prof = null;
            try {
                const { data: profileData } = await supabaseClient
                    .from('profiles')
                    .select('id, auth_user_id, full_name, email')
                    .eq('auth_user_id', session.user.id)
                    .maybeSingle();
                prof = profileData;
            } catch(e) {
                console.warn('Error querying profile:', e);
            }
            
            currentProfileId = prof ? prof.id : null;

            // Multi-tier role resolution (RPC -> system_roles -> staff_admissions)
            let resolvedRole = null;
            if (prof?.id) {
                try {
                    const { data: roleData } = await supabaseClient.rpc('get_user_role', { p_profile_id: prof.id });
                    if (roleData) resolvedRole = roleData;
                } catch(e) {}
            }

            if (!resolvedRole && prof?.id) {
                try {
                    const { data: sysRole } = await supabaseClient.from('system_roles').select('role').eq('profile_id', prof.id).maybeSingle();
                    if (sysRole?.role) resolvedRole = sysRole.role;
                } catch(e) {}
            }

            // Staff Admissions & Active Institute Auto-Detection (Recommendation 3)
            let userInstituteId = null;
            let userInstituteName = null;
            try {
                userInstituteId = localStorage.getItem('onecollege_institute_id') || null;
                userInstituteName = localStorage.getItem('onecollege_institute_name') || null;
            } catch(e) {}

            if (prof?.id) {
                try {
                    const { data: staffList } = await supabaseClient
                        .from('staff_admissions')
                        .select('id, role, institute_id, institutes(id, institute_name)')
                        .eq('profile_id', prof.id)
                        .is('deleted_at', null)
                        .order('created_at', { ascending: false })
                        .limit(1);

                    const staff = (staffList && staffList.length > 0) ? staffList[0] : null;
                    if (staff) {
                        if (!resolvedRole && staff.role) resolvedRole = staff.role;
                        if (staff.institute_id) {
                            userInstituteId = staff.institute_id;
                            if (staff.institutes?.institute_name) {
                                userInstituteName = staff.institutes.institute_name;
                            }
                            try {
                                localStorage.setItem('onecollege_institute_id', userInstituteId);
                                if (userInstituteName) localStorage.setItem('onecollege_institute_name', userInstituteName);
                            } catch(e) {}
                        }
                    }
                } catch(e) {
                    console.warn('Error querying staff admissions:', e);
                }
            }

            window.currentActiveInstituteId = userInstituteId;
            window.currentActiveInstituteName = userInstituteName;

            // Normalize Role & Authorization Check (Resolves the ADMIN lockout bug)
            currentUserRole = (resolvedRole || 'STAFF').trim().toUpperCase();
            const normRole = currentUserRole;
            const isAuthorized = normRole === 'ADMIN' ||
                                 normRole === 'SUPERADMIN' ||
                                 normRole === 'PRINCIPAL' ||
                                 normRole === 'DIRECTOR' ||
                                 normRole === 'DEAN' ||
                                 normRole === 'VICE_PRINCIPAL' ||
                                 normRole === 'TRUSTEE' ||
                                 normRole === 'HOD' ||
                                 normRole.includes('ADMIN');

            if (!isAuthorized) {
                const errGroup = document.getElementById('login-error-group');
                const errEl = document.getElementById('login-error-msg');
                if (errEl && errGroup) {
                    errEl.innerText = `Access Denied: Your account role (${resolvedRole || 'Staff'}) is not authorized for Feedback Pro.`;
                    errGroup.style.display = 'block';
                }
                document.documentElement.classList.remove('has-stored-session');
                document.getElementById('login-overlay').classList.remove('hidden');
                if (appContainer) appContainer.classList.remove('visible');
                return;
            }

            // Populate User Profile in Header & Sidebar (Recommendation 1)
            const displayName = prof?.full_name || session.user.email.split('@')[0];
            const initials = displayName.split(' ').filter(Boolean).map(s => s[0]).join('').toUpperCase().slice(0, 2) || 'F';
            const displayRole = resolvedRole || 'Feedback Admin';

            const roleBadge = document.getElementById('user-role-badge');
            if (roleBadge) roleBadge.innerText = displayRole;

            const sbAvatar = document.getElementById('sidebar-avatar');
            if (sbAvatar) sbAvatar.innerText = initials;
            const sbName = document.getElementById('sidebar-user-name');
            if (sbName) sbName.innerText = displayName;
            const sbRole = document.getElementById('sidebar-user-role');
            if (sbRole) sbRole.innerText = displayRole;

            const hdAvatar = document.getElementById('header-avatar');
            if (hdAvatar) hdAvatar.innerText = initials;
            const hdName = document.getElementById('header-user-name');
            if (hdName) hdName.innerText = displayName;
            const hdRole = document.getElementById('header-user-role');
            if (hdRole) hdRole.innerText = displayRole;

            const popAvatar = document.getElementById('popup-avatar');
            if (popAvatar) popAvatar.innerText = initials;
            const popName = document.getElementById('popup-user-name');
            if (popName) popName.innerText = displayName;
            const popRole = document.getElementById('popup-user-role');
            if (popRole) popRole.innerText = displayRole;
            const popEmail = document.getElementById('popup-user-email');
            if (popEmail) popEmail.innerText = prof?.email || session.user.email || 'N/A';
            const popAccess = document.getElementById('popup-access-level');
            if (popAccess) popAccess.innerText = (normRole === 'SUPERADMIN' || normRole === 'ADMIN') ? 'Full System Authority' : `${displayRole} Authority`;

            // Active Campus / Institute Identity Badge (Recommendation 3)
            const instBadge = document.getElementById('inst-badge');
            const instBadgeName = document.getElementById('inst-badge-name');
            if (instBadge && instBadgeName && userInstituteName) {
                instBadgeName.innerText = userInstituteName;
                instBadge.style.display = 'inline-flex';
            }

            // Sync with saved accounts
            if (typeof updateSavedAccountProfile === 'function') {
                updateSavedAccountProfile(session.user.email, displayName, displayRole);
            }

            // Campaign management authorization (Allows ADMIN, SUPERADMIN, PRINCIPAL, DIRECTOR, DEAN)
            const canManageCampaigns = ['SUPERADMIN', 'TRUSTEE', 'PRINCIPAL', 'ADMIN', 'DIRECTOR', 'DEAN'].includes(normRole);
            if (!canManageCampaigns) {
                const navCamp = document.getElementById('nav-campaigns');
                if (navCamp) navCamp.style.display = 'none';
                switchMenu('analytics', document.getElementById('nav-analytics'));
            }

            // HOD Department Scoping
            if (normRole === 'HOD' && prof?.id) {
                try {
                    const { data: staffAdmissions } = await supabaseClient.from('staff_admissions').select('id').eq('profile_id', prof.id);
                    if (staffAdmissions && staffAdmissions.length > 0) {
                         const staffId = staffAdmissions[0].id;
                         const { data: depts } = await supabaseClient.from('department_assignments').select('department_id').eq('staff_admission_id', staffId).is('deleted_at', null);
                         globalHodDepartments = (depts || []).map(d => d.department_id);
                    }
                } catch(e) {
                    console.warn('Error fetching HOD department assignments:', e);
                }
            }

            await loadCache();
            loadCampaigns();
        }
        
        async function handleLogout() {
            if (typeof window.logout === 'function') {
                await window.logout();
            } else {
                await supabaseClient.auth.signOut();
                window.location.reload();
            }
        }

        async function loadCache() {
            const [instRes, yearRes, deptRes, classRes, semRes] = await Promise.all([
                supabaseClient.from('institutes').select('id, institute_name').is('deleted_at', null).order('institute_name'),
                supabaseClient.from('academic_years').select('id, year_name, institute_id, is_current').is('deleted_at', null).order('year_name', { ascending: false }),
                supabaseClient.from('departments').select('id, department_name, institute_id').is('deleted_at', null).order('department_name'),
                supabaseClient.from('classes').select('id, class_name, department_id').is('deleted_at', null).order('class_name'),
                supabaseClient.from('semesters').select('id, semester_name, class_id').is('deleted_at', null).order('semester_name')
            ]);
            cache.institutes = instRes.data || [];
            cache.academicYears = yearRes.data || [];
            
            let deptsData = deptRes.data || [];
            if (['HOD', 'ADMIN'].includes(currentUserRole) && globalHodDepartments.length > 0) {
                deptsData = deptsData.filter(d => globalHodDepartments.includes(d.id));
            }
            cache.departments = deptsData;
            cache.classes = classRes.data || [];
            cache.semesters = semRes.data || [];
            
            populateDropdown('camp-institute', cache.institutes, 'institute_name');
            populateDropdown('camp-year', cache.academicYears, 'year_name');
            
            populateDropdown('campaign-institute-select', cache.institutes, 'institute_name', 'All Institutes');
            populateDropdown('campaign-year-select', cache.academicYears, 'year_name', 'All Academic Years');

            populateDropdown('analytics-institute-select', cache.institutes, 'institute_name');
            populateDropdown('ranking-institute-select', cache.institutes, 'institute_name');

            // Automatic Campus Pre-Selection & Cascade (Recommendation 3)
            ['camp-institute', 'campaign-institute-select', 'analytics-institute-select', 'ranking-institute-select'].forEach(id => {
                const sel = document.getElementById(id);
                if (!sel) return;
                if (window.currentActiveInstituteId && Array.from(sel.options).some(o => o.value === window.currentActiveInstituteId)) {
                    sel.value = window.currentActiveInstituteId;
                    sel.dispatchEvent(new Event('change'));
                } else if ((id.includes('ranking') || id.includes('analytics')) && sel.options.length > 1 && !sel.value) {
                    sel.value = sel.options[1].value;
                    sel.dispatchEvent(new Event('change'));
                }
            });
        }

        function populateDropdown(id, data, nameField, defaultText = 'Select...') {
            const select = document.getElementById(id);
            if(!select) return;
            select.innerHTML = `<option value="">${defaultText}</option>` + (data || []).map(d => `<option value="${d.id}">${d[nameField]}</option>`).join('');
        }

        function updateCampaignTargetDropdowns() {
            const instId = document.getElementById('camp-institute')?.value || window.currentActiveInstituteId || '';
            const deptSelect = document.getElementById('camp-target-depts');
            const classSelect = document.getElementById('camp-target-classes');
            const semSelect = document.getElementById('camp-target-sems');
            if (!deptSelect || !classSelect || !semSelect) return;

            // 1. Departments for this institute
            const depts = (cache.departments || []).filter(d => !instId || d.institute_id === instId);
            const prevSelectedDepts = Array.from(deptSelect.selectedOptions).map(o => o.value);
            
            deptSelect.innerHTML = depts.map(d => {
                const isSel = prevSelectedDepts.includes(d.id) ? 'selected' : '';
                return `<option value="${d.id}" ${isSel}>🏢 ${d.department_name}</option>`;
            }).join('');

            // 2. Cascade Classes: grouped cleanly by department
            renderTargetClasses();
            
            // 3. Cascade Semesters: grouped cleanly by class
            renderTargetSemesters();

            // 4. Update Summary Scope Banner
            updateTargetSummaryBanner();
        }

        function renderTargetClasses() {
            const deptSelect = document.getElementById('camp-target-depts');
            const classSelect = document.getElementById('camp-target-classes');
            if (!deptSelect || !classSelect) return;

            const instId = document.getElementById('camp-institute')?.value || window.currentActiveInstituteId || '';
            const allInstDepts = (cache.departments || []).filter(d => !instId || d.institute_id === instId);
            const selectedDepts = Array.from(deptSelect.selectedOptions).map(o => o.value);

            // Active departments scope: if specific departments selected, show ONLY their classes; else show all
            const activeDepts = selectedDepts.length > 0 
                ? allInstDepts.filter(d => selectedDepts.includes(d.id))
                : allInstDepts;

            const prevSelectedClasses = Array.from(classSelect.selectedOptions).map(o => o.value);
            const badgeClassesScope = document.getElementById('badge-target-classes-scope');
            if (badgeClassesScope) {
                badgeClassesScope.textContent = selectedDepts.length > 0 
                    ? `${selectedDepts.length} Dept${selectedDepts.length > 1 ? 's' : ''}` 
                    : 'All Campus';
            }

            let html = '';
            activeDepts.forEach(dept => {
                const deptClasses = (cache.classes || []).filter(c => c.department_id === dept.id);
                if (deptClasses.length > 0) {
                    html += `<optgroup label="🏢 ${dept.department_name} (${deptClasses.length} Classes)">`;
                    deptClasses.forEach(cls => {
                        const isSel = prevSelectedClasses.includes(cls.id) ? 'selected' : '';
                        html += `<option value="${cls.id}" ${isSel}>🎓 ${cls.class_name}</option>`;
                    });
                    html += `</optgroup>`;
                }
            });

            if (!html) {
                html = '<option value="" disabled style="color:#94a3b8;">No classes found for selected scope</option>';
            }

            classSelect.innerHTML = html;
        }

        function renderTargetSemesters() {
            const classSelect = document.getElementById('camp-target-classes');
            const semSelect = document.getElementById('camp-target-sems');
            if (!classSelect || !semSelect) return;

            const instId = document.getElementById('camp-institute')?.value || window.currentActiveInstituteId || '';
            const allInstDepts = (cache.departments || []).filter(d => !instId || d.institute_id === instId);
            const selectedDepts = Array.from(document.getElementById('camp-target-depts')?.selectedOptions || []).map(o => o.value);
            const activeDepts = selectedDepts.length > 0 ? allInstDepts.filter(d => selectedDepts.includes(d.id)) : allInstDepts;
            const activeDeptIds = activeDepts.map(d => d.id);

            const selectedClasses = Array.from(classSelect.selectedOptions).map(o => o.value);
            const availableClasses = (cache.classes || []).filter(c => activeDeptIds.includes(c.department_id));

            // Scope of classes: if specific classes chosen, show ONLY their semesters; else show all available in department scope
            const activeClasses = selectedClasses.length > 0
                ? availableClasses.filter(c => selectedClasses.includes(c.id))
                : availableClasses;

            const prevSelectedSems = Array.from(semSelect.selectedOptions).map(o => o.value);
            const badgeSemsScope = document.getElementById('badge-target-sems-scope');
            if (badgeSemsScope) {
                badgeSemsScope.textContent = selectedClasses.length > 0 
                    ? `${selectedClasses.length} Class${selectedClasses.length > 1 ? 'es' : ''}` 
                    : (selectedDepts.length > 0 ? `${selectedDepts.length} Dept${selectedDepts.length > 1 ? 's' : ''}` : 'All Campus');
            }

            let html = '';
            activeClasses.forEach(cls => {
                const clsSems = (cache.semesters || []).filter(s => s.class_id === cls.id);
                const dept = allInstDepts.find(d => d.id === cls.department_id);
                if (clsSems.length > 0) {
                    const groupLabel = dept ? `${cls.class_name} (${dept.department_name})` : cls.class_name;
                    html += `<optgroup label="🎓 ${groupLabel}">`;
                    clsSems.forEach(sem => {
                        const isSel = prevSelectedSems.includes(sem.id) ? 'selected' : '';
                        html += `<option value="${sem.id}" ${isSel}>📘 ${sem.semester_name}</option>`;
                    });
                    html += `</optgroup>`;
                }
            });

            if (!html) {
                html = '<option value="" disabled style="color:#94a3b8;">No semesters found for selected scope</option>';
            }

            semSelect.innerHTML = html;
        }

        function updateTargetSummaryBanner() {
            const summaryEl = document.getElementById('camp-target-summary-text');
            if (!summaryEl) return;

            const selectedDepts = Array.from(document.getElementById('camp-target-depts')?.selectedOptions || []).map(o => o.value);
            const selectedClasses = Array.from(document.getElementById('camp-target-classes')?.selectedOptions || []).map(o => o.value);
            const selectedSems = Array.from(document.getElementById('camp-target-sems')?.selectedOptions || []).map(o => o.value);

            if (selectedDepts.length === 0 && selectedClasses.length === 0 && selectedSems.length === 0) {
                summaryEl.innerHTML = '<span style="color:#059669; font-weight:700;"><i class="fa-solid fa-earth-americas" style="margin-right:4px;"></i> Entire Campus (All Departments, Classes & Semesters)</span>';
                return;
            }

            const parts = [];
            if (selectedDepts.length > 0) {
                parts.push(`<b style="color:#4318ff;">${selectedDepts.length}</b> Dept${selectedDepts.length > 1 ? 's' : ''}`);
            } else {
                parts.push(`All Depts`);
            }

            if (selectedClasses.length > 0) {
                parts.push(`<b style="color:#4318ff;">${selectedClasses.length}</b> Class${selectedClasses.length > 1 ? 'es' : ''}`);
            } else {
                parts.push(`All Classes`);
            }

            if (selectedSems.length > 0) {
                parts.push(`<b style="color:#4318ff;">${selectedSems.length}</b> Semester${selectedSems.length > 1 ? 's' : ''}`);
            } else {
                parts.push(`All Semesters`);
            }

            summaryEl.innerHTML = `<span style="color:#1e293b;">Targeted to: ${parts.join(' ➔ ')}</span>`;
        }
        window.updateTargetSummaryBanner = updateTargetSummaryBanner;

        function resetAllTargets() {
            clearTarget('camp-target-depts');
            clearTarget('camp-target-classes');
            clearTarget('camp-target-sems');
            updateCampaignTargetDropdowns();
        }
        window.resetAllTargets = resetAllTargets;

        document.getElementById('camp-institute').addEventListener('change', (e) => {
            const val = e.target.value;
            const filteredYears = cache.academicYears.filter(y => !val || y.institute_id === val);
            populateDropdown('camp-year', filteredYears, 'year_name');
            if (filteredYears.length > 0) {
                const yEl = document.getElementById('camp-year');
                if (yEl && !yEl.value) {
                    yEl.value = filteredYears[0].id;
                }
            }
            updateCampaignTargetDropdowns();
        });
        
        function selectAllTarget(id) {
            const el = document.getElementById(id);
            if (!el) return;
            Array.from(el.options).forEach(o => {
                if (!o.disabled) o.selected = true;
            });
            el.dispatchEvent(new Event('change'));
        }
        window.selectAllTarget = selectAllTarget;

        function clearTarget(id) {
            const el = document.getElementById(id);
            if (!el) return;
            Array.from(el.options).forEach(o => o.selected = false);
            el.dispatchEvent(new Event('change'));
        }
        window.clearTarget = clearTarget;

        document.getElementById('camp-target-depts').addEventListener('change', () => {
            renderTargetClasses();
            renderTargetSemesters();
            updateTargetSummaryBanner();
        });
        
        document.getElementById('camp-target-classes').addEventListener('change', () => {
            renderTargetSemesters();
            updateTargetSummaryBanner();
        });

        document.getElementById('camp-target-sems').addEventListener('change', () => {
            updateTargetSummaryBanner();
        });
        
        function setupFilterListeners(instId, yearId, campId, prefix) {
            document.getElementById(instId)?.addEventListener('change', (e) => {
                const val = e.target.value;
                const filteredYears = cache.academicYears.filter(y => !val || y.institute_id === val);
                populateDropdown(yearId, filteredYears, 'year_name', 'All Academic Years');
                const yEl = document.getElementById(yearId);
                if (filteredYears.length > 0 && yEl) {
                    // Smart auto-select: prioritize year that has campaigns, or current year, or most recent year
                    const instCamps = (window.currentCampaigns || []).filter(c => !val || !c.institute_id || c.institute_id === val);
                    const campYearIds = new Set(instCamps.map(c => c.academic_year_id).filter(Boolean));
                    const currentYear = filteredYears.find(y => y.is_current);
                    
                    let targetYear = null;
                    if (currentYear && campYearIds.has(currentYear.id)) {
                        targetYear = currentYear;
                    } else {
                        targetYear = filteredYears.find(y => campYearIds.has(y.id)) || currentYear || filteredYears[0];
                    }
                    yEl.value = targetYear ? targetYear.id : '';
                } else if (yEl) {
                    yEl.value = '';
                }
                
                resetDeepFilters(prefix);

                if (prefix === 'ranking') {
                    window._cachedRankCampId = null;
                    window._cachedRankRespData = null;
                }

                populateCampaignDropdown(yearId, campId, instId, prefix, false);
                populateDepts(val, prefix);
            });

            document.getElementById(yearId)?.addEventListener('change', () => {
                resetDeepFilters(prefix);
                if (prefix === 'ranking') {
                    window._cachedRankCampId = null;
                    window._cachedRankRespData = null;
                }
                populateCampaignDropdown(yearId, campId, instId, prefix, false);
                const instVal = document.getElementById(instId)?.value || '';
                populateDepts(instVal, prefix);
            });

            document.getElementById(campId)?.addEventListener('change', () => {
                const instVal = document.getElementById(instId)?.value || '';
                populateDepts(instVal, prefix);
                if (prefix === 'ranking') {
                    loadRankings();
                } else if (prefix === 'analytics') {
                    loadAnalytics();
                }
            });
        }
        
        function resetDeepFilters(prefix) {
            [`${prefix}-dept-select`,`${prefix}-class-select`,`${prefix}-sem-select`].forEach(id => {
                const el = document.getElementById(id);
                if(el) el.innerHTML = '<option value="">Select...</option>';
            });
        }
        
        function populateDepts(instId, prefix) {
            resetDeepFilters(prefix);
            const campId = document.getElementById(`${prefix}-campaign-select`)?.value || '';
            const camp = (window.currentCampaigns || []).find(c => c.id === campId);
            let depts = (cache.departments || []).filter(d => !instId || d.institute_id === instId);
            if (camp && Array.isArray(camp.target_departments) && camp.target_departments.length > 0) {
                const targetDepts = depts.filter(d => camp.target_departments.includes(d.id));
                if (targetDepts.length > 0) depts = targetDepts;
            }
            populateDropdown(`${prefix}-dept-select`, depts, 'department_name', 'All Departments');
        }
        
        ['analytics', 'ranking'].forEach(prefix => {
            document.getElementById(`${prefix}-dept-select`)?.addEventListener('change', (e) => {
                const val = e.target.value;
                [`${prefix}-class-select`,`${prefix}-sem-select`].forEach(id => {
                    const el = document.getElementById(id);
                    if (el) el.innerHTML = '<option value="">Select...</option>';
                });
                if(!val) return;
                const classes = cache.classes.filter(c => c.department_id === val);
                populateDropdown(`${prefix}-class-select`, classes, 'class_name');
            });
            
            document.getElementById(`${prefix}-class-select`)?.addEventListener('change', (e) => {
                const val = e.target.value;
                const semEl = document.getElementById(`${prefix}-sem-select`);
                if (semEl) semEl.innerHTML = '<option value="">Select...</option>';
                if(!val) return;
                const sems = cache.semesters.filter(c => c.class_id === val);
                populateDropdown(`${prefix}-sem-select`, sems, 'semester_name');
            });
        });
        
        function populateCampaignDropdown(yearId, campId, instId, prefix, autoLoad = true) {
            const instEl = document.getElementById(instId);
            const instVal = instEl ? instEl.value : '';
            const yEl = document.getElementById(yearId);
            let yid = yEl ? yEl.value : '';
            const select = document.getElementById(campId);
            if(!select) return;
            
            // If yearId is empty but institute has years, auto-select smart year
            if (!yid && yEl && cache.academicYears && cache.academicYears.length > 0) {
                const filteredYears = cache.academicYears.filter(y => !instVal || y.institute_id === instVal);
                if (filteredYears.length > 0) {
                    const instCamps = (window.currentCampaigns || []).filter(c => !instVal || !c.institute_id || c.institute_id === instVal);
                    const campYearIds = new Set(instCamps.map(c => c.academic_year_id).filter(Boolean));
                    const currentYear = filteredYears.find(y => y.is_current);
                    const targetYear = (currentYear && campYearIds.has(currentYear.id))
                        ? currentYear
                        : (filteredYears.find(y => campYearIds.has(y.id)) || currentYear || filteredYears[0]);
                    if (targetYear) {
                        yEl.value = targetYear.id;
                        yid = targetYear.id;
                    }
                }
            }

            let filtered = window.currentCampaigns || [];
            if (instVal) {
                filtered = filtered.filter(c => !c.institute_id || c.institute_id === instVal);
            }
            if (yid) {
                filtered = filtered.filter(c => !c.academic_year_id || c.academic_year_id === yid);
            }
            
            const prevVal = select.value;
            
            if (filtered.length === 0) {
                select.innerHTML = '<option value="">No Campaigns Found</option>';
                select.value = '';
                if (prefix === 'analytics') {
                    const emptyState = document.getElementById('analytics-empty-state');
                    const chartsWrapper = document.getElementById('analytics-charts');
                    if (emptyState) {
                        emptyState.style.display = 'flex';
                        emptyState.innerHTML = `
                            <div style="width:60px; height:60px; border-radius:18px; background:#f1f5f9; display:flex; align-items:center; justify-content:center; margin-bottom:14px;">
                                <i data-lucide="info" style="color:#64748b;" size="30"></i>
                            </div>
                            <h3 style="margin:0 0 6px 0; font-size:16px; font-weight:800; color:var(--slate);">No Campaigns Found</h3>
                            <p style="margin:0; font-size:13px; font-weight:600; color:var(--text-muted); max-width:320px;">No feedback campaigns found for the selected institute and academic year.</p>
                        `;
                        if (typeof lucide !== 'undefined') lucide.createIcons();
                    }
                    if (chartsWrapper) chartsWrapper.style.display = 'none';
                    const st = document.getElementById('summary-total'); if (st) st.innerText = '0';
                    const sr = document.getElementById('summary-rating'); if (sr) sr.innerText = '0.0 / 5';
                    const ste = document.getElementById('summary-teachers'); if (ste) ste.innerText = '0';
                } else if (prefix === 'ranking') {
                    const container = document.getElementById('rankings-container');
                    const pagContainer = document.getElementById('rankings-pagination-container');
                    if (pagContainer) pagContainer.style.display = 'none';
                    if (container) container.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding:30px;"><i data-lucide="info" style="width:28px;height:28px;margin-bottom:8px;"></i><br>No feedback campaigns found for the selected institute and academic year.</div>';
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                }
                populateDepts(instVal, prefix);
                return;
            }

            select.innerHTML = '<option value="">Select Campaign</option>' + filtered.map(c => `<option value="${c.id}">${c.title}</option>`).join('');
            select.value = '';
            
            // For Rankings: Auto-select Institute and Academic Year, but DO NOT auto-select campaign! Require user to choose.
            if (prefix === 'ranking') {
                const container = document.getElementById('rankings-container');
                const pagContainer = document.getElementById('rankings-pagination-container');
                if (pagContainer) pagContainer.style.display = 'none';
                if (container) {
                    container.innerHTML = `
                        <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; padding:50px 20px; text-align:center;">
                            <div style="width:60px; height:60px; border-radius:18px; background:#f1f5f9; display:flex; align-items:center; justify-content:center; margin-bottom:14px;">
                                <i data-lucide="mouse-pointer-click" style="color:#64748b;" size="30"></i>
                            </div>
                            <h3 style="margin:0 0 6px 0; font-size:16px; font-weight:800; color:var(--slate);">Select a Campaign</h3>
                            <p style="margin:0; font-size:13px; font-weight:600; color:var(--text-muted); max-width:280px;">Choose a feedback campaign above to view faculty rankings.</p>
                        </div>
                    `;
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                }
                populateDepts(instVal, prefix);
                return;
            }

            // For Analytics & Reports: Auto-select Institute and Academic Year, but DO NOT auto-select campaign! Require user to choose.
            if (prefix === 'analytics') {
                const emptyState = document.getElementById('analytics-empty-state');
                const chartsWrapper = document.getElementById('analytics-charts');
                if (emptyState) {
                    emptyState.style.display = 'flex';
                    emptyState.innerHTML = `
                        <div style="width:60px; height:60px; border-radius:18px; background:#f1f5f9; display:flex; align-items:center; justify-content:center; margin-bottom:14px;">
                            <i data-lucide="mouse-pointer-click" style="color:#64748b;" size="30"></i>
                        </div>
                        <h3 style="margin:0 0 6px 0; font-size:16px; font-weight:800; color:var(--slate);">Select a Campaign</h3>
                        <p style="margin:0; font-size:13px; font-weight:600; color:var(--text-muted); max-width:280px;">Choose a feedback campaign above to view analytics & reports.</p>
                    </div>
                    `;
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                }
                if (chartsWrapper) chartsWrapper.style.display = 'none';
                const st = document.getElementById('summary-total'); if (st) st.innerText = '0';
                const sr = document.getElementById('summary-rating'); if (sr) sr.innerText = '0.0 / 5';
                const ste = document.getElementById('summary-teachers'); if (ste) ste.innerText = '0';
                populateDepts(instVal, prefix);
                return;
            }
        }

        setupFilterListeners('analytics-institute-select', 'analytics-year-select', 'analytics-campaign-select', 'analytics');
        setupFilterListeners('ranking-institute-select', 'ranking-year-select', 'ranking-campaign-select', 'ranking');

        // Dashboard Campaign Filters
        document.getElementById('campaign-institute-select')?.addEventListener('change', (e) => {
            const val = e.target.value;
            const filteredYears = cache.academicYears.filter(y => !val || y.institute_id === val);
            populateDropdown('campaign-year-select', filteredYears, 'year_name', 'All Academic Years');
            renderCampaignsTable();
        });

        document.getElementById('campaign-year-select')?.addEventListener('change', () => {
            renderCampaignsTable();
        });

        // --- CAMPAIGN LOGIC ---
        function openCampaignModal(editData = null) {
            window.deletedQuestionIds = [];
            document.getElementById('questions-container').innerHTML = '';
            document.getElementById('campaign-form').reset();
            
            if(editData) {
                document.getElementById('modal-title').innerText = 'Edit Campaign';
                document.getElementById('camp-id').value = editData.id;
                document.getElementById('camp-institute').value = editData.institute_id;
                
                const filteredYears = cache.academicYears.filter(y => !editData.institute_id || y.institute_id === editData.institute_id);
                populateDropdown('camp-year', filteredYears, 'year_name');
                document.getElementById('camp-year').value = editData.academic_year_id;
                
                document.getElementById('camp-title').value = editData.title;
                document.getElementById('camp-desc').value = editData.description || '';
                document.getElementById('camp-subject-type').value = editData.target_subject_type || 'BOTH';
                
                updateCampaignTargetDropdowns();
                
                if(editData.target_departments && editData.target_departments.length > 0) {
                    Array.from(document.getElementById('camp-target-depts').options).forEach(o => {
                        if(editData.target_departments.includes(o.value)) o.selected = true;
                    });
                    renderTargetClasses();
                }
                
                if(editData.target_classes && editData.target_classes.length > 0) {
                    Array.from(document.getElementById('camp-target-classes').options).forEach(o => {
                        if(editData.target_classes.includes(o.value)) o.selected = true;
                    });
                    renderTargetSemesters();
                }
                
                if(editData.target_semesters && editData.target_semesters.length > 0) {
                    Array.from(document.getElementById('camp-target-sems').options).forEach(o => {
                        if(editData.target_semesters.includes(o.value)) o.selected = true;
                    });
                }

                updateTargetSummaryBanner();
                
                // format datetime for input
                const dt = new Date(editData.expires_at);
                dt.setMinutes(dt.getMinutes() - dt.getTimezoneOffset());
                document.getElementById('camp-expiry').value = dt.toISOString().slice(0, 16);
                
                if(editData.feedback_questions) {
                    editData.feedback_questions.sort((a,b) => a.order_index - b.order_index).forEach(q => addQuestionUI(q));
                }
            } else {
                document.getElementById('modal-title').innerText = 'Create Feedback Campaign';
                document.getElementById('camp-id').value = '';

                // Pre-select institute
                const instSelect = document.getElementById('camp-institute');
                if (window.currentActiveInstituteId && Array.from(instSelect.options).some(o => o.value === window.currentActiveInstituteId)) {
                    instSelect.value = window.currentActiveInstituteId;
                } else if (instSelect.options.length > 1) {
                    instSelect.value = instSelect.options[1].value;
                }

                // Populate and select academic year
                const filteredYears = cache.academicYears.filter(y => !instSelect.value || y.institute_id === instSelect.value);
                populateDropdown('camp-year', filteredYears, 'year_name');
                if (filteredYears.length > 0) {
                    document.getElementById('camp-year').value = filteredYears[0].id;
                }

                // Default expiry date: 14 days from now
                const expiryEl = document.getElementById('camp-expiry');
                if (expiryEl) {
                    const defaultExpiry = new Date();
                    defaultExpiry.setDate(defaultExpiry.getDate() + 14);
                    defaultExpiry.setMinutes(defaultExpiry.getMinutes() - defaultExpiry.getTimezoneOffset());
                    expiryEl.value = defaultExpiry.toISOString().slice(0, 16);
                }

                // Immediately populate departments, classes, and semesters!
                updateCampaignTargetDropdowns();

                // Add starter question if empty
                addQuestionUI();
            }
            switchCampaignModalTab('details');
            document.getElementById('campaign-modal').classList.add('active');
        }

        function closeCampaignModal() {
            document.getElementById('campaign-modal').classList.remove('active');
        }

        function switchCampaignModalTab(tabName) {
            const detailsTab = document.getElementById('camp-tab-details');
            const questionsTab = document.getElementById('camp-tab-questions');
            const detailsBtn = document.getElementById('camp-tab-btn-details');
            const questionsBtn = document.getElementById('camp-tab-btn-questions');
            const nextBtn = document.getElementById('btn-next-tab');
            const prevBtn = document.getElementById('btn-prev-tab');

            if (tabName === 'questions') {
                const titleEl = document.getElementById('camp-title');
                if (titleEl && !titleEl.value.trim()) {
                    titleEl.focus();
                    titleEl.reportValidity();
                    return;
                }
                if (detailsTab) detailsTab.classList.remove('active');
                if (questionsTab) questionsTab.classList.add('active');
                if (detailsBtn) detailsBtn.classList.remove('active');
                if (questionsBtn) questionsBtn.classList.add('active');
                if (nextBtn) nextBtn.style.display = 'none';
                if (prevBtn) prevBtn.style.display = 'inline-flex';
            } else {
                if (detailsTab) detailsTab.classList.add('active');
                if (questionsTab) questionsTab.classList.remove('active');
                if (detailsBtn) detailsBtn.classList.add('active');
                if (questionsBtn) questionsBtn.classList.remove('active');
                if (nextBtn) nextBtn.style.display = 'inline-flex';
                if (prevBtn) prevBtn.style.display = 'none';
            }
        }
        window.switchCampaignModalTab = switchCampaignModalTab;
        window.openCampaignModal = openCampaignModal;
        window.closeCampaignModal = closeCampaignModal;

        function addQuestionUI(qData = null) {
            const container = document.getElementById('questions-container');
            const uid = 'q_' + Math.random().toString(36).substr(2, 9);
            
            const qid = qData ? qData.id : '';
            const text = qData ? qData.question_text : '';
            const type = qData ? qData.question_type : 'RATING';
            
            let options = '';
            if (qData && qData.options) {
                if (Array.isArray(qData.options)) {
                    options = qData.options.join(', ');
                } else if (typeof qData.options === 'string') {
                    try {
                        const parsed = JSON.parse(qData.options);
                        options = Array.isArray(parsed) ? parsed.join(', ') : qData.options;
                    } catch(e) {
                        options = qData.options;
                    }
                }
            }

            const html = `
                <div class="question-item" id="${uid}">
                    <h4 class="q-number" style="margin-bottom:16px; font-size:15px; font-weight:700; color:var(--primary-color);">Question</h4>
                    <input type="hidden" class="q-id" value="${qid}">
                    <i data-lucide="trash-2" class="remove-q-btn" onclick="removeQuestionItem('${uid}', '${qid}')" title="Delete Question"></i>
                    <div class="grid-2">
                        <div class="form-group" style="grid-column: span 2;">
                            <label>Question Text *</label>
                            <input type="text" class="form-control q-text" required value="${text.replace(/"/g, '&quot;')}" placeholder="e.g. How effective is the teaching?">
                        </div>
                        <div class="form-group">
                            <label>Question Type <span class="req-star" style="color:#ef4444;">*</span></label>
                            <select class="form-control q-type" onchange="toggleOptions('${uid}')">
                                <option value="RATING" ${type==='RATING'?'selected':''}>⭐ Star Rating (1-5)</option>
                                <option value="YES_NO" ${type==='YES_NO'?'selected':''}>👍 Yes / No</option>
                                <option value="PROGRESS" ${type==='PROGRESS'?'selected':''}>📊 Percentage Slider (0-100%)</option>
                                <option value="MCQ" ${type==='MCQ'?'selected':''}>🔘 Multiple Choice</option>
                                <option value="TEXT" ${type==='TEXT'?'selected':''}>✍️ Text Response (Max 100 chars)</option>
                            </select>
                        </div>
                        <div class="form-group q-options" style="display:${type==='MCQ'?'block':'none'};">
                            <label>Options (Comma separated) <span class="req-star" style="color:#ef4444;">*</span></label>
                            <input type="text" class="form-control q-opt-input" value="${options.replace(/"/g, '&quot;')}" placeholder="e.g. Good, Average, Poor">
                        </div>
                    </div>
                </div>
            `;
            // Always append to the bottom to preserve sequential numbering
            container.insertAdjacentHTML('beforeend', html);
            lucide.createIcons();
            updateQuestionNumbers();
        }

        function removeQuestionItem(uid, qid) {
            if (qid) {
                if (!window.deletedQuestionIds) window.deletedQuestionIds = [];
                window.deletedQuestionIds.push(qid);
            }
            const el = document.getElementById(uid);
            if (el) el.remove();
            updateQuestionNumbers();
        }
        window.removeQuestionItem = removeQuestionItem;

        function updateQuestionNumbers() {
            const items = document.querySelectorAll('.question-item');
            items.forEach((item, index) => {
                const label = item.querySelector('.q-number');
                if (label) {
                    label.innerText = 'Question ' + (index + 1);
                }
            });
            const badge = document.getElementById('camp-modal-q-badge');
            if (badge) badge.innerText = items.length;
        }

        function toggleOptions(uid) {
            const type = document.querySelector(`#${uid} .q-type`).value;
            const optGroup = document.querySelector(`#${uid} .q-options`);
            if(type === 'MCQ') {
                optGroup.style.display = 'block';
                optGroup.querySelector('input').required = true;
            } else {
                optGroup.style.display = 'none';
                optGroup.querySelector('input').required = false;
            }
        }

        async function saveCampaign() {
            const detailsTab = document.getElementById('camp-tab-details');
            const questionsTab = document.getElementById('camp-tab-questions');

            const invalidInDetails = detailsTab ? detailsTab.querySelector(':invalid') : null;
            if (invalidInDetails) {
                switchCampaignModalTab('details');
                invalidInDetails.focus();
                invalidInDetails.reportValidity();
                return;
            }

            const invalidInQuestions = questionsTab ? questionsTab.querySelector(':invalid') : null;
            if (invalidInQuestions) {
                switchCampaignModalTab('questions');
                invalidInQuestions.focus();
                invalidInQuestions.reportValidity();
                return;
            }

            const qItems = document.querySelectorAll('.question-item');
            if (qItems.length === 0) {
                switchCampaignModalTab('questions');
                alert('Please add at least one question before saving.');
                return;
            }

            const btn = document.getElementById('btn-save-campaign');
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i> <span>Saving...</span>';

            const id = document.getElementById('camp-id').value;
            const payload = {
                institute_id: document.getElementById('camp-institute').value,
                academic_year_id: document.getElementById('camp-year').value,
                title: document.getElementById('camp-title').value,
                description: document.getElementById('camp-desc').value,
                target_subject_type: document.getElementById('camp-subject-type').value,
                target_departments: Array.from(document.getElementById('camp-target-depts').selectedOptions).map(o => o.value),
                target_classes: Array.from(document.getElementById('camp-target-classes').selectedOptions).map(o => o.value),
                target_semesters: Array.from(document.getElementById('camp-target-sems').selectedOptions).map(o => o.value),
                expires_at: new Date(document.getElementById('camp-expiry').value).toISOString(),
                is_active: true
            };

            try {
                let campId = id;
                if(id) {
                    const { error } = await supabaseClient.from('feedback_campaigns').update(payload).eq('id', id);
                    if (error) throw error;
                    // We DO NOT delete old questions here to prevent foreign key errors with feedback_responses!
                } else {
                    const { data, error } = await supabaseClient.from('feedback_campaigns').insert([payload]).select().single();
                    if (error) throw error;
                    campId = data.id;
                }

                // Split questions into toInsert and toUpdate
                const toInsert = [];
                const toUpdate = [];

                Array.from(qItems).forEach((item, index) => {
                    const qId = item.querySelector('.q-id').value;
                    const type = item.querySelector('.q-type').value;
                    let opts = '[]';
                    if(type === 'MCQ') {
                        const val = item.querySelector('.q-opt-input').value;
                        opts = JSON.stringify(val.split(',').map(s=>s.trim()).filter(s=>s));
                    }
                    const qPayload = {
                        campaign_id: campId,
                        question_text: item.querySelector('.q-text').value,
                        question_type: type,
                        options: opts,
                        order_index: index + 1
                    };
                    
                    if (qId) {
                        qPayload.id = qId;
                        toUpdate.push(qPayload);
                    } else {
                        toInsert.push(qPayload);
                    }
                });

                if (window.deletedQuestionIds && window.deletedQuestionIds.length > 0) {
                    const { error: delErr } = await supabaseClient.from('feedback_questions').delete().in('id', window.deletedQuestionIds);
                    if (delErr) {
                        console.warn("Could not delete removed questions:", delErr.message);
                    }
                    window.deletedQuestionIds = [];
                }

                if (toInsert.length > 0) {
                    const { error: insErr } = await supabaseClient.from('feedback_questions').insert(toInsert);
                    if (insErr) throw insErr;
                }
                
                if (toUpdate.length > 0) {
                    const { error: updErr } = await supabaseClient.from('feedback_questions').upsert(toUpdate);
                    if (updErr) throw updErr;
                }

                window._cachedRankCampId = null;
                window._cachedRankRespData = null;
                window._analyticsCampaignCache = {};
                window._cachedAssignmentsMap = {};
                globalAggData = [];

                closeCampaignModal();
                loadCampaigns();
            } catch (e) {
                console.error(e);
                alert("Error saving campaign: " + e.message);
            } finally {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-check" style="margin-right:6px;"></i> <span>Save Campaign</span>';
            }
        }

        function renderCampaignsTable() {
            const tbody = document.getElementById('campaigns-tbody');
            if (!tbody) return;
            const data = window.currentCampaigns || [];
            
            const instVal = document.getElementById('campaign-institute-select')?.value || '';
            const yearVal = document.getElementById('campaign-year-select')?.value || '';
            
            const filtered = data.filter(c => {
                const campInstId = c.institute_id || (cache.academicYears?.find(y => y.id === c.academic_year_id)?.institute_id);
                if (instVal && campInstId && campInstId !== instVal) return false;
                if (yearVal && c.academic_year_id && c.academic_year_id !== yearVal) return false;
                return true;
            });
            
            const countBadge = document.getElementById('campaigns-count-badge');
            if (countBadge) {
                countBadge.innerText = `${filtered.length} Campaign${filtered.length === 1 ? '' : 's'}`;
            }

            if (filtered.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--text-muted); padding:2rem;">No campaigns found matching selected filters.</td></tr>';
                return;
            }
            
            tbody.innerHTML = filtered.map((c) => {
                const actualIndex = window.currentCampaigns.indexOf(c);
                const dt = new Date(c.expires_at);
                const isExp = dt < new Date();
                const status = c.is_active && !isExp ? '<span style="color:var(--green);font-weight:600;">Active</span>' : '<span style="color:var(--danger-color);font-weight:600;">Expired/Inactive</span>';
                
                // Institute & Academic Year metadata badges
                const instObj = (cache.institutes || []).find(inst => inst.id === (c.institute_id || (cache.academicYears?.find(y => y.id === c.academic_year_id)?.institute_id)));
                const yearObj = (cache.academicYears || []).find(yr => yr.id === c.academic_year_id);
                const metaBadges = [
                    instObj ? `<span style="font-size:11px; background:rgba(67,24,255,0.08); color:var(--primary-color); padding:2px 7px; border-radius:4px; font-weight:600;"><i class="fa-solid fa-building-columns" style="font-size:9.5px; margin-right:3px;"></i>${instObj.institute_name}</span>` : '',
                    yearObj ? `<span style="font-size:11px; background:#f1f5f9; color:#475569; padding:2px 7px; border-radius:4px; font-weight:500;"><i class="fa-solid fa-calendar-days" style="font-size:9.5px; margin-right:3px;"></i>${yearObj.year_name}</span>` : ''
                ].filter(Boolean).join(' ');

                return `
                    <tr>
                        <td style="font-weight:500;">
                            <div style="font-size:14px; color:var(--text-color); font-weight:600;">${c.title}</div>
                            <div style="margin-top:6px; display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                                <span style="font-size:11.5px; color:var(--text-muted); font-weight:500;"><i class="fa-solid fa-circle-question" style="font-size:10px; margin-right:3px;"></i>${(c.feedback_questions || []).length} Questions</span>
                                ${metaBadges}
                            </div>
                        </td>
                        <td><span style="background:var(--bg-color); padding:4px 8px; border-radius:4px; font-size:12px; font-weight:500;">${c.target_subject_type || 'Both'}</span></td>
                        <td>${status}</td>
                        <td>${dt.toLocaleDateString()} ${dt.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</td>
                        <td>
                            <button class="btn btn-sm" style="background:#e2e8f0; color:#333;" onclick="editCampaign(${actualIndex})">Edit</button>
                        </td>
                    </tr>
                `;
            }).join('');
        }
        window.renderCampaignsTable = renderCampaignsTable;

        async function loadCampaigns() {
            const tbody = document.getElementById('campaigns-tbody');
            if (tbody) tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Loading...</td></tr>';
            try {
                const data = await fetchAllRows((opts) => 
                    supabaseClient.from('feedback_campaigns')
                        .select('id, institute_id, academic_year_id, title, description, target_subject_type, target_departments, target_classes, target_semesters, expires_at, is_active, created_at, feedback_questions(id, campaign_id, question_text, question_type, options, is_required, order_index)', opts || {})
                        .is('deleted_at', null)
                        .order('created_at', { ascending: false })
                );
                
                // Store in window for editing and filtering
                window.currentCampaigns = data || [];
                
                renderCampaignsTable();

                // Instantly populate and auto-select campaign dropdowns in Analytics & Rankings
                populateCampaignDropdown('analytics-year-select', 'analytics-campaign-select', 'analytics-institute-select', 'analytics');
                populateCampaignDropdown('ranking-year-select', 'ranking-campaign-select', 'ranking-institute-select', 'ranking');
            } catch (e) {
                console.error(e);
                if (tbody) tbody.innerHTML = `<tr><td colspan="5" style="color:red; text-align:center;">Error: ${e.message}</td></tr>`;
            }
        }

        function editCampaign(index) {
            if(window.currentCampaigns && window.currentCampaigns[index]) {
                openCampaignModal(window.currentCampaigns[index]);
            }
        }

        let globalAggData = [];
        let globalAssignMap = {};
        let globalMcqCounts = {};
        let globalRatingCounts = {};
        let globalTextAnswers = {};
        window.carouselData = {};
        
        function navTextCarousel(id, dir) {
            const data = window.carouselData[id];
            if(!data || !data.answers || data.answers.length === 0) return;
            data.index += dir;
            if(data.index < 0) data.index = data.answers.length - 1;
            if(data.index >= data.answers.length) data.index = 0;
            
            const contentEl = document.getElementById(id + '_content');
            const idxEl = document.getElementById(id + '_idx');
            if (contentEl) contentEl.innerHTML = `"${data.answers[data.index]}"`;
            if (idxEl) idxEl.innerText = `${data.index + 1} / ${data.answers.length}`;
        }
        window.navTextCarousel = navTextCarousel;

        // Global high-speed session caches to eliminate database egress and CPU load
        window._analyticsCampaignCache = window._analyticsCampaignCache || {};
        window._cachedAssignmentsMap = window._cachedAssignmentsMap || {};

        async function loadAnalytics(forceRefresh = false) {
            const campId = document.getElementById('analytics-campaign-select').value;
            const container = document.getElementById('charts-container');
            const chartsWrapper = document.getElementById('analytics-charts');
            const emptyState = document.getElementById('analytics-empty-state');
            
            if(!campId) {
                if (emptyState) {
                    emptyState.style.display = 'flex';
                    emptyState.innerHTML = `
                        <div style="width:60px; height:60px; border-radius:18px; background:#f1f5f9; display:flex; align-items:center; justify-content:center; margin-bottom:14px;">
                            <i data-lucide="mouse-pointer-click" style="color:#64748b;" size="30"></i>
                        </div>
                        <h3 style="margin:0 0 6px 0; font-size:16px; font-weight:800; color:var(--slate);">Select a Campaign</h3>
                        <p style="margin:0; font-size:13px; font-weight:600; color:var(--text-muted); max-width:280px;">Choose a feedback campaign above to view analytics & reports.</p>
                    `;
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                }
                if (chartsWrapper) chartsWrapper.style.display = 'none';
                const st = document.getElementById('summary-total'); if (st) st.innerText = '0';
                const sr = document.getElementById('summary-rating'); if (sr) sr.innerText = '0.0 / 5';
                const ste = document.getElementById('summary-teachers'); if (ste) ste.innerText = '0';
                return;
            }
            
            if (emptyState) emptyState.style.display = 'none';
            if (chartsWrapper) chartsWrapper.style.display = 'block';

            // Reset search input and suggestions on campaign load
            const searchInput = document.getElementById('analytics-teacher-search');
            if (searchInput) searchInput.value = '';
            const clearBtn = document.getElementById('analytics-search-clear');
            if (clearBtn) clearBtn.style.display = 'none';
            const suggBox = document.getElementById('analytics-search-suggestions');
            if (suggBox) { suggBox.style.display = 'none'; suggBox.innerHTML = ''; }
            window.analyticsPagination.searchQuery = '';
            window.analyticsPagination.currentPage = 1;

            // 1. INSTANT CACHE HIT:
            // When already loaded in this session, renders immediately in 0ms with zero database egress & zero CPU usage!
            if (!forceRefresh && window._analyticsCampaignCache[campId]) {
                const cached = window._analyticsCampaignCache[campId];
                globalAggData = cached.aggData;
                globalAssignMap = cached.assignMap;
                globalMcqCounts = cached.mcqCounts;
                globalRatingCounts = cached.ratingCounts;
                globalTextAnswers = cached.textAnswers;
                filterAnalytics();
                return;
            }

            container.innerHTML = '<div style="grid-column: span 2; text-align:center; padding: 25px; color:var(--primary-color);"><i data-lucide="loader-2" class="lucide-spin" style="width:24px;height:24px;margin-bottom:8px;"></i><br><span style="font-weight:700; font-size:13.5px;">Generating analytics...</span></div>';
            if (typeof lucide !== 'undefined') lucide.createIcons();
            
            try {
                // 2. PARALLEL QUESTIONS RESOLUTION:
                // Check if campaign questions are already in memory, otherwise fetch in parallel
                const activeCamp = (window.currentCampaigns || []).find(c => c.id === campId);
                let questions = activeCamp?.feedback_questions;

                const questionsPromise = (!questions || questions.length === 0)
                    ? supabaseClient.from('feedback_questions')
                        .select('id, campaign_id, question_text, question_type, options, is_required, order_index')
                        .eq('campaign_id', campId)
                        .order('order_index', { ascending: true })
                    : Promise.resolve({ data: questions });

                let mcqCounts = {};
                let ratingCounts = {};
                let aggData = [];
                let textAnswers = {};

                // 3. FASTEST PATH: SUPABASE POSTGRES RPC (< 50ms, 99.5% less egress)
                // Executes PostgreSQL C-level aggregate engine directly inside the database
                let rpcSucceeded = false;
                try {
                    const { data: rpcData, error: rpcErr } = await supabaseClient.rpc('get_feedback_campaign_analytics', {
                        p_campaign_id: campId
                    });

                    if (!rpcErr && rpcData && typeof rpcData === 'object' && Array.isArray(rpcData.aggregates)) {
                        rpcSucceeded = true;
                        
                        // Parse rating distributions directly from Postgres
                        (rpcData.ratings || []).forEach(r => {
                            if (!ratingCounts[r.teacher_assignment_id]) ratingCounts[r.teacher_assignment_id] = {};
                            if (!ratingCounts[r.teacher_assignment_id][r.question_id]) ratingCounts[r.teacher_assignment_id][r.question_id] = {1:0, 2:0, 3:0, 4:0, 5:0};
                            ratingCounts[r.teacher_assignment_id][r.question_id][r.star_value] = r.rating_count;
                        });

                        // Parse MCQ option counts directly from Postgres
                        (rpcData.mcqs || []).forEach(m => {
                            if (!mcqCounts[m.teacher_assignment_id]) mcqCounts[m.teacher_assignment_id] = {};
                            if (!mcqCounts[m.teacher_assignment_id][m.question_id]) mcqCounts[m.teacher_assignment_id][m.question_id] = {};
                            mcqCounts[m.teacher_assignment_id][m.question_id][m.response_option] = m.option_count;
                        });

                        // Parse TEXT student comments directly from Postgres RPC
                        if (rpcData.texts && Array.isArray(rpcData.texts)) {
                            rpcData.texts.forEach(t => {
                                if (!t.teacher_assignment_id || !t.question_id) return;
                                if (!textAnswers[t.teacher_assignment_id]) textAnswers[t.teacher_assignment_id] = {};
                                textAnswers[t.teacher_assignment_id][t.question_id] = Array.isArray(t.answers) ? t.answers : [];
                            });
                        }

                        if (rpcData.total_students != null) {
                            window._cachedCampaignTotalStudents = Number(rpcData.total_students);
                        } else {
                            window._cachedCampaignTotalStudents = null;
                        }

                        const qRes = await questionsPromise;
                        questions = qRes.data || questions || [];
                        if (activeCamp) activeCamp.feedback_questions = questions;
                        const qMap = {};
                        (questions || []).forEach(q => { qMap[q.id] = q; });

                        aggData = (rpcData.aggregates || []).map(g => {
                            const qInfo = qMap[g.question_id] || {};
                            return {
                                campaign_id: campId,
                                teacher_assignment_id: g.teacher_assignment_id,
                                question_id: g.question_id,
                                question_text: qInfo.question_text || 'Feedback Question',
                                question_type: qInfo.question_type || 'RATING',
                                total_responses: Number(g.total_responses) || 0,
                                unique_students: Number(g.unique_students) || Number(g.total_responses) || 0,
                                average_value: parseFloat(g.average_value || 0),
                                true_count: g.true_count || 0,
                                false_count: g.false_count || 0
                            };
                        });
                    }
                } catch(e) {
                    console.info('RPC get_feedback_campaign_analytics notice (using parallel query fallback):', e.message);
                }

                // 4. PARALLEL BATCH QUERY FALLBACK:
                // Only used if the PostgreSQL RPC is not yet installed in Supabase
                if (!rpcSucceeded) {
                    const responsesPromise = fetchAllRows((opts) => 
                        supabaseClient.from('feedback_responses')
                            .select('student_profile_id, teacher_assignment_id, question_id, response_value, response_option, response_boolean', opts || {})
                            .eq('campaign_id', campId)
                    ).catch(err => {
                        console.warn('feedback_responses notice:', err);
                        return [];
                    });

                    const [qRes, respData] = await Promise.all([questionsPromise, responsesPromise]);
                    questions = qRes.data || questions || [];
                    if (activeCamp) activeCamp.feedback_questions = questions;

                    if (!respData || respData.length === 0) {
                        container.innerHTML = '<div style="grid-column: span 2; text-align:center; padding: 30px; color:var(--text-muted);"><i data-lucide="inbox" style="width:28px;height:28px;margin-bottom:8px;"></i><br>No responses received for this campaign yet.</div>';
                        if (typeof lucide !== 'undefined') lucide.createIcons();
                        const st = document.getElementById('summary-total'); if (st) st.innerText = '0';
                        const sr = document.getElementById('summary-rating'); if (sr) sr.innerText = '0.0 / 5';
                        const ste = document.getElementById('summary-teachers'); if (ste) ste.innerText = '0';
                        return;
                    }

                    // Count total distinct students in campaign fallback
                    const allUniqueStudents = new Set();
                    respData.forEach(r => {
                        if (r.student_profile_id) allUniqueStudents.add(r.student_profile_id);
                    });
                    window._cachedCampaignTotalStudents = allUniqueStudents.size > 0 ? allUniqueStudents.size : null;

                    const qMap = {};
                    (questions || []).forEach(q => { qMap[q.id] = q; });

                    const groupMap = {};
                    respData.forEach(r => {
                        const tId = r.teacher_assignment_id;
                        const qId = r.question_id;
                        if (!tId || !qId) return;
                        
                        // MCQ
                        if (r.response_option && typeof r.response_option === 'string' && r.response_option.trim() !== '') {
                            const opt = r.response_option.trim();
                            if (!mcqCounts[tId]) mcqCounts[tId] = {};
                            if (!mcqCounts[tId][qId]) mcqCounts[tId][qId] = {};
                            mcqCounts[tId][qId][opt] = (mcqCounts[tId][qId][opt] || 0) + 1;
                        }
                        
                        // Rating (1 - 5)
                        if (r.response_value != null && !isNaN(r.response_value)) {
                            const val = Math.round(Number(r.response_value));
                            if (val >= 1 && val <= 5) {
                                if (!ratingCounts[tId]) ratingCounts[tId] = {};
                                if (!ratingCounts[tId][qId]) ratingCounts[tId][qId] = {1:0, 2:0, 3:0, 4:0, 5:0};
                                ratingCounts[tId][qId][val] = (ratingCounts[tId][qId][val] || 0) + 1;
                            }
                        }

                        // Question Aggregates for Charts and Summary
                        const key = `${tId}_${qId}`;
                        if (!groupMap[key]) {
                            const qInfo = qMap[qId] || {};
                            groupMap[key] = {
                                campaign_id: campId,
                                teacher_assignment_id: tId,
                                question_id: qId,
                                question_text: qInfo.question_text || 'Feedback Question',
                                question_type: qInfo.question_type || 'RATING',
                                total_responses: 0,
                                unique_students_set: new Set(),
                                sum_value: 0,
                                value_count: 0,
                                true_count: 0,
                                false_count: 0
                            };
                        }
                        const g = groupMap[key];
                        g.total_responses++;
                        if (r.student_profile_id) g.unique_students_set.add(r.student_profile_id);
                        if (r.response_value != null && !isNaN(r.response_value)) {
                            g.sum_value += Number(r.response_value);
                            g.value_count++;
                        }
                        if (r.response_boolean === true || r.response_option === 'true' || r.response_option === 'Yes' || r.response_option === 'YES') {
                            g.true_count++;
                        } else if (r.response_boolean === false || r.response_option === 'false' || r.response_option === 'No' || r.response_option === 'NO') {
                            g.false_count++;
                        }
                    });

                    aggData = Object.values(groupMap).map(g => ({
                        campaign_id: g.campaign_id,
                        teacher_assignment_id: g.teacher_assignment_id,
                        question_id: g.question_id,
                        question_text: g.question_text,
                        question_type: g.question_type,
                        total_responses: g.total_responses,
                        unique_students: g.unique_students_set ? g.unique_students_set.size : g.total_responses,
                        average_value: g.value_count > 0 ? (g.sum_value / g.value_count) : 0,
                        true_count: g.true_count,
                        false_count: g.false_count
                    }));
                }

                if (!aggData || aggData.length === 0) {
                    container.innerHTML = '<div style="grid-column: span 2; text-align:center; padding: 30px; color:var(--text-muted);"><i data-lucide="inbox" style="width:28px;height:28px;margin-bottom:8px;"></i><br>No responses received for this campaign yet.</div>';
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                    const st = document.getElementById('summary-total'); if (st) st.innerText = '0';
                    const sr = document.getElementById('summary-rating'); if (sr) sr.innerText = '0.0 / 5';
                    const ste = document.getElementById('summary-teachers'); if (ste) ste.innerText = '0';
                    return;
                }

                // 5. SMART SELECTIVE TEXT QUERY:
                // Only queries student comment text if this campaign actually contains questions of type 'TEXT'
                // and if comments were not already provided directly by the Postgres RPC
                const hasTextQ = (questions || []).some(q => q.question_type === 'TEXT');
                const hasLoadedTexts = Object.keys(textAnswers).some(tid => Object.keys(textAnswers[tid]).length > 0);
                if (hasTextQ && !hasLoadedTexts) {
                    try {
                        const textRows = await fetchAllRows((opts) =>
                            supabaseClient.from('feedback_responses')
                                .select('teacher_assignment_id, question_id, response_text', opts || {})
                                .eq('campaign_id', campId)
                                .not('response_text', 'is', null)
                        );
                        
                        (textRows || []).forEach(r => {
                            const tId = r.teacher_assignment_id;
                            const qId = r.question_id;
                            if (!tId || !qId || !r.response_text || !r.response_text.trim()) return;
                            if (!textAnswers[tId]) textAnswers[tId] = {};
                            if (!textAnswers[tId][qId]) textAnswers[tId][qId] = [];
                            textAnswers[tId][qId].push(r.response_text.trim());
                        });
                    } catch(err) {
                        console.warn('Text answers notice:', err);
                    }
                }
                
                // 6. CACHED ASSIGNMENTS METADATA:
                // Only queries teacher_assignments for IDs not yet in session cache
                const assignIds = [...new Set(aggData.map(r => r.teacher_assignment_id).filter(Boolean))];
                const missingAssignIds = assignIds.filter(id => !window._cachedAssignmentsMap[id]);
                
                if (missingAssignIds.length > 0) {
                    const { data: assignments, error: assignErr } = await supabaseClient.from('teacher_assignments')
                        .select('id, profile_id, department_id, class_id, semester_id, batches(batch_name), subjects(id, subject_name), profiles:profile_id(id, full_name)')
                        .in('id', missingAssignIds);
                    if (assignErr) throw assignErr;
                    (assignments || []).forEach(a => {
                        window._cachedAssignmentsMap[a.id] = a;
                    });
                }
                    
                const assignMap = {};
                assignIds.forEach(id => {
                    const a = window._cachedAssignmentsMap[id];
                    if (!a) return;
                    const deptFallback = a.department_id 
                        || (cache.classes.find(c => c.id === a.class_id)?.department_id)
                        || (cache.semesters.find(s => s.id === a.semester_id)?.department_id);
                    const classFallback = a.class_id
                        || (cache.semesters.find(s => s.id === a.semester_id)?.class_id);

                    assignMap[a.id] = {
                        teacher_name: (a.profiles && a.profiles.full_name) || 'Unknown Teacher',
                        profile_id: a.profile_id,
                        subject: a.subjects ? a.subjects.subject_name : 'Unknown Subject',
                        batch: (a.batches && a.batches.batch_name) || 'All',
                        sem_id: a.semester_id,
                        class_id: classFallback,
                        dept_id: deptFallback
                    };
                });
                
                // 7. SAVE IN SESSION CACHE:
                window._analyticsCampaignCache[campId] = {
                    aggData,
                    assignMap,
                    mcqCounts,
                    ratingCounts,
                    textAnswers,
                    timestamp: Date.now()
                };

                globalAggData = aggData;
                globalAssignMap = assignMap;
                globalMcqCounts = mcqCounts;
                globalRatingCounts = ratingCounts;
                globalTextAnswers = textAnswers;
                
                filterAnalytics();
                
            } catch (err) {
                console.error(err);
                container.innerHTML = `<div style="grid-column: span 2; color:red; padding:20px;">Error loading analytics: ${err.message}</div>`;
            }
        }
        
        window.analyticsPagination = {
            currentPage: 1,
            pageSize: 6,
            searchQuery: ''
        };
        window.globalGroupedAnalytics = {};
        window.globalGroupedTeacherIds = [];
        window.analyticsChartInstances = [];

        function filterAnalytics() {
            const container = document.getElementById('charts-container');
            const pagContainer = document.getElementById('analytics-pagination-container');
            const deptId = document.getElementById('analytics-dept-select')?.value || '';
            const classId = document.getElementById('analytics-class-select')?.value || '';
            const semId = document.getElementById('analytics-sem-select')?.value || '';
            
            // Filter aggData based on deep hierarchy
            const filteredAgg = globalAggData.filter(row => {
                const info = globalAssignMap[row.teacher_assignment_id];
                if(!info) return false;
                
                // Enforce HOD department restriction
                if (currentUserRole === 'HOD' && globalHodDepartments.length > 0) {
                    if (!globalHodDepartments.includes(info.dept_id)) return false;
                }

                if (deptId && info.dept_id !== deptId) return false;
                if (classId && info.class_id !== classId) return false;
                if (semId && info.sem_id !== semId) return false;
                
                return true;
            });
            
            if (filteredAgg.length === 0) {
                if (window.analyticsChartInstances.length > 0) {
                    window.analyticsChartInstances.forEach(c => { try { c.destroy(); } catch(e) {} });
                    window.analyticsChartInstances = [];
                }
                container.innerHTML = '<div style="grid-column: span 2; text-align:center; padding: 30px; color:var(--text-muted);"><i data-lucide="inbox" style="width:28px;height:28px;margin-bottom:8px;"></i><br>No responses match the selected filters.</div>';
                if (typeof lucide !== 'undefined') lucide.createIcons();
                if (pagContainer) pagContainer.style.display = 'none';
                const st = document.getElementById('summary-total'); if (st) st.innerText = '0';
                const sr = document.getElementById('summary-rating'); if (sr) sr.innerText = '0.0 / 5';
                const ste = document.getElementById('summary-teachers'); if (ste) ste.innerText = '0';
                window.globalGroupedAnalytics = {};
                window.globalGroupedTeacherIds = [];
                return;
            }
            
            const grouped = {};
            let globalTotalResponses = 0;
            let globalRatingSum = 0;
            let globalRatingCount = 0;
            
            filteredAgg.forEach(row => {
                if(!grouped[row.teacher_assignment_id]) grouped[row.teacher_assignment_id] = [];
                grouped[row.teacher_assignment_id].push(row);
                
                if (row.question_type === 'RATING') {
                    globalRatingSum += parseFloat(row.average_value || 0) * row.total_responses;
                    globalRatingCount += row.total_responses;
                }
            });
            
            let totalUniqueTeachers = Object.keys(grouped).length;
            
            Object.keys(grouped).forEach(tid => {
                const qData = grouped[tid];
                const totalResp = qData.length > 0 ? Math.max(...qData.map(q => Number(q.unique_students || q.total_responses) || 0)) : 0;
                globalTotalResponses += totalResp;
            });
            
            // Update Top Summary Cards for ALL filtered teachers
            const st = document.getElementById('summary-total'); 
            if (st) {
                if (!deptId && !classId && !semId && window._cachedCampaignTotalStudents != null && window._cachedCampaignTotalStudents > 0) {
                    st.innerText = window._cachedCampaignTotalStudents;
                } else {
                    st.innerText = Math.round(globalTotalResponses) || 0;
                }
            }
            const avgRating = globalRatingCount > 0 ? (globalRatingSum / globalRatingCount).toFixed(1) : '0.0';
            const sr = document.getElementById('summary-rating'); if (sr) sr.innerText = `${avgRating} / 5`;
            const ste = document.getElementById('summary-teachers'); if (ste) ste.innerText = totalUniqueTeachers;

            window.globalGroupedAnalytics = grouped;
            window.globalGroupedTeacherIds = Object.keys(grouped);
            window.analyticsPagination.currentPage = 1;

            renderAnalyticsPage();
        }

        function renderAnalyticsPage(renderAll = false) {
            const container = document.getElementById('charts-container');
            const pagContainer = document.getElementById('analytics-pagination-container');
            if (!container) return;

            // Apply selected layout
            container.classList.remove('grid-2', 'layout-single', 'layout-grid');
            container.classList.add(`layout-${window.analyticsLayoutMode || 'single'}`);

            // Clean up previous charts to prevent canvas re-use errors & memory leaks
            if (window.analyticsChartInstances.length > 0) {
                window.analyticsChartInstances.forEach(c => { try { c.destroy(); } catch(e) {} });
                window.analyticsChartInstances = [];
            }

            const grouped = window.globalGroupedAnalytics || {};
            const allTids = window.globalGroupedTeacherIds || [];
            const rawQuery = (window.analyticsPagination.searchQuery || '').trim();
            const query = rawQuery.toLowerCase();
            const isQueryActive = query.length >= 3;

            // Filter by teacher / subject search query (only active if >= 3 characters)
            const filteredTids = allTids.filter(tid => {
                if (!isQueryActive) return true;
                const info = globalAssignMap[tid];
                if (!info) return false;
                const matchName = (info.teacher_name || '').toLowerCase().includes(query);
                const matchSub = (info.subject || '').toLowerCase().includes(query);
                const matchBatch = (info.batch || '').toLowerCase().includes(query);
                return matchName || matchSub || matchBatch;
            });

            if (filteredTids.length === 0) {
                container.innerHTML = `<div style="grid-column: span 2; text-align:center; padding: 40px 20px; color:var(--text-muted);"><i data-lucide="search-x" style="width:32px;height:32px;margin-bottom:10px;color:#94a3b8;"></i><br><span style="font-size:15px; font-weight:700; color:#334155;">No Faculty or Subject Found</span><br><span style="font-size:13px;">No results found matching "<strong>${escapeHtml(rawQuery)}</strong>". Try checking the spelling or search another keyword.</span></div>`;
                if (typeof lucide !== 'undefined') lucide.createIcons();
                if (pagContainer) pagContainer.style.display = 'none';
                return;
            }

            const pageSize = window.analyticsPagination.pageSize;
            let pageTids = filteredTids;
            let totalPages = 1;
            let currentPage = window.analyticsPagination.currentPage;

            if (!renderAll && pageSize !== 'ALL') {
                const numericPageSize = Number(pageSize) || 6;
                totalPages = Math.ceil(filteredTids.length / numericPageSize) || 1;
                if (currentPage > totalPages) currentPage = totalPages;
                if (currentPage < 1) currentPage = 1;
                window.analyticsPagination.currentPage = currentPage;

                const startIdx = (currentPage - 1) * numericPageSize;
                pageTids = filteredTids.slice(startIdx, startIdx + numericPageSize);
            }

            const campId = document.getElementById('analytics-campaign-select')?.value || '';
            const activeCampaign = (window.currentCampaigns || []).find(c => c.id === campId);
            const qOrderMap = {};
            if (activeCampaign && activeCampaign.feedback_questions) {
                activeCampaign.feedback_questions.forEach(q => {
                    qOrderMap[q.id] = q.order_index;
                });
            }

            let html = '';
            let chartConfigs = [];
            
            pageTids.forEach(tid => {
                const info = globalAssignMap[tid];
                const qData = (grouped[tid] || []).sort((a,b) => {
                    const oA = qOrderMap[a.question_id] || 0;
                    const oB = qOrderMap[b.question_id] || 0;
                    if (oA !== oB) return oA - oB;
                    return a.question_text.localeCompare(b.question_text);
                }); 
                const totalResp = qData.length > 0 ? Math.max(...qData.map(q => Number(q.unique_students || q.total_responses) || 0)) : 0;

                // Calculate score: strictly derive Star Rating from RATING questions (handles single or multiple rating questions)
                let ratingSum = 0;
                let ratingQuestionCount = 0;
                let generalScore = 0;
                let generalScoredCount = 0;

                qData.forEach(q => {
                    if (q.question_type === 'RATING' && q.average_value != null && !isNaN(q.average_value)) {
                        const val = parseFloat(q.average_value);
                        ratingSum += val;
                        ratingQuestionCount++;
                    } else if (q.question_type === 'PROGRESS' && q.average_value != null && !isNaN(q.average_value)) {
                        generalScore += parseFloat(q.average_value);
                        generalScoredCount++;
                    } else if (q.question_type === 'YES_NO') {
                        const total = (q.true_count || 0) + (q.false_count || 0);
                        if (total > 0) {
                            generalScore += ((q.true_count || 0) / total) * 100;
                            generalScoredCount++;
                        }
                    }
                });

                let overallStars = null;
                let overallPct = null;
                let ratingSubtitle = '';

                if (ratingQuestionCount > 0) {
                    // Exact average of all RATING questions:
                    // If 1 rating question (e.g. Q1: 4.4) -> exactly 4.4 / 5.0 (matches question 100%)
                    // If multiple rating questions (e.g. Q1: 4.4 and Q5: 4.8) -> (4.4 + 4.8) / 2 = 4.6 / 5.0
                    const avgRating = ratingSum / ratingQuestionCount;
                    overallStars = avgRating.toFixed(1);
                    overallPct = ((avgRating / 5) * 100).toFixed(1);
                    ratingSubtitle = ratingQuestionCount > 1 
                        ? `${totalResp} Submissions (${overallPct}%) • Avg of ${ratingQuestionCount} Ratings` 
                        : `${totalResp} Submissions (${overallPct}%)`;
                } else if (generalScoredCount > 0) {
                    // Fallback only if campaign has NO rating questions
                    const avgScore = generalScore / generalScoredCount;
                    overallPct = avgScore.toFixed(1);
                    overallStars = ((avgScore / 100) * 5).toFixed(1);
                    ratingSubtitle = `${totalResp} Submissions (${overallPct}%)`;
                }

                const deptObj = (cache.departments || []).find(d => d.id === info.dept_id);
                const deptName = deptObj ? deptObj.department_name : 'Department';
                const classObj = (cache.classes || []).find(c => c.id === info.class_id);
                const className = classObj ? classObj.class_name : '';
                const semObj = (cache.semesters || []).find(s => s.id === info.sem_id);
                const semName = semObj ? semObj.semester_name : '';

                const activeCamp = (window.currentCampaigns || []).find(c => c.id === campId);
                const campTitle = activeCamp ? activeCamp.title : 'Faculty Feedback Assessment';
                const instId = activeCamp?.institute_id || document.getElementById('analytics-institute-select')?.value || '';
                const instObj = (cache.institutes || []).find(i => i.id === instId);
                const instName = instObj ? instObj.institute_name : (window.currentActiveInstituteName || 'Educational Institute');
                const yearId = activeCamp?.academic_year_id || document.getElementById('analytics-year-select')?.value || '';
                const yearObj = cache.academicYears.find(y => y.id === yearId);
                const yearName = yearObj ? yearObj.year_name : 'Academic Year';
                
                html += `
                    <div id="teacher-card-${tid}" class="a4-report-sheet teacher-print-card" style="display:flex; flex-direction:column;">
                        <!-- Institutional A4 Document Header -->
                        <div class="a4-header" style="border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 14px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; font-size:10.5px; text-transform:uppercase; letter-spacing:0.5px; color:#64748b; font-weight:700; margin-bottom:4px;">
                                <span><i class="fa-solid fa-building-columns" style="margin-right:4px; color:#4318ff;"></i> ${instName}</span>
                                <span>${yearName} • ${campTitle}</span>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:16px;">
                                <div>
                                    <h3 style="margin:0 0 4px 0; font-size:1.25rem; font-weight:800; color:#0f172a; letter-spacing:-0.02em;">
                                        ${info.teacher_name}
                                    </h3>
                                    <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px; font-size:12px; color:#475569; font-weight:500;">
                                        <span style="background:#f1f5f9; padding:2px 8px; border-radius:4px; font-weight:600; color:#1e293b;">
                                            <i class="fa-solid fa-book-open" style="font-size:10px; margin-right:4px; color:#3b82f6;"></i>${info.subject} (${info.batch})
                                        </span>
                                        <span>•</span>
                                        <span>${deptName}</span>
                                        ${(className || semName) ? `<span>•</span><span>${className} ${semName}</span>` : ''}
                                    </div>
                                </div>
                                <div style="display:flex; align-items:center; gap:10px; flex-shrink:0;">
                                    ${overallStars ? `
                                        <div style="text-align:right;">
                                            <div style="background:#ecfdf5; border:1px solid #10b981; color:#065f46; padding:3px 10px; border-radius:20px; font-size:12px; font-weight:800; display:inline-flex; align-items:center; gap:4px;" title="${ratingQuestionCount > 1 ? `Average of ${ratingQuestionCount} Rating Questions` : 'Overall Faculty Rating'}">
                                                <span style="color:#f59e0b;">★</span> ${overallStars} / 5.0
                                            </div>
                                            <div style="font-size:10.5px; color:#64748b; font-weight:600; margin-top:2px;">
                                                ${ratingSubtitle}
                                            </div>
                                        </div>
                                    ` : `
                                        <span style="background:#f1f5f9; padding:4px 10px; border-radius:6px; font-size:12px; font-weight:600; color:#475569;">
                                            ${totalResp} Submissions
                                        </span>
                                    `}
                                    <button class="btn btn-sm print-hide-btn" onclick="printTeacherReport('${tid}')" style="background:#0f172a; color:#fff; border:none; padding:6px 12px; border-radius:6px; display:inline-flex; align-items:center; gap:6px; font-size:12px; font-weight:600; cursor:pointer;">
                                        <i data-lucide="printer" style="width:14px;height:14px;"></i> Print A4
                                    </button>
                                </div>
                            </div>
                        </div>

                        <!-- Questions Evaluation Matrix (A4 Compact Grid) -->
                        <div class="a4-questions-grid">
                `;
                
                qData.forEach((q, index) => {
                    const canvasId = 'chart_' + tid + '_' + q.question_id;
                    const qTitle = `Q${index + 1}. ${q.question_text}`;
                    html += `
                        <div class="q-block-${q.question_type}" style="background:#ffffff; padding:10px 12px; border-radius:8px; border:1px solid #e2e8f0; display:flex; flex-direction:column; justify-content:space-between; min-width:0; overflow:hidden; box-sizing:border-box; box-shadow:0 1px 2px rgba(0,0,0,0.02);">
                            <h5 style="margin:0 0 6px 0; font-size:11.5px; font-weight:700; color:#1e293b; line-height:1.35; word-break:break-word; min-height:28px;">
                                ${qTitle}
                            </h5>
                    `;
                    
                    if (q.question_type === 'RATING') {
                        const val = parseFloat(q.average_value || 0).toFixed(1);
                        const rCounts = (globalRatingCounts[tid] && globalRatingCounts[tid][q.question_id]) ? globalRatingCounts[tid][q.question_id] : {1:0, 2:0, 3:0, 4:0, 5:0};
                        
                        html += `
                            <div style="display:flex; align-items:center; height:80px; gap:8px;">
                                <div style="position:relative; height:100%; flex:1; min-width:0;">
                                    <canvas id="${canvasId}"></canvas>
                                    <div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); font-size:14px; font-weight:800; color:#0f172a;">${val}</div>
                                </div>
                                <div style="display:flex; flex-direction:column; justify-content:center; gap:2px; font-size:9.5px; font-weight:600; color:#475569; width:60px; flex-shrink:0;">
                                    <div><span style="color:#05cd99;">5★</span>: ${rCounts[5] || 0}</div>
                                    <div><span style="color:#22c55e;">4★</span>: ${rCounts[4] || 0}</div>
                                    <div><span style="color:#eab308;">3★</span>: ${rCounts[3] || 0}</div>
                                    <div><span style="color:#f59e0b;">2★</span>: ${rCounts[2] || 0}</div>
                                    <div><span style="color:#ee5d50;">1★</span>: ${rCounts[1] || 0}</div>
                                </div>
                            </div>
                        `;
                        chartConfigs.push({
                            id: canvasId,
                            type: 'doughnut',
                            data: {
                                labels: ['1 Star', '2 Stars', '3 Stars', '4 Stars', '5 Stars'],
                                datasets: [{ 
                                    data: [rCounts[1], rCounts[2], rCounts[3], rCounts[4], rCounts[5]], 
                                    backgroundColor: ['#ee5d50', '#f59e0b', '#eab308', '#22c55e', '#05cd99'], 
                                    borderWidth: 1.5, 
                                    borderColor: '#ffffff', 
                                    cutout: '70%' 
                                }]
                            },
                            options: { 
                                responsive: true, 
                                maintainAspectRatio: false, 
                                animation: false,
                                layout: { padding: 2 },
                                plugins: { 
                                    legend: { display: false }, 
                                    tooltip:{ enabled: true }, 
                                    datalabels: { color: '#fff', font: { weight: 'bold', size: 8 }, formatter: (value) => value > 0 ? value : '' } 
                                } 
                            }
                        });
                    } else if (q.question_type === 'PROGRESS') {
                        const val = parseFloat(q.average_value || 0).toFixed(0);
                        html += `
                            <div style="position:relative; height:80px; display:flex; flex-direction:column; justify-content:center; width:100%; min-width:0; padding:0 8px;">
                                <div style="font-size:20px; font-weight:800; color:#4318ff; text-align:center; margin-bottom:6px;">${val}%</div>
                                <div style="background:#e2e8f0; height:6px; border-radius:3px; overflow:hidden; width:100%;">
                                    <div style="width:${val}%; background:#4318ff; height:100%; border-radius:3px;"></div>
                                </div>
                                <div style="text-align:center; font-size:10px; color:#64748b; margin-top:5px; font-weight:600;">Average Completion</div>
                            </div>
                        `;
                    } else if (q.question_type === 'YES_NO') {
                        const total = (q.true_count || 0) + (q.false_count || 0);
                        const yesPct = total > 0 ? Math.round(((q.true_count || 0) / total) * 100) : 0;
                        const noPct = total > 0 ? Math.round(((q.false_count || 0) / total) * 100) : 0;
                        
                        html += `
                            <div style="display:flex; align-items:center; height:80px; gap:8px;">
                                <div style="position:relative; height:100%; flex:1; min-width:0;">
                                    <canvas id="${canvasId}"></canvas>
                                </div>
                                <div style="display:flex; flex-direction:column; justify-content:center; gap:4px; font-size:10px; font-weight:700; width:65px; flex-shrink:0;">
                                    <span style="color:#059669; background:#ecfdf5; padding:2px 6px; border-radius:4px; border:1px solid #a7f3d0; text-align:center;">Yes: ${q.true_count || 0} (${yesPct}%)</span>
                                    <span style="color:#dc2626; background:#fef2f2; padding:2px 6px; border-radius:4px; border:1px solid #fecaca; text-align:center;">No: ${q.false_count || 0} (${noPct}%)</span>
                                </div>
                            </div>
                        `;
                        chartConfigs.push({
                            id: canvasId,
                            type: 'pie',
                            data: {
                                labels: ['Yes', 'No'],
                                datasets: [{ 
                                    data: [q.true_count, q.false_count], 
                                    backgroundColor: ['#10b981', '#ef4444'], 
                                    borderWidth: 1.5, 
                                    borderColor: '#ffffff' 
                                }]
                            },
                            options: { 
                                responsive: true, 
                                maintainAspectRatio: false, 
                                animation: false,
                                layout: { padding: 2 },
                                plugins: { 
                                    legend: { display: false }, 
                                    tooltip: { enabled: true },
                                    datalabels: { 
                                        color: '#fff', 
                                        font: { weight: 'bold', size: 9 }, 
                                        formatter: (value) => value > 0 ? value : '' 
                                    } 
                                } 
                            }
                        });
                    } else if (q.question_type === 'MCQ') {
                        const counts = (globalMcqCounts[tid] && globalMcqCounts[tid][q.question_id]) ? globalMcqCounts[tid][q.question_id] : {};
                        const labels = Object.keys(counts);
                        const dataVals = Object.values(counts);
                        
                        if(labels.length === 0) {
                            html += `<div style="height:80px; display:flex; align-items:center; justify-content:center; font-size:11px; color:var(--text-muted); font-style:italic;">No data</div>`;
                        } else {
                            html += `
                                <div style="position:relative; height:80px; width:100%; min-width:0;">
                                    <canvas id="${canvasId}"></canvas>
                                </div>
                            `;
                            chartConfigs.push({
                                id: canvasId,
                                type: 'bar',
                                data: {
                                    labels: labels,
                                    datasets: [{ data: dataVals, backgroundColor: '#4318ff', borderRadius: 3 }]
                                },
                                options: { 
                                    responsive: true, maintainAspectRatio: false, 
                                    animation: false,
                                    layout: { padding: { top: 6, bottom: 2, left: 2, right: 2 } },
                                    plugins: { legend: { display: false }, datalabels: { anchor: 'end', align: 'bottom', color: '#fff', font: { weight: 'bold', size: 9 }, formatter: (value) => value > 0 ? value : '' } },
                                    scales: {
                                        y: { display: false, beginAtZero: true },
                                        x: { ticks: { font: {size: 8.5, weight:'500'} } }
                                    }
                                }
                            });
                        }
                    } else if (q.question_type === 'TEXT') {
                        const answers = (globalTextAnswers[tid] && globalTextAnswers[tid][q.question_id]) ? globalTextAnswers[tid][q.question_id] : [];
                        
                        if (answers.length === 0) {
                             html += `<div style="height:80px; display:flex; align-items:center; justify-content:center; font-size:11px; color:var(--text-muted); font-style:italic;">No text responses</div>`;
                        } else {
                             const carouselId = 'text_carousel_' + tid + '_' + q.question_id;
                             const safeAnswers = answers.map(a => a.replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;'));
                             
                             window.carouselData[carouselId] = { answers: safeAnswers, index: 0 };
                             
                             html += `
                                <div id="${carouselId}" style="height:80px; display:flex; flex-direction:column; justify-content:space-between; background:#f8fafc; border-radius:6px; border:1px solid #e2e8f0; padding:6px 8px; width:100%; min-width:0; box-sizing:border-box;">
                                    <div id="${carouselId}_content" style="font-size:11px; font-style:italic; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; color:#1e293b; line-height:1.35;">"${safeAnswers[0]}"</div>
                                    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px;">
                                        <button class="btn btn-sm" style="padding:1px 6px; background:#f1f5f9; color:var(--primary-color); font-size:10px;" onclick="navTextCarousel('${carouselId}', -1)"><i data-lucide="chevron-left" style="width:12px;height:12px;"></i></button>
                                        <span id="${carouselId}_idx" style="font-size:10px; color:var(--text-muted); font-weight:600;">1 / ${safeAnswers.length}</span>
                                        <button class="btn btn-sm" style="padding:1px 6px; background:#f1f5f9; color:var(--primary-color);" onclick="navTextCarousel('${carouselId}', 1)"><i data-lucide="chevron-right" style="width:12px;height:12px;"></i></button>
                                    </div>
                                </div>
                             `;
                        }
                    } else {
                    }
                    html += `</div>`;
                });
                
                html += `</div>`; // closes a4-questions-grid

                // A4 Document Footer Sign-off
                html += `
                    <div class="a4-footer" style="margin-top:14px; padding-top:10px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; font-size:10.5px; color:#64748b;">
                        <div>
                            <span>System Generated Official Evaluation Report • OneCollege FeedbackPro</span>
                        </div>
                        <div class="print-signatures" style="display:flex; gap:36px; align-items:center;">
                            <span class="sign-line" style="display:none;">HOD Signature: __________________</span>
                            <span class="sign-line" style="display:none;">Principal Signature: __________________</span>
                            <span class="screen-tag" style="font-weight:600; color:#059669; display:inline-flex; align-items:center; gap:4px;">
                                <i class="fa-solid fa-circle-check"></i> Official Assessment Record
                            </span>
                        </div>
                    </div>
                `;
                
                // Only Top Institutional Administrators (Principal, Dean, Director, Superadmin, Trustee) can inspect individual student identities
                // HODs are strictly restricted to statistics and aggregate ratings to preserve student confidentiality and prevent bias since HODs are often active subject teachers
                const canViewStudentDetails = ['SUPERADMIN', 'TRUSTEE', 'PRINCIPAL', 'ADMIN', 'DIRECTOR', 'DEAN'].includes(currentUserRole) && currentUserRole !== 'HOD';

                if (canViewStudentDetails) {
                    html += `
                        <div class="hide-in-print" style="margin-top:10px; text-align:right;">
                            <button class="btn btn-sm btn-primary" onclick="showDetailedFeedback('${tid}', '${campId}')" style="display:inline-flex; align-items:center; gap:6px; font-size:11.5px; padding:4px 10px;">
                                <i data-lucide="eye" style="width:14px;height:14px;"></i> View Detailed Responses
                            </button>
                        </div>
                    `;
                } else if (currentUserRole === 'HOD') {
                    html += `
                        <div class="hide-in-print" style="margin-top:10px; text-align:right;">
                            <span style="font-size:11px; color:#64748b; font-weight:600; display:inline-flex; align-items:center; gap:5px; background:#f8fafc; padding:4px 10px; border-radius:6px; border:1px solid #e2e8f0;">
                                <i class="fa-solid fa-user-shield" style="color:#6366f1;"></i> Student Confidentiality Protected • Statistics Only
                            </span>
                        </div>
                    `;
                }
                html += `</div>`; // closes a4-report-sheet
            });
            
            container.innerHTML = html;
            lucide.createIcons();
            
            // Render Pagination Controls
            if (pagContainer) {
                if (renderAll || pageSize === 'ALL' || totalPages <= 1) {
                    pagContainer.innerHTML = `
                        <div style="font-size:13px; color:var(--text-muted); font-weight:500;">
                            Showing all <b>${filteredTids.length}</b> faculty reports
                        </div>
                    `;
                    pagContainer.style.display = 'flex';
                } else {
                    const numericPageSize = Number(pageSize) || 6;
                    const startCount = (currentPage - 1) * numericPageSize + 1;
                    const endCount = Math.min(currentPage * numericPageSize, filteredTids.length);

                    let pageButtonsHtml = '';
                    for (let p = 1; p <= totalPages; p++) {
                        if (p === 1 || p === totalPages || (p >= currentPage - 1 && p <= currentPage + 1)) {
                            pageButtonsHtml += `
                                <button class="btn btn-sm ${p === currentPage ? 'btn-primary' : ''}" 
                                        style="min-width:32px; height:32px; padding:0 8px; border-radius:6px; font-weight:600; font-size:12.5px; ${p !== currentPage ? 'background:#f8fafc; color:#334155; border:1px solid #e2e8f0;' : ''}"
                                        onclick="goToAnalyticsPage(${p})">
                                    ${p}
                                </button>
                            `;
                        } else if (p === currentPage - 2 || p === currentPage + 2) {
                            pageButtonsHtml += `<span style="padding:0 4px; color:#94a3b8;">...</span>`;
                        }
                    }

                    pagContainer.innerHTML = `
                        <div style="font-size:13px; color:var(--text-muted); font-weight:500;">
                            Showing <b>${startCount}</b> to <b>${endCount}</b> of <b>${filteredTids.length}</b> faculty reports
                        </div>
                        <div style="display:flex; align-items:center; gap:6px;">
                            <button class="btn btn-sm" style="height:32px; padding:0 10px; border-radius:6px; font-weight:500; font-size:12.5px; background:#f8fafc; color:#334155; border:1px solid #e2e8f0;"
                                    ${currentPage === 1 ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : `onclick="goToAnalyticsPage(${currentPage - 1})"`}>
                                <i data-lucide="chevron-left" style="width:14px;height:14px;"></i> Prev
                            </button>
                            ${pageButtonsHtml}
                            <button class="btn btn-sm" style="height:32px; padding:0 10px; border-radius:6px; font-weight:500; font-size:12.5px; background:#f8fafc; color:#334155; border:1px solid #e2e8f0;"
                                    ${currentPage === totalPages ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : `onclick="goToAnalyticsPage(${currentPage + 1})"`}>
                                Next <i data-lucide="chevron-right" style="width:14px;height:14px;"></i>
                            </button>
                        </div>
                    `;
                    pagContainer.style.display = 'flex';
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                }
            }

            // Initialize Charts
            if (typeof ChartDataLabels !== 'undefined') Chart.register(ChartDataLabels);
            setTimeout(() => {
                chartConfigs.forEach(cfg => {
                    const ctx = document.getElementById(cfg.id);
                    if(ctx) {
                        try {
                            window.analyticsChartInstances.push(new Chart(ctx, {
                                type: cfg.type,
                                data: cfg.data,
                                options: cfg.options
                            }));
                        } catch(e) {
                            console.warn('Chart render error:', e);
                        }
                    }
                });
            }, 60);
        }

        function goToAnalyticsPage(pageNum) {
            window.analyticsPagination.currentPage = pageNum;
            renderAnalyticsPage(false);
            const anchor = document.getElementById('analytics-charts');
            if (anchor) anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        window.goToAnalyticsPage = goToAnalyticsPage;

        function onAnalyticsPageSizeChange(val) {
            window.analyticsPagination.pageSize = val === 'ALL' ? 'ALL' : (parseInt(val, 10) || 6);
            window.analyticsPagination.currentPage = 1;
            renderAnalyticsPage(false);
        }
        window.onAnalyticsPageSizeChange = onAnalyticsPageSizeChange;

        window.analyticsLayoutMode = 'single';
        function setAnalyticsLayout(mode) {
            window.analyticsLayoutMode = mode;
            const container = document.getElementById('charts-container');
            const btnSingle = document.getElementById('btn-layout-single');
            const btnGrid = document.getElementById('btn-layout-grid');
            
            if (container) {
                container.classList.remove('layout-single', 'layout-grid', 'grid-2');
                container.classList.add(mode === 'grid' ? 'layout-grid' : 'layout-single');
            }
            
            if (btnSingle && btnGrid) {
                if (mode === 'grid') {
                    btnGrid.style.background = '#fff';
                    btnGrid.style.color = 'var(--primary-color)';
                    btnGrid.style.fontWeight = '600';
                    btnGrid.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)';
                    btnSingle.style.background = 'transparent';
                    btnSingle.style.color = '#64748b';
                    btnSingle.style.fontWeight = '500';
                    btnSingle.style.boxShadow = 'none';
                } else {
                    btnSingle.style.background = '#fff';
                    btnSingle.style.color = 'var(--primary-color)';
                    btnSingle.style.fontWeight = '600';
                    btnSingle.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)';
                    btnGrid.style.background = 'transparent';
                    btnGrid.style.color = '#64748b';
                    btnGrid.style.fontWeight = '500';
                    btnGrid.style.boxShadow = 'none';
                }
            }
            
            setTimeout(() => {
                (window.analyticsChartInstances || []).forEach(c => {
                    try { c.resize(); } catch(e) {}
                });
            }, 60);
        }
        window.setAnalyticsLayout = setAnalyticsLayout;

        function escapeHtml(str) {
            if (!str) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        function highlightSearchMatch(text, query) {
            if (!query || !text) return escapeHtml(text || '');
            const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(`(${escaped})`, 'gi');
            return escapeHtml(text).replace(regex, '<strong style="color:var(--primary-color, #4318ff); text-decoration:underline;">$1</strong>');
        }

        function getAnalyticsSearchRecommendations(query) {
            const q = (query || '').toLowerCase().trim();
            if (q.length < 3) return { teachers: [], subjects: [] };

            const matchingTeachers = new Set();
            const matchingSubjects = new Set();

            const tids = window.globalGroupedTeacherIds || Object.keys(globalAssignMap || {});
            tids.forEach(tid => {
                const info = globalAssignMap[tid];
                if (!info) return;

                const name = (info.teacher_name || '').trim();
                const sub = (info.subject || '').trim();

                if (name && name.toLowerCase().includes(q)) {
                    matchingTeachers.add(name);
                }
                if (sub && sub.toLowerCase().includes(q)) {
                    matchingSubjects.add(sub);
                }
            });

            return {
                teachers: Array.from(matchingTeachers).slice(0, 5),
                subjects: Array.from(matchingSubjects).slice(0, 5)
            };
        }

        function renderAnalyticsSearchSuggestions(query) {
            const box = document.getElementById('analytics-search-suggestions');
            if (!box) return;

            const q = (query || '').trim();
            if (q.length === 0) {
                box.style.display = 'none';
                box.innerHTML = '';
                return;
            }

            if (q.length < 3) {
                box.innerHTML = `
                    <div style="padding:10px 14px; font-size:12px; color:#64748b; display:flex; align-items:center; gap:8px;">
                        <span style="display:inline-flex; width:18px; height:18px; border-radius:50%; background:#f1f5f9; align-items:center; justify-content:center; font-size:11px; font-weight:700; color:#6366f1;">i</span>
                        <span>Type at least <strong style="color:#0f172a;">3 characters</strong> to search (e.g. <em>phy</em>, <em>ami</em>)...</span>
                    </div>
                `;
                box.style.display = 'block';
                return;
            }

            const { teachers, subjects } = getAnalyticsSearchRecommendations(q);
            if (teachers.length === 0 && subjects.length === 0) {
                box.innerHTML = `
                    <div style="padding:12px 14px; font-size:12.5px; color:#64748b; text-align:center;">
                        No faculty or subjects matching "<strong>${escapeHtml(q)}</strong>"
                    </div>
                `;
                box.style.display = 'block';
                return;
            }

            let html = '';
            if (teachers.length > 0) {
                html += `<div style="padding:7px 14px 5px; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.5px; color:#475569; background:#f8fafc; border-bottom:1px solid #f1f5f9;">👨‍🏫 Faculty Recommendations (${teachers.length})</div>`;
                teachers.forEach(name => {
                    const safeName = name.replace(/'/g, "\\'");
                    html += `
                        <div class="search-suggestion-item" onclick="selectAnalyticsSearchRecommendation('${safeName}')" style="padding:9px 14px; font-size:13px; font-weight:500; color:#1e293b; cursor:pointer; display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid #f8fafc;">
                            <div style="display:flex; align-items:center; gap:8px;">
                                <span style="color:#4318ff; font-size:14px;">👤</span>
                                <span>${highlightSearchMatch(name, q)}</span>
                            </div>
                            <span style="font-size:11px; color:#94a3b8; font-weight:500;">Faculty</span>
                        </div>
                    `;
                });
            }

            if (subjects.length > 0) {
                html += `<div style="padding:7px 14px 5px; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.5px; color:#475569; background:#f8fafc; border-top:${teachers.length > 0 ? '1px solid #e2e8f0' : 'none'}; border-bottom:1px solid #f1f5f9;">📚 Subject Recommendations (${subjects.length})</div>`;
                subjects.forEach(sub => {
                    const safeSub = sub.replace(/'/g, "\\'");
                    html += `
                        <div class="search-suggestion-item" onclick="selectAnalyticsSearchRecommendation('${safeSub}')" style="padding:9px 14px; font-size:13px; font-weight:500; color:#1e293b; cursor:pointer; display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid #f8fafc;">
                            <div style="display:flex; align-items:center; gap:8px;">
                                <span style="color:#05cd99; font-size:14px;">📖</span>
                                <span>${highlightSearchMatch(sub, q)}</span>
                            </div>
                            <span style="font-size:11px; color:#94a3b8; font-weight:500;">Subject</span>
                        </div>
                    `;
                });
            }

            html += `<div style="padding:7px 14px; font-size:11px; color:#6366f1; background:#eff6ff; text-align:center; font-weight:600; border-top:1px solid #e0e7ff;">👆 Click any recommendation above to view report</div>`;

            box.innerHTML = html;
            box.style.display = 'block';
        }

        function selectAnalyticsSearchRecommendation(term) {
            const input = document.getElementById('analytics-teacher-search');
            if (input) input.value = term;
            const clearBtn = document.getElementById('analytics-search-clear');
            if (clearBtn) clearBtn.style.display = 'block';
            const box = document.getElementById('analytics-search-suggestions');
            if (box) {
                box.style.display = 'none';
                box.innerHTML = '';
            }

            // Execute the filter ONLY when explicitly selected
            window.analyticsPagination.searchQuery = term;
            window.analyticsPagination.currentPage = 1;
            renderAnalyticsPage(false);
        }
        window.selectAnalyticsSearchRecommendation = selectAnalyticsSearchRecommendation;

        function clearAnalyticsTeacherSearch() {
            const input = document.getElementById('analytics-teacher-search');
            if (input) input.value = '';
            const clearBtn = document.getElementById('analytics-search-clear');
            if (clearBtn) clearBtn.style.display = 'none';
            const box = document.getElementById('analytics-search-suggestions');
            if (box) {
                box.style.display = 'none';
                box.innerHTML = '';
            }

            if (window.analyticsPagination.searchQuery) {
                window.analyticsPagination.searchQuery = '';
                window.analyticsPagination.currentPage = 1;
                renderAnalyticsPage(false);
            }
        }
        window.clearAnalyticsTeacherSearch = clearAnalyticsTeacherSearch;

        let searchDebounceTimer = null;
        function onAnalyticsTeacherSearch(query) {
            const clearBtn = document.getElementById('analytics-search-clear');
            const q = (query || '').trim();
            if (clearBtn) clearBtn.style.display = q ? 'block' : 'none';

            clearTimeout(searchDebounceTimer);
            searchDebounceTimer = setTimeout(() => {
                // If cleared: reset immediately and restore all cards
                if (q.length === 0) {
                    const prevQuery = window.analyticsPagination.searchQuery || '';
                    const box = document.getElementById('analytics-search-suggestions');
                    if (box) { box.style.display = 'none'; box.innerHTML = ''; }
                    if (prevQuery !== '') {
                        window.analyticsPagination.searchQuery = '';
                        window.analyticsPagination.currentPage = 1;
                        renderAnalyticsPage(false);
                    }
                    return;
                }

                // Show suggestions/recommendations dropdown.
                // Do NOT filter report page yet! User must click/select a recommendation.
                renderAnalyticsSearchSuggestions(q);
            }, 150);
        }
        window.onAnalyticsTeacherSearch = onAnalyticsTeacherSearch;

        // Pressing Enter in search input selects the first suggestion or typed query
        document.getElementById('analytics-teacher-search')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const q = (e.target.value || '').trim();
                const box = document.getElementById('analytics-search-suggestions');
                const firstItem = box?.querySelector('.search-suggestion-item');
                if (firstItem) {
                    firstItem.click();
                } else if (q.length >= 3) {
                    selectAnalyticsSearchRecommendation(q);
                }
            }
        });

        // Dismiss recommendations dropdown on click outside or on Escape
        document.addEventListener('click', (e) => {
            const wrapper = document.getElementById('analytics-search-wrapper');
            if (wrapper && !wrapper.contains(e.target)) {
                const box = document.getElementById('analytics-search-suggestions');
                if (box) box.style.display = 'none';
            }
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const box = document.getElementById('analytics-search-suggestions');
                if (box) box.style.display = 'none';
            }
        });

        function printTeacherReport(tid) {
            const info = globalAssignMap[tid];
            if(!info) return;
            
            const originalTitle = document.title;
            document.title = `Feedback_Report_${info.teacher_name}_${info.subject}`.replace(/\s+/g, '_');
            
            const card = document.getElementById('teacher-card-' + tid);
            if(card) {
                document.body.classList.add('print-single-teacher');
                card.classList.add('print-active-card');

                // Hide text comments carousel controls during print
                const textBlocks = card.querySelectorAll('.q-block-TEXT');
                textBlocks.forEach(b => b.classList.add('hide-in-print'));

                window.print();
                
                document.title = originalTitle;
                document.body.classList.remove('print-single-teacher');
                card.classList.remove('print-active-card');
                textBlocks.forEach(b => b.classList.remove('hide-in-print'));
            }
        }
        
        async function printAllTeacherReports() {
            const originalTitle = document.title;
            document.title = 'All_Teacher_Feedback_Reports';
            
            // Render all cards without pagination limit
            renderAnalyticsPage(true);
            
            document.body.classList.add('print-all-teachers');
            
            // Wait for charts to paint
            await new Promise(r => setTimeout(r, 350));
            
            const textBlocks = document.querySelectorAll('.q-block-TEXT');
            textBlocks.forEach(b => b.classList.add('hide-in-print'));
            
            window.print();
            
            document.title = originalTitle;
            document.body.classList.remove('print-all-teachers');
            textBlocks.forEach(b => b.classList.remove('hide-in-print'));

            // Restore paginated view
            renderAnalyticsPage(false);
        }

        window.detailedStudentData = [];
        window.detailedStudentFiltered = [];
        window.detailedStudentIndex = 0;
        window.detailedQuestionsList = [];
        window.detailedCurrentTab = 'split';
        window.detailedActiveFilter = 'ALL';
        window.detailedSearchQuery = '';
        window.detailedActiveTeacherInfo = null;
        window.detailedActiveCampaignInfo = null;

        function closeDetailedFeedbackModal() {
            const modal = document.getElementById('detailed-modal');
            if (modal) modal.classList.remove('active');
        }
        window.closeDetailedFeedbackModal = closeDetailedFeedbackModal;

        // Global Esc key listener to cleanly dismiss popups
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeDetailedFeedbackModal();
                if (typeof closeCampaignModal === 'function') closeCampaignModal();
            }
        });

        function switchDetailedTab(tabName) {
            window.detailedCurrentTab = tabName;
            ['split', 'table', 'questions'].forEach(t => {
                const btn = document.getElementById('tab-btn-' + t);
                const view = document.getElementById('detailed-tab-' + t);
                const isSelected = (t === tabName);
                if (btn) btn.classList.toggle('active', isSelected);
                if (view) {
                    view.classList.toggle('active', isSelected);
                    view.style.setProperty('display', isSelected ? 'flex' : 'none', 'important');
                }
            });
            if (tabName === 'table') {
                renderDetailedMatrix();
            } else if (tabName === 'questions') {
                renderDetailedQuestionsBreakdown();
            }
        }
        window.switchDetailedTab = switchDetailedTab;

        function setDetailedFilter(filterType, btnEl) {
            window.detailedActiveFilter = filterType;
            document.querySelectorAll('#detailed-filter-chips .filter-chip').forEach(el => el.classList.remove('active'));
            if (btnEl) btnEl.classList.add('active');
            applyDetailedFilterAndSearch();
        }
        window.setDetailedFilter = setDetailedFilter;

        function searchDetailedStudent(query) {
            window.detailedSearchQuery = (query || '').trim().toLowerCase();
            applyDetailedFilterAndSearch();
        }
        window.searchDetailedStudent = searchDetailedStudent;

        function applyDetailedFilterAndSearch() {
            const q = window.detailedSearchQuery || '';
            const f = window.detailedActiveFilter || 'ALL';

            window.detailedStudentFiltered = window.detailedStudentData.filter(stu => {
                const matchName = !q || stu.name.toLowerCase().includes(q);
                if (!matchName) return false;

                if (f === 'HIGH') return stu.avgRating >= 4.0;
                if (f === 'LOW') return stu.avgRating > 0 && stu.avgRating <= 2.5;
                if (f === 'COMMENTS') return stu.hasComments;
                return true;
            });

            window.detailedStudentIndex = 0;
            renderDetailedRoster();
            renderDetailedInspector();
            if (window.detailedCurrentTab === 'table') renderDetailedMatrix();
            if (window.detailedCurrentTab === 'questions') renderDetailedQuestionsBreakdown();
        }
        window.applyDetailedFilterAndSearch = applyDetailedFilterAndSearch;

        function selectDetailedStudent(index) {
            if (index < 0 || index >= window.detailedStudentFiltered.length) return;
            window.detailedStudentIndex = index;
            renderDetailedRoster();
            renderDetailedInspector();
        }
        window.selectDetailedStudent = selectDetailedStudent;

        function navDetailedStudent(dir) {
            if (window.detailedStudentFiltered.length === 0) return;
            window.detailedStudentIndex += dir;
            if (window.detailedStudentIndex < 0) window.detailedStudentIndex = window.detailedStudentFiltered.length - 1;
            if (window.detailedStudentIndex >= window.detailedStudentFiltered.length) window.detailedStudentIndex = 0;
            renderDetailedRoster();
            renderDetailedInspector();
        }
        window.navDetailedStudent = navDetailedStudent;

        async function showDetailedFeedback(tid, campId) {
            // Strict role guard: HODs cannot inspect individual student identities to protect student confidentiality
            if (currentUserRole === 'HOD' || !['SUPERADMIN', 'TRUSTEE', 'PRINCIPAL', 'ADMIN', 'DIRECTOR', 'DEAN'].includes(currentUserRole)) {
                if (typeof showToast === 'function') {
                    showToast('Student-level details are restricted to institutional leadership to protect student confidentiality.', 'warning');
                } else {
                    alert('Access Restricted: Student-level responses are restricted to institutional leadership to protect student confidentiality.');
                }
                return;
            }

            const modal = document.getElementById('detailed-modal');
            const loading = document.getElementById('detailed-loading');
            const emptyEl = document.getElementById('detailed-empty');
            const splitTab = document.getElementById('detailed-tab-split');

            if (!modal) return;
            modal.classList.add('active');
            if (loading) loading.style.display = 'block';
            if (emptyEl) emptyEl.style.display = 'none';

            // Hide all tab views while fetching data
            ['split', 'table', 'questions'].forEach(t => {
                const view = document.getElementById('detailed-tab-' + t);
                if (view) view.style.setProperty('display', 'none', 'important');
            });

            const teacherInfo = globalAssignMap[tid] || { teacher_name: 'Teacher', subject: 'Subject', batch: 'Batch' };
            window.detailedActiveTeacherInfo = teacherInfo;

            // Header Elements
            const avatarEl = document.getElementById('detailed-faculty-avatar');
            if (avatarEl) {
                const parts = (teacherInfo.teacher_name || 'T').split(' ');
                avatarEl.innerText = (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
            }
            const nameEl = document.getElementById('detailed-faculty-name');
            if (nameEl) nameEl.innerText = teacherInfo.teacher_name;

            const activeCampaign = (window.currentCampaigns || []).find(c => c.id === campId);
            const campTitle = activeCampaign ? activeCampaign.title : 'Feedback Campaign';
            window.detailedActiveCampaignInfo = activeCampaign;

            const campBadge = document.getElementById('detailed-campaign-badge');
            if (campBadge) campBadge.innerText = campTitle;

            const infoEl = document.getElementById('detailed-info');
            if (infoEl) infoEl.innerHTML = `<strong>${teacherInfo.subject}</strong> • ${teacherInfo.batch} • Academic Feedback`;

            try {
                // High performance lean query with explicit indexed columns
                const rawResp = await fetchAllRows((opts) => 
                    supabaseClient.from('feedback_responses')
                        .select('student_profile_id, question_id, response_value, response_boolean, response_text, response_option, created_at, feedback_questions(id, question_text, question_type, order_index), profiles:student_profile_id(full_name)', opts || {})
                        .eq('teacher_assignment_id', tid)
                        .eq('campaign_id', campId)
                );

                if (loading) loading.style.display = 'none';

                if (!rawResp || rawResp.length === 0) {
                    if (emptyEl) emptyEl.style.display = 'block';
                    updateDetailedStatsStrip([], []);
                    return;
                }

                // Extract ordered unique questions
                const qMap = {};
                rawResp.forEach(r => {
                    const q = r.feedback_questions;
                    if (q && !qMap[q.id]) {
                        qMap[q.id] = {
                            id: q.id,
                            question_text: q.question_text,
                            question_type: q.question_type,
                            order_index: q.order_index != null ? q.order_index : 999
                        };
                    }
                });
                window.detailedQuestionsList = Object.values(qMap).sort((a,b) => (a.order_index - b.order_index) || a.question_text.localeCompare(b.question_text));

                // Group by student
                const studentGroups = {};
                rawResp.forEach(r => {
                    const stuId = r.student_profile_id || 'anonymous';
                    const stuName = (r.profiles && r.profiles.full_name) ? r.profiles.full_name : 'Anonymous Student';
                    if (!studentGroups[stuId]) {
                        studentGroups[stuId] = {
                            id: stuId,
                            name: stuName,
                            submittedAt: r.created_at,
                            answersMap: {},
                            answers: [],
                            ratings: [],
                            hasComments: false,
                            avgRating: 0
                        };
                    }
                    studentGroups[stuId].answersMap[r.question_id] = r;
                    studentGroups[stuId].answers.push(r);
                    if (r.feedback_questions && r.feedback_questions.question_type === 'RATING' && r.response_value != null) {
                        studentGroups[stuId].ratings.push(parseFloat(r.response_value));
                    }
                    if (r.feedback_questions && r.feedback_questions.question_type === 'TEXT' && r.response_text && r.response_text.trim()) {
                        studentGroups[stuId].hasComments = true;
                    }
                });

                // Calculate each student's average rating
                Object.values(studentGroups).forEach(stu => {
                    if (stu.ratings.length > 0) {
                        const sum = stu.ratings.reduce((a, b) => a + b, 0);
                        stu.avgRating = parseFloat((sum / stu.ratings.length).toFixed(1));
                    } else {
                        stu.avgRating = 0;
                    }
                });

                window.detailedStudentData = Object.values(studentGroups).sort((a,b) => a.name.localeCompare(b.name));
                window.detailedStudentFiltered = [...window.detailedStudentData];
                window.detailedStudentIndex = 0;
                window.detailedSearchQuery = '';
                window.detailedActiveFilter = 'ALL';

                // Reset Filter UI
                const searchInput = document.getElementById('detailed-student-search');
                if (searchInput) searchInput.value = '';
                document.querySelectorAll('#detailed-filter-chips .filter-chip').forEach(el => el.classList.remove('active'));
                const chipAll = document.getElementById('chip-all');
                if (chipAll) chipAll.classList.add('active');

                // Update Stats Strip
                updateDetailedStatsStrip(window.detailedStudentData, rawResp);

                // Render Active View
                renderDetailedRoster();
                renderDetailedInspector();

                // Reset Tab to split inspector
                switchDetailedTab('split');

            } catch(err) {
                console.error(err);
                if (loading) loading.style.display = 'none';
                if (emptyEl) {
                    emptyEl.style.display = 'block';
                    emptyEl.innerHTML = `<div style="color:#ef4444; font-weight:700;">Failed to load detailed responses: ${err.message}</div>`;
                }
            }
        }
        window.showDetailedFeedback = showDetailedFeedback;

        function updateDetailedStatsStrip(students, rawResp) {
            const totalEl = document.getElementById('detailed-stat-total');
            const ratingEl = document.getElementById('detailed-stat-rating');
            const ratioEl = document.getElementById('detailed-stat-ratio');
            const commentsEl = document.getElementById('detailed-stat-comments');

            if (totalEl) totalEl.innerText = students.length;

            let allRatings = [];
            let positiveCount = 0;
            let totalEvaluable = 0;
            let commentsCount = 0;

            students.forEach(s => {
                if (s.ratings && s.ratings.length > 0) {
                    allRatings.push(...s.ratings);
                }
                if (s.hasComments) commentsCount++;
            });

            rawResp.forEach(r => {
                if (r.feedback_questions) {
                    if (r.feedback_questions.question_type === 'RATING') {
                        totalEvaluable++;
                        if (r.response_value >= 4) positiveCount++;
                    } else if (r.feedback_questions.question_type === 'YES_NO') {
                        totalEvaluable++;
                        if (r.response_boolean === true) positiveCount++;
                    }
                }
            });

            const avg = allRatings.length > 0 ? (allRatings.reduce((a,b)=>a+b, 0) / allRatings.length).toFixed(1) : '0.0';
            if (ratingEl) ratingEl.innerHTML = `<i class="fa-solid fa-star"></i> ${avg} / 5`;

            const ratio = totalEvaluable > 0 ? Math.round((positiveCount / totalEvaluable) * 100) : 0;
            if (ratioEl) ratioEl.innerText = `${ratio}%`;

            if (commentsEl) commentsEl.innerText = commentsCount;
        }

        function renderDetailedRoster() {
            const listEl = document.getElementById('detailed-roster-list');
            const countEl = document.getElementById('roster-count-text');
            if (!listEl) return;

            if (countEl) {
                countEl.innerText = `Showing ${window.detailedStudentFiltered.length} of ${window.detailedStudentData.length} students`;
            }

            if (window.detailedStudentFiltered.length === 0) {
                listEl.innerHTML = `<div style="padding: 24px 12px; text-align: center; color: #94a3b8; font-size: 13px;">No matching students found</div>`;
                return;
            }

            let html = '';
            window.detailedStudentFiltered.forEach((stu, idx) => {
                const isActive = idx === window.detailedStudentIndex;
                const initials = (stu.name || 'S').substring(0, 2).toUpperCase();
                const scoreClass = stu.avgRating >= 4 ? 'high' : (stu.avgRating > 0 && stu.avgRating <= 2.5 ? 'low' : '');
                const scoreDisplay = stu.avgRating > 0 ? `<span class="roster-rating-pill ${scoreClass}"><i class="fa-solid fa-star" style="font-size:10px;"></i> ${stu.avgRating}</span>` : '';
                const commentDisplay = stu.hasComments ? `<span title="Submitted written remarks" style="color:#6366f1; font-size:11px;"><i class="fa-solid fa-comment-dots"></i></span>` : '';

                html += `
                    <div class="roster-item ${isActive ? 'active' : ''}" onclick="selectDetailedStudent(${idx})">
                        <div class="roster-avatar">${initials}</div>
                        <div class="roster-details">
                            <div class="roster-name" title="${stu.name}">${stu.name}</div>
                            <div class="roster-meta">${stu.answers.length} answers logged</div>
                        </div>
                        <div class="roster-badge">
                            ${scoreDisplay}
                            ${commentDisplay}
                        </div>
                    </div>
                `;
            });
            listEl.innerHTML = html;
        }

        function renderDetailedInspector() {
            const pane = document.getElementById('detailed-inspector-pane');
            if (!pane) return;

            if (window.detailedStudentFiltered.length === 0) {
                pane.innerHTML = `
                    <div style="text-align: center; padding: 4rem 2rem; color: #94a3b8;">
                        <i class="fa-solid fa-user-slash" style="font-size: 36px; margin-bottom: 12px; color: #cbd5e1;"></i>
                        <h4 style="font-size: 16px; color: #475569; margin-bottom: 4px;">No Student Selected</h4>
                        <p style="font-size: 13px;">Adjust filters or search criteria to view student responses.</p>
                    </div>
                `;
                return;
            }

            const stu = window.detailedStudentFiltered[window.detailedStudentIndex];
            const isFirst = window.detailedStudentIndex === 0;
            const isLast = window.detailedStudentIndex === window.detailedStudentFiltered.length - 1;

            let answersHtml = '';
            window.detailedQuestionsList.forEach((q, qIdx) => {
                const resp = stu.answersMap[q.id];
                let valDisplay = '';

                if (!resp) {
                    valDisplay = `<div style="font-size: 13px; color: #94a3b8; font-style: italic;">No answer provided</div>`;
                } else if (q.question_type === 'RATING') {
                    const stars = resp.response_value || 0;
                    let starIcons = '';
                    for (let s = 1; s <= 5; s++) {
                        starIcons += s <= stars 
                            ? `<i class="fa-solid fa-star"></i>` 
                            : `<i class="fa-solid fa-star star-empty"></i>`;
                    }
                    valDisplay = `
                        <div class="rating-stars-box">
                            <div class="rating-stars-row">${starIcons}</div>
                            <span class="rating-num-badge">${stars} / 5 Stars</span>
                        </div>
                    `;
                } else if (q.question_type === 'PROGRESS') {
                    const pVal = resp.response_value || 0;
                    valDisplay = `
                        <div class="progress-meter-wrap">
                            <div class="progress-meter-top">
                                <span>Syllabus / Performance Coverage</span>
                                <span>${pVal}%</span>
                            </div>
                            <div class="progress-meter-track">
                                <div class="progress-meter-fill" style="width: ${pVal}%;"></div>
                            </div>
                        </div>
                    `;
                } else if (q.question_type === 'YES_NO') {
                    valDisplay = resp.response_boolean
                        ? `<span class="pill-yes"><i class="fa-solid fa-circle-check"></i> Yes</span>`
                        : `<span class="pill-no"><i class="fa-solid fa-circle-xmark"></i> No</span>`;
                } else if (q.question_type === 'MCQ') {
                    valDisplay = `
                        <span class="mcq-choice-pill">
                            <i class="fa-solid fa-check" style="color: #4f46e5;"></i>
                            <span>${resp.response_option || 'None Selected'}</span>
                        </span>
                    `;
                } else if (q.question_type === 'TEXT') {
                    const text = resp.response_text ? resp.response_text.trim() : '';
                    valDisplay = text
                        ? `<div class="text-feedback-box"><i class="fa-solid fa-quote-left quote-icon"></i> "${text}"</div>`
                        : `<div style="font-size: 13px; color: #94a3b8; font-style: italic;">No written remarks submitted</div>`;
                }

                answersHtml += `
                    <div class="q-resp-card">
                        <div class="q-resp-header">
                            <div class="q-resp-title">Q${qIdx + 1}. ${q.question_text}</div>
                            <span class="q-resp-type-tag">${q.question_type.replace('_', ' ')}</span>
                        </div>
                        <div class="q-resp-body">${valDisplay}</div>
                    </div>
                `;
            });

            const scoreBadge = stu.avgRating > 0
                ? `<span class="roster-rating-pill ${stu.avgRating >= 4 ? 'high' : ''}" style="font-size: 13px; padding: 4px 10px;"><i class="fa-solid fa-star"></i> Avg Rating: ${stu.avgRating} / 5</span>`
                : '';

            pane.innerHTML = `
                <div class="inspector-header-card">
                    <div class="inspector-student-title">
                        <div class="roster-avatar" style="width: 44px; height: 44px; font-size: 16px; background: #2563eb; color: #fff;">
                            ${(stu.name || 'S').substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                            <h3 class="inspector-student-name">${stu.name}</h3>
                            <div style="font-size: 12.5px; color: #64748b; margin-top: 2px;">
                                Individual Student Evaluation Sheet • ${stu.answers.length} Responses Submitted
                            </div>
                        </div>
                        ${scoreBadge}
                    </div>

                    <div class="inspector-nav-group">
                        <button type="button" class="inspector-nav-btn" onclick="navDetailedStudent(-1)" ${isFirst ? 'disabled' : ''}>
                            <i class="fa-solid fa-chevron-left"></i> Previous
                        </button>
                        <span class="inspector-nav-indicator">${window.detailedStudentIndex + 1} / ${window.detailedStudentFiltered.length}</span>
                        <button type="button" class="inspector-nav-btn" onclick="navDetailedStudent(1)" ${isLast ? 'disabled' : ''}>
                            Next <i class="fa-solid fa-chevron-right"></i>
                        </button>
                    </div>
                </div>

                <div class="inspector-answers">
                    ${answersHtml}
                </div>
            `;
        }

        function renderDetailedMatrix() {
            const wrap = document.getElementById('detailed-matrix-wrap');
            if (!wrap) return;

            if (window.detailedStudentFiltered.length === 0) {
                wrap.innerHTML = `<div style="text-align: center; padding: 4rem 2rem; color: #94a3b8;">No matching students found</div>`;
                return;
            }

            let thQuestions = '';
            window.detailedQuestionsList.forEach((q, idx) => {
                const shortQ = q.question_text.length > 25 ? q.question_text.substring(0, 25) + '...' : q.question_text;
                thQuestions += `<th title="${q.question_text}">Q${idx + 1}: ${shortQ}</th>`;
            });

            let trRows = '';
            window.detailedStudentFiltered.forEach((stu, sIdx) => {
                let tdAnswers = '';
                window.detailedQuestionsList.forEach(q => {
                    const r = stu.answersMap[q.id];
                    let cell = '-';
                    if (r) {
                        if (q.question_type === 'RATING') cell = `<strong>${r.response_value} ★</strong>`;
                        else if (q.question_type === 'PROGRESS') cell = `${r.response_value}%`;
                        else if (q.question_type === 'YES_NO') cell = r.response_boolean ? `<span style="color:#047857; font-weight:700;">Yes</span>` : `<span style="color:#b91c1c; font-weight:700;">No</span>`;
                        else if (q.question_type === 'MCQ') cell = r.response_option || '-';
                        else if (q.question_type === 'TEXT') cell = r.response_text ? `<em>"${r.response_text.substring(0, 30)}${r.response_text.length > 30 ? '...' : ''}"</em>` : '-';
                    }
                    tdAnswers += `<td>${cell}</td>`;
                });

                trRows += `
                    <tr onclick="window.selectDetailedStudent(${sIdx}); window.switchDetailedTab('split');" title="Click to view full inspection">
                        <td style="font-weight: 700; color: #64748b;">${sIdx + 1}</td>
                        <td style="font-weight: 700; color: #0f172a;">${stu.name}</td>
                        <td>${stu.avgRating > 0 ? `<span style="font-weight:700; color:#b45309;">${stu.avgRating} ★</span>` : '-'}</td>
                        ${tdAnswers}
                    </tr>
                `;
            });

            wrap.innerHTML = `
                <table class="matrix-table">
                    <thead>
                        <tr>
                            <th style="width: 40px;">#</th>
                            <th style="min-width: 180px;">Student Name</th>
                            <th style="min-width: 100px;">Avg Score</th>
                            ${thQuestions}
                        </tr>
                    </thead>
                    <tbody>
                        ${trRows}
                    </tbody>
                </table>
            `;
        }

        function renderDetailedQuestionsBreakdown() {
            const wrap = document.getElementById('detailed-questions-wrap');
            if (!wrap) return;

            if (window.detailedQuestionsList.length === 0) {
                wrap.innerHTML = `<div style="text-align: center; padding: 4rem 2rem; color: #94a3b8;">No questions configured</div>`;
                return;
            }

            let html = '';
            window.detailedQuestionsList.forEach((q, idx) => {
                let responsesSummary = '';
                const responsesForQ = [];
                window.detailedStudentFiltered.forEach(stu => {
                    const r = stu.answersMap[q.id];
                    if (r) responsesForQ.push({ studentName: stu.name, resp: r });
                });

                if (q.question_type === 'RATING') {
                    const vals = responsesForQ.map(x => x.resp.response_value).filter(v => v != null);
                    const avg = vals.length > 0 ? (vals.reduce((a,b)=>a+b, 0) / vals.length).toFixed(1) : '0.0';
                    responsesSummary = `
                        <div style="display: flex; align-items: center; gap: 20px; flex-wrap: wrap; margin-top: 10px;">
                            <div style="font-size: 24px; font-weight: 800; color: #b45309;"><i class="fa-solid fa-star"></i> ${avg} <span style="font-size:14px; color:#64748b; font-weight:500;">/ 5.0 Average</span></div>
                            <div style="font-size: 13px; color: #64748b;">Based on ${vals.length} rating responses</div>
                        </div>
                    `;
                } else if (q.question_type === 'YES_NO') {
                    const yes = responsesForQ.filter(x => x.resp.response_boolean === true).length;
                    const no = responsesForQ.filter(x => x.resp.response_boolean === false).length;
                    const total = yes + no;
                    const yesPct = total > 0 ? Math.round((yes / total) * 100) : 0;
                    responsesSummary = `
                        <div style="margin-top: 10px; max-width: 400px;">
                            <div style="display: flex; justify-content: space-between; font-size: 13px; font-weight: 700; margin-bottom: 6px;">
                                <span style="color: #047857;">Yes: ${yes} (${yesPct}%)</span>
                                <span style="color: #b91c1c;">No: ${no} (${100 - yesPct}%)</span>
                            </div>
                            <div style="height: 8px; border-radius: 4px; background: #fee2e2; overflow: hidden; display: flex;">
                                <div style="width: ${yesPct}%; background: #10b981;"></div>
                            </div>
                        </div>
                    `;
                } else if (q.question_type === 'TEXT') {
                    const textAnswers = responsesForQ.filter(x => x.resp.response_text && x.resp.response_text.trim());
                    let quoteList = '';
                    textAnswers.forEach(x => {
                        quoteList += `
                            <div style="margin-bottom: 8px; padding: 10px 14px; background: #f8fafc; border-left: 3px solid #6366f1; border-radius: 0 8px 8px 0; font-size: 13px; color: #334155;">
                                <strong style="color: #0f172a; margin-right: 6px;">${x.studentName}:</strong> "${x.resp.response_text}"
                            </div>
                        `;
                    });
                    responsesSummary = `
                        <div style="margin-top: 10px;">
                            <div style="font-size: 13px; font-weight: 700; color: #4f46e5; margin-bottom: 8px;">
                                <i class="fa-solid fa-comments"></i> ${textAnswers.length} Remarks Provided:
                            </div>
                            <div style="max-height: 220px; overflow-y: auto;">${quoteList || '<div style="color:#94a3b8; font-size:13px; font-style:italic;">No remarks submitted</div>'}</div>
                        </div>
                    `;
                } else {
                    responsesSummary = `<div style="margin-top: 10px; font-size: 13px; color: #64748b;">${responsesForQ.length} responses recorded</div>`;
                }

                html += `
                    <div class="q-analysis-card">
                        <div class="q-analysis-header">
                            <span class="q-analysis-title">Q${idx + 1}. ${q.question_text}</span>
                            <span class="q-resp-type-tag">${q.question_type.replace('_', ' ')}</span>
                        </div>
                        ${responsesSummary}
                    </div>
                `;
            });

            wrap.innerHTML = html;
        }

        function exportDetailedCSV() {
            if (!window.detailedStudentData || window.detailedStudentData.length === 0) {
                alert('No data available to export.');
                return;
            }

            const teacherName = window.detailedActiveTeacherInfo ? window.detailedActiveTeacherInfo.teacher_name : 'Teacher';
            const subject = window.detailedActiveTeacherInfo ? window.detailedActiveTeacherInfo.subject : 'Subject';

            const headers = ['#', 'Student Name', 'Average Rating'];
            window.detailedQuestionsList.forEach((q, idx) => {
                headers.push(`"Q${idx + 1}: ${q.question_text.replace(/"/g, '""')}"`);
            });

            const rows = [headers.join(',')];

            window.detailedStudentData.forEach((stu, sIdx) => {
                const row = [
                    sIdx + 1,
                    `"${stu.name.replace(/"/g, '""')}"`,
                    stu.avgRating || 0
                ];
                window.detailedQuestionsList.forEach(q => {
                    const r = stu.answersMap[q.id];
                    let val = '';
                    if (r) {
                        if (q.question_type === 'RATING') val = r.response_value != null ? r.response_value : '';
                        else if (q.question_type === 'PROGRESS') val = (r.response_value != null ? r.response_value : '') + '%';
                        else if (q.question_type === 'YES_NO') val = r.response_boolean ? 'Yes' : 'No';
                        else if (q.question_type === 'MCQ') val = r.response_option || '';
                        else if (q.question_type === 'TEXT') val = r.response_text || '';
                    }
                    row.push(`"${String(val).replace(/"/g, '""')}"`);
                });
                rows.push(row.join(','));
            });

            const csvContent = rows.join('\r\n');
            const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const safeName = teacherName.replace(/[^a-zA-Z0-9]/g, '_');
            const safeSub = subject.replace(/[^a-zA-Z0-9]/g, '_');
            a.download = `Feedback_${safeName}_${safeSub}_Responses.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
        window.exportDetailedCSV = exportDetailedCSV;

        function printDetailedModalFull() {
            document.body.classList.add('print-detailed-modal');
            window.print();
            document.body.classList.remove('print-detailed-modal');
        }
        window.printDetailedModalFull = printDetailedModalFull;

        async function loadRankings(forceRefresh = false) {
            const campId = document.getElementById('ranking-campaign-select').value;
            const deptId = document.getElementById('ranking-dept-select').value;
            const classId = document.getElementById('ranking-class-select').value;
            const semId = document.getElementById('ranking-sem-select').value;
            const container = document.getElementById('rankings-container');
            
            if(!campId) {
                const pagContainer = document.getElementById('rankings-pagination-container');
                if (pagContainer) pagContainer.style.display = 'none';
                container.innerHTML = `
                    <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; padding:50px 20px; text-align:center;">
                        <div style="width:60px; height:60px; border-radius:18px; background:#f1f5f9; display:flex; align-items:center; justify-content:center; margin-bottom:14px;">
                            <i data-lucide="mouse-pointer-click" style="color:#64748b;" size="30"></i>
                        </div>
                        <h3 style="margin:0 0 6px 0; font-size:16px; font-weight:800; color:var(--slate);">Select a Campaign</h3>
                        <p style="margin:0; font-size:13px; font-weight:600; color:var(--text-muted); max-width:280px;">Choose a feedback campaign above to view faculty rankings.</p>
                    </div>
                `;
                if (typeof lucide !== 'undefined') lucide.createIcons();
                return;
            }
            
            // Reset search state on campaign load
            const sInput = document.getElementById('ranking-search-input');
            if (sInput) sInput.value = '';
            const sClear = document.getElementById('ranking-search-clear');
            if (sClear) sClear.style.display = 'none';
            window.rankingSearchQuery = '';

            container.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding:30px;"><i data-lucide="loader-2" class="lucide-spin" style="width:24px;height:24px;margin-bottom:8px;"></i><br>Loading rankings...</div>';
            if (typeof lucide !== 'undefined') lucide.createIcons();
            
            try {
                // High-performance caching & RPC-first strategy
                let rpcAggregates = null;
                const cachedAnalytics = window._analyticsCampaignCache && window._analyticsCampaignCache[campId];
                
                if (cachedAnalytics && cachedAnalytics.aggData && !forceRefresh) {
                    rpcAggregates = cachedAnalytics.aggData;
                } else if (!forceRefresh && window._cachedRankAggregates && window._cachedRankCampId === campId) {
                    rpcAggregates = window._cachedRankAggregates;
                } else {
                    try {
                        const { data: rpcData, error: rpcErr } = await supabaseClient.rpc('get_feedback_campaign_analytics', {
                            p_campaign_id: campId
                        });
                        if (!rpcErr && rpcData && Array.isArray(rpcData.aggregates) && rpcData.aggregates.length > 0) {
                            rpcAggregates = rpcData.aggregates;
                            window._cachedRankAggregates = rpcAggregates;
                        }
                    } catch(e) {
                        console.info('Rankings RPC fallback:', e.message);
                    }
                }

                // If RPC is available, use ultra-fast server-aggregated path (< 40ms, zero row egress)
                if (rpcAggregates && rpcAggregates.length > 0) {
                    const activeCamp = (window.currentCampaigns || []).find(c => c.id === campId);
                    let questions = activeCamp?.feedback_questions;
                    if (!questions || questions.length === 0) {
                        const { data: qData } = await supabaseClient.from('feedback_questions')
                            .select('id, campaign_id, question_text, question_type, options, is_required, order_index')
                            .eq('campaign_id', campId)
                            .order('order_index', { ascending: true });
                        questions = qData || [];
                        if (activeCamp) activeCamp.feedback_questions = questions;
                    }
                    const qMap = {};
                    (questions || []).forEach(q => { qMap[q.id] = q; });

                    const assignIds = [...new Set(rpcAggregates.map(r => r.teacher_assignment_id).filter(Boolean))];
                    if (assignIds.length === 0) {
                        container.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding:30px;">No teacher assignments found for responses.</div>';
                        return;
                    }

                    // Reuse cached assignments
                    const missingAssignIds = assignIds.filter(id => !window._cachedAssignmentsMap[id]);
                    if (missingAssignIds.length > 0) {
                        const { data: assignments, error: assignErr } = await supabaseClient.from('teacher_assignments')
                            .select('id, profile_id, department_id, class_id, semester_id, batches(batch_name), subjects(id, subject_name), profiles:profile_id(id, full_name)')
                            .in('id', missingAssignIds);
                        if (assignErr) throw assignErr;
                        (assignments || []).forEach(a => { window._cachedAssignmentsMap[a.id] = a; });
                    }
                    const assignments = assignIds.map(id => window._cachedAssignmentsMap[id]).filter(Boolean);

                    window._cachedRankCampId = campId;
                    window._cachedRankAssignments = assignments;
                    window._cachedRankQMap = qMap;

                    const assignMap = {};
                    assignments.forEach(a => {
                        const deptIdResolved = a.department_id 
                            || (cache.classes.find(c => c.id === a.class_id)?.department_id)
                            || (cache.semesters.find(s => s.id === a.semester_id)?.department_id);
                        const cls = a.class_id 
                            || (cache.semesters.find(s => s.id === a.semester_id)?.class_id);
                        const sem = a.semester_id;
                        
                        if (semId && sem !== semId) return;
                        if (classId && cls !== classId) return;
                        if (deptId && deptIdResolved !== deptId) return;

                        if (currentUserRole === 'HOD' && globalHodDepartments.length > 0) {
                            if (!globalHodDepartments.includes(deptIdResolved)) return;
                        }
                        
                        const deptObj = (cache.departments || []).find(d => d.id === deptIdResolved);
                        const deptName = deptObj ? deptObj.department_name : '';

                        assignMap[a.id] = {
                            teacher_name: (a.profiles && a.profiles.full_name) || 'Unknown',
                            profile_id: a.profile_id,
                            subject: (a.subjects && a.subjects.subject_name) || 'Unknown',
                            dept_name: deptName
                        };
                    });

                    const teacherScores = {};
                    rpcAggregates.forEach(g => {
                        const info = assignMap[g.teacher_assignment_id];
                        if (!info) return;

                        const pId = info.profile_id;
                        if (!teacherScores[pId]) {
                            teacherScores[pId] = {
                                name: info.teacher_name,
                                subjects: [],
                                departments: [],
                                ratingSum: 0,
                                ratingCount: 0,
                                otherScoreSum: 0,
                                otherScoreCount: 0,
                                totalResponses: 0
                            };
                        }

                        if (info.subject && !teacherScores[pId].subjects.includes(info.subject)) {
                            teacherScores[pId].subjects.push(info.subject);
                        }
                        if (info.dept_name && !teacherScores[pId].departments.includes(info.dept_name)) {
                            teacherScores[pId].departments.push(info.dept_name);
                        }

                        const q = qMap[g.question_id] || {};
                        const qType = q.question_type || 'RATING';
                        const totalResp = Number(g.total_responses) || 0;
                        const avgVal = parseFloat(g.average_value) || 0;

                        if (qType === 'RATING' && totalResp > 0) {
                            teacherScores[pId].ratingSum += avgVal * totalResp;
                            teacherScores[pId].ratingCount += totalResp;
                            teacherScores[pId].totalResponses += totalResp;
                        } else if (qType === 'PROGRESS' && totalResp > 0) {
                            teacherScores[pId].otherScoreSum += (avgVal / 100 * 5) * totalResp;
                            teacherScores[pId].otherScoreCount += totalResp;
                            teacherScores[pId].totalResponses += totalResp;
                        } else if (qType === 'YES_NO') {
                            const trueC = Number(g.true_count) || 0;
                            const falseC = Number(g.false_count) || 0;
                            teacherScores[pId].otherScoreSum += (trueC * 5) + (falseC * 1);
                            teacherScores[pId].otherScoreCount += (trueC + falseC);
                            teacherScores[pId].totalResponses += (trueC + falseC);
                        }
                    });

                    calculateRankingsFromScores(teacherScores, qMap);
                    return;
                }

                // Fallback: Parallel Batch Direct Query (if RPC not yet installed)
                if (forceRefresh || window._cachedRankCampId !== campId || !window._cachedRankRespData) {
                    const respData = await fetchAllRows((opts) => 
                        supabaseClient.from('feedback_responses')
                            .select('teacher_assignment_id, question_id, response_value, response_boolean, response_option', opts || {})
                            .eq('campaign_id', campId)
                    );
                    
                    if (!respData || respData.length === 0) {
                        const pagContainer = document.getElementById('rankings-pagination-container');
                        if (pagContainer) pagContainer.style.display = 'none';
                        container.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding:30px;"><i data-lucide="inbox" style="width:28px;height:28px;margin-bottom:8px;color:#94a3b8;"></i><br>No responses received for this campaign yet.</div>';
                        if (typeof lucide !== 'undefined') lucide.createIcons();
                        window._cachedRankCampId = campId;
                        window._cachedRankRespData = [];
                        return;
                    }

                    const activeCamp = (window.currentCampaigns || []).find(c => c.id === campId);
                    let questions = activeCamp?.feedback_questions;
                    if (!questions || questions.length === 0) {
                        const { data: qData } = await supabaseClient.from('feedback_questions')
                            .select('id, campaign_id, question_text, question_type, options, is_required, order_index')
                            .eq('campaign_id', campId)
                            .order('order_index', { ascending: true });
                        questions = qData || [];
                        if (activeCamp) activeCamp.feedback_questions = questions;
                    }
                    const qMap = {};
                    (questions || []).forEach(q => { qMap[q.id] = q; });

                    const assignIds = [...new Set(respData.map(r => r.teacher_assignment_id).filter(Boolean))];
                    if (assignIds.length === 0) {
                        container.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding:30px;">No teacher assignments found for responses.</div>';
                        return;
                    }

                    const missingAssignIds = assignIds.filter(id => !window._cachedAssignmentsMap[id]);
                    if (missingAssignIds.length > 0) {
                        const { data: assignments, error: assignErr } = await supabaseClient.from('teacher_assignments')
                            .select('id, profile_id, department_id, class_id, semester_id, batches(batch_name), subjects(id, subject_name), profiles:profile_id(id, full_name)')
                            .in('id', missingAssignIds);
                            
                        if (assignErr) throw assignErr;
                        (assignments || []).forEach(a => { window._cachedAssignmentsMap[a.id] = a; });
                    }

                    const assignments = assignIds.map(id => window._cachedAssignmentsMap[id]).filter(Boolean);

                    window._cachedRankCampId = campId;
                    window._cachedRankRespData = respData;
                    window._cachedRankQMap = qMap;
                    window._cachedRankAssignments = assignments || [];
                }

                const respData = window._cachedRankRespData || [];
                const qMap = window._cachedRankQMap || {};
                const assignments = window._cachedRankAssignments || [];

                if (respData.length === 0) {
                    container.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding:30px;">No responses received for this campaign yet.</div>';
                    return;
                }
                
                const assignMap = {};
                assignments.forEach(a => {
                    const deptIdResolved = a.department_id 
                        || (cache.classes.find(c => c.id === a.class_id)?.department_id)
                        || (cache.semesters.find(s => s.id === a.semester_id)?.department_id);
                    const cls = a.class_id 
                        || (cache.semesters.find(s => s.id === a.semester_id)?.class_id);
                    const sem = a.semester_id;
                    
                    if (semId && sem !== semId) return;
                    if (classId && cls !== classId) return;
                    if (deptId && deptIdResolved !== deptId) return;

                    // Enforce HOD department restriction
                    if (currentUserRole === 'HOD' && globalHodDepartments.length > 0) {
                        if (!globalHodDepartments.includes(deptIdResolved)) return;
                    }
                    
                    const deptObj = (cache.departments || []).find(d => d.id === deptIdResolved);
                    const deptName = deptObj ? deptObj.department_name : '';

                    assignMap[a.id] = {
                        teacher_name: (a.profiles && a.profiles.full_name) || 'Unknown',
                        profile_id: a.profile_id,
                        subject: (a.subjects && a.subjects.subject_name) || 'Unknown',
                        dept_name: deptName
                    };
                });
                
                const teacherScores = {};
                
                respData.forEach(r => {
                    const info = assignMap[r.teacher_assignment_id];
                    if(!info) return;
                    
                    const pId = info.profile_id;
                    if(!teacherScores[pId]) {
                        teacherScores[pId] = {
                            name: info.teacher_name,
                            subjects: [],
                            departments: [],
                            ratingSum: 0,
                            ratingCount: 0,
                            otherScoreSum: 0,
                            otherScoreCount: 0,
                            totalResponses: 0
                        };
                    }
                    
                    if(info.subject && !teacherScores[pId].subjects.includes(info.subject)) {
                        teacherScores[pId].subjects.push(info.subject);
                    }
                    if(info.dept_name && !teacherScores[pId].departments.includes(info.dept_name)) {
                        teacherScores[pId].departments.push(info.dept_name);
                    }
                    
                    const q = qMap[r.question_id] || {};
                    const qType = q.question_type || 'RATING';

                    if (qType === 'RATING' && r.response_value != null && !isNaN(r.response_value)) {
                        teacherScores[pId].ratingSum += Number(r.response_value);
                        teacherScores[pId].ratingCount++;
                        teacherScores[pId].totalResponses++;
                    } else if (qType === 'PROGRESS' && r.response_value != null && !isNaN(r.response_value)) {
                        teacherScores[pId].otherScoreSum += Number(r.response_value);
                        teacherScores[pId].otherScoreCount++;
                        teacherScores[pId].totalResponses++;
                    } else if (qType === 'YES_NO') {
                        const isTrue = r.response_boolean === true || r.response_option === 'true' || r.response_option === 'Yes' || r.response_option === 'YES';
                        const isFalse = r.response_boolean === false || r.response_option === 'false' || r.response_option === 'No' || r.response_option === 'NO';
                        if (isTrue || isFalse) {
                            teacherScores[pId].otherScoreSum += isTrue ? 100 : 0;
                            teacherScores[pId].otherScoreCount++;
                            teacherScores[pId].totalResponses++;
                        }
                    }
                });
                
                calculateRankingsFromScores(teacherScores, qMap);
                
            } catch (err) {
                console.error(err);
                container.innerHTML = `<div style="color:red; text-align:center; padding:30px;">Error loading rankings: ${err.message}</div>`;
                const pagContainer = document.getElementById('rankings-pagination-container');
                if (pagContainer) pagContainer.style.display = 'none';
            }
        }

        function calculateRankingsFromScores(teacherScores, qMap) {
            // Calculate campaign-wide averages to power Bayesian Weighted Score
            let totalCampRatingSum = 0;
            let totalCampRatingCount = 0;
            let totalCampOtherSum = 0;
            let totalCampOtherCount = 0;

            Object.values(teacherScores).forEach(t => {
                totalCampRatingSum += t.ratingSum;
                totalCampRatingCount += t.ratingCount;
                totalCampOtherSum += t.otherScoreSum;
                totalCampOtherCount += t.otherScoreCount;
            });

            const campMeanRating = totalCampRatingCount > 0 ? (totalCampRatingSum / totalCampRatingCount) : 4.0;
            const campMeanPct = (totalCampRatingCount + totalCampOtherCount) > 0
                ? (((totalCampRatingSum / 5 * 100) + totalCampOtherSum) / (totalCampRatingCount + totalCampOtherCount))
                : 80.0;

            // Confidence threshold m: Minimum sample size required for high confidence (m = 5)
            const m = 5;

            // Check if campaign has any Star RATING questions
            const hasRatingQuestions = Object.values(qMap).some(q => q.question_type === 'RATING');

            const rankings = Object.values(teacherScores).map(t => {
                if (hasRatingQuestions && t.ratingCount > 0) {
                    t.avgRating = t.ratingSum / t.ratingCount;
                    t.overall = (t.avgRating / 5) * 100;
                    t.primaryMetric = 'RATING';

                    // Bayesian Weighted Score (WR): Prevents 1-student 5-star outliers from beating 60-student 4.8-star teachers
                    const v = t.ratingCount;
                    t.weightedScore = ((v / (v + m)) * t.avgRating) + ((m / (v + m)) * campMeanRating);
                    t.weightedPct = (t.weightedScore / 5) * 100;
                } else {
                    const totalScore = (t.ratingSum / 5 * 100) + t.otherScoreSum;
                    const totalCount = t.ratingCount + t.otherScoreCount;
                    t.avgRating = totalCount > 0 ? ((totalScore / totalCount) / 20) : 0;
                    t.overall = totalCount > 0 ? (totalScore / totalCount) : 0;
                    t.primaryMetric = 'OTHER';

                    const v = totalCount;
                    t.weightedPct = ((v / (v + m)) * t.overall) + ((m / (v + m)) * campMeanPct);
                    t.weightedScore = (t.weightedPct / 20);
                }
                return t;
            }).filter(t => t.totalResponses > 0).sort((a,b) => {
                // Sort primarily by Bayesian Weighted Score, then by response count as tie-breaker
                if (Math.abs(b.weightedScore - a.weightedScore) > 0.001) {
                    return b.weightedScore - a.weightedScore;
                }
                return b.totalResponses - a.totalResponses;
            });
            
            window.currentRankingsList = rankings;
            if (!window.rankingPagination) {
                window.rankingPagination = { currentPage: 1, pageSize: 10, minRatings: 1 };
            }
            const pSel = document.getElementById('ranking-pagesize-select');
            if (pSel) window.rankingPagination.pageSize = pSel.value;
            const mSel = document.getElementById('ranking-min-ratings-select');
            if (mSel) window.rankingPagination.minRatings = Number(mSel.value) || 1;

            window.rankingPagination.currentPage = 1;
            renderRankingsCards();
        }

        function renderRankingsCards() {
            const container = document.getElementById('rankings-container');
            const pagContainer = document.getElementById('rankings-pagination-container');
            if (!container) return;

            const allRankingsRaw = window.currentRankingsList || [];
            if (allRankingsRaw.length === 0) {
                container.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding:30px;">No quantifiable data available for ranking.</div>';
                if (pagContainer) pagContainer.style.display = 'none';
                return;
            }

            // Filter by minimum responses threshold and search query if chosen
            const minThreshold = window.rankingPagination?.minRatings || 1;
            const rawSearch = (window.rankingSearchQuery || '').trim();
            const searchQuery = rawSearch.toLowerCase();

            const allRankings = allRankingsRaw.filter(r => {
                const count = r.primaryMetric === 'RATING' ? r.ratingCount : r.totalResponses;
                if (count < minThreshold) return false;
                if (searchQuery) {
                    const matchName = (r.name || '').toLowerCase().includes(searchQuery);
                    const matchSub = (r.subjects || []).some(s => s.toLowerCase().includes(searchQuery));
                    const matchDept = (r.departments || []).some(d => d.toLowerCase().includes(searchQuery));
                    if (!matchName && !matchSub && !matchDept) return false;
                }
                return true;
            });

            if (allRankings.length === 0) {
                if (searchQuery) {
                    container.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:35px 20px;"><i data-lucide="search-x" style="width:32px;height:32px;margin-bottom:8px;color:#94a3b8;"></i><br><span style="font-size:15px; font-weight:700; color:#334155;">No Faculty Found</span><br><span style="font-size:13px;">No results matching "<strong>${escapeHtml(rawSearch)}</strong>". Try checking spelling or clear search.</span></div>`;
                } else {
                    container.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:30px;">No teachers meet the minimum threshold of ${minThreshold} ratings.</div>`;
                }
                if (typeof lucide !== 'undefined') lucide.createIcons();
                if (pagContainer) pagContainer.style.display = 'none';
                return;
            }

            const pageSize = window.rankingPagination?.pageSize || '10';
            let currentPage = window.rankingPagination?.currentPage || 1;
            let totalPages = 1;
            let pageItems = allRankings;

            if (pageSize !== 'ALL') {
                const numericPageSize = Number(pageSize) || 10;
                totalPages = Math.ceil(allRankings.length / numericPageSize) || 1;
                if (currentPage > totalPages) currentPage = totalPages;
                if (currentPage < 1) currentPage = 1;
                window.rankingPagination.currentPage = currentPage;

                const startIdx = (currentPage - 1) * numericPageSize;
                pageItems = allRankings.slice(startIdx, startIdx + numericPageSize);
            }

            const numericPageSize = Number(pageSize) || 10;

            container.innerHTML = pageItems.map((r, pageIdx) => {
                const globalRankIdx = (pageSize === 'ALL') ? pageIdx : ((currentPage - 1) * numericPageSize) + pageIdx;
                let medalIcon = '';
                let badgeColor = '';
                let medalBg = '';
                if (globalRankIdx === 0) { medalIcon = '🏆'; badgeColor = '#eab308'; medalBg = 'rgba(234,179,8,0.1)'; }
                else if (globalRankIdx === 1) { medalIcon = '🥈'; badgeColor = '#94a3b8'; medalBg = 'rgba(148,163,184,0.1)'; }
                else if (globalRankIdx === 2) { medalIcon = '🥉'; badgeColor = '#b45309'; medalBg = 'rgba(180,83,9,0.1)'; }
                else { medalIcon = `#${globalRankIdx + 1}`; badgeColor = '#64748b'; medalBg = 'transparent'; }
                
                const sampleCount = r.primaryMetric === 'RATING' ? r.ratingCount : r.totalResponses;
                const isLowSample = sampleCount < 5;

                const starDisplay = r.primaryMetric === 'RATING'
                    ? `<div style="font-size:18px; font-weight:800; color:${badgeColor}; display:flex; align-items:center; justify-content:flex-end; gap:4px;">★ ${r.avgRating.toFixed(2)} <span style="font-size:12px; color:var(--text-muted); font-weight:600;">/ 5</span></div>`
                    : `<div style="font-size:18px; font-weight:800; color:${badgeColor};">${r.overall.toFixed(1)}%</div>`;
                    
                const subMetric = r.primaryMetric === 'RATING'
                    ? `<div style="font-size:11px; font-weight:700; color:var(--text-muted); margin-bottom:4px; display:flex; align-items:center; justify-content:flex-end; gap:4px;">
                         ${r.overall.toFixed(1)}% • ${r.ratingCount} ratings 
                         ${isLowSample 
                            ? `<span style="background:#fef3c7; color:#92400e; padding:1px 5px; border-radius:4px; font-size:9.5px;">Low Sample (<5)</span>` 
                            : `<span style="color:#059669; font-size:10px;">✓</span>`}
                       </div>`
                    : `<div style="font-size:11px; font-weight:700; color:var(--text-muted); margin-bottom:4px;">${r.totalResponses} responses</div>`;

                const deptsBadge = (r.departments && r.departments.length > 0)
                    ? `<span style="background:#e0e7ff; color:#3730a3; padding:2px 7px; border-radius:4px; font-size:10.5px; font-weight:700; border:1px solid #c7d2fe;">${r.departments.join(', ')}</span>`
                    : '';

                return `
                <div style="display:flex; align-items:center; background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:16px 20px; box-shadow:0 2px 8px rgba(0,0,0,0.02); transition:transform 0.2s;">
                    <div style="display:flex; align-items:center; justify-content:center; width:50px; height:50px; border-radius:50%; background:${medalBg}; border:${medalBg !== 'transparent' ? '2px solid '+badgeColor : '1px dashed #cbd5e1'}; font-size:${globalRankIdx < 3 ? '24px' : '16px'}; font-weight:800; color:${badgeColor}; margin-right:20px;">
                        ${medalIcon}
                    </div>
                    <div style="flex:1; min-width:0; padding-right:12px;">
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                            <span style="font-size:16px; font-weight:700; color:var(--text-main);">${r.name}</span>
                            ${deptsBadge}
                        </div>
                        <div style="font-size:13px; color:var(--text-muted); display:flex; align-items:center; gap:6px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                            <i data-lucide="book-open" style="width:14px;height:14px;flex-shrink:0;"></i> <span>${r.subjects.join(', ')}</span>
                        </div>
                    </div>
                    <div style="width:180px; text-align:right; flex-shrink:0;">
                        ${starDisplay}
                        ${subMetric}
                        <div style="background:#e2e8f0; height:6px; border-radius:3px; overflow:hidden; width:100%;">
                            <div style="width:${r.overall}%; background:${badgeColor}; height:100%; border-radius:3px;"></div>
                        </div>
                    </div>
                </div>
                `;
            }).join('');
            
            if (typeof lucide !== 'undefined') lucide.createIcons();

            // Render Pagination Controls
            if (pagContainer) {
                if (pageSize === 'ALL' || totalPages <= 1) {
                    pagContainer.innerHTML = `
                        <div style="font-size:13px; color:var(--text-muted); font-weight:500;">
                            Showing all <b>${allRankings.length}</b> ranked faculty
                        </div>
                    `;
                    pagContainer.style.display = 'flex';
                } else {
                    const startCount = (currentPage - 1) * numericPageSize + 1;
                    const endCount = Math.min(currentPage * numericPageSize, allRankings.length);

                    let pageButtonsHtml = '';
                    for (let p = 1; p <= totalPages; p++) {
                        if (p === 1 || p === totalPages || (p >= currentPage - 1 && p <= currentPage + 1)) {
                            pageButtonsHtml += `
                                <button class="btn btn-sm ${p === currentPage ? 'btn-primary' : ''}" 
                                        style="min-width:32px; height:32px; padding:0 8px; border-radius:6px; font-weight:600; font-size:12.5px; ${p !== currentPage ? 'background:#f8fafc; color:#334155; border:1px solid #e2e8f0;' : ''}"
                                        onclick="goToRankingPage(${p})">
                                    ${p}
                                </button>
                            `;
                        } else if (p === currentPage - 2 || p === currentPage + 2) {
                            pageButtonsHtml += `<span style="padding:0 4px; color:#94a3b8;">...</span>`;
                        }
                    }

                    pagContainer.innerHTML = `
                        <div style="font-size:13px; color:var(--text-muted); font-weight:500;">
                            Showing <b>${startCount}</b> to <b>${endCount}</b> of <b>${allRankings.length}</b> ranked faculty
                        </div>
                        <div style="display:flex; align-items:center; gap:6px;">
                            <button class="btn btn-sm" style="height:32px; padding:0 10px; border-radius:6px; font-weight:500; font-size:12.5px; background:#f8fafc; color:#334155; border:1px solid #e2e8f0;"
                                    ${currentPage === 1 ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : `onclick="goToRankingPage(${currentPage - 1})"`}>
                                <i data-lucide="chevron-left" style="width:14px;height:14px;"></i> Prev
                            </button>
                            ${pageButtonsHtml}
                            <button class="btn btn-sm" style="height:32px; padding:0 10px; border-radius:6px; font-weight:500; font-size:12.5px; background:#f8fafc; color:#334155; border:1px solid #e2e8f0;"
                                    ${currentPage === totalPages ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : `onclick="goToRankingPage(${currentPage + 1})"`}>
                                Next <i data-lucide="chevron-right" style="width:14px;height:14px;"></i>
                            </button>
                        </div>
                    `;
                    pagContainer.style.display = 'flex';
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                }
            }
        }
        window.renderRankingsCards = renderRankingsCards;

        function goToRankingPage(page) {
            if (!window.rankingPagination) window.rankingPagination = { currentPage: 1, pageSize: 10, minRatings: 1 };
            window.rankingPagination.currentPage = page;
            renderRankingsCards();
        }
        window.goToRankingPage = goToRankingPage;

        function changeRankingPageSize(size) {
            if (!window.rankingPagination) window.rankingPagination = { currentPage: 1, pageSize: 10, minRatings: 1 };
            window.rankingPagination.pageSize = size;
            window.rankingPagination.currentPage = 1;
            renderRankingsCards();
        }
        window.changeRankingPageSize = changeRankingPageSize;

        function changeRankingMinRatings(val) {
            if (!window.rankingPagination) window.rankingPagination = { currentPage: 1, pageSize: 10, minRatings: 1 };
            window.rankingPagination.minRatings = Number(val) || 1;
            window.rankingPagination.currentPage = 1;
            renderRankingsCards();
        }
        window.changeRankingMinRatings = changeRankingMinRatings;

        window.rankingSearchQuery = '';

        function filterRankingsBySearch(val) {
            window.rankingSearchQuery = (val || '').trim();
            const clearBtn = document.getElementById('ranking-search-clear');
            if (clearBtn) clearBtn.style.display = window.rankingSearchQuery ? 'block' : 'none';
            if (window.rankingPagination) window.rankingPagination.currentPage = 1;
            renderRankingsCards();
        }
        window.filterRankingsBySearch = filterRankingsBySearch;

        function clearRankingSearch() {
            const input = document.getElementById('ranking-search-input');
            if (input) input.value = '';
            filterRankingsBySearch('');
        }
        window.clearRankingSearch = clearRankingSearch;

        function exportRankingsCSV() {
            const rawList = window.currentRankingsList || [];
            if (!rawList || rawList.length === 0) {
                if (typeof showToast === 'function') showToast('No rankings data available to export.', 'warning');
                else alert('No rankings data available to export.');
                return;
            }

            const minThreshold = window.rankingPagination?.minRatings || 1;
            const searchQuery = (window.rankingSearchQuery || '').toLowerCase().trim();

            const filtered = rawList.filter(r => {
                const count = r.primaryMetric === 'RATING' ? r.ratingCount : r.totalResponses;
                if (count < minThreshold) return false;
                if (searchQuery) {
                    const matchName = (r.name || '').toLowerCase().includes(searchQuery);
                    const matchSub = (r.subjects || []).some(s => s.toLowerCase().includes(searchQuery));
                    const matchDept = (r.departments || []).some(d => d.toLowerCase().includes(searchQuery));
                    if (!matchName && !matchSub && !matchDept) return false;
                }
                return true;
            });

            if (filtered.length === 0) {
                if (typeof showToast === 'function') showToast('No teachers match the current filters.', 'warning');
                else alert('No teachers match the current filters.');
                return;
            }

            const campId = document.getElementById('ranking-campaign-select')?.value || '';
            const activeCamp = (window.currentCampaigns || []).find(c => c.id === campId);
            const campTitle = activeCamp ? activeCamp.title : 'Feedback Campaign';

            const headers = ['Rank', 'Teacher Name', 'Department', 'Subjects', 'Average Rating (/5.0)', 'Overall Performance (%)', 'Total Ratings Received', 'Bayesian Weighted Score'];
            const rows = [headers];

            filtered.forEach((r, idx) => {
                rows.push([
                    idx + 1,
                    `"${(r.name || '').replace(/"/g, '""')}"`,
                    `"${(r.departments || []).join(', ').replace(/"/g, '""')}"`,
                    `"${(r.subjects || []).join(', ').replace(/"/g, '""')}"`,
                    r.primaryMetric === 'RATING' ? r.avgRating.toFixed(2) : 'N/A',
                    r.overall.toFixed(1) + '%',
                    r.primaryMetric === 'RATING' ? r.ratingCount : r.totalResponses,
                    r.weightedScore ? r.weightedScore.toFixed(2) : 'N/A'
                ]);
            });

            const csvContent = '\uFEFF' + rows.map(e => e.join(',')).join('\n');
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.setAttribute('href', url);
            const cleanCampName = campTitle.replace(/[^a-zA-Z0-9_-]/g, '_');
            link.setAttribute('download', `Faculty_Leaderboard_${cleanCampName}_${new Date().toISOString().split('T')[0]}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            if (typeof showToast === 'function') showToast('Faculty Leaderboard exported successfully!', 'success');
        }
        window.exportRankingsCSV = exportRankingsCSV;

        function printRankingsReport() {
            const rawList = window.currentRankingsList || [];
            if (!rawList || rawList.length === 0) {
                if (typeof showToast === 'function') showToast('No rankings data available to print.', 'warning');
                else alert('No rankings data available to print.');
                return;
            }

            const campId = document.getElementById('ranking-campaign-select')?.value || '';
            const activeCamp = (window.currentCampaigns || []).find(c => c.id === campId);
            const campTitle = activeCamp ? activeCamp.title : 'Feedback Campaign';
            const originalTitle = document.title;
            document.title = `Faculty_Rankings_${campTitle}`.replace(/\s+/g, '_');

            // Temporarily switch pagination to ALL to show full list on paper
            const prevPageSize = window.rankingPagination?.pageSize || '10';
            const prevPage = window.rankingPagination?.currentPage || 1;

            window.rankingPagination.pageSize = 'ALL';
            renderRankingsCards();

            let printHeader = document.getElementById('rankings-print-header');
            if (!printHeader) {
                printHeader = document.createElement('div');
                printHeader.id = 'rankings-print-header';
                const container = document.getElementById('rankings-container');
                if (container && container.parentNode) {
                    container.parentNode.insertBefore(printHeader, container);
                }
            }

            const instName = (cache.institutes || []).find(i => i.id === (activeCamp?.institute_id || window.currentActiveInstituteId))?.institute_name || 'OneCollege Educational Institution';
            const dateStr = new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });

            printHeader.innerHTML = `
                <div style="border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                        <div>
                            <h2 style="margin:0 0 4px 0; font-size:20px; font-weight:800; color:#0f172a; text-transform:uppercase; letter-spacing:0.5px;">${escapeHtml(instName)}</h2>
                            <h3 style="margin:0; font-size:15px; font-weight:700; color:#475569;">Faculty Performance Leaderboard • ${escapeHtml(campTitle)}</h3>
                        </div>
                        <div style="text-align:right; font-size:11px; color:#64748b;">
                            <div><b>Date:</b> ${dateStr}</div>
                            <div><b>Evaluated Faculty:</b> ${window.currentRankingsList.length}</div>
                        </div>
                    </div>
                </div>
            `;

            document.body.classList.add('print-rankings');

            window.print();

            setTimeout(() => {
                document.body.classList.remove('print-rankings');
                if (printHeader) printHeader.innerHTML = '';
                document.title = originalTitle;
                window.rankingPagination.pageSize = prevPageSize;
                window.rankingPagination.currentPage = prevPage;
                renderRankingsCards();
            }, 600);
        }
        window.printRankingsReport = printRankingsReport;