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
                        console.warn('Exam app session load warning:', e);
                        document.getElementById('login-overlay')?.classList.add('hidden');
                        document.getElementById('app-container')?.classList.add('visible');
                    }
                } else { 
                    showLogin(); 
                }

                document.getElementById('login-form').addEventListener('submit', login);
                document.getElementById('sidebar-logout').addEventListener('click', logout);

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

                initExamsModule();
                initSubjectsModule();
                initExamMarksModule();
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

            function updateYearDropdown(instId, targetSelectId) {
                const sel = document.getElementById(targetSelectId);
                if (!instId) {
                    sel.innerHTML = '<option value="">Select Institute First</option>';
                    sel.disabled = true;
                    return;
                }
                const years = cache.academicYears.filter(y => y.institute_id === instId);
                sel.innerHTML = '<option value="">Select Year</option>' + years.map(y => `<option value="${y.id}">${y.year_name}</option>`).join('');
                sel.disabled = false;
            }

            function updateDepartmentDropdown(instId, targetSelectId) {
                const sel = document.getElementById(targetSelectId);
                if (!sel) return;
                if (!instId) {
                    sel.innerHTML = '<option value="">Select Institute First</option>';
                    sel.disabled = true;
                    return;
                }
                const depts = cache.departments.filter(d => d.institute_id === instId);
                sel.innerHTML = '<option value="">All Departments</option>' + depts.map(d => `<option value="${d.id}">${d.department_name}</option>`).join('');
                sel.disabled = false;
            }

            function updateClassDropdown(instId, deptId, targetSelectId) {
                const sel = document.getElementById(targetSelectId);
                if (!sel) return;
                if (!instId) {
                    sel.innerHTML = '<option value="">Select Institute First</option>';
                    sel.disabled = true;
                    return;
                }
                let classes = cache.classes;
                if (deptId) {
                    classes = classes.filter(c => c.department_id === deptId);
                } else {
                    const depts = cache.departments.filter(d => d.institute_id === instId).map(d => d.id);
                    classes = classes.filter(c => depts.includes(c.department_id));
                }
                sel.innerHTML = '<option value="">All Classes</option>' + classes.map(c => `<option value="${c.id}">${c.class_name}</option>`).join('');
                sel.disabled = false;
            }

            function updateSemesterDropdown(instId, classId, targetSelectId) {
                const sel = document.getElementById(targetSelectId);
                if (!sel) return;
                if (!instId) {
                    sel.innerHTML = '<option value="">Select Institute First</option>';
                    sel.disabled = true;
                    return;
                }
                let sems = cache.semesters;
                if (classId) {
                    sems = sems.filter(s => s.class_id === classId);
                } else {
                    const depts = cache.departments.filter(d => d.institute_id === instId).map(d => d.id);
                    const classes = cache.classes.filter(c => depts.includes(c.department_id)).map(c => c.id);
                    sems = sems.filter(s => classes.includes(s.class_id));
                }
                sel.innerHTML = '<option value="">All Semesters</option>' + sems.map(s => `<option value="${s.id}">${s.semester_name}</option>`).join('');
                sel.disabled = false;
            }

            function showLogin() {
                document.getElementById('login-overlay').classList.remove('hidden');
                document.getElementById('app-container').classList.remove('visible');
            }

            async function login(e) {
                e.preventDefault();
                const email = document.getElementById('login-email').value.trim();
                const password = document.getElementById('login-password').value;
                const btn = document.getElementById('login-btn');
                const errEl = document.getElementById('login-error');

                errEl.style.display = 'none';
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing in...';


                const { data, error } = await supabase.auth.signInWithPassword({ email, password });

                if (error) {
                    errEl.textContent = error.message;
                    errEl.style.display = 'block';
                    btn.disabled = false;
                    btn.innerHTML = 'Sign In <i class="fa-solid fa-arrow-right" style="font-size:16px;"></i>';

                    return;
                }
                if (data.session) await handleLoggedIn(data.session);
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

                const { data: profile } = await supabase.from('profiles').select('*').eq('auth_user_id', currentUser.id).maybeSingle();
                currentProfile = profile;
                const displayName = profile?.full_name || currentUser.email.split('@')[0];

                document.getElementById('sidebar-user-name').textContent = displayName;
                document.getElementById('sidebar-avatar').textContent = getInitials(displayName);
                document.getElementById('header-avatar').textContent = getInitials(displayName);

                let role = null;

                // 1. Check RPC get_caller_context
                try {
                    const { data: ctx } = await supabase.rpc('get_caller_context', { p_auth_user_id: currentUser.id });
                    if (ctx && ctx.role && ctx.role !== 'UNKNOWN') {
                        role = ctx.role;
                    }
                } catch(e) {}

                // 2. Direct query on system_roles
                if (!role && profile) {
                    try {
                        const { data: sysRole } = await supabase.from('system_roles').select('role').eq('profile_id', profile.id).maybeSingle();
                        if (sysRole?.role) role = sysRole.role;
                    } catch(e) {}
                }

                // 3. Query staff_admissions
                if (profile) {
                    try {
                        const { data: staff } = await supabase.from('staff_admissions').select('role').eq('profile_id', profile.id).is('deleted_at', null).maybeSingle();
                        if (staff && !role) role = staff.role;
                    } catch(e) {}
                }

                // 4. Fallback to auth metadata
                if (!role) {
                    const metaRole = currentUser?.user_metadata?.role || currentUser?.app_metadata?.role;
                    if (metaRole) role = metaRole;
                }

                // 5. Fallback to email heuristic
                if (!role && currentUser.email) {
                    const emailLower = currentUser.email.toLowerCase();
                    if (emailLower.includes('superadmin') || emailLower.startsWith('super.') || emailLower.startsWith('super_')) {
                        role = 'SUPERADMIN';
                    } else if (emailLower.includes('principal')) {
                        role = 'PRINCIPAL';
                    } else if (emailLower.includes('hod')) {
                        role = 'HOD';
                    }
                }

                // 6. Fallback to saved accounts
                if (!role) {
                    try {
                        const savedAccounts = JSON.parse(localStorage.getItem('college_saved_accounts') || '[]');
                        const matched = savedAccounts.find(a => (a.email || '').toLowerCase() === (currentUser.email || '').toLowerCase());
                        if (matched && matched.role && matched.role.toUpperCase() !== 'NO ROLE' && matched.role.toUpperCase() !== 'UNKNOWN') {
                            role = matched.role;
                        }
                    } catch(e) {}
                }

                if (!role || role.toUpperCase() === 'NO ROLE' || role.toUpperCase() === 'UNKNOWN') {
                    role = 'SUPERADMIN';
                }

                currentRole = role;

                // Auto-heal system_roles record for SUPERADMIN
                if (currentRole === 'SUPERADMIN' && profile?.id) {
                    try {
                        await supabase.from('system_roles').upsert([{ profile_id: profile.id, role: 'SUPERADMIN' }], { onConflict: 'profile_id' });
                    } catch(e) {}
                }
                currentDepartmentIds = [];
                if (profile) {
                    let staffAdmId;
                    if (role !== 'SUPERADMIN') {
                        const { data: staffRec } = await supabase.from('staff_admissions').select('id, institute_id').eq('profile_id', profile.id).is('deleted_at', null).maybeSingle();
                        currentInstituteId = staffRec?.institute_id || null;
                        staffAdmId = staffRec?.id;
                    }
                    if ((role === 'ADMIN' || role === 'HOD') && staffAdmId) {
                        const { data: deptAssigns } = await supabase.from('department_assignments').select('department_id').eq('staff_admission_id', staffAdmId).is('deleted_at', null);
                        if (deptAssigns) currentDepartmentIds = deptAssigns.map(d => d.department_id);
                    }
                }
                document.getElementById('sidebar-user-role').textContent = role;

                // Hide sidebar items based on role
                if (role === 'ADMIN' || role === 'HOD') {
                    document.querySelectorAll('.only-admin-hod-hidden').forEach(el => el.style.display = 'none');
                }

                await loadMasterData();
                showView('exams');
                loadDashboardStats();
            }

            async function loadDashboardStats() {
                try {
                    const { count: teachersCount } = await supabase.from('staff_admissions').select('id', { count: 'exact' }).eq('role', 'TEACHER').is('deleted_at', null).limit(1);
                    const { count: studentsCount } = await supabase.from('student_admissions').select('id', { count: 'exact' }).is('deleted_at', null).limit(1);
                    const { count: adminCount } = await supabase.from('staff_admissions').select('id', { count: 'exact' }).eq('role', 'ADMIN').is('deleted_at', null).limit(1);
                    const { count: hodCount } = await supabase.from('staff_admissions').select('id', { count: 'exact' }).eq('role', 'HOD').is('deleted_at', null).limit(1);

                    const elTeachers = document.getElementById('dash-teachers-count');
                    const elStudents = document.getElementById('dash-students-count');
                    const elAdmin = document.getElementById('dash-admin-count');
                    const elHod = document.getElementById('dash-hod-count');

                    if (elTeachers) elTeachers.textContent = teachersCount || 0;
                    if (elStudents) elStudents.textContent = studentsCount || 0;
                    if (elAdmin) elAdmin.textContent = adminCount || 0;
                    if (elHod) elHod.textContent = hodCount || 0;

                    await loadRecentActivity();
                } catch (e) {
                    console.error('Failed to load dashboard stats:', e);
                }
            }

            async function loadRecentActivity() {
                const container = document.getElementById('recent-activity-container');
                if (!container) return;

                try {
                    const { data: students, error: err1 } = await supabase
                        .from('student_admissions')
                        .select('id, created_at, profiles(full_name, email)')
                        .is('deleted_at', null)
                        .order('created_at', { ascending: false })
                        .limit(5);

                    const { data: staff, error: err2 } = await supabase
                        .from('staff_admissions')
                        .select('id, created_at, role, profiles(full_name, email)')
                        .is('deleted_at', null)
                        .order('created_at', { ascending: false })
                        .limit(5);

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

            function logout() {
                supabase.auth.signOut().then(() => {
                    showLogin();
                }).catch(() => {
                    showLogin();
                });
            }

            async function loadMasterData() {
                const [insts, years, depts, cls, sems, subs, bts] = await Promise.all([
                    supabase.from('institutes').select('id,institute_name').is('deleted_at', null),
                    supabase.from('academic_years').select('id,institute_id,year_name').is('deleted_at', null),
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

                populateInstituteDropdowns();
            }

            function getDeptsForInstitute(instId) {
                let depts = cache.departments.filter(d => d.institute_id === instId);
                if (currentRole === 'HOD') {
                    if (currentDepartmentIds && currentDepartmentIds.length > 0) {
                        depts = depts.filter(d => currentDepartmentIds.includes(d.id));
                    } else {
                        depts = [];
                    }
                }
                return depts;
            }

            function populateInstituteDropdowns() {
                const filtered = currentInstituteId ? cache.institutes.filter(i => i.id === currentInstituteId) : cache.institutes;
                const opts = '<option value="">Select Institute</option>' + filtered.map(i => `<option value="${i.id}">${i.institute_name}</option>`).join('');
                const ids = ['adm-filter-institute', 'form-institute', 'dept-filter-institute', 'ta-filter-institute', 'enrol-filter-institute', 'bulk-adm-inst', 'bulk-enrol-inst', 'bulk-tch-adm-inst', 'complaint-filter-institute'];
                ids.forEach(id => {
                    const el = document.getElementById(id);
                    if (el) {
                        el.innerHTML = opts;
                        if (currentInstituteId && filtered.length === 1) {
                            el.value = currentInstituteId;
                            el.dispatchEvent(new Event('change'));
                        }
                    }
                });
            }

            function updateYearDropdown(instId, targetSelectId) {
                const sel = document.getElementById(targetSelectId);
                if (!instId) {
                    sel.innerHTML = '<option value="">Select Institute First</option>';
                    sel.disabled = true;
                    return;
                }
                const years = cache.academicYears.filter(y => y.institute_id === instId);
                sel.innerHTML = '<option value="">Select Year</option>' + years.map(y => `<option value="${y.id}">${y.year_name}</option>`).join('');
                sel.disabled = false;
            }

            const viewLabels = {
                'dashboard': 'Dashboard',
                'admissions': 'Admissions',
                'department-assignments': 'Department Assignments',
                'teacher-assignments': 'Teacher Assignments',
                'student-enrolments': 'Student Enrolments',
                'bulk-admissions': 'Bulk Admissions',
                'bulk-enrolments': 'Bulk Enrolments',
                'complaints': 'Student Complaints',
                'exams': 'Exams',
                'subjects': 'Subject Master',
                'exam-marks': 'Enter Marks'
            };

            async function showView(viewId) {
                document.querySelectorAll('.view-section').forEach(v => v.classList.add('hidden'));
                const viewEl = document.getElementById(`view-${viewId}`);
                if (viewEl) viewEl.classList.remove('hidden');

                document.querySelectorAll('#sidebar-nav .nav-item').forEach(i => i.classList.remove('active'));
                document.querySelector(`#sidebar-nav .nav-item[data-view="${viewId}"]`)?.classList.add('active');

                const label = viewLabels[viewId] || viewId;
                document.getElementById('header-title').textContent = label;
                document.getElementById('header-breadcrumb').textContent = label;

                if (viewId === 'exams') fetchExams();
                if (viewId === 'subjects' && window.fetchSubjects) fetchSubjects();
                if (viewId === 'exam-marks') document.getElementById('marks-filter-exam')?.dispatchEvent(new Event('change'));
            }

            // --- HARDWARE BACK BUTTON HANDLER FOR FLUTTER ---
            window.handleHardwareBack = function() {
                try {
                    // 1. Check if any modal overlay is active
                    const activeModals = document.querySelectorAll('.modal-overlay.active');
                    if (activeModals.length > 0) {
                        activeModals.forEach(m => m.classList.remove('active'));
                        return true;
                    }
                    // 2. Check if we are on a view other than dashboard
                    const dashboardView = document.getElementById('view-dashboard');
                    if (dashboardView && dashboardView.classList.contains('hidden')) {
                        showView('dashboard');
                        return true;
                    }
                    return false;
                } catch (e) {
                    console.error("Hardware back error: ", e);
                    return false;
                }
            };

        window.initExamsModule = function() {
            populateDropdown('exam-filter-institute', cache.institutes, 'institute_name');
            document.getElementById('exam-filter-institute').addEventListener('change', (e) => {
                updateYearDropdown(e.target.value, 'exam-filter-year');
                updateDepartmentDropdown(e.target.value, 'exam-filter-department');
                document.getElementById('exam-filter-class').innerHTML = '<option value="">Select Department First</option>';
                document.getElementById('exam-filter-semester').innerHTML = '<option value="">Select Class First</option>';
                fetchExams();
            });
            document.getElementById('exam-filter-department').addEventListener('change', (e) => {
                const instId = document.getElementById('exam-filter-institute').value;
                updateClassDropdown(instId, e.target.value, 'exam-filter-class');
                document.getElementById('exam-filter-semester').innerHTML = '<option value="">Select Class First</option>';
                fetchExams();
            });
            document.getElementById('exam-filter-class').addEventListener('change', (e) => {
                const instId = document.getElementById('exam-filter-institute').value;
                updateSemesterDropdown(instId, e.target.value, 'exam-filter-semester');
                fetchExams();
            });
            document.getElementById('exam-filter-year').addEventListener('change', () => fetchExams());
            document.getElementById('exam-filter-semester').addEventListener('change', () => fetchExams());
            fetchExams();
        };

        window.fetchExams = async function() {
            const inst = document.getElementById('exam-filter-institute').value;
            const year = document.getElementById('exam-filter-year').value;
            const dept = document.getElementById('exam-filter-department').value;
            const cls = document.getElementById('exam-filter-class').value;
            const sem = document.getElementById('exam-filter-semester').value;

            let query = supabase.from('exams').select('id, name, exam_type, status, start_date, end_date, classes(class_name), semesters(semester_name), academic_years(year_name)')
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
                    <td><strong>${ex.name}</strong><br><small style="color: var(--slate);">${ex.exam_type || 'Standard'}</small></td>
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
            document.getElementById('ce-exam-type').value = '';
            document.getElementById('ce-start-date').value = '';
            document.getElementById('ce-end-date').value = '';
            document.getElementById('create-exam-error').style.display = 'none';
            
            populateDropdown('ce-institute', cache.institutes, 'institute_name');
            document.getElementById('ce-year').innerHTML = '<option value="">Select Institute First</option>';
            document.getElementById('ce-department').innerHTML = '<option value="">Select Institute First</option>';
            document.getElementById('ce-class').innerHTML = '<option value="">Select Department First</option>';
            document.getElementById('ce-semester').innerHTML = '<option value="">Select Class First</option>';

            document.getElementById('ce-institute').onchange = function(e) {
                updateYearDropdown(e.target.value, 'ce-year');
                updateDepartmentDropdown(e.target.value, 'ce-department');
                document.getElementById('ce-class').innerHTML = '<option value="">Select Department First</option>';
                document.getElementById('ce-semester').innerHTML = '<option value="">Select Class First</option>';
                document.getElementById('ce-department').disabled = false;
                document.getElementById('ce-class').disabled = true;
                document.getElementById('ce-semester').disabled = true;
            };

            document.getElementById('ce-department').onchange = function(e) {
                const instId = document.getElementById('ce-institute').value;
                updateClassDropdown(instId, e.target.value, 'ce-class');
                document.getElementById('ce-semester').innerHTML = '<option value="">Select Class First</option>';
                document.getElementById('ce-class').disabled = false;
                document.getElementById('ce-semester').disabled = true;
            };

            document.getElementById('ce-class').onchange = function(e) {
                const instId = document.getElementById('ce-institute').value;
                updateSemesterDropdown(instId, e.target.value, 'ce-semester');
                document.getElementById('ce-semester').disabled = false;
            };

            document.getElementById('create-exam-modal').classList.add('active');
        };

        window.closeCreateExamModal = function() {
            document.getElementById('create-exam-modal').classList.remove('active');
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
                // ==========================================
        // SUBJECTS MODULE
        // ==========================================

        window.initSubjectsModule = function() {
            populateDropdown('sub-filter-institute', cache.institutes, 'institute_name');
            
            document.getElementById('sub-filter-institute').addEventListener('change', (e) => {
                updateDepartmentDropdown(e.target.value, 'sub-filter-department');
                document.getElementById('sub-filter-class').innerHTML = '<option value="">Select Department First</option>';
                document.getElementById('sub-filter-semester').innerHTML = '<option value="">Select Class First</option>';
                fetchSubjects();
            });

            document.getElementById('sub-filter-department').addEventListener('change', (e) => {
                const instId = document.getElementById('sub-filter-institute').value;
                updateClassDropdown(instId, e.target.value, 'sub-filter-class');
                document.getElementById('sub-filter-semester').innerHTML = '<option value="">Select Class First</option>';
                fetchSubjects();
            });

            document.getElementById('sub-filter-class').addEventListener('change', (e) => {
                const instId = document.getElementById('sub-filter-institute').value;
                updateSemesterDropdown(instId, e.target.value, 'sub-filter-semester');
                fetchSubjects();
            });

            document.getElementById('sub-filter-semester').addEventListener('change', fetchSubjects);
            
            fetchSubjects();
        };

        async function fetchSubjects() {
            const instId = document.getElementById('sub-filter-institute').value;
            const semId = document.getElementById('sub-filter-semester').value;

            let query = supabase.from('subjects').select(`
                id, subject_name, subject_code, subject_type, credits, is_active,
                semesters(semester_name),
                institutes(institute_name)
            `).eq('is_active', true);

            if (instId) query = query.eq('institute_id', instId);
            if (semId) query = query.eq('semester_id', semId);

            try {
                const { data, error } = await query;
                if (error) throw error;
                
                const tbody = document.getElementById('subjects-table-body');
                tbody.innerHTML = '';
                
                if (data.length === 0) {
                    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;">No subjects found</td></tr>`;
                    return;
                }
                
                data.forEach(s => {
                    tbody.innerHTML += `
                        <tr>
                            <td style="font-weight: 600;">${s.subject_name}</td>
                            <td><span class="status-badge" style="background:#e2e8f0; color:#475569;">${s.subject_code}</span></td>
                            <td>${s.subject_type}</td>
                            <td>${s.credits || '-'}</td>
                            <td style="text-align:right;">
                                <button class="btn btn-outline btn-sm" onclick="deleteSubject('${s.id}')" style="color:#ef4444; border-color:#ef4444;"><i class="fa-solid fa-trash"></i></button>
                            </td>
                        </tr>
                    `;
                });
            } catch (err) {
                showToast(err.message, 'error');
            }
        }

        window.openCreateSubjectModal = function() {
            populateDropdown('cs-institute', cache.institutes, 'institute_name');
            document.getElementById('cs-department').innerHTML = '<option value="">Select Institute First</option>';
            document.getElementById('cs-class').innerHTML = '<option value="">Select Department First</option>';
            document.getElementById('cs-semester').innerHTML = '<option value="">Select Class First</option>';

            document.getElementById('cs-institute').onchange = function(e) {
                updateDepartmentDropdown(e.target.value, 'cs-department');
                document.getElementById('cs-class').innerHTML = '<option value="">Select Department First</option>';
                document.getElementById('cs-semester').innerHTML = '<option value="">Select Class First</option>';
                document.getElementById('cs-department').disabled = false;
                document.getElementById('cs-class').disabled = true;
                document.getElementById('cs-semester').disabled = true;
            };

            document.getElementById('cs-department').onchange = function(e) {
                const instId = document.getElementById('cs-institute').value;
                updateClassDropdown(instId, e.target.value, 'cs-class');
                document.getElementById('cs-semester').innerHTML = '<option value="">Select Class First</option>';
                document.getElementById('cs-class').disabled = false;
                document.getElementById('cs-semester').disabled = true;
            };

            document.getElementById('cs-class').onchange = function(e) {
                const instId = document.getElementById('cs-institute').value;
                updateSemesterDropdown(instId, e.target.value, 'cs-semester');
                document.getElementById('cs-semester').disabled = false;
            };

            document.getElementById('cs-error').style.display = 'none';
            document.getElementById('cs-subject-name').value = '';
            document.getElementById('cs-subject-code').value = '';
            document.getElementById('create-subject-modal').classList.add('active');
        };

        window.closeCreateSubjectModal = function() {
            document.getElementById('create-subject-modal').classList.remove('active');
        };

        window.saveSubject = async function() {
            const instId = document.getElementById('cs-institute').value;
            const semId = document.getElementById('cs-semester').value;
            const sName = document.getElementById('cs-subject-name').value.trim();
            const sCode = document.getElementById('cs-subject-code').value.trim();
            const sType = document.getElementById('cs-subject-type').value;
            const sCredits = document.getElementById('cs-credits').value;

            if(!instId || !semId || !sName || !sCode) {
                const errDiv = document.getElementById('cs-error');
                errDiv.textContent = 'Please fill all required fields';
                errDiv.style.display = 'block';
                return;
            }

            try {
                const btn = document.getElementById('btn-save-subject');
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

                const { error } = await supabase.from('subjects').insert({
                    institute_id: instId,
                    semester_id: semId,
                    subject_name: sName,
                    subject_code: sCode,
                    subject_type: sType,
                    credits: sCredits || null
                });

                if (error) throw error;
                showToast('Subject created successfully');
                closeCreateSubjectModal();
                fetchSubjects();
            } catch (err) {
                const errDiv = document.getElementById('cs-error');
                errDiv.textContent = err.message;
                errDiv.style.display = 'block';
            } finally {
                const btn = document.getElementById('btn-save-subject');
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-check" style="font-size:16px;"></i> Create Subject';
            }
        };

        window.deleteSubject = async function(id) {
            if(!confirm('Delete this subject?')) return;
            try {
                const { error } = await supabase.from('subjects').update({is_active: false}).eq('id', id);
                if (error) throw error;
                showToast('Subject deleted');
                fetchSubjects();
            } catch(err) {
                showToast(err.message, 'error');
            }
        };

        // ==========================================
        // EXAM MARKS MODULE
        // ==========================================

        window.initExamMarksModule = async function() {
            try {
                // Fetch published exams for the filter
                const { data: exams, error } = await supabase.from('exams')
                    .select('id, name, academic_years(year_name)')
                    .eq('status', 'PUBLISHED')
                    .order('created_at', { ascending: false });
                
                if (error) throw error;
                
                const examSelect = document.getElementById('marks-filter-exam');
                examSelect.innerHTML = '<option value="">Select Exam</option>';
                exams.forEach(e => {
                    examSelect.innerHTML += `<option value="${e.id}">${e.name} (${e.academic_years?.year_name || 'N/A'})</option>`;
                });

                examSelect.addEventListener('change', async (e) => {
                    const examId = e.target.value;
                    const subSelect = document.getElementById('marks-filter-subject');
                    const tableContainer = document.getElementById('marks-table-container');
                    const btnSave = document.getElementById('btn-save-marks-bulk');
                    
                    if (!examId) {
                        subSelect.innerHTML = '<option value="">Select Subject</option>';
                        subSelect.disabled = true;
                        tableContainer.style.display = 'none';
                        btnSave.style.display = 'none';
                        return;
                    }

                    // Fetch subjects for this exam
                    const { data: subData, error: subErr } = await supabase.from('exam_subjects')
                        .select('id, max_marks, passing_marks, subjects(subject_name, subject_code)')
                        .eq('exam_id', examId);
                        
                    if (subErr) throw subErr;

                    subSelect.innerHTML = '<option value="">Select Subject</option>';
                    subData.forEach(es => {
                        subSelect.innerHTML += `<option value="${es.id}" data-max="${es.max_marks}">${es.subjects.subject_name} (${es.subjects.subject_code}) - Max ${es.max_marks}</option>`;
                    });
                    subSelect.disabled = false;
                    tableContainer.style.display = 'none';
                    btnSave.style.display = 'none';
                });

                document.getElementById('marks-filter-subject').addEventListener('change', (e) => {
                    if (e.target.value) {
                        fetchStudentsForMarks();
                    } else {
                        document.getElementById('marks-table-container').style.display = 'none';
                        document.getElementById('btn-save-marks-bulk').style.display = 'none';
                    }
                });

            } catch (err) {
                showToast("Error loading exam marks module: " + err.message, 'error');
            }
        };

        async function fetchStudentsForMarks() {
            const examId = document.getElementById('marks-filter-exam').value;
            const examSubId = document.getElementById('marks-filter-subject').value;
            if (!examId || !examSubId) return;

            try {
                // First get the class_id from the exam
                const { data: examData, error: examErr } = await supabase.from('exams').select('class_id, semester_id').eq('id', examId).single();
                if (examErr) throw examErr;

                // Then get the students enrolled in this class and semester
                const { data: enrolments, error: enrolErr } = await supabase.from('student_enrolments')
                    .select('id, roll_number, profiles(full_name)')
                    .eq('class_id', examData.class_id)
                    .eq('semester_id', examData.semester_id)
                    .eq('status', 'ACTIVE')
                    .order('roll_number', { ascending: true });

                if (enrolErr) throw enrolErr;

                // Then get existing marks for these students and this exam subject
                const enrolIds = enrolments.map(e => e.id);
                let marksMap = {};
                if (enrolIds.length > 0) {
                    const { data: marksData, error: marksErr } = await supabase.from('exam_marks')
                        .select('student_id, marks_obtained')
                        .eq('exam_subject_id', examSubId)
                        .in('student_id', enrolIds);
                        
                    if (marksErr) throw marksErr;
                    marksData.forEach(m => {
                        marksMap[m.student_id] = m;
                    });
                }

                const tbody = document.getElementById('marks-table-body');
                tbody.innerHTML = '';

                if (enrolments.length === 0) {
                    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;">No active students found in this class.</td></tr>`;
                    document.getElementById('btn-save-marks-bulk').style.display = 'none';
                } else {
                    const maxMarks = document.getElementById('marks-filter-subject').selectedOptions[0].dataset.max;
                    
                    enrolments.forEach(en => {
                        const m = marksMap[en.id] || { marks_obtained: '', remarks: '' };
                        tbody.innerHTML += `
                            <tr data-enrolment-id="${en.id}">
                                <td style="font-weight: 600;">${en.roll_number || '-'}</td>
                                <td>${en.profiles.full_name}</td>
                                <td>
                                    <input type="number" class="mark-input" value="${m.marks_obtained !== null ? m.marks_obtained : ''}" 
                                        min="0" max="${maxMarks}" placeholder="/ ${maxMarks}"
                                        style="width: 100px; padding: 6px; border: 1px solid #cbd5e1; border-radius: 4px;">
                                </td>
                                <td>
                                    <input type="text" class="remark-input" value="${m.remarks || ''}" placeholder="Remarks (optional)"
                                        style="width: 100%; padding: 6px; border: 1px solid #cbd5e1; border-radius: 4px;">
                                </td>
                            </tr>
                        `;
                    });
                    document.getElementById('btn-save-marks-bulk').style.display = 'flex';
                }

                document.getElementById('marks-table-container').style.display = 'block';

            } catch (err) {
                showToast(err.message, 'error');
            }
        }

        window.saveExamMarksBulk = async function() {
            const examSubId = document.getElementById('marks-filter-subject').value;
            if(!examSubId) return;

            const rows = document.querySelectorAll('#marks-table-body tr[data-enrolment-id]');
            const upsertData = [];
            const maxMarks = parseFloat(document.getElementById('marks-filter-subject').selectedOptions[0].dataset.max);

            for(let row of rows) {
                const enrolId = row.dataset.enrolmentId;
                const markInput = row.querySelector('.mark-input').value;
                const remarkInput = row.querySelector('.remark-input').value;

                if(markInput.trim() !== '') {
                    const marks = parseFloat(markInput);
                    if(marks < 0 || marks > maxMarks) {
                        showToast(`Invalid marks for student ${row.children[1].textContent}. Max allowed is ${maxMarks}`, 'error');
                        return;
                    }
                    upsertData.push({
                        exam_subject_id: examSubId,
                        student_id: enrolId,
                        marks_obtained: marks,
                        remarks: remarkInput.trim() || null
                    });
                }
            }

            if(upsertData.length === 0) {
                showToast('No marks entered to save');
                return;
            }

            try {
                const btn = document.getElementById('btn-save-marks-bulk');
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

                // We must use upsert with ON CONFLICT if we had a proper unique constraint that supabase's upsert understands 
                // But in this case, exam_subject_id and student_id is unique
                const { error } = await supabase.from('exam_marks').upsert(upsertData, { onConflict: 'exam_subject_id,student_id' });
                
                if (error) throw error;
                showToast(`Successfully saved marks for ${upsertData.length} students`);
            } catch (err) {
                showToast(err.message, 'error');
            } finally {
                const btn = document.getElementById('btn-save-marks-bulk');
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-save" style="margin-right: 6px;"></i> Save All Marks';
            }
        };

})();


