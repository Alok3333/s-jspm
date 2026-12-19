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
                storage: window.localStorage,
                autoRefreshToken: true,
                persistSession: true,
            }
        });
        // Expose on window so the home dashboard script can use it
        window.supabaseClient = supabaseClient;

        function formatSemBadge(s) {
            if (!s || s === 'N/A') return 'N/A';
            return String(s).trim();
        }
        window.formatSemBadge = formatSemBadge;

        function toggleGridModal(id) {
            const el = document.getElementById(id);
            if (!el) return;
            const isHidden = window.getComputedStyle(el).display === 'none' || el.style.display === 'none';
            el.style.display = isHidden ? 'flex' : 'none';
            if (isHidden) {
                document.body.style.overflow = 'hidden';
            } else {
                document.body.style.overflow = '';
            }
            if (window.lucide && window.lucide.createIcons) {
                window.lucide.createIcons();
            }
        }
        window.toggleGridModal = toggleGridModal;

        const loginScreen = document.getElementById('login-screen');
        const dashboardScreen = document.getElementById('dashboard-screen');
        const bottomNav = document.getElementById('bottom-nav');
        const syllabusHub = document.getElementById('syllabus-hub');
        const syllabusMarkView = document.getElementById('syllabus-mark-view');
        const syllabusTrackView = document.getElementById('syllabus-track-view');
        const noticeHub = document.getElementById('notice-hub');
        const profileHub = document.getElementById('profile-hub');
        const notesHub = document.getElementById('notes-hub');

        let currentSession = null;
        let sessionProfileId = null;
        // Also track on window for the home dashboard
        window.sessionProfileId = null;
        let sessionInstituteId = null;

        // Bandwidth & Egress Optimization: Constrain oversized Supabase Storage avatar downloads
        window.getOptimizedImageUrl = function(url, width = 120, height = 120, quality = 80) {
            if (!url || typeof url !== 'string') return url || '';
            if (url.includes('supabase.co/storage/v1/object/public/')) {
                const joinChar = url.includes('?') ? '&' : '?';
                return `${url}${joinChar}width=${width}&height=${height}&resize=cover&quality=${quality}`;
            }
            return url;
        };

        async function handleChangePassword() {
            const nw = document.getElementById('cp-new').value;
            const cf = document.getElementById('cp-confirm').value;
            if(!nw || !cf) return showToast('Please fill all password fields', 'error');
            if(nw !== cf) return showToast('Passwords do not match', 'error');
            if(nw.length < 6) return showToast('Password must be at least 6 characters', 'error');

            const btn = document.getElementById('cp-btn');
            btn.disabled = true; btn.innerHTML = 'Updating...';

            try {
                const { data, error } = await supabaseClient.auth.updateUser({ password: nw });
                if(error) throw error;
                showToast('Password updated successfully', 'success');
                document.getElementById('cp-new').value = '';
                document.getElementById('cp-confirm').value = '';
            } catch(e) {
                showToast(e.message, 'error');
            } finally {
                btn.disabled = false; btn.innerHTML = 'Update Password';
            }
        }

        document.addEventListener('DOMContentLoaded', () => {
            const dateObj = new Date();
            const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
            const curDate = document.getElementById('current-date');
            if (curDate) curDate.innerText = dateObj.toLocaleDateString('en-GB', options);

            // Initialize base history state
            history.replaceState({ id: 'dashboard' }, '', '');
        });

        // --- HISTORY MANAGEMENT ---
        let skipHistory = false;

        window.addEventListener('popstate', (e) => {
            const vidOverlay = document.getElementById('virtualIdOverlay');
            if (vidOverlay && vidOverlay.style.display !== 'none' && vidOverlay.style.display !== '') {
                vidOverlay.style.display = 'none';
                document.body.style.overflow = '';
                if (typeof tvidClockInterval !== 'undefined' && tvidClockInterval) {
                    clearInterval(tvidClockInterval);
                    tvidClockInterval = null;
                }
                return;
            }

            if (e.state && e.state.id) {
                skipHistory = true;
                const id = e.state.id;

                if (id === 'dashboard') {
                    closeAllHubs();
                    if (window.currentMainTab === 'hub') {
                        if (typeof openHubTab === 'function') openHubTab();
                    } else {
                        if (typeof openHomeTab === 'function') openHomeTab();
                    }
                } else if (id === 'attendance-hub') {
                    if (document.getElementById('attendance-marking-view') && document.getElementById('attendance-marking-view').style.display === 'block') {
                        goHome();
                    } else {
                        openAttendanceHub();
                    }
                } else if (id === 'syllabus-hub') {
                    openSyllabusHub();
                } else if (id === 'notes-hub') {
                    openNotesHub();
                } else if (id === 'feedback-hub') {
                    if (document.getElementById('fb-detail-view') && document.getElementById('fb-detail-view').style.display === 'block') {
                        closeFeedbackDetail();
                    } else {
                        openFeedbackHub();
                    }
                } else if (id === 'notice-hub') {
                    openNoticeHub();
                } else if (id === 'report-hub') {
                    openReportHub();
                } else if (id === 'profile-hub') {
                    openProfileHub();
                } else if (id === 'sender-hub') {
                    openSenderHub();
                } else if (id === 'history-hub') {
                    openHistoryHub();
                } else if (id === 'points-hub') {
                    if (typeof openPointsHub === 'function') openPointsHub();
                }
                skipHistory = false;
            }
        });

        function pushAppHistory(id) {
            if (skipHistory) return;
            if (history.state && history.state.id === id) return;
            history.pushState({ id: id }, '', '');
        }

        function replaceAppHistory(id) {
            if (skipHistory) return;
            history.replaceState({ id: id }, '', '');
        }

        function smartPush(id) {
            if (skipHistory) return;
            if (history.state && history.state.id === id) return;
            history.pushState({ id: id }, '', '');
        }

        function uiGoBack() {
            window.handleHardwareBack();
        }

        // --- HARDWARE BACK BUTTON HANDLER FOR FLUTTER ---
        window.handleHardwareBack = function () {
            try {
                // If Virtual ID overlay is open, close it cleanly
                const vidOverlay = document.getElementById('virtualIdOverlay');
                if (vidOverlay && vidOverlay.style.display !== 'none' && vidOverlay.style.display !== '') {
                    if (typeof window.closeVirtualId === 'function') {
                        window.closeVirtualId();
                    } else {
                        vidOverlay.style.display = 'none';
                        document.body.style.overflow = '';
                    }
                    return true;
                }

                // If Delete Attendance confirmation modal is open, close it
                const delModal = document.getElementById('delete-attendance-modal');
                if (delModal && delModal.style.display !== 'none' && delModal.style.display !== '') {
                    if (typeof window.closeDeleteAttendanceModal === 'function') {
                        window.closeDeleteAttendanceModal();
                    } else {
                        delModal.style.display = 'none';
                    }
                    return true;
                }

                if (typeof window.pendingAssignSaves !== 'undefined' && Object.keys(window.pendingAssignSaves).length > 0) {
                    showUnsavedModal(() => uiGoBack());
                    return true;
                }

                // If we are in the marking view (page 2 of attendance), go back to attendance home (page 1)
                const markingView = document.getElementById('attendance-marking-view');
                if (markingView && markingView.style.display === 'block') {
                    markingView.style.display = 'none';
                    document.getElementById('attendance-home-view').style.display = 'block';
                    return true;
                }

                // If we are in Feedback Detail view
                const fbDetail = document.getElementById('fb-detail-view');
                if (fbDetail && fbDetail.style.display === 'block') {
                    if (typeof closeFeedbackDetail === 'function') closeFeedbackDetail();
                    return true;
                }

                // Check if any hub is open. If so, close it and go to dashboard
                const attHub = document.getElementById('attendance-hub');
                const sylHub = document.getElementById('syllabus-hub');
                const pfHub = document.getElementById('profile-hub');
                const noticeHub = document.getElementById('notice-hub');
                const notesHub = document.getElementById('notes-hub');
                const feedbackHub = document.getElementById('feedback-hub');
                const senderHub = document.getElementById('sender-hub');
                const historyHub = document.getElementById('history-hub');
                const reportHub = document.getElementById('report-hub');
                const connectorHub = document.getElementById('connector-hub');
                const complaintHub = document.getElementById('complaint-hub');
                const applicationHub = document.getElementById('application-hub');
                const assignHub = document.getElementById('assignments-hub');
                const videosHub = document.getElementById('videos-hub');
                const examsHub = document.getElementById('exams-hub');
                const pointsHub = document.getElementById('points-hub');

                if (
                    (attHub && attHub.style.display === 'block') ||
                    (sylHub && sylHub.style.display === 'block') ||
                    (pfHub && pfHub.style.display === 'block') ||
                    (noticeHub && noticeHub.style.display === 'block') ||
                    (notesHub && notesHub.style.display === 'block') ||
                    (feedbackHub && feedbackHub.style.display === 'block') ||
                    (senderHub && senderHub.style.display === 'block') ||
                    (historyHub && historyHub.style.display === 'block') ||
                    (reportHub && reportHub.style.display === 'block') ||
                    (connectorHub && connectorHub.style.display === 'block') ||
                    (complaintHub && complaintHub.style.display === 'block') ||
                    (applicationHub && applicationHub.style.display === 'block') ||
                    (assignHub && assignHub.style.display === 'block') ||
                    (videosHub && videosHub.style.display === 'block') ||
                    (examsHub && examsHub.style.display === 'block') ||
                    (pointsHub && pointsHub.style.display === 'block')
                ) {
                    if (typeof closeAllHubs === 'function') {
                        closeAllHubs();
                        return true;
                    }
                }

                // Otherwise, we are on the dashboard, so let the app exit
                return false;
            } catch (e) {
                console.error("Hardware back error: ", e);
                return false;
            }
        };

        let _dataLoading = false;

        supabaseClient.auth.getSession().then(({ data: { session } }) => {
            console.log("getSession() returned session:", session ? "YES" : "NO");
            if (session) {
                if (!_dataLoading) { _dataLoading = true; showDashboard(session); }
            } else {
                console.log("Calling showLogin() from getSession() because session is null");
                showLogin();
            }
        });

        supabaseClient.auth.onAuthStateChange((event, session) => {
            console.log("onAuthStateChange fired. Event:", event);
            if (event === 'INITIAL_SESSION') {
                if (session) {
                    if (!_dataLoading) { _dataLoading = true; showDashboard(session); }
                } else {
                    console.log("Calling showLogin() from INITIAL_SESSION because session is null");
                    showLogin();
                }
            } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
                if (!_dataLoading) { _dataLoading = true; showDashboard(session); }
            } else if (event === 'SIGNED_OUT') {
                _dataLoading = false;
                if (window.isExplicitLogout) {
                    console.log("Calling showLogin() from onAuthStateChange because explicit SIGNED_OUT");
                    showLogin();
                }
            }
        });

        async function showDashboard(session) {
            currentSession = session;

            try {
                const profileCacheKey = 'teacher_boot_profile_' + session.user.id;
                let cachedBoot = null;
                try {
                    const raw = sessionStorage.getItem(profileCacheKey);
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (parsed && parsed.profile && (Date.now() - parsed.timestamp < 5 * 60 * 1000)) {
                            cachedBoot = parsed;
                        }
                    }
                } catch (e) {}

                // Get profile
                let profile = null;
                let ledgerSum = 0;
                let isAllowed = false;
                let uniqueDepts = [];

                if (cachedBoot) {
                    profile = cachedBoot.profile;
                    ledgerSum = cachedBoot.ledgerSum || 0;
                    isAllowed = cachedBoot.isAllowed;
                    uniqueDepts = cachedBoot.uniqueDepts || [];
                    sessionProfileId = profile.id;
                    window.sessionProfileId = profile.id;
                    sessionInstituteId = cachedBoot.sessionInstituteId || null;
                    window.sessionInstituteId = sessionInstituteId;
                    window.sessionInstituteName = cachedBoot.sessionInstituteName || "College Administration";
                } else {
                    const { data: prof1, error: err1 } = await supabaseClient
                        .from('profiles')
                        .select('id, full_name, email, phone, wallet_points')
                        .eq('auth_user_id', session.user.id)
                        .maybeSingle();

                    if (prof1) {
                        profile = prof1;
                    } else {
                        // Fallback 1: Query by id
                        const { data: prof2 } = await supabaseClient
                            .from('profiles')
                            .select('id, full_name, email, phone, wallet_points')
                            .eq('id', session.user.id)
                            .maybeSingle();
                        if (prof2) {
                            profile = prof2;
                        } else if (session.user.email) {
                            // Fallback 2: Query by email
                            const { data: prof3 } = await supabaseClient
                                .from('profiles')
                                .select('id, full_name, email, phone, wallet_points')
                                .eq('email', session.user.email)
                                .maybeSingle();
                            if (prof3) profile = prof3;
                        }
                    }
                }

                if (profile) {
                    sessionProfileId = profile.id;
                    window.sessionProfileId = profile.id;

                    if (!cachedBoot) {
                        // Safely probe authoritative ledger sum
                        try {
                            const ledgerRes = await supabaseClient
                                .from('teacher_points_ledger')
                                .select('points')
                                .eq('profile_id', profile.id)
                                .is('deleted_at', null);

                            if (ledgerRes && ledgerRes.data && ledgerRes.data.length > 0) {
                                ledgerSum = ledgerRes.data.reduce((acc, r) => acc + (r.points || 0), 0);
                            }
                        } catch (wErr) {
                            console.warn('ledger probe note:', wErr);
                        }
                    }

                    // Ledger sum is the single source of truth for points
                    let initialPts = ledgerSum > 0 ? ledgerSum : (profile.wallet_points || 0);

                    profile.wallet_points = initialPts || 0;
                    window.currentTeacherPoints = initialPts || 0;
                    if (typeof updateWalletDisplay === 'function') {
                        updateWalletDisplay(window.currentTeacherPoints);
                    } else {
                        document.querySelectorAll('.walN-val, #walN').forEach(function(el) {
                            el.textContent = (window.currentTeacherPoints || 0).toLocaleString();
                        });
                    }

                    // Sync database profiles table to match ledger total
                    if (!cachedBoot && ledgerSum > 0 && ledgerSum !== (profile.wallet_points || 0)) {
                        supabaseClient.from('profiles').update({ wallet_points: ledgerSum }).eq('id', profile.id).catch(() => {});
                    }

                    if (profile.full_name) {
                        const pfName1 = document.getElementById('profile-name');
                        if (pfName1) pfName1.innerText = profile.full_name;
                        
                        const pfNameHub = document.getElementById('prof-name');
                        if (pfNameHub) pfNameHub.innerText = profile.full_name;
                        
                        const pfAv = document.getElementById('prof-av');
                        if (pfAv) {
                            const initials = profile.full_name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
                            pfAv.textContent = initials || 'U';
                        }
                    }
                    if (profile.email) {
                        const pfEmail = document.getElementById('prof-email');
                        if (pfEmail) pfEmail.innerText = profile.email;
                    }
                    if (profile.phone) {
                        const pfPhone = document.getElementById('prof-phone');
                        if (pfPhone) pfPhone.innerText = profile.phone;
                    }

                    if (!cachedBoot) {
                        // 1. Check if superadmin
                        const { data: sysRole } = await supabaseClient.from('system_roles').select('role').eq('profile_id', profile.id).maybeSingle();
                        if (sysRole) {
                            isAllowed = true;
                        }

                        // 2. Load all teacher department assignments from BOTH teacher_assignments AND department_assignments
                        const deptMapObj = {};

                        // Source A: teacher_assignments
                        try {
                            const { data: assignments } = await supabaseClient
                                .from('teacher_assignments')
                                .select('institute_id, department_id, departments(id, department_name, department_code, is_active, deleted_at)')
                                .eq('profile_id', profile.id)
                                .is('deleted_at', null);

                            if (assignments && assignments.length > 0) {
                                isAllowed = true;
                                const assignedInst = assignments.find(a => a.institute_id)?.institute_id;
                                if (assignedInst) sessionInstituteId = assignedInst;
                                assignments.forEach(a => {
                                    const d = a.departments;
                                    const dId = a.department_id || (d && d.id);
                                    if (dId && (!d || (!d.deleted_at && d.is_active !== false))) {
                                        deptMapObj[dId] = {
                                            id: dId,
                                            name: (d && (d.department_name || d.department_code)) || 'Department',
                                            code: (d && d.department_code) || ''
                                        };
                                    }
                                });
                            }
                        } catch (tErr) {
                            console.warn('teacher_assignments fetch note:', tErr);
                        }

                        // Source B: staff_admissions -> department_assignments
                        try {
                            const { data: admissions } = await supabaseClient
                                .from('staff_admissions')
                                .select(`
                                    id,
                                    institute_id,
                                    role,
                                    department_assignments (
                                        department_id,
                                        deleted_at,
                                        departments (
                                            id,
                                            department_name,
                                            department_code,
                                            is_active,
                                            deleted_at
                                        )
                                    )
                                `)
                                .eq('profile_id', profile.id)
                                .is('deleted_at', null);

                            if (admissions && admissions.length > 0) {
                                isAllowed = true;
                                if (!sessionInstituteId) {
                                    const admittedInst = admissions.find(adm => adm.institute_id)?.institute_id;
                                    if (admittedInst) sessionInstituteId = admittedInst;
                                }
                                admissions.forEach(adm => {
                                    (adm.department_assignments || []).forEach(da => {
                                        if (da.deleted_at) return;
                                        const d = da.departments;
                                        const dId = da.department_id || (d && d.id);
                                        if (dId && (!d || (!d.deleted_at && d.is_active !== false))) {
                                            deptMapObj[dId] = {
                                                id: dId,
                                                name: (d && (d.department_name || d.department_code)) || 'Department',
                                                code: (d && d.department_code) || ''
                                            };
                                        }
                                    });
                                });
                            }
                        } catch (sErr) {
                            console.warn('staff_admissions fetch note:', sErr);
                        }

                        // Source C: Check profile role or teacher points ledger
                        if (!isAllowed) {
                            if (profile.role && ['TEACHER', 'FACULTY', 'HOD', 'STAFF', 'ADMIN'].includes(String(profile.role).toUpperCase())) {
                                isAllowed = true;
                            } else {
                                try {
                                    const { data: ledgerRow } = await supabaseClient
                                        .from('teacher_points_ledger')
                                        .select('id, institute_id, department_id')
                                        .eq('profile_id', profile.id)
                                        .limit(1)
                                        .maybeSingle();
                                    if (ledgerRow) {
                                        isAllowed = true;
                                        if (!sessionInstituteId && ledgerRow.institute_id) sessionInstituteId = ledgerRow.institute_id;
                                        if (!window.currentTeacherDepartmentId && ledgerRow.department_id) {
                                            window.currentTeacherDepartmentId = ledgerRow.department_id;
                                        }
                                    }
                                } catch (le) {}
                            }
                        }

                        // Check profile direct institute_id if available
                        if (!sessionInstituteId && profile.institute_id) {
                            sessionInstituteId = profile.institute_id;
                        }

                        // Fallback to primary institute if needed
                        if (!sessionInstituteId) {
                            try {
                                const { data: inst } = await supabaseClient.from('institutes').select('id').limit(1).maybeSingle();
                                if (inst) sessionInstituteId = inst.id;
                            } catch (ie) {}
                        }

                        uniqueDepts = Object.values(deptMapObj);

                        // If no explicit department found, fetch the institute's primary department
                        if (uniqueDepts.length === 0 && sessionInstituteId) {
                            try {
                                const { data: defaultDepts } = await supabaseClient
                                    .from('departments')
                                    .select('id, department_name, department_code')
                                    .eq('institute_id', sessionInstituteId)
                                    .is('deleted_at', null)
                                    .limit(1);
                                if (defaultDepts && defaultDepts.length > 0) {
                                    uniqueDepts.push({
                                        id: defaultDepts[0].id,
                                        name: defaultDepts[0].department_name,
                                        code: defaultDepts[0].department_code || ''
                                    });
                                }
                            } catch (de) {}
                        }
                    }

                    window.currentTeacherDepartments = uniqueDepts;
                    window.currentTeacherDepartmentIds = uniqueDepts.map(d => d.id);

                    const primaryDept = uniqueDepts[0];
                    window.currentTeacherDepartmentId = primaryDept ? primaryDept.id : null;
                    window.currentTeacherDepartmentName = primaryDept ? primaryDept.name : '';
                    if (!window.selectedLeaderboardDeptId && primaryDept) {
                        window.selectedLeaderboardDeptId = primaryDept.id;
                    }

                    if (uniqueDepts.length > 1) {
                        const deptNamesStr = uniqueDepts.map(d => d.code || d.name).join(', ');
                        document.getElementById('prof-dept').innerText = deptNamesStr;
                    } else if (primaryDept) {
                        document.getElementById('prof-dept').innerText = primaryDept.name + " Department";
                    } else {
                        document.getElementById('prof-dept').innerText = "Teacher";
                    }

                    if (isAllowed) {
                        window.sessionInstituteId = sessionInstituteId;
                        try {
                            if (sessionInstituteId) localStorage.setItem('cached_teacher_institute_id', sessionInstituteId);
                        } catch (e) {}

                        if (!cachedBoot) {
                            if (sessionInstituteId) {
                                const { data: instData } = await supabaseClient.from('institutes').select('institute_name').eq('id', sessionInstituteId).maybeSingle();
                                window.sessionInstituteName = instData ? instData.institute_name : "College Administration";
                            } else {
                                window.sessionInstituteName = "College Administration";
                            }

                            // Cache profile boot data in sessionStorage for 5 minutes (eliminates 8-10 network queries on reload)
                            try {
                                sessionStorage.setItem(profileCacheKey, JSON.stringify({
                                    profile: profile,
                                    ledgerSum: ledgerSum,
                                    isAllowed: isAllowed,
                                    sessionInstituteId: sessionInstituteId,
                                    sessionInstituteName: window.sessionInstituteName,
                                    uniqueDepts: uniqueDepts,
                                    timestamp: Date.now()
                                }));
                            } catch (ce) {}
                        }

                        // Save / update teacher profile details in device storage
                        let deptTitle = 'Teacher';
                        if (typeof assignment !== 'undefined' && assignment && assignment.departments && assignment.departments.department_name) {
                            deptTitle = assignment.departments.department_name + ' Dept';
                        } else if (typeof sysRole !== 'undefined' && sysRole) {
                            deptTitle = 'Superadmin';
                        }
                        if (typeof saveTeacherAccount === 'function') {
                            saveTeacherAccount({
                                userId: session.user.id,
                                email: session.user.email || (profile ? profile.email : ''),
                                fullName: profile ? profile.full_name : '',
                                department: deptTitle
                            });
                        }

                        loginScreen.style.display = 'none';

                        // Only show dashboard if no other hub is currently active
                        const attHub = document.getElementById('attendance-hub');
                        const sylHub = document.getElementById('syllabus-hub');
                        const pfHub = document.getElementById('profile-hub');
                        const noticeHub = document.getElementById('notice-hub');
                        const notesHub = document.getElementById('notes-hub');
                        const feedbackHub = document.getElementById('feedback-hub');

                        const isAnyHubOpen = (attHub && attHub.style.display === 'block') ||
                            (sylHub && sylHub.style.display === 'block') ||
                            (pfHub && pfHub.style.display === 'block') ||
                            (noticeHub && noticeHub.style.display === 'block') ||
                            (notesHub && notesHub.style.display === 'block') ||
                            (feedbackHub && feedbackHub.style.display === 'block') ||
                            (document.getElementById('application-hub') && document.getElementById('application-hub').style.display === 'block');

                        if (!isAnyHubOpen) {
                            dashboardScreen.style.display = 'block';
                            bottomNav.style.display = 'flex';
                        }

                        // --- Trigger home dashboard data load ---
                        let _dashFetchPromise = null;
                        window._dashFetch = async function() {
                            if (_dashFetchPromise) return _dashFetchPromise;
                            _dashFetchPromise = (async () => {
                                var S = window._dashState;
                            if (!S) return;
                            var client = window.supabaseClient;
                            var profId = window.sessionProfileId;
                            if (!client || !profId) return;

                            var dateEl = document.getElementById('demo-date-selector');
                            var selectedDate = dateEl ? dateEl.value : window._getLocalYMD(new Date());

                            // Update section title & calendar button label
                            var titleEl = document.getElementById('demo-section-title');
                            var labelEl = document.getElementById('demo-selected-date-label');
                            var todayStr = window._getLocalYMD(new Date());
                            var isToday = (selectedDate === todayStr);
                            var selDateObj = new Date(selectedDate + 'T00:00:00');
                            if (titleEl) {
                                titleEl.textContent = isToday ? 'Today' :
                                    selDateObj.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
                            }
                            if (labelEl) {
                                labelEl.textContent = isToday ? 'Today (' + selDateObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ')' :
                                    selDateObj.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
                            }
                            
                            var panelEl = document.getElementById('demo-panel');
                            if (panelEl) {
                                panelEl.innerHTML = `<div style="padding: 10px 0; display: flex; flex-direction: column; gap: 1rem;">` + [1, 2, 3].map(i => `<div style="background: white; border-radius: 20px; padding: 1.25rem; display: flex; gap: 1rem; position: relative; overflow: hidden; border: 1px solid rgba(0,0,0,0.03);"><div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.8), transparent); animation: shimmer 1.5s infinite; transform: translateX(-100%);"></div><div style="width: 50px; height: 50px; border-radius: 14px; background: #f1f5f9;"></div><div style="flex: 1; display: flex; flex-direction: column; gap: 0.5rem; justify-content: center;"><div style="width: 60%; height: 16px; background: #e2e8f0; border-radius: 8px;"></div><div style="width: 40%; height: 12px; background: #f1f5f9; border-radius: 6px;"></div></div></div>`).join('') + `</div><style>@keyframes shimmer { 100% { transform: translateX(100%); } }</style>`;
                            }

                            try {
                                                                var cacheKey = 'dash_cache_' + profId + '_' + selectedDate;
                                var cachedData = sessionStorage.getItem(cacheKey);
                                if (cachedData) {
                                    var parsed = JSON.parse(cachedData);
                                    // Guard: Ensure cached syllabus strictly belongs to this selected date
                                    var hasStaleSyllabus = Array.isArray(parsed.SY) && parsed.SY.some(function(s) {
                                        return s.progressDate && s.progressDate !== selectedDate;
                                    });
                                    if (!hasStaleSyllabus) {
                                        S.CLASSES = parsed.CLASSES || [];
                                        S.TAKEN = parsed.TAKEN || [];
                                        S.ABSENT = parsed.ABSENT || [];
                                        S.SY = parsed.SY || [];
                                        S.callModes = {};
                                        if (window._dashPanel) window._dashPanel();
                                        if (typeof window.syncDailyTasksAuxData === 'function') {
                                            window.syncDailyTasksAuxData();
                                        }
                                        return; // Zero API calls made!
                                    }
                                }

                                // Run all independent queries in parallel to eliminate the 3-4 second sequential loading delay
                                if (typeof fetchTeacherAssignments === 'function' && (!window.teacherAssignments || window.teacherAssignments.length === 0)) {
                                    fetchTeacherAssignments().then(ass => {
                                        window.teacherAssignments = ass;
                                        if (window._dashPanel) window._dashPanel();
                                    }).catch(e => console.warn(e));
                                }

                                var p2 = client.from('attendance_sessions')
                                    .select('id, start_time, end_time, created_at, teacher_assignments!inner(id, profile_id, subjects(subject_name), classes(class_name), batches(batch_name))')
                                    .eq('teacher_assignments.profile_id', profId)
                                    .eq('attendance_date', selectedDate);

                                var p3 = client.from('attendance_records')
                                    .select('attendance_session_id, student_enrolments(student_admissions(profiles!student_admissions_profile_id_fkey(full_name, phone, parent_phone))), attendance_sessions!inner(attendance_date, teacher_assignments!inner(profile_id, subjects(subject_name)))')
                                    .eq('status', 'ABSENT')
                                    .eq('attendance_sessions.teacher_assignments.profile_id', profId)
                                    .eq('attendance_sessions.attendance_date', selectedDate).limit(100);
                                
                                var p4 = client.from('syllabus_progress')
                                    .select('id, unit_id, attendance_session_id, teacher_assignment_id, total_percent, previous_percent, added_percent, topics_covered, note, progress_date, syllabus_units(unit_no, unit_name), teacher_assignments!inner(id, profile_id, subjects(id, subject_name, subject_code))')
                                    .eq('teacher_assignments.profile_id', profId)
                                    .eq('progress_date', selectedDate)
                                    .order('created_at', { ascending: false })
                                    .limit(10);

                                var [r2, r3, r4] = await Promise.all([p2, p3, p4]);

                                if (r2.error) throw r2.error;
                                if (r3.error) throw r3.error;
                                if (r4.error) throw r4.error;

                                var validSessions = (r2.data || []);
                                
                                var sessionIds = validSessions.map(function(s) { return s.id; });
                                var counts = {};
                                if (sessionIds.length > 0) {
                                    var rCounts = await client.from('attendance_records')
                                        .select('attendance_session_id, status')
                                        .in('attendance_session_id', sessionIds);
                                    if (rCounts.data) {
                                        rCounts.data.forEach(function(r) {
                                            if (!counts[r.attendance_session_id]) counts[r.attendance_session_id] = { p: 0, a: 0 };
                                            if (r.status === 'PRESENT') counts[r.attendance_session_id].p++;
                                            else if (r.status === 'ABSENT') counts[r.attendance_session_id].a++;
                                        });
                                    }
                                }
                                
                                S.CLASSES = validSessions.map(function(s) {
                                    var assign = s.teacher_assignments || {};
                                    var subName = assign.subjects ? assign.subjects.subject_name : 'Subject';
                                    var clsName = (assign.batches && assign.batches.batch_name) || (assign.classes && assign.classes.class_name) || 'Class';
                                    
                                    var sh = 9, sm = 0, eh = 10, em = 0;
                                    if(s.start_time) {
                                        var sp = s.start_time.split(':');
                                        sh = parseInt(sp[0], 10);
                                        sm = parseInt(sp[1], 10);
                                    }
                                    if(s.end_time) {
                                        var ep = s.end_time.split(':');
                                        eh = parseInt(ep[0], 10);
                                        em = parseInt(ep[1], 10);
                                    }
                                    
                                    var c = counts[s.id] || { p: 0, a: 0 };
                                    
                                    return { 
                                        s: sh + (sm/60), 
                                        e: eh + (em/60), 
                                        sub: subName, 
                                        b: clsName, 
                                        room: 'Recorded', // No room data available in schema
                                        p: c.p,
                                        a: c.a
                                    };
                                });

                                S.TAKEN = validSessions.map(function(s) {
                                    var assign = s.teacher_assignments || {};
                                    var subName = assign.subjects ? assign.subjects.subject_name : 'Subject';
                                    var clsName = (assign.batches && assign.batches.batch_name) || (assign.classes && assign.classes.class_name) || 'Class';
                                    return { 
                                        id: s.id,
                                        assignmentId: assign.id || s.teacher_assignment_id || '',
                                        sub: subName, 
                                        b: clsName, 
                                        time: s.created_at ? new Date(s.created_at).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}) : '' 
                                    };
                                });
                                    
                                S.callModes = {}; // Reset toggle states on fetch

                                S.ABSENT = (r3.data || []).map(function(a) {
                                    var enr = a.student_enrolments || {};
                                    var adm = enr.student_admissions || {};
                                    var prof = adm.profiles || {};
                                    var assign = a.attendance_sessions && a.attendance_sessions.teacher_assignments ? a.attendance_sessions.teacher_assignments : {};
                                    var subName = assign.subjects ? assign.subjects.subject_name : 'Subject';
                                    
                                    var sid = a.attendance_session_id || 'unknown';
                                    var sname = prof.full_name || 'Student';
                                    
                                    return { 
                                        sessionId: sid,
                                        stuId: sid + '_' + sname.replace(/[^a-zA-Z]/g,''), // unique key
                                        name: sname, 
                                        subject: subName, 
                                        phone: prof.phone || '',
                                        parentPhone: prof.parent_phone || ''
                                    };
                                });

                                // Strictly filter syllabus records to selectedDate - no fallback from older dates!
                                var sylData = (r4.data || []).filter(function(s) {
                                    return s.progress_date === selectedDate;
                                });

                                var colors = ['#6d5bff','#0aa984','#ff9f43','#ea5455'];
                                S.SY = sylData.map(function(s, i) {
                                    var unit = s.syllabus_units || {};
                                    var assign = s.teacher_assignments || {};
                                    var subObj = assign.subjects || {};
                                    var subName = subObj.subject_name || 'Subject';
                                    var subCode = subObj.subject_code || '';
                                    var c = colors[i % colors.length];
                                    var prev = Math.round(s.previous_percent || 0);
                                    var added = Math.round(s.added_percent || 0);
                                    var pct = Math.round(s.total_percent || 0);
                                    var rem = Math.max(0, 100 - pct);

                                    // Parse topics_covered
                                    var parsedTopics = [];
                                    var tc = s.topics_covered;
                                    if (typeof tc === 'string') {
                                        try { tc = JSON.parse(tc); } catch(e) { tc = [tc]; }
                                    }
                                    if (Array.isArray(tc)) {
                                        parsedTopics = tc.map(function(item, idx) {
                                            if (!item) return null;
                                            if (typeof item === 'string') {
                                                var m = item.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:-]?\s*(.*)$/);
                                                return {
                                                    no: m ? m[1] : ('T.' + (idx + 1)),
                                                    title: m ? (m[2].trim() || m[1]) : item
                                                };
                                            }
                                            var no = item.no || item.topic_no || ('T.' + (idx + 1));
                                            var title = item.title || item.topic_title || item.name || ('Topic ' + no);
                                            return {
                                                no: String(no).trim(),
                                                title: String(title).trim()
                                            };
                                        }).filter(Boolean);
                                    }

                                    var unitLabel = (unit.unit_name || '').trim();
                                    if (!unitLabel) {
                                        unitLabel = 'Unit ' + (unit.unit_no || '1');
                                    } else if (unit.unit_no && !unitLabel.toLowerCase().startsWith('unit ' + unit.unit_no) && !unitLabel.toLowerCase().startsWith('unit' + unit.unit_no)) {
                                        unitLabel = 'Unit ' + unit.unit_no + ' • ' + unitLabel;
                                    }

                                    return { 
                                        id: s.id,
                                        assignmentId: assign.id || s.teacher_assignment_id || '',
                                        sessionId: s.attendance_session_id || '',
                                        subject: subName,
                                        code: subCode,
                                        unit: unitLabel,
                                        unitNo: unit.unit_no || '1',
                                        pct: pct, 
                                        prev: prev,
                                        added: added,
                                        rem: rem,
                                        topics: parsedTopics,
                                        note: s.note ? s.note.trim() : '',
                                        progressDate: s.progress_date,
                                        isToday: s.progress_date === selectedDate,
                                        color: c + ',' + c
                                    };
                                });

                                                                try {
                                    var cacheKey = 'dash_cache_' + profId + '_' + selectedDate;
                                    var toCache = {
                                        CLASSES: S.CLASSES,
                                        TAKEN: S.TAKEN,
                                        ABSENT: S.ABSENT,
                                        SY: S.SY
                                    };
                                    sessionStorage.setItem(cacheKey, JSON.stringify(toCache));
                                } catch(ce) {}

                                if (window._dashPanel) window._dashPanel();
                                if (typeof window.syncDailyTasksAuxData === 'function') {
                                    window.syncDailyTasksAuxData();
                                }
                            } catch(e) { 
                                console.error('Dashboard fetch error:', e); 
                                var p = document.getElementById('demo-panel');
                                if (p) p.innerHTML = '<div style="padding:20px; color:red; font-size:12px; font-family:monospace; word-break:break-all;">Error: ' + (e.message || JSON.stringify(e)) + ' <br> Hint: ' + (e.hint || '') + ' <br> Details: ' + (e.details || '') + '</div>';
                            }
                            })().finally(() => {
                                _dashFetchPromise = null;
                            });
                            return _dashFetchPromise;
                        };

                        // --- AUTOMATED DAILY TEACHING TASKS PIPELINE ---
// Daily Tasks Automation Module for teacher.js
(function() {
    window._dailyTasksFilter = 'all';
    window._cachedAuxTasksData = null;
    let _syncAuxDataPromise = null;

    window.setDailyTasksFilter = function(filterMode) {
        window._dailyTasksFilter = filterMode;
        if (window._dashPanel) window._dashPanel();
    };

    window.syncDailyTasksAuxData = async function(forceRefresh = false) {
        if (!window.supabaseClient || !window.sessionProfileId) return;
        const profId = window.sessionProfileId;
        const cacheKey = 'dash_aux_tasks_' + profId;

        if (!forceRefresh) {
            if (window._cachedAuxTasksData) return;
            try {
                const cached = sessionStorage.getItem(cacheKey);
                if (cached) {
                    const parsed = JSON.parse(cached);
                    if (parsed && (Date.now() - parsed.timestamp < 15 * 60 * 1000)) { // 15 min TTL
                        window._cachedAuxTasksData = {
                            exams: parsed.exams || [],
                            materialsSet: new Set(parsed.materials || []),
                            assignmentsSet: new Set(parsed.assignments || [])
                        };
                        if (window._dashPanel) window._dashPanel();
                        return; // Zero extra queries!
                    }
                }
            } catch(e) {}
        }

        if (_syncAuxDataPromise) return _syncAuxDataPromise;

        _syncAuxDataPromise = (async () => {
            try {
                const assignments = window.teacherAssignments || [];
                if (assignments.length === 0) return;

                const mySubjIds = [...new Set(assignments.map(a => a.subject_id).filter(Boolean))];
                const myAssignIds = [...new Set(assignments.map(a => a.id).filter(Boolean))];

                const pExams = (mySubjIds.length > 0)
                    ? supabaseClient.from('exam_subjects')
                        .select('id, exam_id, subject_id, max_marks, passing_marks, exam_mode, exams(id, title, status)')
                        .in('subject_id', mySubjIds)
                        .is('deleted_at', null)
                        .limit(10)
                    : Promise.resolve({ data: [] });

                const pMaterials = (myAssignIds.length > 0)
                    ? supabaseClient.from('unit_study_materials')
                        .select('teacher_assignment_id, unit_id')
                        .in('teacher_assignment_id', myAssignIds)
                        .is('deleted_at', null)
                        .limit(50)
                    : Promise.resolve({ data: [] });

                const pAssignments = (myAssignIds.length > 0)
                    ? supabaseClient.from('unit_assignments')
                        .select('teacher_assignment_id, unit_id')
                        .in('teacher_assignment_id', myAssignIds)
                        .is('deleted_at', null)
                        .limit(50)
                    : Promise.resolve({ data: [] });

                const [rExams, rMats, rAsg] = await Promise.all([pExams, pMaterials, pAssignments]);

                const examsList = (rExams.data || []).map(es => ({
                    id: es.id,
                    exam_id: es.exam_id,
                    subject_id: es.subject_id,
                    max_marks: es.max_marks,
                    passing_marks: es.passing_marks,
                    exam_mode: es.exam_mode,
                    title: es.exams ? es.exams.title : 'Exam',
                    status: es.exams ? es.exams.status : 'ACTIVE'
                }));

                const materialsArr = (rMats.data || []).map(m => `${m.teacher_assignment_id}_${m.unit_id}`);
                const assignmentsArr = (rAsg.data || []).map(a => `${a.teacher_assignment_id}_${a.unit_id}`);

                window._cachedAuxTasksData = {
                    exams: examsList,
                    materialsSet: new Set(materialsArr),
                    assignmentsSet: new Set(assignmentsArr)
                };

                try {
                    sessionStorage.setItem(cacheKey, JSON.stringify({
                        exams: examsList,
                        materials: materialsArr,
                        assignments: assignmentsArr,
                        timestamp: Date.now()
                    }));
                } catch(e) {}

                if (window._dashPanel) window._dashPanel();
            } catch(err) {
                console.warn("Aux tasks sync error (non-fatal):", err);
            } finally {
                _syncAuxDataPromise = null;
            }
        })();

        return _syncAuxDataPromise;
    };

    window.renderDailyTasksHtml = function() {
        const S = window._dashState;
        if (!S) return '<div class="demo-card demo-empty">Loading call tasks...</div>';

        const TAKEN = S.TAKEN || [];
        const ABSENT = S.ABSENT || [];

        const dateEl = document.getElementById('demo-date-selector');
        const selectedDate = (dateEl && dateEl.value) ? dateEl.value : (typeof window._getLocalYMD === 'function' ? window._getLocalYMD(new Date()) : new Date().toISOString().split('T')[0]);
        const todayStr = (typeof window._getLocalYMD === 'function') ? window._getLocalYMD(new Date()) : new Date().toISOString().split('T')[0];
        const isToday = (selectedDate === todayStr);
        const selDateObj = new Date(selectedDate + 'T00:00:00');
        const dateFormatted = isToday ? 'Today' : selDateObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

        if (TAKEN.length === 0) {
            return `
                <div class="demo-card demo-empty" style="text-align: center; padding: 26px 16px; background: white; border-radius: 16px; border: 1.5px dashed #cbd5e1; margin-bottom: 10px;">
                    <div style="width: 44px; height: 44px; border-radius: 12px; background: #eef2ff; color: #4f46e5; display: grid; place-items: center; margin: 0 auto 10px; font-size: 18px;">
                        <i data-lucide="phone-call" size="22"></i>
                    </div>
                    <div style="font-size: 14px; font-weight: 800; color: #1e293b; margin-bottom: 3px;">No Call Tasks for ${dateFormatted}</div>
                    <p style="margin: 0 0 14px; font-size: 11.5px; color: #64748b; font-weight: 500;">
                        ${isToday ? 'Take attendance to automatically generate absentee calling tasks.' : 'No lecture attendance sessions recorded on this date.'}
                    </p>
                    <button type="button" onclick="openAttendanceHub()" style="height: 34px; padding: 0 16px; border-radius: 9px; font-size: 12px; font-weight: 750; background: #4f46e5; color: white; border: none; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 2px 8px rgba(79,70,229,0.22);">
                        <i data-lucide="clipboard-check" size="15"></i>
                        <span>${isToday ? 'Take Attendance' : 'Record Attendance'}</span>
                    </button>
                </div>
            `;
        }

        const totalAbsent = ABSENT.length;
        let html = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin: 0 2px 10px 2px;">
                <h3 style="margin: 0; font-size: 12.5px; font-weight: 800; color: #1a1a1a; text-transform: uppercase; letter-spacing: 0.5px; font-family: Inter, system-ui, sans-serif;">
                    Call Tasks • ${dateFormatted} (${TAKEN.length})
                </h3>
                <span style="font-size: 11px; font-weight: 800; padding: 2px 8px; border-radius: 6px; ${totalAbsent > 0 ? 'background: #fef2f2; color: #dc2626; border: 1px solid #fecaca;' : 'background: #f0fdf4; color: #16a34a; border: 1px solid #bbf7d0;'}">
                    ${totalAbsent > 0 ? totalAbsent + ' Absent to Call' : 'All Present'}
                </span>
            </div>
        `;

        html += TAKEN.map(c => {
            const absList = ABSENT.filter(a => a.sessionId === c.id);
            const absCount = absList.length;
            const isAbsent = absCount > 0;

            return `
                <div onclick="window.openTasksHub('${c.id}')" class="demo-card" style="cursor: pointer; margin-bottom: 8px; background: #ffffff; border-radius: 14px; padding: 11px 14px; box-shadow: 0 2px 8px rgba(0,0,0,0.03); border: 1.5px solid ${isAbsent ? 'rgba(239,68,68,0.22)' : '#e2e8f0'}; transition: transform 0.15s;">
                    <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px;">
                        <div style="display: flex; align-items: center; gap: 10px; flex: 1; min-width: 0;">
                            <div style="width: 36px; height: 36px; border-radius: 10px; background: ${isAbsent ? '#fee2e2' : '#ecfdf5'}; color: ${isAbsent ? '#dc2626' : '#10b981'}; display: grid; place-items: center; flex-shrink: 0;">
                                <i data-lucide="${isAbsent ? 'phone-outgoing' : 'check-circle-2'}" size="17"></i>
                            </div>
                            <div style="flex: 1; min-width: 0;">
                                <h4 style="margin: 0; font-size: 13.5px; font-weight: 800; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.2;">
                                    ${c.sub}
                                </h4>
                                <p style="margin: 2px 0 0; font-size: 11px; color: #64748b; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.2;">
                                    ${c.b}${c.time ? ' • ' + c.time : ''}
                                </p>
                            </div>
                        </div>
                        <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                            <span style="display: inline-block; padding: 3px 8px; background: ${isAbsent ? '#fef2f2' : '#f0fdf4'}; color: ${isAbsent ? '#dc2626' : '#16a34a'}; font-size: 10.5px; font-weight: 800; border-radius: 6px; border: 1px solid ${isAbsent ? '#fecaca' : '#bbf7d0'}; font-family: monospace;">
                                ${isAbsent ? absCount + ' Absent' : '100% Present'}
                            </span>
                            <div style="font-size: 11.5px; font-weight: 800; color: ${isAbsent ? '#dc2626' : '#4f46e5'}; display: flex; align-items: center; gap: 2px;">
                                ${isAbsent ? 'Call &rarr;' : 'Log &rarr;'}
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        return html;
    };

    window.quickStartAttendance = function(assignmentId) {
        if (typeof openAttendanceHub === 'function') {
            openAttendanceHub();
            if (assignmentId) {
                setTimeout(() => {
                    const select = document.getElementById('take-assignment');
                    if (select) {
                        select.value = assignmentId;
                        select.dispatchEvent(new Event('change'));
                    }
                    const assign = (window.teacherAssignments || []).find(a => a.id === assignmentId);
                    if (assign) {
                        const tc = document.getElementById('take-assignment-trigger-content');
                        if (tc) {
                            const subName = assign.subjects?.subject_name || 'Subject';
                            const clsName = (assign.batches?.batch_name) || (assign.classes?.class_name) || '';
                            tc.innerHTML = `<h4 style="margin: 0; font-size: 14.5px; color: var(--slate); font-weight: 800;">${subName}</h4><span style="font-size: 11.5px; font-weight: 600; color: var(--text-muted);">${clsName}</span>`;
                        }
                    }
                }, 80);
            }
        }
    };

    window.quickUploadNotes = function(assignmentId) {
        if (typeof openNotesHub === 'function') {
            openNotesHub();
            if (assignmentId) {
                setTimeout(() => {
                    const noteSubj = document.getElementById('note-assignment');
                    if (noteSubj) {
                        noteSubj.value = assignmentId;
                        noteSubj.dispatchEvent(new Event('change'));
                    }
                }, 100);
            }
        }
    };

    window.quickCreateAssignment = function(assignmentId) {
        if (typeof openAssignmentsHub === 'function') {
            openAssignmentsHub();
            if (assignmentId) {
                setTimeout(() => {
                    const assign = (window.teacherAssignments || []).find(a => a.id === assignmentId);
                    if (assign && typeof selectAssignSubjectUnified === 'function') {
                        const subName = assign.subjects?.subject_name || 'Subject';
                        const clsName = assign.classes?.class_name || '';
                        const semName = assign.semesters?.semester_name || '';
                        const batchName = assign.batches?.batch_name || 'All Batches';
                        const detailsStr = `${clsName} • ${semName} • ${batchName}`;
                        selectAssignSubjectUnified(assign.id, assign.subject_id, assign.batch_id || '', assign.academic_year_id || '', subName, detailsStr, false);
                    }
                }, 100);
            }
        }
    };

    window.quickEnterMarks = function(examId, subjectId) {
        if (typeof openExamsHub === 'function') {
            openExamsHub();
            setTimeout(async () => {
                const exInp = document.getElementById('teacher-exam-select');
                if (exInp) exInp.value = examId;
                if (typeof loadTeacherExamSubjects === 'function') {
                    await loadTeacherExamSubjects();
                }
            }, 80);
        }
    };

    window.quickOneTapSyllabus = async function(assignmentId, unitId, currentPct, unitLabel) {
        if (!window.supabaseClient || !assignmentId) {
            if (typeof showToast === 'function') showToast("Unable to record progress: missing assignment info", "error");
            return;
        }

        const newPct = Math.min(100, Math.round(Number(currentPct) || 0) + 10);
        const dateVal = document.getElementById('demo-date-selector')?.value || (window._getLocalYMD ? window._getLocalYMD(new Date()) : new Date().toISOString().split('T')[0]);

        try {
            if (typeof showToast === 'function') showToast("⚡ Logging 1-tap lecture progress...", "info");

            let targetUnitId = unitId;
            if (!targetUnitId || targetUnitId === 'undefined') {
                const assign = (window.teacherAssignments || []).find(a => a.id === assignmentId);
                if (assign && assign.subject_id) {
                    const { data: uList } = await supabaseClient
                        .from('syllabus_units')
                        .select('id, unit_no, unit_name')
                        .eq('subject_id', assign.subject_id)
                        .order('unit_no', { ascending: true })
                        .limit(1);
                    if (uList && uList.length > 0) targetUnitId = uList[0].id;
                }
            }

            if (!targetUnitId) {
                if (typeof openSyllabusHub === 'function') openSyllabusHub();
                if (typeof showToast === 'function') showToast("Please setup syllabus units first", "warning");
                return;
            }

            const { data: exList } = await supabaseClient
                .from('syllabus_progress')
                .select('id, total_percent, added_percent, topics_covered')
                .eq('teacher_assignment_id', assignmentId)
                .eq('unit_id', targetUnitId)
                .eq('progress_date', dateVal)
                .is('deleted_at', null)
                .limit(1);

            const ex = exList && exList[0];
            if (ex) {
                const updatedPct = Math.min(100, (Number(ex.total_percent) || 0) + 10);
                await supabaseClient.from('syllabus_progress').update({
                    total_percent: updatedPct,
                    added_percent: (Number(ex.added_percent) || 0) + 10,
                    note: 'Logged via 1-Tap Daily Task'
                }).eq('id', ex.id);
            } else {
                await supabaseClient.from('syllabus_progress').insert([{
                    teacher_assignment_id: assignmentId,
                    unit_id: targetUnitId,
                    progress_date: dateVal,
                    previous_percent: currentPct,
                    added_percent: 10,
                    total_percent: newPct,
                    topics_covered: [{ no: 'L.' + Math.ceil(newPct / 10), title: 'Daily Lecture Topic' }],
                    note: 'Logged via 1-Tap Daily Task'
                }]);
            }

            try {
                await supabaseClient.from('syllabus_units').update({
                    current_percent: newPct
                }).eq('id', targetUnitId);
            } catch(ue) {}

            if (window._dashState && window._dashState.SY) {
                let foundInSy = false;
                window._dashState.SY.forEach(s => {
                    if (s.assignmentId === assignmentId) {
                        s.pct = newPct;
                        s.isToday = true;
                        s.added = (s.added || 0) + 10;
                        foundInSy = true;
                    }
                });
                if (!foundInSy) {
                    window._dashState.SY.unshift({
                        assignmentId: assignmentId,
                        unit: unitLabel || 'Unit 1',
                        pct: newPct,
                        prev: currentPct,
                        added: 10,
                        rem: Math.max(0, 100 - newPct),
                        isToday: true
                    });
                }
            }

            if (typeof awardTeacherPoints === 'function') {
                awardTeacherPoints(10, '1-Tap Daily Syllabus Progress');
            } else if (typeof updateWalletDisplay === 'function') {
                const curPts = Number(window.currentTeacherPoints || 0) + 10;
                window.currentTeacherPoints = curPts;
                updateWalletDisplay(curPts);
            }

            if (window.sessionProfileId) {
                sessionStorage.removeItem('dash_cache_' + window.sessionProfileId + '_' + dateVal);
            }
            if (window._dashPanel) window._dashPanel();

            if (typeof showToast === 'function') {
                showToast("🎉 +1 Topic Logged! +10 Teaching Points awarded ✨", "success");
            }
        } catch (err) {
            console.error("1-tap syllabus update error:", err);
            if (typeof showToast === 'function') showToast("Failed to record syllabus: " + (err.message || 'Network error'), "error");
        }
    };
})();


                        function renderWeeklyUI(count) {
                            var countEl = document.getElementById('weekly-classes-count');
                            if (countEl) { countEl.textContent = count; countEl.classList.remove('shimmer-text'); }
                            
                            var target = 15; // Assume 15 classes/week target
                            var pct = Math.min(100, Math.round((count / target) * 100));
                            
                            var ringEl = document.getElementById('weekly-progress-ring');
                            if (ringEl) {
                                setTimeout(function() {
                                    ringEl.style.strokeDasharray = pct + ", 100";
                                }, 100);
                            }
                            
                            var pctEl = document.getElementById('weekly-percentage');
                            if (pctEl) pctEl.textContent = pct + '%';
                        }

                        let _dashFetchWeeklyPromise = null;
                        window._dashFetchWeekly = async function(forceRefresh = false) {
                            if (_dashFetchWeeklyPromise && !forceRefresh) return _dashFetchWeeklyPromise;
                            _dashFetchWeeklyPromise = (async () => {
                                var client = window.supabaseClient;
                            var profId = window.sessionProfileId;
                            if (!client || !profId) return;

                            var d = new Date(); // local current time
                            var day = d.getDay(); // 0(Sun) to 6(Sat)
                            var diffToMonday = d.getDate() - day + (day === 0 ? -6 : 1);
                            
                            var monday = new Date(d);
                            monday.setDate(diffToMonday);
                            var sunday = new Date(monday);
                            sunday.setDate(monday.getDate() + 6);

                            var startStr = window._getLocalYMD(monday);
                            var endStr = window._getLocalYMD(sunday);

                            var weeklyCacheKey = 'dash_weekly_cache_' + profId + '_' + startStr;
                            if (!forceRefresh) {
                                try {
                                    var cached = sessionStorage.getItem(weeklyCacheKey);
                                    if (cached) {
                                        var parsedWeekly = JSON.parse(cached);
                                        if (parsedWeekly && (Date.now() - parsedWeekly.time < 300000)) { // 5-minute cache
                                            renderWeeklyUI(parsedWeekly.count);
                                            return; // Zero network queries!
                                        }
                                    }
                                } catch (ce) {}
                            }

                            try {
                                var res = await client.from('attendance_sessions')
                                    .select('id, teacher_assignments!inner(profile_id)')
                                    .eq('teacher_assignments.profile_id', profId)
                                    .eq('status', 'COMPLETED')
                                    .gte('attendance_date', startStr)
                                    .lte('attendance_date', endStr);
                                
                                if (res.error) throw res.error;
                                var count = res.data ? res.data.length : 0; // Each session = 1 lecture
                                
                                renderWeeklyUI(count);
                                try {
                                    sessionStorage.setItem(weeklyCacheKey, JSON.stringify({ count: count, time: Date.now() }));
                                } catch(e) {}
                                
                            } catch(e) {
                                console.error('Weekly fetch error:', e);
                            }
                            })().finally(() => {
                                _dashFetchWeeklyPromise = null;
                            });
                            return _dashFetchWeeklyPromise;
                        };

                        // Set greeting
                        if (profile.full_name) {
                            var hEl = document.getElementById('demo-hello');
                            if (hEl) {
                                var now = new Date();
                                var h = now.getHours() + now.getMinutes() / 60;
                                hEl.textContent = (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');
                            }
                            window.currentTeacher = { full_name: profile.full_name };
                        }

                        // Display teacher's actual wallet balance (never wipe out to 0 or stale value!)
                        var teacherPts = Math.max(window.currentTeacherPoints || 0, profile.wallet_points || 0);
                        profile.wallet_points = teacherPts;
                        window.currentTeacherPoints = teacherPts;
                        if (typeof updateWalletDisplay === 'function') {
                            updateWalletDisplay(teacherPts);
                        } else {
                            document.querySelectorAll('.walN-val, #walN').forEach(function(el) {
                                el.textContent = (parseInt(teacherPts, 10) || 0).toLocaleString();
                            });
                        }

                        // Fetch dashboard data now
                        window._dashFetchWeekly();
                        window._dashFetch();
                        if (typeof window.loadSemesterSummary === 'function') {
                            window.loadSemesterSummary(profile.id);
                        }
                        if (typeof window.loadHomeSliderCardsData === 'function') {
                            window.loadHomeSliderCardsData();
                        }
                        // Points Hub data is now lazily loaded when the user taps Points Hub or Leaderboard
                    } else {
                        showToast('Access Denied. You do not have staff or teacher permissions.', 'error');
                        console.error('Access Denied: Not superadmin, no assignment, no staff_admission.');
                        // await supabaseClient.auth.signOut();
                    }
                } else {
                    document.getElementById('profile-name').innerText = session.user.email.split('@')[0];
                    showToast('Profile not found.', 'error');
                    console.error('Profile not found for user ID:', session.user.id);
                    // await supabaseClient.auth.signOut();
                }
            } catch (e) {
                console.error('Exception in showDashboard:', e);
                showToast('Error during login. Check console.', 'error');
                // await supabaseClient.auth.signOut();
            }
        }

        // ============ SAVED TEACHER ACCOUNTS SYSTEM (1-TAP LOGIN) ============
        const SAVED_TEACHER_ACCOUNTS_KEY = 'onecollege_teacher_saved_accounts_v1';

        function normalizeTeacherEmail(str) {
            if (!str || typeof str !== 'string') return '';
            return str.trim().toLowerCase();
        }

        async function authenticateTeacherCredentials(identifier, password) {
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

        function normalizeTeacherIdentifier(str) {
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

        function encodeTeacherCred(val) {
            if (!val || typeof val !== 'string') return '';
            try { 
                return btoa(unescape(encodeURIComponent(val))); 
            } catch(e) { 
                try { return btoa(val); } catch(err) { return ''; }
            }
        }

        function decodeTeacherCred(val) {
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

        function getSavedTeacherAccounts() {
            try {
                const raw = localStorage.getItem(SAVED_TEACHER_ACCOUNTS_KEY);
                const list = raw ? JSON.parse(raw) : [];
                if (!Array.isArray(list)) return [];
                return list.filter(a => {
                    if (!a || typeof a.cred !== 'string' || !a.cred.trim() || a.cred === 'undefined') return false;
                    const plain = decodeTeacherCred(a.cred);
                    return plain && plain.trim().length > 0;
                });
            } catch(e) {
                console.error("Error reading saved teacher accounts", e);
                return [];
            }
        }

        function saveTeacherAccount(accountData) {
            if (!accountData) return;
            try {
                let accounts = getSavedTeacherAccounts();
                const targetNormEmail = normalizeTeacherEmail(accountData.email || accountData.identifier);
                const targetNormId = normalizeTeacherIdentifier(accountData.identifier || accountData.email);

                const existingIdx = accounts.findIndex(a => {
                    if (accountData.userId && a.userId && a.userId === accountData.userId) return true;
                    const aNormEmail = normalizeTeacherEmail(a.email || a.identifier);
                    if (targetNormEmail && aNormEmail && targetNormEmail === aNormEmail) return true;
                    const aNormId = normalizeTeacherIdentifier(a.identifier || a.email);
                    if (targetNormId && aNormId && targetNormId === aNormId) return true;
                    return false;
                });

                const cleanId = targetNormId || (accountData.identifier ? accountData.identifier.trim() : '');
                const cleanEmail = targetNormEmail || (accountData.email ? accountData.email.trim().toLowerCase() : '');

                if (existingIdx >= 0) {
                    const existing = accounts[existingIdx];
                    const existingCred = existing.cred;
                    const hasValidNewCred = accountData.cred && accountData.cred !== 'undefined' && decodeTeacherCred(accountData.cred);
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
                    if (!accountData.cred || accountData.cred === 'undefined' || !decodeTeacherCred(accountData.cred)) {
                        return;
                    }
                    accounts.unshift({ 
                        ...accountData,
                        identifier: cleanId,
                        email: cleanEmail,
                        lastLogin: Date.now() 
                    });
                }

                if (accounts.length > 6) accounts = accounts.slice(0, 6);
                localStorage.setItem(SAVED_TEACHER_ACCOUNTS_KEY, JSON.stringify(accounts));
            } catch(e) {
                console.error("Error saving teacher account", e);
            }
        }

        function removeSavedTeacherAccount(indexOrIdentifier, evt) {
            if (evt) {
                evt.preventDefault();
                evt.stopPropagation();
            }
            if (!confirm("Remove this saved teacher account from this device?")) return;
            try {
                let accounts = getSavedTeacherAccounts();
                if (typeof indexOrIdentifier === 'number') {
                    accounts.splice(indexOrIdentifier, 1);
                } else {
                    const target = String(indexOrIdentifier).toLowerCase().trim();
                    accounts = accounts.filter(a => {
                        return normalizeTeacherEmail(a.email) !== target && 
                               normalizeTeacherIdentifier(a.identifier) !== target;
                    });
                }
                localStorage.setItem(SAVED_TEACHER_ACCOUNTS_KEY, JSON.stringify(accounts));
                renderSavedTeacherAccountsUI();
            } catch(e) {
                console.error("Error removing saved teacher account", e);
            }
        }
        window.removeSavedTeacherAccount = removeSavedTeacherAccount;

        function showManualTeacherLoginForm(prefillVal = '') {
            const savedSec = document.getElementById('saved-accounts-section');
            const loginF = document.getElementById('login-form');
            const backBtn = document.getElementById('back-to-saved-container');
            const subTitle = document.getElementById('login-screen-subtitle');

            if (savedSec) savedSec.style.display = 'none';
            if (loginF) loginF.style.display = 'block';
            if (subTitle) subTitle.textContent = 'Enter your credentials to access your dashboard';

            const accounts = getSavedTeacherAccounts();
            if (backBtn) {
                backBtn.style.display = accounts.length > 0 ? 'block' : 'none';
            }

            if (prefillVal) {
                const emailInput = document.getElementById('login-email');
                if (emailInput) {
                    emailInput.value = normalizeTeacherIdentifier(prefillVal);
                    const pwdInput = document.getElementById('login-password');
                    if (pwdInput) {
                        pwdInput.focus();
                        pwdInput.select();
                    }
                }
            }
        }
        window.showManualLoginForm = showManualTeacherLoginForm;

        function showSavedTeacherAccountsList() {
            const savedSec = document.getElementById('saved-accounts-section');
            const loginF = document.getElementById('login-form');
            const subTitle = document.getElementById('login-screen-subtitle');

            if (loginF) loginF.style.display = 'none';
            if (savedSec) savedSec.style.display = 'block';
            if (subTitle) subTitle.textContent = 'Select an account to access your dashboard';
        }
        window.showSavedAccountsList = showSavedTeacherAccountsList;

        const TEACHER_AVATAR_GRADIENTS = [
            'linear-gradient(135deg, #4318ff, #7928ca)',
            'linear-gradient(135deg, #0ea5e9, #2563eb)',
            'linear-gradient(135deg, #10b981, #059669)',
            'linear-gradient(135deg, #f59e0b, #d97706)',
            'linear-gradient(135deg, #ec4899, #db2777)',
            'linear-gradient(135deg, #8b5cf6, #6366f1)'
        ];

        function getTeacherInitials(name) {
            if (!name) return 'TR';
            const parts = name.trim().split(/\s+/);
            if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
            return parts[0].slice(0, 2).toUpperCase();
        }

        function renderSavedTeacherAccountsUI() {
            const savedSec = document.getElementById('saved-accounts-section');
            const listContainer = document.getElementById('saved-accounts-list');
            const loginF = document.getElementById('login-form');
            const subTitle = document.getElementById('login-screen-subtitle');
            if (!savedSec || !listContainer || !loginF) return;

            const accounts = getSavedTeacherAccounts();
            if (accounts.length === 0) {
                savedSec.style.display = 'none';
                loginF.style.display = 'block';
                if (subTitle) subTitle.textContent = 'Enter your credentials to access your dashboard';
                const backBtn = document.getElementById('back-to-saved-container');
                if (backBtn) backBtn.style.display = 'none';
                return;
            }

            savedSec.style.display = 'block';
            loginF.style.display = 'none';
            if (subTitle) subTitle.textContent = 'Select an account to continue';

            let html = '';
            accounts.forEach((acc, idx) => {
                const grad = TEACHER_AVATAR_GRADIENTS[idx % TEACHER_AVATAR_GRADIENTS.length];
                const displayName = acc.fullName || acc.identifier || (acc.email ? acc.email.split('@')[0] : 'Teacher');
                const initials = getTeacherInitials(displayName);
                
                let subtext = '';
                if (acc.department) {
                    subtext = acc.department;
                } else if (acc.designation) {
                    subtext = acc.designation;
                } else if (acc.identifier && /^\d+$/.test(acc.identifier)) {
                    subtext = `Mobile: ${acc.identifier}`;
                } else {
                    subtext = acc.email || 'Teacher Account';
                }

                html += `
                    <div class="saved-account-card" id="saved-teacher-card-${idx}" onclick="signInWithSavedTeacherAccount(${idx})"
                        style="display:flex;align-items:center;gap:12px;padding:0.85rem 1rem;border:1.5px solid #e2e8f0;border-radius:16px;background:white;cursor:pointer;transition:all 0.25s cubic-bezier(0.2,1,0.3,1);box-shadow:0 4px 14px rgba(0,0,0,0.03);position:relative;text-align:left;-webkit-tap-highlight-color:transparent;"
                        onmouseover="this.style.borderColor='var(--brand)';this.style.transform='translateY(-2px)';this.style.boxShadow='0 8px 24px rgba(67,24,255,0.12)';"
                        onmouseout="this.style.borderColor='#e2e8f0';this.style.transform='none';this.style.boxShadow='0 4px 14px rgba(0,0,0,0.03)';">
                        
                        <div style="width:44px;height:44px;border-radius:13px;background:${grad};color:white;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:0.95rem;font-family:var(--font-head);flex-shrink:0;box-shadow:0 4px 12px rgba(67,24,255,0.25);">
                            ${initials}
                        </div>

                        <div style="flex:1;min-width:0;">
                            <div style="font-weight:800;font-size:0.95rem;color:var(--text-1);font-family:var(--font-head);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                ${displayName}
                            </div>
                            <div style="font-size:0.75rem;color:var(--text-muted);font-weight:600;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                ${subtext}
                            </div>
                        </div>

                        <div class="saved-card-action" style="width:32px;height:32px;border-radius:10px;background:#f1f5f9;display:flex;align-items:center;justify-content:center;color:var(--brand);flex-shrink:0;">
                            <i class="fas fa-arrow-right" style="font-size:13px;"></i>
                        </div>

                        <button type="button" onclick="removeSavedTeacherAccount(${idx}, event)" title="Remove account from this device"
                            style="width:26px;height:26px;border-radius:50%;border:none;background:rgba(239,68,68,0.08);color:#ef4444;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;margin-left:2px;transition:all 0.2s;"
                            onmouseover="this.style.background='#ef4444';this.style.color='white';"
                            onmouseout="this.style.background='rgba(239,68,68,0.08)';this.style.color='#ef4444';">
                            <i class="fas fa-times" style="font-size:12px;"></i>
                        </button>
                    </div>
                `;
            });

            listContainer.innerHTML = html;
        }

        async function signInWithSavedTeacherAccount(index) {
            const accounts = getSavedTeacherAccounts();
            const account = accounts[index];
            if (!account) return;

            const card = document.getElementById(`saved-teacher-card-${index}`);
            document.querySelectorAll('.saved-account-card').forEach(c => c.style.pointerEvents = 'none');
            if (card) {
                card.style.borderColor = 'var(--brand)';
                card.style.background = '#f8fafc';
                const actionEl = card.querySelector('.saved-card-action');
                if (actionEl) {
                    actionEl.innerHTML = '<i class="fas fa-spinner fa-spin" style="font-size:14px;color:var(--brand);"></i>';
                }
            }

            try {
                const plainPassword = decodeTeacherCred(account.cred);
                if (!plainPassword) {
                    throw new Error("Password needs to be re-entered for this account.");
                }

                const loginIdentifier = account.identifier || account.email || '';
                const { data, error } = await authenticateTeacherCredentials(loginIdentifier, plainPassword);

                if (error) throw error;

                // Update last login timestamp & verified user id
                saveTeacherAccount({
                    userId: data.user.id,
                    email: data.user.email || loginEmail,
                    identifier: account.identifier || normalizeTeacherIdentifier(loginEmail),
                    lastLogin: Date.now()
                });

                if (!_dataLoading) {
                    _dataLoading = true;
                    showDashboard(data.session || { user: data.user });
                }
            } catch (err) {
                console.warn("Saved teacher login failed:", err);
                document.querySelectorAll('.saved-account-card').forEach(c => {
                    c.style.pointerEvents = 'auto';
                    c.style.background = 'white';
                });
                renderSavedTeacherAccountsUI();

                // Open manual form with clean prefill
                const prefillVal = account.identifier || normalizeTeacherIdentifier(account.email) || '';
                showManualTeacherLoginForm(prefillVal);

                let errorMsg = "Saved credentials have expired or changed. Please re-enter your password below to update.";
                if (err && err.message && err.message !== 'Invalid login credentials') {
                    errorMsg = err.message;
                }
                showToast(errorMsg, 'error');
            }
        }
        window.signInWithSavedTeacherAccount = signInWithSavedTeacherAccount;

        function showLogin() {
            console.trace("showLogin() was called! Trace:");
            currentSession = null;
            sessionProfileId = null;
            sessionInstituteId = null;
            window.sessionInstituteId = null;
            window._cachedInstDepts = null;
            window._cachedInstFacultyProfiles = null;
            window._cachedInstFacultyIds = null;
            window._cachedInstFacultyInstId = null;
            _pointsLeaderboardCache = {};
            if (typeof teacherCache !== 'undefined') teacherCache.assignments = null;
            loginScreen.style.display = 'flex';
            dashboardScreen.style.display = 'none';
            bottomNav.style.display = 'none';

            const pwdInput = document.getElementById('login-password');
            if (pwdInput) {
                pwdInput.type = 'text';
                const eyeIcon = pwdInput.parentElement ? pwdInput.parentElement.querySelector('.fa-eye, .fa-eye-slash') : null;
                if (eyeIcon) {
                    eyeIcon.classList.remove('fa-eye');
                    eyeIcon.classList.add('fa-eye-slash');
                }
            }

            const btn = document.getElementById('login-btn');
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<span>Login</span> <i class="fas fa-arrow-right" style="font-size: 14px; margin-left: 4px;"></i>';
            }
            renderSavedTeacherAccountsUI();
        }

        document.getElementById('login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const rawIdentifier = document.getElementById('login-email').value.trim();
            let email = rawIdentifier;
            const password = document.getElementById('login-password').value;
            const btn = document.getElementById('login-btn');
            
            const resetBtn = () => {
                btn.disabled = false;
                btn.innerHTML = '<span>Login</span> <i class="fas fa-arrow-right" style="font-size: 14px; margin-left: 4px;"></i>';
            };

            if (!rawIdentifier) {
                return showToast('Please enter your email or mobile', 'error');
            }
            if (!password) {
                return showToast('Please enter your password', 'error');
            }

            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Authenticating...';

            const { data, error } = await authenticateTeacherCredentials(rawIdentifier, password);

            if (error) {
                let errorMsg = error.message;
                if (errorMsg === 'Invalid login credentials') {
                    errorMsg = 'Incorrect email/mobile or password';
                }
                showToast(errorMsg, 'error');
                resetBtn();
                return;
            }

            resetBtn();

            // Save login credentials for 1-tap quick login
            saveTeacherAccount({
                identifier: rawIdentifier,
                email: data.user?.email || rawIdentifier,
                cred: encodeTeacherCred(password),
                userId: data.user?.id
            });
        });

        window.isExplicitLogout = false;
        async function handleLogout() {
            if (!confirm("Are you sure you want to log out?")) return;
            window.isExplicitLogout = true;
            try {
                Object.keys(sessionStorage).forEach(key => {
                    if (key.startsWith('teacher_') || key.startsWith('dash_') || key.startsWith('weekly_') || key.startsWith('home_tasks_')) {
                        sessionStorage.removeItem(key);
                    }
                });
            } catch (e) {}
            closeAllHubs();
            await supabaseClient.auth.signOut();
            showLogin();
        }

        function openProfileHub() {
            closeAllHubs();
            smartPush('profile-hub');
            if (typeof dashboardScreen !== 'undefined' && dashboardScreen) dashboardScreen.style.display = 'none';
            else {
                const ds = document.getElementById('dashboard-screen');
                if (ds) ds.style.display = 'none';
            }
            document.getElementById('profile-hub').style.display = 'block';
            if (typeof bottomNav !== 'undefined' && bottomNav) bottomNav.style.display = 'flex';
            if (typeof setActiveNav === 'function') setActiveNav('profile');
            if (typeof populateProfileHub === 'function') populateProfileHub();
            if (window.lucide) lucide.createIcons();
        }

        // --- Attendance Hub Logic ---
        const attendanceHub = document.getElementById('attendance-hub');
        const attendanceHomeView = document.getElementById('attendance-home-view');
        const attendanceMarkingView = document.getElementById('attendance-marking-view');

        let currentAttendanceMode = 'take';
        let currentAssignmentId = null;
        let activeSessionId = null;
        let attendanceStudents = [];

        function setAttendanceAmPm(prefix, val) {
            // Intelligent safeguard: If End Time is set to AM when Start Time is AM and End Hour is 12 (12 Noon), it MUST be PM!
            if (prefix === 'take-end' && val === 'AM') {
                const startHSelect = document.getElementById('take-start-h');
                const startAmpmInput = document.getElementById('take-start-ampm');
                const endHSelect = document.getElementById('take-end-h');
                if (startHSelect && startAmpmInput && endHSelect) {
                    const sH = parseInt(startHSelect.value, 10);
                    const sAmpm = startAmpmInput.value;
                    const eH = parseInt(endHSelect.value, 10);
                    if (sAmpm === 'AM' && (eH === 12 || (eH < sH && eH <= 6))) {
                        val = 'PM';
                    }
                }
            }

            const hidden = document.getElementById(prefix + '-ampm');
            if (hidden) hidden.value = val;

            const amBtn = document.getElementById(prefix + '-ampm-am');
            const pmBtn = document.getElementById(prefix + '-ampm-pm');

            if (amBtn && pmBtn) {
                if (val === 'AM') {
                    amBtn.style.background = '#10b981';
                    amBtn.style.color = '#ffffff';
                    amBtn.style.boxShadow = '0 2px 6px rgba(16,185,129,0.25)';
                    amBtn.style.fontWeight = '800';

                    pmBtn.style.background = 'transparent';
                    pmBtn.style.color = '#64748b';
                    pmBtn.style.boxShadow = 'none';
                    pmBtn.style.fontWeight = '700';
                } else {
                    pmBtn.style.background = '#10b981';
                    pmBtn.style.color = '#ffffff';
                    pmBtn.style.boxShadow = '0 2px 6px rgba(16,185,129,0.25)';
                    pmBtn.style.fontWeight = '800';

                    amBtn.style.background = 'transparent';
                    amBtn.style.color = '#64748b';
                    amBtn.style.boxShadow = 'none';
                    amBtn.style.fontWeight = '700';
                }
            }

            if (prefix === 'take-start') {
                autoAdjustAttendanceEndTime();
            }
        }
        window.setAttendanceAmPm = setAttendanceAmPm;

        function autoAdjustAttendanceEndTime() {
            const startHSelect = document.getElementById('take-start-h');
            const startMSelect = document.getElementById('take-start-m');
            const startAmpmInput = document.getElementById('take-start-ampm');
            if (!startHSelect || !startMSelect || !startAmpmInput) return;

            let h = parseInt(startHSelect.value, 10);
            const m = parseInt(startMSelect.value, 10) || 0;
            const ampm = startAmpmInput.value;

            let h24 = h;
            if (ampm === 'PM' && h !== 12) h24 += 12;
            if (ampm === 'AM' && h === 12) h24 = 0;

            let totalMins = (h24 * 60) + m + 60; // default 1-hour lecture duration
            let endH24 = Math.floor(totalMins / 60) % 24;
            let endH12 = endH24 % 12 || 12;
            let endAmpm = endH24 >= 12 ? 'PM' : 'AM';
            let endMStr = (m < 10 ? '0' : '') + m;

            // Absolute safeguard: If Start Time is 11 AM (or morning ending at 12), End Time 12 is ALWAYS PM (12 Noon)!
            if (ampm === 'AM' && h === 11) {
                endH12 = 12;
                endAmpm = 'PM';
            }

            const endHSelect = document.getElementById('take-end-h');
            const endMSelect = document.getElementById('take-end-m');
            if (endHSelect) endHSelect.value = String(endH12);
            if (endMSelect) endMSelect.value = endMStr;
            setAttendanceAmPm('take-end', endAmpm);
        }
        window.autoAdjustAttendanceEndTime = autoAdjustAttendanceEndTime;

        function validateAttendanceEndTime() {
            const startHSelect = document.getElementById('take-start-h');
            const startAmpmInput = document.getElementById('take-start-ampm');
            const endHSelect = document.getElementById('take-end-h');
            const endAmpmInput = document.getElementById('take-end-ampm');
            if (!startHSelect || !startAmpmInput || !endHSelect || !endAmpmInput) return;

            const startH = parseInt(startHSelect.value, 10);
            const startAmpm = startAmpmInput.value;
            const endH = parseInt(endHSelect.value, 10);
            const endAmpm = endAmpmInput.value;

            // If Start is 11 AM and End is 12 -> MUST be 12 PM (Noon), never 12 AM (Midnight)!
            if (startAmpm === 'AM' && (endH === 12 || (endH < startH && endH <= 6))) {
                setAttendanceAmPm('take-end', 'PM');
            }
        }
        window.validateAttendanceEndTime = validateAttendanceEndTime;

        function initAttendanceTimeDefaults() {
            const startHSelect = document.getElementById('take-start-h');
            const startMSelect = document.getElementById('take-start-m');
            const endHSelect = document.getElementById('take-end-h');
            const endMSelect = document.getElementById('take-end-m');
            const hintBadge = document.getElementById('take-start-hint');

            if (!startHSelect || !startMSelect) return;

            const now = new Date();
            const curH24 = now.getHours();
            const curM = now.getMinutes();

            // Calculate start hour & round minutes to nearest quarter (00, 15, 30, 45)
            let curH12 = curH24 % 12 || 12;
            let startAmpm = curH24 >= 12 ? 'PM' : 'AM';
            let roundedM = '00';

            if (curM >= 8 && curM < 23) {
                roundedM = '15';
            } else if (curM >= 23 && curM < 38) {
                roundedM = '30';
            } else if (curM >= 38 && curM < 53) {
                roundedM = '45';
            } else if (curM >= 53) {
                const nextHourDate = new Date(now.getTime() + 10 * 60 * 1000);
                const nextH24 = nextHourDate.getHours();
                curH12 = nextH24 % 12 || 12;
                startAmpm = nextH24 >= 12 ? 'PM' : 'AM';
                roundedM = '00';
            }

            // Populate Start Hour options keeping 1-12 numerical order and highlighting current hour
            let startHHtml = '';
            for (let i = 1; i <= 12; i++) {
                if (i === curH12) {
                    startHHtml += `<option value="${i}" selected style="font-weight: 800; background: #ecfdf5; color: #047857;">${i} (Current)</option>`;
                } else {
                    startHHtml += `<option value="${i}">${i}</option>`;
                }
            }
            startHSelect.innerHTML = startHHtml;
            startHSelect.value = curH12;
            startMSelect.value = roundedM;
            setAttendanceAmPm('take-start', startAmpm);

            // Populate End Hour options
            let endHHtml = '';
            for (let i = 1; i <= 12; i++) {
                endHHtml += `<option value="${i}">${i}</option>`;
            }
            if (endHSelect) {
                endHSelect.innerHTML = endHHtml;
            }

            // Auto-adjust end time to +1 hour
            autoAdjustAttendanceEndTime();

            // Update header badge hint
            if (hintBadge) {
                hintBadge.innerHTML = `<i class="fa-solid fa-clock" style="font-size: 9.5px; color: #10b981;"></i> Current: ${curH12}:${roundedM} ${startAmpm}`;
            }

            // Bind change listener on start fields once
            if (!startHSelect._autoEndWired) {
                startHSelect._autoEndWired = true;
                startHSelect.addEventListener('change', autoAdjustAttendanceEndTime);
            }
            if (!startMSelect._autoEndWired) {
                startMSelect._autoEndWired = true;
                startMSelect.addEventListener('change', autoAdjustAttendanceEndTime);
            }
        }
        window.initAttendanceTimeDefaults = initAttendanceTimeDefaults;

        function openAttendanceHub() {
            closeAllHubs();
            smartPush('attendance-hub');
            dashboardScreen.style.display = 'none';
            bottomNav.style.display = 'none';
            attendanceHub.style.display = 'block';
            attendanceHomeView.style.display = 'block';
            attendanceMarkingView.style.display = 'none';
            if (window.lucide) lucide.createIcons();

            // Set default dates and max limits
            const today = (window._getLocalYMD ? window._getLocalYMD(new Date()) : new Date().toISOString().split('T')[0]);
            const editDate = document.getElementById('edit-date');
            const takeDate = document.getElementById('take-date');
            if (editDate) { editDate.value = today; editDate.max = today; }
            if (takeDate) { takeDate.value = today; takeDate.max = today; }
            const callDate = document.getElementById('att-call-date');
            if (callDate) { callDate.value = today; callDate.max = today; }
            checkAttendanceSunday();

            // Default to 'take' tab
            switchAttendanceTab('take');
            initAttendanceTimeDefaults();

            loadAssignments();
            checkOfflineAttendanceBanner();
        }

        function closeAttendanceHub() {
            attendanceHub.style.display = 'none';
            dashboardScreen.style.display = 'block';
            bottomNav.style.display = 'flex';
            if (typeof window._dashFetch === 'function') {
                window._dashFetch();
            }
        }

        const teacherCache = { assignments: null };

        // --- URL VALIDATION & CLIPBOARD UTILS ---
        const trustedSources = [
            { match: 'drive.google.com', name: 'Google Drive', icon: '✅', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
            { match: 'docs.google.com', name: 'Google Docs', icon: '✅', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
            { match: 'dropbox.com', name: 'Dropbox', icon: '✅', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
            { match: 'onedrive.live.com', name: 'OneDrive', icon: '✅', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
            { match: '1drv.ms', name: 'OneDrive', icon: '✅', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
            { match: 'youtube.com', name: 'YouTube', icon: '✅', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
            { match: 'youtu.be', name: 'YouTube', icon: '✅', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
            { match: 'vimeo.com', name: 'Vimeo', icon: '✅', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
            { match: 'notion.so', name: 'Notion', icon: '✅', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
        ];
        const warnedSources = [
            { match: 'terabox', name: 'Terabox' },
            { match: 'mediafire', name: 'MediaFire' },
            { match: 'mega.nz', name: 'MEGA' },
            { match: 'filesend', name: 'FileSend' },
            { match: 'zippyshare', name: 'ZippyShare' },
            { match: 'uploadhaven', name: 'UploadHaven' },
            { match: 'file.io', name: 'File.io' },
        ];

        function validateUrlInput(inputEl, msgId) {
            const msg = document.getElementById(msgId);
            const val = inputEl.value.trim();
            if (!val) {
                inputEl.style.borderColor = 'var(--border)';
                inputEl.style.background = '#f8fafc';
                msg.style.display = 'none';
                return;
            }
            
            // Must start with http/https
            if (!(val.startsWith('http://') || val.startsWith('https://'))) {
                inputEl.style.borderColor = '#dc2626';
                inputEl.style.background = '#fef2f2';
                msg.innerHTML = '❌ Please enter a valid URL starting with http:// or https://';
                msg.style.color = '#dc2626';
                msg.style.background = '#fef2f2';
                msg.style.border = '1px solid #fecaca';
                msg.style.display = 'block';
                return;
            }

            const urlLower = val.toLowerCase();

            // Check warned sources first
            const warned = warnedSources.find(s => urlLower.includes(s.match));
            if (warned) {
                inputEl.style.borderColor = '#f59e0b';
                inputEl.style.background = '#fffbeb';
                msg.innerHTML = `⚠️ <strong>${warned.name}</strong> may show ads & popups to students. We strongly recommend using <strong>Google Drive</strong> instead.`;
                msg.style.color = '#b45309';
                msg.style.background = '#fffbeb';
                msg.style.border = '1px solid #fde68a';
                msg.style.display = 'block';
                return;
            }

            // Check trusted sources
            const trusted = trustedSources.find(s => urlLower.includes(s.match));
            if (trusted) {
                inputEl.style.borderColor = '#10b981';
                inputEl.style.background = '#f0fdf4';
                msg.innerHTML = `${trusted.icon} <strong>${trusted.name}</strong> — Trusted & Recommended Source`;
                msg.style.color = trusted.color;
                msg.style.background = trusted.bg;
                msg.style.border = `1px solid ${trusted.border}`;
                msg.style.display = 'block';
                return;
            }

            // Unknown but valid URL
            inputEl.style.borderColor = '#6366f1';
            inputEl.style.background = '#eef2ff';
            msg.innerHTML = 'ℹ️ Unknown source — Google Drive is recommended for best student experience.';
            msg.style.color = '#4f46e5';
            msg.style.background = '#eef2ff';
            msg.style.border = '1px solid #c7d2fe';
            msg.style.display = 'block';
        }

        function copyToClipboard(btn, text) {
            navigator.clipboard.writeText(text).then(() => {
                const icon = btn.querySelector('i');
                const oldClass = icon.className;
                icon.className = 'fa-solid fa-check';
                icon.style.color = '#10b981';
                btn.style.borderColor = '#10b981';
                btn.style.background = '#f0fdf4';
                setTimeout(() => {
                    icon.className = oldClass;
                    icon.style.color = '';
                    btn.style.borderColor = '';
                    btn.style.background = '';
                }, 2000);
                showToast("Link copied to clipboard!", "success");
            }).catch(() => {
                showToast("Failed to copy link.", "error");
            });
        }
        
        let _fetchAssignmentsPromise = null;
        async function fetchTeacherAssignments(forceRefresh = false) {
            if (!sessionProfileId) return [];
            if (!forceRefresh) {
                if (teacherCache.assignments && teacherCache.assignments.length > 0) {
                    return teacherCache.assignments;
                }
                try {
                    const cachedStr = sessionStorage.getItem('teacher_assignments_' + sessionProfileId);
                    if (cachedStr) {
                        const parsed = JSON.parse(cachedStr);
                        if (parsed && Array.isArray(parsed.assignments) && (Date.now() - parsed.timestamp < 5 * 60 * 1000)) {
                            teacherCache.assignments = parsed.assignments;
                            window.teacherAssignments = parsed.assignments;
                            return teacherCache.assignments;
                        }
                    }
                } catch (e) {}
            }

            if (_fetchAssignmentsPromise) return _fetchAssignmentsPromise;

            _fetchAssignmentsPromise = (async () => {
                try {
                    const { data: assignments, error } = await supabaseClient
                        .from('teacher_assignments')
                        .select(`
                                id,
                                institute_id,
                                academic_year_id,
                                department_id,
                                subject_id,
                                class_id,
                                semester_id,
                                batch_id,
                                status,
                                subjects ( id, subject_name ),
                                semesters ( id, semester_name ),
                                batches ( id, batch_name ),
                                classes ( id, class_name )
                            `)
                        .eq('profile_id', sessionProfileId || '00000000-0000-0000-0000-000000000000')
                        .is('deleted_at', null);

                    if (error) throw error;
                    teacherCache.assignments = assignments || [];
                    window.teacherAssignments = teacherCache.assignments;
                    try {
                        sessionStorage.setItem('teacher_assignments_' + sessionProfileId, JSON.stringify({
                            assignments: teacherCache.assignments,
                            timestamp: Date.now()
                        }));
                    } catch (ce) {}
                    return teacherCache.assignments;
                } finally {
                    _fetchAssignmentsPromise = null;
                }
            })();

            return _fetchAssignmentsPromise;
        }

        async function loadAssignments() {
            if (!sessionProfileId) return;
            try {
                const assignments = await fetchTeacherAssignments();
                window.teacherAssignments = assignments;

                const select = document.getElementById('take-assignment');
                const grid = document.getElementById('take-assignment-grid');
                const reportSelect = document.getElementById('report-assignment');
                const reportGrid = document.getElementById('report-assignment-grid');
                const connectorSelect = document.getElementById('connector-subject');
                const connectorGrid = document.getElementById('connector-assignment-grid');
                const complaintSelect = document.getElementById('complaint-subject');
                const complaintViewSelect = document.getElementById('complaint-view-subject');
                const compCreateGrid = document.getElementById('comp-create-grid');
                const compViewGrid = document.getElementById('comp-view-grid');
                
                if (grid) grid.innerHTML = '';
                if (reportGrid) reportGrid.innerHTML = '';
                if (connectorGrid) connectorGrid.innerHTML = '';
                if (connectorSelect) connectorSelect.innerHTML = '<option value="">Select Subject...</option>';
                if (compCreateGrid) compCreateGrid.innerHTML = '';
                if (compViewGrid) compViewGrid.innerHTML = '';
                
                if (!assignments || assignments.length === 0) {
                    if (grid) grid.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight: 600; background: var(--bg); border-radius: 12px;">No subjects found</div>';
                    if (reportGrid) reportGrid.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight: 600; background: var(--bg); border-radius: 12px;">No subjects found</div>';
                    if (connectorGrid) connectorGrid.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight: 600; background: var(--bg); border-radius: 12px;">No subjects found</div>';
                    if (connectorSelect) connectorSelect.innerHTML = '<option value="">No subjects found</option>';
                    if (compCreateGrid) compCreateGrid.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight: 600; background: var(--bg); border-radius: 12px;">No subjects found</div>';
                    if (compViewGrid) compViewGrid.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight: 600; background: var(--bg); border-radius: 12px;">No subjects found</div>';
                } else {
                    assignments.forEach((a, index) => {
                        const name = `${a.subjects?.subject_name} • ${a.classes?.class_name} • Sem: ${a.semesters?.semester_name || 'N/A'} (${a.batches?.batch_name || 'All'})`;
                        
                        // Populate custom grid for take-attendance
                        if (grid && select) {
                            const title = a.subjects?.subject_name || 'Unknown Subject';
                            const className = a.classes?.class_name || 'Class';
                            const sem = a.semesters?.semester_name || 'N/A';
                            const batchName = a.batches?.batch_name || 'All Batches';
                            
                            const card = document.createElement('div');
                            card.className = 'subject-sel-card';
                            card.innerHTML = `
                                <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 13.5px; color: var(--slate); font-weight: 800; transition: color 0.2s; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; max-width: 140px;">${title}</h4>
                                    <span style="font-size: 9.5px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 6px; border-radius: 5px; text-transform: uppercase; flex-shrink: 0; white-space: nowrap;">${batchName}</span>
                                    <span style="font-size: 10px; font-weight: 700; background: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 5px; border: 1px solid #e2e8f0; flex-shrink: 0; white-space: nowrap;">${className}</span>
                                    <span style="font-size: 10px; font-weight: 700; background: #fef3c7; color: #b45309; padding: 2px 6px; border-radius: 5px; border: 1px solid #fde68a; flex-shrink: 0; white-space: nowrap;">${formatSemBadge(sem)}</span>
                                </div>
                                <div class="sel-indicator" style="width: 18px; height: 18px; border-radius: 50%; border: 1.5px solid var(--border); display: grid; place-items: center; transition: all 0.2s; flex-shrink: 0;"></div>
                            `;
                            card.onclick = () => {
                                grid.querySelectorAll('.subject-sel-card').forEach(c => {
                                    c.style.borderColor = 'var(--border)';
                                    c.style.background = 'var(--white)';
                                    c.style.boxShadow = 'none';
                                    c.querySelector('h4').style.color = 'var(--slate)';
                                    c.querySelector('.sel-indicator').innerHTML = '';
                                    c.querySelector('.sel-indicator').style.borderColor = 'var(--border)';
                                    c.querySelector('.sel-indicator').style.background = 'transparent';
                                });
                                card.style.borderColor = '#3b82f6';
                                card.style.background = 'rgba(59, 130, 246, 0.03)';
                                card.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.12)';
                                card.querySelector('h4').style.color = '#3b82f6';
                                const ind = card.querySelector('.sel-indicator');
                                ind.style.borderColor = '#3b82f6';
                                ind.style.background = '#3b82f6';
                                ind.innerHTML = '<i data-lucide="check" size="12" color="white" stroke-width="3.5"></i>';
                                if (window.lucide) window.lucide.createIcons();
                                
                                // Update trigger UI
                                const triggerContent = document.getElementById('take-assignment-trigger-content');
                                if (triggerContent) {
                                    triggerContent.innerHTML = `
                                        <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                            <h4 style="margin: 0; font-size: 14px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</h4>
                                            <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase; flex-shrink: 0;">${batchName}</span>
                                        </div>
                                        <span style="font-size: 11px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${className} • ${formatSemBadge(sem)}</span>
                                    `;
                                }
                                
                                // Close dropdown
                                const wrapper = document.getElementById('take-assignment-grid-wrapper');
                                if(wrapper && wrapper.style.display === 'flex') {
                                    wrapper.style.display = 'none';
                                }
                                
                                select.value = a.id;
                            };
                            grid.appendChild(card);
                            if(index === 0) card.click();
                        }
                        
                        // Populate custom grid for report hub
                        if (reportGrid && reportSelect) {
                            const title = a.subjects?.subject_name || 'Unknown Subject';
                            const className = a.classes?.class_name || 'Class';
                            const sem = a.semesters?.semester_name || 'N/A';
                            const batchName = a.batches?.batch_name || 'All Batches';
                            
                            const card = document.createElement('div');
                            card.className = 'subject-sel-card';
                            card.innerHTML = `
                                <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 13.5px; color: var(--slate); font-weight: 800; transition: color 0.2s; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; max-width: 140px;">${title}</h4>
                                    <span style="font-size: 9.5px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 6px; border-radius: 5px; text-transform: uppercase; flex-shrink: 0; white-space: nowrap;">${batchName}</span>
                                    <span style="font-size: 10px; font-weight: 700; background: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 5px; border: 1px solid #e2e8f0; flex-shrink: 0; white-space: nowrap;">${className}</span>
                                    <span style="font-size: 10px; font-weight: 700; background: #fef3c7; color: #b45309; padding: 2px 6px; border-radius: 5px; border: 1px solid #fde68a; flex-shrink: 0; white-space: nowrap;">${formatSemBadge(sem)}</span>
                                </div>
                                <div class="sel-indicator" style="width: 18px; height: 18px; border-radius: 50%; border: 1.5px solid var(--border); display: grid; place-items: center; transition: all 0.2s; flex-shrink: 0;"></div>
                            `;
                            card.onclick = () => {
                                reportGrid.querySelectorAll('.subject-sel-card').forEach(c => {
                                    c.style.borderColor = 'var(--border)';
                                    c.style.background = 'var(--white)';
                                    c.style.boxShadow = 'none';
                                    c.querySelector('h4').style.color = 'var(--slate)';
                                    c.querySelector('.sel-indicator').innerHTML = '';
                                    c.querySelector('.sel-indicator').style.borderColor = 'var(--border)';
                                    c.querySelector('.sel-indicator').style.background = 'transparent';
                                });
                                card.style.borderColor = '#3b82f6';
                                card.style.background = 'rgba(59, 130, 246, 0.03)';
                                card.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.12)';
                                card.querySelector('h4').style.color = '#3b82f6';
                                const ind = card.querySelector('.sel-indicator');
                                ind.style.borderColor = '#3b82f6';
                                ind.style.background = '#3b82f6';
                                ind.innerHTML = '<i data-lucide="check" size="12" color="white" stroke-width="3.5"></i>';
                                if (window.lucide) window.lucide.createIcons();
                                
                                // Update trigger UI
                                const triggerContent = document.getElementById('report-assignment-trigger-content');
                                if (triggerContent) {
                                    triggerContent.innerHTML = `
                                        <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                            <h4 style="margin: 0; font-size: 14px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</h4>
                                            <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase; flex-shrink: 0;">${batchName}</span>
                                        </div>
                                        <span style="font-size: 11px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${className} • ${formatSemBadge(sem)}</span>
                                    `;
                                }
                                document.getElementById('report-assignment-modal').style.display = 'none';
                                reportSelect.value = a.id;
                                
                                // Default filter to all students
                                const filterSel = document.getElementById('report-filter-pct');
                                if (filterSel) filterSel.value = 'all';

                                // Reveal details section
                                const detailsSec = document.getElementById('report-details-section');
                                if (detailsSec) detailsSec.style.display = 'block';

                                loadStudentReports();
                            };
                            reportGrid.appendChild(card);
                            // Do not auto-click on initial load so teacher sees "Select Subject" first
                        }
                        
                        // Populate custom grid for connector hub
                        if (connectorGrid && connectorSelect) {
                            const title = a.subjects?.subject_name || 'Unknown Subject';
                            const className = a.classes?.class_name || 'Class';
                            const sem = a.semesters?.semester_name || 'N/A';
                            const batchName = a.batches?.batch_name || 'All Batches';
                            
                            const card = document.createElement('div');
                            card.className = 'subject-sel-card';
                            card.innerHTML = `
                                <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 13.5px; color: var(--slate); font-weight: 800; transition: color 0.2s; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; max-width: 140px;">${title}</h4>
                                    <span style="font-size: 9.5px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 6px; border-radius: 5px; text-transform: uppercase; flex-shrink: 0; white-space: nowrap;">${batchName}</span>
                                    <span style="font-size: 10px; font-weight: 700; background: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 5px; border: 1px solid #e2e8f0; flex-shrink: 0; white-space: nowrap;">${className}</span>
                                    <span style="font-size: 10px; font-weight: 700; background: #fef3c7; color: #b45309; padding: 2px 6px; border-radius: 5px; border: 1px solid #fde68a; flex-shrink: 0; white-space: nowrap;">${formatSemBadge(sem)}</span>
                                </div>
                                <div class="sel-indicator" style="width: 18px; height: 18px; border-radius: 50%; border: 1.5px solid var(--border); display: grid; place-items: center; transition: all 0.2s; flex-shrink: 0;"></div>
                            `;
                            card.onclick = () => {
                                connectorGrid.querySelectorAll('.subject-sel-card').forEach(c => {
                                    c.style.borderColor = 'var(--border)';
                                    c.style.background = 'var(--white)';
                                    c.style.boxShadow = 'none';
                                    c.querySelector('h4').style.color = 'var(--slate)';
                                    c.querySelector('.sel-indicator').innerHTML = '';
                                    c.querySelector('.sel-indicator').style.borderColor = 'var(--border)';
                                    c.querySelector('.sel-indicator').style.background = 'transparent';
                                });
                                card.style.borderColor = '#3b82f6';
                                card.style.background = 'rgba(59, 130, 246, 0.03)';
                                card.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.12)';
                                card.querySelector('h4').style.color = '#3b82f6';
                                const ind = card.querySelector('.sel-indicator');
                                ind.style.borderColor = '#3b82f6';
                                ind.style.background = '#3b82f6';
                                ind.innerHTML = '<i data-lucide="check" size="12" color="white" stroke-width="3.5"></i>';
                                if (window.lucide) window.lucide.createIcons();
                                
                                const triggerContent = document.getElementById('connector-assignment-trigger-content');
                                if (triggerContent) {
                                    triggerContent.innerHTML = `
                                        <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                            <h4 style="margin: 0; font-size: 14px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</h4>
                                            <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase; flex-shrink: 0;">${batchName}</span>
                                        </div>
                                        <span style="font-size: 11px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${className} • ${formatSemBadge(sem)}</span>
                                    `;
                                }
                                
                                toggleGridModal('connector-assignment-grid-wrapper');
                                connectorSelect.value = a.id;
                                if (typeof loadConnectorRoster === 'function') {
                                    loadConnectorRoster(a.id);
                                }
                            };
                            connectorGrid.appendChild(card);
                        }

                        // Populate Complaint Hub grids
                        if (compCreateGrid && complaintSelect) {
                            const title = a.subjects?.subject_name || 'Unknown Subject';
                            const className = a.classes?.class_name || 'Class';
                            const sem = a.semesters?.semester_name || 'N/A';
                            const batchName = a.batches?.batch_name || 'All Batches';
                            
                            const card = document.createElement('div');
                            card.className = 'subject-sel-card';
                            card.innerHTML = `
                                <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 13.5px; color: var(--slate); font-weight: 800; transition: color 0.2s; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; max-width: 140px;">${title}</h4>
                                    <span style="font-size: 9.5px; font-weight: 800; background: linear-gradient(135deg, #ef4444, #f97316); color: white; padding: 2px 6px; border-radius: 5px; text-transform: uppercase; flex-shrink: 0; white-space: nowrap;">${batchName}</span>
                                    <span style="font-size: 10px; font-weight: 700; background: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 5px; border: 1px solid #e2e8f0; flex-shrink: 0; white-space: nowrap;">${className}</span>
                                    <span style="font-size: 10px; font-weight: 700; background: #fef3c7; color: #b45309; padding: 2px 6px; border-radius: 5px; border: 1px solid #fde68a; flex-shrink: 0; white-space: nowrap;">${formatSemBadge(sem)}</span>
                                </div>
                                <div class="sel-indicator" style="width: 18px; height: 18px; border-radius: 50%; border: 1.5px solid var(--border); display: grid; place-items: center; transition: all 0.2s; flex-shrink: 0;"></div>
                            `;
                            
                            // Clone for the View tab
                            const viewCard = card.cloneNode(true);
                            
                            card.onclick = () => {
                                compCreateGrid.querySelectorAll('.subject-sel-card').forEach(c => {
                                    c.style.borderColor = 'var(--border)';
                                    c.style.background = 'var(--white)';
                                    c.style.boxShadow = 'none';
                                    c.querySelector('h4').style.color = 'var(--slate)';
                                    c.querySelector('.sel-indicator').innerHTML = '';
                                    c.querySelector('.sel-indicator').style.borderColor = 'var(--border)';
                                    c.querySelector('.sel-indicator').style.background = 'transparent';
                                });
                                card.style.borderColor = '#ef4444';
                                card.style.background = 'rgba(239, 68, 68, 0.03)';
                                card.style.boxShadow = '0 4px 12px rgba(239, 68, 68, 0.12)';
                                card.querySelector('h4').style.color = '#ef4444';
                                const ind = card.querySelector('.sel-indicator');
                                ind.style.borderColor = '#ef4444';
                                ind.style.background = '#ef4444';
                                ind.innerHTML = '<i data-lucide="check" size="14" color="white" stroke-width="3.5"></i>';
                                if (window.lucide) window.lucide.createIcons();
                                
                                const triggerContent = document.getElementById('comp-create-trigger-content');
                                if (triggerContent) {
                                    triggerContent.innerHTML = `
                                        <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                            <h4 style="margin: 0; font-size: 14px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</h4>
                                            <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #ef4444, #f97316); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase; flex-shrink: 0;">${batchName}</span>
                                        </div>
                                        <span style="font-size: 11px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${className}${sem ? ' • ' + sem : ''}</span>
                                    `;
                                }
                                
                                toggleGridModal('comp-create-grid-wrapper');
                                complaintSelect.value = a.id;
                                if (typeof loadComplaintRoster === 'function') {
                                    loadComplaintRoster(a.id);
                                }
                            };
                            
                            viewCard.onclick = () => {
                                compViewGrid.querySelectorAll('.subject-sel-card').forEach(c => {
                                    c.style.borderColor = 'var(--border)';
                                    c.style.background = 'var(--white)';
                                    c.style.boxShadow = 'none';
                                    c.querySelector('h4').style.color = 'var(--slate)';
                                    c.querySelector('.sel-indicator').innerHTML = '';
                                    c.querySelector('.sel-indicator').style.borderColor = 'var(--border)';
                                    c.querySelector('.sel-indicator').style.background = 'transparent';
                                });
                                viewCard.style.borderColor = '#ef4444';
                                viewCard.style.background = 'rgba(239, 68, 68, 0.03)';
                                viewCard.style.boxShadow = '0 4px 12px rgba(239, 68, 68, 0.12)';
                                viewCard.querySelector('h4').style.color = '#ef4444';
                                const ind = viewCard.querySelector('.sel-indicator');
                                ind.style.borderColor = '#ef4444';
                                ind.style.background = '#ef4444';
                                ind.innerHTML = '<i data-lucide="check" size="14" color="white" stroke-width="3.5"></i>';
                                if (window.lucide) window.lucide.createIcons();
                                
                                const triggerContent = document.getElementById('comp-view-trigger-content');
                                if (triggerContent) {
                                    triggerContent.innerHTML = `
                                        <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                            <h4 style="margin: 0; font-size: 14px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</h4>
                                            <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #ef4444, #f97316); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase; flex-shrink: 0;">${batchName}</span>
                                        </div>
                                        <span style="font-size: 11px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${className}${sem ? ' • ' + sem : ''}</span>
                                    `;
                                }
                                
                                toggleGridModal('comp-view-grid-wrapper');
                                document.getElementById('complaint-view-subject').value = a.id;
                            };
                            
                            compCreateGrid.appendChild(card);
                            if (compViewGrid) compViewGrid.appendChild(viewCard);
                        }
                    });
                }
            } catch (e) {
                console.error("Failed to load assignments", e);
                showToast("Failed to load assignments", "error");
            }
        }

        async function loadStudentReports(resetPagination = true, forceRefresh = false) {
            const select = document.getElementById('report-assignment');
            const assignmentId = select ? select.value : '';
            const container = document.getElementById('student-report-container');
            
            if (resetPagination) {
                window.reportPaginationLimit = 30;
            }

            const filterPctEl = document.getElementById('report-filter-pct');
            const filterPct = filterPctEl ? filterPctEl.value : 'all';

            if (!assignmentId) {
                if (container) container.innerHTML = '';
                const detailsSec = document.getElementById('report-details-section');
                if (detailsSec) detailsSec.style.display = 'none';
                return;
            }

            window._reportDataCache = window._reportDataCache || {};
            window._cachedReportEnrollments = window._cachedReportEnrollments || {};

            let reportData = null;
            if (!forceRefresh && window._reportDataCache[assignmentId]) {
                reportData = window._reportDataCache[assignmentId];
            } else {
                container.innerHTML = '<div style="padding: 24px; text-align: center; color: var(--text-muted); font-weight: 600;"><i class="fas fa-spinner fa-spin" style="margin-right:8px;"></i>Calculating report...</div>';

                try {
                    const assignment = (window.teacherAssignments || []).find(a => a.id === assignmentId);

                    // Priority: Use get_academic_attendance_matrix for 100% parity with report.html
                    if (assignment && assignment.class_id && assignment.subject_id) {
                        try {
                            let enrolData = window._cachedReportEnrollments[assignment.class_id];
                            const matrixPromise = supabaseClient.rpc('get_academic_attendance_matrix', {
                                p_institute_id: sessionInstituteId || null,
                                p_year_id: assignment.academic_year_id || null,
                                p_class_id: assignment.class_id,
                                p_batch_id: assignment.batch_id || null
                            });

                            const enrolPromise = enrolData ? Promise.resolve({ data: enrolData, error: null }) : supabaseClient
                                .from('student_enrolments')
                                .select('id, roll_no, student_admissions!inner(profiles!student_admissions_profile_id_fkey(full_name, phone, parent_phone))')
                                .eq('class_id', assignment.class_id)
                                .eq('status', 'ACTIVE')
                                .is('deleted_at', null);

                            const [matrixRes, enrolRes] = await Promise.all([matrixPromise, enrolPromise]);

                            if (!enrolData && enrolRes && enrolRes.data) {
                                window._cachedReportEnrollments[assignment.class_id] = enrolRes.data;
                                enrolData = enrolRes.data;
                            }

                            if (!matrixRes.error && matrixRes.data && matrixRes.data.length > 0) {
                                const phoneMap = {};
                                (enrolData || []).forEach(e => {
                                    const prof = e.student_admissions?.profiles || {};
                                    phoneMap[e.id] = {
                                        phone: prof.phone || '',
                                        parent_phone: prof.parent_phone || '',
                                        full_name: prof.full_name || ''
                                    };
                                });

                                const mySubjRows = matrixRes.data.filter(r => r.subject_id === assignment.subject_id);
                                if (mySubjRows.length > 0) {
                                    reportData = mySubjRows.map(r => {
                                        const pInfo = phoneMap[r.student_enrolment_id] || {};
                                        return {
                                            student_id: r.student_enrolment_id,
                                            student_name: r.student_name || pInfo.full_name || 'Student',
                                            roll_no: r.roll_no || '',
                                            total_sessions: parseInt(r.held, 10) || 0,
                                            present_count: parseInt(r.attended, 10) || 0,
                                            phone: pInfo.phone || '',
                                            parent_phone: pInfo.parent_phone || ''
                                        };
                                    });
                                }
                            }
                        } catch (mErr) {
                            console.warn("Matrix report fallback in teacher.js:", mErr);
                        }
                    }

                    if (!reportData || reportData.length === 0) {
                        const { data: rData, error: reportErr } = await supabaseClient
                            .rpc('get_teacher_assignment_report', {
                                p_assignment_id: assignmentId
                            });
                        if (reportErr) throw reportErr;
                        reportData = rData || [];
                    }

                    window._reportDataCache[assignmentId] = reportData;
                } catch (err) {
                    console.error("loadStudentReports error:", err);
                    container.innerHTML = '<div style="padding: 24px; text-align: center; color: var(--danger); font-weight: 700;">Failed to calculate report. Please try again.</div>';
                    return;
                }
            }

            if (!reportData || reportData.length === 0) {
                container.innerHTML = '<div style="padding: 24px; text-align: center; font-weight: 600; color: var(--slate);">No students found in this subject.</div>';
                return;
            }

            const totalSessions = reportData.length > 0 ? (reportData[0].total_sessions || 0) : 0;
            const totalStudents = reportData.length;
            let sumPercent = 0;
            let compliantCount = 0; // >= 75%
            let warningCount = 0;   // 60% <= p < 75%
            let criticalCount = 0;  // < 60%
            
            reportData.forEach(r => {
                const studentTotal = r.total_sessions !== undefined ? r.total_sessions : totalSessions;
                let percent = studentTotal > 0 ? Math.round((r.present_count / studentTotal) * 100) : 0;
                if (percent > 100) percent = 100;
                r._percent = percent;
                r._studentTotal = studentTotal;
                sumPercent += percent;

                if (percent >= 75) {
                    compliantCount++;
                    r._tier = 'compliant';
                } else if (percent >= 60) {
                    warningCount++;
                    r._tier = 'warning';
                } else {
                    criticalCount++;
                    r._tier = 'critical';
                }
            });
            
            const avgPercent = totalStudents > 0 ? Math.round(sumPercent / totalStudents) : 0;
            const compliantPct = totalStudents > 0 ? Math.round((compliantCount / totalStudents) * 100) : 0;
            const warningPct = totalStudents > 0 ? Math.round((warningCount / totalStudents) * 100) : 0;
            const criticalPct = totalStudents > 0 ? Math.round((criticalCount / totalStudents) * 100) : 0;

            window._currentReportRawData = reportData;
            window._currentReportTotalSessions = totalSessions;

            let filteredData = reportData;
            if (filterPct === 'compliant') {
                filteredData = reportData.filter(r => r._percent >= 75);
            } else if (filterPct === 'warning') {
                filteredData = reportData.filter(r => r._percent >= 60 && r._percent < 75);
            } else if (filterPct === 'critical') {
                filteredData = reportData.filter(r => r._percent < 60);
            } else if (filterPct === '75') {
                filteredData = reportData.filter(r => r._percent < 75);
            } else if (filterPct === '60') {
                filteredData = reportData.filter(r => r._percent < 60);
            } else if (filterPct === '50') {
                filteredData = reportData.filter(r => r._percent < 50);
            }

            filteredData.sort((a, b) => String(a.roll_no).localeCompare(String(b.roll_no), undefined, { numeric: true, sensitivity: 'base' }));

            window._reportContactTarget = window._reportContactTarget || 'parent';
            const contactTarget = window._reportContactTarget;
            const isParent = contactTarget === 'parent';

            let html = `
                <div style="padding: 10px 14px; border-bottom: 1px solid var(--border); background: #f8fafc; border-radius: 18px 18px 0 0;">
                    <!-- Compact Top Bar: Title + Inline Metrics (No NAAC/MSBTE text) -->
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                        <span style="font-size: 11px; font-weight: 800; color: #475569; text-transform: uppercase; letter-spacing: 0.5px;">Class Overview</span>
                        <div style="display: flex; align-items: center; gap: 6px; font-size: 11.5px; font-weight: 700;">
                            <span style="color: var(--slate);"><b style="font-size: 13px; font-weight: 800;">${totalStudents}</b> <span style="font-size: 10px; color: var(--text-muted); font-weight: 600;">Students</span></span>
                            <span style="color: #cbd5e1;">&bull;</span>
                            <span style="color: #6366f1;"><b style="font-size: 13px; font-weight: 800;">${totalSessions}</b> <span style="font-size: 10px; color: var(--text-muted); font-weight: 600;">Lectures</span></span>
                            <span style="color: #cbd5e1;">&bull;</span>
                            <span style="color: ${avgPercent >= 75 ? '#16a34a' : (avgPercent >= 60 ? '#d97706' : '#dc2626')};"><b style="font-size: 13px; font-weight: 800;">${avgPercent}%</b> <span style="font-size: 10px; color: var(--text-muted); font-weight: 600;">Avg</span></span>
                        </div>
                    </div>

                    <!-- Visual Continuous Distribution Bar (sleek 5px) -->
                    <div style="height: 5px; background: #e2e8f0; border-radius: 99px; overflow: hidden; display: flex; margin-bottom: 8px;">
                        <div style="width: ${compliantPct}%; background: #16a34a; transition: width 0.4s ease;" title="Compliant (&ge;75%): ${compliantPct}%"></div>
                        <div style="width: ${warningPct}%; background: #f59e0b; transition: width 0.4s ease;" title="Defaulter 1 (60-74%): ${warningPct}%"></div>
                        <div style="width: ${criticalPct}%; background: #ef4444; transition: width 0.4s ease;" title="Critical (<60%): ${criticalPct}%"></div>
                    </div>

                    <!-- Compact Interactive Defaulter Tiers (3 mini pills side by side) -->
                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px;">
                        <div class="report-tier-badge ${filterPct === 'compliant' ? 'selected' : ''}" onclick="applyReportDefaulterTier('compliant')" style="background: ${filterPct === 'compliant' ? '#dcfce7' : '#f0fdf4'}; border: 1.5px solid ${filterPct === 'compliant' ? '#16a34a' : '#bbf7d0'}; border-radius: 8px; padding: 4px 6px; text-align: center; cursor: pointer; transition: all 0.15s;">
                            <div style="font-size: 9px; font-weight: 800; color: #166534; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">&ge;75% Compliant</div>
                            <div style="font-size: 13px; font-weight: 800; color: #15803d; line-height: 1.1; margin-top: 1px;">${compliantCount} <span style="font-size: 9.5px; font-weight: 600; color: #16a34a;">(${compliantPct}%)</span></div>
                        </div>
                        <div class="report-tier-badge ${filterPct === 'warning' ? 'selected' : ''}" onclick="applyReportDefaulterTier('warning')" style="background: ${filterPct === 'warning' ? '#fef3c7' : '#fffbeb'}; border: 1.5px solid ${filterPct === 'warning' ? '#d97706' : '#fde68a'}; border-radius: 8px; padding: 4px 6px; text-align: center; cursor: pointer; transition: all 0.15s;">
                            <div style="font-size: 9px; font-weight: 800; color: #92400e; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">60-74% Defaulter</div>
                            <div style="font-size: 13px; font-weight: 800; color: #b45309; line-height: 1.1; margin-top: 1px;">${warningCount} <span style="font-size: 10px; font-weight: 600; color: #d97706;">(${warningPct}%)</span></div>
                        </div>
                        <div class="report-tier-badge ${filterPct === 'critical' ? 'selected' : ''}" onclick="applyReportDefaulterTier('critical')" style="background: ${filterPct === 'critical' ? '#fee2e2' : '#fef2f2'}; border: 1.5px solid ${filterPct === 'critical' ? '#dc2626' : '#fecaca'}; border-radius: 8px; padding: 4px 6px; text-align: center; cursor: pointer; transition: all 0.15s;">
                            <div style="font-size: 9px; font-weight: 800; color: #991b1b; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">&lt;60% Critical</div>
                            <div style="font-size: 13px; font-weight: 800; color: #dc2626; line-height: 1.1; margin-top: 1px;">${criticalCount} <span style="font-size: 10px; font-weight: 600; color: #ef4444;">(${criticalPct}%)</span></div>
                        </div>
                    </div>
                </div>

                <!-- Students Header Row: Renamed to Students with count, and 2 Switchable Buttons (Parent | Student) -->
                <div style="padding: 10px 14px; font-weight: 800; border-bottom: 1px solid var(--border); color: var(--slate); display: flex; justify-content: space-between; align-items: center; background: white;">
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <span style="font-size: 13.5px; font-weight: 800; color: var(--slate);">Students</span>
                        <span style="font-size: 11px; font-weight: 800; color: #4338ca; background: #e0e7ff; padding: 2px 7px; border-radius: 6px;">${filteredData.length}</span>
                    </div>
                    <!-- Switchable Parent & Student Mode Buttons -->
                    <div style="display: inline-flex; background: #f1f5f9; padding: 2px; border-radius: 8px; border: 1px solid #e2e8f0;">
                        <button type="button" onclick="setReportContactTarget('parent')" style="padding: 4px 11px; border-radius: 6px; border: none; font-size: 11px; font-weight: 800; cursor: pointer; transition: all 0.15s; background: ${isParent ? '#7c3aed' : 'transparent'}; color: ${isParent ? 'white' : '#64748b'}; box-shadow: ${isParent ? '0 2px 6px rgba(124,58,237,0.25)' : 'none'};">
                            Parent
                        </button>
                        <button type="button" onclick="setReportContactTarget('student')" style="padding: 4px 11px; border-radius: 6px; border: none; font-size: 11px; font-weight: 800; cursor: pointer; transition: all 0.15s; background: ${!isParent ? '#7c3aed' : 'transparent'}; color: ${!isParent ? 'white' : '#64748b'}; box-shadow: ${!isParent ? '0 2px 6px rgba(124,58,237,0.25)' : 'none'};">
                            Student
                        </button>
                    </div>
                </div>
                <div style="display: flex; flex-direction: column; padding-bottom: 6px; background: white; border-radius: 0 0 18px 18px;">
            `;

            if (filteredData.length === 0) {
                html += `<div style="padding: 24px 16px; text-align: center; color: var(--text-muted); font-size: 12.5px; font-weight: 600;">No students match the selected filter.</div>`;
            }

            const limit = window.reportPaginationLimit || 30;
            const visibleData = filteredData.slice(0, limit);

            visibleData.forEach(r => {
                const percent = r._percent;
                let color = '#16a34a'; // green
                if (percent < 75) color = '#d97706'; // warning amber
                if (percent < 60) color = '#dc2626'; // critical red
                if (r._studentTotal === 0) color = 'var(--text-muted)';

                const targetPhone = (isParent ? (r.parent_phone || r.parent_mobile || '') : (r.phone || r.mobile || '')).trim();
                const cleanDigits = targetPhone.replace(/\D/g, '');
                const hasPhone = Boolean(cleanDigits);
                const callLink = hasPhone ? `tel:${cleanDigits}` : '#';
                const waLink = hasPhone ? `https://wa.me/91${cleanDigits.slice(-10)}` : '#';
                const targetLabel = isParent ? 'Parent' : 'Student';
                const contactTooltip = hasPhone ? `${targetLabel}: ${targetPhone}` : `No ${targetLabel.toLowerCase()} phone`;

                html += `
                    <div style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9; display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                        <!-- Left: Roll + Info -->
                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1;">
                            <div style="min-width: 28px; height: 28px; border-radius: 7px; background: #f8fafc; border: 1.5px solid #e2e8f0; display: flex; align-items: center; justify-content: center; font-size: 11.5px; font-weight: 800; color: var(--slate); flex-shrink: 0;">
                                ${r.roll_no || '-'}
                            </div>
                            <div style="min-width: 0; flex: 1;">
                                <div style="font-size: 12.5px; font-weight: 800; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.2;">
                                    ${r.student_name || 'Unknown'}
                                </div>
                                <div style="display: flex; align-items: center; gap: 6px; margin-top: 2px;">
                                    <!-- Number e.g. 24/40 without 'Attended:' text -->
                                    <span style="font-size: 11px; font-weight: 800; color: #334155;">${r.present_count || 0}/${r._studentTotal}</span>
                                    <!-- Single small % badge right next to count (Only one % in the row) -->
                                    <span style="font-size: 10px; font-weight: 800; color: ${color}; background: ${color}15; padding: 1px 5px; border-radius: 4px; line-height: 1.2;">${r._studentTotal > 0 ? percent + '%' : '0%'}</span>
                                    <!-- Mini inline progress bar -->
                                    <div style="width: 32px; height: 3.5px; background: #e2e8f0; border-radius: 99px; overflow: hidden; flex-shrink: 0;">
                                        <div style="width: ${r._studentTotal > 0 ? percent : 0}%; height: 100%; background: ${color}; border-radius: 99px;"></div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Right: Action Buttons with vibrant colors and icons (No duplicate % badge!) -->
                        <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
                            <!-- Phone Call Button: Fresh modern blue, crisp icon -->
                            <a href="${callLink}" onclick="if(!'${cleanDigits}') { alert('${targetLabel} mobile not available'); return false; }" title="Call ${contactTooltip}" style="width: 32px; height: 32px; border-radius: 8px; background: #eff6ff; color: #2563eb; display: inline-flex; align-items: center; justify-content: center; text-decoration: none; border: 1.5px solid #bfdbfe; opacity: ${hasPhone ? '1' : '0.35'}; transition: all 0.15s; box-shadow: 0 1px 3px rgba(37,99,235,0.08); flex-shrink: 0;" onmousedown="this.style.transform='scale(0.92)'" onmouseup="this.style.transform='scale(1)'">
                                <i data-lucide="phone" size="14"></i>
                            </a>
                            <!-- WhatsApp Button: Authentic crisp green, vibrant icon -->
                            <a href="${waLink}" target="_blank" onclick="if(!'${cleanDigits}') { alert('${targetLabel} WhatsApp not available'); return false; }" title="WhatsApp ${contactTooltip}" style="width: 32px; height: 32px; border-radius: 8px; background: #f0fdf4; color: #16a34a; display: inline-flex; align-items: center; justify-content: center; text-decoration: none; border: 1.5px solid #86efac; opacity: ${hasPhone ? '1' : '0.35'}; transition: all 0.15s; box-shadow: 0 1px 3px rgba(22,163,74,0.08); flex-shrink: 0;" onmousedown="this.style.transform='scale(0.92)'" onmouseup="this.style.transform='scale(1)'">
                                <i class="fab fa-whatsapp" style="font-size: 15px; color: #16a34a;"></i>
                            </a>
                        </div>
                    </div>
                `;
            });

            if (filteredData.length > limit) {
                html += `
                    <div style="padding: 20px; text-align: center; background: white; border-radius: 0 0 20px 20px;">
                        <button onclick="window.reportPaginationLimit += 30; loadStudentReports(false);" style="background: white; color: var(--primary); border: 2px solid var(--primary); padding: 10px 28px; border-radius: 12px; font-weight: 800; font-size: 13.5px; cursor: pointer; transition: all 0.2s;" onmousedown="this.style.transform='scale(0.96)'" onmouseup="this.style.transform='scale(1)'" onmouseleave="this.style.transform='scale(1)'">
                            Load More (${filteredData.length - limit} remaining)
                        </button>
                    </div>
                `;
            }

            html += `</div>`; // Close list container

            if (totalPages > 1) {
                html += `
                    <div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 4px 2px; margin-top: 6px; border-top: 1px solid #ececec;">
                        <div style="font-size: 11.5px; font-weight: 700; color: #64748b;">
                            Showing <span style="font-weight: 800; color: #1e293b;">${startIdx + 1}–${endIdx}</span> of <span style="font-weight: 800; color: #1e293b;">${totalItems}</span>
                        </div>
                        <div style="display: flex; align-items: center; gap: 4px;">
                            <button type="button" onclick="changeContactsPage('prev')" ${currentPage <= 1 ? 'disabled' : ''} style="width: 30px; height: 30px; border-radius: 8px; border: 1.5px solid #ececec; background: ${currentPage <= 1 ? '#f8fafc' : '#ffffff'}; color: ${currentPage <= 1 ? '#cbd5e1' : '#1e293b'}; display: grid; place-items: center; cursor: ${currentPage <= 1 ? 'not-allowed' : 'pointer'}; box-shadow: ${currentPage <= 1 ? 'none' : '0 2px 4px rgba(60,50,0,.04)'};" title="Previous Page">
                                <i data-lucide="chevron-left" size="14"></i>
                            </button>
                            <span style="font-size: 11px; font-weight: 800; color: #4338ca; background: #eef2ff; border: 1px solid #c7d2fe; padding: 4px 9px; border-radius: 8px; white-space: nowrap;">
                                ${currentPage} / ${totalPages}
                            </span>
                            <button type="button" onclick="changeContactsPage('next')" ${currentPage >= totalPages ? 'disabled' : ''} style="width: 30px; height: 30px; border-radius: 8px; border: 1.5px solid #ececec; background: ${currentPage >= totalPages ? '#f8fafc' : '#ffffff'}; color: ${currentPage >= totalPages ? '#cbd5e1' : '#1e293b'}; display: grid; place-items: center; cursor: ${currentPage >= totalPages ? 'not-allowed' : 'pointer'}; box-shadow: ${currentPage >= totalPages ? 'none' : '0 2px 4px rgba(60,50,0,.04)'};" title="Next Page">
                                <i data-lucide="chevron-right" size="14"></i>
                            </button>
                        </div>
                    </div>
                `;
            }
            container.innerHTML = html;
            if (window.lucide) window.lucide.createIcons();
        }

        window.setReportContactTarget = function(t) {
            window._reportContactTarget = t;
            loadStudentReports(false, false);
        };

        window.applyReportDefaulterTier = function(tier) {
            const sel = document.getElementById('report-filter-pct');
            if (sel) {
                sel.value = (sel.value === tier) ? 'all' : tier;
            }
            loadStudentReports(true, false);
        };

        function switchAttendanceTab(tab, btn) {
            const targetTab = tab || 'take';

            // Update bottom dock menu active state
            const bottomNavEl = document.getElementById('attendance-bottom-nav');
            if (bottomNavEl) {
                bottomNavEl.querySelectorAll('.att-nav-btn').forEach(b => b.classList.remove('active'));
            }
            const activeBtn = btn || document.getElementById('att-tab-' + targetTab);
            if (activeBtn) activeBtn.classList.add('active');

            // View sections
            const takeSec = document.getElementById('take-section');
            const editSec = document.getElementById('edit-section');
            const callSec = document.getElementById('call-section');
            const repSec = document.getElementById('att-report-section');

            if (takeSec) takeSec.style.display = targetTab === 'take' ? 'block' : 'none';
            if (editSec) editSec.style.display = targetTab === 'edit' ? 'block' : 'none';
            if (callSec) callSec.style.display = targetTab === 'call' ? 'block' : 'none';
            if (repSec) repSec.style.display = targetTab === 'report' ? 'block' : 'none';

            // Header title
            const headerTitle = document.getElementById('attendance-hub-header-title');
            if (headerTitle) {
                if (targetTab === 'take') headerTitle.textContent = 'Take Attendance';
                else if (targetTab === 'edit') headerTitle.textContent = 'Attendance History';
                else if (targetTab === 'call') headerTitle.textContent = 'Absentee Call Tasks';
                else if (targetTab === 'report') headerTitle.textContent = 'Attendance % Report';
            }

            // Tab action handlers
            if (targetTab === 'take') {
                if (typeof initAttendanceTimeDefaults === 'function') initAttendanceTimeDefaults();
            } else if (targetTab === 'edit') {
                if (typeof loadEditSessions === 'function') loadEditSessions();
            } else if (targetTab === 'call') {
                if (typeof loadAttendanceCallTasks === 'function') loadAttendanceCallTasks();
            } else if (targetTab === 'report') {
                if (typeof initAttendanceReportTab === 'function') initAttendanceReportTab();
            }

            if (window.lucide) lucide.createIcons();
        }

        // Backward-compatible alias
        function switchTab(tab, btn) {
            switchAttendanceTab(tab, btn);
        }

        // --- ATTENDANCE CALL TASKS (Optimized 2-Step Micro-Fetch, Zero-Waste Egress & Persistent Cache) ---
        window._attCallCache = window._attCallCache || {}; // Cache key: profId_date -> { ts, data }
        window._attCallMode = window._attCallMode || 'P';  // 'P' = Parent, 'S' = Student
        let _lastFetchedAbsentees = [];
        let _attCallFetchSeq = 0; // Sequence counter to prevent race conditions on fast date switches

        function getAttCalledStorageKey(profId, date) {
            return `att_called_${profId || 'user'}_${date}`;
        }

        function loadAttCalledSet(profId, date) {
            try {
                const stored = localStorage.getItem(getAttCalledStorageKey(profId, date));
                return stored ? new Set(JSON.parse(stored)) : new Set();
            } catch (e) {
                return new Set();
            }
        }

        function saveAttCalledSet(profId, date, setObj) {
            try {
                localStorage.setItem(getAttCalledStorageKey(profId, date), JSON.stringify([...setObj]));
            } catch (e) {}
        }

        function setAttendanceCallMode(mode) {
            window._attCallMode = mode;
            const parentBtn = document.getElementById('att-call-mode-parent');
            const studentBtn = document.getElementById('att-call-mode-student');
            if (parentBtn && studentBtn) {
                if (mode === 'P') {
                    parentBtn.style.background = '#ffffff';
                    parentBtn.style.color = '#0f172a';
                    parentBtn.style.fontWeight = '800';
                    parentBtn.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
                    studentBtn.style.background = 'transparent';
                    studentBtn.style.color = '#64748b';
                    studentBtn.style.fontWeight = '700';
                    studentBtn.style.boxShadow = 'none';
                } else {
                    studentBtn.style.background = '#ffffff';
                    studentBtn.style.color = '#0f172a';
                    studentBtn.style.fontWeight = '800';
                    studentBtn.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
                    parentBtn.style.background = 'transparent';
                    parentBtn.style.color = '#64748b';
                    parentBtn.style.fontWeight = '700';
                    parentBtn.style.boxShadow = 'none';
                }
            }
            renderAttendanceCallList();
        }
        window.setAttendanceCallMode = setAttendanceCallMode;

        async function loadAttendanceCallTasks(forceRefresh = false) {
            const dateInput = document.getElementById('att-call-date');
            if (!dateInput) return;
            const today = (window._getLocalYMD ? window._getLocalYMD(new Date()) : new Date().toISOString().split('T')[0]);
            if (!dateInput.value) {
                dateInput.value = today;
                dateInput.max = today;
            }
            const selectedDate = dateInput.value;
            const container = document.getElementById('att-call-list-container');
            if (!container) return;

            // Check Sunday indicator
            const isSunday = new Date(selectedDate + 'T00:00:00').getDay() === 0;
            const sundayBadge = document.getElementById('att-call-sunday-badge');
            if (sundayBadge) {
                sundayBadge.style.display = isSunday ? 'inline-block' : 'none';
            }

            const profId = sessionProfileId || window.sessionProfileId;
            if (!profId) {
                container.innerHTML = '<div style="padding: 30px 20px; text-align: center; color: var(--text-muted); font-size: 13px;">Please log in to view call tasks.</div>';
                return;
            }

            const cacheKey = `${profId}_${selectedDate}`;
            const currentSeq = ++_attCallFetchSeq;

            // 1. In-memory cache check: 90s TTL to prevent unnecessary API requests and reduce bandwidth
            if (!forceRefresh && window._attCallCache[cacheKey]) {
                const cached = window._attCallCache[cacheKey];
                if (Date.now() - cached.ts < 90000) {
                    _lastFetchedAbsentees = cached.data;
                    renderAttendanceCallList();
                    return;
                }
            }

            container.innerHTML = '<div style="padding: 30px 20px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight: 600;"><i class="fa-solid fa-spinner fa-spin" style="margin-right: 6px; color: #6366f1;"></i> Fetching absentee records...</div>';

            try {
                // 2. Step 1: Lightweight point query on attendance_sessions (only 0-4 rows per teacher per day)
                // This eliminates heavy table joins across the entire attendance_records table.
                const { data: sessions, error: sessErr } = await supabaseClient
                    .from('attendance_sessions')
                    .select(`
                        id, attendance_date, start_time, end_time,
                        teacher_assignments!inner (
                            profile_id,
                            subjects ( subject_name ),
                            classes ( class_name ),
                            batches ( batch_name )
                        )
                    `)
                    .eq('attendance_date', selectedDate)
                    .eq('teacher_assignments.profile_id', profId)
                    .is('deleted_at', null);

                if (sessErr) throw sessErr;

                // Abandon if superseded by a newer date selection
                if (currentSeq !== _attCallFetchSeq) return;

                // Zero-waste early exit: If teacher has no sessions on this date, stop immediately.
                // 0 attendance_records queries executed, 0 bytes repeated egress!
                if (!sessions || sessions.length === 0) {
                    _lastFetchedAbsentees = [];
                    window._attCallCache[cacheKey] = { ts: Date.now(), data: [] };
                    renderAttendanceCallList();
                    return;
                }

                const sessionMap = {};
                const sessionIds = [];
                sessions.forEach(s => {
                    sessionIds.push(s.id);
                    const tAssign = s.teacher_assignments || {};
                    sessionMap[s.id] = {
                        subjectName: tAssign.subjects?.subject_name || 'Subject',
                        className: tAssign.classes?.class_name || 'Class',
                        batchName: tAssign.batches?.batch_name || '',
                        date: s.attendance_date,
                        time: s.start_time ? (typeof formatTime12Hr === 'function' ? formatTime12Hr(s.start_time) : s.start_time) : ''
                    };
                });

                // 3. Step 2: Query only ABSENT records for these specific 1-3 session IDs.
                // Directly hits the foreign key B-tree index on attendance_session_id.
                // Payload contains only essential contact columns (65-80% payload size reduction).
                const { data: recs, error: recsErr } = await supabaseClient
                    .from('attendance_records')
                    .select(`
                        id,
                        attendance_session_id,
                        student_enrolment_id,
                        student_enrolments!inner (
                            id,
                            roll_no,
                            student_admissions!inner (
                                profiles!student_admissions_profile_id_fkey (
                                    full_name,
                                    phone,
                                    parent_phone
                                )
                            )
                        )
                    `)
                    .in('attendance_session_id', sessionIds)
                    .eq('status', 'ABSENT')
                    .is('deleted_at', null);

                if (recsErr) throw recsErr;

                if (currentSeq !== _attCallFetchSeq) return;

                // 4. Intelligent deduplication & multi-lecture grouping per student
                const studentMap = new Map();
                (recs || []).forEach(r => {
                    const enrolId = r.student_enrolment_id;
                    const sess = sessionMap[r.attendance_session_id] || {};
                    const prof = r.student_enrolments?.student_admissions?.profiles || {};

                    if (!studentMap.has(enrolId)) {
                        studentMap.set(enrolId, {
                            id: r.id,
                            enrolId: enrolId,
                            name: prof.full_name || 'Student',
                            rollNo: r.student_enrolments?.roll_no || '',
                            phone: prof.phone || '',
                            parentPhone: prof.parent_phone || '',
                            subjectName: sess.subjectName || 'Subject',
                            className: sess.className || 'Class',
                            batchName: sess.batchName || '',
                            date: sess.date || selectedDate,
                            time: sess.time || '',
                            lecturesCount: 1
                        });
                    } else {
                        const existing = studentMap.get(enrolId);
                        existing.lecturesCount += 1;
                        if (!existing.subjectName.includes(sess.subjectName)) {
                            existing.subjectName += `, ${sess.subjectName}`;
                        }
                    }
                });

                _lastFetchedAbsentees = Array.from(studentMap.values()).sort((a, b) => {
                    return (parseInt(a.rollNo, 10) || 0) - (parseInt(b.rollNo, 10) || 0);
                });

                // Save to cache
                window._attCallCache[cacheKey] = { ts: Date.now(), data: _lastFetchedAbsentees };

                renderAttendanceCallList();
            } catch (err) {
                console.error('Error loading absentee call tasks:', err);
                if (currentSeq === _attCallFetchSeq) {
                    container.innerHTML = `<div style="padding: 24px; text-align: center; color: #ef4444; font-size: 13px; font-weight: 600;">Failed to load absentees: ${err.message || 'Network error'}</div>`;
                }
            }
        }
        window.loadAttendanceCallTasks = loadAttendanceCallTasks;

        function toggleStudentCalled(enrolId, stuName) {
            const dateInput = document.getElementById('att-call-date');
            const selectedDate = dateInput ? dateInput.value : '';
            const profId = sessionProfileId || window.sessionProfileId;

            const calledSet = loadAttCalledSet(profId, selectedDate);
            const key = 'call_' + enrolId;

            if (calledSet.has(key)) {
                calledSet.delete(key);
            } else {
                calledSet.add(key);
                if (typeof showToast === 'function') showToast(`Marked ${stuName} as called`, 'success');
            }

            saveAttCalledSet(profId, selectedDate, calledSet);
            renderAttendanceCallList();
        }
        window.toggleStudentCalled = toggleStudentCalled;

        function markStudentAsCalledDirect(enrolId) {
            const dateInput = document.getElementById('att-call-date');
            const selectedDate = dateInput ? dateInput.value : '';
            const profId = sessionProfileId || window.sessionProfileId;

            const calledSet = loadAttCalledSet(profId, selectedDate);
            calledSet.add('call_' + enrolId);
            saveAttCalledSet(profId, selectedDate, calledSet);
            setTimeout(renderAttendanceCallList, 250);
        }
        window.markStudentAsCalledDirect = markStudentAsCalledDirect;

        function renderAttendanceCallList() {
            const container = document.getElementById('att-call-list-container');
            const totalCntEl = document.getElementById('att-call-total-cnt');
            const doneCntEl = document.getElementById('att-call-done-cnt');
            const pendingCntEl = document.getElementById('att-call-pending-cnt');
            if (!container) return;

            const dateInput = document.getElementById('att-call-date');
            const selectedDate = dateInput ? dateInput.value : '';
            const profId = sessionProfileId || window.sessionProfileId;
            const calledSet = loadAttCalledSet(profId, selectedDate);

            const mode = window._attCallMode || 'P';
            const absList = _lastFetchedAbsentees || [];

            let calledCount = 0;
            absList.forEach(s => {
                if (calledSet.has('call_' + s.enrolId)) calledCount++;
            });
            const pendingCount = Math.max(0, absList.length - calledCount);

            if (totalCntEl) totalCntEl.textContent = absList.length;
            if (doneCntEl) doneCntEl.textContent = calledCount;
            if (pendingCntEl) pendingCntEl.textContent = pendingCount;

            if (absList.length === 0) {
                const isSunday = selectedDate ? (new Date(selectedDate + 'T00:00:00').getDay() === 0) : false;
                container.innerHTML = `
                    <div style="background: white; border-radius: 18px; padding: 40px 20px; text-align: center; border: 1px solid var(--border); box-shadow: 0 4px 16px rgba(0,0,0,0.02);">
                        <div style="width: 54px; height: 54px; border-radius: 16px; background: #ecfdf5; display: inline-grid; place-items: center; color: #059669; font-size: 22px; margin-bottom: 12px;">
                            <i class="fa-solid fa-circle-check"></i>
                        </div>
                        <h3 style="margin: 0 0 6px; font-size: 16px; font-weight: 800; color: var(--slate);">${isSunday ? 'Sunday — No Lectures Held' : 'No Absentees!'}</h3>
                        <p style="margin: 0; font-size: 13px; color: var(--text-muted); font-weight: 600;">${isSunday ? 'No sessions were scheduled or recorded on this Sunday.' : 'All students attended or no sessions were recorded for this date.'}</p>
                    </div>
                `;
                return;
            }

            let html = '<div style="display: flex; flex-direction: column; gap: 10px;">';
            absList.forEach(s => {
                const phoneNum = mode === 'P' ? (s.parentPhone || s.phone) : (s.phone || s.parentPhone);
                const isCalled = calledSet.has('call_' + s.enrolId);
                const rawDigits = phoneNum ? ('' + phoneNum).replace(/\D/g, '') : '';
                const cleanPhone = rawDigits.length === 10 ? '91' + rawDigits : rawDigits;
                const encodedMsg = encodeURIComponent(`Dear Parent/Student, this is from College regarding attendance on ${s.date}. Your ward ${s.name} was marked ABSENT for ${s.subjectName}. Please ensure regular attendance.`);
                const waLink = `https://wa.me/${cleanPhone}?text=${encodedMsg}`;
                const initial = (s.name || 'S').trim()[0].toUpperCase();

                html += `
                    <div style="background: white; border-radius: 16px; padding: 14px 16px; border: 1px solid ${isCalled ? '#bbf7d0' : 'var(--border)'}; box-shadow: 0 2px 8px rgba(0,0,0,0.02); display: flex; align-items: center; gap: 12px; transition: all 0.2s; ${isCalled ? 'background: #f0fdf4;' : ''}">
                        <div style="width: 42px; height: 42px; border-radius: 12px; background: ${isCalled ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #f43f5e, #e11d48)'}; color: white; display: grid; place-items: center; font-weight: 800; font-size: 16px; flex-shrink: 0; box-shadow: 0 3px 8px rgba(244,63,94,0.25);">
                            ${initial}
                        </div>
                        <div style="flex: 1; min-width: 0;">
                            <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 2px;">
                                <h4 style="margin: 0; font-size: 14px; font-weight: 800; color: var(--slate); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${s.name}</h4>
                                ${s.rollNo ? `<span style="font-size: 10.5px; font-weight: 800; background: #f1f5f9; color: #475569; padding: 1px 6px; border-radius: 5px; flex-shrink: 0;">Roll ${s.rollNo}</span>` : ''}
                                ${s.lecturesCount > 1 ? `<span style="font-size: 10px; font-weight: 800; background: #fee2e2; color: #dc2626; padding: 1px 6px; border-radius: 5px; flex-shrink: 0;">${s.lecturesCount} Lectures</span>` : ''}
                            </div>
                            <div style="font-size: 11.5px; color: var(--text-muted); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                <span>${s.subjectName}</span> &bull; <span>${s.className} ${s.batchName ? '(' + s.batchName + ')' : ''}</span>
                            </div>
                            <div style="font-size: 11px; font-weight: 700; color: #64748b; margin-top: 2px;">
                                <i class="fa-solid ${mode === 'P' ? 'fa-user-group' : 'fa-user'}" style="margin-right: 4px; font-size: 10px;"></i>
                                ${mode === 'P' ? 'Parent: ' : 'Student: '} <span style="color: #0f172a;">${phoneNum || 'No number on file'}</span>
                            </div>
                        </div>
                        <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
                            ${phoneNum ? `
                                <a href="tel:${rawDigits}" onclick="markStudentAsCalledDirect('${s.enrolId}')" title="Direct Call" style="width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; text-decoration: none; font-size: 13px; transition: all 0.2s; ${isCalled ? 'background: #d1fae5; color: #047857; border: 1px solid #a7f3d0;' : 'background: #f8fafc; color: #0284c7; border: 1px solid #e0f2fe;'}">
                                    <i class="fa-solid fa-phone"></i>
                                </a>
                                <a href="${waLink}" target="_blank" onclick="markStudentAsCalledDirect('${s.enrolId}')" title="WhatsApp Notice" style="width: 36px; height: 36px; border-radius: 10px; background: #25D366; color: white; display: grid; place-items: center; text-decoration: none; font-size: 14px; box-shadow: 0 2px 6px rgba(37,211,102,0.3); transition: all 0.2s;">
                                    <i class="fa-brands fa-whatsapp"></i>
                                </a>
                            ` : ''}
                            <button type="button" onclick="toggleStudentCalled('${s.enrolId}', '${s.name.replace(/'/g, "\\'")}')" title="${isCalled ? 'Mark Pending' : 'Mark Called'}" style="width: 36px; height: 36px; border-radius: 10px; border: 1px solid ${isCalled ? '#a7f3d0' : '#e2e8f0'}; background: ${isCalled ? '#10b981' : '#ffffff'}; color: ${isCalled ? '#ffffff' : '#94a3b8'}; cursor: pointer; display: grid; place-items: center; font-size: 13px; transition: all 0.2s;">
                                <i class="fa-solid fa-check"></i>
                            </button>
                        </div>
                    </div>
                `;
            });
            html += '</div>';
            container.innerHTML = html;
        }

        // --- ATTENDANCE REPORT & DEFAULTERS ---
        function toggleAttRepModal() {
            const modal = document.getElementById('att-rep-assignment-modal');
            if (!modal) return;
            modal.style.display = (modal.style.display === 'none' || modal.style.display === '') ? 'flex' : 'none';
        }

        function initAttendanceReportTab() {
            const grid = document.getElementById('att-rep-assignment-grid');
            if (!grid) return;
            const assignments = window.teacherAssignments || [];
            grid.innerHTML = '';

            if (assignments.length === 0) {
                grid.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px;">No subjects found</div>';
                return;
            }

            assignments.forEach((a, index) => {
                const title = a.subjects?.subject_name || 'Subject';
                const className = a.classes?.class_name || 'Class';
                const sem = a.semesters?.semester_name || 'N/A';
                const batchName = a.batches?.batch_name || 'All Batches';

                const card = document.createElement('div');
                card.className = 'subject-sel-card';
                card.style.cssText = 'padding: 12px 14px; background: white; border: 1.5px solid var(--border); border-radius: 14px; cursor: pointer; display: flex; align-items: center; justify-content: space-between; transition: all 0.2s;';
                card.innerHTML = `
                    <div style="flex: 1; min-width: 0;">
                        <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 2px;">
                            <h4 style="margin: 0; font-size: 14px; font-weight: 800; color: var(--slate); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</h4>
                            <span style="font-size: 9.5px; font-weight: 800; background: linear-gradient(135deg, #0284c7, #38bdf8); color: white; padding: 1px 6px; border-radius: 4px; text-transform: uppercase;">${batchName}</span>
                        </div>
                        <span style="font-size: 11.5px; font-weight: 600; color: var(--text-muted);">${className} &bull; ${formatSemBadge(sem)}</span>
                    </div>
                    <i class="fa-solid fa-chevron-right" style="color: #94a3b8; font-size: 12px;"></i>
                `;
                card.onclick = () => {
                    const trigContent = document.getElementById('att-rep-assignment-trigger-content');
                    if (trigContent) {
                        trigContent.innerHTML = `
                            <h4 style="margin: 0; font-size: 14px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title} <span style="font-size: 10px; color: #0284c7;">(${batchName})</span></h4>
                            <span style="font-size: 11.5px; font-weight: 600; color: var(--text-muted);">${className} &bull; ${formatSemBadge(sem)}</span>
                        `;
                    }
                    document.getElementById('att-rep-assignment').value = a.id;
                    toggleAttRepModal();
                    runAttendanceReportSection();
                };
                grid.appendChild(card);
                if (index === 0 && !document.getElementById('att-rep-assignment').value) {
                    card.click();
                }
            });
        }

        async function runAttendanceReportSection() {
            const assignId = document.getElementById('att-rep-assignment')?.value;
            const container = document.getElementById('att-rep-list-container');
            const summaryBar = document.getElementById('att-rep-summary-bar');
            const filterPct = document.getElementById('att-rep-filter-pct')?.value || 'all';
            if (!container) return;

            if (!assignId) {
                container.innerHTML = '<div style="padding: 30px 20px; text-align: center; color: var(--text-muted); font-size: 13px;">Please select a subject first.</div>';
                if (summaryBar) summaryBar.style.display = 'none';
                return;
            }

            container.innerHTML = '<div style="padding: 30px 20px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight: 600;"><i class="fa-solid fa-spinner fa-spin" style="margin-right: 6px;"></i> Calculating student attendance analytics...</div>';

            try {
                const assignment = (window.teacherAssignments || []).find(a => a.id === assignId);
                let reportData = [];

                // Egress & Performance Guard: Check in-memory analytics cache first
                window._cachedAttendanceReportData = window._cachedAttendanceReportData || {};
                if (!forceRefresh && window._cachedAttendanceReportData[assignId]) {
                    reportData = window._cachedAttendanceReportData[assignId];
                } else if (assignment && assignment.class_id && assignment.subject_id) {
                    try {
                        const [matrixRes, enrolRes] = await Promise.all([
                            supabaseClient.rpc('get_academic_attendance_matrix', {
                                p_institute_id: sessionInstituteId || null,
                                p_year_id: assignment.academic_year_id || null,
                                p_class_id: assignment.class_id,
                                p_batch_id: assignment.batch_id || null
                            }),
                            supabaseClient
                                .from('student_enrolments')
                                .select('id, roll_no, student_admissions!inner(profiles!student_admissions_profile_id_fkey(full_name, phone, parent_phone))')
                                .eq('class_id', assignment.class_id)
                                .eq('status', 'ACTIVE')
                                .is('deleted_at', null)
                        ]);

                        if (!matrixRes.error && matrixRes.data && matrixRes.data.length > 0) {
                            const phoneMap = {};
                            (enrolRes.data || []).forEach(e => {
                                const prof = e.student_admissions?.profiles || {};
                                phoneMap[e.id] = {
                                    phone: prof.phone || '',
                                    parent_phone: prof.parent_phone || '',
                                    full_name: prof.full_name || ''
                                };
                            });

                            const mySubjRows = matrixRes.data.filter(r => r.subject_id === assignment.subject_id);
                            if (mySubjRows.length > 0) {
                                reportData = mySubjRows.map(r => {
                                    const pInfo = phoneMap[r.student_enrolment_id] || {};
                                    return {
                                        student_id: r.student_enrolment_id,
                                        student_name: r.student_name || pInfo.full_name || 'Student',
                                        roll_no: r.roll_no || '',
                                        total_sessions: parseInt(r.held, 10) || 0,
                                        present_count: parseInt(r.attended, 10) || 0,
                                        phone: pInfo.phone || '',
                                        parent_phone: pInfo.parent_phone || ''
                                    };
                                });
                            }
                        }
                    } catch (mErr) {
                        console.warn('Matrix fallback in att-report:', mErr);
                    }
                }

                // Fallback direct count if matrix had no rows
                if (reportData.length === 0 && assignment) {
                    const { data: sessions } = await supabaseClient
                        .from('attendance_sessions')
                        .select('id')
                        .eq('teacher_assignment_id', assignId)
                        .is('deleted_at', null);

                    const sessionIds = (sessions || []).map(s => s.id);
                    const totalHeld = sessionIds.length;

                    const { data: students } = await supabaseClient
                        .from('student_enrolments')
                        .select('id, roll_no, student_admissions!inner(profiles!student_admissions_profile_id_fkey(full_name, phone, parent_phone))')
                        .eq('class_id', assignment.class_id)
                        .eq('status', 'ACTIVE')
                        .is('deleted_at', null);

                    let presentCounts = {};
                    if (sessionIds.length > 0) {
                        const { data: recs } = await supabaseClient
                            .from('attendance_records')
                            .select('student_enrolment_id')
                            .in('attendance_session_id', sessionIds)
                            .eq('status', 'PRESENT')
                            .is('deleted_at', null);
                        (recs || []).forEach(r => {
                            presentCounts[r.student_enrolment_id] = (presentCounts[r.student_enrolment_id] || 0) + 1;
                        });
                    }

                    reportData = (students || []).map(s => {
                        const prof = s.student_admissions?.profiles || {};
                        return {
                            student_id: s.id,
                            student_name: prof.full_name || 'Student',
                            roll_no: s.roll_no || '',
                            total_sessions: totalHeld,
                            present_count: presentCounts[s.id] || 0,
                            phone: prof.phone || '',
                            parent_phone: prof.parent_phone || ''
                        };
                    });
                }

                // Calculate percentages
                let totalStudents = reportData.length;
                let sumPct = 0;
                let maxHeld = 0;
                let defaultersCount = 0;

                reportData.forEach(r => {
                    r.pct = r.total_sessions > 0 ? Math.round((r.present_count / r.total_sessions) * 100) : 0;
                    sumPct += r.pct;
                    if (r.total_sessions > maxHeld) maxHeld = r.total_sessions;
                    if (r.pct < 75) defaultersCount++;
                });

                const avgPct = totalStudents > 0 ? Math.round(sumPct / totalStudents) : 0;

                // Cache calculated analytics report in memory
                if (reportData.length > 0) {
                    window._cachedAttendanceReportData[assignId] = reportData;
                }

                if (summaryBar) {
                    summaryBar.style.display = 'grid';
                    document.getElementById('att-rep-avg-pct').textContent = avgPct + '%';
                    document.getElementById('att-rep-lectures-cnt').textContent = maxHeld;
                    document.getElementById('att-rep-defaulter-cnt').textContent = defaultersCount;
                }

                // Filter data
                let filtered = reportData;
                if (filterPct === '75') filtered = reportData.filter(r => r.pct < 75);
                else if (filterPct === '60') filtered = reportData.filter(r => r.pct < 60);
                else if (filterPct === '50') filtered = reportData.filter(r => r.pct < 50);

                // Sort by roll no
                filtered.sort((a, b) => (parseInt(a.roll_no, 10) || 0) - (parseInt(b.roll_no, 10) || 0));

                if (filtered.length === 0) {
                    container.innerHTML = '<div style="padding: 30px 20px; text-align: center; color: var(--text-muted); font-size: 13px;">No students match the selected filter.</div>';
                    return;
                }

                let html = '<div style="display: flex; flex-direction: column;">';
                filtered.forEach((s, idx) => {
                    const isDefaulter = s.pct < 75;
                    const badgeBg = s.pct >= 75 ? '#dcfce7' : (s.pct >= 60 ? '#fef3c7' : '#fee2e2');
                    const badgeColor = s.pct >= 75 ? '#15803d' : (s.pct >= 60 ? '#b45309' : '#dc2626');
                    const isLast = idx === filtered.length - 1;

                    html += `
                        <div style="padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; ${isLast ? '' : 'border-bottom: 1px solid #f1f5f9;'}">
                            <div style="display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1;">
                                <div style="width: 34px; height: 34px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; display: grid; place-items: center; font-weight: 800; font-size: 13px; color: #475569; flex-shrink: 0;">
                                    ${s.roll_no || '#'}
                                </div>
                                <div style="min-width: 0; flex: 1;">
                                    <div style="display: flex; align-items: center; gap: 6px;">
                                        <h4 style="margin: 0; font-size: 13.5px; font-weight: 800; color: var(--slate); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${s.student_name}</h4>
                                        ${isDefaulter ? '<span style="font-size: 9px; font-weight: 800; background: #fee2e2; color: #ef4444; padding: 1px 5px; border-radius: 4px; text-transform: uppercase;">Defaulter</span>' : ''}
                                    </div>
                                    <div style="font-size: 11.5px; color: var(--text-muted); font-weight: 600;">Attended ${s.present_count} / ${s.total_sessions} lectures</div>
                                </div>
                            </div>
                            <div style="display: flex; align-items: center; gap: 10px; flex-shrink: 0;">
                                <div style="padding: 4px 10px; border-radius: 8px; font-weight: 800; font-size: 13px; background: ${badgeBg}; color: ${badgeColor};">
                                    ${s.pct}%
                                </div>
                            </div>
                        </div>
                    `;
                });
                html += '</div>';
                container.innerHTML = html;
            } catch (err) {
                console.error('Error loading attendance report section:', err);
                container.innerHTML = `<div style="padding: 24px; text-align: center; color: #ef4444; font-size: 13px;">Error: ${err.message || 'Failed to load report'}</div>`;
            }
        }

        async function loadTeacherHistory() {
            const start = document.getElementById('history-start-date').value;
            const end = document.getElementById('history-end-date').value;
            const container = document.getElementById('history-results-container');

            if (!start || !end) {
                container.innerHTML = '<div style="color:var(--danger); text-align:center; padding: 20px;">Please select both From and To dates.</div>';
                return;
            }

            const startDate = new Date(start);
            const endDate = new Date(end);
            const diffTime = Math.abs(endDate - startDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (startDate > endDate) {
                container.innerHTML = '<div style="color:var(--danger); text-align:center; padding: 20px;">From Date cannot be after To Date.</div>';
                return;
            }

            if (diffDays > 10) {
                container.innerHTML = '<div style="color:var(--danger); text-align:center; padding: 20px;">Please select a maximum range of 10 days.</div>';
                return;
            }

            container.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding: 20px;">Fetching highly-optimized records...</div>';

            try {
                const { data, error } = await supabaseClient.rpc('get_teacher_lecture_records', {
                    p_profile_id: sessionProfileId,
                    p_start_date: start,
                    p_end_date: end
                });

                if (error) throw error;

                if (!data || data.length === 0) {
                    container.innerHTML = '<div class="empty-state">No lectures found in this date range.</div>';
                    return;
                }

                let html = '<div style="font-weight: 700; color: var(--slate); margin-bottom: 16px; font-size: 15px;">Total Lectures: <span style="color: var(--primary);">' + data.length + '</span></div>';

                data.forEach(row => {
                    const timeStr = (row.start_time && row.end_time) ? `${formatTime12Hr(row.start_time)} - ${formatTime12Hr(row.end_time)}` : 'N/A';
                    const dateObj = new Date(row.attendance_date);
                    const options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' };
                    const dateStr = dateObj.toLocaleDateString(undefined, options);
                    
                    html += `
                        <div style="border: 1px solid var(--border); border-radius: 12px; padding: 16px; margin-bottom: 12px; background: var(--white); box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
                            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; border-bottom: 1px solid #f3f4f6; padding-bottom: 12px;">
                                <div style="font-weight: 800; color: var(--slate); font-size: 15px;">${row.subject_name || 'Unknown'}</div>
                                <div style="font-size: 12px; color: var(--primary); background: #eff6ff; padding: 4px 10px; border-radius: 20px; font-weight: 700;">${dateStr}</div>
                            </div>
                            <div style="font-size: 13px; color: var(--text-main); margin-bottom: 10px; font-weight: 600;">
                                <i data-lucide="users" size="14" style="vertical-align: middle; margin-right: 6px; color: var(--text-muted);"></i> ${row.class_name || 'N/A'} ${row.batch_name ? '(' + row.batch_name + ')' : ''}
                            </div>
                            <div style="font-size: 13px; color: var(--text-main); margin-bottom: 16px; font-weight: 600;">
                                <i data-lucide="clock" size="14" style="vertical-align: middle; margin-right: 6px; color: var(--text-muted);"></i> ${timeStr}
                            </div>
                            <div style="display: flex; gap: 12px; font-size: 13px; font-weight: 700;">
                                <div style="flex: 1; text-align: center; color: var(--green); background: rgba(16,185,129,0.05); padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(16,185,129,0.1);">
                                    Present: ${row.total_present}
                                </div>
                                <div style="flex: 1; text-align: center; color: var(--red); background: rgba(239,68,68,0.05); padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(239,68,68,0.1);">
                                    Absent: ${row.total_absent}
                                </div>
                            </div>
                        </div>
                    `;
                });

                container.innerHTML = html;
                lucide.createIcons();

            } catch(e) {
                console.error(e);
                container.innerHTML = '<div style="color:var(--danger); text-align:center; padding: 20px;">Failed to load records. Ensure SQL is run in Supabase.</div>';
            }
        }
        let isMarkingReadOnly = false;
        async function openMarkingView(mode, contextOverride = null, sessionId = null, assignmentId = null, isReadOnly = false, timeOverride = null, dateOverride = null) {
            let start = null;
            let end = null;
            
            if (mode === 'take') {
                const assignSelect = document.getElementById('take-assignment');
                if (!assignSelect.value) {
                    showToast('Please select a subject!', 'error');
                    return;
                }

                function getTimeFromSelects(prefix) {
                    let h = parseInt(document.getElementById(prefix + '-h').value, 10);
                    const m = document.getElementById(prefix + '-m').value;
                    const ampm = document.getElementById(prefix + '-ampm').value;
                    if (ampm === 'PM' && h !== 12) h += 12;
                    if (ampm === 'AM' && h === 12) h = 0;
                    return h.toString().padStart(2, '0') + ':' + m;
                }

                // Auto-solve teacher mistake before validation:
                const sHVal = parseInt(document.getElementById('take-start-h').value, 10);
                const sAmpmVal = document.getElementById('take-start-ampm').value;
                const eHVal = parseInt(document.getElementById('take-end-h').value, 10);
                const eAmpmVal = document.getElementById('take-end-ampm').value;

                // If Start is 11 AM (or morning) and End is 12 -> 12 is PM (12 Noon), not AM!
                if (sAmpmVal === 'AM' && (eHVal === 12 || (eHVal < sHVal && eHVal <= 6)) && eAmpmVal === 'AM') {
                    setAttendanceAmPm('take-end', 'PM');
                }

                start = getTimeFromSelects('take-start');
                end = getTimeFromSelects('take-end');

                // If end is not after start, auto-solve it by advancing end time by 1 hour instead of erroring!
                if (start >= end) {
                    autoAdjustAttendanceEndTime();
                    start = getTimeFromSelects('take-start');
                    end = getTimeFromSelects('take-end');
                }

                if (start >= end) {
                    showToast('Error: End time must be later than Start time!', 'error');
                    return;
                }
            }

            isMarkingReadOnly = isReadOnly;
            smartPush('attendance-marking');
            currentAttendanceMode = mode;
            attendanceHomeView.style.display = 'none';
            attendanceMarkingView.style.display = 'block';
            window.scrollTo(0, 0);

            const submitBtn = document.getElementById('final-submit-btn');
            const contextCard = document.getElementById('marking-context-card');
            const studentListContainer = document.querySelector('.student-list');
            document.getElementById('marking-student-count').innerText = "0";

            const delHeaderBtn = document.getElementById('marking-delete-session-btn');
            if (delHeaderBtn) {
                delHeaderBtn.style.display = (mode === 'edit') ? 'inline-flex' : 'none';
            }

            studentListContainer.innerHTML = '<div style="padding: 20px; text-align: center;">Loading students...</div>';
            submitBtn.disabled = true;
            submitBtn.innerText = "Save";

            if (mode === 'take') {

                const assignSelect = document.getElementById('take-assignment');
                currentAssignmentId = assignSelect.value;
                const assignmentObj = window.teacherAssignments ? window.teacherAssignments.find(a => a.id === currentAssignmentId) : null;
                const assignmentName = assignmentObj ? `${assignmentObj.subjects?.subject_name} • ${assignmentObj.classes?.class_name} • Sem: ${assignmentObj.semesters?.semester_name || 'N/A'} (${assignmentObj.batches?.batch_name || 'All'})` : '';
                const date = document.getElementById('take-date').value;

                const subjTitle = assignmentObj?.subjects?.subject_name || (assignmentName.split('•')[0] || 'Subject').trim();
                const clsName = assignmentObj?.classes?.class_name || 'Class';
                const semName = assignmentObj?.semesters?.semester_name || '';
                const batchName = assignmentObj?.batches?.batch_name || 'All Batches';

                const formatTimeDisplay = (timeStr) => {
                    if (!timeStr) return '';
                    const [hourStr, minStr] = timeStr.split(':');
                    let hour = parseInt(hourStr, 10);
                    const ampm = hour >= 12 ? 'PM' : 'AM';
                    hour = hour % 12 || 12;
                    return `${hour}:${minStr} ${ampm}`;
                };

                const timeDisplay = `${formatTimeDisplay(start)} - ${formatTimeDisplay(end)}`;

                contextCard.innerHTML = `
                    <div style="background: white; border-radius: 16px; padding: 12px 14px; border: 1.5px solid #ececec; box-shadow: 0 4px 18px rgba(15, 23, 42, 0.04);">
                        <!-- Top of div: Date & Timing 50% small badges -->
                        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 9px; padding-bottom: 7px; border-bottom: 1px solid #f1f5f9;">
                            <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 2px 7px; display: inline-flex; align-items: center; gap: 4.5px;">
                                    <i class="fa-solid fa-calendar-days" style="font-size: 9.5px; color: #0284c7;"></i>
                                    <span style="font-size: 10px; font-weight: 800; color: #0f172a; font-family: 'Manrope', sans-serif;">${date}</span>
                                </div>
                                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 2px 7px; display: inline-flex; align-items: center; gap: 4.5px;">
                                    <i class="fa-solid fa-clock" style="font-size: 9.5px; color: #7c3aed;"></i>
                                    <span style="font-size: 10px; font-weight: 800; color: #0f172a; font-family: 'Manrope', sans-serif;">${timeDisplay}</span>
                                </div>
                            </div>
                        </div>
                        <!-- Main: Icon + Subject & Batch side by side, Class & Sem below -->
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <div style="width: 38px; height: 38px; border-radius: 11px; background: linear-gradient(135deg, #0284c7, #2563eb); color: white; display: grid; place-items: center; box-shadow: 0 3px 8px rgba(2, 132, 199, 0.22); flex-shrink: 0;">
                                <i class="fa-solid fa-book-open" style="font-size: 15px;"></i>
                            </div>
                            <div style="flex: 1; min-width: 0;">
                                <!-- Line 1: Subject and Batch side by side -->
                                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                    <h3 style="font-size: 15px; font-weight: 800; color: #0f172a; margin: 0; font-family: 'Manrope', sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; letter-spacing: -0.2px;">${subjTitle}</h3>
                                    <span style="background: #f0fdf4; color: #16a34a; padding: 1.5px 7px; border-radius: 5px; font-size: 10px; font-weight: 800; border: 1px solid #bbf7d0;">${batchName}</span>
                                </div>
                                <!-- Line 2 (below): Class and Semester -->
                                <div style="display: flex; gap: 5px; align-items: center; margin-top: 3px;">
                                    <span style="background: #eff6ff; color: #2563eb; padding: 1.5px 7px; border-radius: 5px; font-size: 10px; font-weight: 800; border: 1px solid #dbeafe;">${clsName}</span>
                                    ${semName ? `<span style="background: #f5f3ff; color: #7c3aed; padding: 1.5px 7px; border-radius: 5px; font-size: 10px; font-weight: 800; border: 1px solid #ede9fe;">${formatSemBadge(semName)}</span>` : ''}
                                </div>
                            </div>
                        </div>
                    </div>
                `;
                if(window.lucide) window.lucide.createIcons();

                // 1 Attendance session = 1 Lecture count (time duration does not affect lecture count)
                pendingTakeData = {
                    teacher_assignment_id: currentAssignmentId,
                    attendance_date: date,
                    start_time: start + ':00',
                    end_time: end + ':00',
                    lecture_count: 1,
                    status: 'COMPLETED'
                };

                await fetchAndRenderStudents(currentAssignmentId);
            } else {
                const titleElement = document.getElementById('marking-title-header');
                if(titleElement) titleElement.innerText = isMarkingReadOnly ? "View Attendance" : "Edit Attendance";
                const submitBtn = document.getElementById('final-submit-btn');
                if(submitBtn) submitBtn.innerText = "Save";

                activeSessionId = sessionId;
                currentAssignmentId = assignmentId;
                pendingTakeData = null;

                const cachedSession = (window._editSessionsCache && sessionId) ? window._editSessionsCache[sessionId] : null;
                const assignmentObj = window.teacherAssignments ? window.teacherAssignments.find(a => a.id === (assignmentId || cachedSession?.teacher_assignment_id)) : null;

                let subjTitle = 'Subject';
                let clsName = 'Class';
                let semName = '';
                let batchName = 'All Batches';

                if (assignmentObj) {
                    subjTitle = assignmentObj.subjects?.subject_name || subjTitle;
                    clsName = assignmentObj.classes?.class_name || clsName;
                    semName = assignmentObj.semesters?.semester_name || semName;
                    batchName = assignmentObj.batches?.batch_name || batchName;
                } else if (cachedSession && cachedSession.teacher_assignments) {
                    const assign = cachedSession.teacher_assignments;
                    subjTitle = assign.subjects?.subject_name || subjTitle;
                    clsName = assign.classes?.class_name || clsName;
                    semName = assign.semesters?.semester_name || semName;
                    batchName = assign.batches?.batch_name || batchName;
                } else if (contextOverride) {
                    const parts = contextOverride.split('•').map(s => s.trim());
                    subjTitle = parts[0] || 'Subject';
                    if (parts[1]) clsName = parts[1];
                    if (parts[2]) {
                        const m = parts[2].match(/(.*?)\((.*?)\)/);
                        if (m) {
                            semName = m[1].trim();
                            batchName = m[2].trim();
                        } else {
                            semName = parts[2];
                        }
                    }
                }

                const dateInput = document.getElementById('edit-date');
                const sessionDate = dateOverride || cachedSession?.attendance_date || (dateInput ? dateInput.value : '') || new Date().toISOString().split('T')[0];

                let timeDisplay = timeOverride || '';
                if (!timeDisplay && cachedSession && cachedSession.start_time && cachedSession.end_time) {
                    timeDisplay = `${formatTime12Hr(cachedSession.start_time)} - ${formatTime12Hr(cachedSession.end_time)}`;
                }
                if (!timeDisplay) timeDisplay = 'Scheduled';

                const contextCard = document.getElementById('marking-context-card');
                contextCard.innerHTML = `
                    <div style="background: white; border-radius: 16px; padding: 12px 14px; border: 1.5px solid #ececec; box-shadow: 0 4px 18px rgba(15, 23, 42, 0.04);">
                        <!-- Top of div: Date & Timing 50% small badges -->
                        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 9px; padding-bottom: 7px; border-bottom: 1px solid #f1f5f9;">
                            <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 2px 7px; display: inline-flex; align-items: center; gap: 4.5px;">
                                    <i class="fa-solid fa-calendar-days" style="font-size: 9.5px; color: #0284c7;"></i>
                                    <span style="font-size: 10px; font-weight: 800; color: #0f172a; font-family: 'Manrope', sans-serif;">${sessionDate}</span>
                                </div>
                                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 2px 7px; display: inline-flex; align-items: center; gap: 4.5px;">
                                    <i class="fa-solid fa-clock" style="font-size: 9.5px; color: #7c3aed;"></i>
                                    <span style="font-size: 10px; font-weight: 800; color: #0f172a; font-family: 'Manrope', sans-serif;">${timeDisplay}</span>
                                </div>
                            </div>
                        </div>
                        <!-- Main: Icon + Subject & Batch side by side, Class & Sem below -->
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <div style="width: 38px; height: 38px; border-radius: 11px; background: linear-gradient(135deg, #0284c7, #2563eb); color: white; display: grid; place-items: center; box-shadow: 0 3px 8px rgba(2, 132, 199, 0.22); flex-shrink: 0;">
                                <i class="fa-solid fa-book-open" style="font-size: 15px;"></i>
                            </div>
                            <div style="flex: 1; min-width: 0;">
                                <!-- Line 1: Subject and Batch side by side -->
                                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                    <h3 style="font-size: 15px; font-weight: 800; color: #0f172a; margin: 0; font-family: 'Manrope', sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; letter-spacing: -0.2px;">${subjTitle}</h3>
                                    <span style="background: #f0fdf4; color: #16a34a; padding: 1.5px 7px; border-radius: 5px; font-size: 10px; font-weight: 800; border: 1px solid #bbf7d0;">${batchName}</span>
                                </div>
                                <!-- Line 2 (below): Class and Semester -->
                                <div style="display: flex; gap: 5px; align-items: center; margin-top: 3px;">
                                    <span style="background: #eff6ff; color: #2563eb; padding: 1.5px 7px; border-radius: 5px; font-size: 10px; font-weight: 800; border: 1px solid #dbeafe;">${clsName}</span>
                                    ${semName ? `<span style="background: #f5f3ff; color: #7c3aed; padding: 1.5px 7px; border-radius: 5px; font-size: 10px; font-weight: 800; border: 1px solid #ede9fe;">${formatSemBadge(semName)}</span>` : ''}
                                </div>
                            </div>
                        </div>
                    </div>
                `;
                if(window.lucide) window.lucide.createIcons();

                await fetchAndRenderStudents(currentAssignmentId, activeSessionId);
            }
        }

        async function fetchAndRenderStudents(assignmentId, existingSessionId = null) {
            const studentListContainer = document.querySelector('.student-list');
            const submitBtn = document.getElementById('final-submit-btn');

            try {
                // Get assignment details
                const { data: assign, error: assignErr } = await supabaseClient
                    .from('teacher_assignments')
                    .select('class_id, semester_id, batch_id')
                    .eq('id', assignmentId)
                    .maybeSingle();

                if (assignErr) throw assignErr;

                    let selectQuery = `
                            id, roll_no,
                            student_admissions!inner (
                                profile_id,
                                admission_no,
                                profiles!student_admissions_profile_id_fkey!inner ( full_name )
                            )
                        `;
                if (assign.batch_id) {
                    selectQuery += `, student_batches!inner(batch_id)`;
                }

                let query = supabaseClient
                    .from('student_enrolments')
                    .select(selectQuery)
                    .eq('class_id', assign.class_id)
                    .eq('semester_id', assign.semester_id)
                    .eq('status', 'ACTIVE')
                    .is('deleted_at', null)
                    .is('student_admissions.deleted_at', null)
                    .is('student_admissions.profiles.deleted_at', null);

                if (assign.batch_id) {
                    query = query.eq('student_batches.batch_id', assign.batch_id)
                        .is('student_batches.deleted_at', null);
                }
                query = query.order('roll_no', { ascending: true });

                const { data: students, error: studentErr } = await query;
                if (studentErr) throw studentErr;

                let existingRecords = [];
                if (existingSessionId) {
                    const { data: recs, error: recsErr } = await supabaseClient
                        .from('attendance_records')
                        .select('id, student_enrolment_id, status')
                        .eq('attendance_session_id', existingSessionId)
                        .is('deleted_at', null);

                    if (recsErr) throw recsErr;
                    existingRecords = recs || [];
                }

                attendanceStudents = students.map(s => {
                    let status = 'PRESENT';
                    let recordId = null;
                    if (existingSessionId) {
                        const rec = existingRecords.find(r => r.student_enrolment_id === s.id);
                        if (rec) {
                            status = rec.status;
                            recordId = rec.id;
                        }
                    }
                    return {
                        id: s.id,
                        record_id: recordId,
                        roll_no: s.roll_no || '-',
                        name: s.student_admissions.profiles?.full_name || 'Unknown',
                        status: status
                    };
                }).sort((a, b) => String(a.roll_no).localeCompare(String(b.roll_no), undefined, { numeric: true, sensitivity: 'base' }));

                renderStudentList();
                submitBtn.disabled = false;
            } catch (e) {
                console.error(e);
                studentListContainer.innerHTML = '<div style="padding: 20px; color: red;">Failed to load students.</div>';
            }
        }

        function toggleAllAttendanceStatus() {
            const total = attendanceStudents.length;
            if (total === 0) return;
            const present = attendanceStudents.filter(s => s.status === 'PRESENT').length;
            const targetStatus = (present === total) ? 'ABSENT' : 'PRESENT';
            attendanceStudents.forEach(s => s.status = targetStatus);
            renderStudentList();
        }
        window.toggleAllAttendanceStatus = toggleAllAttendanceStatus;

        function updateSubmitBarStats() {
            const total = attendanceStudents.length;
            const present = attendanceStudents.filter(s => s.status === 'PRESENT').length;
            const absent = total - present;
            
            const countEl = document.getElementById('marking-student-count');
            if (countEl) countEl.innerText = total;
            const submitTotal = document.getElementById('submit-total-count');
            if (submitTotal) submitTotal.innerText = total;
            const submitPresent = document.getElementById('submit-present-count');
            if (submitPresent) submitPresent.innerText = present;
            const submitPText = document.getElementById('submit-p-text');
            if (submitPText) submitPText.innerText = `${present} present`;
            const submitAText = document.getElementById('submit-a-text');
            if (submitAText) submitAText.innerText = `${absent} absent`;

            // Dynamically update the single toggle button
            const toggleBtn = document.getElementById('toggle-all-attendance-btn');
            if (toggleBtn) {
                if (total > 0 && present === total) {
                    toggleBtn.innerHTML = '<i class="fa-solid fa-circle-xmark" style="font-size: 11px;"></i> <span>All Absent</span>';
                    toggleBtn.style.background = 'linear-gradient(135deg, #f43f5e, #e11d48)';
                    toggleBtn.style.boxShadow = '0 2px 8px rgba(244, 63, 94, 0.3)';
                } else {
                    toggleBtn.innerHTML = '<i class="fa-solid fa-circle-check" style="font-size: 11px;"></i> <span>All Present</span>';
                    toggleBtn.style.background = 'linear-gradient(135deg, #10b981, #059669)';
                    toggleBtn.style.boxShadow = '0 2px 8px rgba(16, 185, 129, 0.3)';
                }
            }
        }

        function renderStudentList() {
            const container = document.querySelector('.student-list');
            container.innerHTML = '';
            if (attendanceStudents.length === 0) {
                container.innerHTML = '<div style="padding: 20px; text-align: center;">No active students found in this class/batch.</div>';
                updateSubmitBarStats();
                return;
            }

            let htmlStr = '';
            attendanceStudents.forEach((s) => {
                const isPresent = s.status === 'PRESENT';
                
                htmlStr += `
                    <div style="background: ${isPresent ? 'white' : '#fff1f2'}; border-radius: 13px; padding: 8px 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.025); display: flex; justify-content: space-between; align-items: center; border: 1px solid ${isPresent ? '#e2e8f0' : '#ffe4e6'}; cursor: pointer; transition: all 0.15s ease;" ${isMarkingReadOnly ? '' : `onclick="toggleStudentRow('${s.id}')"`}>
                        <div style="display: flex; align-items: center; gap: 10px; flex: 1; min-width: 0;">
                            <div style="width: 35px; height: 35px; border-radius: 10px; background: ${isPresent ? '#f1f5f9' : '#fecdd3'}; color: #020617; display: grid; place-items: center; flex: none; transition: 0.15s;">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                            </div>
                            <div style="display: flex; flex-direction: column; flex: 1; min-width: 0;">
                                <b style="font-family: 'Manrope', sans-serif; font-size: 13.5px; font-weight: 800; color: ${isPresent ? '#0f172a' : '#9f1239'}; margin-bottom: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: 0.15s;">${s.name}</b>
                                <small style="color: ${isPresent ? '#64748b' : '#be123c'}; font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 600; transition: 0.15s;">Roll No. ${s.roll_no || '-'}</small>
                            </div>
                        </div>
                        
                        <div style="display: flex; background: ${isPresent ? '#f1f5f9' : '#ffe4e6'}; border-radius: 9px; padding: 3px; gap: 3px; flex: none; transition: 0.15s;">
                            <div style="width: 26px; height: 26px; border-radius: 6px; display: grid; place-items: center; font-family: 'Manrope', sans-serif; font-weight: 800; font-size: 12px; transition: 0.15s; ${isPresent ? 'background: #10b981; color: white; box-shadow: 0 2px 6px rgba(16,185,129,0.25);' : 'background: transparent; color: #fda4af;'}">P</div>
                            <div style="width: 26px; height: 26px; border-radius: 6px; display: grid; place-items: center; font-family: 'Manrope', sans-serif; font-weight: 800; font-size: 12px; transition: 0.15s; ${!isPresent ? 'background: #ef4444; color: white; box-shadow: 0 2px 6px rgba(239,68,68,0.25);' : 'background: transparent; color: #94a3b8;'}">A</div>
                        </div>
                    </div>
                `;
            });
            container.innerHTML = htmlStr;
            updateSubmitBarStats();
        }

        function toggleStudentRow(studentId) {
            const s = attendanceStudents.find(st => st.id === studentId);
            if (!s) return;

            s.status = s.status === 'PRESENT' ? 'ABSENT' : 'PRESENT';
            renderStudentList();
        }

        function setAllStudents(status) {
            attendanceStudents.forEach(s => s.status = status.toUpperCase());
            renderStudentList();
        }

        function toggleStudentBtn(btn, studentId, status) {
            const student = attendanceStudents.find(s => s.id === studentId);
            if (student) {
                student.status = status;
                renderStudentList();
            }
        }

        let pendingTakeData = null;

        async function submitData() {
            const btn = document.getElementById('final-submit-btn');
            btn.disabled = true;
            btn.innerText = 'Saving...';

            const syncView = document.getElementById('attendance-sync-view');
            const syncUpload = document.getElementById('sync-view-uploading');
            const syncSuccess = document.getElementById('sync-view-success');
            const markingView = document.getElementById('attendance-marking-view');
            
            if(syncView) {
                if(markingView) markingView.style.display = 'none';
                syncView.style.display = 'flex';
                syncUpload.style.display = 'flex';
                syncSuccess.style.display = 'none';
                if (window.lucide) window.lucide.createIcons();
            }

            try {
                // Minimum fake delay for smooth animation
                const animPromise = new Promise(resolve => setTimeout(resolve, 1500));
                let finalSessionId = activeSessionId;
                
                const uploadPromise = (async () => {
                    // Check if device is offline before attempting network
                    if (!navigator.onLine) {
                        throw new Error('OFFLINE_NETWORK_DISCONNECTED');
                    }

                    let sessionId = activeSessionId;
                    if (currentAttendanceMode === 'take') {
                        // Create session
                        const { data: sessionData, error: sessionErr } = await supabaseClient
                            .from('attendance_sessions')
                            .insert([pendingTakeData])
                            .select('id')
                            .single();

                        if (sessionErr) throw sessionErr;
                        sessionId = sessionData.id;
                        finalSessionId = sessionId;

                        const records = attendanceStudents.map(s => {
                            return {
                                attendance_session_id: sessionId,
                                student_enrolment_id: s.id,
                                roll_no: s.roll_no,
                                status: s.status,
                                created_by: sessionProfileId
                            };
                        });

                        const { error: recsErr } = await supabaseClient
                            .from('attendance_records')
                            .insert(records);

                        if (recsErr) throw recsErr;
                    } else {
                        // EDIT MODE
                        const recordsToUpdate = [];
                        const recordsToInsert = [];
                        attendanceStudents.forEach(s => {
                            const payload = {
                                attendance_session_id: sessionId,
                                student_enrolment_id: s.id,
                                roll_no: s.roll_no,
                                status: s.status,
                                created_by: sessionProfileId
                            };
                            if (s.record_id) {
                                payload.id = s.record_id;
                                recordsToUpdate.push(payload);
                            } else {
                                recordsToInsert.push(payload);
                            }
                        });
                        
                        if (recordsToUpdate.length > 0) {
                            const { error: upsertErr } = await supabaseClient
                                .from('attendance_records')
                                .upsert(recordsToUpdate, { onConflict: 'id' });
                            if (upsertErr) throw upsertErr;
                        }
                        if (recordsToInsert.length > 0) {
                            const { error: insertErr } = await supabaseClient
                                .from('attendance_records')
                                .insert(recordsToInsert);
                            if (insertErr) throw insertErr;
                        }
                    }
                })();

                await Promise.all([animPromise, uploadPromise]);

                // Faculty Points Evaluation for Attendance Session
                try {
                    const totalStudents = attendanceStudents.length;
                    const presentStudents = attendanceStudents.filter(s => s.status === 'PRESENT').length;
                    const attPct = totalStudents > 0 ? (presentStudents / totalStudents) * 100 : 0;
                    const assignCtx = typeof getAssignmentContext === 'function' ? getAssignmentContext(currentAssignmentId) : {};
                    const sessionKey = 'att_' + finalSessionId;

                    if (attPct >= 75) {
                        if (typeof awardTeacherPoints === 'function') {
                            awardTeacherPoints(
                                'ATTENDANCE',
                                1,
                                finalSessionId,
                                sessionKey,
                                `Attendance: ${Math.round(attPct)}% student presence`,
                                assignCtx
                            );
                        }
                    } else if (currentAttendanceMode === 'edit') {
                        // Clawback/revoke point if attendance drops below 75%
                        if (typeof revokeTeacherPoints === 'function') {
                            revokeTeacherPoints(sessionKey, 'Attendance dropped below 75%');
                        }
                    }
                } catch (pe) {
                    console.warn('Attendance points hook error:', pe);
                }

                // Invalidate home daily attendance cache, top summary cache, and call tasks cache
                try {
                    const profId = sessionProfileId || window.sessionProfileId;
                    if (profId) {
                        const todayStr = (typeof window._getLocalYMD === 'function') ? window._getLocalYMD(new Date()) : new Date().toISOString().split('T')[0];
                        sessionStorage.removeItem('dash_cache_' + profId + '_' + todayStr);
                        sessionStorage.removeItem('teacher_summary_cache_' + profId);
                        localStorage.removeItem('teacher_summary_cache_' + profId);
                    }
                    window._attCallCache = {};
                    if (typeof window.loadSemesterSummary === 'function') {
                        window.loadSemesterSummary(profId, true);
                    }
                } catch (ce) {}

                window._lastSubmittedSessionId = finalSessionId;

                // INSTANT IN-MEMORY SYNC FOR DAILY TASKS TAB:
                try {
                    if (window._dashState) {
                        if (!window._dashState.TAKEN) window._dashState.TAKEN = [];
                        const assignObj = (window.teacherAssignments || []).find(a => a.id === currentAssignmentId) || {};
                        const subName = assignObj.subjects ? assignObj.subjects.subject_name : 'Subject';
                        const clsName = (assignObj.batches && assignObj.batches.batch_name) || (assignObj.classes && assignObj.classes.class_name) || 'Class';
                        
                        const exIdx = window._dashState.TAKEN.findIndex(t => t.id === finalSessionId);
                        const newEntry = {
                            id: finalSessionId,
                            assignmentId: currentAssignmentId || '',
                            sub: subName,
                            b: clsName,
                            time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                        };
                        if (exIdx >= 0) window._dashState.TAKEN[exIdx] = newEntry;
                        else window._dashState.TAKEN.unshift(newEntry);

                        if (Array.isArray(attendanceStudents)) {
                            if (!window._dashState.ABSENT) window._dashState.ABSENT = [];
                            window._dashState.ABSENT = window._dashState.ABSENT.filter(a => a.sessionId !== finalSessionId);
                            attendanceStudents.filter(s => s.status === 'ABSENT').forEach(s => {
                                window._dashState.ABSENT.push({
                                    sessionId: finalSessionId,
                                    name: s.student_name || 'Student',
                                    phone: s.phone || '',
                                    parentPhone: s.parent_phone || ''
                                });
                            });
                        }

                        if (typeof window._dashPanel === 'function') window._dashPanel();
                    }
                } catch(syncErr) {
                    console.warn('In-memory tasks sync error:', syncErr);
                }

                if(syncView) {
                    syncUpload.style.display = 'none';
                    syncSuccess.style.display = 'flex';
                    
                    // Allow teacher time to tap "Log Topics Taught Now", or auto-dismiss smoothly
                    if (window._syncAutoDismissTimer) clearTimeout(window._syncAutoDismissTimer);
                    window._syncAutoDismissTimer = setTimeout(() => {
                        dismissSyncAndGoHome();
                    }, 4000);
                } else {
                    showToast("Attendance saved successfully", "success");
                    goHome();
                }

            } catch (e) {
                console.error(e);
                
                // --- OFFLINE CLASSROOM FALLBACK ---
                const isNetErr = !navigator.onLine || 
                    e.message === 'OFFLINE_NETWORK_DISCONNECTED' ||
                    (e.message && (e.message.toLowerCase().includes('fetch') || e.message.toLowerCase().includes('network') || e.name === 'TypeError'));

                if (isNetErr) {
                    try {
                        const queue = JSON.parse(localStorage.getItem('offline_attendance_queue') || '[]');
                        const offlineItem = {
                            id: 'offline_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                            timestamp: Date.now(),
                            mode: currentAttendanceMode,
                            pendingTakeData: pendingTakeData,
                            activeSessionId: activeSessionId,
                            attendanceStudents: attendanceStudents,
                            sessionProfileId: sessionProfileId
                        };
                        queue.push(offlineItem);
                        localStorage.setItem('offline_attendance_queue', JSON.stringify(queue));

                        if (typeof window.checkOfflineAttendanceBanner === 'function') {
                            window.checkOfflineAttendanceBanner();
                        }

                        if (syncView) {
                            syncUpload.style.display = 'none';
                            syncSuccess.style.display = 'flex';
                            const titleEl = syncSuccess.querySelector('h3');
                            const descEl = syncSuccess.querySelector('p');
                            if (titleEl) titleEl.innerText = 'Saved to Offline Queue!';
                            if (descEl) descEl.innerText = 'Attendance stored locally. Will auto-sync when online.';

                            setTimeout(() => {
                                syncView.style.opacity = '0';
                                setTimeout(() => {
                                    syncView.style.display = 'none';
                                    syncView.style.opacity = '1';
                                    goHome();
                                    btn.disabled = false;
                                    btn.innerText = currentAttendanceMode === 'take' ? 'Submit' : 'Update';
                                    showToast("📶 Offline: Attendance queued for cloud sync.", "info");
                                }, 400);
                            }, 1500);
                        } else {
                            showToast("📶 Offline: Attendance saved locally.", "info");
                            goHome();
                            btn.disabled = false;
                            btn.innerText = currentAttendanceMode === 'take' ? 'Submit' : 'Update';
                        }
                        return; // Successfully stored in offline stash!
                    } catch(queueErr) {
                        console.error('Failed to stash offline attendance:', queueErr);
                    }
                }

                if(syncView) {
                    syncView.style.display = 'none';
                    if(markingView) markingView.style.display = 'block';
                }
                
                if (e.code === '23505') {
                    showToast("An attendance session for this time slot already exists. Please use 'Edit Attendance'.", "error");
                } else {
                    showToast("Failed to save attendance", "error");
                }
                btn.disabled = false;
                btn.innerText = currentAttendanceMode === 'take' ? 'Submit' : 'Update';
            }
        }

        function dismissSyncAndGoHome() {
            if (window._syncAutoDismissTimer) {
                clearTimeout(window._syncAutoDismissTimer);
                window._syncAutoDismissTimer = null;
            }
            const syncView = document.getElementById('attendance-sync-view');
            if (syncView) {
                syncView.style.opacity = '0';
                setTimeout(() => {
                    syncView.style.display = 'none';
                    syncView.style.opacity = '1';
                    goHome();
                    const btn = document.getElementById('final-submit-btn');
                    if (btn) {
                        btn.disabled = false;
                        btn.innerText = 'Save';
                    }
                }, 300);
            } else {
                goHome();
            }
        }
        window.dismissSyncAndGoHome = dismissSyncAndGoHome;

        function openSyllabusForSession(sessionId) {
            if (window._syncAutoDismissTimer) {
                clearTimeout(window._syncAutoDismissTimer);
                window._syncAutoDismissTimer = null;
            }
            const syncView = document.getElementById('attendance-sync-view');
            if (syncView) {
                syncView.style.display = 'none';
                syncView.style.opacity = '1';
            }
            const btn = document.getElementById('final-submit-btn');
            if (btn) {
                btn.disabled = false;
                btn.innerText = 'Save';
            }
            openSyllabusHub(sessionId);
        }
        window.openSyllabusForSession = openSyllabusForSession;

        // --- Offline Attendance Cloud Sync Engine ---
        function checkOfflineAttendanceBanner() {
            const targets = [
                { banner: document.getElementById('offline-sync-banner'), text: document.getElementById('offline-banner-text') },
                { banner: document.getElementById('offline-sync-banner-hub'), text: document.getElementById('offline-banner-text-hub') }
            ];
            try {
                const queue = JSON.parse(localStorage.getItem('offline_attendance_queue') || '[]');
                const count = queue && Array.isArray(queue) ? queue.length : 0;
                targets.forEach(({ banner, text }) => {
                    if (!banner) return;
                    if (count > 0) {
                        banner.style.display = 'flex';
                        if (text) text.innerText = `${count} Session${count > 1 ? 's' : ''} Saved Offline`;
                    } else {
                        banner.style.display = 'none';
                    }
                });
                if (count > 0 && window.lucide) window.lucide.createIcons();
            } catch(e) {
                targets.forEach(({ banner }) => { if (banner) banner.style.display = 'none'; });
            }
        }
        window.checkOfflineAttendanceBanner = checkOfflineAttendanceBanner;

        async function syncOfflineAttendanceQueue() {
            if (!navigator.onLine) {
                if (typeof showToast === 'function') showToast("Device is still offline.", "warning");
                return;
            }
            let queue = [];
            try {
                queue = JSON.parse(localStorage.getItem('offline_attendance_queue') || '[]');
            } catch(e) { return; }
            if (!queue || queue.length === 0) return;

            const syncBtns = [
                document.getElementById('offline-sync-btn'),
                document.getElementById('offline-sync-btn-hub')
            ].filter(Boolean);

            syncBtns.forEach(b => {
                b.disabled = true;
                b.innerHTML = '<i data-lucide="loader-2" style="width:12px; height:12px;" class="spin"></i> Syncing...';
            });
            if (window.lucide) window.lucide.createIcons();

            let syncedCount = 0;
            const remainingQueue = [];

            for (const item of queue) {
                try {
                    let sessionId = item.activeSessionId;
                    if (item.mode === 'take') {
                        const { data: sessionData, error: sessionErr } = await supabaseClient
                            .from('attendance_sessions')
                            .insert([item.pendingTakeData])
                            .select('id')
                            .single();

                        if (sessionErr) throw sessionErr;
                        sessionId = sessionData.id;

                        const records = item.attendanceStudents.map(s => ({
                            attendance_session_id: sessionId,
                            student_enrolment_id: s.id,
                            roll_no: s.roll_no,
                            status: s.status,
                            created_by: item.sessionProfileId
                        }));

                        const { error: recsErr } = await supabaseClient
                            .from('attendance_records')
                            .insert(records);

                        if (recsErr) throw recsErr;
                    } else {
                        // edit mode
                        const recordsToUpdate = [];
                        const recordsToInsert = [];
                        item.attendanceStudents.forEach(s => {
                            const payload = {
                                attendance_session_id: sessionId,
                                student_enrolment_id: s.id,
                                roll_no: s.roll_no,
                                status: s.status,
                                created_by: item.sessionProfileId
                            };
                            if (s.record_id) {
                                payload.id = s.record_id;
                                recordsToUpdate.push(payload);
                            } else {
                                recordsToInsert.push(payload);
                            }
                        });
                        if (recordsToUpdate.length > 0) {
                            const { error: upsertErr } = await supabaseClient
                                .from('attendance_records')
                                .upsert(recordsToUpdate, { onConflict: 'id' });
                            if (upsertErr) throw upsertErr;
                        }
                        if (recordsToInsert.length > 0) {
                            const { error: insertErr } = await supabaseClient
                                .from('attendance_records')
                                .insert(recordsToInsert);
                            if (insertErr) throw insertErr;
                        }
                    }
                    syncedCount++;
                } catch(err) {
                    console.error('Failed to sync offline item:', err);
                    remainingQueue.push(item);
                }
            }

            localStorage.setItem('offline_attendance_queue', JSON.stringify(remainingQueue));
            checkOfflineAttendanceBanner();

            syncBtns.forEach(b => {
                b.disabled = false;
                b.innerHTML = '<i data-lucide="refresh-cw" style="width:12px; height:12px;"></i> Sync';
            });
            if (window.lucide) window.lucide.createIcons();

            if (syncedCount > 0) {
                if (typeof showToast === 'function') {
                    showToast(`✅ Synced ${syncedCount} offline session(s) to cloud!`, 'success');
                }
                if (typeof window.loadSemesterSummary === 'function') window.loadSemesterSummary(null, true);
                if (typeof window._dashFetch === 'function') window._dashFetch();
            }
        }
        window.syncOfflineAttendanceQueue = syncOfflineAttendanceQueue;

        window.addEventListener('online', () => {
            if (typeof showToast === 'function') showToast("Internet reconnected. Checking offline queue...", "info");
            syncOfflineAttendanceQueue();
        });

        // Register Service Worker for PWA Standalone Mode & Offline Shell
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('./sw.js').catch((err) => {
                    console.log('SW registration note:', err);
                });
            });
        }

        window.addEventListener('DOMContentLoaded', () => {
            setTimeout(() => {
                checkOfflineAttendanceBanner();
                if (navigator.onLine) syncOfflineAttendanceQueue();
            }, 1200);
        });

        function formatTime12Hr(timeStr) {
            if (!timeStr) return '';
            const [hourStr, minStr] = timeStr.split(':');
            let hour = parseInt(hourStr, 10);
            const ampm = hour >= 12 ? 'PM' : 'AM';
            hour = hour % 12 || 12;
            return `${hour}:${minStr} ${ampm}`;
        }

        function goHome() {
            attendanceHomeView.style.display = 'block';
            attendanceMarkingView.style.display = 'none';
            checkOfflineAttendanceBanner();
        }

        async function loadEditSessions() {
            const dateStr = document.getElementById('edit-date').value;
            const container = document.querySelector('#edit-section .card');
            container.innerHTML = '<div style="padding: 24px 16px; text-align: center; color: #64748b; font-weight: 700; font-size: 13px;"><i class="fa-solid fa-spinner fa-spin" style="margin-right: 6px; color: #6366f1;"></i> Loading sessions...</div>';

            try {
                const { data: sessions, error } = await supabaseClient
                    .from('attendance_sessions')
                    .select(`
                            id, start_time, end_time, attendance_date, teacher_assignment_id,
                            teacher_assignments!inner (
                                profile_id,
                                subjects ( subject_name ),
                                classes ( class_name ),
                                semesters ( semester_name ),
                                batches ( batch_name )
                            ),
                            attendance_records ( status )
                        `)
                    .eq('attendance_date', dateStr)
                    .eq('teacher_assignments.profile_id', sessionProfileId || '00000000-0000-0000-0000-000000000000')
                    .is('deleted_at', null)
                    .is('attendance_records.deleted_at', null)
                    .order('start_time', { ascending: false });

                if (error) throw error;

                if (!sessions || sessions.length === 0) {
                    container.innerHTML = `
                        <div style="background: white; border-radius: 18px; padding: 28px 16px; text-align: center; border: 1.5px solid #ececec; box-shadow: 0 4px 14px rgba(0,0,0,0.02);">
                            <div style="width: 42px; height: 42px; border-radius: 12px; background: #f8fafc; color: #94a3b8; display: grid; place-items: center; margin: 0 auto 10px; border: 1px solid #e2e8f0;">
                                <i class="fa-solid fa-calendar-xmark" style="font-size: 18px;"></i>
                            </div>
                            <div style="font-weight: 800; font-size: 13.5px; color: #0f172a; font-family: 'Manrope', sans-serif;">No Sessions Found</div>
                            <div style="font-size: 12px; color: #64748b; margin-top: 3px;">No attendance sessions marked for this date.</div>
                        </div>
                    `;
                    return;
                }

                window._editSessionsCache = window._editSessionsCache || {};
                let html = '';
                sessions.forEach(s => {
                    window._editSessionsCache[s.id] = s;
                    const assign = s.teacher_assignments;
                    
                    const subName = assign.subjects?.subject_name || 'Subject';
                    const clsName = assign.classes?.class_name || 'Class';
                    const semName = assign.semesters?.semester_name || '';
                    const batchName = assign.batches?.batch_name ? `${assign.batches.batch_name}` : 'All Batches';
                    
                    const context = `${subName} • ${clsName}${semName ? ' • ' + semName : ''} (${batchName})`;
                    const safeContext = (context || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
                    
                    // Calculate Stats
                    const records = s.attendance_records || [];
                    const presentCount = records.filter(r => r.status === 'PRESENT').length;
                    const absentCount = records.filter(r => r.status === 'ABSENT').length;

                    const timeRange = (s.start_time && s.end_time) 
                        ? `${formatTime12Hr(s.start_time)} - ${formatTime12Hr(s.end_time)}`
                        : (s.start_time ? formatTime12Hr(s.start_time) : 'Regular Hours');
                    
                    html += `
                        <div style="background: white; border-radius: 16px; padding: 12px 14px; box-shadow: 0 4px 18px rgba(15, 23, 42, 0.04); margin-bottom: 11px; border: 1.5px solid #ececec; transition: transform 0.15s ease;">
                            <!-- Top Row (in top of div): Timing badge on left, Action icon buttons on right -->
                            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 9px; padding-bottom: 8px; border-bottom: 1px solid #f1f5f9;">
                                <!-- Timing (small 50%) -->
                                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 2.5px 8px; display: inline-flex; align-items: center; gap: 5px;">
                                    <i class="fa-solid fa-clock" style="font-size: 9.5px; color: #7c3aed;"></i>
                                    <span style="font-size: 10px; font-weight: 800; color: #0f172a; font-family: 'Manrope', sans-serif;">${timeRange}</span>
                                </div>
                                
                                <!-- Compact, Professional Edit & Delete buttons: ICON ONLY -->
                                <div style="display: flex; gap: 5px; align-items: center; flex-shrink: 0;">
                                    <button style="width: 28px; height: 28px; border-radius: 8px; background: #eef2ff; color: #4338ca; border: 1px solid #c7d2fe; display: grid; place-items: center; cursor: pointer; transition: all 0.15s ease;" onclick="openMarkingView('edit', '${safeContext}', '${s.id}', '${s.teacher_assignment_id}', false, '${timeRange}', '${s.attendance_date || dateStr}')" title="Edit Session" onmousedown="this.style.transform='scale(0.9)'" onmouseup="this.style.transform='scale(1)'">
                                        <i class="fa-solid fa-pen" style="font-size: 11px; color: #4f46e5;"></i>
                                    </button>
                                    <button style="width: 28px; height: 28px; border-radius: 8px; background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; display: grid; place-items: center; cursor: pointer; transition: all 0.15s ease;" onclick="promptDeleteAttendanceSession('${s.id}', '${safeContext}')" title="Delete Session" onmousedown="this.style.transform='scale(0.9)'" onmouseup="this.style.transform='scale(1)'">
                                        <i class="fa-solid fa-trash-can" style="font-size: 11px; color: #ef4444;"></i>
                                    </button>
                                </div>
                            </div>
                            
                            <!-- Main: Icon + Subject & Batch side by side, Class & Sem below -->
                            <div style="display: flex; align-items: center; gap: 10px;">
                                <div style="width: 38px; height: 38px; border-radius: 11px; background: linear-gradient(135deg, #0284c7, #2563eb); color: white; display: grid; place-items: center; box-shadow: 0 3px 8px rgba(2, 132, 199, 0.22); flex-shrink: 0;">
                                    <i class="fa-solid fa-book-open" style="font-size: 15px;"></i>
                                </div>
                                <div style="min-width: 0; flex: 1;">
                                    <!-- Line 1: Subject and Batch side by side -->
                                    <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                        <h3 style="font-size: 15px; font-weight: 800; color: #0f172a; margin: 0; font-family: 'Manrope', sans-serif; letter-spacing: -0.2px;">${subName}</h3>
                                        <span style="background: #f0fdf4; color: #16a34a; padding: 1.5px 7px; border-radius: 5px; font-size: 10px; font-weight: 800; border: 1px solid #bbf7d0;">${batchName}</span>
                                    </div>
                                    <!-- Line 2: Class and Semester below -->
                                    <div style="display: flex; gap: 5px; align-items: center; margin-top: 3px;">
                                        <span style="background: #eff6ff; color: #2563eb; padding: 1.5px 7px; border-radius: 5px; font-size: 10px; font-weight: 800; border: 1px solid #dbeafe;">${clsName}</span>
                                        ${semName ? `<span style="background: #f5f3ff; color: #7c3aed; padding: 1.5px 7px; border-radius: 5px; font-size: 10px; font-weight: 800; border: 1px solid #ede9fe;">${formatSemBadge(semName)}</span>` : ''}
                                    </div>
                                </div>
                            </div>

                            <!-- Marked Count Summary Bar -->
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 9px; padding-top: 7px; border-top: 1px dashed #f1f5f9;">
                                <span style="font-size: 10px; font-weight: 700; color: #64748b;">Marked Students: <b style="color: #0f172a;">${presentCount + absentCount}</b></span>
                                <div style="display: flex; gap: 5px;">
                                    <span style="background: #ecfdf5; color: #059669; padding: 2px 6px; border-radius: 5px; font-size: 10px; font-weight: 800; border: 1px solid #a7f3d0;">P: ${presentCount}</span>
                                    <span style="background: #fef2f2; color: #dc2626; padding: 2px 6px; border-radius: 5px; font-size: 10px; font-weight: 800; border: 1px solid #fecaca;">A: ${absentCount}</span>
                                </div>
                            </div>
                        </div>
                    `;
                });
                container.innerHTML = html;
                if (window.lucide) window.lucide.createIcons();
            } catch (e) {
                console.error(e);
                container.innerHTML = '<div style="padding: 20px; color: red; text-align: center;">Failed to load sessions.</div>';
            }
        }

        // ==========================================
        // DELETE ATTENDANCE SESSION HANDLERS
        // ==========================================
        let pendingDeleteSessionId = null;

        function promptDeleteAttendanceSession(sessionId, contextText) {
            pendingDeleteSessionId = sessionId;
            const subEl = document.getElementById('delete-modal-subtitle');
            if (subEl) subEl.textContent = contextText || 'Selected Session';
            const modal = document.getElementById('delete-attendance-modal');
            if (modal) {
                modal.style.display = 'flex';
                if (window.lucide && typeof lucide.createIcons === 'function') {
                    lucide.createIcons();
                }
            }
        }
        window.promptDeleteAttendanceSession = promptDeleteAttendanceSession;

        function promptDeleteCurrentSession() {
            if (!activeSessionId) return;
            const titleEl = document.querySelector('#marking-context-card h3');
            const contextText = titleEl ? titleEl.textContent : 'Current Session';
            promptDeleteAttendanceSession(activeSessionId, contextText);
        }
        window.promptDeleteCurrentSession = promptDeleteCurrentSession;

        function closeDeleteAttendanceModal() {
            pendingDeleteSessionId = null;
            const modal = document.getElementById('delete-attendance-modal');
            if (modal) modal.style.display = 'none';
        }
        window.closeDeleteAttendanceModal = closeDeleteAttendanceModal;

        async function confirmDeleteAttendanceSession() {
            if (!pendingDeleteSessionId) return;
            const btn = document.getElementById('confirm-delete-attendance-btn');
            const origHtml = btn ? btn.innerHTML : '';
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right: 6px;"></i> Deleting...';
            }

            const targetSessionId = pendingDeleteSessionId;

            try {
                // Remove from offline queue if it was queued locally
                try {
                    let queue = JSON.parse(localStorage.getItem('offline_attendance_queue') || '[]');
                    const filteredQueue = queue.filter(item => item.activeSessionId !== targetSessionId);
                    if (filteredQueue.length !== queue.length) {
                        localStorage.setItem('offline_attendance_queue', JSON.stringify(filteredQueue));
                        if (typeof checkOfflineAttendanceBanner === 'function') checkOfflineAttendanceBanner();
                    }
                } catch (qe) {
                    console.warn('Offline queue check during delete:', qe);
                }

                const nowIso = new Date().toISOString();

                // 1. Soft-delete all attendance_records linked to this session
                const { error: recsErr } = await supabaseClient
                    .from('attendance_records')
                    .update({ deleted_at: nowIso, deleted_by: sessionProfileId || null })
                    .eq('attendance_session_id', targetSessionId)
                    .is('deleted_at', null);

                if (recsErr) throw recsErr;

                // 2. Soft-delete the attendance_session itself
                const { error: sessErr } = await supabaseClient
                    .from('attendance_sessions')
                    .update({ deleted_at: nowIso, deleted_by: sessionProfileId || null })
                    .eq('id', targetSessionId)
                    .is('deleted_at', null);

                if (sessErr) throw sessErr;

                // Revoke attendance points if previously awarded
                try {
                    if (typeof revokeTeacherPoints === 'function') {
                        revokeTeacherPoints('att_' + targetSessionId, 'Attendance session deleted');
                    }
                } catch (pe) {
                    console.warn('Revoke attendance points error:', pe);
                }

                closeDeleteAttendanceModal();
                window._attCallCache = {};
                if (typeof showToast === 'function') {
                    showToast('Attendance session and records deleted successfully.', 'success');
                }

                // If currently inside marking view for this session, navigate back cleanly
                const markingView = document.getElementById('attendance-marking-view');
                if (markingView && markingView.style.display === 'block') {
                    if (typeof uiGoBack === 'function') {
                        uiGoBack();
                    } else if (typeof smartBack === 'function') {
                        smartBack();
                    }
                }

                // Refresh edit sessions list
                if (typeof loadEditSessions === 'function') {
                    await loadEditSessions();
                }
            } catch (err) {
                console.error('Delete attendance error:', err);
                if (typeof showToast === 'function') {
                    showToast('Failed to delete: ' + (err.message || 'Unknown error'), 'error');
                }
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = origHtml;
                }
            }
        }
        window.confirmDeleteAttendanceSession = confirmDeleteAttendanceSession;

        document.addEventListener('DOMContentLoaded', () => {
            const editDate = document.getElementById('edit-date');
            if (editDate) editDate.addEventListener('change', loadEditSessions);
            const today = new Date().toISOString().split('T')[0];
            const markDate = document.getElementById('mark-date');
            if (markDate) {
                markDate.value = today;
                markDate.max = today;
            }
            const trackDate = document.getElementById('track-date');
            if (trackDate) {
                trackDate.value = today;
                trackDate.max = today;
            }
        });

        function openHistoryHub() {
            closeAllHubs();
            smartPush('history-hub');
            document.getElementById('dashboard-screen').style.display = 'none';
            document.getElementById('bottom-nav').style.display = 'none';
            document.getElementById('history-hub').style.display = 'block';
            if (window.lucide) lucide.createIcons();
        }

        function openSyllabusHub(preselectSessionId = null, preselectDate = null) {
            closeAllHubs();
            smartPush('syllabus-hub');
            dashboardScreen.style.display = 'none';
            bottomNav.style.display = 'none';
            syllabusHub.style.display = 'block';
            if (window.lucide) lucide.createIcons();

            // Resolve target date: explicit param > home calendar selector > today
            const dashDateEl = document.getElementById('demo-date-selector');
            const targetDate = preselectDate || (dashDateEl && dashDateEl.value) || ((typeof window._getLocalYMD === 'function') ? window._getLocalYMD(new Date()) : new Date().toISOString().split('T')[0]);

            const dateInput = document.getElementById('mark-date');
            if (dateInput) {
                dateInput.value = targetDate;
            }
            const trackDateInput = document.getElementById('track-date');
            if (trackDateInput) {
                trackDateInput.value = targetDate;
            }

            if (targetDate !== window._lastSyllabusDate) {
                if (!preselectSessionId) {
                    window._activeAttendanceSession = null;
                }
                window._lastSyllabusDate = targetDate;
            }

            // Only show unit progress after selecting an attendance session
            if (!preselectSessionId && !window._activeAttendanceSession) {
                const unitsContainer = document.getElementById('syllabus-units-container');
                if (unitsContainer) unitsContainer.innerHTML = '';
            }

            // Default to 'mark' tab on initial open
            switchSyllabusTab('mark');

            loadSyllabusAttendanceSessions(preselectSessionId);
            loadSyllabusAssignments();
        }
        window.openSyllabusHub = openSyllabusHub;

        function closeSyllabusHub() {
            syllabusHub.style.display = 'none';
            dashboardScreen.style.display = 'block';
            bottomNav.style.display = 'flex';
        }

        function switchSyllabusTab(tab, btn) {
            // Normalize tab aliases ('track' and 'history' are identical)
            const targetTab = (tab === 'track' || tab === 'history') ? 'history' : tab;

            // Update bottom dock menu active state
            const bottomNavEl = document.getElementById('syllabus-bottom-nav');
            if (bottomNavEl) {
                bottomNavEl.querySelectorAll('.syl-nav-btn').forEach(b => b.classList.remove('active'));
            }
            const activeBtn = btn || document.getElementById('syl-tab-' + targetTab);
            if (activeBtn) activeBtn.classList.add('active');

            // Toggle active view cards
            const markView = document.getElementById('syllabus-mark-view');
            const trackView = document.getElementById('syllabus-track-view');
            const reportView = document.getElementById('syllabus-report-view');
            const planView = document.getElementById('syllabus-plan-view');

            if (markView) markView.style.display = targetTab === 'mark' ? 'block' : 'none';
            if (trackView) trackView.style.display = targetTab === 'history' ? 'block' : 'none';
            if (reportView) reportView.style.display = targetTab === 'report' ? 'block' : 'none';
            if (planView) planView.style.display = targetTab === 'plan' ? 'block' : 'none';

            // Dynamically calibrate header title
            const headerTitle = document.getElementById('syllabus-hub-header-title');
            if (headerTitle) {
                if (targetTab === 'mark') headerTitle.textContent = 'Syllabus Hub';
                else if (targetTab === 'history') headerTitle.textContent = 'Syllabus History';
                else if (targetTab === 'report') headerTitle.textContent = 'Syllabus Reports';
                else if (targetTab === 'plan') headerTitle.textContent = 'Curriculum Plan';
            }

            // Smooth scroll to top of view
            window.scrollTo({ top: 0, behavior: 'smooth' });

            if (targetTab === 'history') {
                const trackDateInput = document.getElementById('track-date');
                const markDateInput = document.getElementById('mark-date');
                if (trackDateInput) {
                    trackDateInput.value = markDateInput?.value || ((typeof window._getLocalYMD === 'function') ? window._getLocalYMD(new Date()) : new Date().toISOString().split('T')[0]);
                }
                loadSyllabusTrack();
            } else if (targetTab === 'mark') {
                if (window._activeAttendanceSession) {
                    loadUnitsForAssignment();
                } else {
                    const unitsContainer = document.getElementById('syllabus-units-container');
                    if (unitsContainer) unitsContainer.innerHTML = '';
                    loadSyllabusAttendanceSessions();
                }
            }
        }
        window.switchSyllabusTab = switchSyllabusTab;

        async function loadSyllabusAttendanceSessions(preselectSessionId = null, forceRefresh = false) {
            const dateInput = document.getElementById('mark-date');
            if (!dateInput) return;
            if (!dateInput.value) {
                dateInput.value = (typeof window._getLocalYMD === 'function') ? window._getLocalYMD(new Date()) : new Date().toISOString().split('T')[0];
            }
            if (dateInput.value !== window._lastSyllabusDate) {
                if (!preselectSessionId) {
                    window._activeAttendanceSession = null;
                }
                window._lastSyllabusDate = dateInput.value;
            }
            const dateVal = dateInput.value;
            const container = document.getElementById('syllabus-sessions-container');
            const countBadge = document.getElementById('syllabus-session-count');
            const unitsContainer = document.getElementById('syllabus-units-container');
            if (!container) return;

            const profId = sessionProfileId || window.sessionProfileId;
            const cacheKey = (profId || 'prof') + '_' + dateVal;
            window._cachedSyllabusDateSessions = window._cachedSyllabusDateSessions || {};

            // Instant Memory Cache: zero API calls when switching back and forth between dates
            if (!forceRefresh && !preselectSessionId && window._cachedSyllabusDateSessions[cacheKey]) {
                const cached = window._cachedSyllabusDateSessions[cacheKey];
                window._availableAttendanceSessions = cached.sessions;
                window._loggedSyllabusSessions = cached.loggedMap;
                if (countBadge) {
                    if (cached.sessions && cached.sessions.length > 1) {
                        countBadge.style.display = 'inline-block';
                        countBadge.textContent = `${cached.sessions.length} Sessions`;
                    } else {
                        countBadge.style.display = 'none';
                    }
                }
                renderSyllabusSessionModalGrid();
                renderSelectLectureTrigger();
                return;
            }

            container.innerHTML = '<div style="padding: 18px; text-align: center; color: var(--text-muted); font-size: 12.5px;"><i class="fa-solid fa-spinner fa-spin" style="margin-right: 8px; color: var(--primary);"></i>Loading lectures for this date...</div>';
            if (unitsContainer && !preselectSessionId && !window._activeAttendanceSession) {
                unitsContainer.innerHTML = '';
            }

            try {
                if (!profId) {
                    container.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px;">Please log in to view sessions.</div>';
                    return;
                }

                // 1. Fetch completed attendance sessions for this teacher on this date
                const { data: sessions, error: sessErr } = await supabaseClient
                    .from('attendance_sessions')
                    .select(`
                        id,
                        attendance_date,
                        start_time,
                        end_time,
                        lecture_count,
                        status,
                        teacher_assignment_id,
                        teacher_assignments!inner (
                            id,
                            subject_id,
                            class_id,
                            batch_id,
                            institute_id,
                            profile_id,
                            subjects ( id, subject_name ),
                            classes ( id, class_name ),
                            batches ( id, batch_name ),
                            semesters ( id, semester_name )
                        )
                    `)
                    .eq('teacher_assignments.profile_id', profId)
                    .eq('attendance_date', dateVal)
                    .eq('status', 'COMPLETED')
                    .is('deleted_at', null)
                    .order('start_time', { ascending: true });

                if (sessErr) throw sessErr;

                if (!sessions || sessions.length === 0) {
                    if (countBadge) countBadge.textContent = '0 Sessions';
                    container.innerHTML = `
                        <div style="background: white; border: 1.5px dashed #cbd5e1; border-radius: 16px; padding: 26px 16px; text-align: center; margin-bottom: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.02);">
                            <div style="width: 48px; height: 48px; border-radius: 14px; background: #fef2f2; color: #ef4444; display: grid; place-items: center; margin: 0 auto 10px; font-size: 20px;">
                                <i class="fa-solid fa-lock"></i>
                            </div>
                            <h4 style="margin: 0 0 5px 0; font-size: 14px; font-weight: 800; color: #1e293b;">Attendance Required to Log Syllabus</h4>
                            <p style="margin: 0 0 16px 0; font-size: 12px; color: #64748b; line-height: 1.45; max-width: 310px; margin-inline: auto;">
                                No completed lecture attendance found on ${dateVal}. Per academic policy, roll-call attendance must be recorded before syllabus topics can be logged.
                            </p>
                            <button onclick="goHome()" style="background: var(--primary); color: white; border: none; padding: 9px 18px; border-radius: 12px; font-size: 12.5px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 7px; box-shadow: 0 4px 12px rgba(99,102,241,0.25);">
                                <i class="fa-solid fa-clipboard-user"></i> Take Attendance Now
                            </button>
                        </div>
                    `;
                    if (unitsContainer) unitsContainer.innerHTML = '';
                    window._activeAttendanceSession = null;
                    return;
                }

                if (countBadge) {
                    if (sessions.length > 1) {
                        countBadge.style.display = 'inline-block';
                        countBadge.textContent = `${sessions.length} Sessions`;
                    } else {
                        countBadge.style.display = 'none';
                    }
                }

                // 2. Check which sessions already have syllabus progress logged
                const sessionIds = sessions.map(s => s.id);
                const { data: loggedProgress } = await supabaseClient
                    .from('syllabus_progress')
                    .select('id, attendance_session_id, unit_id, total_percent, topics_covered, note, syllabus_units(unit_no, unit_name)')
                    .in('attendance_session_id', sessionIds)
                    .is('deleted_at', null);

                const loggedMap = {};
                if (loggedProgress) {
                    loggedProgress.forEach(lp => {
                        loggedMap[lp.attendance_session_id] = lp;
                    });
                }

                window._availableAttendanceSessions = sessions;
                window._loggedSyllabusSessions = loggedMap;
                if (cacheKey) {
                    window._cachedSyllabusDateSessions[cacheKey] = { sessions: sessions, loggedMap: loggedMap };
                }

                // 3. Render session cards in the popup modal picker
                renderSyllabusSessionModalGrid();

                // 4. If preselectSessionId is explicitly passed, show that selected lecture directly.
                // Otherwise show "Select Lecture" trigger first and wait for teacher selection before showing units.
                let targetSession = null;
                if (preselectSessionId) {
                    targetSession = sessions.find(s => s.id === preselectSessionId);
                } else if (window._activeAttendanceSession && sessions.some(s => s.id === window._activeAttendanceSession.id)) {
                    targetSession = sessions.find(s => s.id === window._activeAttendanceSession.id);
                }

                if (targetSession) {
                    selectSyllabusAttendanceSession(targetSession.id);
                } else {
                    renderSelectLectureTrigger();
                }

            } catch (err) {
                console.error('Error loading attendance sessions for syllabus:', err);
                container.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--rose); font-size: 12px;">Failed to load attendance sessions. Please try again.</div>';
            }
        }
        window.loadSyllabusAttendanceSessions = loadSyllabusAttendanceSessions;

        function renderSelectLectureTrigger() {
            const container = document.getElementById('syllabus-sessions-container');
            const unitsContainer = document.getElementById('syllabus-units-container');
            if (unitsContainer) unitsContainer.innerHTML = '';

            window._activeAttendanceSession = null;
            const sessInput = document.getElementById('syllabus-active-session-id');
            if (sessInput) sessInput.value = '';
            const assignInput = document.getElementById('syllabus-assignment');
            if (assignInput) assignInput.value = '';
            currentSyllabusAssignmentId = null;

            if (!container) return;
            container.innerHTML = `
                <div id="syllabus-selected-session-trigger" onclick="toggleSyllabusSessionModal(true, 'mark')" 
                     style="display: flex; align-items: center; justify-content: space-between; padding: 9px 12px; background: #f8fafc; border: 1px solid var(--border); border-radius: 10px; cursor: pointer; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
                    <div style="display: flex; align-items: center; gap: 10px; overflow: hidden; flex: 1;">
                        <div style="width: 32px; height: 32px; border-radius: 8px; background: linear-gradient(135deg, #4f46e5, #7c3aed); display: grid; place-items: center; flex-shrink: 0; box-shadow: 0 2px 6px rgba(79,70,229,0.2); color: white; font-size: 13px;">
                            <i class="fa-solid fa-chalkboard-user"></i>
                        </div>
                        <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; display: flex; flex-direction: column;">
                            <h4 style="margin: 0; font-size: 13.5px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">Select Lecture</h4>
                            <span style="font-size: 11px; font-weight: 600; color: var(--text-muted);">Choose a lecture session</span>
                        </div>
                    </div>
                    <i class="fa-solid fa-chevron-down" style="color: var(--slate); font-size: 12px; flex-shrink: 0; margin-left: 8px;"></i>
                </div>
            `;
        }
        window.renderSelectLectureTrigger = renderSelectLectureTrigger;

        function renderSyllabusSessionModalGrid() {
            const grid = document.getElementById('syllabus-session-modal-grid');
            if (!grid) return;
            const sessions = window._availableAttendanceSessions || [];
            const loggedMap = window._loggedSyllabusSessions || {};
            const activeId = window._activeAttendanceSession?.id;

            const modalSub = document.getElementById('syllabus-modal-session-subtitle');
            if (modalSub) {
                const dateInput = document.getElementById('mark-date');
                const dVal = dateInput ? dateInput.value : '';
                modalSub.textContent = sessions.length > 0
                    ? `${sessions.length} lecture${sessions.length > 1 ? 's' : ''} available`
                    : 'Choose lecture session';
                
                const dateTextEl = document.getElementById('syllabus-modal-date-text');
                if (dateTextEl) {
                    if (dVal) {
                        try {
                            const parts = dVal.split('-');
                            const d = new Date(parts[0], parts[1] - 1, parts[2]);
                            dateTextEl.textContent = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
                        } catch(e) {
                            dateTextEl.textContent = dVal;
                        }
                    } else {
                        dateTextEl.textContent = 'Today';
                    }
                }
            }

            const formatTime = (tStr) => {
                if (!tStr) return '';
                const parts = tStr.split(':');
                let h = parseInt(parts[0], 10);
                const m = parts[1] || '00';
                const ampm = h >= 12 ? 'PM' : 'AM';
                h = h % 12 || 12;
                return `${h}:${m} ${ampm}`;
            };

            let html = '';
            if (!sessions || sessions.length === 0) {
                grid.innerHTML = `
                    <div style="padding: 40px 20px; text-align: center;">
                        <div style="width: 54px; height: 54px; border-radius: 14px; background: #f1f5f9; display: grid; place-items: center; margin: 0 auto 12px; color: #94a3b8; font-size: 22px;">
                            <i class="fa-solid fa-calendar-xmark"></i>
                        </div>
                        <h4 style="margin: 0 0 6px 0; font-size: 15px; font-weight: 800; color: #1e293b;">No Lectures Available</h4>
                        <p style="margin: 0; font-size: 12px; color: #64748b; font-weight: 500;">No lecture sessions were recorded on this date.</p>
                    </div>
                `;
                return;
            }

            sessions.forEach(s => {
                const ta = Array.isArray(s.teacher_assignments) ? s.teacher_assignments[0] : s.teacher_assignments;
                const subjName = ta?.subjects?.subject_name || 'Subject';
                const className = ta?.classes?.class_name || 'Class';
                const batchName = ta?.batches?.batch_name || 'Div';
                const semName = ta?.semesters?.semester_name || '';

                const timeSlot = `${formatTime(s.start_time)} – ${formatTime(s.end_time)}`;
                const durationHrs = s.lecture_count || 1;
                const durationLabel = durationHrs > 1 ? `${durationHrs}h Block` : `1h`;

                const loggedItem = loggedMap[s.id];
                const isLogged = !!loggedItem;
                const isSelected = s.id === activeId;

                html += `
                    <div onclick="selectSyllabusAttendanceSession('${s.id}'); toggleSyllabusSessionModal(false);" 
                         style="background: ${isSelected ? '#f5f7ff' : '#ffffff'}; border: ${isSelected ? '2px solid var(--primary)' : '1px solid #e2e8f0'}; border-radius: 12px; padding: 11px 14px; cursor: pointer; transition: all 0.2s; box-shadow: ${isSelected ? '0 3px 10px rgba(99,102,241,0.1)' : '0 1px 3px rgba(0,0,0,0.02)'}; display: flex; align-items: center; justify-content: space-between; gap: 12px;">
                        
                        <!-- Left: Icon + Info -->
                        <div style="display: flex; align-items: center; gap: 11px; flex: 1; min-width: 0;">
                            <div style="width: 36px; height: 36px; border-radius: 10px; background: ${isSelected ? 'linear-gradient(135deg, #4f46e5, #7c3aed)' : '#f1f5f9'}; color: ${isSelected ? 'white' : 'var(--primary)'}; display: grid; place-items: center; font-size: 15px; flex-shrink: 0; box-shadow: ${isSelected ? '0 3px 8px rgba(79,70,229,0.22)' : 'none'};">
                                <i class="fa-solid fa-chalkboard-user"></i>
                            </div>
                            <div style="flex: 1; min-width: 0;">
                                <!-- Line 1: Subject + Class / Batch / Sem (Single Line) -->
                                <div style="display: flex; align-items: center; gap: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 3px;">
                                    <span style="font-size: 14px; font-weight: 800; color: #0f172a; flex-shrink: 0;">${subjName}</span>
                                    <span style="color: #cbd5e1; font-weight: 700; flex-shrink: 0;">•</span>
                                    <span style="font-size: 11.5px; font-weight: 700; color: #475569; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                                        ${className} • ${batchName}${semName ? ' • ' + semName : ''}
                                    </span>
                                </div>

                                <!-- Line 2: Start Time to End Time + Duration (Single Line) -->
                                <div style="display: flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 600; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <span style="color: #1e293b; font-weight: 700; display: inline-flex; align-items: center; gap: 3px; flex-shrink: 0;">
                                        <i class="fa-regular fa-clock" style="color: var(--primary); font-size: 10.5px;"></i>${timeSlot}
                                    </span>
                                    <span style="color: #cbd5e1; font-weight: 700; flex-shrink: 0;">•</span>
                                    <span style="font-size: 9.5px; font-weight: 800; background: #e0e7ff; color: #3730a3; padding: 1px 6px; border-radius: 4px; flex-shrink: 0;">
                                        ${durationLabel}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <!-- Right: Action Indicator -->
                        <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                            <div style="width: 26px; height: 26px; border-radius: 50%; background: ${isSelected ? 'var(--primary)' : '#f8fafc'}; border: 1px solid ${isSelected ? 'var(--primary)' : '#cbd5e1'}; color: ${isSelected ? 'white' : '#64748b'}; display: grid; place-items: center; font-size: 10.5px;">
                                <i class="fa-solid ${isSelected ? 'fa-check' : 'fa-chevron-right'}"></i>
                            </div>
                        </div>
                    </div>
                `;
            });
            grid.innerHTML = html;
        }
        window.renderSyllabusSessionModalGrid = renderSyllabusSessionModalGrid;

        function toggleSyllabusSessionModal(open) {
            const modal = document.getElementById('syllabus-session-modal');
            if (!modal) return;
            if (typeof open === 'boolean') {
                modal.style.display = open ? 'flex' : 'none';
            } else {
                modal.style.display = (modal.style.display === 'none' || modal.style.display === '') ? 'flex' : 'none';
            }
            if (modal.style.display === 'flex') {
                renderSyllabusSessionModalGrid();
                if (window.lucide) lucide.createIcons();
            }
        }
        window.toggleSyllabusSessionModal = toggleSyllabusSessionModal;

        function selectSyllabusAttendanceSession(sessionId) {
            const sessions = window._availableAttendanceSessions || [];
            const session = sessions.find(s => s.id === sessionId);
            if (!session) return;

            window._activeAttendanceSession = session;
            const sessInput = document.getElementById('syllabus-active-session-id');
            if (sessInput) sessInput.value = session.id;

            const assignInput = document.getElementById('syllabus-assignment');
            if (assignInput) assignInput.value = session.teacher_assignment_id;
            currentSyllabusAssignmentId = session.teacher_assignment_id;

            // Render single clean Selected Session Card
            const container = document.getElementById('syllabus-sessions-container');
            if (container) {
                const ta = Array.isArray(session.teacher_assignments) ? session.teacher_assignments[0] : session.teacher_assignments;
                const subjName = ta?.subjects?.subject_name || 'Subject';
                const className = ta?.classes?.class_name || 'Class';
                const batchName = ta?.batches?.batch_name || 'Div';
                const semName = ta?.semesters?.semester_name || '';

                const formatTime = (tStr) => {
                    if (!tStr) return '';
                    const parts = tStr.split(':');
                    let h = parseInt(parts[0], 10);
                    const m = parts[1] || '00';
                    const ampm = h >= 12 ? 'PM' : 'AM';
                    h = h % 12 || 12;
                    return `${h}:${m} ${ampm}`;
                };

                const timeSlot = `${formatTime(session.start_time)} – ${formatTime(session.end_time)}`;
                const durationHrs = session.lecture_count || 1;
                const durationLabel = durationHrs > 1 ? `${durationHrs}h Block` : `1h`;

                container.innerHTML = `
                    <div id="syllabus-selected-session-trigger" onclick="toggleSyllabusSessionModal(true)" style="display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; background: white; border: 1.5px solid #cbd5e1; border-radius: 12px; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.03); transition: all 0.2s; gap: 10px;">
                        <div style="display: flex; align-items: center; gap: 10px; overflow: hidden; flex: 1; min-width: 0;">
                            <div style="width: 36px; height: 36px; border-radius: 10px; background: linear-gradient(135deg, #4f46e5, #7c3aed); display: grid; place-items: center; flex-shrink: 0; box-shadow: 0 2px 8px rgba(79,70,229,0.2); color: white; font-size: 15px;">
                                <i class="fa-solid fa-chalkboard-user"></i>
                            </div>
                            <div style="overflow: hidden; flex: 1; min-width: 0;">
                                <!-- Line 1: Subject + Class / Batch / Sem (Single Line) -->
                                <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <h4 style="margin: 0; font-size: 14px; color: #0f172a; font-weight: 800; flex-shrink: 0;">${subjName}</h4>
                                    <span style="color: #cbd5e1; font-weight: 700; flex-shrink: 0;">•</span>
                                    <span style="font-size: 11.5px; font-weight: 700; color: #475569; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                                        ${className} • ${batchName}${semName ? ' • ' + semName : ''}
                                    </span>
                                </div>
                                <!-- Line 2: Timing + Duration (Single Line) -->
                                <div style="font-size: 11px; font-weight: 600; color: #64748b; display: flex; align-items: center; gap: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    <span style="color: #1e293b; font-weight: 700; display: inline-flex; align-items: center; gap: 3px; flex-shrink: 0;">
                                        <i class="fa-regular fa-clock" style="color: var(--primary); font-size: 10.5px;"></i>${timeSlot}
                                    </span>
                                    <span style="color: #cbd5e1; font-weight: 700; flex-shrink: 0;">•</span>
                                    <span style="font-size: 9.5px; font-weight: 800; background: #e0e7ff; color: #3730a3; padding: 1px 6px; border-radius: 4px; flex-shrink: 0;">
                                        ${durationLabel}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div style="display: flex; align-items: center; gap: 4px; flex-shrink: 0; margin-left: 4px;">
                            ${sessions.length > 1 ? `
                                <span style="font-size: 10.5px; font-weight: 800; color: var(--primary); background: #eef2ff; padding: 3px 8px; border-radius: 6px; border: 1px solid #c7d2fe; display: flex; align-items: center; gap: 3px; white-space: nowrap;">
                                    <span>Switch</span> <i class="fa-solid fa-chevron-down" style="font-size: 8px;"></i>
                                </span>
                            ` : `
                                <span style="width: 24px; height: 24px; border-radius: 50%; background: #ecfdf5; color: #059669; display: grid; place-items: center; font-size: 11px;"><i class="fa-solid fa-check"></i></span>
                            `}
                        </div>
                    </div>
                `;
            }

            // Update modal state highlight
            renderSyllabusSessionModalGrid();

            // Automatically load units for this session's subject
            loadUnitsForAssignment();
        }
        window.selectSyllabusAttendanceSession = selectSyllabusAttendanceSession;

        async function loadSyllabusAssignments() {
            try {
                if (!sessionProfileId) return;

                const assignments = await fetchTeacherAssignments();

                const select = document.getElementById('syllabus-assignment');
                const trackSelect = document.getElementById('syllabus-track-assignment');
                
                const grid = document.getElementById('syllabus-assignment-grid');
                const trackGrid = document.getElementById('syllabus-track-assignment-grid');
                
                if (grid) grid.innerHTML = '';
                if (trackGrid) trackGrid.innerHTML = '';

                if (!assignments || assignments.length === 0) {
                    if (grid) grid.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight: 600; background: var(--bg); border-radius: 12px;">No subjects found</div>';
                    if (trackGrid) trackGrid.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight: 600; background: var(--bg); border-radius: 12px;">No subjects found</div>';
                } else {
                    assignments.forEach((a, index) => {
                        const title = a.subjects?.subject_name || 'Unknown Subject';
                        const className = a.classes?.class_name || 'Class';
                        const sem = a.semesters?.semester_name || 'N/A';
                        const batchName = a.batches?.batch_name || 'All Batches';
                        
                        const renderCard = (targetGrid, targetSelect, targetTriggerContentId, targetModalId, onChangeCallback) => {
                            if (!targetGrid || !targetSelect) return;
                            const card = document.createElement('div');
                            card.className = 'subject-sel-card';
                            card.dataset.id = a.id;
                            card.innerHTML = `
                                <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 13.5px; color: var(--slate); font-weight: 800; transition: color 0.2s; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; max-width: 140px;">${title}</h4>
                                    <span style="font-size: 9.5px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 6px; border-radius: 5px; text-transform: uppercase; flex-shrink: 0; white-space: nowrap;">${batchName}</span>
                                    <span style="font-size: 10px; font-weight: 700; background: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 5px; border: 1px solid #e2e8f0; flex-shrink: 0; white-space: nowrap;">${className}</span>
                                    <span style="font-size: 10px; font-weight: 700; background: #fef3c7; color: #b45309; padding: 2px 6px; border-radius: 5px; border: 1px solid #fde68a; flex-shrink: 0; white-space: nowrap;">${formatSemBadge(sem)}</span>
                                </div>
                                <div class="sel-indicator" style="width: 18px; height: 18px; border-radius: 50%; border: 1.5px solid var(--border); display: grid; place-items: center; transition: all 0.2s; flex-shrink: 0;"></div>
                            `;
                            card.onclick = () => {
                                targetGrid.querySelectorAll('.subject-sel-card').forEach(c => {
                                    c.style.borderColor = 'var(--border)';
                                    c.style.background = 'var(--white)';
                                    c.style.boxShadow = 'none';
                                    c.querySelector('h4').style.color = 'var(--slate)';
                                    c.querySelector('.sel-indicator').innerHTML = '';
                                    c.querySelector('.sel-indicator').style.borderColor = 'var(--border)';
                                    c.querySelector('.sel-indicator').style.background = 'transparent';
                                });
                                card.style.borderColor = '#3b82f6';
                                card.style.background = 'rgba(59, 130, 246, 0.03)';
                                card.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.12)';
                                card.querySelector('h4').style.color = '#3b82f6';
                                const ind = card.querySelector('.sel-indicator');
                                ind.style.borderColor = '#3b82f6';
                                ind.style.background = '#3b82f6';
                                ind.innerHTML = '<i data-lucide="check" size="12" color="white" stroke-width="3.5"></i>';
                                if (window.lucide) window.lucide.createIcons();
                                
                                const triggerContent = document.getElementById(targetTriggerContentId);
                                if (triggerContent) {
                                    triggerContent.innerHTML = `
                                        <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                            <h4 style="margin: 0; font-size: 14px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</h4>
                                            <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase; flex-shrink: 0;">${batchName}</span>
                                        </div>
                                        <span style="font-size: 11px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${className} • ${formatSemBadge(sem)}</span>
                                    `;
                                }
                                
                                const modal = document.getElementById(targetModalId);
                                if(modal && modal.style.display === 'flex') modal.style.display = 'none';
                                
                                targetSelect.value = a.id;
                                if (onChangeCallback) onChangeCallback();
                            };
                            targetGrid.appendChild(card);
                            if(index === 0 && targetGrid !== grid) card.click();
                        };

                        renderCard(grid, select, 'syllabus-assignment-trigger-content', 'syllabus-assignment-modal', () => {
                            currentSyllabusAssignmentId = select.value;
                            if (window._activeAttendanceSession) {
                                loadUnitsForAssignment();
                            }
                        });

                        renderCard(trackGrid, trackSelect, 'syllabus-track-assignment-trigger-content', 'syllabus-track-assignment-modal', () => {
                            loadSyllabusTrack();
                        });
                    });
                }
            } catch (e) {
                console.error("Failed to load syllabus assignments", e);
                showToast("Failed to load assignments", "error");
            }
        }

        function checkAttendanceSunday() {
            // Allow teachers to take attendance on Sundays without blocking
            const formContents = document.getElementById('take-form-contents');
            if (formContents) formContents.style.display = 'block';
            const sundayMsg = document.getElementById('take-sunday-msg');
            if (sundayMsg) sundayMsg.style.display = 'none';
        }

        // Strict Faculty Compliance & Automated Routing
        window._unitComplianceMap = {};

        function showStrictComplianceModal(type, unitId) {
            const modal = document.getElementById('strict-compliance-modal');
            if (!modal) return;
            
            const comp = window._unitComplianceMap ? window._unitComplianceMap[unitId] : null;
            const unitNo = comp ? comp.unitNo : '';
            const unitName = comp ? comp.unitName : 'Selected Unit';
            const assignId = comp ? comp.assignmentId : (currentSyllabusAssignmentId || '');
            
            const badgeEl = document.getElementById('compliance-unit-badge');
            if (badgeEl) badgeEl.innerText = unitNo || 'U';
            const titleU = document.getElementById('compliance-unit-title');
            if (titleU) titleU.innerText = `Unit ${unitNo}: ${unitName}`;
            const statusU = document.getElementById('compliance-unit-status');
            if (statusU) {
                statusU.innerText = comp 
                    ? `${comp.notesCount} Study Note(s) • ${comp.videosCount} Video(s) • ${comp.hasAssignment ? 'Assignment Active' : 'No Assignment'}` 
                    : '';
            }
            
            const titleEl = document.getElementById('compliance-modal-title');
            const tagEl = document.getElementById('compliance-modal-tag');
            const bodyEl = document.getElementById('compliance-modal-body');
            const actionsEl = document.getElementById('compliance-modal-actions');
            const iconEl = document.getElementById('compliance-modal-icon');
            
            if (type === 'materials') {
                if (tagEl) { tagEl.innerText = 'College Policy Requirement'; tagEl.style.color = '#e11d48'; }
                if (iconEl) {
                    iconEl.style.background = '#e11d48';
                    iconEl.innerHTML = '<i class="fa-solid fa-book-bookmark" style="font-size: 20px;"></i>';
                }
                if (titleEl) titleEl.innerText = 'Study Material Required (>25%)';
                if (bodyEl) {
                    bodyEl.innerHTML = `To advance <strong>Unit ${unitNo}: ${unitName}</strong> past <strong>25%</strong>, college rules strictly require you to upload at least <strong>1 study note</strong> or <strong>1 video lecture</strong> for your students. Progress cannot be marked further until material is provided.`;
                }
                
                if (actionsEl) {
                    actionsEl.innerHTML = `
                        <button onclick="jumpToNotesForUnit('${assignId}', '${unitId}')" style="width: 100%; padding: 13px 16px; background: linear-gradient(135deg, #4f46e5, #6366f1); color: white; border: none; border-radius: 12px; font-weight: 800; font-size: 13px; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; box-shadow: 0 4px 12px rgba(79,70,229,0.3); transition: transform 0.15s;">
                            <i class="fa-solid fa-file-arrow-up"></i>
                            <span>Upload Study Note Now</span>
                        </button>
                        <button onclick="jumpToVideosForUnit('${assignId}', '${unitId}')" style="width: 100%; padding: 13px 16px; background: linear-gradient(135deg, #db2777, #ec4899); color: white; border: none; border-radius: 12px; font-weight: 800; font-size: 13px; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; box-shadow: 0 4px 12px rgba(219,39,119,0.3); transition: transform 0.15s;">
                            <i class="fa-solid fa-video"></i>
                            <span>Add Video Lecture Now</span>
                        </button>
                        <button onclick="closeStrictComplianceModal()" style="width: 100%; padding: 11px; background: #f1f5f9; color: #475569; border: 1px solid #e2e8f0; border-radius: 12px; font-weight: 700; font-size: 13px; cursor: pointer;">
                            Cancel & Keep ≤ 25%
                        </button>
                    `;
                }
            } else if (type === 'assignment') {
                if (tagEl) { tagEl.innerText = 'Assessment Policy Requirement'; tagEl.style.color = '#d97706'; }
                if (iconEl) {
                    iconEl.style.background = '#d97706';
                    iconEl.innerHTML = '<i class="fa-solid fa-clipboard-check" style="font-size: 20px;"></i>';
                }
                if (titleEl) titleEl.innerText = 'Unit Assessment Required (100%)';
                if (bodyEl) {
                    bodyEl.innerHTML = `To mark <strong>Unit ${unitNo}: ${unitName}</strong> as <strong>100% Completed</strong>, you must first create and publish an end-of-unit assignment for students. Completion bonus points and 100% status will unlock as soon as the assignment is published.`;
                }
                
                if (actionsEl) {
                    actionsEl.innerHTML = `
                        <button onclick="jumpToAssignmentForUnit('${assignId}', '${unitId}')" style="width: 100%; padding: 13px 16px; background: linear-gradient(135deg, #d97706, #f59e0b); color: white; border: none; border-radius: 12px; font-weight: 800; font-size: 13px; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; box-shadow: 0 4px 12px rgba(217,119,6,0.3); transition: transform 0.15s;">
                            <i class="fa-solid fa-list-check"></i>
                            <span>Create Unit Assignment Now</span>
                        </button>
                        <button onclick="closeStrictComplianceModal()" style="width: 100%; padding: 11px; background: #f1f5f9; color: #475569; border: 1px solid #e2e8f0; border-radius: 12px; font-weight: 700; font-size: 13px; cursor: pointer;">
                            Cancel & Keep at 99%
                        </button>
                    `;
                }
            }
            
            modal.style.display = 'flex';
        }

        function closeStrictComplianceModal() {
            const modal = document.getElementById('strict-compliance-modal');
            if (modal) modal.style.display = 'none';
        }

        // Automated 1-Click Jumps with Auto-Fill
        function jumpToNotesForUnit(assignmentId, unitId) {
            closeStrictComplianceModal();
            openNotesHub();
            
            const comp = window._unitComplianceMap ? window._unitComplianceMap[unitId] : null;
            const hasExistingNotes = comp && comp.notesCount > 0;
            switchNoteTab(hasExistingNotes ? 'view' : 'create');
            
            setTimeout(() => {
                const assignmentObj = window.teacherAssignments ? window.teacherAssignments.find(a => a.id === assignmentId) : null;
                if (assignmentObj) {
                    // Update create tab fields if present
                    const createAssignEl = document.getElementById('note-assignment');
                    if (createAssignEl) createAssignEl.value = assignmentId;
                    const subEl = document.getElementById('note-assignment-subject');
                    if (subEl) subEl.value = assignmentObj.subject_id;
                    const bEl = document.getElementById('note-assignment-batch');
                    if (bEl) bEl.value = assignmentObj.batch_id || '';
                    const trigger = document.getElementById('note-assignment-trigger-content');
                    if (trigger) {
                        const title = assignmentObj.subjects?.subject_name || 'Subject';
                        const className = assignmentObj.classes?.class_name || '';
                        const sem = assignmentObj.semesters?.semester_name || '';
                        const batch = assignmentObj.batches?.batch_name || 'All';
                        trigger.innerHTML = `
                            <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                <h4 style="margin: 0; font-size: 14px; color: var(--slate); font-weight: 800;">${title}</h4>
                                <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase;">${batch}</span>
                            </div>
                            <span style="font-size: 11px; font-weight: 600; color: var(--text-muted);">${className}${sem ? ' • ' + sem : ''}</span>
                        `;
                    }
                    
                    // Update view filter fields if present
                    const filterAssignEl = document.getElementById('filter-assignment');
                    if (filterAssignEl) {
                        filterAssignEl.value = assignmentId;
                        const filterTrigger = document.getElementById('filter-assignment-trigger-content');
                        if (filterTrigger) {
                            const title = assignmentObj.subjects?.subject_name || 'Subject';
                            const className = assignmentObj.classes?.class_name || '';
                            const sem = assignmentObj.semesters?.semester_name || '';
                            const batch = assignmentObj.batches?.batch_name || 'All';
                            filterTrigger.innerHTML = `
                                <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 14px; color: var(--slate); font-weight: 800;">${title}</h4>
                                    <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase;">${batch}</span>
                                </div>
                                <span style="font-size: 11px; font-weight: 600; color: var(--text-muted);">${className}${sem ? ' • ' + sem : ''}</span>
                            `;
                        }
                    }

                    if (hasExistingNotes) {
                        if (typeof loadNotesForView === 'function') loadNotesForView();
                    } else {
                        loadUnitsForNotes().then(() => {
                            if (unitId) {
                                document.getElementById('note-unit').value = unitId;
                                const pills = document.querySelectorAll('#note-unit-container .unit-pill');
                                if (comp) {
                                    pills.forEach(p => {
                                        if (p.textContent.includes(comp.unitName) || p.textContent.includes(`Unit ${comp.unitNo}`)) {
                                            p.click();
                                        }
                                    });
                                }
                                checkExistingNote();
                                setTimeout(() => {
                                    const titleEl = document.getElementById('note-title');
                                    if (titleEl && comp && !titleEl.value) {
                                        titleEl.value = `Unit ${comp.unitNo} Notes: ${comp.unitName}`;
                                    }
                                    const linkEl = document.getElementById('note-link');
                                    if (linkEl) linkEl.focus();
                                }, 200);
                            }
                        });
                    }
                }
            }, 100);
        }

        function jumpToVideosForUnit(assignmentId, unitId) {
            closeStrictComplianceModal();
            openVideosHub();
            
            setTimeout(() => {
                const assignmentObj = window.teacherAssignments ? window.teacherAssignments.find(a => a.id === assignmentId) : null;
                if (assignmentObj) {
                    document.getElementById('video-assignment').value = assignmentId;
                    document.getElementById('video-assignment-subject').value = assignmentObj.subject_id;
                    document.getElementById('video-assignment-batch').value = assignmentObj.batch_id || '';
                    const yearInp = document.getElementById('video-assignment-academic-year');
                    if (yearInp) yearInp.value = assignmentObj.academic_year_id || '';
                    document.getElementById('video-unit').value = unitId || '';

                    const promptEl = document.getElementById('video-select-subject-prompt');
                    if (promptEl) promptEl.style.display = 'none';
                    const contentWrapper = document.getElementById('video-subject-content-wrapper');
                    if (contentWrapper) contentWrapper.style.display = 'block';

                    loadUnitsForVideos();
                }
            }, 150);
        }

        function jumpToAssignmentForUnit(assignmentId, unitId) {
            closeStrictComplianceModal();
            openAssignmentsHub();
            switchAssignmentTab('create');
            
            setTimeout(() => {
                const assignmentObj = window.teacherAssignments ? window.teacherAssignments.find(a => a.id === assignmentId) : null;
                if (assignmentObj) {
                    const subName = assignmentObj.subjects?.subject_name || 'Subject';
                    const className = assignmentObj.classes?.class_name || '';
                    const sem = assignmentObj.semesters?.semester_name || '';
                    const batch = assignmentObj.batches?.batch_name || 'All';
                    const details = `${className}${sem ? ' • ' + sem : ''} • ${batch}`;
                    selectAssignSubject(assignmentId, assignmentObj.subject_id, assignmentObj.batch_id || '', subName, details);
                    
                    setTimeout(() => {
                        const comp = window._unitComplianceMap ? window._unitComplianceMap[unitId] : null;
                        if (unitId) {
                            const pills = document.querySelectorAll('#assign-unit-container .unit-pill');
                            pills.forEach(p => {
                                if (comp && (p.textContent.includes(comp.unitName) || p.textContent.includes(`Unit ${comp.unitNo}`))) {
                                    p.click();
                                }
                            });
                            setTimeout(() => {
                                const titleEl = document.getElementById('assign-title');
                                if (titleEl && comp && !titleEl.value) {
                                    titleEl.value = `Unit ${comp.unitNo} Assessment: ${comp.unitName}`;
                                }
                                const descEl = document.getElementById('assign-desc');
                                if (descEl) descEl.focus();
                            }, 200);
                        }
                    }, 300);
                }
            }, 100);
        }

        // Global in-memory cache for syllabus units & topic checklist
        window._unitTopicsMap = {};
        window._unitPreviousPctMap = {};

        async function loadUnitsForAssignment() {
            const container = document.getElementById('syllabus-units-container');
            const sundayMsg = document.getElementById('syllabus-sunday-msg');
            if (sundayMsg) sundayMsg.style.display = 'none';

            // CRITICAL: Only show units progress AFTER an attendance session is actively selected!
            if (!window._activeAttendanceSession || !window._activeAttendanceSession.id) {
                if (container) container.innerHTML = '';
                return;
            }

            const select = document.getElementById('syllabus-assignment');
            if (!select || !select.value) {
                if (container) container.innerHTML = '';
                return;
            }
            currentSyllabusAssignmentId = select.value;
            const assignmentObj = (window.teacherAssignments ? window.teacherAssignments.find(a => a.id === currentSyllabusAssignmentId) : null) || window._activeAttendanceSession?.teacher_assignments;
            const subjectId = assignmentObj?.subjects?.id || assignmentObj?.subject_id;
            let subjectName = (assignmentObj?.subjects?.subject_name || '').trim();
            let subjectCode = (assignmentObj?.subjects?.subject_code || '').trim();
            const instituteId = assignmentObj?.institute_id || localStorage.getItem('cached_teacher_institute_id') || localStorage.getItem('onecollege_institute_id');
            const dateVal = document.getElementById('mark-date').value || (new Date()).toISOString().split('T')[0];

            container.innerHTML = '<div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 13px;"><i class="fa-solid fa-spinner fa-spin" style="margin-right: 8px; color: var(--primary);"></i>Loading syllabus topics & compliance...</div>';

            try {
                // If subject_code not present on assignmentObj, lookup from subjects table
                if (!subjectCode && subjectId) {
                    try {
                        const { data: sRow } = await supabaseClient
                            .from('subjects')
                            .select('subject_code, subject_name, short_name')
                            .eq('id', subjectId)
                            .maybeSingle();
                        if (sRow) {
                            subjectCode = (sRow.subject_code || '').trim();
                            if (!subjectName) subjectName = (sRow.subject_name || '').trim();
                        }
                    } catch(e) {}
                }

                // 1. Fetch units for the subject
                let { data: units, error: unitsError } = await supabaseClient
                    .from('syllabus_units')
                    .select('id, unit_no, unit_name, description, total_topics, completed_topics, current_percent')
                    .eq('subject_id', subjectId)
                    .is('deleted_at', null)
                    .order('unit_no');

                if (unitsError) throw unitsError;

                // 1b. Check Global Curriculum Master (system_subjects & system_syllabus_units / topics)
                let systemUnitsList = [];
                let systemTopicsList = [];
                try {
                    let matchedSysSubId = null;
                    if (subjectCode) {
                        const { data: matchCode } = await supabaseClient
                            .from('system_subjects')
                            .select('id, subject_code, name')
                            .ilike('subject_code', subjectCode)
                            .maybeSingle();
                        if (matchCode) matchedSysSubId = matchCode.id;
                    }
                    if (!matchedSysSubId && subjectName) {
                        const { data: matchName } = await supabaseClient
                            .from('system_subjects')
                            .select('id, subject_code, name')
                            .ilike('name', subjectName)
                            .maybeSingle();
                        if (matchName) matchedSysSubId = matchName.id;
                    }

                    if (matchedSysSubId) {
                        const { data: sUnits } = await supabaseClient
                            .from('system_syllabus_units')
                            .select('id, subject_id, unit_number, title, weightage_marks')
                            .eq('subject_id', matchedSysSubId)
                            .order('unit_number');
                        if (sUnits && sUnits.length > 0) {
                            systemUnitsList = sUnits;
                            const sUnitIds = sUnits.map(su => su.id);
                            const { data: sTopics } = await supabaseClient
                                .from('system_syllabus_topics')
                                .select('id, unit_id, topic_no, title, sort_order')
                                .in('unit_id', sUnitIds)
                                .order('sort_order', { ascending: true });
                            if (sTopics) systemTopicsList = sTopics;
                        }
                    }
                } catch (sysErr) {
                    console.warn('System curriculum blueprint lookup notice:', sysErr);
                }

                // Fallback: If tenant syllabus_units is empty, adapt systemUnitsList
                if ((!units || units.length === 0) && systemUnitsList.length > 0) {
                    units = systemUnitsList.map(su => ({
                        id: su.id,
                        unit_no: su.unit_number,
                        unit_name: su.title || ('Unit ' + su.unit_number),
                        description: '',
                        total_topics: 0,
                        completed_topics: 0,
                        current_percent: 0,
                        _is_system_unit: true
                    }));
                }

                if (!units || units.length === 0) {
                    container.innerHTML = '<div style="padding: 32px 16px; text-align: center; color: var(--text-muted); font-size: 13px;"><i class="fa-solid fa-book-open" style="font-size: 32px; margin-bottom: 10px; color: #cbd5e1; display: block;"></i>No syllabus units configured for this subject yet.</div>';
                    return;
                }

                const unitIds = units.map(u => u.id).filter(Boolean);

                // 2. High-performance parallel fetch for real database topics, progress logs, notes, videos, assignments
                const [topicsRes, progRes, notesRes, videosRes, assignRes] = await Promise.all([
                    supabaseClient
                        .from('syllabus_topics')
                        .select('id, unit_id, subject_id, topic_no, topic_title, is_completed, completed_at, completed_by')
                        .in('unit_id', unitIds)
                        .is('deleted_at', null)
                        .order('topic_no', { ascending: true }),
                    supabaseClient
                        .from('syllabus_progress')
                        .select('unit_id, added_percent, total_percent, progress_date, topics_covered')
                        .eq('teacher_assignment_id', currentSyllabusAssignmentId)
                        .is('deleted_at', null),
                    supabaseClient
                        .from('unit_study_materials')
                        .select('unit_id')
                        .eq('subject_id', subjectId)
                        .is('deleted_at', null),
                    supabaseClient
                        .from('lecture_videos')
                        .select('unit_id')
                        .eq('subject_id', subjectId)
                        .is('deleted_at', null),
                    supabaseClient
                        .from('unit_assignments')
                        .select('unit_id, title')
                        .eq('subject_id', subjectId)
                        .is('deleted_at', null)
                ]);

                let allTopics = topicsRes.data || [];
                // Secondary fallback by subject_id if unit_id query returned 0 topics
                if (allTopics.length === 0 && subjectId) {
                    const { data: bySubTopics } = await supabaseClient
                        .from('syllabus_topics')
                        .select('id, unit_id, subject_id, topic_no, topic_title, is_completed, completed_at, completed_by')
                        .eq('subject_id', subjectId)
                        .is('deleted_at', null)
                        .order('topic_no', { ascending: true });
                    if (bySubTopics && bySubTopics.length > 0) allTopics = bySubTopics;
                }

                const allProgress = progRes.data || [];
                const allNotes = notesRes.data || [];
                const allVideos = videosRes.data || [];
                const allAssignments = assignRes.data || [];

                // Build compliance map
                const complianceMap = {};
                units.forEach(u => {
                    complianceMap[u.id] = {
                        unitId: u.id,
                        unitNo: u.unit_no,
                        unitName: u.unit_name,
                        notesCount: 0,
                        videosCount: 0,
                        hasAssignment: false,
                        assignmentTitle: '',
                        assignmentId: currentSyllabusAssignmentId,
                        subjectId: subjectId
                    };
                });
                allNotes.forEach(n => { if (complianceMap[n.unit_id]) complianceMap[n.unit_id].notesCount++; });
                allVideos.forEach(v => { if (complianceMap[v.unit_id]) complianceMap[v.unit_id].videosCount++; });
                allAssignments.forEach(a => {
                    if (complianceMap[a.unit_id]) {
                        complianceMap[a.unit_id].hasAssignment = true;
                        complianceMap[a.unit_id].assignmentTitle = a.title || '';
                    }
                });
                window._unitComplianceMap = complianceMap;

                // Group topics by unit with multi-source fallback (DB topics -> System Blueprint -> Unit description -> total_topics count)
                const topicsByUnit = {};
                units.forEach(u => {
                    // Source 1: Direct matches from syllabus_topics table
                    let unitTopics = allTopics.filter(t => t.unit_id === u.id);

                    // Source 1b: If unlinked unit_id in syllabus_topics, check topic_no prefix matching (e.g. 1.1 under Unit 1)
                    if (unitTopics.length === 0 && allTopics.length > 0) {
                        unitTopics = allTopics.filter(t => {
                            const tNo = String(t.topic_no || '').trim();
                            return tNo.startsWith(u.unit_no + '.') || tNo === String(u.unit_no);
                        });
                    }

                    // Source 2: Global System Syllabus Topics (created in Curriculum Master)
                    if (unitTopics.length === 0 && systemTopicsList.length > 0) {
                        let sysMatching = systemTopicsList.filter(st => st.unit_id === u.id);
                        if (sysMatching.length === 0) {
                            const matchingSysUnit = systemUnitsList.find(su => Number(su.unit_number) === Number(u.unit_no));
                            if (matchingSysUnit) {
                                sysMatching = systemTopicsList.filter(st => st.unit_id === matchingSysUnit.id);
                            }
                        }
                        if (sysMatching.length > 0) {
                            unitTopics = sysMatching.map(st => ({
                                id: st.id,
                                unit_id: u.id,
                                subject_id: subjectId,
                                topic_no: st.topic_no,
                                topic_title: st.title || st.topic_title || `Topic ${st.topic_no}`,
                                is_completed: false,
                                _from_system: true
                            }));
                        }
                    }

                    // Source 3: Parse syllabus_units.description (created in Academic Data / Syllabus Manager)
                    if (unitTopics.length === 0 && u.description && u.description.trim()) {
                        const lines = u.description.split(/[\r\n]+/).map(l => l.trim()).filter(Boolean);
                        if (lines.length > 0) {
                            unitTopics = lines.map((l, idx) => {
                                const match = l.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:-]?\s*(.*)$/);
                                return {
                                    id: `desc_${u.id}_${idx + 1}`,
                                    unit_id: u.id,
                                    subject_id: subjectId,
                                    topic_no: match ? match[1] : `${u.unit_no}.${idx + 1}`,
                                    topic_title: match ? (match[2].trim() || match[1]) : l,
                                    is_completed: false,
                                    _from_desc: true
                                };
                            });
                        }
                    }

                    // Source 4: Unit total_topics count configured by administrator
                    if (unitTopics.length === 0 && Number(u.total_topics) > 0) {
                        const cnt = Math.min(25, Number(u.total_topics));
                        for (let i = 1; i <= cnt; i++) {
                            unitTopics.push({
                                id: `tot_${u.id}_${i}`,
                                unit_id: u.id,
                                subject_id: subjectId,
                                topic_no: `${u.unit_no}.${i}`,
                                topic_title: `Topic ${u.unit_no}.${i}`,
                                is_completed: false,
                                _from_total: true
                            });
                        }
                    }

                    // Strip any unwanted "Module X" / "(Module X)" text from topic titles
                    unitTopics.forEach(t => {
                        if (t.topic_title) {
                            t.topic_title = t.topic_title.replace(/\s*\([Mm]odule\s*\d+\)/gi, '').replace(/\s*-\s*[Mm]odule\s*\d+/gi, '').trim();
                        }
                    });

                    // Check recorded topics covered from syllabus_progress log for this unit
                    const unitProgressLogs = allProgress.filter(p => p.unit_id === u.id);
                    const coveredTopicKeys = new Set();
                    unitProgressLogs.forEach(p => {
                        if (p.topics_covered && Array.isArray(p.topics_covered)) {
                            p.topics_covered.forEach(tc => {
                                if (tc.id) coveredTopicKeys.add(String(tc.id));
                                if (tc.topic_no) coveredTopicKeys.add(String(tc.topic_no).trim());
                                if (tc.no) coveredTopicKeys.add(String(tc.no).trim());
                                if (tc.title) coveredTopicKeys.add(String(tc.title).trim().toLowerCase());
                            });
                        }
                    });

                    // Normalize is_completed strictly to boolean & lock confirmed completed topics
                    unitTopics.forEach(t => {
                        const isDbCompleted = !!(t.is_completed === true || t.is_completed === 'true' || t.is_completed === 1);
                        const isLogCompleted = coveredTopicKeys.has(String(t.id)) ||
                                               coveredTopicKeys.has(String(t.topic_no).trim()) ||
                                               coveredTopicKeys.has(String(t.topic_title || '').trim().toLowerCase());
                        t.is_completed = isDbCompleted || isLogCompleted;
                        t.is_saved = t.is_completed;
                    });

                    // Natural sort topics by topic number (1.1, 1.2 ... 1.10)
                    unitTopics.sort((a, b) => {
                        const numA = parseFloat(a.topic_no) || 0;
                        const numB = parseFloat(b.topic_no) || 0;
                        if (numA !== numB) return numA - numB;
                        return String(a.topic_no || '').localeCompare(String(b.topic_no || ''), undefined, { numeric: true });
                    });

                    topicsByUnit[u.id] = unitTopics;
                });
                window._unitTopicsMap = topicsByUnit;
                window._syllabusUnitsList = units;

                // Subject-wide Unit Progress calculation
                const totalUnitsCount = units.length;
                let completedUnitsCount = 0;
                let sumUnitPct = 0;
                units.forEach(u => {
                    const ut = topicsByUnit[u.id] || [];
                    const nTotal = ut.length;
                    const nDone = ut.filter(t => t.is_completed).length;
                    const dbPct = Math.round(Number(u.current_percent) || 0);
                    const calcPct = nTotal > 0 ? Math.round((nDone / nTotal) * 100) : 0;
                    const uPct = Math.min(100, Math.max(calcPct, dbPct));
                    sumUnitPct += uPct;
                    if (uPct >= 100) completedUnitsCount++;
                });
                const overallPct = totalUnitsCount > 0 ? Math.round(sumUnitPct / totalUnitsCount) : 0;

                // Determine active unit for slidable view
                let selectedUnitId = window._activeSyllabusUnitId;
                const hasSavedUnit = selectedUnitId && (selectedUnitId === 'all' || units.some(u => u.id === selectedUnitId));
                if (!hasSavedUnit) {
                    const firstIncomplete = units.find(u => {
                        const ut = topicsByUnit[u.id] || [];
                        const nd = ut.filter(t => t.is_completed).length;
                        const pct = Math.max(Math.round(Number(u.current_percent) || 0), ut.length > 0 ? Math.round((nd / ut.length) * 100) : 0);
                        return pct < 100;
                    });
                    selectedUnitId = firstIncomplete ? firstIncomplete.id : units[0].id;
                    window._activeSyllabusUnitId = selectedUnitId;
                }

                // Build HTML
                let htmlOut = `
                    <style>
                        .hide-scrollbar::-webkit-scrollbar { display: none; }
                        .syl-unit-pill {
                            display: inline-flex;
                            align-items: center;
                            gap: 6px;
                            padding: 5px 12px;
                            border-radius: 9px;
                            background: #f1f5f9;
                            color: var(--slate);
                            font-size: 11.5px;
                            font-weight: 700;
                            white-space: nowrap;
                            cursor: pointer;
                            border: 1px solid #e2e8f0;
                            transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
                            box-shadow: 0 1px 3px rgba(0,0,0,0.02);
                            flex-shrink: 0;
                            user-select: none;
                        }
                        .syl-unit-pill:hover {
                            background: #e2e8f0;
                        }
                        .syl-unit-pill.active {
                            background: linear-gradient(135deg, var(--primary), #8b5cf6) !important;
                            color: white !important;
                            border-color: transparent !important;
                            box-shadow: 0 3px 10px rgba(99,102,241,0.3) !important;
                        }
                        .syl-pill-pct {
                            font-size: 10px;
                            font-weight: 800;
                            padding: 1px 6px;
                            border-radius: 8px;
                            background: #e2e8f0;
                            color: #475569;
                            transition: all 0.2s;
                        }
                        .syl-pill-pct.done {
                            background: #dcfce7;
                            color: #16a34a;
                        }
                        .syl-unit-pill.active .syl-pill-pct {
                            background: rgba(255, 255, 255, 0.22) !important;
                            color: white !important;
                        }
                        .syl-unit-pill.active .syl-pill-pct.done {
                            background: rgba(255, 255, 255, 0.3) !important;
                            color: #ffffff !important;
                        }
                        .topic-item-card {
                            display: flex;
                            align-items: center;
                            gap: 9px;
                            padding: 8px 10px;
                            border-radius: 8px;
                            background: #f8fafc;
                            border: 1.5px solid #e2e8f0;
                            margin-bottom: 6px;
                            cursor: pointer;
                            user-select: none;
                            transition: all 0.15s ease;
                        }
                        .topic-item-card:hover {
                            background: #f1f5f9;
                            border-color: #cbd5e1;
                        }
                        .topic-item-card.is-completed {
                            background: #f0fdf4;
                            border-color: #86efac;
                        }
                        .topic-check-circle {
                            width: 20px;
                            height: 20px;
                            border-radius: 5px;
                            border: 2px solid #cbd5e1;
                            background: white;
                            display: grid;
                            place-items: center;
                            flex-shrink: 0;
                            transition: all 0.15s ease;
                        }
                        .topic-item-card.is-completed .topic-check-circle {
                            background: #10b981;
                            border-color: #10b981;
                            color: white;
                        }
                        .topic-num-pill {
                            font-size: 10.5px;
                            font-weight: 800;
                            color: #475569;
                            background: #e2e8f0;
                            padding: 2px 6px;
                            border-radius: 5px;
                            flex-shrink: 0;
                            font-family: monospace;
                        }
                        .topic-item-card.is-completed .topic-num-pill {
                            background: #dcfce7;
                            color: #15803d;
                        }
                        .topic-title-span {
                            flex: 1;
                            font-size: 12.5px;
                            font-weight: 600;
                            color: #1e293b;
                            line-height: 1.3;
                        }
                        .topic-item-card.is-completed .topic-title-span {
                            color: #166534;
                        }
                        .topic-badge-tag {
                            font-size: 10px;
                            font-weight: 700;
                            padding: 2px 6px;
                            border-radius: 10px;
                            flex-shrink: 0;
                            display: inline-flex;
                            align-items: center;
                            gap: 3px;
                        }
                        .topic-badge-tag.tag-done {
                            background: #dcfce7;
                            color: #16a34a;
                        }
                        .topic-badge-tag.tag-today {
                            background: #eff6ff;
                            color: #2563eb;
                            border: 1px solid #bfdbfe;
                        }
                        .topic-badge-tag.tag-pending {
                            background: #f1f5f9;
                            color: #94a3b8;
                        }
                        .unit-prog-bar-track {
                            width: 100%;
                            height: 5px;
                            background: #e2e8f0;
                            border-radius: 3px;
                            overflow: hidden;
                            margin: 6px 0 10px;
                        }
                        .unit-prog-bar-fill {
                            height: 100%;
                            background: linear-gradient(90deg, #6366f1, #10b981);
                            border-radius: 3px;
                            transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                        }
                    </style>

                    <!-- Compact Slim Syllabus Progress Banner -->
                    <div style="background: white; border: 1.5px solid #e2e8f0; border-radius: 12px; padding: 9px 12px; margin-bottom: 10px; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
                        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px;">
                            <div style="display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 800; color: #1e293b;">
                                <i class="fa-solid fa-chart-line" style="color: var(--primary); font-size: 11px;"></i>
                                <span>Progress</span>
                                <span style="font-size: 11px; font-weight: 600; color: #64748b;">
                                    • <span id="subject-covered-topics-count">${completedUnitsCount}</span> of <span id="subject-total-topics-count">${totalUnitsCount}</span> Units Completed
                                </span>
                            </div>
                            <div style="display: flex; align-items: baseline; gap: 3px;">
                                <span id="subject-overall-pct-badge" style="font-size: 13.5px; font-weight: 900; color: #059669; font-family: var(--font-head); line-height: 1;">${overallPct}%</span>
                                <span style="font-size: 9.5px; color: #94a3b8; font-weight: 700; text-transform: uppercase;">Done</span>
                            </div>
                        </div>
                        <div style="width: 100%; height: 5px; background: #f1f5f9; border-radius: 99px; overflow: hidden;">
                            <div id="subject-overall-progress-bar" style="width: ${overallPct}%; height: 100%; background: linear-gradient(90deg, #6366f1, #10b981); border-radius: 99px; transition: width 0.4s ease;"></div>
                        </div>
                    </div>
                `;

                // Slidable Unit Buttons Slider (identical smooth UX to Notes section)
                let sliderPillsHtml = `
                    <div id="syllabus-units-slider-container" style="display: flex; gap: 6px; overflow-x: auto; padding: 2px 2px 8px 2px; margin-bottom: 10px; scrollbar-width: none; -ms-overflow-style: none; -webkit-overflow-scrolling: touch;" class="hide-scrollbar">
                        <div class="syl-unit-pill ${selectedUnitId === 'all' ? 'active' : ''}" id="syl-unit-pill-all" onclick="selectSyllabusUnit('all')">
                            <i class="fa-solid fa-layer-group" style="font-size: 10.5px;"></i>
                            <span>All Units</span>
                            <span class="syl-pill-pct ${overallPct >= 100 ? 'done' : ''}" id="syl-pill-pct-all">${overallPct}%</span>
                        </div>
                `;

                units.forEach((u, idx) => {
                    const uTopics = topicsByUnit[u.id] || [];
                    const nTotal = uTopics.length;
                    const nDone = uTopics.filter(t => t.is_completed).length;
                    const dbPct = Math.round(Number(u.current_percent) || 0);
                    const calcPct = nTotal > 0 ? Math.round((nDone / nTotal) * 100) : 0;
                    const unitPct = Math.max(calcPct, dbPct);
                    const isAct = selectedUnitId === u.id;

                    let pillTitle = (u.unit_name || '').trim();
                    if (!pillTitle) {
                        pillTitle = 'Unit ' + (u.unit_no || (idx + 1));
                    } else if (u.unit_no && !pillTitle.toLowerCase().startsWith('unit ' + u.unit_no) && !pillTitle.toLowerCase().startsWith('unit' + u.unit_no)) {
                        pillTitle = 'Unit ' + u.unit_no + ' • ' + pillTitle;
                    }

                    sliderPillsHtml += `
                        <div class="syl-unit-pill ${isAct ? 'active' : ''}" id="syl-unit-pill-${u.id}" onclick="selectSyllabusUnit('${u.id}')">
                            <span>${pillTitle}</span>
                            <span class="syl-pill-pct ${unitPct >= 100 ? 'done' : ''}" id="syl-pill-pct-${u.id}">${unitPct}%</span>
                        </div>
                    `;
                });

                sliderPillsHtml += `</div>`;
                htmlOut += sliderPillsHtml;

                // Render Each Unit
                units.forEach(u => {
                    const uTopics = topicsByUnit[u.id] || [];
                    const nTotal = uTopics.length;
                    const nDone = uTopics.filter(t => t.is_completed).length;
                    // If DB has recorded unit completion / current_percent, harmonize with topics
                    const dbPct = Math.round(Number(u.current_percent) || 0);
                    const calcPct = nTotal > 0 ? Math.round((nDone / nTotal) * 100) : 0;
                    const unitPct = Math.max(calcPct, dbPct);
                    window._unitPreviousPctMap[u.id] = unitPct;

                    const isCompleted = unitPct >= 100;
                    const comp = complianceMap[u.id] || { notesCount: 0, videosCount: 0, hasAssignment: false };

                    // Compliance Badges (Hidden per user request inside syllabus view)
                    const complianceBadgesHtml = '';

                    // Generate Topics List HTML
                    let topicsListHtml = '';
                    if (uTopics.length === 0) {
                        topicsListHtml = `
                            <div style="padding: 18px 14px; text-align: center; background: #f8fafc; border: 1.5px dashed #cbd5e1; border-radius: 10px; margin-bottom: 8px;">
                                <div style="width: 32px; height: 32px; border-radius: 8px; background: #e0e7ff; color: #4338ca; display: grid; place-items: center; margin: 0 auto 6px; font-size: 13px;">
                                    <i class="fa-solid fa-list-check"></i>
                                </div>
                                <div style="font-size: 12.5px; font-weight: 800; color: #1e293b; margin-bottom: 2px;">No Topics Configured</div>
                                <p style="margin: 0; font-size: 11px; color: #64748b; font-weight: 500;">
                                    Syllabus sub-topics for this unit have not been configured by administrator yet.
                                </p>
                            </div>
                        `;
                    } else {
                        uTopics.forEach(t => {
                            const isDone = !!t.is_completed;
                            const isSaved = !!t.is_saved;
                            const dateBadge = isDone 
                                ? `<span class="topic-badge-tag tag-done"><i class="fa-solid fa-check"></i>${t.completed_at ? new Date(t.completed_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Covered'}</span>`
                                : `<span class="topic-badge-tag tag-pending">Pending</span>`;

                            const displayTopicTitle = (t.topic_title || '').replace(/\s*\([Mm]odule\s*\d+\)/gi, '').replace(/\s*-\s*[Mm]odule\s*\d+/gi, '').trim();

                            topicsListHtml += `
                                <div class="topic-item-card ${isDone ? 'is-completed' : ''} ${isSaved ? 'is-locked' : ''}" id="topic-card-${t.id}" onclick="toggleTopicStatus('${u.id}', '${t.id}')">
                                    <div class="topic-check-circle">
                                        ${isDone ? '<i class="fa-solid fa-check" style="font-size: 11px;"></i>' : ''}
                                    </div>
                                    <span class="topic-num-pill">${t.topic_no}</span>
                                    <span class="topic-title-span">${displayTopicTitle}</span>
                                    <div id="topic-tag-${t.id}">${dateBadge}</div>
                                </div>
                            `;
                        });
                    }

                    const unitSummaryText = nTotal > 0
                        ? `${nDone} of ${nTotal} Topics Completed (${unitPct}%)${isCompleted ? ' • Complete' : ''}`
                        : (unitPct > 0 ? `0 topics created (${unitPct}%)` : `0 topics created in database`);

                    htmlOut += `
                        <div class="unit-card-box" id="unit-card-${u.id}" style="display: ${selectedUnitId === 'all' || selectedUnitId === u.id ? 'block' : 'none'}; background: white; border: 1.5px solid ${isCompleted ? '#86efac' : '#e2e8f0'}; border-radius: 12px; padding: 12px 14px; margin-bottom: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.02); transition: all 0.2s ease;">
                            
                            <!-- Unit Header -->
                            <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px;">
                                <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0;">
                                    <div style="width: 26px; height: 26px; border-radius: 7px; background: ${isCompleted ? '#10b981' : '#e0e7ff'}; color: ${isCompleted ? 'white' : '#4338ca'}; display: grid; place-items: center; font-size: 12px; font-weight: 800; flex-shrink: 0;">
                                        ${u.unit_no}
                                    </div>
                                    <div style="flex: 1; min-width: 0;">
                                        <h4 style="margin: 0; font-size: 13.5px; font-weight: 800; color: #1e293b; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${u.unit_name}</h4>
                                        <span id="unit-summary-pill-${u.id}" style="font-size: 11px; font-weight: 700; color: ${isCompleted ? '#16a34a' : '#64748b'};">
                                            ${unitSummaryText}
                                        </span>
                                    </div>
                                </div>
                                <div style="text-align: right; flex-shrink: 0;">
                                    <span id="unit-pct-badge-${u.id}" style="display: inline-block; background: ${isCompleted ? '#dcfce7' : '#f1f5f9'}; color: ${isCompleted ? '#15803d' : '#4338ca'}; padding: 3px 8px; border-radius: 8px; font-size: 12px; font-weight: 800;">
                                        ${unitPct}%
                                    </span>
                                </div>
                            </div>

                            <!-- Progress Track -->
                            <div class="unit-prog-bar-track">
                                <div id="unit-prog-fill-${u.id}" class="unit-prog-bar-fill" style="width: ${unitPct}%;"></div>
                            </div>

                            <!-- Topics Checklist -->
                            <div style="margin-top: 12px; margin-bottom: 10px;">
                                <div id="topics-list-${u.id}">
                                    ${topicsListHtml}
                                </div>
                            </div>

                            <!-- Note Input & Save Button -->
                            <div style="display: flex; align-items: stretch; gap: 8px; margin-top: 14px; padding-top: 12px; border-top: 1px solid #f1f5f9; box-sizing: border-box; width: 100%;">
                                <input type="text" id="note-${u.id}" placeholder="Teaching note / lecture summary (optional)" 
                                    style="flex: 1; min-width: 0; height: 40px; box-sizing: border-box; margin: 0 !important; padding: 0 14px; line-height: 40px; border-radius: 10px; border: 1.5px solid #e2e8f0; font-size: 12.5px; font-weight: 600; color: #1e293b; background: #f8fafc; outline: none;">
                                <button type="button" id="btn-save-${u.id}" onclick="saveUnitTopicProgress('${u.id}', '${subjectId}', '${instituteId}')" 
                                    style="height: 40px; box-sizing: border-box; margin: 0 !important; padding: 0 18px; border: none; border-radius: 10px; background: #6366f1; color: white; font-size: 12.5px; font-weight: 700; cursor: pointer; display: ${nDone > 0 ? 'inline-flex' : 'none'}; align-items: center; justify-content: center; gap: 6px; box-shadow: 0 4px 12px rgba(99,102,241,0.25); white-space: nowrap; flex-shrink: 0;">
                                    <i class="fa-solid fa-floppy-disk" style="font-size: 12px;"></i> <span>Save</span>
                                </button>
                            </div>

                            ${complianceBadgesHtml}
                        </div>
                    `;
                });

                container.innerHTML = htmlOut;
                if (window.lucide) lucide.createIcons();

                // Auto-scroll active unit pill into view within horizontal slider
                const activePillEl = container.querySelector('.syl-unit-pill.active');
                if (activePillEl) {
                    activePillEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
                }

            } catch (e) {
                container.innerHTML = '<p style="padding: 16px; color: red;">Error loading syllabus topics.</p>';
                console.error(e);
            }
        }

        window.selectSyllabusUnit = function(unitId) {
            window._activeSyllabusUnitId = unitId;
            const slider = document.getElementById('syllabus-units-slider-container');
            if (slider) {
                slider.querySelectorAll('.syl-unit-pill').forEach(p => p.classList.remove('active'));
                const targetPill = unitId === 'all' ? document.getElementById('syl-unit-pill-all') : document.getElementById('syl-unit-pill-' + unitId);
                if (targetPill) {
                    targetPill.classList.add('active');
                    targetPill.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
                }
                const rect = slider.getBoundingClientRect();
                if (rect.top < 60) {
                    slider.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }

            const unitCards = document.querySelectorAll('.unit-card-box');
            unitCards.forEach(card => {
                if (unitId === 'all' || card.id === 'unit-card-' + unitId) {
                    card.style.display = 'block';
                } else {
                    card.style.display = 'none';
                }
            });
        };

        function toggleTopicStatus(unitId, topicId) {
            const topics = window._unitTopicsMap[unitId];
            if (!topics) return;
            const topic = topics.find(t => String(t.id) === String(topicId));
            if (!topic) return;

            // Lock protection: Saved topics are permanently locked and cannot be modified or unchecked
            if (topic.is_saved && topic.is_completed) {
                showToast('This topic has already been saved and cannot be unchecked.', 'info');
                return;
            }

            // Toggle status for newly marked session topics
            topic.is_completed = !topic.is_completed;
            if (topic.is_completed) {
                topic.completed_at = (new Date()).toISOString();
            } else {
                topic.completed_at = null;
            }

            // Update topic card DOM
            const cardEl = document.getElementById('topic-card-' + topicId);
            const tagEl = document.getElementById('topic-tag-' + topicId);
            if (cardEl) {
                const circle = cardEl.querySelector('.topic-check-circle');
                if (topic.is_completed) {
                    cardEl.classList.add('is-completed');
                    if (circle) circle.innerHTML = '<i class="fa-solid fa-check" style="font-size: 11px;"></i>';
                    if (tagEl) tagEl.innerHTML = '<span class="topic-badge-tag tag-done"><i class="fa-solid fa-check"></i>Covered</span>';
                } else {
                    cardEl.classList.remove('is-completed');
                    if (circle) circle.innerHTML = '';
                    if (tagEl) tagEl.innerHTML = '<span class="topic-badge-tag tag-pending">Pending</span>';
                }
            }

            // Recalculate Unit %
            const nTotal = topics.length;
            const nDone = topics.filter(t => t.is_completed).length;
            const unitPct = nTotal > 0 ? Math.round((nDone / nTotal) * 100) : 0;

            // Show Save button only if any topic is marked/checked
            const saveBtn = document.getElementById('btn-save-' + unitId);
            if (saveBtn) {
                saveBtn.style.display = nDone > 0 ? 'inline-flex' : 'none';
            }

            // Update Unit DOM
            const pillEl = document.getElementById('unit-summary-pill-' + unitId);
            if (pillEl) {
                pillEl.textContent = nDone + ' of ' + nTotal + ' Topics Completed (' + unitPct + '%)';
                pillEl.style.color = unitPct >= 100 ? '#16a34a' : '#64748b';
            }
            const badgeEl = document.getElementById('unit-pct-badge-' + unitId);
            if (badgeEl) {
                badgeEl.textContent = unitPct + '%';
                badgeEl.style.background = unitPct >= 100 ? '#dcfce7' : '#f1f5f9';
                badgeEl.style.color = unitPct >= 100 ? '#15803d' : '#4338ca';
            }
            const fillEl = document.getElementById('unit-prog-fill-' + unitId);
            if (fillEl) fillEl.style.width = unitPct + '%';

            // Update slider pill badge live
            const pillPctEl = document.getElementById('syl-pill-pct-' + unitId);
            if (pillPctEl) {
                pillPctEl.textContent = unitPct + '%';
                if (unitPct >= 100) pillPctEl.classList.add('done');
                else pillPctEl.classList.remove('done');
            }

            // Gating: If reaching 100% and assignment is missing, show strict compliance warning
            const comp = window._unitComplianceMap ? window._unitComplianceMap[unitId] : null;
            if (comp && unitPct >= 100 && !comp.hasAssignment) {
                showStrictComplianceModal('assignment', unitId);
            }

            // Recalculate Overall Subject Stats across units
            updateOverallSubjectStats();
        }

        function updateOverallSubjectStats() {
            const units = window._syllabusUnitsList || [];
            const topicsByUnit = window._unitTopicsMap || {};
            const totalUnits = units.length;
            let completedUnits = 0;
            let sumUnitPct = 0;

            units.forEach(u => {
                const ut = topicsByUnit[u.id] || [];
                const nTotal = ut.length;
                const nDone = ut.filter(t => t.is_completed).length;
                const dbPct = Math.round(Number(u.current_percent) || 0);
                const calcPct = nTotal > 0 ? Math.round((nDone / nTotal) * 100) : 0;
                const uPct = Math.min(100, Math.max(calcPct, dbPct));
                sumUnitPct += uPct;
                if (uPct >= 100) completedUnits++;
            });

            const overallPct = totalUnits > 0 ? Math.round(sumUnitPct / totalUnits) : 0;

            const covCount = document.getElementById('subject-covered-topics-count');
            if (covCount) covCount.textContent = completedUnits;
            const totCount = document.getElementById('subject-total-topics-count');
            if (totCount) totCount.textContent = totalUnits;

            const ovBadge = document.getElementById('subject-overall-pct-badge');
            if (ovBadge) ovBadge.textContent = overallPct + '%';
            const ovBar = document.getElementById('subject-overall-progress-bar');
            if (ovBar) ovBar.style.width = overallPct + '%';

            const allPillPct = document.getElementById('syl-pill-pct-all');
            if (allPillPct) {
                allPillPct.textContent = overallPct + '%';
                if (overallPct >= 100) allPillPct.classList.add('done');
                else allPillPct.classList.remove('done');
            }
        }
        window.updateOverallSubjectStats = updateOverallSubjectStats;

        function markAllTopicsInUnit(unitId) {
            const topics = window._unitTopicsMap[unitId];
            if (!topics || topics.length === 0) return;

            topics.forEach(t => {
                t.is_completed = true;
                t.completed_at = (new Date()).toISOString();
                const cardEl = document.getElementById('topic-card-' + t.id);
                const tagEl = document.getElementById('topic-tag-' + t.id);
                if (cardEl) {
                    cardEl.classList.add('is-completed');
                    const circle = cardEl.querySelector('.topic-check-circle');
                    if (circle) circle.innerHTML = '<i class="fa-solid fa-check" style="font-size: 11px;"></i>';
                    if (tagEl) tagEl.innerHTML = '<span class="topic-badge-tag tag-done"><i class="fa-solid fa-check"></i>Covered</span>';
                }
            });

            // Update Unit DOM to 100%
            const nTotal = topics.length;
            const pillEl = document.getElementById('unit-summary-pill-' + unitId);
            if (pillEl) {
                pillEl.textContent = nTotal + ' of ' + nTotal + ' Topics Completed (100%)';
                pillEl.style.color = '#16a34a';
            }
            const badgeEl = document.getElementById('unit-pct-badge-' + unitId);
            if (badgeEl) {
                badgeEl.textContent = '100%';
                badgeEl.style.background = '#dcfce7';
                badgeEl.style.color = '#15803d';
            }
            const fillEl = document.getElementById('unit-prog-fill-' + unitId);
            if (fillEl) fillEl.style.width = '100%';

            // Update slider pill badge live
            const pillPctEl = document.getElementById('syl-pill-pct-' + unitId);
            if (pillPctEl) {
                pillPctEl.textContent = '100%';
                pillPctEl.classList.add('done');
            }

            // Recalculate Overall Subject Stats across units
            updateOverallSubjectStats();

            // Show Save button since topics are marked
            const saveBtn = document.getElementById('btn-save-' + unitId);
            if (saveBtn) {
                saveBtn.style.display = 'inline-flex';
            }
        }

        async function promptAddCustomTopic() {
            showToast('Topics are managed by Administrators in Academic Data panel.', 'info');
        }

        function escapeSyllabusHtml(str) {
            if (!str) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        function parseSyllabusTopicsAndNote(noteStr, rawTopicsCovered = null) {
            let topics = [];
            let remarks = '';

            // High priority: Direct JSONB column topics_covered
            if (rawTopicsCovered) {
                let parsedArr = rawTopicsCovered;
                if (typeof parsedArr === 'string') {
                    try { parsedArr = JSON.parse(parsedArr); } catch(e) {}
                }
                if (Array.isArray(parsedArr) && parsedArr.length > 0) {
                    topics = parsedArr.map(t => ({
                        no: String(t.no || t.topic_no || '').trim(),
                        title: String(t.title || t.topic_title || '').trim()
                    }));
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
                    topics.push({
                        no: match[1].trim(),
                        title: match[2].trim().replace(/^[:-]\s*/, '')
                    });
                }
            } else if (cleanStr.includes('[') && cleanStr.includes(']')) {
                const bracketMatch = cleanStr.match(/\[(.*?)\]/);
                if (bracketMatch && bracketMatch[1] && bracketMatch[1].trim().toLowerCase() !== 'none') {
                    const nos = bracketMatch[1].split(',').map(s => s.trim()).filter(Boolean);
                    nos.forEach(no => {
                        topics.push({ no: no, title: '' });
                    });
                }
                const cleaned = cleanStr.replace(/Covered \d+ of \d+ topics \[.*?\] \(\d+%\)/i, '').trim();
                if (cleaned) remarks = cleaned;
            } else {
                remarks = cleanStr;
            }

            return { topics, remarks };
        }

        async function saveUnitTopicProgress(unitId, subjectId, instituteId) {
            const btn = document.getElementById('btn-save-' + unitId);
            const topics = window._unitTopicsMap[unitId] || [];
            if (topics.length === 0) return;

            // Strict Academic Policy: Syllabus progress must be linked to a conducted attendance session
            const activeSessionId = document.getElementById('syllabus-active-session-id')?.value || window._activeAttendanceSession?.id || null;
            if (!activeSessionId) {
                if (typeof toggleSyllabusSessionModal === 'function') {
                    toggleSyllabusSessionModal(true);
                }
                if (typeof showToast === 'function') {
                    showToast('Please select a lecture first.', 'warning');
                }
                return;
            }

            const assignmentObj = (window.teacherAssignments ? window.teacherAssignments.find(a => a.id === currentSyllabusAssignmentId) : null) || window._activeAttendanceSession?.teacher_assignments;
            const resolvedSubjectId = subjectId || assignmentObj?.subjects?.id || assignmentObj?.subject_id;
            let resolvedInstituteId = instituteId || assignmentObj?.institute_id || localStorage.getItem('cached_teacher_institute_id') || localStorage.getItem('onecollege_institute_id') || null;
            const profId = (typeof sessionProfileId !== 'undefined' && sessionProfileId) ? sessionProfileId : (window.sessionProfileId || null);

            // Ensure institute_id is populated from subjects or profiles if missing
            if (!resolvedInstituteId && resolvedSubjectId) {
                try {
                    const { data: subInst } = await supabaseClient
                        .from('subjects')
                        .select('institute_id')
                        .eq('id', resolvedSubjectId)
                        .maybeSingle();
                    if (subInst && subInst.institute_id) resolvedInstituteId = subInst.institute_id;
                } catch(e) {}
            }
            if (!resolvedInstituteId && profId) {
                try {
                    const { data: profInst } = await supabaseClient
                        .from('profiles')
                        .select('institute_id')
                        .eq('id', profId)
                        .maybeSingle();
                    if (profInst && profInst.institute_id) resolvedInstituteId = profInst.institute_id;
                } catch(e) {}
            }

            const nTotal = topics.length;
            const nDone = topics.filter(t => t.is_completed).length;
            const newPct = nTotal > 0 ? Math.round((nDone / nTotal) * 100) : 0;
            const prevPct = window._unitPreviousPctMap[unitId] || 0;
            const dateVal = document.getElementById('mark-date').value || (new Date()).toISOString().split('T')[0];
            const noteInput = document.getElementById('note-' + unitId);
            const userNote = noteInput ? noteInput.value.trim() : '';

            // CRITICAL: Guarantee target unit exists in tenant syllabus_units table
            // so foreign key constraint on syllabus_progress (unit_id) is 100% satisfied!
            let targetUnitId = unitId;
            const currentUnitObj = (window._syllabusUnitsList || []).find(u => u.id === unitId) || {};
            const unitNo = parseInt(currentUnitObj.unit_no || 1, 10);
            const unitName = (currentUnitObj.unit_name || ('Unit ' + unitNo)).trim();

            try {
                const { data: exUnit } = await supabaseClient
                    .from('syllabus_units')
                    .select('id, institute_id, subject_id, unit_no')
                    .eq('id', unitId)
                    .maybeSingle();

                if (!exUnit) {
                    const { data: matchedUnit } = await supabaseClient
                        .from('syllabus_units')
                        .select('id')
                        .eq('subject_id', resolvedSubjectId)
                        .eq('unit_no', unitNo)
                        .is('deleted_at', null)
                        .maybeSingle();

                    if (matchedUnit) {
                        targetUnitId = matchedUnit.id;
                    } else if (resolvedInstituteId && resolvedSubjectId) {
                        const newUnitRow = {
                            id: unitId,
                            institute_id: resolvedInstituteId,
                            subject_id: resolvedSubjectId,
                            unit_no: unitNo,
                            unit_name: unitName,
                            description: currentUnitObj.description || '',
                            total_topics: nTotal,
                            completed_topics: nDone,
                            current_percent: newPct
                        };

                        const { data: insUnit, error: insErr } = await supabaseClient
                            .from('syllabus_units')
                            .insert([newUnitRow])
                            .select()
                            .maybeSingle();

                        if (insErr) {
                            delete newUnitRow.id;
                            const { data: ins2 } = await supabaseClient
                                .from('syllabus_units')
                                .insert([newUnitRow])
                                .select()
                                .maybeSingle();
                            if (ins2) targetUnitId = ins2.id;
                        } else if (insUnit) {
                            targetUnitId = insUnit.id;
                        }
                    }
                }
            } catch (errCheck) {
                console.warn('Unit materialization notice:', errCheck);
            }

            // Strict compliance: 100% requires an active assignment
            const comp = window._unitComplianceMap ? window._unitComplianceMap[unitId] : null;
            if (comp && newPct >= 100 && !comp.hasAssignment) {
                showStrictComplianceModal('assignment', unitId);
                return;
            }

            if (btn) {
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
                btn.disabled = true;
            }

            // Identify topics completed in this session vs previously saved
            const newlyCompleted = topics.filter(t => t.is_completed && !t.is_saved);
            const sessionCovered = newlyCompleted.length > 0 ? newlyCompleted : topics.filter(t => t.is_completed);

            const topicsCoveredArray = sessionCovered.map(t => ({
                no: String(t.topic_no || '').trim(),
                title: String(t.topic_title || '').trim()
            }));

            // Store note ONLY if teacher explicitly typed a remark/summary
            const finalNote = userNote ? userNote.trim() : null;

            let savedSuccessfully = false;
            let finalTopics = topics;
            let finalDone = nDone;
            let finalTotal = nTotal;
            let finalPct = newPct;

            // Tier 1: Save via Edge Function API (runs as supabaseAdmin, completely avoids client-side table RLS errors)
            try {
                const { data: apiRes, error: apiErr } = await supabaseClient.functions.invoke('api', {
                    body: {
                        action: 'save_syllabus_unit_progress',
                        data: {
                            unit_id: targetUnitId,
                            teacher_assignment_id: currentSyllabusAssignmentId,
                            attendance_session_id: activeSessionId,
                            topics_covered: topicsCoveredArray,
                            progress_date: dateVal,
                            topics: topics.map(t => ({
                                id: t.id,
                                topic_no: t.topic_no,
                                topic_title: t.topic_title,
                                is_completed: !!t.is_completed,
                                completed_at: t.completed_at
                            })),
                            note: finalNote
                        }
                    }
                });

                if (!apiErr && apiRes && (apiRes.success || apiRes.data)) {
                    savedSuccessfully = true;
                    const rData = apiRes.data || apiRes;
                    if (rData.topics && rData.topics.length > 0) finalTopics = rData.topics;
                    if (rData.completed_topics !== undefined) finalDone = rData.completed_topics;
                    if (rData.total_topics !== undefined) finalTotal = rData.total_topics;
                    if (rData.current_percent !== undefined) finalPct = Math.round(rData.current_percent);
                }
            } catch (apiEx) {
                console.warn('API save_syllabus_unit_progress call error, falling back to direct update:', apiEx);
            }

            // Tier 2: Direct client fallback if API is unreachable
            if (!savedSuccessfully) {
                try {
                    const upsertRows = topics.map(t => {
                        const row = {
                            unit_id: targetUnitId,
                            subject_id: resolvedSubjectId,
                            institute_id: resolvedInstituteId,
                            topic_no: t.topic_no,
                            topic_title: t.topic_title,
                            is_completed: !!t.is_completed,
                            completed_at: t.is_completed ? (t.completed_at || (new Date()).toISOString()) : null,
                            completed_by: profId
                        };
                        const isRealUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(t.id));
                        if (isRealUuid && !t._from_system && !t._from_desc && !t._from_total && !String(t.id).startsWith('draft_')) {
                            row.id = t.id;
                        }
                        return row;
                    });

                    const { data: sTopics, error: tErr } = await supabaseClient
                        .from('syllabus_topics')
                        .upsert(upsertRows, { onConflict: 'id' })
                        .select();

                    if (!tErr && sTopics && sTopics.length > 0) finalTopics = sTopics;
                } catch (dbErr) {
                    console.warn('Direct syllabus_topics upsert notice:', dbErr);
                }

                try {
                    await supabaseClient.from('syllabus_units').update({
                        completed_topics: nDone,
                        total_topics: nTotal,
                        current_percent: newPct,
                        updated_at: (new Date()).toISOString()
                    }).eq('id', targetUnitId);
                } catch (uErr) {
                    console.warn('Direct syllabus_units update notice:', uErr);
                }

                try {
                    // Check if progress was already recorded for this assignment, unit, and date (and session if present)
                    let checkProgressQ = supabaseClient
                        .from('syllabus_progress')
                        .select('id, topics_covered, previous_percent, total_percent, added_percent, note')
                        .eq('teacher_assignment_id', currentSyllabusAssignmentId)
                        .eq('unit_id', targetUnitId)
                        .eq('progress_date', dateVal)
                        .is('deleted_at', null);

                    if (activeSessionId) {
                        checkProgressQ = checkProgressQ.eq('attendance_session_id', activeSessionId);
                    }

                    const { data: exProgressList } = await checkProgressQ.order('created_at', { ascending: false }).limit(1);
                    const exProg = (exProgressList && exProgressList.length > 0) ? exProgressList[0] : null;

                    if (exProg) {
                        // MERGE: Same date / session detected — combine topics and update single record
                        let exTopics = exProg.topics_covered || [];
                        if (typeof exTopics === 'string') {
                            try { exTopics = JSON.parse(exTopics); } catch(e) { exTopics = []; }
                        }
                        if (!Array.isArray(exTopics)) exTopics = [];

                        const tMap = new Map();
                        exTopics.forEach(t => {
                            const k = String(t.no || t.topic_no || t.title || '').trim().toLowerCase();
                            if (k) tMap.set(k, { no: String(t.no || t.topic_no || '').trim(), title: String(t.title || t.topic_title || '').trim() });
                        });
                        topicsCoveredArray.forEach(t => {
                            const k = String(t.no || t.topic_no || t.title || '').trim().toLowerCase();
                            if (k) tMap.set(k, { no: String(t.no || t.topic_no || '').trim(), title: String(t.title || t.topic_title || '').trim() });
                        });
                        const mergedTopicsList = Array.from(tMap.values());
                        const basePrevPct = Math.round(Number(exProg.previous_percent) || 0);
                        const combinedAddedPct = Math.max(0, newPct - basePrevPct);

                        let updatedNote = exProg.note || null;
                        if (finalNote) {
                            updatedNote = (updatedNote && !updatedNote.includes(finalNote)) ? `${updatedNote} | ${finalNote}` : finalNote;
                        }

                        const { data: updateRes, error: uErr } = await supabaseClient
                            .from('syllabus_progress')
                            .update({
                                topics_covered: mergedTopicsList,
                                total_percent: newPct,
                                added_percent: combinedAddedPct,
                                note: updatedNote
                            })
                            .eq('id', exProg.id)
                            .select();

                        if (!uErr && updateRes && updateRes.length > 0) {
                            savedSuccessfully = true;
                        } else if (uErr) {
                            console.error('Error updating merged syllabus_progress:', uErr);
                        }
                    } else {
                        // NEW ENTRY: First time progress is logged for this date/session
                        const { data: progRes, error: pErr } = await supabaseClient.from('syllabus_progress').insert([{
                            unit_id: targetUnitId,
                            teacher_assignment_id: currentSyllabusAssignmentId,
                            attendance_session_id: activeSessionId,
                            topics_covered: topicsCoveredArray,
                            progress_date: dateVal,
                            previous_percent: prevPct,
                            added_percent: Math.max(0, newPct - prevPct),
                            total_percent: newPct,
                            note: finalNote
                        }]).select();

                        if (!pErr && progRes && progRes.length > 0) {
                            savedSuccessfully = true;
                        } else if (pErr) {
                            console.error('Error inserting syllabus_progress:', pErr);
                        }
                    }
                } catch (pEx) {
                    console.error('Exception processing syllabus_progress:', pEx);
                }
            }

            // Update in-memory state & lock completed topics
            finalTopics.forEach(t => {
                if (t.is_completed) {
                    t.is_saved = true;
                    const cardEl = document.getElementById('topic-card-' + t.id);
                    if (cardEl) cardEl.classList.add('is-locked');
                }
            });
            window._unitTopicsMap[unitId] = finalTopics;
            window._unitPreviousPctMap[unitId] = finalPct;
            try {
                localStorage.setItem('syllabus_unit_topics_' + unitId, JSON.stringify(finalTopics));
            } catch (le) {}

            // Update session tracking dynamically
            if (activeSessionId) {
                if (!window._loggedSyllabusSessions) window._loggedSyllabusSessions = {};
                window._loggedSyllabusSessions[activeSessionId] = {
                    total_percent: finalPct
                };
                if (typeof renderSyllabusSessionModalGrid === 'function') {
                    renderSyllabusSessionModalGrid();
                }
            }

            // Award points to teacher
            try {
                const assignCtx = typeof getAssignmentContext === 'function' ? getAssignmentContext(currentSyllabusAssignmentId) : {};
                if (finalPct > prevPct && typeof awardTeacherPoints === 'function') {
                    awardTeacherPoints(
                        'SYLLABUS_DAILY',
                        1,
                        unitId,
                        'syl_topic_' + unitId + '_' + dateVal,
                        'Syllabus: ' + finalDone + '/' + finalTotal + ' topics covered (' + finalPct + '%)',
                        assignCtx
                    );
                }
                if (finalPct >= 100 && prevPct < 100 && typeof awardTeacherPoints === 'function') {
                    awardTeacherPoints(
                        'UNIT_COMPLETION',
                        2,
                        unitId,
                        'syl_unit_complete_' + unitId,
                        'Unit 100% Syllabus Completion Bonus',
                        assignCtx
                    );
                }
            } catch (pe) {}

            showToast('Syllabus updated: ' + finalDone + '/' + finalTotal + ' topics saved (' + finalPct + '%).', 'success');
            if (btn) {
                btn.innerHTML = '<i class="fa-solid fa-check"></i> Saved!';
                setTimeout(() => {
                    btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save';
                    btn.disabled = false;
                }, 2000);
            }

            // Refresh list & home dashboard cache
            try {
                if (profId) {
                    sessionStorage.removeItem('dash_cache_' + profId + '_' + dateVal);
                    sessionStorage.removeItem('dash_cache_' + profId + '_' + (typeof window._getLocalYMD === 'function' ? window._getLocalYMD(new Date()) : new Date().toISOString().split('T')[0]));
                }
            } catch(ce) {}

            loadUnitsForAssignment();
            if (typeof window._dashFetch === 'function') {
                window._dashFetch();
            }
        }

        async function loadSyllabusTrack() {
            const dateInput = document.getElementById('track-date');
            if (!dateInput) return;
            if (!dateInput.value) {
                dateInput.value = (typeof window._getLocalYMD === 'function') ? window._getLocalYMD(new Date()) : new Date().toISOString().split('T')[0];
            }
            const dateVal = dateInput.value;
            const container = document.getElementById('syllabus-track-container');
            const countBadge = document.getElementById('syllabus-track-count-badge');
            if (!container) return;

            container.innerHTML = '<div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 13px;"><i class="fa-solid fa-spinner fa-spin" style="margin-right: 8px; color: var(--primary);"></i>Loading syllabus history for ' + dateVal + '...</div>';

            try {
                const profId = sessionProfileId || window.sessionProfileId;
                if (!profId) {
                    container.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px;">Please log in to view history.</div>';
                    return;
                }

                // Get teacher assignment IDs for reliable querying
                const myAssignments = window.teacherAssignments || [];
                const myAssignIds = myAssignments.map(a => a.id).filter(Boolean);

                let query = supabaseClient
                    .from('syllabus_progress')
                    .select(`
                        id,
                        unit_id,
                        teacher_assignment_id,
                        attendance_session_id,
                        progress_date,
                        total_percent,
                        previous_percent,
                        added_percent,
                        topics_covered,
                        note,
                        created_at,
                        syllabus_units ( id, unit_no, unit_name ),
                        attendance_sessions ( id, start_time, end_time, lecture_count ),
                        teacher_assignments (
                            id,
                            profile_id,
                            subjects ( id, subject_name ),
                            classes ( id, class_name ),
                            batches ( id, batch_name ),
                            semesters ( id, semester_name )
                        )
                    `)
                    .eq('progress_date', dateVal)
                    .is('deleted_at', null)
                    .order('created_at', { ascending: false });

                if (myAssignIds.length > 0) {
                    query = query.in('teacher_assignment_id', myAssignIds);
                } else if (profId) {
                    query = query.eq('teacher_assignments.profile_id', profId);
                }

                const { data: history, error } = await query;
                if (error) throw error;

                let displayHistory = history || [];

                if (!displayHistory || displayHistory.length === 0) {
                    if (countBadge) countBadge.innerHTML = '<i class="fa-solid fa-clock-rotate-left" style="margin-right: 4px;"></i>0 Records';
                    container.innerHTML = `
                        <div style="background: white; border: 1.5px dashed #cbd5e1; border-radius: 16px; padding: 28px 18px; text-align: center; margin-top: 4px;">
                            <div style="width: 48px; height: 48px; border-radius: 14px; background: #f1f5f9; color: var(--slate); display: grid; place-items: center; margin: 0 auto 12px; font-size: 20px;">
                                <i class="fa-solid fa-calendar-xmark"></i>
                            </div>
                            <h4 style="margin: 0 0 5px; font-size: 14px; font-weight: 800; color: #1e293b;">No Syllabus Recorded on ${dateVal}</h4>
                            <p style="margin: 0 0 16px; font-size: 12.5px; color: #64748b; line-height: 1.45;">
                                No syllabus topics were marked as completed on this date.
                            </p>
                            <button type="button" onclick="switchSyllabusTab('mark')" style="background: var(--primary); color: white; border: none; padding: 8px 16px; border-radius: 10px; font-size: 12px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;">
                                <i class="fa-solid fa-plus"></i> Record Syllabus for ${dateVal}
                            </button>
                        </div>
                    `;
                    return;
                }

                if (countBadge) {
                    countBadge.innerHTML = `<i class="fa-solid fa-check-double" style="margin-right: 4px; color: #10b981;"></i>${displayHistory.length} Logged Record${displayHistory.length > 1 ? 's' : ''}`;
                }

                const formatTime = (tStr) => {
                    if (!tStr) return '';
                    const parts = tStr.split(':');
                    let h = parseInt(parts[0], 10);
                    const m = parts[1] || '00';
                    const ampm = h >= 12 ? 'PM' : 'AM';
                    h = h % 12 || 12;
                    return `${h}:${m} ${ampm}`;
                };

                let html = '';
                if (isShowingRecentFallback) {
                    html += `
                        <div style="margin-bottom: 12px; padding: 10px 14px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 12px; font-size: 12px; font-weight: 600; color: #1e40af; display: flex; align-items: center; gap: 8px;">
                            <i class="fa-solid fa-clock-rotate-left" style="color: #2563eb; font-size: 14px;"></i>
                            <span>No records on <strong>${dateVal}</strong>. Showing your latest recorded progress below:</span>
                        </div>
                    `;
                }

                displayHistory.forEach(h => {
                    const isCompleted = h.total_percent >= 100;
                    const ta = h.teacher_assignments;
                    const subjName = ta?.subjects?.subject_name || 'Subject';
                    const className = ta?.classes?.class_name || 'Class';
                    const batchName = ta?.batches?.batch_name || 'All';
                    const semName = ta?.semesters?.semester_name ? ` • ${ta.semesters.semester_name}` : '';

                    const sess = h.attendance_sessions;
                    let sessionSlotHtml = '';
                    if (sess && sess.start_time) {
                        const timeSlot = `${formatTime(sess.start_time)} – ${formatTime(sess.end_time)}`;
                        const durHrs = sess.lecture_count || 1;
                        sessionSlotHtml = `
                            <div style="display: flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; color: var(--slate); background: #f1f5f9; padding: 2px 8px; border-radius: 6px;">
                                <i class="fa-regular fa-clock" style="color: var(--primary);"></i>
                                <span>${timeSlot}</span>
                                <span style="color: #cbd5e1;">•</span>
                                <span>${durHrs > 1 ? `${durHrs}h block` : '1h'}</span>
                            </div>
                        `;
                    }

                    const badgeHtml = isCompleted 
                        ? `<div style="background: #ecfdf5; color: #10b981; border: 1px solid #a7f3d0; padding: 4px 10px; border-radius: 99px; font-size: 11px; font-weight: 800; display: inline-flex; align-items: center; gap: 4px;"><i class="fa-solid fa-circle-check"></i> 100% Completed</div>`
                        : `<div style="background: #eef2ff; color: var(--primary); border: 1px solid #c7d2fe; padding: 4px 10px; border-radius: 99px; font-size: 11px; font-weight: 800; display: inline-flex; align-items: center; gap: 4px;">${h.total_percent}% Total</div>`;

                    let topicsContentHtml = '';
                    const parsed = parseSyllabusTopicsAndNote(h.note, h.topics_covered);
                    if (parsed.topics && parsed.topics.length > 0) {
                        const countHeader = parsed.topics.length > 1 
                            ? `<div style="font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: var(--primary); margin-bottom: 6px;">${parsed.topics.length} Topics Covered:</div>`
                            : `<div style="font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: var(--primary); margin-bottom: 6px;">Topic Covered:</div>`;

                        const badgeList = parsed.topics.map(t => `
                            <div style="display: flex; align-items: flex-start; gap: 6px; font-size: 12px; margin-bottom: 4px;">
                                <span style="background: #e0e7ff; color: #3730a3; padding: 1px 6px; border-radius: 4px; font-size: 10px; font-weight: 800; flex-shrink: 0;">${escapeSyllabusHtml(t.no)}</span>
                                <span style="font-weight: 600; color: var(--slate); line-height: 1.3;">${escapeSyllabusHtml(t.title || ('Topic ' + t.no))}</span>
                            </div>
                        `).join('');

                        const remarksLine = parsed.remarks ? `
                            <div style="margin-top: 8px; font-size: 11.5px; color: #475569; font-style: italic; display: flex; align-items: center; gap: 6px; padding: 6px 10px; background: white; border-radius: 8px; border: 1px solid #e2e8f0;">
                                <i class="fa-solid fa-comment-dots" style="color: var(--primary); flex-shrink: 0;"></i>
                                <span>${escapeSyllabusHtml(parsed.remarks)}</span>
                            </div>` : '';

                        topicsContentHtml = `
                            <div style="margin-top: 12px; padding: 12px 14px; background: #f8fafc; border: 1px solid var(--border); border-radius: 12px;">
                                ${countHeader}
                                ${badgeList}
                                ${remarksLine}
                            </div>
                        `;
                    } else if (h.note && h.note.trim()) {
                        topicsContentHtml = `
                            <div style="font-size: 12px; margin-top: 12px; padding: 10px 12px; background: #f8fafc; border-radius: 8px; color: var(--slate); font-weight: 600; display: flex; align-items: flex-start; gap: 8px; border: 1px solid var(--border);">
                                <i class="fa-solid fa-comment-dots" style="color: var(--primary); flex-shrink: 0; margin-top: 2px;"></i>
                                <span style="flex: 1; line-height: 1.4;">${escapeSyllabusHtml(h.note)}</span>
                            </div>
                        `;
                    }

                    html += `
                        <div class="unit-row" style="padding: 16px; border: 1px solid var(--border); border-radius: 16px; margin-bottom: 12px; background: white; box-shadow: 0 2px 8px rgba(0,0,0,0.03);">
                            <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-bottom: 12px; flex-wrap: wrap;">
                                <div>
                                    <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 3px;">
                                        <h4 style="margin: 0; font-size: 14.5px; font-weight: 800; color: #1e293b;">${subjName}</h4>
                                        ${sessionSlotHtml}
                                    </div>
                                    <div style="font-size: 11.5px; color: #64748b; font-weight: 600;">
                                        ${className} • ${batchName}${semName}
                                    </div>
                                </div>
                                ${badgeHtml}
                            </div>

                            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; padding-top: 8px; border-top: 1px dashed #f1f5f9;">
                                <div style="display: flex; align-items: center; gap: 8px;">
                                    <div style="width: 24px; height: 24px; border-radius: 6px; background: ${isCompleted ? '#10b981' : 'var(--primary)'}; color: white; display: grid; place-items: center; font-size: 11px; font-weight: 800;">
                                        ${h.syllabus_units?.unit_no || 'U'}
                                    </div>
                                    <span style="font-size: 13px; font-weight: 700; color: var(--slate);">${h.syllabus_units?.unit_name || 'Unit'}</span>
                                </div>
                                <span style="font-size: 11.5px; font-weight: 800; color: #10b981;">+${h.added_percent}% added</span>
                            </div>

                            <div style="width: 100%; height: 7px; border-radius: 4px; background: #eef2ff; display: flex; overflow: hidden;">
                                <div style="width: ${h.previous_percent}%; background: var(--primary); height: 100%;"></div>
                                <div style="width: ${h.added_percent}%; background: #10b981; height: 100%;"></div>
                            </div>

                            ${topicsContentHtml}
                        </div>
                    `;
                });

                container.innerHTML = html;
                if (window.lucide) lucide.createIcons();
            } catch (err) {
                console.error('Error loading syllabus history:', err);
                container.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--rose); font-size: 12px;">Failed to load syllabus history. Please try again.</div>';
            }
        }
        window.loadSyllabusTrack = loadSyllabusTrack;

        // Legacy showToast removed. Use the bottom one.

        function openNoticeHub() {
            closeAllHubs();
            smartPush('notice-hub');
            document.getElementById('dashboard-screen').style.display = 'none';
            document.getElementById('notice-hub').style.display = 'block';
            if (window.lucide) lucide.createIcons();
            fetchTeacherNotices();
        }

        function openReportHub(subTab = 'attendance') {
            closeAllHubs();
            smartPush('report-hub');
            const dash = document.getElementById('dashboard-screen');
            if (dash) dash.style.display = 'none';
            const repHub = document.getElementById('report-hub');
            if (repHub) repHub.style.display = 'block';
            const bNav = document.getElementById('bottom-nav');
            if (bNav) bNav.style.display = 'flex';
            if (typeof setActiveNav === 'function') setActiveNav('report');
            
            if (typeof switchReportSubTab === 'function') {
                switchReportSubTab(subTab);
            }
            if (window.lucide) lucide.createIcons();
            loadAssignments();
        }

        let currentNoticePage = 1;
        const noticesPerPage = 10;

        async function fetchTeacherNotices(page = 1) {
            currentNoticePage = page;
            if (!sessionInstituteId) return;
            const container = document.getElementById('teacher-notices-container');
            const dateFilter = document.getElementById('notice-date-filter').value;
            container.innerHTML = '<p style="padding: 10px; color: var(--text-muted); font-size: 13px; text-align: center;">Loading notices...</p>';

            try {
                let query = supabaseClient.from('notices')
                    .select('id, title, content, expires_at, created_at, target_roles, author:profiles!notices_author_id_fkey(full_name)', { count: 'exact' })
                    .eq('institute_id', sessionInstituteId)
                    .is('deleted_at', null)
                    .order('created_at', { ascending: false });

                if (dateFilter) {
                    query = query.gte('created_at', `${dateFilter}T00:00:00Z`).lte('created_at', `${dateFilter}T23:59:59Z`);
                }

                query = query.range((currentNoticePage - 1) * noticesPerPage, (currentNoticePage * noticesPerPage) - 1);

                const { data, count, error } = await query;
                if (error) throw error;

                // Filter locally just to be safe if RLS isn't fully robust
                const validNotices = data.filter(n => {
                    if (!n.target_roles || n.target_roles.length === 0) return true;
                    return n.target_roles.includes('ALL') || n.target_roles.includes('TEACHER');
                });

                if (validNotices.length === 0) {
                    container.innerHTML = `<div class="empty-state" style="margin-top:20px; background:var(--white); padding:30px; border-radius:16px; border:1px dashed var(--border); text-align:center;">
                            <i data-lucide="bell-off" size="32" style="color:var(--text-muted); margin-bottom:12px;"></i>
                            <p style="color:var(--slate); font-weight:600;">No notices available</p>
                            <p style="color:var(--text-muted); font-size:12px; margin-top:4px;">${dateFilter ? 'for the selected date' : 'at this time'}</p>
                        </div>`;
                    if (window.lucide) lucide.createIcons();
                    return;
                }

                let html = validNotices.map(n => {
                    const dateObj = new Date(n.created_at);
                    const day = dateObj.toLocaleDateString('en-GB', { day: '2-digit' });
                    const month = dateObj.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase();

                    return `
                            <div class="card" style="margin: 0 0 12px 0; padding: 16px; border-radius: 16px; border: 1px solid var(--border); display: flex; gap: 12px; align-items: flex-start; box-shadow: 0 4px 12px rgba(0,0,0,0.02); background: white;">
                                <div style="background: linear-gradient(135deg, var(--primary), #8b5cf6); padding: 10px 8px; border-radius: 12px; text-align: center; min-width: 52px; flex-shrink: 0; box-shadow: 0 4px 10px rgba(99,102,241,0.2);">
                                    <div style="font-size: 18px; font-weight: 800; color: white; line-height: 1;">${day}</div>
                                    <div style="font-size: 10px; font-weight: 700; color: rgba(255,255,255,0.9); margin-top: 4px;">${month}</div>
                                </div>
                                <div style="flex: 1;">
                                    <h3 style="font-size: 14px; color: var(--slate); font-weight: 800; margin: 0 0 6px 0; line-height: 1.3;">${n.title}</h3>
                                    <div style="margin-bottom: 10px;">
                                        <span style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; background: #f1f5f9; border-radius: 8px; font-size: 10px; font-weight: 700; color: var(--text-muted);">
                                            <i data-lucide="user" size="10"></i> ${n.author?.full_name || 'System Admin'}
                                        </span>
                                    </div>
                                    <div style="font-size: 12px; color: var(--slate); line-height: 1.5; font-weight: 500; white-space: pre-wrap;">${n.content}</div>
                                </div>
                            </div>
                        `;
                }).join('');

                const totalPages = Math.ceil((count || 0) / noticesPerPage);
                if (totalPages > 1) {
                    html += `
                            <div style="display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 20px; padding-bottom: 20px;">
                                <button onclick="fetchTeacherNotices(${currentNoticePage - 1})" ${currentNoticePage <= 1 ? 'disabled style="opacity:0.5;"' : ''} class="btn-main" style="padding: 8px 12px; font-size: 14px;">&lt;</button>
                                <span style="font-weight: bold; font-size: 14px; color: var(--slate);">${currentNoticePage}</span>
                                <button onclick="fetchTeacherNotices(${currentNoticePage + 1})" ${currentNoticePage >= totalPages ? 'disabled style="opacity:0.5;"' : ''} class="btn-main" style="padding: 8px 12px; font-size: 14px;">&gt;</button>
                            </div>
                        `;
                }

                container.innerHTML = html;
                if (window.lucide) lucide.createIcons();
            } catch (e) {
                container.innerHTML = '<div class="error-msg" style="margin: 10px; color: var(--danger);">Failed to load notices: ' + e.message + '</div>';
            }
        }

        function setActiveNav(tabName) {
            document.querySelectorAll('.nav-item').forEach(el => {
                el.classList.remove('active');
                el.classList.remove('on');
                el.removeAttribute('aria-current');
            });
            let btn = null;
            if (typeof tabName === 'string') {
                btn = document.getElementById('nav-btn-' + tabName) || document.querySelector(`.nav-item[data-tab="${tabName}"]`);
            } else if (tabName && tabName.nodeType) {
                btn = tabName;
            }
            if (btn) {
                btn.classList.add('active');
                btn.classList.add('on');
                btn.setAttribute('aria-current', 'page');
            }
        }
        window.setActiveNav = setActiveNav;

// ==========================================
        // MODERNIZED FACULTY PROFILE HUB LOGIC
        // ==========================================
        window._cachedFacultyAdmission = null;

        function openProfileHub() {
            if (typeof closeAllHubs === 'function') closeAllHubs();
            smartPush('profile-hub');
            const dash = document.getElementById('dashboard-screen');
            const hub = document.getElementById('profile-hub');
            const bNav = document.getElementById('bottom-nav');
            if (dash) dash.style.display = 'none';
            if (hub) hub.style.display = 'block';
            if (bNav) bNav.style.display = 'flex';
            if (typeof setActiveNav === 'function') setActiveNav('profile');
            
            populateProfileHub();
            if (window.lucide) window.lucide.createIcons();
        }

        async function populateProfileHub(forceRefresh = false) {
            const pfNameHub = document.getElementById('prof-name');
            const pfAv = document.getElementById('prof-av');
            const pfRole = document.getElementById('prof-role');
            const pfDept = document.getElementById('prof-dept');
            const pfDeptVal = document.getElementById('prof-dept-val');
            const pfEmpBadge = document.getElementById('prof-empid-badge');
            const pfEmpVal = document.getElementById('prof-empid-val');
            const pfInstVal = document.getElementById('prof-inst-val');
            const pfEmail = document.getElementById('prof-email');
            const pfPhone = document.getElementById('prof-phone');
            const statSubj = document.getElementById('prof-stat-subjects');
            const statPts = document.getElementById('prof-stat-points');
            const statTier = document.getElementById('prof-stat-tier');

            // Name
            const nameEl = document.getElementById('profile-name');
            const teacherName = (nameEl && nameEl.textContent && nameEl.textContent !== 'Loading...') ? nameEl.textContent : 'Teacher User';
            if (pfNameHub) pfNameHub.textContent = teacherName;

            // Department
            let deptName = window.currentTeacherDepartmentName || 'Department';
            const rawDeptEl = document.getElementById('prof-dept');
            if (rawDeptEl && rawDeptEl.textContent && !rawDeptEl.textContent.includes('Loading')) {
                deptName = rawDeptEl.textContent.replace(/\s+Department/i, '').trim();
            }
            if (pfDept) pfDept.textContent = deptName;
            if (pfDeptVal) pfDeptVal.textContent = deptName;

            // College / Institution
            const collegeName = window.sessionInstituteName || 'College Administration';
            if (pfInstVal) pfInstVal.textContent = collegeName;

            // Stats
            const subjCount = window.teacherAssignments ? window.teacherAssignments.length : 0;
            const pts = window.currentTeacherPoints || 0;
            let tier = 'Bronze';
            if (pts >= 2500) tier = 'Platinum';
            else if (pts >= 1500) tier = 'Gold';
            else if (pts >= 800) tier = 'Silver';

            if (statSubj) statSubj.textContent = subjCount;
            if (statPts) statPts.textContent = pts.toLocaleString();
            if (statTier) statTier.textContent = tier;

            // Query live profile & staff admission if needed
            if (typeof sessionProfileId !== 'undefined' && sessionProfileId && window.supabaseClient) {
                if (forceRefresh || !window._cachedFacultyAdmission) {
                    try {
                        // 1. Fetch profile details (profile_url, phone, email)
                        const { data: profData } = await supabaseClient
                            .from('profiles')
                            .select('phone, email, full_name, profile_url')
                            .eq('id', sessionProfileId)
                            .maybeSingle();

                        if (profData) {
                            if (profData.full_name && pfNameHub) pfNameHub.textContent = profData.full_name;
                            if (profData.email && pfEmail) pfEmail.textContent = profData.email;
                            if (profData.phone && pfPhone) pfPhone.textContent = profData.phone;

                            if (profData.profile_url && pfAv) {
                                const optUrl = typeof window.getOptimizedImageUrl === 'function' ? window.getOptimizedImageUrl(profData.profile_url, 120, 120) : profData.profile_url;
                                pfAv.style.backgroundImage = `url(${optUrl})`;
                                pfAv.textContent = '';
                            } else if (pfAv) {
                                const initials = (profData.full_name || teacherName).split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
                                pfAv.style.backgroundImage = '';
                                pfAv.textContent = initials || 'T';
                            }
                        }

                        // 2. Fetch staff admission details (role, employee_code)
                        const { data: admData } = await supabaseClient
                            .from('staff_admissions')
                            .select('role, employee_code, register_no')
                            .eq('profile_id', sessionProfileId)
                            .is('deleted_at', null)
                            .maybeSingle();

                        if (admData) {
                            window._cachedFacultyAdmission = admData;
                        }
                    } catch (e) {
                        console.error("Error loading faculty profile info:", e);
                    }
                }

                // Apply cached or resolved admission details
                const adm = window._cachedFacultyAdmission;
                if (adm) {
                    let roleStr = 'Assistant Professor';
                    if (adm.role) {
                        roleStr = adm.role.replace(/_/g, ' ')
                            .toLowerCase()
                            .split(' ')
                            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
                            .join(' ');
                    }
                    const empCode = adm.employee_code || adm.register_no || '--';

                    if (pfRole) pfRole.textContent = roleStr;
                    if (pfEmpBadge) pfEmpBadge.textContent = `ID: ${empCode}`;
                    if (pfEmpVal) pfEmpVal.textContent = empCode;
                }
            }

            if (forceRefresh && typeof showToast === 'function') {
                showToast("Profile data refreshed", "info");
            }
            if (window.lucide) window.lucide.createIcons();
        }

        function openChangePasswordModal() {
            const modal = document.getElementById('prof-pw-modal');
            const nw = document.getElementById('cp-new');
            const cf = document.getElementById('cp-confirm');
            if (nw) nw.value = '';
            if (cf) cf.value = '';
            if (modal) modal.style.display = 'flex';
            if (window.lucide) window.lucide.createIcons();
        }

        function closeChangePasswordModal() {
            const modal = document.getElementById('prof-pw-modal');
            if (modal) modal.style.display = 'none';
        }

        function clearTeacherOfflineCache() {
            try {
                // Clear non-critical caches
                const keysToClear = [
                    '_cachedComplaintStudents',
                    '_cachedContactsRoster',
                    'cached_teacher_assignments',
                    'cached_teacher_stats'
                ];
                keysToClear.forEach(k => {
                    localStorage.removeItem(k);
                    if (window[k]) delete window[k];
                });
                if (typeof showToast === 'function') {
                    showToast("Offline cache resynced successfully!", "success");
                }
                populateProfileHub(true);
            } catch (e) {
                console.error("Cache clear error:", e);
            }
        }

        window.openProfileHub = openProfileHub;
        window.populateProfileHub = populateProfileHub;
        window.openChangePasswordModal = openChangePasswordModal;
        window.closeChangePasswordModal = closeChangePasswordModal;
        window.clearTeacherOfflineCache = clearTeacherOfflineCache;

        function handleNavClick(target, callback) {
            if (window.event && window.event.preventDefault) {
                window.event.preventDefault();
            }
            if (typeof target === 'string') {
                setActiveNav(target);
            } else if (target && target.nodeType) {
                document.querySelectorAll('.nav-item').forEach(el => {
                    el.classList.remove('active');
                    el.classList.remove('on');
                    el.removeAttribute('aria-current');
                });
                target.classList.add('active');
                target.classList.add('on');
                target.setAttribute('aria-current', 'page');
            }
            if (callback) callback();
        }
        window.handleNavClick = handleNavClick;

        function openAiComingSoonModal() {
            const modal = document.getElementById('ai-coming-soon-modal');
            if (modal) {
                modal.style.display = 'flex';
                if (window.lucide && typeof lucide.createIcons === 'function') {
                    lucide.createIcons();
                }
            }
        }
        window.openAiComingSoonModal = openAiComingSoonModal;

        function closeAiComingSoonModal() {
            const modal = document.getElementById('ai-coming-soon-modal');
            if (modal) {
                modal.style.display = 'none';
            }
        }
        window.closeAiComingSoonModal = closeAiComingSoonModal;

        function handleAiEarlyAccess() {
            const btn = document.getElementById('btn-ai-early-access');
            if (btn) {
                btn.innerHTML = '<span>✅ You are on the Early Access List!</span>';
                btn.style.background = '#10b981';
                btn.disabled = true;
            }
            if (typeof showToast === 'function') {
                showToast("🎉 You're on the priority waitlist for Faculty AI!", "success");
            }
            setTimeout(() => {
                closeAiComingSoonModal();
            }, 1200);
        }
        window.handleAiEarlyAccess = handleAiEarlyAccess;

        function openHomeTab() {
            window.currentMainTab = 'home';
            closeAllHubs();
            document.getElementById('home-content-section').style.display = 'block';
            document.getElementById('hub-content-section').style.display = 'none';
            setActiveNav('home');
        }
        window.openHomeTab = openHomeTab;

        function openHubTab() {
            window.currentMainTab = 'hub';
            closeAllHubs();
            document.getElementById('home-content-section').style.display = 'none';
            document.getElementById('hub-content-section').style.display = 'block';
            setActiveNav('hub');
            if (window.lucide && typeof lucide.createIcons === 'function') lucide.createIcons();
        }
        window.openHubTab = openHubTab;

        function closeAllHubs() {
            smartPush('dashboard');
            document.getElementById('dashboard-screen').style.display = 'block';
            document.getElementById('bottom-nav').style.display = 'flex';
            const hubs = [
                'attendance-hub', 'history-hub', 'syllabus-hub', 'notes-hub', 'videos-hub',
                'notice-hub', 'profile-hub', 'report-hub', 'feedback-hub', 'sender-hub',
                'connector-hub', 'complaint-hub', 'application-hub', 'assignments-hub', 'exams-hub',
                'points-hub'
            ];
            hubs.forEach(id => {
                const el = document.getElementById(id);
                if (el) el.style.display = 'none';
            });
            if (window.currentMainTab === 'hub') {
                const homeSec = document.getElementById('home-content-section');
                const hubSec = document.getElementById('hub-content-section');
                if (homeSec) homeSec.style.display = 'none';
                if (hubSec) hubSec.style.display = 'block';
                if (typeof setActiveNav === 'function') setActiveNav('hub');
            } else {
                const homeSec = document.getElementById('home-content-section');
                const hubSec = document.getElementById('hub-content-section');
                if (homeSec) homeSec.style.display = 'block';
                if (hubSec) hubSec.style.display = 'none';
                if (typeof setActiveNav === 'function') setActiveNav('home');
            }
        }

        function showToast(message, type = 'success') {
            let container = document.getElementById('toast-container');
            if (!container) {
                container = document.createElement('div');
                container.id = 'toast-container';
                container.style.position = 'fixed';
                container.style.bottom = '80px';
                container.style.left = '50%';
                container.style.transform = 'translateX(-50%)';
                container.style.zIndex = '10000';
                container.style.display = 'flex';
                container.style.flexDirection = 'column';
                container.style.alignItems = 'center';
                container.style.pointerEvents = 'none';
                document.body.appendChild(container);
            }
            
            const toast = document.createElement('div');
            toast.style.background = type === 'success' ? 'rgba(34, 197, 94, 0.95)' : (type === 'error' ? 'rgba(239, 68, 68, 0.95)' : 'rgba(59, 130, 246, 0.95)');
            toast.style.backdropFilter = 'blur(10px)';
            toast.style.WebkitBackdropFilter = 'blur(10px)';
            toast.style.color = 'white';
            toast.style.padding = '14px 24px';
            toast.style.borderRadius = '16px';
            toast.style.fontSize = '14px';
            toast.style.fontWeight = '600';
            toast.style.boxShadow = '0 10px 25px -5px rgba(0, 0, 0, 0.2)';
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(20px)';
            toast.style.transition = 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
            toast.style.marginBottom = '12px';
            toast.style.display = 'flex';
            toast.style.alignItems = 'center';
            toast.style.gap = '10px';
            toast.style.pointerEvents = 'auto';
            
            const icon = type === 'success' ? 'check-circle' : (type === 'error' ? 'alert-triangle' : 'info');
            toast.innerHTML = `<i data-lucide="${icon}" style="width: 18px; height: 18px;"></i> <span>${message}</span>`;
            
            container.appendChild(toast);
            if (window.lucide) lucide.createIcons({root: toast});

            setTimeout(() => {
                toast.style.opacity = '1';
                toast.style.transform = 'translateY(0)';
            }, 10);
            
            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transform = 'translateY(-10px)';
                setTimeout(() => toast.remove(), 400);
            }, 3000);
        }

        // ================================================================
        // --- ASSIGNMENTS HUB (UNIFIED FLOW: SUBJECT -> UNIT -> DETAILS & ROSTER) ---
        // ================================================================
        let currentAssignRecordId = null;
        let currentAssignData = null;
        let currentAssignStudentsList = [];
        window.pendingAssignSaves = {};

        function openAssignmentsHub() {
            closeAllHubs();
            smartPush('assignments-hub');
            document.getElementById('dashboard-screen').style.display = 'none';
            const bottomNav = document.getElementById('bottom-nav');
            if (bottomNav) bottomNav.style.display = 'none';
            document.getElementById('assignments-hub').style.display = 'block';
            if (window.lucide) lucide.createIcons();
            
            loadAssignmentsForAssignmentsHub();
        }

        async function loadAssignmentsForAssignmentsHub() {
            try {
                const assignments = await fetchTeacherAssignments();
                const grid = document.getElementById('assign-subject-grid');
                if (!grid) return;

                if (!assignments || assignments.length === 0) {
                    grid.innerHTML = '<p style="text-align:center; color:var(--text-muted); padding:20px;">No teaching assignments found.</p>';
                    return;
                }

                let gridHtml = '';
                assignments.forEach(a => {
                    const subName = a.subjects?.subject_name || 'Unknown Subject';
                    const className = a.classes?.class_name || '';
                    const semName = a.semesters?.semester_name || '';
                    const batchName = a.batches?.batch_name || 'All Batches';
                    const detailsStr = `${className} • ${formatSemBadge ? formatSemBadge(semName) : semName} • ${batchName}`;

                    gridHtml += `
                        <div onclick="selectAssignSubjectUnified('${a.id}', '${a.subject_id}', '${a.batch_id || ''}', '${a.academic_year_id || ''}', '${subName.replace(/'/g, "\\'")}', '${detailsStr.replace(/'/g, "\\'")}')" 
                            style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; background: white; border: 1.5px solid var(--border); border-radius: 12px; cursor: pointer; transition: 0.15s; min-height: 44px; box-sizing: border-box;">
                            <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; overflow: hidden;">
                                <h4 style="margin: 0; font-size: 13.5px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; max-width: 140px;">${subName}</h4>
                                <span style="font-size: 9.5px; font-weight: 800; background: linear-gradient(135deg, #f59e0b, #f97316); color: white; padding: 2px 6px; border-radius: 5px; text-transform: uppercase; flex-shrink: 0; white-space: nowrap;">${batchName}</span>
                                <span style="font-size: 10px; font-weight: 700; background: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 5px; border: 1px solid #e2e8f0; flex-shrink: 0; white-space: nowrap;">${className}</span>
                                <span style="font-size: 10px; font-weight: 700; background: #fef3c7; color: #b45309; padding: 2px 6px; border-radius: 5px; border: 1px solid #fde68a; flex-shrink: 0; white-space: nowrap;">${formatSemBadge ? formatSemBadge(semName) : semName}</span>
                            </div>
                            <div style="width: 22px; height: 22px; border-radius: 6px; background: rgba(245,158,11,0.12); display: grid; place-items: center; flex-shrink: 0;">
                                <i class="fa-solid fa-chevron-right" style="color: #f59e0b; font-size: 10px;"></i>
                            </div>
                        </div>`;
                });
                grid.innerHTML = gridHtml;

                // Auto-select first subject if none selected
                const currentSub = document.getElementById('assign-subject').value;
                if (!currentSub && assignments.length > 0) {
                    const first = assignments[0];
                    const subName = first.subjects?.subject_name || 'Unknown Subject';
                    const className = first.classes?.class_name || '';
                    const semName = first.semesters?.semester_name || '';
                    const batchName = first.batches?.batch_name || 'All Batches';
                    const detailsStr = `${className} • ${formatSemBadge ? formatSemBadge(semName) : semName} • ${batchName}`;
                    selectAssignSubjectUnified(first.id, first.subject_id, first.batch_id || '', first.academic_year_id || '', subName, detailsStr, false);
                }
            } catch (e) {
                console.error("Failed to load assignments for hub", e);
                showToast("Failed to load subjects", "error");
            }
        }

        function selectAssignSubjectUnified(id, subjectId, batchId, academicYearId, subName, details, closeModal = true) {
            document.getElementById('assign-subject').value = id;
            document.getElementById('assign-subject-id').value = subjectId;
            document.getElementById('assign-subject-batch').value = batchId;
            document.getElementById('assign-academic-year-id').value = academicYearId;

            const trigger = document.getElementById('assign-subject-trigger-content');
            if (trigger) {
                trigger.innerHTML = `
                    <h4 style="margin: 0; font-size: 13px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${subName}</h4>
                    <span style="font-size: 10.5px; font-weight: 600; color: var(--text-muted);">${details}</span>
                `;
            }

            if (closeModal) {
                toggleGridModal('assign-subject-grid-wrapper');
            }

            document.getElementById('assign-select-subject-prompt').style.display = 'none';
            document.getElementById('assign-main-content').style.display = 'block';

            loadUnitsForAssignments();
        }

        async function loadUnitsForAssignments() {
            const teacherAssignmentId = document.getElementById('assign-subject').value;
            const subjectId = document.getElementById('assign-subject-id').value;
            const container = document.getElementById('assign-unit-container');
            const countBadge = document.getElementById('assign-unit-count-badge');

            if (!teacherAssignmentId || !subjectId) return;

            container.innerHTML = '<span style="font-size:12px; color:var(--text-muted); padding:6px;">Loading units...</span>';

            try {
                const [unitsRes, assignmentsRes] = await Promise.all([
                    supabaseClient
                        .from('syllabus_units')
                        .select('id, unit_no, unit_name')
                        .eq('subject_id', subjectId)
                        .is('deleted_at', null)
                        .order('unit_no', { ascending: true }),
                    supabaseClient
                        .from('unit_assignments')
                        .select('id, unit_id, title')
                        .eq('teacher_assignment_id', teacherAssignmentId)
                        .is('deleted_at', null)
                ]);

                if (unitsRes.error) throw unitsRes.error;
                const units = unitsRes.data || [];
                const assignedMap = {};
                (assignmentsRes.data || []).forEach(a => {
                    assignedMap[a.unit_id] = a;
                });

                if (countBadge) countBadge.innerText = `${units.length} Unit${units.length === 1 ? '' : 's'}`;

                if (units.length === 0) {
                    container.innerHTML = '<span style="font-size:12px; color:var(--text-muted); padding:6px;">No units found in syllabus.</span>';
                    resetAssignUI();
                    return;
                }

                let html = '';
                units.forEach((u, idx) => {
                    const hasAssign = !!assignedMap[u.id];
                    const fullUnitLabel = (u.unit_name && u.unit_name.trim().length > 0)
                        ? (u.unit_name.toLowerCase().startsWith('unit') ? u.unit_name : `Unit ${u.unit_no || idx + 1}: ${u.unit_name}`)
                        : `Unit ${u.unit_no || idx + 1}`;

                    html += `
                        <div class="unit-pill ${idx === 0 ? 'active' : ''}" 
                            data-unit-id="${u.id}" 
                            data-unit-name="${fullUnitLabel.replace(/"/g, '&quot;')}"
                            onclick="selectAssignUnitUnified('${u.id}', this)"
                            style="padding: 7px 14px; border-radius: 10px; border: 1.5px solid var(--border); font-size: 12.5px; font-weight: 800; color: var(--slate); white-space: nowrap; cursor: pointer; background: white; transition: all 0.15s; display: inline-flex; align-items: center; gap: 6px;">
                            <span>${fullUnitLabel}</span>
                            ${hasAssign ? '<span style="width: 15px; height: 15px; border-radius: 50%; background: #10b981; color: white; display: inline-grid; place-items: center; font-size: 8.5px; font-weight: 900; margin-left: 2px;">✓</span>' : ''}
                        </div>
                    `;
                });

                container.innerHTML = html;

                // Auto-select first unit
                const firstPill = container.querySelector('.unit-pill');
                if (firstPill) {
                    const firstUnitId = firstPill.getAttribute('data-unit-id');
                    selectAssignUnitUnified(firstUnitId, firstPill);
                }
            } catch (err) {
                console.error("Error loading units for assignments:", err);
                showToast("Failed to load units", "error");
            }
        }

        function selectAssignUnitUnified(unitId, pillEl) {
            document.getElementById('assign-unit').value = unitId;
            document.querySelectorAll('#assign-unit-container .unit-pill').forEach(el => {
                el.classList.remove('active');
                el.style.background = 'white';
                el.style.color = 'var(--slate)';
                el.style.borderColor = 'var(--border)';
            });

            if (pillEl) {
                pillEl.classList.add('active');
                pillEl.style.background = '#f59e0b';
                pillEl.style.color = 'white';
                pillEl.style.borderColor = '#f59e0b';

                const unitTitle = pillEl.getAttribute('data-unit-name') || 'Selected Unit';
                const banner = document.getElementById('assign-selected-unit-banner');
                const bannerTitle = document.getElementById('assign-active-unit-title');
                if (banner && bannerTitle) {
                    banner.style.display = 'block';
                    bannerTitle.innerText = unitTitle;
                }
            }

            checkExistingAssignment();
        }

        async function checkExistingAssignment() {
            const unitId = document.getElementById('assign-unit').value;
            const teacherAssignmentId = document.getElementById('assign-subject').value;
            resetAssignUI();

            if (!unitId || !teacherAssignmentId) return;

            try {
                const { data: assignment, error } = await supabaseClient
                    .from('unit_assignments')
                    .select('id, title, description, due_date, attachment_url, has_marks, max_marks, batch_id')
                    .eq('teacher_assignment_id', teacherAssignmentId)
                    .eq('unit_id', unitId)
                    .is('deleted_at', null)
                    .maybeSingle();

                if (error) throw error;

                const statusBadge = document.getElementById('assign-active-status-badge');

                if (assignment) {
                    currentAssignRecordId = assignment.id;
                    currentAssignData = assignment;

                    if (statusBadge) {
                        statusBadge.innerText = 'Assigned ✓';
                        statusBadge.style.background = '#d1fae5';
                        statusBadge.style.color = '#065f46';
                    }

                    // Render Existing View
                    document.getElementById('existing-assign-display').style.display = 'block';
                    document.getElementById('assign-form-container').style.display = 'none';
                    document.getElementById('assign-no-assignment-state').style.display = 'none';

                    document.getElementById('display-assign-title').innerText = assignment.title;
                    document.getElementById('display-assign-desc').innerText = assignment.description || 'No instructions provided.';

                    const marksBadge = document.getElementById('display-assign-marks-badge');
                    if (marksBadge) {
                        if (assignment.has_marks && assignment.max_marks) {
                            marksBadge.style.display = 'inline-block';
                            marksBadge.innerText = `${assignment.max_marks} Marks`;
                        } else {
                            marksBadge.style.display = 'none';
                        }
                    }

                    const dueBadge = document.getElementById('display-assign-due-badge');
                    if (dueBadge) {
                        if (assignment.due_date) {
                            dueBadge.style.display = 'inline-block';
                            dueBadge.innerText = `Due: ${assignment.due_date}`;
                        } else {
                            dueBadge.style.display = 'none';
                        }
                    }

                    const linkWrapper = document.getElementById('display-assign-link-wrapper');
                    const linkEl = document.getElementById('display-assign-link');
                    if (linkWrapper && linkEl) {
                        if (assignment.attachment_url) {
                            linkWrapper.style.display = 'block';
                            linkEl.href = assignment.attachment_url;
                        } else {
                            linkWrapper.style.display = 'none';
                        }
                    }

                    // Pre-fill form fields
                    document.getElementById('assign-id').value = assignment.id;
                    document.getElementById('assign-title').value = assignment.title;
                    document.getElementById('assign-desc').value = assignment.description || '';
                    document.getElementById('assign-date').value = assignment.due_date || '';
                    document.getElementById('assign-link').value = assignment.attachment_url || '';

                    const marksToggle = document.getElementById('assign-has-marks-toggle');
                    if (marksToggle) {
                        marksToggle.checked = assignment.has_marks === true;
                        toggleAssignMarksField(marksToggle.checked);
                        if (assignment.has_marks && assignment.max_marks) {
                            document.getElementById('assign-max-marks').value = assignment.max_marks;
                        }
                    }

                } else {
                    currentAssignRecordId = null;
                    currentAssignData = null;

                    if (statusBadge) {
                        statusBadge.innerText = 'No Assignment';
                        statusBadge.style.background = '#fef3c7';
                        statusBadge.style.color = '#b45309';
                    }

                    document.getElementById('existing-assign-display').style.display = 'none';
                    document.getElementById('assign-no-assignment-state').style.display = 'block';
                    document.getElementById('assign-form-container').style.display = 'none';
                }
            } catch (err) {
                console.error("Error checking existing assignment:", err);
            }
        }

        function showCreateAssignmentForm() {
            document.getElementById('assign-no-assignment-state').style.display = 'none';
            document.getElementById('assign-form-container').style.display = 'block';
            document.getElementById('assign-form-heading').innerText = 'Create New Assignment';
            document.getElementById('btn-assign-text').innerText = 'Save Assignment';
            document.getElementById('assign-form-cancel-btn').style.display = 'none';

            // Reset inputs
            document.getElementById('assign-id').value = '';
            document.getElementById('assign-title').value = '';
            document.getElementById('assign-desc').value = '';
            document.getElementById('assign-date').value = '';
            document.getElementById('assign-link').value = '';
            
            const marksToggle = document.getElementById('assign-has-marks-toggle');
            if (marksToggle) {
                marksToggle.checked = false;
                toggleAssignMarksField(false);
            }
        }

        function enableEditAssignmentMode() {
            document.getElementById('existing-assign-display').style.display = 'none';
            document.getElementById('assign-form-container').style.display = 'block';
            document.getElementById('assign-form-heading').innerText = 'Edit Assignment Details';
            document.getElementById('btn-assign-text').innerText = 'Update Assignment';
            document.getElementById('assign-form-cancel-btn').style.display = 'inline-block';
        }

        function cancelEditAssignmentMode() {
            document.getElementById('assign-form-container').style.display = 'none';
            if (currentAssignRecordId) {
                document.getElementById('existing-assign-display').style.display = 'block';
            } else {
                document.getElementById('assign-no-assignment-state').style.display = 'block';
            }
        }

        function toggleAssignMarksField(checked) {
            const marksRow = document.getElementById('assign-max-marks-row');
            if (marksRow) {
                marksRow.style.display = checked ? 'flex' : 'none';
            }
            if (checked && !document.getElementById('assign-max-marks').value) {
                document.getElementById('assign-max-marks').value = 20; // default 20
            }
        }

        function resetAssignUI() {
            currentAssignRecordId = null;
            currentAssignData = null;
            currentAssignStudentsList = [];
            window.pendingAssignSaves = {};

            document.getElementById('existing-assign-display').style.display = 'none';
            document.getElementById('assign-form-container').style.display = 'none';
            document.getElementById('assign-no-assignment-state').style.display = 'none';
        }

        async function saveAssignment() {
            const teacherAssignmentId = document.getElementById('assign-subject').value;
            const subjectId = document.getElementById('assign-subject-id').value;
            const academicYearId = document.getElementById('assign-academic-year-id').value;
            const targetBatchId = document.getElementById('assign-subject-batch')?.value || null;
            const unitId = document.getElementById('assign-unit').value;
            const title = document.getElementById('assign-title').value.trim();
            const desc = document.getElementById('assign-desc').value.trim();
            const dueDate = document.getElementById('assign-date').value;
            const link = document.getElementById('assign-link').value.trim();
            const hasMarks = document.getElementById('assign-has-marks-toggle')?.checked === true;
            const maxMarksVal = document.getElementById('assign-max-marks')?.value;
            const maxMarks = hasMarks && maxMarksVal ? Number(maxMarksVal) : null;

            if (!teacherAssignmentId || !unitId || !title) {
                showToast("Please enter an Assignment Title", "error");
                return;
            }

            if (hasMarks && (!maxMarks || maxMarks <= 0)) {
                showToast("Please enter valid Maximum Marks (e.g. 20)", "error");
                return;
            }

            const btn = document.getElementById('save-assign-btn');
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
            }

            try {
                const payload = {
                    institute_id: sessionInstituteId,
                    academic_year_id: academicYearId || null,
                    teacher_assignment_id: teacherAssignmentId,
                    batch_id: targetBatchId,
                    subject_id: subjectId,
                    unit_id: unitId,
                    title: title,
                    description: desc || null,
                    due_date: dueDate || null,
                    attachment_url: link || null,
                    has_marks: hasMarks,
                    max_marks: maxMarks,
                    author_id: sessionProfileId
                };

                let savedAssignment = null;

                if (currentAssignRecordId) {
                    const { data, error } = await supabaseClient
                        .from('unit_assignments')
                        .update(payload)
                        .eq('id', currentAssignRecordId)
                        .select()
                        .single();

                    if (error) throw error;
                    savedAssignment = data;
                    showToast("Assignment updated successfully!", "success");
                } else {
                    const { data, error } = await supabaseClient
                        .from('unit_assignments')
                        .insert([payload])
                        .select()
                        .single();

                    if (error) throw error;
                    savedAssignment = data;

                    // Award Points for assignment creation
                    try {
                        const assignCtx = typeof getAssignmentContext === 'function' ? getAssignmentContext(teacherAssignmentId) : {};
                        if (typeof awardTeacherPoints === 'function') {
                            awardTeacherPoints(
                                'ASSIGNMENT_CREATE',
                                5,
                                teacherAssignmentId,
                                `assign_${teacherAssignmentId}_${unitId}`,
                                `Assignment Created: ${title}`,
                                assignCtx
                            );
                        }
                    } catch (pe) {
                        console.warn('Assignment points hook warning:', pe);
                    }

                    if (window._unitComplianceMap && window._unitComplianceMap[unitId]) {
                        window._unitComplianceMap[unitId].hasAssignment = true;
                        window._unitComplianceMap[unitId].assignmentTitle = title;
                    }

                    showToast("Assignment created successfully (+5 PTS)!", "success");
                }

                await loadUnitsForAssignments();
            } catch (err) {
                console.error("Save assignment error:", err);
                showToast(err.message || "Failed to save assignment", "error");
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = '<i id="btn-assign-icon" data-lucide="save" size="15"></i> <span id="btn-assign-text">Save Assignment</span>';
                    if (window.lucide) lucide.createIcons();
                }
            }
        }

        async function deleteAssignment() {
            if (!currentAssignRecordId) return;
            if (!confirm("Are you sure you want to delete this assignment and all its student marks?")) return;

            try {
                const { error } = await supabaseClient
                    .from('unit_assignments')
                    .update({ 
                        deleted_at: new Date().toISOString(),
                        deleted_by: sessionProfileId 
                    })
                    .eq('id', currentAssignRecordId);

                if (error) throw error;
                showToast("Assignment deleted successfully", "success");
                await loadUnitsForAssignments();
            } catch (err) {
                console.error("Delete assignment error:", err);
                showToast(err.message || "Failed to delete assignment", "error");
            }
        }

        // ================================================================
        // --- DEDICATED FULL SCREEN SUBMISSIONS & EVALUATION PAGE ---
        // ================================================================
        function openAssignmentSubmissionsPage() {
            if (!currentAssignRecordId || !currentAssignData) {
                showToast("No active assignment to check", "error");
                return;
            }

            const unitTitle = document.getElementById('assign-active-unit-title')?.innerText || 'Active Unit';
            document.getElementById('sub-page-header-title').innerText = currentAssignData.title || 'Student Submissions';

            const unitLabelEl = document.getElementById('sub-page-unit-label');
            if (unitLabelEl) unitLabelEl.innerText = unitTitle;

            const maxBadge = document.getElementById('sub-page-max-marks-badge');
            if (maxBadge) {
                if (currentAssignData.has_marks && currentAssignData.max_marks) {
                    maxBadge.style.display = 'inline-block';
                    maxBadge.innerText = `Max: ${currentAssignData.max_marks}`;
                } else {
                    maxBadge.style.display = 'none';
                }
            }

            document.getElementById('assignments-hub').style.display = 'none';
            document.getElementById('assignment-submissions-screen').style.display = 'block';
            smartPush('assignment-submissions-screen');
            if (window.lucide) lucide.createIcons();

            loadSubmissionsScreenData(currentAssignRecordId, currentAssignData);
        }

        function closeAssignmentSubmissionsPage() {
            document.getElementById('assignment-submissions-screen').style.display = 'none';
            document.getElementById('assignments-hub').style.display = 'block';
            smartPush('assignments-hub');
            if (window.lucide) lucide.createIcons();
        }

        async function loadSubmissionsScreenData(assignmentId, assignmentObj) {
            const container = document.getElementById('sub-page-students-container');
            const teacherAssignmentId = document.getElementById('assign-subject').value;
            window.pendingAssignSaves = {};
            updateSubPageStickyBar(0);

            container.innerHTML = '<p style="text-align:center; color: var(--text-muted); font-size: 13px; padding: 24px;"><i class="fa-solid fa-spinner fa-spin"></i> Loading student list...</p>';

            try {
                const { data: assignmentRecord, error: asgErr } = await supabaseClient
                    .from('teacher_assignments')
                    .select('class_id, academic_year_id, batch_id')
                    .eq('id', teacherAssignmentId)
                    .single();

                if (asgErr) throw asgErr;

                let studentsQuery = supabaseClient.from('student_enrolments')
                    .select(`
                        id, roll_no, 
                        student_admissions!inner ( profiles!student_admissions_profile_id_fkey!inner ( full_name ) ),
                        student_batches ( batch_id )
                    `)
                    .eq('class_id', assignmentRecord.class_id)
                    .eq('academic_year_id', assignmentRecord.academic_year_id)
                    .is('deleted_at', null);

                const [studentsRes, submissionsRes] = await Promise.all([
                    studentsQuery,
                    supabaseClient.from('student_assignment_submissions')
                        .select('id, student_enrolment_id, is_completed, marks_obtained, remarks')
                        .eq('assignment_id', assignmentId)
                ]);

                if (studentsRes.error) throw studentsRes.error;

                let students = studentsRes.data || [];
                // If practical batch assignment, filter only students in that batch
                if (assignmentRecord.batch_id) {
                    students = students.filter(s => (s.student_batches || []).some(sb => sb.batch_id === assignmentRecord.batch_id));
                }

                const submissions = submissionsRes.data || [];
                const subMap = {};
                submissions.forEach(s => {
                    subMap[s.student_enrolment_id] = s;
                });

                students.sort((a, b) => {
                    const numA = parseInt(a.roll_no?.replace(/[^0-9]/g, '')) || 0;
                    const numB = parseInt(b.roll_no?.replace(/[^0-9]/g, '')) || 0;
                    return numA - numB || (a.roll_no || '').localeCompare(b.roll_no || '');
                });

                currentAssignStudentsList = students.map(st => {
                    const sub = subMap[st.id];
                    return {
                        id: st.id,
                        roll_no: st.roll_no,
                        full_name: st.student_admissions?.profiles?.full_name || 'Student',
                        is_completed: sub ? (sub.is_completed === true) : false,
                        marks_obtained: sub ? sub.marks_obtained : null
                    };
                });

                renderSubPageStudentRows(assignmentObj);
            } catch (err) {
                console.error("Error loading submissions screen:", err);
                container.innerHTML = '<p style="text-align:center; color: var(--danger); font-size: 13px; padding: 20px;">Error loading students.</p>';
            }
        }

        function renderSubPageStudentRows(assignmentObj) {
            const container = document.getElementById('sub-page-students-container');
            const hasMarks = assignmentObj?.has_marks === true;
            const maxMarks = Math.min(100, Math.max(1, parseInt(assignmentObj?.max_marks) || 20));
            const searchVal = (document.getElementById('sub-page-search-input')?.value || '').toLowerCase().trim();

            let submittedCount = 0;
            let visibleCount = 0;
            let html = '';

            currentAssignStudentsList.forEach(st => {
                const searchTerm = `${st.roll_no} ${st.full_name}`.toLowerCase();
                if (searchVal && !searchTerm.includes(searchVal)) {
                    return;
                }

                visibleCount++;
                const isSubmitted = st.is_completed;
                if (isSubmitted) submittedCount++;

                const currentMarks = (st.marks_obtained !== null && st.marks_obtained !== undefined) ? Number(st.marks_obtained) : null;

                // Build dropdown options 0 to maxMarks (formatted e.g. 00, 01, 02... 10... 20)
                let marksSelectHtml = '';
                if (hasMarks) {
                    if (isSubmitted) {
                        marksSelectHtml += `<select onchange="onSubPageMarksSelectChanged('${st.id}', this.value)" 
                            style="height: 28px; padding: 0 4px; border-radius: 6px; border: 1.5px solid #3b82f6; font-size: 12px; font-weight: 800; color: #1e40af; background: white; outline: none; cursor: pointer;">`;
                        for (let m = 0; m <= maxMarks; m++) {
                            const valStr = m < 10 ? `0${m}` : `${m}`;
                            const isSelected = currentMarks === m || (currentMarks === null && m === maxMarks);
                            marksSelectHtml += `<option value="${m}" ${isSelected ? 'selected' : ''}>${valStr}</option>`;
                        }
                        marksSelectHtml += `</select>`;
                    } else {
                        // When NOT submitted, show AB (Absent) badge
                        marksSelectHtml = `<span style="font-size: 11px; font-weight: 900; background: #fee2e2; color: #b91c1c; padding: 3px 8px; border-radius: 6px; border: 1px solid #fca5a5; letter-spacing: 0.5px;">AB</span>`;
                    }
                }

                html += `
                    <div class="sub-student-card" data-enrolment-id="${st.id}" 
                        style="background: white; border-radius: 10px; padding: 6px 12px; min-height: 42px; box-shadow: 0 1px 3px rgba(0,0,0,0.02); display: flex; justify-content: space-between; align-items: center; gap: 10px; border: 1.5px solid ${isSubmitted ? '#86efac' : '#e2e8f0'}; transition: all 0.15s; box-sizing: border-box;">
                        
                        <!-- Student Roll & Full Name (Compact height) -->
                        <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0;">
                            <div style="width: 28px; height: 28px; border-radius: 7px; background: ${isSubmitted ? '#f0fdf4' : '#f8fafc'}; color: ${isSubmitted ? '#166534' : '#475569'}; border: 1px solid ${isSubmitted ? '#bbf7d0' : '#e2e8f0'}; display: grid; place-items: center; flex-shrink: 0; font-size: 11px; font-weight: 800;">
                                ${st.roll_no}
                            </div>
                            <h4 style="margin: 0; font-size: 12.5px; font-weight: 800; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1;">
                                ${st.full_name}
                            </h4>
                        </div>

                        <!-- Right Actions: Marks Select / AB Badge + Right/Wrong Switch -->
                        <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                            ${marksSelectHtml}

                            <!-- Right/Wrong Switch Toggle (Compact 50x26) -->
                            <div onclick="toggleSubPageStudentStatus('${st.id}')" 
                                style="width: 50px; height: 26px; border-radius: 13px; background: ${isSubmitted ? '#10b981' : '#e2e8f0'}; cursor: pointer; padding: 2px; display: flex; align-items: center; justify-content: ${isSubmitted ? 'flex-end' : 'flex-start'}; transition: all 0.2s ease; box-shadow: inset 0 1px 2px rgba(0,0,0,0.08);">
                                <div style="width: 22px; height: 22px; border-radius: 50%; background: white; display: grid; place-items: center; font-size: 10.5px; color: ${isSubmitted ? '#10b981' : '#94a3b8'}; box-shadow: 0 1px 3px rgba(0,0,0,0.15); transition: all 0.2s;">
                                    <i class="fa-solid ${isSubmitted ? 'fa-check' : 'fa-xmark'}"></i>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            });

            if (visibleCount === 0) {
                container.innerHTML = '<p style="text-align:center; color: var(--text-muted); font-size: 12px; padding: 20px;">No students found.</p>';
            } else {
                container.innerHTML = html;
            }

            updateSubPageStats(submittedCount, visibleCount);
        }

        function onSubPageMarksSelectChanged(enrolmentId, selectedVal) {
            const targetStudent = currentAssignStudentsList.find(s => s.id === enrolmentId);
            if (!targetStudent) return;

            targetStudent.marks_obtained = Number(selectedVal);
            targetStudent.is_completed = true;

            trackSubPagePendingSave(enrolmentId, targetStudent);
            renderSubPageStudentRows(currentAssignData);
        }

        function filterSubPageStudents() {
            renderSubPageStudentRows(currentAssignData);
        }

        function updateSubPageStats(submitted, total) {
            const statsText = document.getElementById('sub-page-progress-text');
            const pBar = document.getElementById('sub-page-progress-bar');
            if (statsText) statsText.innerText = `${submitted} / ${total} Submitted`;
            if (pBar) {
                const pct = total > 0 ? Math.round((submitted / total) * 100) : 0;
                pBar.style.width = pct + '%';
            }
        }

        function onSubPageStudentMarksChanged(enrolmentId, rawVal, maxMarks) {
            let val = rawVal.trim() === '' ? null : Number(rawVal);
            if (val !== null && val > maxMarks) {
                val = maxMarks;
                showToast(`Maximum marks is ${maxMarks}`, "error");
            }

            const targetStudent = currentAssignStudentsList.find(s => s.id === enrolmentId);
            if (!targetStudent) return;

            targetStudent.marks_obtained = val;
            targetStudent.is_completed = (val !== null && val > 0) ? true : targetStudent.is_completed;

            trackSubPagePendingSave(enrolmentId, targetStudent);
            renderSubPageStudentRows(currentAssignData);
        }

        function giveSubPageFullMarks(enrolmentId, maxMarks) {
            const targetStudent = currentAssignStudentsList.find(s => s.id === enrolmentId);
            if (!targetStudent) return;

            targetStudent.marks_obtained = maxMarks;
            targetStudent.is_completed = true;

            trackSubPagePendingSave(enrolmentId, targetStudent);
            renderSubPageStudentRows(currentAssignData);
        }

        function toggleSubPageStudentStatus(enrolmentId) {
            const targetStudent = currentAssignStudentsList.find(s => s.id === enrolmentId);
            if (!targetStudent) return;

            targetStudent.is_completed = !targetStudent.is_completed;
            if (!targetStudent.is_completed) {
                targetStudent.marks_obtained = null;
            } else if (currentAssignData?.has_marks && (targetStudent.marks_obtained === null || targetStudent.marks_obtained === undefined)) {
                targetStudent.marks_obtained = currentAssignData.max_marks || 20;
            }

            trackSubPagePendingSave(enrolmentId, targetStudent);
            renderSubPageStudentRows(currentAssignData);
        }

        function trackSubPagePendingSave(enrolmentId, studentObj) {
            if (!window.pendingAssignSaves) window.pendingAssignSaves = {};
            window.pendingAssignSaves[enrolmentId] = {
                student_enrolment_id: enrolmentId,
                is_completed: studentObj.is_completed,
                marks_obtained: studentObj.marks_obtained
            };

            const unsavedCount = Object.keys(window.pendingAssignSaves).length;
            updateSubPageStickyBar(unsavedCount);
        }

        function updateSubPageStickyBar(unsavedCount) {
            const dot = document.getElementById('sub-page-status-dot');
            const text = document.getElementById('sub-page-unsaved-text');
            const btn = document.getElementById('sub-page-save-btn');

            if (unsavedCount > 0) {
                if (dot) dot.style.background = '#f59e0b';
                if (text) text.innerText = `${unsavedCount} Unsaved Change${unsavedCount === 1 ? '' : 's'}`;
                if (btn) {
                    btn.style.opacity = '1';
                    btn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Save (${unsavedCount})`;
                }
            } else {
                if (dot) dot.style.background = '#10b981';
                if (text) text.innerText = 'All changes saved';
                if (btn) {
                    btn.style.opacity = '0.7';
                    btn.innerHTML = `<i class="fa-solid fa-check"></i> Saved`;
                }
            }
        }

        function markAllSubmissionsDone() {
            if (!currentAssignStudentsList || currentAssignStudentsList.length === 0) return;
            const maxMarks = currentAssignData?.max_marks || 20;
            const hasMarks = currentAssignData?.has_marks === true;

            currentAssignStudentsList.forEach(st => {
                st.is_completed = true;
                if (hasMarks && (st.marks_obtained === null || st.marks_obtained === undefined)) {
                    st.marks_obtained = maxMarks;
                }
                trackSubPagePendingSave(st.id, st);
            });

            renderSubPageStudentRows(currentAssignData);
            showToast("Marked all students as Submitted! Tap 'Save' to commit.", "success");
        }

        async function saveSubPageSubmissions() {
            if (!currentAssignRecordId || !window.pendingAssignSaves) return;
            const keys = Object.keys(window.pendingAssignSaves);
            if (keys.length === 0) {
                showToast("All changes are already saved", "info");
                return;
            }

            const btn = document.getElementById('sub-page-save-btn');
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
            }

            try {
                const upsertRows = keys.map(enrolmentId => {
                    const data = window.pendingAssignSaves[enrolmentId];
                    return {
                        assignment_id: currentAssignRecordId,
                        student_enrolment_id: enrolmentId,
                        is_completed: data.is_completed === true,
                        marks_obtained: (currentAssignData?.has_marks && data.marks_obtained !== null && data.marks_obtained !== undefined) ? Number(data.marks_obtained) : null,
                        completed_at: data.is_completed ? new Date().toISOString() : null,
                        graded_by: sessionProfileId,
                        updated_at: new Date().toISOString()
                    };
                });

                const { error } = await supabaseClient
                    .from('student_assignment_submissions')
                    .upsert(upsertRows, { onConflict: 'assignment_id,student_enrolment_id' });

                if (error) throw error;

                window.pendingAssignSaves = {};
                updateSubPageStickyBar(0);

                // Award points hook for grading assignment submissions
                try {
                    const assignCtx = typeof getAssignmentContext === 'function' ? getAssignmentContext(currentAssignmentId) : {};
                    if (typeof awardTeacherPoints === 'function' && upsertRows.length > 0) {
                        awardTeacherPoints(
                            'ASSIGNMENT_EVALUATE',
                            5,
                            currentAssignRecordId,
                            `assign_grade_${currentAssignRecordId}`,
                            `Graded ${upsertRows.length} Student Submissions`,
                            assignCtx
                        );
                    }
                } catch (pe) {
                    console.warn('Assignment evaluate points hook error:', pe);
                }

                // Show Success Animation Modal
                const msgEl = document.getElementById('sub-page-success-msg');
                if (msgEl) {
                    msgEl.innerText = `Recorded submissions & marks for ${upsertRows.length} student${upsertRows.length === 1 ? '' : 's'}.`;
                }
                const modal = document.getElementById('sub-page-success-modal');
                if (modal) modal.style.display = 'flex';

            } catch (err) {
                console.error("Save submissions error:", err);
                showToast(err.message || "Failed to save submissions", "error");
            } finally {
                if (btn) {
                    btn.disabled = false;
                }
            }
        }

        function closeSubPageSuccessModal() {
            const modal = document.getElementById('sub-page-success-modal');
            if (modal) modal.style.display = 'none';
        }

        window.addEventListener('beforeunload', function (e) {
            if (typeof window.pendingAssignSaves !== 'undefined' && Object.keys(window.pendingAssignSaves).length > 0) {
                e.preventDefault();
                e.returnValue = '';
            }
        });

        function openNotesHub() {
            closeAllHubs();
            smartPush('notes-hub');
            document.getElementById('dashboard-screen').style.display = 'none';
            document.getElementById('bottom-nav').style.display = 'none';
            document.getElementById('notes-hub').style.display = 'block';
            if (window.lucide) lucide.createIcons();

            loadAssignmentsForNotes();
        }

        let noteUnitsCache = [];
        let currentNoteRecords = []; // Existing materials for active unit
        let currentNoteRecordId = null;
        let activeUnitMaterialsMap = {}; // type -> material record (guarantees 1 per type)
        let isEditingActiveMaterial = false;

        const MATERIAL_TYPES = {
            'NOTES': { label: 'Class Notes', icon: 'fa-solid fa-file-lines', color: '#4338ca', bg: '#e0e7ff', border: '#c7d2fe' },
            'EBOOK': { label: 'E-Book', icon: 'fa-solid fa-book-bookmark', color: '#047857', bg: '#d1fae5', border: '#6ee7b7' },
            'VIDEO': { label: 'Video Lecture', icon: 'fa-solid fa-video', color: '#be123c', bg: '#ffe4e6', border: '#fda4af' },
            'PPT': { label: 'Slides (PPT)', icon: 'fa-solid fa-file-powerpoint', color: '#ea580c', bg: '#ffedd5', border: '#fdba74' },
            'QUESTION_BANK': { label: 'Question Bank', icon: 'fa-solid fa-circle-question', color: '#7c3aed', bg: '#ede9fe', border: '#c4b5fd' },
            'FORMULA_SHEET': { label: 'Formula Sheet', icon: 'fa-solid fa-calculator', color: '#b45309', bg: '#fef3c7', border: '#fcd34d' },
            'LAB_MANUAL': { label: 'Lab Manual', icon: 'fa-solid fa-flask-vial', color: '#0e7490', bg: '#cffafe', border: '#67e8f9' }
        };

        function getMaterialMeta(type) {
            const key = (type || 'NOTES').toUpperCase();
            return MATERIAL_TYPES[key] || MATERIAL_TYPES['NOTES'];
        }

        window.selectedMaterialType = 'NOTES';

        async function loadAssignmentsForNotes() {
            try {
                const assignments = await fetchTeacherAssignments();
                const noteGrid = document.getElementById('note-assignment-grid');
                if (noteGrid) noteGrid.innerHTML = '';
                
                if (!assignments || assignments.length === 0) {
                    if (noteGrid) noteGrid.innerHTML = '<div class="empty-state">No subjects found</div>';
                    return;
                }
                
                assignments.forEach(a => {
                    const title = a.subjects?.subject_name || 'Unknown Subject';
                    const className = a.classes?.class_name || 'Class';
                    const sem = a.semesters?.semester_name || 'N/A';
                    const batchName = a.batches?.batch_name || 'All Batches';
                    
                    const card = document.createElement('div');
                    card.className = 'subject-sel-card';
                    card.dataset.id = a.id;
                    card.innerHTML = `
                        <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; overflow: hidden;">
                            <h4 style="margin: 0; font-size: 13.5px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 140px;">${title}</h4>
                            <span style="font-size: 9.5px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 6px; border-radius: 5px; text-transform: uppercase; flex-shrink: 0; white-space: nowrap;">${batchName}</span>
                            <span style="font-size: 10px; font-weight: 700; background: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 5px; border: 1px solid #e2e8f0; flex-shrink: 0; white-space: nowrap;">${className}</span>
                            <span style="font-size: 10px; font-weight: 700; background: #fef3c7; color: #b45309; padding: 2px 6px; border-radius: 5px; border: 1px solid #fde68a; flex-shrink: 0; white-space: nowrap;">${formatSemBadge(sem)}</span>
                        </div>
                        <div class="sel-indicator" style="width: 18px; height: 18px; border-radius: 50%; border: 1.5px solid var(--border); display: grid; place-items: center; transition: all 0.2s; flex-shrink: 0;"></div>
                    `;
                    
                    card.onclick = () => {
                        noteGrid.querySelectorAll('.subject-sel-card').forEach(c => {
                            c.style.borderColor = 'var(--border)';
                            c.style.background = 'var(--white)';
                            c.querySelector('h4').style.color = 'var(--slate)';
                            c.querySelector('.sel-indicator').innerHTML = '';
                            c.querySelector('.sel-indicator').style.borderColor = 'var(--border)';
                            c.querySelector('.sel-indicator').style.background = 'transparent';
                        });
                        card.style.borderColor = '#4f46e5';
                        card.style.background = 'rgba(79, 70, 229, 0.04)';
                        card.querySelector('h4').style.color = '#4f46e5';
                        const ind = card.querySelector('.sel-indicator');
                        ind.style.borderColor = '#4f46e5';
                        ind.style.background = '#4f46e5';
                        ind.innerHTML = '<i data-lucide="check" size="14" color="white" stroke-width="3.5"></i>';
                        if (window.lucide) window.lucide.createIcons();
                        
                        const triggerContent = document.getElementById('note-assignment-trigger-content');
                        if (triggerContent) {
                            triggerContent.innerHTML = `
                                <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 13px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</h4>
                                    <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase; flex-shrink: 0;">${batchName}</span>
                                </div>
                                <span style="font-size: 10.5px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${className}${sem ? ' • ' + sem : ''}</span>
                            `;
                        }
                        
                        document.getElementById('note-assignment').value = a.id;
                        document.getElementById('note-assignment-subject').value = a.subject_id;
                        document.getElementById('note-assignment-batch').value = a.batch_id || '';
                        const yearInp = document.getElementById('note-assignment-academic-year');
                        if (yearInp) yearInp.value = a.academic_year_id || '';
                        document.getElementById('note-unit').value = '';
                        
                        const promptEl = document.getElementById('note-select-subject-prompt');
                        if (promptEl) promptEl.style.display = 'none';
                        const contentWrapper = document.getElementById('note-subject-content-wrapper');
                        if (contentWrapper) contentWrapper.style.display = 'block';

                        toggleGridModal('note-assignment-grid-wrapper');
                        loadUnitsForNotes();
                    };
                    noteGrid.appendChild(card);
                });

                // If assignment was already selected
                const currentAssignId = document.getElementById('note-assignment')?.value;
                const promptEl = document.getElementById('note-select-subject-prompt');
                const contentWrapper = document.getElementById('note-subject-content-wrapper');

                if (currentAssignId) {
                    const targetAssignment = assignments.find(x => x.id == currentAssignId);
                    if (targetAssignment) {
                        if (promptEl) promptEl.style.display = 'none';
                        if (contentWrapper) contentWrapper.style.display = 'block';

                        const triggerContent = document.getElementById('note-assignment-trigger-content');
                        if (triggerContent) {
                            const title = targetAssignment.subjects?.subject_name || 'Unknown Subject';
                            const className = targetAssignment.classes?.class_name || 'Class';
                            const sem = targetAssignment.semesters?.semester_name || 'N/A';
                            const batchName = targetAssignment.batches?.batch_name || 'All Batches';
                            triggerContent.innerHTML = `
                                <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 13px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</h4>
                                    <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase; flex-shrink: 0;">${batchName}</span>
                                </div>
                                <span style="font-size: 10.5px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${className}${sem ? ' • ' + sem : ''}</span>
                            `;
                        }

                        const targetCard = noteGrid.querySelector(`.subject-sel-card[data-id="${targetAssignment.id}"]`);
                        const yearInp = document.getElementById('note-assignment-academic-year');
                        if (yearInp) yearInp.value = targetAssignment.academic_year_id || '';
                        if (targetCard) {
                            targetCard.style.borderColor = '#4f46e5';
                            targetCard.style.background = 'rgba(79, 70, 229, 0.04)';
                            targetCard.querySelector('h4').style.color = '#4f46e5';
                            const ind = targetCard.querySelector('.sel-indicator');
                            if (ind) {
                                ind.style.borderColor = '#4f46e5';
                                ind.style.background = '#4f46e5';
                                ind.innerHTML = '<i data-lucide="check" size="14" color="white" stroke-width="3.5"></i>';
                            }
                        }
                        loadUnitsForNotes();
                    }
                } else {
                    if (promptEl) promptEl.style.display = 'block';
                    if (contentWrapper) contentWrapper.style.display = 'none';
                }
                
            } catch (e) {
                console.error("Failed to load assignments for study materials", e);
                showToast("Failed to load assignments", "error");
            }
        }

        async function loadUnitsForNotes() {
            const assignmentId = document.getElementById('note-assignment').value;
            const promptEl = document.getElementById('note-select-subject-prompt');
            const contentWrapper = document.getElementById('note-subject-content-wrapper');

            if (!assignmentId) {
                if (promptEl) promptEl.style.display = 'block';
                if (contentWrapper) contentWrapper.style.display = 'none';
                return;
            }

            if (promptEl) promptEl.style.display = 'none';
            if (contentWrapper) contentWrapper.style.display = 'block';

            const subjectId = document.getElementById('note-assignment-subject').value;
            const unitSlider = document.getElementById('note-units-slider-container');
            if (unitSlider) {
                unitSlider.innerHTML = '<div style="font-size: 11.5px; color: #94a3b8; font-weight: 600; padding: 4px 2px;">Loading units...</div>';
            }

            let { data, error } = await supabaseClient.from('syllabus_units')
                .select('id, unit_name, unit_no')
                .eq('subject_id', subjectId)
                .is('deleted_at', null)
                .order('unit_no', { ascending: true });

            // Blueprint Fallback
            if (!data || data.length === 0) {
                const { data: sysUnits } = await supabaseClient
                    .from('system_syllabus_units')
                    .select('id, unit_name, unit_no')
                    .eq('subject_id', subjectId)
                    .order('unit_no', { ascending: true });
                if (sysUnits && sysUnits.length > 0) data = sysUnits;
            }

            if (!data || data.length === 0) {
                if (unitSlider) unitSlider.innerHTML = '<div style="font-size: 11.5px; color: #ef4444; font-weight: 700; padding: 4px 2px;">No units found for this subject</div>';
                noteUnitsCache = [];
                return;
            }

            noteUnitsCache = data;
            if (unitSlider) unitSlider.innerHTML = '';

            // Fetch counts of materials per unit for this assignment
            const { data: countsData } = await supabaseClient
                .from('unit_study_materials')
                .select('unit_id')
                .eq('teacher_assignment_id', assignmentId)
                .is('deleted_at', null);

            const countByUnit = {};
            (countsData || []).forEach(row => {
                countByUnit[row.unit_id] = (countByUnit[row.unit_id] || 0) + 1;
            });

            data.forEach((u, index) => {
                const count = countByUnit[u.id] || 0;
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'demo-tab' + (index === 0 ? ' on' : '');
                btn.dataset.unitId = u.id;
                btn.innerHTML = `${u.unit_name} <i>${count}</i>`;
                
                btn.onclick = () => {
                    unitSlider.querySelectorAll('.demo-tab').forEach(b => b.classList.remove('on'));
                    btn.classList.add('on');
                    document.getElementById('note-unit').value = u.id;
                    checkExistingNote();
                };
                
                unitSlider.appendChild(btn);
            });

            // Automatically select first unit
            if (data.length > 0) {
                document.getElementById('note-unit').value = data[0].id;
                checkExistingNote();
            }
        }

        async function checkExistingNote() {
            const assignmentId = document.getElementById('note-assignment').value;
            const unitId = document.getElementById('note-unit').value;
            if (!assignmentId || !unitId) return;

            let batchId = document.getElementById('note-assignment-batch').value;
            if (!batchId || batchId === 'null' || batchId === '') batchId = null;
            const subjectId = document.getElementById('note-assignment-subject').value;

            // Query existing materials for this unit
            let query = supabaseClient.from('unit_study_materials')
                .select('id, notes_title, notes_url, material_type, is_exam_important, created_at')
                .eq('teacher_assignment_id', assignmentId)
                .eq('subject_id', subjectId)
                .eq('unit_id', unitId)
                .is('deleted_at', null);

            if (batchId) {
                query = query.eq('batch_id', batchId);
            } else {
                query = query.is('batch_id', null);
            }

            const { data } = await query.order('created_at', { ascending: false });
            currentNoteRecords = data || [];

            // Build map by material_type (strict 1-per-type rule)
            activeUnitMaterialsMap = {};
            currentNoteRecords.forEach(m => {
                const typeKey = (m.material_type || 'NOTES').toUpperCase();
                activeUnitMaterialsMap[typeKey] = m;
            });

            // Update badge counters
            const countPill = document.getElementById('unit-material-count-pill');
            if (countPill) countPill.innerText = currentNoteRecords.length + ' / 7 Uploaded';

            // Update the count on the active unit demo-tab button
            const activeUnitBtn = document.querySelector(`#note-units-slider-container .demo-tab[data-unit-id="${unitId}"] i`);
            if (activeUnitBtn) activeUnitBtn.innerText = currentNoteRecords.length;

            // Render Slidable Material Types
            renderMaterialTypesSelector();

            // Populate/render active material (view card or form)
            selectMaterialType(window.selectedMaterialType || 'NOTES');
        }

        function renderMaterialTypesSelector() {
            const wrapper = document.getElementById('material-types-wrapper');
            if (!wrapper) return;

            let html = '';
            Object.entries(MATERIAL_TYPES).forEach(([typeKey, meta]) => {
                const hasExisting = Boolean(activeUnitMaterialsMap[typeKey]);
                const isSelected = typeKey === window.selectedMaterialType;

                let pillStyle = 'flex-shrink: 0; min-height: 27px; height: 27px; padding: 0 9px; border-radius: 8px; font-weight: 700; font-size: 11px; font-family: Inter, system-ui, sans-serif; white-space: nowrap; display: flex; align-items: center; gap: 5px; cursor: pointer; transition: all 0.15s; border: 1.5px solid;';
                
                if (isSelected) {
                    pillStyle += ` background: ${meta.color}; color: #ffffff; border-color: ${meta.color}; box-shadow: 0 2px 8px ${meta.color}35;`;
                } else if (hasExisting) {
                    pillStyle += ` background: #ffffff; color: ${meta.color}; border-color: ${meta.border}; box-shadow: 0 1px 3px rgba(0,0,0,0.02);`;
                } else {
                    pillStyle += ' background: #ffffff; color: #475569; border-color: #ececec;';
                }

                const checkIcon = hasExisting ? `<span style="font-size: 8.5px; font-weight: 800; background: ${isSelected ? 'rgba(255,255,255,0.25)' : '#dcfce7'}; color: ${isSelected ? '#ffffff' : '#16a34a'}; width: 14px; height: 14px; border-radius: 50%; display: inline-grid; place-items: center;"><i class="fa-solid fa-check"></i></span>` : '';

                html += `
                    <button type="button" class="material-type-pill" data-type="${typeKey}" onclick="selectMaterialType('${typeKey}')" style="${pillStyle}">
                        <i class="${meta.icon}" style="font-size: 11px;"></i>
                        <span>${meta.label}</span>
                        ${checkIcon}
                    </button>
                `;
            });

            wrapper.innerHTML = html;
        }

        window.startEditCurrentMaterial = function() {
            isEditingActiveMaterial = true;
            renderActiveMaterialUI();
        };

        window.cancelMaterialEdit = function() {
            isEditingActiveMaterial = false;
            renderActiveMaterialUI();
        };

        window.selectMaterialType = function(type) {
            window.selectedMaterialType = (type || 'NOTES').toUpperCase();
            isEditingActiveMaterial = false; // Reset to clean view mode when switching types
            renderMaterialTypesSelector();
            renderActiveMaterialUI();
        };

        function renderActiveMaterialUI() {
            const meta = getMaterialMeta(window.selectedMaterialType);
            const existing = activeUnitMaterialsMap[window.selectedMaterialType];

            const viewCard = document.getElementById('material-view-card');
            const formBox = document.getElementById('material-form-box');

            if (existing && !isEditingActiveMaterial) {
                // SHOW DISPLAY CARD (No input fields)
                currentNoteRecordId = existing.id;
                if (viewCard) {
                    viewCard.style.display = 'block';

                    const badge = document.getElementById('view-card-badge');
                    if (badge) {
                        badge.style.background = meta.bg;
                        badge.style.color = meta.color;
                        badge.innerHTML = `<i class="${meta.icon}"></i>`;
                    }
                    const typeName = document.getElementById('view-card-type-name');
                    if (typeName) {
                        typeName.style.color = meta.color;
                        typeName.innerText = meta.label;
                    }
                    const examBadge = document.getElementById('view-card-exam-badge');
                    if (examBadge) {
                        examBadge.style.display = existing.is_exam_important ? 'inline-block' : 'none';
                    }
                    const titleEl = document.getElementById('view-card-title');
                    if (titleEl) {
                        titleEl.innerText = existing.notes_title || `${meta.label}`;
                    }
                    const urlText = document.getElementById('view-card-url-text');
                    if (urlText) {
                        urlText.innerText = existing.notes_url || '';
                    }
                    const openLink = document.getElementById('view-card-open-link');
                    if (openLink) {
                        openLink.href = existing.notes_url || '#';
                    }
                }
                if (formBox) formBox.style.display = 'none';
            } else {
                // SHOW FORM (Empty or Editing after click)
                if (viewCard) viewCard.style.display = 'none';
                if (formBox) {
                    formBox.style.display = 'block';

                    const formBadge = document.getElementById('material-form-badge');
                    if (formBadge) {
                        formBadge.style.background = meta.bg;
                        formBadge.style.color = meta.color;
                        formBadge.innerHTML = `<i class="${meta.icon}"></i>`;
                    }

                    const formTitle = document.getElementById('material-form-title');
                    const cancelBtn = document.getElementById('form-cancel-btn');
                    const titleInput = document.getElementById('note-title');
                    const linkInput = document.getElementById('note-link');
                    const examCheckbox = document.getElementById('note-exam-important');
                    const btnText = document.getElementById('btn-text');

                    if (existing && isEditingActiveMaterial) {
                        currentNoteRecordId = existing.id;
                        if (formTitle) formTitle.innerText = `Edit ${meta.label}`;
                        if (cancelBtn) cancelBtn.style.display = 'inline-block';
                        if (titleInput) titleInput.value = existing.notes_title || '';
                        if (linkInput) linkInput.value = existing.notes_url || '';
                        if (examCheckbox) examCheckbox.checked = Boolean(existing.is_exam_important);
                        if (btnText) btnText.innerText = `Update ${meta.label}`;
                    } else {
                        currentNoteRecordId = null;
                        if (formTitle) formTitle.innerText = `Add ${meta.label}`;
                        if (cancelBtn) cancelBtn.style.display = 'none';
                        if (titleInput) titleInput.value = '';
                        if (linkInput) linkInput.value = '';
                        if (examCheckbox) examCheckbox.checked = false;
                        if (btnText) btnText.innerText = `Save ${meta.label}`;
                    }
                }
            }
        }

        async function saveNote() {
            const assignmentId = document.getElementById('note-assignment').value;
            let unitId = document.getElementById('note-unit').value;
            const title = document.getElementById('note-title').value;
            const link = document.getElementById('note-link').value;
            const materialType = window.selectedMaterialType || 'NOTES';
            const isExamImp = document.getElementById('note-exam-important')?.checked || false;

            if (!assignmentId || !unitId) {
                showToast("Please select a subject and unit first.", "error");
                return;
            }
            if (!link.trim()) {
                showToast("Please enter a valid resource link URL.", "error");
                return;
            }

            let batchId = document.getElementById('note-assignment-batch').value;
            if (!batchId || batchId === 'null' || batchId === '') batchId = null;
            const subjectId = document.getElementById('note-assignment-subject').value;

            let academicYearId = document.getElementById('note-assignment-academic-year')?.value || null;
            if (!academicYearId) {
                const assignObj = (window.teacherAssignments || []).find(x => x.id === assignmentId);
                if (assignObj && assignObj.academic_year_id) {
                    academicYearId = assignObj.academic_year_id;
                }
            }

            const btn = document.getElementById('save-btn');
            btn.disabled = true;
            btn.style.opacity = '0.5';

            try {
                // Ensure unit exists in syllabus_units (auto-materialize blueprint unit if needed)
                const { data: uCheck } = await supabaseClient
                    .from('syllabus_units')
                    .select('id')
                    .eq('id', unitId)
                    .maybeSingle();

                if (!uCheck) {
                    const { data: sysUnit } = await supabaseClient
                        .from('system_syllabus_units')
                        .select('*')
                        .eq('id', unitId)
                        .maybeSingle();

                    if (sysUnit) {
                        const matUnit = {
                            id: sysUnit.id,
                            institute_id: sessionInstituteId,
                            subject_id: sysUnit.subject_id,
                            unit_no: sysUnit.unit_no,
                            unit_name: sysUnit.unit_name,
                            description: sysUnit.description || null,
                            total_topics: sysUnit.total_topics || 0,
                            created_by: sessionProfileId,
                            updated_by: sessionProfileId
                        };
                        await supabaseClient.from('syllabus_units').upsert([matUnit]);
                    }
                }

                const payload = {
                    institute_id: sessionInstituteId,
                    academic_year_id: academicYearId || null,
                    teacher_assignment_id: assignmentId,
                    batch_id: batchId,
                    subject_id: subjectId,
                    unit_id: unitId,
                    material_type: materialType,
                    is_exam_important: isExamImp,
                    notes_title: title.trim() || null,
                    notes_url: link.trim(),
                    author_id: sessionProfileId
                };

                // If editing or if this type already exists in this unit, enforce single item per type
                const existingForType = activeUnitMaterialsMap[materialType];
                if (currentNoteRecordId) {
                    payload.id = currentNoteRecordId;
                    payload.updated_at = new Date().toISOString();
                } else if (existingForType) {
                    payload.id = existingForType.id;
                    payload.updated_at = new Date().toISOString();
                }

                const { error } = await supabaseClient.from('unit_study_materials').upsert([payload]);
                if (error) throw error;

                // Award points hook
                try {
                    const assignCtx = typeof getAssignmentContext === 'function' ? getAssignmentContext(assignmentId) : {};
                    if (typeof awardTeacherPoints === 'function') {
                        awardTeacherPoints(
                            'UNIT_NOTES',
                            5,
                            unitId,
                            `notes_${unitId}_${materialType}`,
                            `Study Material (${getMaterialMeta(materialType).label}): ${title.trim() || 'Unit resource'}`,
                            assignCtx
                        );
                    }
                } catch (pe) {}

                showToast(payload.id ? "Study material updated successfully!" : "Study material saved successfully!", "success");

                isEditingActiveMaterial = false;
                // Refresh this unit's state
                await checkExistingNote();
            } catch (err) {
                showToast("Error saving study material: " + err.message, "error");
            } finally {
                btn.disabled = false;
                btn.style.opacity = '1';
            }
        }

        window.deleteCurrentSelectedMaterial = async function() {
            if (!currentNoteRecordId) return;
            const meta = getMaterialMeta(window.selectedMaterialType);
            if (!confirm(`Are you sure you want to delete this ${meta.label}?`)) return;

            try {
                showToast('Deleting...', 'info');
                const { error } = await supabaseClient.from('unit_study_materials').update({
                    deleted_at: new Date().toISOString(),
                    deleted_by: sessionProfileId
                }).eq('id', currentNoteRecordId);

                if (error) throw error;
                showToast(`${meta.label} deleted successfully!`, 'success');
                isEditingActiveMaterial = false;
                await checkExistingNote();
            } catch (e) {
                showToast('Error deleting: ' + (e.message || e), 'error');
            }
        };

        window.deleteStudyMaterialById = async function(id, label) {
            if (!confirm(`Are you sure you want to delete ${label || 'this material'}?`)) return;

            try {
                showToast('Deleting...', 'info');
                const { error } = await supabaseClient.from('unit_study_materials').update({
                    deleted_at: new Date().toISOString(),
                    deleted_by: sessionProfileId
                }).eq('id', id);

                if (error) throw error;
                showToast('Material deleted successfully!', 'success');
                isEditingActiveMaterial = false;
                await checkExistingNote();
            } catch (e) {
                showToast('Error deleting: ' + (e.message || e), 'error');
            }
        };
// ==========================================
        // SENDER HUB
        // ==========================================
        function openSenderHub() {
            closeAllHubs();
            smartPush('sender-hub');
            document.getElementById('dashboard-screen').style.display = 'none';
            document.getElementById('sender-hub').style.display = 'block';
            
            // Default to Today's date
            const datePicker = document.getElementById('sender-date-picker');
            const tzoffset = (new Date()).getTimezoneOffset() * 60000;
            const localISOTime = (new Date(Date.now() - tzoffset)).toISOString().split('T')[0];
            datePicker.value = localISOTime;

            if (window.lucide) lucide.createIcons();
            populateSenderAssignments();
        }

        function switchSenderTab(tab) {
            document.getElementById('sender-tab-todays').classList.toggle('active', tab === 'todays');
            document.getElementById('sender-tab-academic').classList.toggle('active', tab === 'academic');
            
            if (tab === 'todays') {
                document.getElementById('sender-todays-section').style.display = 'block';
                document.getElementById('sender-academic-section').style.display = 'none';
            } else {
                document.getElementById('sender-todays-section').style.display = 'none';
                document.getElementById('sender-academic-section').style.display = 'block';
            }
        }

        async function populateSenderAssignments() {
            const todaysGrid = document.getElementById('sender-assignment-grid');
            const academicGrid = document.getElementById('sender-academic-assignment-grid');
            
            if (todaysGrid) todaysGrid.innerHTML = '<p style="text-align:center; padding: 20px;">Loading...</p>';
            if (academicGrid) academicGrid.innerHTML = '<p style="text-align:center; padding: 20px;">Loading...</p>';

            if (!sessionProfileId) return;

            try {
                const { data: assignments, error } = await supabaseClient
                    .from('teacher_assignments')
                    .select(`
                            id,
                            subject_id,
                            class_id,
                            semester_id,
                            batch_id,
                            subjects ( subject_name ),
                            batches ( batch_name ),
                            semesters ( semester_name ),
                            classes ( class_name )
                        `)
                    .eq('profile_id', sessionProfileId || '00000000-0000-0000-0000-000000000000')
                    .is('deleted_at', null);

                if (error) throw error;

                if (!assignments || assignments.length === 0) {
                    if (todaysGrid) todaysGrid.innerHTML = '<div class="empty-state">No subjects found</div>';
                    if (academicGrid) academicGrid.innerHTML = '<div class="empty-state">No subjects found</div>';
                    return;
                }

                // Store assignment data in window for easy access
                window.senderAssignments = assignments;

                if (todaysGrid) todaysGrid.innerHTML = '';
                if (academicGrid) academicGrid.innerHTML = '';

                // Define local render function for sender hub
                const renderSenderCard = (a, targetGrid, targetInputId, triggerContentId, modalId, isAcademic) => {
                    if (!targetGrid) return;
                    const subName = a.subjects?.subject_name || 'Unknown Subject';
                    const className = a.classes?.class_name || '';
                    const semName = a.semesters?.semester_name || 'N/A';
                    const batName = a.batches?.batch_name || 'All';
                    
                    const card = document.createElement('div');
                    card.className = 'subject-sel-card';
                    card.innerHTML = `
                        <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; overflow: hidden;">
                            <h4 style="margin: 0; font-size: 13.5px; color: var(--slate); font-weight: 800; transition: color 0.2s; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; max-width: 140px;">${subName}</h4>
                            <span style="font-size: 9.5px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 6px; border-radius: 5px; text-transform: uppercase; flex-shrink: 0; white-space: nowrap;">${batName}</span>
                            <span style="font-size: 10px; font-weight: 700; background: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 5px; border: 1px solid #e2e8f0; flex-shrink: 0; white-space: nowrap;">${className}</span>
                            <span style="font-size: 10px; font-weight: 700; background: #fef3c7; color: #b45309; padding: 2px 6px; border-radius: 5px; border: 1px solid #fde68a; flex-shrink: 0; white-space: nowrap;">${formatSemBadge(semName)}</span>
                        </div>
                        <div class="sel-indicator" style="width: 18px; height: 18px; border-radius: 50%; border: 1.5px solid var(--border); display: grid; place-items: center; transition: all 0.2s; flex-shrink: 0;"></div>
                    `;
                    
                    card.onclick = () => {
                        targetGrid.querySelectorAll('.subject-sel-card').forEach(c => {
                            c.style.borderColor = 'var(--border)';
                            c.style.background = 'var(--white)';
                            c.style.boxShadow = 'none';
                            c.querySelector('h4').style.color = 'var(--slate)';
                            c.querySelector('.sel-indicator').innerHTML = '';
                            c.querySelector('.sel-indicator').style.borderColor = 'var(--border)';
                            c.querySelector('.sel-indicator').style.background = 'transparent';
                        });
                        card.style.borderColor = '#3b82f6';
                        card.style.background = 'rgba(59, 130, 246, 0.03)';
                        card.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.12)';
                        card.querySelector('h4').style.color = '#3b82f6';
                        const ind = card.querySelector('.sel-indicator');
                        ind.style.borderColor = '#3b82f6';
                        ind.style.background = '#3b82f6';
                        ind.innerHTML = '<i data-lucide="check" size="14" color="white" stroke-width="3.5"></i>';
                        if (window.lucide) window.lucide.createIcons();
                        
                        const triggerContent = document.getElementById(triggerContentId);
                        if (triggerContent) {
                            triggerContent.innerHTML = `
                                <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 14px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${subName}</h4>
                                    <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #3b82f6, #6366f1); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase; flex-shrink: 0;">${batName}</span>
                                </div>
                                <span style="font-size: 11px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${className}${semName ? ' • ' + semName : ''}</span>
                            `;
                        }
                        
                        document.getElementById(targetInputId).value = a.id;
                        
                        if (isAcademic) {
                            loadSenderAcademic();
                        } else {
                            loadSenderAbsentees();
                        }
                        
                        toggleGridModal(modalId);
                    };
                    targetGrid.appendChild(card);
                };

                assignments.forEach(a => {
                    renderSenderCard(a, todaysGrid, 'sender-assignment', 'sender-assignment-trigger-content', 'sender-assignment-grid-wrapper', false);
                    renderSenderCard(a, academicGrid, 'sender-academic-assignment', 'sender-academic-assignment-trigger-content', 'sender-academic-assignment-grid-wrapper', true);
                });
                document.getElementById('sender-absentees-container').innerHTML = `
                    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 20px; text-align: center;">
                        <div style="width: 64px; height: 64px; border-radius: 20px; background: #f1f5f9; display: flex; align-items: center; justify-content: center; margin-bottom: 16px;">
                            <i data-lucide="mouse-pointer-click" style="color: #64748b;" size="32"></i>
                        </div>
                        <h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 800; color: var(--slate);">Select a Subject</h3>
                        <p style="margin: 0; font-size: 13px; font-weight: 600; color: var(--text-muted); max-width: 220px;">Choose a subject and date above to view absent students.</p>
                    </div>
                `;
                document.getElementById('sender-academic-container').innerHTML = `
                    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 20px; text-align: center;">
                        <div style="width: 64px; height: 64px; border-radius: 20px; background: #f1f5f9; display: flex; align-items: center; justify-content: center; margin-bottom: 16px;">
                            <i data-lucide="bar-chart-2" style="color: #64748b;" size="32"></i>
                        </div>
                        <h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 800; color: var(--slate);">Select a Subject</h3>
                        <p style="margin: 0; font-size: 13px; font-weight: 600; color: var(--text-muted); max-width: 220px;">Choose a subject to view overall attendance.</p>
                    </div>
                `;
                if(window.lucide) window.lucide.createIcons();
            } catch (err) {
                console.error("Error loading sender assignments:", err);
                if (todaysGrid) todaysGrid.innerHTML = '<div class="empty-state">Error loading</div>';
                if (academicGrid) academicGrid.innerHTML = '<div class="empty-state">Error loading</div>';
            }
        }

        function buildWhatsAppLink(phone, studentName, rollNo, date, subjectName, isAcademic, percentage) {
            // Clean phone number
            const safePhone = (phone || '').replace(/\D/g, '');
            const finalPhone = safePhone.length === 10 ? '91' + safePhone : safePhone;
            const instName = window.sessionInstituteName || 'College Administration';
            
            let text = '';
            
            if (isAcademic) {
                const en = `Dear Parent 👋,\n\nWe would like to bring to your attention that your ward, *${studentName}* (Roll No: ${rollNo}), currently has an overall attendance of *${percentage}%* in *${subjectName}* 📊.\n\nRegular attendance is crucial for academic success 🎓. We kindly request you to encourage them to attend classes regularly.\n\nWarm Regards,\n🏢 *${instName}*`;
                const mr = `प्रिय पालक 👋,\n\nआम्ही आपल्या निदर्शनास आणू इच्छितो की तुमचा पाल्य, *${studentName}* (रोल नंबर: ${rollNo}), यांची *${subjectName}* या विषयात एकूण उपस्थिती *${percentage}%* आहे 📊.\n\nशैक्षणिक यशासाठी नियमित उपस्थिती अत्यंत महत्त्वाची आहे 🎓. कृपया त्यांना नियमितपणे वर्गांना उपस्थित राहण्यास प्रवृत्त करावे, ही विनंती.\n\nआपला नम्र,\n🏢 *${instName}*`;
                const hi = `प्रिय अभिभावक 👋,\n\nहम आपके ध्यान में लाना चाहते हैं कि आपके बच्चे, *${studentName}* (रोल नंबर: ${rollNo}), की वर्तमान में *${subjectName}* में कुल उपस्थिति *${percentage}%* है 📊।\n\nशैक्षणिक सफलता के लिए नियमित उपस्थिति अत्यंत महत्वपूर्ण है 🎓। कृपया उन्हें नियमित रूप से कक्षाओं में उपस्थित होने के लिए प्रोत्साहित करें।\n\nसादर,\n🏢 *${instName}*`;
                text = `${en}\n\n-----------------\n\n${mr}\n\n-----------------\n\n${hi}`;
            } else {
                // Here subjectName includes the time if it's a daily absentee report.
                const en = `Dear Parent 👋,\n\nThis is to inform you that your ward, *${studentName}* (Roll No: ${rollNo}), was marked ❌ *Absent* on *${date}* for the following session:\n\n📚 *${subjectName}*\n\nRegular attendance is essential for good academic progress 🎓. Please ensure they attend their classes consistently. If you have any questions, feel free to contact the college administration.\n\nWarm Regards,\n🏢 *${instName}*`;
                const mr = `प्रिय पालक 👋,\n\nहे तुम्हाला कळवण्यासाठी आहे की तुमचा पाल्य, *${studentName}* (रोल नंबर: ${rollNo}), *${date}* रोजी खालील सत्रासाठी ❌ *अनुपस्थित* होता:\n\n📚 *${subjectName}*\n\nचांगल्या शैक्षणिक प्रगतीसाठी नियमित उपस्थिती आवश्यक आहे 🎓. कृपया ते सातत्याने वर्गांना उपस्थित राहतील याची खात्री करा. आपल्याला काही प्रश्न असल्यास, कृपया महाविद्यालय प्रशासनाशी संपर्क साधा.\n\nआपला नम्र,\n🏢 *${instName}*`;
                const hi = `प्रिय अभिभावक 👋,\n\nयह आपको सूचित करने के लिए है कि आपका बच्चा, *${studentName}* (रोल नंबर: ${rollNo}), *${date}* को निम्नलिखित सत्र के लिए ❌ *अनुपस्थित* था:\n\n📚 *${subjectName}*\n\nअच्छी शैक्षणिक प्रगति के लिए नियमित उपस्थिति आवश्यक है 🎓। कृपया सुनिश्चित करें कि वे लगातार अपनी कक्षाओं में उपस्थित रहें। यदि आपके कोई प्रश्न हैं, तो कृपया कॉलेज प्रशासन से संपर्क करें।\n\nसादर,\n🏢 *${instName}*`;
                text = `${en}\n\n-----------------\n\n${mr}\n\n-----------------\n\n${hi}`;
            }
            
            return `https://wa.me/${finalPhone}?text=${encodeURIComponent(text)}`;
        }

        async function loadSenderAbsentees() {
            const assignId = document.getElementById('sender-assignment').value;
            const dateVal = document.getElementById('sender-date-picker').value;
            const container = document.getElementById('sender-absentees-container');

            if (!assignId || !dateVal) return;

            container.innerHTML = '<div class="empty-state">Loading...</div>';

            try {
                // 1. Find the assignment details
                const assignment = window.senderAssignments.find(a => a.id === assignId);
                if (!assignment) throw new Error("Assignment not found");
                const subjectName = assignment.subjects?.subject_name || 'Unknown';

                // 2. Fetch the session for this assignment on this date
                const { data: sessions, error: sessErr } = await supabaseClient
                    .from('attendance_sessions')
                    .select('id, start_time, end_time')
                    .eq('teacher_assignment_id', assignId)
                    .eq('attendance_date', dateVal)
                    .is('deleted_at', null);

                if (sessErr) throw sessErr;

                if (!sessions || sessions.length === 0) {
                    container.innerHTML = `
                        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px 20px; text-align: center; background: #f8fafc; border-radius: 20px; border: 2px dashed #e2e8f0; margin-top: 10px;">
                            <div style="width: 56px; height: 56px; border-radius: 16px; background: #e0e7ff; display: flex; align-items: center; justify-content: center; margin-bottom: 16px;">
                                <i data-lucide="calendar-x" style="color: #4f46e5;" size="28"></i>
                            </div>
                            <h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 800; color: var(--slate);">No Session Found</h3>
                            <p style="margin: 0; font-size: 13px; font-weight: 600; color: var(--text-muted); max-width: 220px;">No attendance was taken for this subject on ${dateVal}.</p>
                        </div>
                    `;
                    if (window.lucide) window.lucide.createIcons();
                    return;
                }
                
                const sessionIds = sessions.map(s => s.id);
                const sessionTimes = {};
                sessions.forEach(s => {
                    const st = s.start_time ? formatTime12Hr(s.start_time) : '';
                    const et = s.end_time ? formatTime12Hr(s.end_time) : '';
                    sessionTimes[s.id] = (st && et) ? `${st} to ${et}` : '';
                });

                // 3. Fetch absent records
                const { data: records, error: recErr } = await supabaseClient
                    .from('attendance_records')
                    .select(`
                        id,
                        status,
                        attendance_session_id,
                        student_enrolments!inner (
                            roll_no,
                            student_admissions!inner (
                                profiles!student_admissions_profile_id_fkey (
                                    full_name,
                                    parent_phone
                                )
                            )
                        )
                    `)
                    .in('attendance_session_id', sessionIds)
                    .eq('status', 'ABSENT')
                    .is('deleted_at', null);

                if (recErr) throw recErr;
                
                if (!records || records.length === 0) {
                    container.innerHTML = `
                        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px 20px; text-align: center; background: #f0fdf4; border-radius: 20px; border: 2px dashed #bbf7d0; margin-top: 10px;">
                            <div style="width: 56px; height: 56px; border-radius: 16px; background: #dcfce7; display: flex; align-items: center; justify-content: center; margin-bottom: 16px;">
                                <i data-lucide="party-popper" style="color: #16a34a;" size="28"></i>
                            </div>
                            <h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 800; color: #15803d;">100% Attendance!</h3>
                            <p style="margin: 0; font-size: 13px; font-weight: 600; color: #166534; max-width: 220px;">Every single student was present on this date. Awesome!</p>
                        </div>
                    `;
                    if (window.lucide) window.lucide.createIcons();
                    return;
                }
                
                // Deduplicate by student in case there are multiple sessions
                const uniqueStudents = {};
                records.forEach(r => {
                    const profile = r.student_enrolments.student_admissions?.profiles;
                    // Aggregate times if absent for multiple sessions
                    const timeStr = sessionTimes[r.attendance_session_id];
                    if (!uniqueStudents[r.student_enrolments.roll_no]) {
                        uniqueStudents[r.student_enrolments.roll_no] = {
                            name: profile?.full_name || 'Unknown',
                            roll: r.student_enrolments.roll_no,
                            phone: profile?.parent_phone || '',
                            times: new Set()
                        };
                    }
                    if (timeStr) uniqueStudents[r.student_enrolments.roll_no].times.add(timeStr);
                });
                
                const sorted = Object.values(uniqueStudents).sort((a,b) => {
                    const numA = parseInt(a.roll, 10);
                    const numB = parseInt(b.roll, 10);
                    if (!isNaN(numA) && !isNaN(numB)) {
                        return numA - numB;
                    }
                    return String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true, sensitivity: 'base' });
                });

                let html = '<div style="display:flex; flex-direction:column; gap:12px;">';
                
                sorted.forEach(s => {
                    const callLink = `tel:${s.phone}`;
                    const timesStr = s.times.size > 0 ? ` [Time: ${Array.from(s.times).join(', ')}]` : '';
                    const fullSubjectName = `${subjectName}${timesStr}`;
                    const waLink = buildWhatsAppLink(s.phone, s.name, s.roll, dateVal, fullSubjectName, false);
                    
                    html += `
                        <div style="display: flex; align-items: center; justify-content: space-between; padding: 14px 0; border-bottom: 1px solid var(--border);">
                            <div style="display: flex; align-items: center; gap: 14px; overflow: hidden; flex: 1; padding-right: 12px;">
                                <div style="width: 40px; height: 40px; border-radius: 12px; background: #f1f5f9; color: var(--slate); font-weight: 800; font-size: 14px; display: grid; place-items: center; flex-shrink: 0;">
                                    ${s.roll}
                                </div>
                                <div style="display: flex; flex-direction: column; gap: 4px; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 15px; font-weight: 700; color: var(--slate); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${s.name}</h4>
                                    <span style="font-size: 12px; font-weight: 600; color: #ef4444;">Marked Absent</span>
                                </div>
                            </div>
                            <div style="display: flex; gap: 10px; flex-shrink: 0;">
                                <a href="${callLink}" style="width: 40px; height: 40px; border-radius: 50%; background: rgba(59,130,246,0.1); color: #3b82f6; display: grid; place-items: center; text-decoration: none; transition: all 0.2s;" title="Call">
                                    <i data-lucide="phone" size="18"></i>
                                </a>
                                <a href="${waLink}" target="_blank" style="width: 40px; height: 40px; border-radius: 50%; background: rgba(37,211,102,0.1); color: #25D366; display: grid; place-items: center; text-decoration: none; transition: all 0.2s;" title="WhatsApp">
                                    <i class="fab fa-whatsapp" style="font-size: 20px;"></i>
                                </a>
                            </div>
                        </div>
                    `;
                });
                
                html += '</div>';
                container.innerHTML = html;
                if(window.lucide) lucide.createIcons();
                
            } catch (err) {
                console.error(err);
                container.innerHTML = '<div class="empty-state" style="color:var(--danger);">Error loading absences.</div>';
            }
        }
        


        async function loadSenderAcademic() {
            const assignId = document.getElementById('sender-academic-assignment').value;
            const container = document.getElementById('sender-academic-container');

            if (!assignId) return;

            container.innerHTML = '<div class="empty-state">Loading overall attendance...</div>';
            
            try {
                // Fetch the assignment to get class/batch info
                const assignment = window.senderAssignments.find(a => a.id === assignId);
                if (!assignment) throw new Error("Assignment not found");
                const subjectName = assignment.subjects?.subject_name || 'Unknown';

                // We need to fetch overall percentages for students in this assignment's class/semester/batch
                let selectQuery = `
                    id, roll_no,
                    student_admissions!inner (
                        profiles!student_admissions_profile_id_fkey ( full_name, parent_phone )
                    )
                `;
                if (assignment.batch_id) {
                    selectQuery += `, student_batches!inner(batch_id)`;
                }

                let query = supabaseClient
                    .from('student_enrolments')
                    .select(selectQuery)
                    .eq('class_id', assignment.class_id)
                    .eq('semester_id', assignment.semester_id)
                    .eq('status', 'ACTIVE')
                    .is('deleted_at', null);

                if (assignment.batch_id) {
                    query = query.eq('student_batches.batch_id', assignment.batch_id)
                        .is('student_batches.deleted_at', null);
                }
                
                query = query.order('roll_no', { ascending: true });

                const { data: students, error: studentErr } = await query;
                if (studentErr) throw studentErr;
                students?.sort((a, b) => {
                    const numA = parseInt(a.roll_no, 10);
                    const numB = parseInt(b.roll_no, 10);
                    if (!isNaN(numA) && !isNaN(numB)) {
                        return numA - numB;
                    }
                    return String(a.roll_no).localeCompare(String(b.roll_no), undefined, { numeric: true, sensitivity: 'base' });
                });

                if (!students || students.length === 0) {
                    container.innerHTML = `
                        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px 20px; text-align: center; background: #f8fafc; border-radius: 20px; border: 2px dashed #e2e8f0; margin-top: 10px;">
                            <div style="width: 56px; height: 56px; border-radius: 16px; background: #f1f5f9; display: flex; align-items: center; justify-content: center; margin-bottom: 16px;">
                                <i data-lucide="users" style="color: #64748b;" size="28"></i>
                            </div>
                            <h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 800; color: var(--slate);">No Students Found</h3>
                            <p style="margin: 0; font-size: 13px; font-weight: 600; color: var(--text-muted); max-width: 220px;">No active students are currently enrolled in this subject.</p>
                        </div>
                    `;
                    if (window.lucide) window.lucide.createIcons();
                    return;
                }

                // Fetch attendance using get_academic_attendance_matrix for 100% parity with report.html
                const studentIds = students.map(s => s.id);
                const summaryMap = {};
                let matrixDone = false;

                try {
                    const { data: matrixData, error: mErr } = await supabaseClient.rpc('get_academic_attendance_matrix', {
                        p_institute_id: window.sessionInstituteId || null,
                        p_year_id: assignment.academic_year_id || null,
                        p_class_id: assignment.class_id,
                        p_batch_id: assignment.batch_id || null
                    });

                    if (!mErr && matrixData && matrixData.length > 0) {
                        const mySubjRows = matrixData.filter(r => r.subject_id === assignment.subject_id);
                        if (mySubjRows.length > 0) {
                            mySubjRows.forEach(row => {
                                summaryMap[row.student_enrolment_id] = {
                                    total_lectures_held: parseInt(row.held, 10) || 0,
                                    total_lectures_attended: parseInt(row.attended, 10) || 0
                                };
                            });
                            matrixDone = true;
                        }
                    }
                } catch (err) {
                    console.warn("Sender matrix error:", err);
                }

                if (!matrixDone) {
                    const [sessRes, recRes] = await Promise.all([
                        supabaseClient
                            .from('attendance_sessions')
                            .select('id')
                            .eq('teacher_assignment_id', assignment.id)
                            .eq('status', 'COMPLETED')
                            .is('deleted_at', null),
                        supabaseClient
                            .from('attendance_records')
                            .select('student_enrolment_id, status, attendance_session_id')
                            .in('student_enrolment_id', studentIds)
                            .is('deleted_at', null)
                    ]);

                    if (sessRes.error) throw sessRes.error;
                    if (recRes.error) throw recRes.error;

                    const validSessIds = new Set((sessRes.data || []).map(s => s.id));
                    const totalSessionsCount = validSessIds.size;
                    
                    studentIds.forEach(id => summaryMap[id] = { total_lectures_held: totalSessionsCount, total_lectures_attended: 0 });

                    if (recRes.data) {
                        recRes.data.forEach(row => {
                            if (validSessIds.has(row.attendance_session_id) && summaryMap[row.student_enrolment_id]) {
                                if (row.status === 'PRESENT' || row.status === 'LATE') {
                                    summaryMap[row.student_enrolment_id].total_lectures_attended += 1;
                                }
                            }
                        });
                    }
                }

                let html = '<div style="display:flex; flex-direction:column; gap:12px;">';
                
                students.forEach(s => {
                    const summary = summaryMap[s.id] || { total_lectures_held: 0, total_lectures_attended: 0 };
                    const totalSessions = summary.total_lectures_held;
                    const present = summary.total_lectures_attended;
                    const percentage = totalSessions > 0 ? Math.round((present / totalSessions) * 100) : 0;
                    
                    const color = percentage >= 75 ? 'var(--primary)' : (percentage >= 50 ? '#f59e0b' : 'var(--danger)');
                        const profile = s.student_admissions?.profiles;
                        const phone = profile?.parent_phone || '';
                        const callLink = `tel:${phone}`;
                        const fullName = profile?.full_name || 'Unknown';
                        const waLink = buildWhatsAppLink(phone, fullName, s.roll_no, null, subjectName, true, percentage);
                        
                        html += `
                            <div style="display: flex; align-items: center; justify-content: space-between; padding: 14px 0; border-bottom: 1px solid var(--border);">
                                <div style="display: flex; align-items: center; gap: 14px; overflow: hidden; flex: 1; padding-right: 12px;">
                                    <div style="width: 40px; height: 40px; border-radius: 12px; background: #f1f5f9; color: var(--slate); font-weight: 800; font-size: 14px; display: grid; place-items: center; flex-shrink: 0;">
                                        ${s.roll_no}
                                    </div>
                                    <div style="display: flex; flex-direction: column; gap: 4px; overflow: hidden;">
                                        <h4 style="margin: 0; font-size: 15px; font-weight: 700; color: var(--slate); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${fullName}</h4>
                                        <span style="font-size: 12px; font-weight: 600; color: var(--text-muted);">Att: <span style="color: ${color}; font-weight: 800;">${percentage}%</span> (${present}/${totalSessions})</span>
                                    </div>
                                </div>
                                <div style="display: flex; gap: 10px; flex-shrink: 0;">
                                    <a href="${callLink}" style="width: 40px; height: 40px; border-radius: 50%; background: rgba(59,130,246,0.1); color: #3b82f6; display: grid; place-items: center; text-decoration: none; transition: all 0.2s;" title="Call">
                                        <i data-lucide="phone" size="18"></i>
                                    </a>
                                    <a href="${waLink}" target="_blank" style="width: 40px; height: 40px; border-radius: 50%; background: rgba(37,211,102,0.1); color: #25D366; display: grid; place-items: center; text-decoration: none; transition: all 0.2s;" title="WhatsApp">
                                        <i class="fab fa-whatsapp" style="font-size: 20px;"></i>
                                    </a>
                                </div>
                            </div>
                        `;
                });
                
                html += '</div>';
                container.innerHTML = html;
                if(window.lucide) lucide.createIcons();

            } catch(e) {
                console.error(e);
                container.innerHTML = '<div class="empty-state" style="color:var(--danger);">Error loading overall attendance.</div>';
            }
        }

        // ==========================================
        // FEEDBACK REPORT HUB
        // ==========================================
        // --- In-Memory Caches for Zero-Egress Instant Rendering ---
        window.__teacherFbAssignmentsCache = null;
        window.__teacherFbCampaignsCache = {};
        window.__teacherFbDetailCache = {};
        window.__currentActiveFbReport = null;

        function openFeedbackHub() {
            closeAllHubs();
            smartPush('feedback-hub');
            document.getElementById('dashboard-screen').style.display = 'none';
            document.getElementById('feedback-hub').style.display = 'block';
            document.getElementById('fb-list-view').style.display = 'block';
            document.getElementById('fb-detail-view').style.display = 'none';
            if (window.lucide) lucide.createIcons();
            populateFeedbackAssignments();
        }

        async function getAssignmentEnrolledCount(asg) {
            if (!asg || !asg.id) return 0;
            window.__teacherAssignmentStudentCountCache = window.__teacherAssignmentStudentCountCache || {};
            if (window.__teacherAssignmentStudentCountCache[asg.id] != null) {
                return window.__teacherAssignmentStudentCountCache[asg.id];
            }

            try {
                let count = 0;
                if (asg.batch_id) {
                    // Practical batch assignment: count enrolled students in this specific batch
                    const { count: bCount, error: bErr } = await supabaseClient
                        .from('student_batches')
                        .select('id', { count: 'exact', head: true })
                        .eq('batch_id', asg.batch_id)
                        .is('deleted_at', null);
                    if (!bErr && bCount != null) {
                        count = bCount;
                    }
                } else if (asg.class_id) {
                    // Theory / Whole class: count active enrolled students in this class/semester
                    let q = supabaseClient
                        .from('student_enrolments')
                        .select('id', { count: 'exact', head: true })
                        .eq('class_id', asg.class_id)
                        .is('deleted_at', null);

                    if (asg.academic_year_id) {
                        q = q.eq('academic_year_id', asg.academic_year_id);
                    }
                    if (asg.semester_id) {
                        q = q.eq('semester_id', asg.semester_id);
                    }
                    const { count: cCount, error: cErr } = await q;
                    if (!cErr && cCount != null) {
                        count = cCount;
                    }
                }
                window.__teacherAssignmentStudentCountCache[asg.id] = count;
                return count;
            } catch (e) {
                console.warn("Could not fetch enrolled count:", e);
                return 0;
            }
        }

        async function populateFeedbackAssignments(forceRefresh = false) {
            const fbGrid = document.getElementById('fb-assignment-grid');
            if (fbGrid) fbGrid.innerHTML = '<p style="text-align:center; padding: 20px; font-size:12px; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Loading subjects...</p>';

            if (!sessionProfileId) return;

            try {
                let assignments = (!forceRefresh) ? window.__teacherFbAssignmentsCache : null;

                if (!assignments) {
                    const { data, error } = await supabaseClient
                        .from('teacher_assignments')
                        .select(`
                                id,
                                subject_id,
                                class_id,
                                academic_year_id,
                                semester_id,
                                batch_id,
                                subjects ( subject_name ),
                                batches ( batch_name ),
                                semesters ( semester_name ),
                                classes ( class_name )
                            `)
                        .eq('profile_id', sessionProfileId)
                        .is('deleted_at', null);

                    if (error) throw error;
                    assignments = data || [];
                    window.__teacherFbAssignmentsCache = assignments;
                }

                if (!assignments || assignments.length === 0) {
                    if (fbGrid) fbGrid.innerHTML = '<div class="empty-state">No teaching assignments found</div>';
                    return;
                }
                
                if (fbGrid) fbGrid.innerHTML = '';
                
                assignments.forEach(a => {
                    if (!fbGrid) return;
                    const subName = a.subjects?.subject_name || 'Unknown Subject';
                    const className = a.classes?.class_name || '';
                    const semName = a.semesters?.semester_name || 'N/A';
                    const batName = a.batches?.batch_name || 'All Batches';
                    const detailsStr = `${className} • ${formatSemBadge ? formatSemBadge(semName) : semName} • ${batName}`;

                    const card = document.createElement('div');
                    card.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; background: white; border: 1.5px solid var(--border); border-radius: 12px; cursor: pointer; transition: 0.15s; min-height: 44px; box-sizing: border-box;';
                    card.innerHTML = `
                        <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; overflow: hidden;">
                            <h4 style="margin: 0; font-size: 13.5px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; max-width: 140px;">${subName}</h4>
                            <span style="font-size: 9.5px; font-weight: 800; background: linear-gradient(135deg, #ec4899, #8b5cf6); color: white; padding: 2px 6px; border-radius: 5px; text-transform: uppercase; flex-shrink: 0; white-space: nowrap;">${batName}</span>
                            <span style="font-size: 10px; font-weight: 700; background: #f1f5f9; color: #475569; padding: 2px 6px; border-radius: 5px; border: 1px solid #e2e8f0; flex-shrink: 0; white-space: nowrap;">${className}</span>
                            <span style="font-size: 10px; font-weight: 700; background: #fce7f3; color: #db2777; padding: 2px 6px; border-radius: 5px; border: 1px solid #fbcfe8; flex-shrink: 0; white-space: nowrap;">${formatSemBadge ? formatSemBadge(semName) : semName}</span>
                        </div>
                        <div style="width: 22px; height: 22px; border-radius: 6px; background: rgba(236,72,153,0.12); display: grid; place-items: center; flex-shrink: 0;">
                            <i class="fa-solid fa-chevron-right" style="color: #ec4899; font-size: 10px;"></i>
                        </div>
                    `;
                    
                    card.onclick = () => {
                        const triggerContent = document.getElementById('fb-assignment-trigger-content');
                        if (triggerContent) {
                            triggerContent.innerHTML = `
                                <h4 style="margin: 0; font-size: 13px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${subName}</h4>
                                <span style="font-size: 10.5px; font-weight: 600; color: var(--text-muted);">${detailsStr}</span>
                            `;
                        }
                        
                        document.getElementById('fb-assignment').value = a.id;
                        toggleGridModal('fb-assignment-grid-wrapper');
                        loadTeacherFeedbackCampaigns();
                    };
                    fbGrid.appendChild(card);
                });
                
                // Auto-select first subject if none active
                const currentFbSub = document.getElementById('fb-assignment').value;
                if (!currentFbSub && assignments.length > 0) {
                    const first = assignments[0];
                    const subName = first.subjects?.subject_name || 'Unknown Subject';
                    const className = first.classes?.class_name || '';
                    const semName = first.semesters?.semester_name || 'N/A';
                    const batName = first.batches?.batch_name || 'All Batches';
                    const detailsStr = `${className} • ${formatSemBadge ? formatSemBadge(semName) : semName} • ${batName}`;

                    const triggerContent = document.getElementById('fb-assignment-trigger-content');
                    if (triggerContent) {
                        triggerContent.innerHTML = `
                            <h4 style="margin: 0; font-size: 13px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${subName}</h4>
                            <span style="font-size: 10.5px; font-weight: 600; color: var(--text-muted);">${detailsStr}</span>
                        `;
                    }
                    document.getElementById('fb-assignment').value = first.id;
                    loadTeacherFeedbackCampaigns();
                }
            } catch (err) {
                console.error("Error loading feedback assignments:", err);
                if (fbGrid) fbGrid.innerHTML = '<div class="empty-state" style="color:red;">Error loading subjects</div>';
            }
        }

        function closeFeedbackDetail() {
            document.getElementById('fb-detail-view').style.display = 'none';
            document.getElementById('fb-list-view').style.display = 'block';
            smartPush('feedback-hub');
            if (window.lucide) lucide.createIcons();
        }

        async function loadTeacherFeedbackCampaigns(forceRefresh = false) {
            const container = document.getElementById('fb-campaigns-container');
            const assignId = document.getElementById('fb-assignment').value;

            if (!assignId) {
                container.innerHTML = `
                    <div style="text-align: center; padding: 40px 16px;">
                        <div style="width: 52px; height: 52px; border-radius: 16px; background: #fdf2f8; color: #ec4899; display: grid; place-items: center; margin: 0 auto 12px; box-shadow: 0 4px 12px rgba(236,72,153,0.15);">
                            <i class="fa-solid fa-chart-pie" style="font-size: 22px;"></i>
                        </div>
                        <h3 style="margin: 0 0 6px; font-size: 15px; font-weight: 800; color: var(--slate);">Select a Subject</h3>
                        <p style="margin: 0; font-size: 12px; color: var(--text-muted); line-height: 1.5;">Choose a subject from the dropdown above to view student feedback reports.</p>
                    </div>
                `;
                return;
            }

            // Zero-egress memory cache check
            window.__teacherFbCampaignsCache = window.__teacherFbCampaignsCache || {};
            if (!forceRefresh && window.__teacherFbCampaignsCache[assignId]) {
                renderTeacherFbCampaignList(container, window.__teacherFbCampaignsCache[assignId], assignId);
                return;
            }

            container.innerHTML = '<div style="text-align:center; padding: 30px; font-size:12.5px; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Loading reports...</div>';

            try {
                const asg = (window.__teacherFbAssignmentsCache || []).find(a => a.id === assignId);

                // Fetch feedback responses and enrolled count in parallel (zero lag, minimal egress)
                const [respRes, totalEnrolled] = await Promise.all([
                    supabaseClient
                        .from('feedback_responses')
                        .select('campaign_id, question_id, student_profile_id')
                        .eq('teacher_assignment_id', assignId)
                        .limit(5000),
                    getAssignmentEnrolledCount(asg)
                ]);

                if (respRes.error) throw respRes.error;
                const respData = respRes.data || [];

                const campaignCounts = {};
                respData.forEach(r => {
                    if (!r.campaign_id) return;
                    if (!campaignCounts[r.campaign_id]) {
                        campaignCounts[r.campaign_id] = { total: 0, questions: {}, studentIds: new Set() };
                    }
                    campaignCounts[r.campaign_id].total++;
                    if (r.question_id) {
                        campaignCounts[r.campaign_id].questions[r.question_id] = (campaignCounts[r.campaign_id].questions[r.question_id] || 0) + 1;
                    }
                    if (r.student_profile_id) {
                        campaignCounts[r.campaign_id].studentIds.add(r.student_profile_id);
                    }
                });

                const campaignIds = Object.keys(campaignCounts);

                if (campaignIds.length === 0) {
                    container.innerHTML = `
                        <div style="text-align: center; padding: 36px 16px; background: white; border-radius: 14px; border: 1.5px dashed var(--border);">
                            <div style="width: 48px; height: 48px; border-radius: 14px; background: #fdf2f8; color: #ec4899; display: grid; place-items: center; margin: 0 auto 10px;">
                                <i class="fa-solid fa-comment-slash" style="font-size: 20px;"></i>
                            </div>
                            <h4 style="margin: 0 0 4px; font-size: 14px; font-weight: 800; color: var(--slate);">No Feedback Recorded</h4>
                            <p style="margin: 0; font-size: 12px; color: var(--text-muted); line-height: 1.5;">No active student responses recorded for this subject yet.</p>
                        </div>
                    `;
                    return;
                }

                const { data: campaigns, error: campErr } = await supabaseClient
                    .from('feedback_campaigns')
                    .select('id, title, expires_at')
                    .in('id', campaignIds);

                if (campErr) throw campErr;

                const campLookup = {};
                (campaigns || []).forEach(c => { campLookup[c.id] = c; });

                const campaignList = campaignIds.map(cid => {
                    const cInfo = campLookup[cid] || { title: 'Feedback Campaign', expires_at: null };
                    const counts = campaignCounts[cid] || { total: 0, questions: {}, studentIds: new Set() };
                    const qCounts = Object.values(counts.questions);
                    const estStudents = qCounts.length > 0 ? Math.max(...qCounts) : 0;
                    const distinctStudents = (counts.studentIds && counts.studentIds.size > 0) ? counts.studentIds.size : estStudents;

                    let turnoutPct = 0;
                    let quorumLabel = 'Quorum Met ✅';
                    let quorumBg = '#f0fdf4';
                    let quorumColor = '#15803d';
                    let quorumBorder = '#bbf7d0';

                    if (totalEnrolled > 0) {
                        turnoutPct = Math.min(100, Math.round((distinctStudents / totalEnrolled) * 100));
                        if (turnoutPct >= 70) {
                            quorumLabel = 'Quorum Met ✅';
                            quorumBg = '#f0fdf4';
                            quorumColor = '#15803d';
                            quorumBorder = '#bbf7d0';
                        } else if (turnoutPct >= 50) {
                            quorumLabel = 'Acceptable Turnout ⚡';
                            quorumBg = '#eff6ff';
                            quorumColor = '#1d4ed8';
                            quorumBorder = '#bfdbfe';
                        } else {
                            quorumLabel = 'Low Turnout ⚠️';
                            quorumBg = '#fffbeb';
                            quorumColor = '#b45309';
                            quorumBorder = '#fde68a';
                        }
                    }

                    return {
                        id: cid,
                        title: cInfo.title || 'Feedback Campaign',
                        expires_at: cInfo.expires_at,
                        total_students: distinctStudents,
                        total_enrolled: totalEnrolled,
                        turnoutPct: turnoutPct,
                        quorumLabel: quorumLabel,
                        quorumBg: quorumBg,
                        quorumColor: quorumColor,
                        quorumBorder: quorumBorder,
                        total_responses: counts.total
                    };
                }).sort((a, b) => new Date(b.expires_at || 0) - new Date(a.expires_at || 0));

                window.__teacherFbCampaignsCache[assignId] = campaignList;
                renderTeacherFbCampaignList(container, campaignList, assignId);
            } catch (err) {
                console.error("Error loading feedback campaigns:", err);
                container.innerHTML = '<div style="color:var(--danger); text-align:center; padding:20px; font-size:12px;">Error loading feedback reports.</div>';
            }
        }

        function renderTeacherFbCampaignList(container, campaignList, assignId) {
            if (!campaignList || campaignList.length === 0) {
                container.innerHTML = '<div class="empty-state">No feedback reports available yet.</div>';
                return;
            }

            container.innerHTML = campaignList.map(c => `
                <div style="background: #ffffff; border: 1.5px solid var(--border); border-radius: 14px; padding: 14px; margin-bottom: 10px; box-shadow: 0 1px 4px rgba(0,0,0,0.02);">
                    <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; margin-bottom: 8px;">
                        <h3 style="margin: 0; font-size: 14.5px; font-weight: 800; color: var(--slate); line-height: 1.3;">${c.title}</h3>
                        <span style="font-size: 9.5px; font-weight: 800; background: #fdf2f8; color: #db2777; padding: 2px 7px; border-radius: 5px; white-space: nowrap;">Evaluation</span>
                    </div>

                    <!-- Turnout & Participation Meter -->
                    <div style="display: flex; flex-direction: column; gap: 5px; margin-bottom: 12px; background: #f8fafc; border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px;">
                        <div style="display: flex; align-items: center; justify-content: space-between; font-size: 11.5px; font-weight: 700; color: var(--slate);">
                            <span style="display: flex; align-items: center; gap: 6px;">
                                <i class="fa-solid fa-users" style="color: #ec4899; font-size: 11px;"></i>
                                ${c.total_enrolled > 0 ? `<span>Turnout: <b>${c.total_students}</b> / ${c.total_enrolled} Students</span>` : `<span><b>${c.total_students}</b> Students Participated</span>`}
                            </span>
                            ${c.total_enrolled > 0 ? `
                                <span style="font-size: 9.5px; font-weight: 800; padding: 2px 7px; border-radius: 5px; background: ${c.quorumBg}; color: ${c.quorumColor}; border: 1px solid ${c.quorumBorder};">
                                    ${c.turnoutPct}% • ${c.quorumLabel}
                                </span>
                            ` : `<span style="font-size: 10.5px; font-weight: 600; color: var(--text-muted);">${c.total_responses} responses</span>`}
                        </div>
                        ${c.total_enrolled > 0 ? `
                            <div style="width: 100%; height: 5px; background: #e2e8f0; border-radius: 3px; overflow: hidden;">
                                <div style="width: ${c.turnoutPct}%; height: 100%; background: ${c.turnoutPct >= 70 ? 'linear-gradient(90deg, #10b981, #059669)' : (c.turnoutPct >= 50 ? 'linear-gradient(90deg, #3b82f6, #6366f1)' : '#f59e0b')}; border-radius: 3px; transition: width 0.4s ease;"></div>
                            </div>
                        ` : ''}
                    </div>

                    <button type="button" onclick="viewFeedbackReport('${c.id}', '${c.title.replace(/'/g, "\\'")}', '${assignId}')" 
                        style="width: 100%; padding: 10px; background: linear-gradient(135deg, #ec4899, #8b5cf6); color: white; border: none; border-radius: 9px; font-size: 12.5px; font-weight: 800; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 7px; box-shadow: 0 3px 8px rgba(236,72,153,0.25);">
                        <span>View Analytics Report</span> <i class="fa-solid fa-arrow-right" style="font-size: 11px;"></i>
                    </button>
                </div>
            `).join('');
            if (window.lucide) lucide.createIcons();
        }

        async function viewFeedbackReport(campaignId, campaignTitle, assignId, forceRefresh = false) {
            smartPush('feedback-detail');
            document.getElementById('fb-list-view').style.display = 'none';
            document.getElementById('fb-detail-view').style.display = 'block';
            document.getElementById('fb-detail-title').innerText = campaignTitle;

            window.__currentActiveFbReport = { campaignId, campaignTitle, assignId };
            window.__teacherFbDetailCache = window.__teacherFbDetailCache || {};
            const cacheKey = `${campaignId}_${assignId}`;

            const summaryCard = document.getElementById('fb-executive-summary-card');
            const statsContainer = document.getElementById('fb-detail-stats');
            const commentsSection = document.getElementById('fb-comments-section');
            const commentsContainer = document.getElementById('fb-detail-comments');
            const commentsBadge = document.getElementById('fb-comments-count-badge');

            statsContainer.innerHTML = '<div style="text-align:center; padding: 30px; font-size:12.5px; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Generating appraisal metrics...</div>';
            commentsContainer.innerHTML = '';
            if (summaryCard) summaryCard.style.display = 'none';
            if (commentsSection) commentsSection.style.display = 'none';

            try {
                let respData = (!forceRefresh) ? window.__teacherFbDetailCache[cacheKey] : null;

                if (!respData) {
                    const { data, error: respErr } = await supabaseClient
                        .from('feedback_responses')
                        .select('question_id, response_value, response_boolean, response_option, response_text, student_profile_id, feedback_questions(id, question_text, question_type, order_index)')
                        .eq('campaign_id', campaignId)
                        .eq('teacher_assignment_id', assignId)
                        .limit(5000);

                    if (respErr) throw respErr;
                    respData = data || [];
                    window.__teacherFbDetailCache[cacheKey] = respData;
                }

                // Process in single O(N) memory pass (Zero server load)
                const qMap = {};
                const textResponses = [];
                const respondentStudents = new Set();
                let overallRatingSum = 0;
                let overallRatingCount = 0;

                (respData || []).forEach(row => {
                    if (row.student_profile_id) respondentStudents.add(row.student_profile_id);
                    const q = row.feedback_questions || {};
                    const qId = row.question_id || q.id;
                    if (!qId) return;

                    const qType = (q.question_type || 'RATING').toUpperCase();

                    if (!qMap[qId]) {
                        qMap[qId] = {
                            question_id: qId,
                            question_text: q.question_text || 'Feedback Parameter',
                            question_type: qType,
                            order_index: q.order_index != null ? q.order_index : 999,
                            total_responses: 0,
                            sum_value: 0,
                            sum_true: 0,
                            sum_false: 0,
                            mcq_counts: {},
                            mcq_total: 0
                        };
                    }

                    qMap[qId].total_responses++;

                    if (row.response_value != null && !isNaN(row.response_value)) {
                        const val = Number(row.response_value);
                        qMap[qId].sum_value += val;
                        if (qType === 'RATING') {
                            overallRatingSum += val;
                            overallRatingCount++;
                        }
                    }

                    if (row.response_boolean === true || row.response_option === 'true' || row.response_option === 'Yes' || row.response_option === 'YES') {
                        qMap[qId].sum_true++;
                    } else if (row.response_boolean === false || row.response_option === 'false' || row.response_option === 'No' || row.response_option === 'NO') {
                        qMap[qId].sum_false++;
                    }

                    if (qType === 'MCQ' && row.response_option) {
                        const opt = String(row.response_option).trim();
                        qMap[qId].mcq_counts[opt] = (qMap[qId].mcq_counts[opt] || 0) + 1;
                        qMap[qId].mcq_total++;
                    }

                    if (qType === 'TEXT' && row.response_text && row.response_text.trim() !== '') {
                        textResponses.push(row.response_text.trim());
                    }
                });

                const sortedQuestions = Object.values(qMap).sort((a, b) => (a.order_index - b.order_index));

                // Assignment batch & enrolled turnout calculation
                const asg = (window.__teacherFbAssignmentsCache || []).find(a => a.id === assignId);
                const totalEnrolled = asg ? await getAssignmentEnrolledCount(asg) : 0;
                const distinctStudentCount = respondentStudents.size > 0 ? respondentStudents.size : (sortedQuestions[0]?.total_responses || 0);

                let turnoutPct = 0;
                let quorumLabel = 'Quorum Met ✅';
                let quorumBg = '#f0fdf4';
                let quorumColor = '#15803d';
                let quorumBorder = '#bbf7d0';

                if (totalEnrolled > 0) {
                    turnoutPct = Math.min(100, Math.round((distinctStudentCount / totalEnrolled) * 100));
                    if (turnoutPct >= 70) {
                        quorumLabel = 'Quorum Met ✅';
                        quorumBg = '#f0fdf4';
                        quorumColor = '#15803d';
                        quorumBorder = '#bbf7d0';
                    } else if (turnoutPct >= 50) {
                        quorumLabel = 'Acceptable Turnout ⚡';
                        quorumBg = '#eff6ff';
                        quorumColor = '#1d4ed8';
                        quorumBorder = '#bfdbfe';
                    } else {
                        quorumLabel = 'Low Turnout ⚠️';
                        quorumBg = '#fffbeb';
                        quorumColor = '#b45309';
                        quorumBorder = '#fde68a';
                    }
                }

                const subSubtitle = document.getElementById('fb-detail-subtitle');
                if (subSubtitle && asg) {
                    const subName = asg.subjects?.subject_name || '';
                    const batName = asg.batches?.batch_name || 'All Batches';
                    subSubtitle.innerText = totalEnrolled > 0 
                        ? `${subName} • ${batName} (${distinctStudentCount}/${totalEnrolled} Turnout)` 
                        : `${subName} • ${batName} (${distinctStudentCount} Responses)`;
                }

                // 1. Compute NAAC / NBA Executive Index & Top Strength vs Area of Improvement
                let highestQ = null;
                let lowestQ = null;

                sortedQuestions.forEach(q => {
                    if (q.question_type === 'RATING' && q.total_responses > 0) {
                        const score = q.sum_value / q.total_responses;
                        if (!highestQ || score > (highestQ.sum_value / highestQ.total_responses)) {
                            highestQ = q;
                        }
                        if (!lowestQ || score < (lowestQ.sum_value / lowestQ.total_responses)) {
                            lowestQ = q;
                        }
                    }
                });

                const overallScore = overallRatingCount > 0 ? (overallRatingSum / overallRatingCount).toFixed(2) : '0.00';
                const overallPct = overallRatingCount > 0 ? Math.round((parseFloat(overallScore) / 5) * 100) : 0;

                let gradeLabel = 'Excellent';
                let gradeBg = '#dcfce7';
                let gradeColor = '#15803d';

                if (parseFloat(overallScore) >= 4.5) {
                    gradeLabel = '🌟 Exemplary (Grade A++)';
                    gradeBg = '#dcfce7';
                    gradeColor = '#15803d';
                } else if (parseFloat(overallScore) >= 3.8) {
                    gradeLabel = '👍 Very Good (Grade A)';
                    gradeBg = '#dbeafe';
                    gradeColor = '#1d4ed8';
                } else if (parseFloat(overallScore) >= 3.0) {
                    gradeLabel = '⚡ Good (Grade B)';
                    gradeBg = '#fef3c7';
                    gradeColor = '#b45309';
                } else if (overallRatingCount > 0) {
                    gradeLabel = '⚠️ Needs Improvement';
                    gradeBg = '#fee2e2';
                    gradeColor = '#b91c1c';
                }

                if (summaryCard && overallRatingCount > 0) {
                    summaryCard.style.display = 'block';
                    summaryCard.style.boxSizing = 'border-box';
                    summaryCard.style.overflow = 'hidden';
                    summaryCard.style.width = '100%';

                    const highestScoreVal = highestQ ? (highestQ.sum_value / highestQ.total_responses) : 0;
                    const lowestScoreVal = lowestQ ? (lowestQ.sum_value / lowestQ.total_responses) : 0;
                    const hasDistinctFocusArea = lowestQ && highestQ && lowestQ.question_id !== highestQ.question_id && lowestScoreVal < highestScoreVal;

                    summaryCard.innerHTML = `
                        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; width: 100%; box-sizing: border-box;">
                            <span style="font-size: 10px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">NAAC / NBA Accreditation Summary</span>
                            <span style="font-size: 10.5px; font-weight: 800; padding: 2px 7px; border-radius: 5px; background: ${gradeBg}; color: ${gradeColor}; white-space: nowrap; flex-shrink: 0;">${gradeLabel}</span>
                        </div>
                        <div style="display: flex; align-items: baseline; gap: 8px; margin-bottom: 8px; width: 100%; box-sizing: border-box;">
                            <h2 style="margin: 0; font-size: 26px; font-weight: 900; color: var(--slate); line-height: 1;">${overallScore} <span style="font-size: 14px; font-weight: 700; color: var(--text-muted);">/ 5.0</span></h2>
                            <span style="font-size: 12px; font-weight: 800; color: ${gradeColor};">${overallPct}% Satisfaction Index</span>
                        </div>
                        <div style="height: 6px; background: #f1f5f9; border-radius: 3px; overflow: hidden; margin-bottom: 10px; width: 100%; box-sizing: border-box;">
                            <div style="height: 100%; width: ${overallPct}%; background: linear-gradient(90deg, #ec4899, #8b5cf6); border-radius: 3px; transition: width 0.4s ease;"></div>
                        </div>

                        <!-- Turnout & Quorum Compliance Banner -->
                        <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 7px 10px; background: #f8fafc; border: 1px solid var(--border); border-radius: 8px; margin-bottom: 10px; font-size: 11px; width: 100%; box-sizing: border-box;">
                            <span style="color: var(--slate); font-weight: 750; display: flex; align-items: center; gap: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                <i class="fa-solid fa-users" style="color: #ec4899; font-size: 11px;"></i>
                                ${totalEnrolled > 0 ? `Turnout: <b>${distinctStudentCount}</b> / ${totalEnrolled} Students (${turnoutPct}%)` : `Participation: <b>${distinctStudentCount}</b> Students`}
                            </span>
                            ${totalEnrolled > 0 ? `
                                <span style="font-size: 9.5px; font-weight: 800; padding: 2px 7px; border-radius: 4px; background: ${quorumBg}; color: ${quorumColor}; border: 1px solid ${quorumBorder}; white-space: nowrap; flex-shrink: 0;">
                                    ${quorumLabel}
                                </span>
                            ` : ''}
                        </div>

                        ${highestQ ? `
                            <div style="display: grid; grid-template-columns: ${hasDistinctFocusArea ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)'}; gap: 8px; padding-top: 10px; border-top: 1px dashed var(--border); width: 100%; box-sizing: border-box;">
                                <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 8px 10px; min-width: 0; max-width: 100%; overflow: hidden; box-sizing: border-box;">
                                    <span style="display: block; font-size: 9.5px; font-weight: 800; color: #166534; text-transform: uppercase; margin-bottom: 2px;">${hasDistinctFocusArea ? 'Top Strength 🏆' : 'Key Parameter 🏆'}</span>
                                    <div style="font-size: 11px; font-weight: 800; color: #14532d; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%; margin-top: 2px;" title="${highestQ.question_text}">
                                        ${highestQ.question_text}
                                    </div>
                                    <span style="display: block; font-size: 10.5px; font-weight: 800; color: #15803d; margin-top: 3px;">${highestScoreVal.toFixed(1)} / 5.0</span>
                                </div>
                                ${hasDistinctFocusArea ? `
                                    <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 8px 10px; min-width: 0; max-width: 100%; overflow: hidden; box-sizing: border-box;">
                                        <span style="display: block; font-size: 9.5px; font-weight: 800; color: #b45309; text-transform: uppercase; margin-bottom: 2px;">Focus Area 💡</span>
                                        <div style="font-size: 11px; font-weight: 800; color: #78350f; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%; margin-top: 2px;" title="${lowestQ.question_text}">
                                            ${lowestQ.question_text}
                                        </div>
                                        <span style="display: block; font-size: 10.5px; font-weight: 800; color: #d97706; margin-top: 3px;">${lowestScoreVal.toFixed(1)} / 5.0</span>
                                    </div>
                                ` : ''}
                            </div>
                        ` : ''}
                    `;
                }

                // 2. Render Questions with Golden Stars and Visual Indicators
                let statsHtml = '';
                sortedQuestions.forEach((q, idx) => {
                    const qNum = idx + 1;
                    statsHtml += `
                        <div style="background: #ffffff; border: 1.5px solid var(--border); border-radius: 12px; padding: 12px 14px; margin-bottom: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
                            <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; margin-bottom: 8px;">
                                <h4 style="font-size: 12.5px; color: var(--slate); margin: 0; font-weight: 800; line-height: 1.4; flex: 1;">
                                    <span style="color: #ec4899; font-weight: 900;">Q${qNum}.</span> ${q.question_text}
                                </h4>
                                <span style="font-size: 10px; font-weight: 700; color: var(--text-muted); white-space: nowrap;">${q.total_responses} responses</span>
                            </div>
                    `;

                    if (q.question_type === 'RATING') {
                        const avg = q.total_responses > 0 ? (q.sum_value / q.total_responses).toFixed(1) : '0.0';
                        const pct = Math.min(100, Math.max(0, (parseFloat(avg) / 5) * 100));
                        const starsCount = Math.round(parseFloat(avg));
                        
                        // Golden star glyphs
                        let starsGlyphs = '';
                        for (let s = 1; s <= 5; s++) {
                            starsGlyphs += s <= starsCount ? '★' : '☆';
                        }

                        const isLowScore = parseFloat(avg) < 3.0;

                        statsHtml += `
                            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
                                <span style="color: #f59e0b; font-size: 14px; letter-spacing: 2px;">${starsGlyphs}</span>
                                <div style="display: flex; align-items: center; gap: 6px;">
                                    ${isLowScore ? `<span style="font-size: 9.5px; font-weight: 800; background: #fee2e2; color: #b91c1c; padding: 1px 6px; border-radius: 4px;">Low Score</span>` : ''}
                                    <span style="font-size: 12.5px; font-weight: 800; color: ${isLowScore ? '#b91c1c' : '#1e293b'};">${avg} <span style="font-size: 10.5px; font-weight: 600; color: var(--text-muted);">/ 5.0</span></span>
                                </div>
                            </div>
                            <div style="width: 100%; height: 6px; background: #f1f5f9; border-radius: 3px; overflow: hidden;">
                                <div style="width: ${pct}%; height: 100%; background: ${isLowScore ? '#ef4444' : 'linear-gradient(90deg, #ec4899, #8b5cf6)'}; border-radius: 3px; transition: width 0.3s ease;"></div>
                            </div>
                        `;
                    } else if (q.question_type === 'PROGRESS') {
                        const avg = q.total_responses > 0 ? Math.round(q.sum_value / q.total_responses) : 0;
                        statsHtml += `
                            <div style="display: flex; justify-content: space-between; font-size: 11.5px; font-weight: 800; color: #3b82f6; margin-bottom: 4px;">
                                <span>Completion Metric</span>
                                <span>${avg}%</span>
                            </div>
                            <div style="width: 100%; height: 6px; background: #f1f5f9; border-radius: 3px; overflow: hidden;">
                                <div style="width: ${avg}%; height: 100%; background: #3b82f6; border-radius: 3px;"></div>
                            </div>
                        `;
                    } else if (q.question_type === 'YES_NO') {
                        const t = q.sum_true;
                        const f = q.sum_false;
                        const total = t + f;
                        const tPct = total > 0 ? Math.round((t / total) * 100) : 0;
                        const fPct = total > 0 ? Math.round((f / total) * 100) : 0;
                        statsHtml += `
                            <div style="display: flex; gap: 8px; margin-top: 6px;">
                                <div style="flex: 1; background: #f0fdf4; border: 1px solid #bbf7d0; color: #166534; padding: 6px; border-radius: 7px; text-align: center; font-weight: 800; font-size: 11px;">Yes: ${tPct}% (${t})</div>
                                <div style="flex: 1; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 6px; border-radius: 7px; text-align: center; font-weight: 800; font-size: 11px;">No: ${fPct}% (${f})</div>
                            </div>
                        `;
                    } else if (q.question_type === 'MCQ') {
                        if (q.mcq_total === 0) {
                            statsHtml += `<span style="font-size: 11px; color: var(--text-muted);">No responses recorded.</span>`;
                        } else {
                            statsHtml += `<div style="display: flex; flex-direction: column; gap: 6px; margin-top: 6px;">`;
                            Object.entries(q.mcq_counts).forEach(([opt, count]) => {
                                const pct = Math.round((count / q.mcq_total) * 100);
                                statsHtml += `
                                    <div>
                                        <div style="display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; color: var(--slate); margin-bottom: 2px;">
                                            <span>${opt}</span>
                                            <span>${count} (${pct}%)</span>
                                        </div>
                                        <div style="width: 100%; height: 6px; background: #f1f5f9; border-radius: 3px; overflow: hidden;">
                                            <div style="width: ${pct}%; height: 100%; background: linear-gradient(90deg, #ec4899, #8b5cf6); border-radius: 3px;"></div>
                                        </div>
                                    </div>
                                `;
                            });
                            statsHtml += `</div>`;
                        }
                    }

                    statsHtml += `</div>`;
                });

                statsContainer.innerHTML = statsHtml || '<div class="empty-state">No feedback metrics recorded.</div>';

                // 3. Render Student Qualitative Comments (Anonymous cards)
                if (textResponses.length > 0) {
                    if (commentsSection) commentsSection.style.display = 'block';
                    if (commentsBadge) commentsBadge.innerText = `${textResponses.length} Comment${textResponses.length === 1 ? '' : 's'}`;
                    
                    commentsContainer.innerHTML = textResponses.map(cmt => `
                        <div style="background: white; border: 1px solid var(--border); border-left: 3.5px solid #ec4899; border-radius: 9px; padding: 10px 12px; font-size: 12px; color: var(--slate); line-height: 1.5; font-weight: 600; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
                            "${cmt.replace(/"/g, '&quot;')}"
                        </div>
                    `).join('');
                }

            } catch (err) {
                console.error("Error loading feedback details:", err);
                statsContainer.innerHTML = '<div style="color:var(--danger); padding: 20px; text-align:center; font-size:12px;">Error loading report details.</div>';
            }
        }

        function refreshCurrentFeedbackReport() {
            if (window.__currentActiveFbReport) {
                const { campaignId, campaignTitle, assignId } = window.__currentActiveFbReport;
                viewFeedbackReport(campaignId, campaignTitle, assignId, true);
            }
        }

        function togglePasswordVisibility(inputId, iconElement) {
            const input = document.getElementById(inputId);
            if (input.type === 'password') {
                input.type = 'text';
                iconElement.classList.remove('fa-eye');
                iconElement.classList.add('fa-eye-slash');
            } else {
                input.type = 'password';
                iconElement.classList.remove('fa-eye-slash');
                iconElement.classList.add('fa-eye');
            }
        }
        // =========================================================
        // CONNECTOR / CONTACTS HUB (Zero-Egress Caching, High Performance)
        // =========================================================
        window._cachedContactsRoster = window._cachedContactsRoster || {};
        window._contactsMode = window._contactsMode || 'parent';
        window._currentContactsBatchFilter = 'ALL';
        window._currentConnectorTab = 'students';

        function openConnectorHub() {
            closeAllHubs();
            smartPush('connector-hub');
            document.getElementById('dashboard-screen').style.display = 'none';
            document.getElementById('bottom-nav').style.display = 'none';
            document.getElementById('connector-hub').style.display = 'block';

            // Populate subject picker grid
            loadAssignments();

            // Set default tab to students
            switchConnectorTab('students');

            const currentAssignId = document.getElementById('connector-subject')?.value;
            const rosterSection = document.getElementById('connector-roster-section');
            if (currentAssignId) {
                if (rosterSection) rosterSection.style.display = 'block';
                loadConnectorRoster(currentAssignId);
            } else {
                // First time: Show ONLY "Select Subject" trigger card. Do not show anything else until selected!
                if (rosterSection) rosterSection.style.display = 'none';
            }

            if (window.lucide) window.lucide.createIcons();
        }

        function switchConnectorTab(tabName) {
            window._currentConnectorTab = tabName;
            const btnStudents = document.getElementById('conn-tab-btn-students');
            const btnFaculty = document.getElementById('conn-tab-btn-faculty');
            const viewStudents = document.getElementById('conn-view-students');
            const viewFaculty = document.getElementById('conn-view-faculty');

            if (tabName === 'students') {
                if (viewStudents) viewStudents.style.display = 'block';
                if (viewFaculty) viewFaculty.style.display = 'none';

                if (btnStudents) {
                    btnStudents.classList.add('active');
                    btnStudents.style.background = '#4f46e5';
                    btnStudents.style.borderColor = '#4f46e5';
                    btnStudents.style.color = '#ffffff';
                }
                if (btnFaculty) {
                    btnFaculty.classList.remove('active');
                    btnFaculty.style.background = '#ffffff';
                    btnFaculty.style.borderColor = '#ececec';
                    btnFaculty.style.color = '#1a1a1a';
                }

                const assignId = document.getElementById('connector-subject')?.value;
                const rosterSection = document.getElementById('connector-roster-section');
                if (assignId) {
                    if (rosterSection) rosterSection.style.display = 'block';
                    if (!window._cachedContactsRoster || !window._cachedContactsRoster[assignId]) {
                        loadConnectorRoster(assignId);
                    }
                } else {
                    if (rosterSection) rosterSection.style.display = 'none';
                }
            } else {
                if (viewStudents) viewStudents.style.display = 'none';
                if (viewFaculty) viewFaculty.style.display = 'block';

                if (btnFaculty) {
                    btnFaculty.classList.add('active');
                    btnFaculty.style.background = '#4f46e5';
                    btnFaculty.style.borderColor = '#4f46e5';
                    btnFaculty.style.color = '#ffffff';
                }
                if (btnStudents) {
                    btnStudents.classList.remove('active');
                    btnStudents.style.background = '#ffffff';
                    btnStudents.style.borderColor = '#ececec';
                    btnStudents.style.color = '#1a1a1a';
                }
            }
            if (window.lucide) window.lucide.createIcons();
        }

        async function loadConnectorRoster(assignmentId, forceRefresh = false) {
            if (!assignmentId) return;
            const rosterSection = document.getElementById('connector-roster-section');
            if (rosterSection) rosterSection.style.display = 'block';

            const resultsContainer = document.getElementById('connector-results');
            if (!resultsContainer) return;

            // 1. Check in-memory cache first (0 network calls, 0 latency, 0 CPU waste)
            if (!forceRefresh && window._cachedContactsRoster[assignmentId]) {
                populateBatchChips(window._cachedContactsRoster[assignmentId]);
                filterContactsRoster();
                return;
            }

            // Show lightweight skeleton
            resultsContainer.innerHTML = `
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    ${[1,2,3,4].map(() => `
                        <div style="height: 52px; background: #ffffff; border: 1.5px solid #ececec; border-radius: 12px; display: flex; align-items: center; padding: 8px 12px; gap: 10px;">
                            <div style="width: 32px; height: 32px; border-radius: 8px; background: #f1f5f9;"></div>
                            <div style="flex: 1; display: flex; flex-direction: column; gap: 4px;">
                                <div style="width: 120px; height: 12px; background: #f1f5f9; border-radius: 4px;"></div>
                                <div style="width: 70px; height: 10px; background: #f8fafc; border-radius: 4px;"></div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;

            try {
                const { data: assignment, error: assignErr } = await supabaseClient
                    .from('teacher_assignments')
                    .select('batch_id, class_id, institute_id, academic_year_id')
                    .eq('id', assignmentId)
                    .maybeSingle();

                if (assignErr) throw assignErr;
                if (!assignment) throw new Error("Assignment not found");

                // Single RPC call to fetch full class roster
                const { data: matched, error: stdErr } = await supabaseClient.rpc('search_class_students', {
                    p_class_id: assignment.class_id,
                    p_academic_year_id: assignment.academic_year_id,
                    p_batch_id: assignment.batch_id || null,
                    p_search_query: ''
                });

                if (stdErr) throw stdErr;

                // Sort students numerically by roll number
                const students = (matched || []).sort((a, b) => {
                    const ra = parseInt(a.roll_no, 10);
                    const rb = parseInt(b.roll_no, 10);
                    if (!isNaN(ra) && !isNaN(rb)) return ra - rb;
                    return String(a.roll_no || '').localeCompare(String(b.roll_no || ''), undefined, { numeric: true });
                });

                // Cache in memory for 0-egress subsequent operations
                window._cachedContactsRoster[assignmentId] = students;

                // Populate dynamic batch chips
                populateBatchChips(students);

                // Render students
                filterContactsRoster();

            } catch (err) {
                console.error('loadConnectorRoster error:', err);
                resultsContainer.innerHTML = `
                    <div style="text-align: center; padding: 30px 16px; color: #ef4444; font-size: 13px; font-weight: 700;">
                        Failed to load students. <button onclick="loadConnectorRoster('${assignmentId}', true)" style="border: none; background: #fee2e2; color: #b91c1c; padding: 4px 10px; border-radius: 6px; font-weight: 700; cursor: pointer; margin-left: 6px;">Retry</button>
                    </div>
                `;
            }
        }

        function populateBatchChips(students) {
            const batchContainer = document.getElementById('connector-batch-chips');
            if (!batchContainer) return;

            const batchSet = new Set();
            (students || []).forEach(s => {
                if (s.batch_name) batchSet.add(s.batch_name);
            });

            if (batchSet.size > 0) {
                window._currentContactsBatchFilter = 'ALL';
                const batches = ['ALL', ...Array.from(batchSet).sort()];
                batchContainer.style.display = 'flex';
                batchContainer.innerHTML = batches.map(b => {
                    const isActive = (b === 'ALL');
                    const label = (b === 'ALL') ? 'All Batches' : b;
                    return `
                        <button class="chip ${isActive ? 'active' : ''}" onclick="filterContactsBatch('${b}')" id="conn-batch-${b.replace(/\s+/g, '-')}" style="height: 28px; padding: 0 10px; font-size: 11px; font-weight: 700; ${isActive ? 'background: #4f46e5; border-color: #4f46e5; color: #ffffff;' : 'background: #ffffff; border-color: #ececec; color: #1a1a1a;'}">
                            ${label}
                        </button>
                    `;
                }).join('');
            } else {
                batchContainer.style.display = 'none';
                batchContainer.innerHTML = '';
            }
        }

        function filterContactsBatch(batchName) {
            window._currentContactsBatchFilter = batchName;
            const container = document.getElementById('connector-batch-chips');
            if (container) {
                const buttons = container.querySelectorAll('.chip');
                buttons.forEach(btn => {
                    btn.classList.remove('active');
                    btn.style.background = '#ffffff';
                    btn.style.borderColor = '#ececec';
                    btn.style.color = '#1a1a1a';
                });
                const activeBtn = document.getElementById(`conn-batch-${batchName.replace(/\s+/g, '-')}`);
                if (activeBtn) {
                    activeBtn.classList.add('active');
                    activeBtn.style.background = '#4f46e5';
                    activeBtn.style.borderColor = '#4f46e5';
                    activeBtn.style.color = '#ffffff';
                }
            }
            filterContactsRoster();
        }

        function setContactsMode(mode) {
            window._contactsMode = mode;
            const btnP = document.getElementById('conn-mode-parent');
            const btnS = document.getElementById('conn-mode-student');

            if (mode === 'parent') {
                if (btnP) {
                    btnP.style.background = '#4f46e5';
                    btnP.style.color = '#ffffff';
                    btnP.style.boxShadow = '0 1px 3px rgba(79,70,229,0.2)';
                }
                if (btnS) {
                    btnS.style.background = 'transparent';
                    btnS.style.color = '#64748b';
                    btnS.style.boxShadow = 'none';
                }
            } else {
                if (btnS) {
                    btnS.style.background = '#4f46e5';
                    btnS.style.color = '#ffffff';
                    btnS.style.boxShadow = '0 1px 3px rgba(79,70,229,0.2)';
                }
                if (btnP) {
                    btnP.style.background = 'transparent';
                    btnP.style.color = '#64748b';
                    btnP.style.boxShadow = 'none';
                }
            }
            filterContactsRoster();
        }

        window._contactsCurrentPage = 1;
        window._contactsPageSize = 15;

        function filterContactsRoster(resetPage = true) {
            if (resetPage) window._contactsCurrentPage = 1;
            const assignmentId = document.getElementById('connector-subject')?.value;
            const allStudents = (window._cachedContactsRoster && window._cachedContactsRoster[assignmentId]) || [];
            const query = (document.getElementById('connector-search')?.value || '').trim().toLowerCase();
            const clearBtn = document.getElementById('connector-search-clear');
            if (clearBtn) clearBtn.style.display = query ? 'grid' : 'none';

            const activeBatch = window._currentContactsBatchFilter || 'ALL';

            const filtered = allStudents.filter(s => {
                if (activeBatch !== 'ALL' && s.batch_name && s.batch_name !== activeBatch) {
                    return false;
                }
                if (!query) return true;
                const name = (s.full_name || '').toLowerCase();
                const roll = String(s.roll_no || '').toLowerCase();
                const sPhone = String(s.student_phone || '');
                const pPhone = String(s.parent_phone || s.father_phone || '');
                return name.includes(query) || roll.includes(query) || sPhone.includes(query) || pPhone.includes(query);
            });

            renderContactsList(filtered);
        }

        function changeContactsPage(deltaOrPage) {
            const assignmentId = document.getElementById('connector-subject')?.value;
            const allStudents = (window._cachedContactsRoster && window._cachedContactsRoster[assignmentId]) || [];
            const totalPages = Math.ceil(allStudents.length / (window._contactsPageSize || 15)) || 1;
            if (deltaOrPage === 'prev') {
                window._contactsCurrentPage = Math.max(1, (window._contactsCurrentPage || 1) - 1);
            } else if (deltaOrPage === 'next') {
                window._contactsCurrentPage = Math.min(totalPages, (window._contactsCurrentPage || 1) + 1);
            } else if (typeof deltaOrPage === 'number') {
                window._contactsCurrentPage = Math.max(1, Math.min(deltaOrPage, totalPages));
            }
            filterContactsRoster(false);
            const container = document.getElementById('connector-results');
            if (container) container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        function clearContactsSearch() {
            const input = document.getElementById('connector-search');
            if (input) input.value = '';
            const clearBtn = document.getElementById('connector-search-clear');
            if (clearBtn) clearBtn.style.display = 'none';
            filterContactsRoster();
        }

        function renderContactsList(students) {
            const container = document.getElementById('connector-results');
            const countBadge = document.getElementById('connector-count-badge');
            if (!container) return;

            const totalItems = students.length;
            if (countBadge) countBadge.textContent = String(totalItems);

            if (totalItems === 0) {
                container.innerHTML = `
                    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px 16px; text-align: center; background: #ffffff; border-radius: 14px; border: 1.5px dashed #e2e8f0;">
                        <div style="width: 42px; height: 42px; border-radius: 12px; background: #f8fafc; display: grid; place-items: center; margin-bottom: 8px; color: #94a3b8;">
                            <i data-lucide="user-x" size="20"></i>
                        </div>
                        <h4 style="margin: 0 0 4px 0; font-size: 13.5px; font-weight: 800; color: #1e293b;">No Students Found</h4>
                        <p style="margin: 0; font-size: 11.5px; font-weight: 600; color: #64748b;">Try adjusting your search query or batch filter.</p>
                    </div>
                `;
                if (window.lucide) window.lucide.createIcons();
                return;
            }

            const pageSize = window._contactsPageSize || 15;
            const isAllMode = (pageSize >= 9000);
            const totalPages = isAllMode ? 1 : (Math.ceil(totalItems / pageSize) || 1);
            let currentPage = window._contactsCurrentPage || 1;
            currentPage = Math.max(1, Math.min(currentPage, totalPages));
            window._contactsCurrentPage = currentPage;

            const startIdx = isAllMode ? 0 : (currentPage - 1) * pageSize;
            const endIdx = isAllMode ? totalItems : Math.min(startIdx + pageSize, totalItems);
            const pageStudents = isAllMode ? students : students.slice(startIdx, endIdx);

            const mode = window._contactsMode || 'parent';
            const modeLabel = (mode === 'parent') ? 'Parent' : 'Student';

            let html = '<div style="display: flex; flex-direction: column; gap: 8px;">';
            pageStudents.forEach(s => {
                const name = s.full_name || 'Unknown Student';
                const roll = s.roll_no ? String(s.roll_no) : '--';
                
                let rawPhone = (mode === 'parent') ? (s.parent_phone || s.father_phone || '') : (s.student_phone || '');
                let fallbackPhone = (mode === 'parent') ? (s.student_phone || '') : (s.parent_phone || s.father_phone || '');
                let phone = rawPhone || fallbackPhone || '';
                let isFallback = (!rawPhone && !!fallbackPhone);

                const cleanPhone = phone ? phone.replace(/\D/g, '') : '';
                const displayPhone = phone || 'Not listed';

                html += `
                    <div style="display: flex; align-items: center; justify-content: space-between; background: #ffffff; border: 1.5px solid #ececec; border-radius: 12px; padding: 9px 12px; box-shadow: 0 2px 6px rgba(60,50,0,.03); gap: 10px;">
                        <!-- Left: Roll No badge & Student Information -->
                        <div style="display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1;">
                            <div style="min-width: 32px; height: 32px; border-radius: 8px; background: #eef2ff; border: 1px solid #c7d2fe; display: grid; place-items: center; font-size: 12px; font-weight: 800; color: #4338ca; flex-shrink: 0;">
                                ${roll}
                            </div>
                            <div style="min-width: 0; flex: 1;">
                                <div style="font-size: 13.5px; font-weight: 800; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    ${name}
                                </div>
                                <div style="font-size: 11px; font-weight: 600; color: #64748b; display: flex; align-items: center; gap: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px;">
                                    <span style="color: ${mode === 'parent' ? '#ea580c' : '#4f46e5'}; font-size: 10px; text-transform: uppercase; font-weight: 750;">${isFallback ? (mode === 'parent' ? 'Student' : 'Parent') : modeLabel}:</span>
                                    <span style="font-weight: 700; color: ${cleanPhone ? '#0f172a' : '#94a3b8'};">${displayPhone}</span>
                                </div>
                            </div>
                        </div>

                        <!-- Right: Action Buttons (Call, WhatsApp ONLY) -->
                        <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
                            ${cleanPhone ? `
                                <a href="tel:${cleanPhone}" title="Call" style="width: 32px; height: 32px; border-radius: 9px; background: #f0fdf4; border: 1px solid #bbf7d0; display: grid; place-items: center; color: #16a34a; text-decoration: none; transition: transform 0.1s;">
                                    <i data-lucide="phone" size="14"></i>
                                </a>
                                <a href="https://wa.me/91${cleanPhone}" target="_blank" title="WhatsApp" style="width: 32px; height: 32px; border-radius: 9px; background: #25D366; border: none; display: grid; place-items: center; color: white; text-decoration: none; box-shadow: 0 2px 6px rgba(37,211,102,0.25); transition: transform 0.1s;">
                                    <i class="fab fa-whatsapp" style="font-size: 15px;"></i>
                                </a>
                            ` : `
                                <span style="font-size: 10.5px; font-weight: 700; color: #94a3b8; background: #f1f5f9; padding: 4px 8px; border-radius: 6px;">Unlisted</span>
                            `}
                        </div>
                    </div>
                `;
            });
            html += '</div>';

            // Pagination Controls Bar (Showing at the bottom whenever totalItems > 15 or in all mode)
            if (totalItems > 15 || isAllMode) {
                html += `
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 10px; background: #ffffff; border-radius: 12px; border: 1.5px solid #ececec; box-shadow: 0 2px 6px rgba(60,50,0,.03); padding: 8px 12px;">
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <span style="font-size: 12px; font-weight: 800; color: #1e293b; background: #f8fafc; border: 1px solid #e2e8f0; padding: 3px 8px; border-radius: 7px; letter-spacing: 0.3px;">
                                ${startIdx + 1}-${endIdx}/${totalItems}
                            </span>
                            <button type="button" onclick="toggleContactsViewAll()" style="border: 1px solid ${isAllMode ? '#4f46e5' : '#e2e8f0'}; background: ${isAllMode ? '#4f46e5' : '#ffffff'}; color: ${isAllMode ? '#ffffff' : '#4338ca'}; font-size: 11px; font-weight: 800; padding: 3px 9px; border-radius: 7px; cursor: pointer; transition: all 0.15s;">
                                All
                            </button>
                        </div>
                        ${!isAllMode && totalPages > 1 ? `
                            <div style="display: flex; align-items: center; gap: 4px;">
                                <button type="button" onclick="changeContactsPage('prev')" ${currentPage <= 1 ? 'disabled style="opacity:0.4; cursor:not-allowed;"' : 'style="cursor:pointer;"'} class="chip" style="width: 32px; height: 32px; border-radius: 8px; border: 1.5px solid #ececec; background: ${currentPage <= 1 ? '#f8fafc' : '#ffffff'}; color: ${currentPage <= 1 ? '#cbd5e1' : '#1e293b'}; display: grid; place-items: center; padding: 0; box-shadow: ${currentPage <= 1 ? 'none' : '0 2px 4px rgba(60,50,0,.04)'};" title="Previous Page">
                                    <i data-lucide="chevron-left" size="15"></i>
                                </button>
                                <span style="font-size: 11px; font-weight: 800; color: #4338ca; background: #eef2ff; border: 1px solid #c7d2fe; padding: 4px 9px; border-radius: 8px; white-space: nowrap;">
                                    ${currentPage} / ${totalPages}
                                </span>
                                <button type="button" onclick="changeContactsPage('next')" ${currentPage >= totalPages ? 'disabled style="opacity:0.4; cursor:not-allowed;"' : 'style="cursor:pointer;"'} class="chip" style="width: 32px; height: 32px; border-radius: 8px; border: 1.5px solid #ececec; background: ${currentPage >= totalPages ? '#f8fafc' : '#ffffff'}; color: ${currentPage >= totalPages ? '#cbd5e1' : '#1e293b'}; display: grid; place-items: center; padding: 0; box-shadow: ${currentPage >= totalPages ? 'none' : '0 2px 4px rgba(60,50,0,.04)'};" title="Next Page">
                                    <i data-lucide="chevron-right" size="15"></i>
                                </button>
                            </div>
                        ` : ''}
                    </div>
                `;
            }

            container.innerHTML = html;
            if (window.lucide) window.lucide.createIcons();
        }

        function toggleContactsViewAll() {
            if ((window._contactsPageSize || 15) >= 9000) {
                window._contactsPageSize = 15;
                window._contactsCurrentPage = 1;
            } else {
                window._contactsPageSize = 9999;
                window._contactsCurrentPage = 1;
            }
            filterContactsRoster(false);
        }

        function changeContactsPage(deltaOrPage) {
            const assignmentId = document.getElementById('connector-subject')?.value;
            const allStudents = (window._cachedContactsRoster && window._cachedContactsRoster[assignmentId]) || [];
            const pageSize = window._contactsPageSize || 15;
            const totalPages = Math.ceil(allStudents.length / pageSize) || 1;

            if (deltaOrPage === 'prev') {
                window._contactsCurrentPage = Math.max(1, (window._contactsCurrentPage || 1) - 1);
            } else if (deltaOrPage === 'next') {
                window._contactsCurrentPage = Math.min(totalPages, (window._contactsCurrentPage || 1) + 1);
            } else if (typeof deltaOrPage === 'number') {
                window._contactsCurrentPage = Math.max(1, Math.min(deltaOrPage, totalPages));
            }

            filterContactsRoster(false);

            const trigger = document.getElementById('connector-assignment-trigger');
            if (trigger) trigger.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        window.toggleContactsViewAll = toggleContactsViewAll;
        window.changeContactsPage = changeContactsPage;

        function refreshContactsDirectory() {
            const assignId = document.getElementById('connector-subject')?.value;
            if (assignId) {
                loadConnectorRoster(assignId, true);
                if (typeof showToast === 'function') showToast('Contacts refreshed', 'info');
            }
        }

        window.openConnectorHub = openConnectorHub;
        window.switchConnectorTab = switchConnectorTab;
        window.loadConnectorRoster = loadConnectorRoster;
        window.setContactsMode = setContactsMode;
        window.filterContactsBatch = filterContactsBatch;
        window.filterContactsRoster = filterContactsRoster;
        window.clearContactsSearch = clearContactsSearch;
        window.changeContactsPage = changeContactsPage;
        window.refreshContactsDirectory = refreshContactsDirectory;

// ==========================================
        // MODERNIZED REPORT STUDENT (COMPLAINT HUB)
        // ==========================================
        window._cachedComplaintStudents = window._cachedComplaintStudents || {};
        window._cachedMyComplaints = null;
        window._complaintHistoryFilter = 'ALL';
        window._complaintPageSize = 15;
        window._complaintCurrentPage = 1;

        function openComplaintHub() {
            closeAllHubs();
            smartPush('complaint-hub');
            const dash = document.getElementById('dashboard-screen');
            const nav = document.getElementById('bottom-nav');
            const hub = document.getElementById('complaint-hub');
            if (dash) dash.style.display = 'none';
            if (nav) nav.style.display = 'none';
            if (hub) hub.style.display = 'block';
            
            // Default to Create tab
            switchComplaintTab('create');
            loadAssignments();
            
            const selectedSubjectId = document.getElementById('complaint-subject')?.value;
            if (selectedSubjectId) {
                loadComplaintRoster(selectedSubjectId);
            } else {
                const guard = document.getElementById('comp-roster-guard');
                const rosterSec = document.getElementById('comp-roster-section');
                if (guard) guard.style.display = 'flex';
                if (rosterSec) rosterSec.style.display = 'none';
            }
            
            // Prefetch complaints in background for instant 0ms tab switching
            loadMyComplaints();
            if (window.lucide) window.lucide.createIcons();
        }

        function switchComplaintTab(tab) {
            const createBtn = document.getElementById('btn-comp-create');
            const viewBtn = document.getElementById('btn-comp-view');
            const createSec = document.getElementById('complaint-sec-create');
            const viewSec = document.getElementById('complaint-sec-view');

            if (tab === 'create') {
                if (createBtn) { createBtn.classList.add('on'); createBtn.setAttribute('aria-selected', 'true'); }
                if (viewBtn) { viewBtn.classList.remove('on'); viewBtn.setAttribute('aria-selected', 'false'); }
                if (createSec) createSec.style.display = 'block';
                if (viewSec) viewSec.style.display = 'none';
            } else {
                if (createBtn) { createBtn.classList.remove('on'); createBtn.setAttribute('aria-selected', 'false'); }
                if (viewBtn) { viewBtn.classList.add('on'); viewBtn.setAttribute('aria-selected', 'true'); }
                if (createSec) createSec.style.display = 'none';
                if (viewSec) viewSec.style.display = 'block';
                renderMyComplaints();
            }
            if (window.lucide) window.lucide.createIcons();
        }

        async function loadComplaintRoster(assignmentId, forceRefresh = false) {
            const guard = document.getElementById('comp-roster-guard');
            const rosterSec = document.getElementById('comp-roster-section');
            const resDiv = document.getElementById('complaint-results');
            const searchInput = document.getElementById('complaint-search');
            const badge = document.getElementById('comp-selected-badge');
            
            if (guard) guard.style.display = 'none';
            if (rosterSec) rosterSec.style.display = 'block';
            if (searchInput) searchInput.value = '';
            window._complaintCurrentPage = 1;

            const assignment = window.teacherAssignments?.find(a => a.id === assignmentId);
            if (badge && assignment) {
                const cls = assignment.classes?.class_name || 'Class';
                badge.innerText = cls;
                badge.style.display = 'inline-block';
            }

            // Check in-memory cache
            if (!forceRefresh && window._cachedComplaintStudents[assignmentId]) {
                renderComplaintStudentList();
                return;
            }

            if (resDiv) {
                resDiv.innerHTML = `
                    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px 20px; text-align: center;">
                        <i data-lucide="loader" class="fa-spin" style="color: var(--primary); margin-bottom: 12px;" size="28"></i>
                        <span style="font-size: 13px; font-weight: 700; color: var(--text-muted);">Loading class students...</span>
                    </div>
                `;
                if (window.lucide) window.lucide.createIcons();
            }

            if (!assignment) {
                if (resDiv) resDiv.innerHTML = '<div style="text-align:center; padding: 20px; color: var(--text-muted);">Please select a valid subject.</div>';
                return;
            }

            try {
                const { data, error } = await supabaseClient.rpc('search_class_students', {
                    p_class_id: assignment.class_id,
                    p_academic_year_id: assignment.academic_year_id,
                    p_batch_id: assignment.batch_id || null,
                    p_search_query: ''
                });

                if (error) throw error;

                // Sort numerically/alphabetically by roll number
                const students = (data || []).sort((a, b) => {
                    const rollA = parseInt(a.roll_no, 10);
                    const rollB = parseInt(b.roll_no, 10);
                    if (!isNaN(rollA) && !isNaN(rollB)) return rollA - rollB;
                    return String(a.roll_no || '').localeCompare(String(b.roll_no || ''));
                });

                window._cachedComplaintStudents[assignmentId] = students;
                renderComplaintStudentList();
            } catch(e) {
                console.error("Error loading complaint roster:", e);
                if (resDiv) resDiv.innerHTML = '<div style="text-align:center; padding: 20px; color: #ef4444; font-weight: 700;">Failed to load students.</div>';
            }
        }

        function filterComplaintStudents() {
            window._complaintCurrentPage = 1;
            const query = (document.getElementById('complaint-search')?.value || '').trim();
            const clearBtn = document.getElementById('comp-search-clear-btn');
            if (clearBtn) clearBtn.style.display = query ? 'block' : 'none';
            renderComplaintStudentList();
        }

        function clearComplaintSearch() {
            const searchInput = document.getElementById('complaint-search');
            if (searchInput) searchInput.value = '';
            const clearBtn = document.getElementById('comp-search-clear-btn');
            if (clearBtn) clearBtn.style.display = 'none';
            window._complaintCurrentPage = 1;
            renderComplaintStudentList();
        }

        function renderComplaintStudentList() {
            const resDiv = document.getElementById('complaint-results');
            if (!resDiv) return;

            const assignmentId = document.getElementById('complaint-subject')?.value;
            const allStudents = (window._cachedComplaintStudents && window._cachedComplaintStudents[assignmentId]) || [];
            const query = (document.getElementById('complaint-search')?.value || '').toLowerCase().trim();

            let students = allStudents;
            if (query) {
                students = allStudents.filter(s => {
                    const name = (s.full_name || '').toLowerCase();
                    const roll = String(s.roll_no || '').toLowerCase();
                    return name.includes(query) || roll.includes(query);
                });
            }

            const totalItems = students.length;

            if (totalItems === 0) {
                resDiv.innerHTML = `
                    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px 16px; text-align: center; background: #ffffff; border-radius: 14px; border: 1.5px dashed #e2e8f0;">
                        <div style="width: 42px; height: 42px; border-radius: 12px; background: #f8fafc; display: grid; place-items: center; margin-bottom: 8px; color: #94a3b8;">
                            <i data-lucide="user-x" size="20"></i>
                        </div>
                        <h4 style="margin: 0 0 4px 0; font-size: 13.5px; font-weight: 800; color: #1e293b;">No Students Found</h4>
                        <p style="margin: 0; font-size: 11.5px; font-weight: 600; color: #64748b;">${query ? 'No matching student for "' + query + '"' : 'No students enrolled in this class.'}</p>
                    </div>
                `;
                if (window.lucide) window.lucide.createIcons();
                return;
            }

            const pageSize = window._complaintPageSize || 15;
            const isAllMode = (pageSize >= 9000);
            const totalPages = isAllMode ? 1 : (Math.ceil(totalItems / pageSize) || 1);
            let currentPage = window._complaintCurrentPage || 1;
            currentPage = Math.max(1, Math.min(currentPage, totalPages));
            window._complaintCurrentPage = currentPage;

            const startIdx = isAllMode ? 0 : (currentPage - 1) * pageSize;
            const endIdx = isAllMode ? totalItems : Math.min(startIdx + pageSize, totalItems);
            const pageStudents = isAllMode ? students : students.slice(startIdx, endIdx);

            let html = '<div style="display: flex; flex-direction: column; gap: 8px;">';
            pageStudents.forEach(s => {
                const name = s.full_name || 'Unknown Student';
                const roll = s.roll_no ? String(s.roll_no) : '--';
                const safeName = name.replace(/'/g, "\\'");

                html += `
                    <div style="display: flex; align-items: center; justify-content: space-between; background: #ffffff; border: 1.5px solid #ececec; border-radius: 12px; padding: 10px 12px; box-shadow: 0 2px 6px rgba(60,50,0,.03); gap: 10px;">
                        <!-- Left: Roll No badge & Student Information -->
                        <div style="display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1;">
                            <div style="min-width: 32px; height: 32px; border-radius: 8px; background: #eef2ff; border: 1px solid #c7d2fe; display: grid; place-items: center; font-size: 12px; font-weight: 800; color: #4338ca; flex-shrink: 0;">
                                ${roll}
                            </div>
                            <div style="min-width: 0; flex: 1;">
                                <div style="font-size: 13.5px; font-weight: 800; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                    ${name}
                                </div>
                                <div style="font-size: 11px; font-weight: 600; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px;">
                                    <span>Roll: ${roll}</span>
                                </div>
                            </div>
                        </div>

                        <!-- Right: Report Action Button -->
                        <div style="flex-shrink: 0;">
                            <button type="button" onclick="openComplaintModal('${s.enrolment_id}', '${assignmentId}', '${safeName}', '${roll}')" style="padding: 6px 12px; border-radius: 9px; background: linear-gradient(135deg, #ef4444, #f97316); color: white; border: none; font-weight: 800; font-size: 11px; cursor: pointer; display: flex; align-items: center; gap: 5px; box-shadow: 0 2px 6px rgba(239,68,68,0.25); transition: transform 0.1s;">
                                <i data-lucide="alert-triangle" size="12"></i>
                                <span>Report</span>
                            </button>
                        </div>
                    </div>
                `;
            });
            html += '</div>';

            // Pagination Controls Bar (matches Contact Hub)
            if (totalItems > 15 || isAllMode) {
                html += `
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 10px; background: #ffffff; border-radius: 12px; border: 1.5px solid #ececec; box-shadow: 0 2px 6px rgba(60,50,0,.03); padding: 8px 12px;">
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <span style="font-size: 12px; font-weight: 800; color: #1e293b; background: #f8fafc; border: 1px solid #e2e8f0; padding: 3px 8px; border-radius: 7px; letter-spacing: 0.3px;">
                                ${startIdx + 1}-${endIdx}/${totalItems}
                            </span>
                            <button type="button" onclick="toggleComplaintViewAll()" style="border: 1px solid ${isAllMode ? '#4f46e5' : '#e2e8f0'}; background: ${isAllMode ? '#4f46e5' : '#ffffff'}; color: ${isAllMode ? '#ffffff' : '#4338ca'}; font-size: 11px; font-weight: 800; padding: 3px 9px; border-radius: 7px; cursor: pointer; transition: all 0.15s;">
                                All
                            </button>
                        </div>
                        ${!isAllMode && totalPages > 1 ? `
                            <div style="display: flex; align-items: center; gap: 4px;">
                                <button type="button" onclick="changeComplaintPage('prev')" ${currentPage <= 1 ? 'disabled style="opacity:0.4; cursor:not-allowed;"' : 'style="cursor:pointer;"'} class="chip" style="width: 32px; height: 32px; border-radius: 8px; border: 1.5px solid #ececec; background: ${currentPage <= 1 ? '#f8fafc' : '#ffffff'}; color: ${currentPage <= 1 ? '#cbd5e1' : '#1e293b'}; display: grid; place-items: center; padding: 0; box-shadow: ${currentPage <= 1 ? 'none' : '0 2px 4px rgba(60,50,0,.04)'};" title="Previous Page">
                                    <i data-lucide="chevron-left" size="15"></i>
                                </button>
                                <span style="font-size: 11px; font-weight: 800; color: #4338ca; background: #eef2ff; border: 1px solid #c7d2fe; padding: 4px 9px; border-radius: 8px; white-space: nowrap;">
                                    ${currentPage} / ${totalPages}
                                </span>
                                <button type="button" onclick="changeComplaintPage('next')" ${currentPage >= totalPages ? 'disabled style="opacity:0.4; cursor:not-allowed;"' : 'style="cursor:pointer;"'} class="chip" style="width: 32px; height: 32px; border-radius: 8px; border: 1.5px solid #ececec; background: ${currentPage >= totalPages ? '#f8fafc' : '#ffffff'}; color: ${currentPage >= totalPages ? '#cbd5e1' : '#1e293b'}; display: grid; place-items: center; padding: 0; box-shadow: ${currentPage >= totalPages ? 'none' : '0 2px 4px rgba(60,50,0,.04)'};" title="Next Page">
                                    <i data-lucide="chevron-right" size="15"></i>
                                </button>
                            </div>
                        ` : ''}
                    </div>
                `;
            }

            resDiv.innerHTML = html;
            if (window.lucide) window.lucide.createIcons();
        }

        function toggleComplaintViewAll() {
            if ((window._complaintPageSize || 15) >= 9000) {
                window._complaintPageSize = 15;
                window._complaintCurrentPage = 1;
            } else {
                window._complaintPageSize = 9999;
                window._complaintCurrentPage = 1;
            }
            renderComplaintStudentList();
        }

        function changeComplaintPage(deltaOrPage) {
            const assignmentId = document.getElementById('complaint-subject')?.value;
            const allStudents = (window._cachedComplaintStudents && window._cachedComplaintStudents[assignmentId]) || [];
            const pageSize = window._complaintPageSize || 15;
            const totalPages = Math.ceil(allStudents.length / pageSize) || 1;

            if (deltaOrPage === 'prev') {
                window._complaintCurrentPage = Math.max(1, (window._complaintCurrentPage || 1) - 1);
            } else if (deltaOrPage === 'next') {
                window._complaintCurrentPage = Math.min(totalPages, (window._complaintCurrentPage || 1) + 1);
            } else if (typeof deltaOrPage === 'number') {
                window._complaintCurrentPage = Math.max(1, Math.min(deltaOrPage, totalPages));
            }

            renderComplaintStudentList();
            const trigger = document.getElementById('comp-create-trigger');
            if (trigger) trigger.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        // Backward compatibility bridge if searchComplaintStudent is triggered
        async function searchComplaintStudent() {
            const assignId = document.getElementById('complaint-subject')?.value;
            if (assignId) {
                await loadComplaintRoster(assignId, true);
            } else {
                showToast("Please select a subject first.", "error");
            }
        }

        // --- MY RAISED COMPLAINTS / HISTORY LOGIC ---
        async function loadMyComplaints(forceRefresh = false) {
            const container = document.getElementById('complaint-history-container');
            
            if (!forceRefresh && window._cachedMyComplaints) {
                updateComplaintBadges();
                renderMyComplaints();
                return;
            }

            if (container && (!window._cachedMyComplaints || forceRefresh)) {
                container.innerHTML = `
                    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px 20px; text-align: center;">
                        <i data-lucide="loader" class="fa-spin" style="color: var(--primary); margin-bottom: 12px;" size="28"></i>
                        <span style="font-size: 13px; font-weight: 700; color: var(--text-muted);">Loading complaint history...</span>
                    </div>
                `;
                if (window.lucide) window.lucide.createIcons();
            }

            try {
                const { data, error } = await supabaseClient.from('student_complaints')
                    .select(`
                        id, title, description, status, class_id, academic_year_id, created_at,
                        student_enrolments(roll_no, student_admissions(profiles!student_admissions_profile_id_fkey(full_name))),
                        classes(class_name),
                        departments(department_name)
                    `)
                    .eq('teacher_profile_id', sessionProfileId || '00000000-0000-0000-0000-000000000000')
                    .is('deleted_at', null)
                    .order('created_at', { ascending: false });

                if (error) throw error;

                window._cachedMyComplaints = data || [];
                window.allTeacherComplaints = window._cachedMyComplaints; // legacy ref
                updateComplaintBadges();
                renderMyComplaints();
            } catch(e) {
                console.error("Failed to load complaints:", e);
                if (container) {
                    container.innerHTML = '<div style="text-align:center; padding: 20px; color: #ef4444; font-weight: 700;">Failed to load complaints.</div>';
                }
            }
        }

        function updateComplaintBadges() {
            const list = window._cachedMyComplaints || [];
            const allCount = list.length;
            const openCount = list.filter(c => (c.status || '').toUpperCase() === 'OPEN').length;
            const resCount = list.filter(c => (c.status || '').toUpperCase() === 'RESOLVED').length;
            const disCount = list.filter(c => (c.status || '').toUpperCase() === 'DISMISSED').length;

            const bAll = document.getElementById('comp-badge-all');
            const bOpen = document.getElementById('comp-badge-open');
            const bRes = document.getElementById('comp-badge-resolved');
            const bDis = document.getElementById('comp-badge-dismissed');
            const tabTitle = document.getElementById('comp-view-tab-title');

            if (bAll) bAll.innerText = allCount;
            if (bOpen) bOpen.innerText = openCount;
            if (bRes) bRes.innerText = resCount;
            if (bDis) bDis.innerText = disCount;
            if (tabTitle) tabTitle.innerText = allCount > 0 ? `My Reports (${allCount})` : 'My Reports';
        }

        function setComplaintHistoryFilter(status) {
            window._complaintHistoryFilter = status || 'ALL';
            const nav = document.getElementById('comp-history-filter-chips');
            if (nav) {
                nav.querySelectorAll('.chip').forEach(btn => btn.classList.remove('on'));
                const targetBtn = document.getElementById('comp-filter-' + status.toLowerCase());
                if (targetBtn) targetBtn.classList.add('on');
            }
            renderMyComplaints();
        }

        function renderMyComplaints() {
            const container = document.getElementById('complaint-history-container');
            if (!container) return;

            const data = window._cachedMyComplaints || [];
            const filterStatus = window._complaintHistoryFilter || 'ALL';
            const searchQ = (document.getElementById('complaint-view-search')?.value || '').toLowerCase().trim();

            let filtered = data;

            // Status Filter
            if (filterStatus !== 'ALL') {
                filtered = filtered.filter(c => (c.status || '').toUpperCase() === filterStatus);
            }

            // Search query filter
            if (searchQ) {
                filtered = filtered.filter(c => {
                    const student = (c.student_enrolments?.student_admissions?.profiles?.full_name || '').toLowerCase();
                    const roll = String(c.student_enrolments?.roll_no || '').toLowerCase();
                    const title = (c.title || '').toLowerCase();
                    return student.includes(searchQ) || roll.includes(searchQ) || title.includes(searchQ);
                });
            }

            if (filtered.length === 0) {
                container.innerHTML = `
                    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 48px 16px; text-align: center; background: #ffffff; border-radius: 14px; border: 1.5px dashed #e2e8f0;">
                        <div style="width: 48px; height: 48px; border-radius: 14px; background: #fff7ed; display: grid; place-items: center; margin-bottom: 12px; color: #f97316;">
                            <i data-lucide="clipboard-list" size="24"></i>
                        </div>
                        <h4 style="margin: 0 0 4px 0; font-size: 14px; font-weight: 800; color: #1e293b;">No Reports Found</h4>
                        <p style="margin: 0; font-size: 12px; font-weight: 600; color: #64748b; max-width: 240px;">${searchQ ? 'No reports match your search query.' : (filterStatus !== 'ALL' ? 'No ' + filterStatus.toLowerCase() + ' reports.' : 'You have not raised any reports yet.')}</p>
                    </div>
                `;
                if (window.lucide) window.lucide.createIcons();
                return;
            }

            let html = '<div style="display: flex; flex-direction: column; gap: 8px;">';
            filtered.forEach(c => {
                const student = c.student_enrolments?.student_admissions?.profiles?.full_name || 'Student';
                const roll = c.student_enrolments?.roll_no ? String(c.student_enrolments.roll_no) : '--';
                const dateObj = new Date(c.created_at);
                const dStr = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                
                let badge = '';
                const st = (c.status || 'OPEN').toUpperCase();
                if (st === 'OPEN') {
                    badge = '<span style="background: #fef3c7; color: #d97706; padding: 3px 8px; border-radius: 8px; font-weight: 800; font-size: 10px; border: 1px solid #fde68a;">OPEN</span>';
                } else if (st === 'RESOLVED') {
                    badge = '<span style="background: #d1fae5; color: #059669; padding: 3px 8px; border-radius: 8px; font-weight: 800; font-size: 10px; border: 1px solid #a7f3d0;">RESOLVED</span>';
                } else {
                    badge = '<span style="background: #f1f5f9; color: #64748b; padding: 3px 8px; border-radius: 8px; font-weight: 800; font-size: 10px; border: 1px solid #e2e8f0;">DISMISSED</span>';
                }

                html += `
                    <div class="complaint-card" onclick="viewComplaintDetail('${c.id}')" style="background: #ffffff; border: 1.5px solid #ececec; border-radius: 12px; padding: 10px 14px; box-shadow: 0 2px 6px rgba(60,50,0,.03); cursor: pointer; transition: transform 0.15s, border-color 0.15s;">
                        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 5px;">
                            <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1;">
                                <div style="min-width: 28px; height: 28px; border-radius: 7px; background: #eef2ff; border: 1px solid #c7d2fe; display: grid; place-items: center; font-size: 11px; font-weight: 800; color: #4338ca; flex-shrink: 0;">
                                    ${roll}
                                </div>
                                <span style="font-size: 13.5px; font-weight: 800; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${student}</span>
                            </div>
                            <span style="font-size: 11px; font-weight: 600; color: #94a3b8; flex-shrink: 0; margin-left: 8px;">${dStr}</span>
                        </div>
                        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                            <div style="font-size: 12.5px; font-weight: 700; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1;">
                                ${c.title}
                            </div>
                            <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
                                ${badge}
                                <i data-lucide="chevron-right" size="14" style="color: #cbd5e1;"></i>
                            </div>
                        </div>
                    </div>
                `;
            });
            html += '</div>';

            container.innerHTML = html;
            if (window.lucide) window.lucide.createIcons();
        }

        // --- COMPLAINT SUBMISSION MODAL LOGIC ---
        function openComplaintModal(enrolmentId, assignmentId, name, roll) {
            document.getElementById('complaint-enrolment-id').value = enrolmentId;
            document.getElementById('complaint-assignment-id').value = assignmentId;
            
            const nameEl = document.getElementById('complaint-student-name');
            const infoEl = document.getElementById('complaint-student-info');
            const rollBadge = document.getElementById('complaint-student-roll-badge');
            
            if (nameEl) nameEl.innerText = name;
            if (infoEl) infoEl.innerText = 'Roll No: ' + roll;
            if (rollBadge) rollBadge.innerText = roll;
            
            const titleInput = document.getElementById('complaint-title');
            const descInput = document.getElementById('complaint-desc');
            const countEl = document.getElementById('complaint-desc-count');
            
            if (titleInput) titleInput.value = '';
            if (descInput) descInput.value = '';
            if (countEl) countEl.innerText = '0 / 200';
            
            // Reset active preset chips
            const modal = document.getElementById('complaint-modal');
            if (modal) {
                modal.querySelectorAll('.comp-cat-chip, .chip').forEach(c => {
                    c.classList.remove('on');
                    c.style.borderColor = '#e2e8f0';
                    c.style.background = '#ffffff';
                    c.style.color = '#334155';
                });
                modal.style.display = 'flex';
            }
            if (window.lucide) window.lucide.createIcons();
        }

        function closeComplaintModal() {
            const modal = document.getElementById('complaint-modal');
            if (modal) modal.style.display = 'none';
        }

        function setComplaintTemplate(title, desc, elem) {
            const titleEl = document.getElementById('complaint-title');
            const descEl = document.getElementById('complaint-desc');
            const countEl = document.getElementById('complaint-desc-count');
            
            if (titleEl) titleEl.value = title;
            if (descEl) descEl.value = desc;
            if (countEl) countEl.innerText = (desc ? desc.length : 0) + ' / 200';
            
            // Visual chip toggle
            const modal = document.getElementById('complaint-modal');
            if (modal) {
                modal.querySelectorAll('.comp-cat-chip, .chip').forEach(c => {
                    c.classList.remove('on');
                    c.style.borderColor = '#e2e8f0';
                    c.style.background = '#ffffff';
                    c.style.color = '#334155';
                });
            }
            if (elem) {
                elem.classList.add('on');
                elem.style.borderColor = '#ef4444';
                elem.style.background = '#fef2f2';
                elem.style.color = '#ef4444';
            }
        }

        async function submitComplaint() {
            const enrolmentId = document.getElementById('complaint-enrolment-id')?.value;
            const assignmentId = document.getElementById('complaint-assignment-id')?.value;
            const title = (document.getElementById('complaint-title')?.value || '').trim();
            const desc = (document.getElementById('complaint-desc')?.value || '').trim();
            const btn = document.getElementById('submit-complaint-btn');

            if (!title) {
                showToast("Please enter a report title.", "error");
                return;
            }
            if (!desc) {
                showToast("Please provide incident details.", "error");
                return;
            }

            const assignment = window.teacherAssignments?.find(a => a.id === assignmentId);
            if (!assignment) {
                showToast("Invalid subject assignment.", "error");
                return;
            }

            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i data-lucide="loader" class="fa-spin" size="16"></i> <span>Submitting...</span>';
                if (window.lucide) window.lucide.createIcons();
            }

            try {
                const payload = {
                    institute_id: assignment.institute_id,
                    academic_year_id: assignment.academic_year_id,
                    department_id: assignment.department_id,
                    class_id: assignment.class_id,
                    semester_id: assignment.semester_id,
                    student_enrolment_id: enrolmentId,
                    teacher_profile_id: sessionProfileId,
                    title: title,
                    description: desc,
                    status: 'OPEN'
                };

                const { data, error } = await supabaseClient.from('student_complaints').insert([payload]).select();
                if (error) throw error;

                showToast("Report submitted successfully!", "success");
                closeComplaintModal();
                
                // Refresh complaints cache & switch to My Reports tab so teacher can see it immediately
                await loadMyComplaints(true);
                switchComplaintTab('view');
            } catch(e) {
                console.error("Submit complaint error:", e);
                showToast("Failed to submit report: " + (e.message || "Unknown error"), "error");
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = '<i data-lucide="send" size="16"></i> <span>Submit Report</span>';
                    if (window.lucide) window.lucide.createIcons();
                }
            }
        }

        // --- READ-ONLY COMPLAINT DETAIL MODAL ---
        function viewComplaintDetail(complaintId) {
            const list = window._cachedMyComplaints || [];
            const c = list.find(item => item.id === complaintId);
            if (!c) return;

            const modal = document.getElementById('complaint-detail-modal');
            const body = document.getElementById('complaint-detail-body');
            if (!modal || !body) return;

            const student = c.student_enrolments?.student_admissions?.profiles?.full_name || 'Student';
            const roll = c.student_enrolments?.roll_no ? String(c.student_enrolments.roll_no) : '--';
            const cls = c.classes?.class_name || 'Class';
            const dept = c.departments?.department_name || '';
            const dateObj = new Date(c.created_at);
            const dStr = dateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
            const tStr = dateObj.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true });

            let badge = '';
            const st = (c.status || 'OPEN').toUpperCase();
            if (st === 'OPEN') {
                badge = '<span style="background: #fef3c7; color: #d97706; padding: 4px 10px; border-radius: 8px; font-weight: 800; font-size: 11px; border: 1px solid #fde68a;">OPEN (AWAITING ACTION)</span>';
            } else if (st === 'RESOLVED') {
                badge = '<span style="background: #d1fae5; color: #059669; padding: 4px 10px; border-radius: 8px; font-weight: 800; font-size: 11px; border: 1px solid #a7f3d0;">RESOLVED</span>';
            } else {
                badge = '<span style="background: #f1f5f9; color: #64748b; padding: 4px 10px; border-radius: 8px; font-weight: 800; font-size: 11px; border: 1px solid #e2e8f0;">DISMISSED</span>';
            }

            body.innerHTML = `
                <!-- Student Summary Banner -->
                <div style="background: #f8fafc; border: 1.5px solid var(--border); border-radius: 14px; padding: 12px 14px; margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <div style="min-width: 36px; height: 36px; border-radius: 10px; background: #eef2ff; border: 1px solid #c7d2fe; display: grid; place-items: center; font-size: 13px; font-weight: 800; color: #4338ca;">
                            ${roll}
                        </div>
                        <div>
                            <div style="font-size: 14px; font-weight: 800; color: #1e293b;">${student}</div>
                            <div style="font-size: 11.5px; font-weight: 600; color: #64748b;">${cls}${dept ? ' • ' + dept : ''}</div>
                        </div>
                    </div>
                    <div>${badge}</div>
                </div>

                <!-- Report Details -->
                <div style="margin-bottom: 14px;">
                    <label style="font-size: 11.5px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.3px; display: block; margin-bottom: 4px;">Incident Title</label>
                    <div style="font-size: 14.5px; font-weight: 800; color: #0f172a; line-height: 1.4;">${c.title}</div>
                </div>

                <div style="margin-bottom: 14px;">
                    <label style="font-size: 11.5px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.3px; display: block; margin-bottom: 4px;">Reported On</label>
                    <div style="font-size: 13px; font-weight: 700; color: #475569;">${dStr} at ${tStr}</div>
                </div>

                <div style="margin-bottom: 18px;">
                    <label style="font-size: 11.5px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.3px; display: block; margin-bottom: 6px;">Description</label>
                    <div style="background: #ffffff; border: 1.5px solid var(--border); border-radius: 12px; padding: 12px 14px; font-size: 13px; font-weight: 600; color: #334155; line-height: 1.5; white-space: pre-wrap;">${c.description || 'No description provided.'}</div>
                </div>

                <button type="button" onclick="closeComplaintDetailModal()" style="width: 100%; height: 42px; border-radius: 12px; border: 1.5px solid var(--border); background: #ffffff; color: var(--slate); font-weight: 800; font-size: 13.5px; cursor: pointer;">
                    Close
                </button>
            `;

            modal.style.display = 'flex';
            if (window.lucide) window.lucide.createIcons();
        }

        function closeComplaintDetailModal() {
            const modal = document.getElementById('complaint-detail-modal');
            if (modal) modal.style.display = 'none';
        }

        // Window Bindings
        window.openComplaintHub = openComplaintHub;
        window.switchComplaintTab = switchComplaintTab;
        window.loadComplaintRoster = loadComplaintRoster;
        window.filterComplaintStudents = filterComplaintStudents;
        window.clearComplaintSearch = clearComplaintSearch;
        window.renderComplaintStudentList = renderComplaintStudentList;
        window.toggleComplaintViewAll = toggleComplaintViewAll;
        window.changeComplaintPage = changeComplaintPage;
        window.searchComplaintStudent = searchComplaintStudent;
        window.loadMyComplaints = loadMyComplaints;
        window.updateComplaintBadges = updateComplaintBadges;
        window.setComplaintHistoryFilter = setComplaintHistoryFilter;
        window.renderMyComplaints = renderMyComplaints;
        window.openComplaintModal = openComplaintModal;
        window.closeComplaintModal = closeComplaintModal;
        window.setComplaintTemplate = setComplaintTemplate;
        window.submitComplaint = submitComplaint;
        window.viewComplaintDetail = viewComplaintDetail;
        window.closeComplaintDetailModal = closeComplaintDetailModal;

        // --- TEACHER VIRTUAL ID ---
        let tvidClockInterval = null;
        let tvidQrCodeInstance = null;

        // Ensure qrcode.js is loaded
        if (typeof QRCode === 'undefined') {
            const script = document.createElement('script');
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
            document.head.appendChild(script);
        }

        function updateTvidClock() {
            const clockEl = document.getElementById('tvid-clock');
            if (!clockEl) return;
            const now = new Date();
            let hours = now.getHours();
            const minutes = String(now.getMinutes()).padStart(2, '0');
            const seconds = String(now.getSeconds()).padStart(2, '0');
            const ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12 || 12;
            const strHours = String(hours).padStart(2, '0');
            clockEl.textContent = `${strHours}:${minutes}:${seconds} ${ampm}`;
        }

        window.showVirtualId = async function() {
            if (Date.now() - (window.__lastOverlayCloseTime || 0) < 450) {
                return; // Guard against ghost tap / tap-through
            }

            const overlay = document.getElementById('virtualIdOverlay');
            if (!overlay) return;

            // Push history state for back button / popstate support
            if (typeof smartPush === 'function') {
                smartPush('virtual-id');
            }

            overlay.style.display = 'flex';
            document.body.style.overflow = 'hidden';

            // Render any lucide icons in the overlay
            if (window.lucide && typeof lucide.createIcons === 'function') {
                lucide.createIcons();
            }

            // Live verified clock ticker
            updateTvidClock();
            if (tvidClockInterval) clearInterval(tvidClockInterval);
            tvidClockInterval = setInterval(updateTvidClock, 1000);

            // Populate teacher name
            const nameEl = document.getElementById('profile-name');
            const teacherName = (nameEl && nameEl.textContent && nameEl.textContent !== 'Loading...') ? nameEl.textContent : 'Teacher User';
            const vidNameEl = document.getElementById('vid-name');
            if (vidNameEl) vidNameEl.textContent = teacherName;

            // Set avatar initials
            const vidAvatar = document.getElementById('vid-avatar');
            if (vidAvatar) {
                const initials = teacherName.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
                vidAvatar.textContent = initials || 'T';
            }

            // Institute Name
            const collegeName = window.sessionInstituteName || 'College Administration';
            const vidInstEl = document.getElementById('vid-institute');
            if (vidInstEl) vidInstEl.textContent = collegeName;

            // Default info from already loaded elements
            let designation = 'FACULTY';
            let deptName = 'Academics';
            let employeeId = '---';
            let teacherPhone = '---';

            const profDept = document.getElementById('prof-dept');
            if (profDept && profDept.textContent && profDept.textContent !== 'Loading...') {
                deptName = profDept.textContent.replace(/\s+Department/i, '').trim();
            }
            const profPhone = document.getElementById('prof-phone');
            if (profPhone && profPhone.textContent && profPhone.textContent !== '...') {
                teacherPhone = profPhone.textContent;
            }

            // Fetch live teacher data from Supabase
            if (typeof sessionProfileId !== 'undefined' && sessionProfileId && window.supabaseClient) {
                try {
                    // Profile details (phone, profile_url)
                    const { data: profData } = await supabaseClient
                        .from('profiles')
                        .select('phone, full_name, profile_url')
                        .eq('id', sessionProfileId || '00000000-0000-0000-0000-000000000000')
                        .maybeSingle();

                    if (profData) {
                        if (profData.phone) teacherPhone = profData.phone;
                        if (profData.full_name && (!vidNameEl || !vidNameEl.textContent || vidNameEl.textContent === 'Teacher User')) {
                            if (vidNameEl) vidNameEl.textContent = profData.full_name;
                        }
                        const picUrl = profData.profile_url;
                        if (picUrl && vidAvatar) {
                            vidAvatar.style.backgroundImage = `url(${picUrl})`;
                            vidAvatar.textContent = '';
                        }
                    }

                    // Role and employee code
                    const { data: roleData } = await supabaseClient
                        .from('staff_admissions')
                        .select('role, employee_code, register_no')
                        .eq('profile_id', sessionProfileId || '00000000-0000-0000-0000-000000000000')
                        .is('deleted_at', null)
                        .maybeSingle();

                    if (roleData) {
                        if (roleData.role) designation = roleData.role.replace(/_/g, ' ');
                        if (roleData.employee_code) {
                            employeeId = roleData.employee_code;
                        } else if (roleData.register_no) {
                            employeeId = roleData.register_no;
                        }
                    }

                    // Teacher assignments for department
                    const { data: assignData } = await supabaseClient
                        .from('teacher_assignments')
                        .select('departments(department_name)')
                        .eq('profile_id', sessionProfileId || '00000000-0000-0000-0000-000000000000')
                        .is('deleted_at', null)
                        .limit(1)
                        .maybeSingle();

                    if (assignData && assignData.departments && assignData.departments.department_name) {
                        deptName = assignData.departments.department_name;
                    }
                } catch(e) {
                    console.error("Virtual ID fetch error:", e);
                }
            }

            // Update UI elements
            const vidEmpEl = document.getElementById('vid-empid');
            if (vidEmpEl) vidEmpEl.textContent = employeeId;
            const vidRoleEl = document.getElementById('vid-role');
            if (vidRoleEl) vidRoleEl.textContent = designation;
            const vidDeptEl = document.getElementById('vid-dept');
            if (vidDeptEl) vidDeptEl.textContent = deptName;
            const vidPhoneEl = document.getElementById('vid-phone');
            if (vidPhoneEl) vidPhoneEl.textContent = teacherPhone;
            const vidCourseEl = document.getElementById('vid-course');
            if (vidCourseEl) vidCourseEl.textContent = `${designation.toUpperCase()} • ${deptName.toUpperCase()}`;

            // Generate clean QR code
            const qrContainer = document.getElementById('vid-qrcode');
            if (qrContainer) {
                qrContainer.innerHTML = '';
                const qrPayload = `TEACHER:${sessionProfileId || 'DEMO'}|NAME:${teacherName}|EMPID:${employeeId}|DEPT:${deptName}|INST:${collegeName}|VERIFIED:${new Date().toISOString()}`;

                const drawQR = () => {
                    if (typeof QRCode !== 'undefined') {
                        try {
                            tvidQrCodeInstance = new QRCode(qrContainer, {
                                text: qrPayload,
                                width: 84,
                                height: 84,
                                colorDark: "#0f172a",
                                colorLight: "#ffffff",
                                correctLevel: QRCode.CorrectLevel.M
                            });
                        } catch (err) {
                            console.error("QRCode render error:", err);
                        }
                    } else {
                        setTimeout(drawQR, 200);
                    }
                };
                drawQR();
            }
        };

        window.closeVirtualId = function(e) {
            if (e) {
                if (e.preventDefault) e.preventDefault();
                if (e.stopPropagation) e.stopPropagation();
            }
            window.__lastOverlayCloseTime = Date.now();

            const overlay = document.getElementById('virtualIdOverlay');
            if (overlay) overlay.style.display = 'none';
            document.body.style.overflow = '';

            if (tvidClockInterval) {
                clearInterval(tvidClockInterval);
                tvidClockInterval = null;
            }
            if (tvidQrCodeInstance) {
                const qrContainer = document.getElementById('vid-qrcode');
                if (qrContainer) qrContainer.innerHTML = '';
                tvidQrCodeInstance = null;
            }

            if (history.state && history.state.id === 'virtual-id') {
                history.back();
            }
        };

        // Legacy compatibility aliases
        window.openGatePass = window.showVirtualId;
        window.closeGatePass = window.closeVirtualId;

// ==========================================
        // MODERNIZED APPLICATION & LEAVE HUB
        // ==========================================
        window._cachedRecentApplications = null;

        function openApplicationHub() {
            if (typeof closeAllHubs === 'function') closeAllHubs();
            const dash = document.getElementById('dashboard-screen');
            const nav = document.getElementById('bottom-nav');
            const hub = document.getElementById('application-hub');
            
            if (dash) dash.style.display = 'none';
            if (nav) nav.style.display = 'none';
            if (hub) hub.style.display = 'block';
            smartPush('application-hub');
            
            switchApplicationTab('create');
            
            // Set initial dates to today
            const today = new Date().toISOString().split('T')[0];
            const startInput = document.getElementById('app-start-date');
            const endInput = document.getElementById('app-end-date');
            if (startInput) startInput.value = today;
            if (endInput) endInput.value = today;
            
            calculateApplicationDuration();
            refreshAppLivePreview();
            loadApplicationHistory();
            if (window.lucide) window.lucide.createIcons();
        }

        function switchApplicationTab(tab) {
            const createBtn = document.getElementById('btn-app-create');
            const historyBtn = document.getElementById('btn-app-history');
            const createSec = document.getElementById('app-sec-create');
            const historySec = document.getElementById('app-sec-history');

            if (tab === 'create') {
                if (createBtn) { createBtn.classList.add('on'); createBtn.setAttribute('aria-selected', 'true'); }
                if (historyBtn) { historyBtn.classList.remove('on'); historyBtn.setAttribute('aria-selected', 'false'); }
                if (createSec) createSec.style.display = 'block';
                if (historySec) historySec.style.display = 'none';
            } else {
                if (createBtn) { createBtn.classList.remove('on'); createBtn.setAttribute('aria-selected', 'false'); }
                if (historyBtn) { historyBtn.classList.add('on'); historyBtn.setAttribute('aria-selected', 'true'); }
                if (createSec) createSec.style.display = 'none';
                if (historySec) historySec.style.display = 'block';
                renderApplicationHistory();
            }
            if (window.lucide) window.lucide.createIcons();
        }

        function setApplicationType(type, elem) {
            const typeInput = document.getElementById('app-type');
            const badge = document.getElementById('app-selected-type-badge');
            if (typeInput) typeInput.value = type;
            if (badge) badge.innerText = type;

            document.querySelectorAll('.app-type-btn').forEach(b => {
                b.classList.remove('on');
                b.style.borderColor = '#e2e8f0';
                b.style.background = '#ffffff';
                b.style.color = '#334155';
            });
            if (elem) {
                elem.classList.add('on');
                elem.style.borderColor = '#4f46e5';
                elem.style.background = '#eef2ff';
                elem.style.color = '#4338ca';
            }
            refreshAppLivePreview();
        }

        function calculateApplicationDuration() {
            const startInput = document.getElementById('app-start-date');
            const endInput = document.getElementById('app-end-date');
            const badgeText = document.getElementById('app-duration-text');
            if (!startInput || !endInput || !badgeText) return;

            let startVal = startInput.value;
            let endVal = endInput.value;

            if (!startVal) {
                startVal = new Date().toISOString().split('T')[0];
                startInput.value = startVal;
            }
            if (!endVal || endVal < startVal) {
                endVal = startVal;
                endInput.value = endVal;
            }

            const d1 = new Date(startVal + 'T00:00:00');
            const d2 = new Date(endVal + 'T00:00:00');
            const diffTime = Math.abs(d2 - d1);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

            const isToday = (startVal === new Date().toISOString().split('T')[0]) && (diffDays === 1);
            if (diffDays === 1) {
                badgeText.innerText = isToday ? '1 Day (Today)' : '1 Day';
            } else {
                const sFmt = d1.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                const eFmt = d2.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                badgeText.innerText = `${diffDays} Days (${sFmt} - ${eFmt})`;
            }
            refreshAppLivePreview();
        }

        function setAppDateShortcut(days) {
            const startInput = document.getElementById('app-start-date');
            const endInput = document.getElementById('app-end-date');
            if (!startInput || !endInput) return;

            const now = new Date();
            let d1 = new Date();
            let d2 = new Date();

            if (days === 1) {
                // Today
            } else if (days === 2) {
                // Tomorrow
                d1.setDate(now.getDate() + 1);
                d2.setDate(now.getDate() + 1);
            } else if (days === 3) {
                // Next 3 Days
                d2.setDate(now.getDate() + 2);
            }

            startInput.value = d1.toISOString().split('T')[0];
            endInput.value = d2.toISOString().split('T')[0];
            calculateApplicationDuration();
        }

        function setAppReasonPreset(text, elem) {
            const reasonInput = document.getElementById('app-reason');
            if (reasonInput) {
                reasonInput.value = text;
                updateAppReasonCount();
            }
            document.querySelectorAll('.app-preset-pill').forEach(c => {
                c.style.borderColor = '#e2e8f0';
                c.style.background = '#ffffff';
                c.style.color = '#334155';
            });
            if (elem) {
                elem.style.borderColor = '#4f46e5';
                elem.style.background = '#eef2ff';
                elem.style.color = '#4338ca';
            }
            refreshAppLivePreview();
        }

        function showAppPreviewModal() {
            refreshAppLivePreview();
            const modal = document.getElementById('app-preview-modal');
            if (modal) modal.style.display = 'flex';
            if (window.lucide) window.lucide.createIcons();
        }

        function closeAppPreviewModal() {
            const modal = document.getElementById('app-preview-modal');
            if (modal) modal.style.display = 'none';
        }

        function updateAppReasonCount() {
            const reasonInput = document.getElementById('app-reason');
            const countEl = document.getElementById('app-reason-count');
            const text = reasonInput ? reasonInput.value : '';
            if (countEl) countEl.innerText = text.length + ' / 250';
            refreshAppLivePreview();
        }

        function toggleAppSubstituteField(show) {
            const container = document.getElementById('app-substitute-container');
            if (container) container.style.display = show ? 'block' : 'none';
            refreshAppLivePreview();
        }

        function toggleAppLivePreview() {
            const box = document.getElementById('app-live-preview-box');
            const icon = document.getElementById('app-preview-toggle-icon');
            if (!box) return;
            const isHidden = (box.style.display === 'none');
            box.style.display = isHidden ? 'block' : 'none';
            if (icon) icon.style.transform = isHidden ? 'rotate(0deg)' : 'rotate(180deg)';
        }

        function refreshAppLivePreview() {
            const pInst = document.getElementById('prev-inst-name');
            const pDate = document.getElementById('prev-date');
            const pFrom = document.getElementById('prev-from-name');
            const pDept = document.getElementById('prev-from-dept');
            const pSubj = document.getElementById('prev-subject-type');
            const pReason = document.getElementById('prev-reason-text');

            const nameEl = document.getElementById('profile-name');
            const teacherName = (nameEl && nameEl.textContent !== 'Loading...') ? nameEl.textContent : 'Teacher';
            const deptEl = document.getElementById('prof-dept');
            const teacherDept = (deptEl && deptEl.textContent !== 'Loading...') ? deptEl.textContent : 'Department';
            const collegeName = window.sessionInstituteName || 'College Administration';
            const appType = document.getElementById('app-type')?.value || 'Casual Leave';
            const reason = document.getElementById('app-reason')?.value || 'Reason for application...';

            if (pInst) pInst.innerText = collegeName;
            if (pDate) pDate.innerText = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
            if (pFrom) pFrom.innerText = teacherName;
            if (pDept) pDept.innerText = teacherDept;
            if (pSubj) pSubj.innerText = appType;
            if (pReason) pReason.innerText = `"${reason}"`;
        }

        // --- PDF GENERATION & LOCAL PERSISTENCE ---
        async function generateTeacherApplicationPDF(action = 'download') {
            const btn = action === 'share' ? document.getElementById('btn-share-app') : document.getElementById('btn-generate-app');
            const type = document.getElementById('app-type')?.value || 'Casual Leave';
            const startDate = document.getElementById('app-start-date')?.value;
            const endDate = document.getElementById('app-end-date')?.value;
            const reason = (document.getElementById('app-reason')?.value || '').trim();
            const substitute = (document.getElementById('app-substitute')?.value || '').trim();
            const hasSubstitute = document.getElementById('app-toggle-substitute')?.checked && !!substitute;
            
            if (!reason) {
                showToast("Please provide a reason for the application.", "error");
                return;
            }
            if (!startDate || !endDate) {
                showToast("Please select valid leave dates.", "error");
                return;
            }
            
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i data-lucide="loader" class="fa-spin" size="16"></i> <span>Generating...</span>';
                if (window.lucide) window.lucide.createIcons();
            }
            
            try {
                // Populate PDF Template
                const now = new Date();
                const dateStr = now.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
                document.getElementById('pdf-date').textContent = dateStr;
                
                const refYear = now.getFullYear();
                const refMonth = String(now.getMonth() + 1).padStart(2, '0');
                const randomId = Math.floor(100 + Math.random() * 900);
                document.getElementById('pdf-ref-no').textContent = `APP/${refYear}/${refMonth}/${randomId}`;

                const nameEl = document.getElementById('profile-name');
                const teacherName = (nameEl && nameEl.textContent !== 'Loading...') ? nameEl.textContent : 'Teacher';
                
                const deptEl = document.getElementById('prof-dept');
                const teacherDept = (deptEl && deptEl.textContent !== 'Loading...') ? deptEl.textContent : 'Department';
                
                let collegeName = window.sessionInstituteName || 'COLLEGE ADMINISTRATION';
                let designation = 'Assistant Professor';
                let employeeId = 'N/A';
                
                if (typeof sessionProfileId !== 'undefined' && sessionProfileId && window.supabaseClient) {
                    const { data: roleData } = await supabaseClient
                        .from('staff_admissions')
                        .select('role, employee_code, register_no')
                        .eq('profile_id', sessionProfileId)
                        .is('deleted_at', null)
                        .maybeSingle();
                        
                    if (roleData) {
                        if (roleData.role) {
                            designation = roleData.role.replace(/_/g, ' ')
                                .toLowerCase()
                                .split(' ')
                                .map(w => w.charAt(0).toUpperCase() + w.slice(1))
                                .join(' ');
                        }
                        if (roleData.employee_code) {
                            employeeId = roleData.employee_code;
                        } else if (roleData.register_no) {
                            employeeId = roleData.register_no;
                        }
                    }
                }
                
                document.getElementById('pdf-to-college').textContent = collegeName;
                document.getElementById('pdf-to-college-body').textContent = collegeName;
                document.getElementById('pdf-from-name').textContent = teacherName;
                document.getElementById('pdf-sign-name').textContent = teacherName;
                document.getElementById('pdf-from-desig').textContent = designation;
                document.getElementById('pdf-sign-desig').textContent = `${designation}, ${teacherDept}`;
                document.getElementById('pdf-from-empid').textContent = employeeId;
                document.getElementById('pdf-from-dept').textContent = teacherDept;
                
                document.getElementById('pdf-subject-type').textContent = type;
                document.getElementById('pdf-type-inline').textContent = type;
                
                const d1 = new Date(startDate + 'T00:00:00');
                const d2 = new Date(endDate + 'T00:00:00');
                const startFmt = d1.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                const endFmt = d2.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                const diffDays = Math.ceil(Math.abs(d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
                const durationStr = diffDays === 1 ? '1 Day' : `${diffDays} Days`;

                document.getElementById('pdf-start-date').textContent = startFmt;
                document.getElementById('pdf-end-date').textContent = endFmt;
                document.getElementById('pdf-duration-inline').textContent = durationStr;
                document.getElementById('pdf-reason').textContent = reason;

                // Lecture adjustment handling
                const subPara = document.getElementById('pdf-substitute-para');
                const subText = document.getElementById('pdf-substitute-text');
                if (hasSubstitute && subPara && subText) {
                    subPara.style.display = 'block';
                    subText.textContent = substitute;
                } else if (subPara) {
                    subPara.style.display = 'none';
                }
                
                // Show PDF container for rendering
                const templateParent = document.getElementById('pdf-template').parentElement;
                templateParent.style.display = 'block';
                
                const element = document.getElementById('pdf-template');
                const opt = {
                    margin:       15,
                    filename:     `${teacherName.replace(/\s+/g, '_')}_${type.replace(/\s+/g, '_')}_${startDate}.pdf`,
                    image:        { type: 'jpeg', quality: 0.98 },
                    html2canvas:  { scale: 2, useCORS: true },
                    jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
                };
                
                if (typeof html2pdf !== 'undefined') {
                    if (action === 'share') {
                        if (window.flutter_inappwebview && window.flutter_inappwebview.callHandler) {
                            const pdfBase64 = await html2pdf().set(opt).from(element).outputPdf('datauristring');
                            window.flutter_inappwebview.callHandler('downloadOrSharePDF', pdfBase64, opt.filename, true);
                            showToast("Opening Share Menu...", "success");
                        } else {
                            const pdfBlob = await html2pdf().set(opt).from(element).output('blob');
                            const file = new File([pdfBlob], opt.filename, { type: 'application/pdf' });
                            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                                try {
                                    await navigator.share({
                                        files: [file],
                                        title: opt.filename,
                                        text: `Formal ${type} application (${startFmt} - ${endFmt}) by ${teacherName}.`
                                    });
                                    showToast("Application Shared Successfully!", "success");
                                } catch (e) {
                                    if (e.name !== 'AbortError') {
                                        console.error('Share failed:', e);
                                        showToast("Sharing failed. Downloading PDF instead...", "info");
                                        await html2pdf().set(opt).from(element).save();
                                    }
                                }
                            } else {
                                showToast("Direct sharing unsupported. Downloading PDF...", "info");
                                await html2pdf().set(opt).from(element).save();
                            }
                        }
                    } else {
                        if (window.flutter_inappwebview && window.flutter_inappwebview.callHandler) {
                            const pdfBase64 = await html2pdf().set(opt).from(element).outputPdf('datauristring');
                            window.flutter_inappwebview.callHandler('downloadOrSharePDF', pdfBase64, opt.filename, false);
                            showToast("Opening Application PDF...", "success");
                        } else {
                            await html2pdf().set(opt).from(element).save();
                            showToast("Application PDF Downloaded!", "success");
                        }
                    }

                    // Save to local storage history
                    saveApplicationToHistory({
                        id: 'app_' + Date.now(),
                        type: type,
                        startDate: startDate,
                        endDate: endDate,
                        durationStr: durationStr,
                        reason: reason,
                        substitute: hasSubstitute ? substitute : '',
                        generatedAt: new Date().toISOString()
                    });

                } else {
                    showToast("PDF rendering engine not loaded.", "error");
                }
            } catch (err) {
                console.error("PDF generation error:", err);
                showToast("Failed to generate application: " + (err.message || 'Error'), "error");
            } finally {
                document.getElementById('pdf-template').parentElement.style.display = 'none';
                if (btn) {
                    btn.disabled = false;
                    if (action === 'share') {
                        btn.innerHTML = '<i class="fab fa-whatsapp" style="font-size: 16px;"></i> <span>Share PDF</span>';
                    } else {
                        btn.innerHTML = '<i data-lucide="download" size="16"></i> <span>Download PDF</span>';
                    }
                    if (window.lucide) window.lucide.createIcons();
                }
            }
        }

        // --- LOCAL STORAGE HISTORY FUNCTIONS ---
        function saveApplicationToHistory(appObj) {
            try {
                let history = JSON.parse(localStorage.getItem('_teacher_recent_applications') || '[]');
                history.unshift(appObj);
                if (history.length > 20) history = history.slice(0, 20); // Keep last 20
                localStorage.setItem('_teacher_recent_applications', JSON.stringify(history));
                window._cachedRecentApplications = history;
                updateAppHistoryBadge();
            } catch (e) {
                console.error("Failed to save application history:", e);
            }
        }

        function loadApplicationHistory() {
            try {
                const history = JSON.parse(localStorage.getItem('_teacher_recent_applications') || '[]');
                window._cachedRecentApplications = history;
                updateAppHistoryBadge();
            } catch (e) {
                window._cachedRecentApplications = [];
            }
        }

        function updateAppHistoryBadge() {
            const count = (window._cachedRecentApplications || []).length;
            const tabTitle = document.getElementById('app-history-tab-title');
            if (tabTitle) {
                tabTitle.innerText = count > 0 ? `Recent History (${count})` : 'Recent History';
            }
        }

        function renderApplicationHistory() {
            const container = document.getElementById('app-history-cards-container');
            if (!container) return;

            const list = window._cachedRecentApplications || [];

            if (list.length === 0) {
                container.innerHTML = `
                    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 48px 16px; text-align: center; background: #ffffff; border-radius: 14px; border: 1.5px dashed #e2e8f0;">
                        <div style="width: 44px; height: 44px; border-radius: 12px; background: #f8fafc; display: grid; place-items: center; margin-bottom: 10px; color: #94a3b8;">
                            <i data-lucide="file-text" size="22"></i>
                        </div>
                        <h4 style="margin: 0 0 4px 0; font-size: 13.5px; font-weight: 800; color: #1e293b;">No Recent Applications</h4>
                        <p style="margin: 0; font-size: 11.5px; font-weight: 600; color: #64748b; max-width: 230px;">Applications generated in this session will appear here for fast re-download.</p>
                    </div>
                `;
                if (window.lucide) window.lucide.createIcons();
                return;
            }

            let html = '<div style="display: flex; flex-direction: column; gap: 9px;">';
            list.forEach(item => {
                const genDate = new Date(item.generatedAt);
                const dStr = genDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                const tStr = genDate.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true });

                const sDate = new Date(item.startDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                const eDate = new Date(item.endDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

                html += `
                    <div style="background: #ffffff; border: 1.5px solid #ececec; border-radius: 12px; padding: 11px 13px; box-shadow: 0 2px 6px rgba(60,50,0,.03);">
                        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
                            <span style="font-size: 11px; font-weight: 800; background: #eef2ff; color: #4338ca; border: 1px solid #c7d2fe; padding: 2px 8px; border-radius: 6px;">
                                ${item.type}
                            </span>
                            <span style="font-size: 11px; font-weight: 600; color: #94a3b8;">
                                ${dStr} at ${tStr}
                            </span>
                        </div>
                        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px;">
                            <div style="font-size: 13px; font-weight: 800; color: #1e293b;">
                                📅 ${sDate} ${item.startDate !== item.endDate ? ' - ' + eDate : ''} (${item.durationStr})
                            </div>
                        </div>
                        <div style="font-size: 12px; font-weight: 600; color: #64748b; margin-bottom: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                            "${item.reason}"
                        </div>
                        <div style="display: flex; gap: 8px; border-top: 1px solid #f1f5f9; padding-top: 8px;">
                            <button type="button" onclick="loadSavedApplicationToForm('${item.id}')" style="flex: 1; height: 32px; border-radius: 8px; background: #f8fafc; border: 1.5px solid var(--border); font-size: 11.5px; font-weight: 800; color: var(--slate); cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 5px;">
                                <i data-lucide="edit-3" size="13"></i>
                                <span>Load to Form</span>
                            </button>
                        </div>
                    </div>
                `;
            });
            html += '</div>';

            container.innerHTML = html;
            if (window.lucide) window.lucide.createIcons();
        }

        function loadSavedApplicationToForm(appId) {
            const list = window._cachedRecentApplications || [];
            const item = list.find(a => a.id === appId);
            if (!item) return;

            setApplicationType(item.type);
            const startInput = document.getElementById('app-start-date');
            const endInput = document.getElementById('app-end-date');
            const reasonInput = document.getElementById('app-reason');
            const subInput = document.getElementById('app-substitute');
            const subToggle = document.getElementById('app-toggle-substitute');

            if (startInput) startInput.value = item.startDate;
            if (endInput) endInput.value = item.endDate;
            if (reasonInput) reasonInput.value = item.reason;
            if (item.substitute && subInput && subToggle) {
                subToggle.checked = true;
                subInput.value = item.substitute;
                toggleAppSubstituteField(true);
            } else if (subToggle) {
                subToggle.checked = false;
                toggleAppSubstituteField(false);
            }

            calculateApplicationDuration();
            updateAppReasonCount();
            switchApplicationTab('create');
            showToast("Application loaded into form!", "info");
        }

        function clearApplicationHistory() {
            if (!confirm("Clear your local application history?")) return;
            localStorage.removeItem('_teacher_recent_applications');
            window._cachedRecentApplications = [];
            updateAppHistoryBadge();
            renderApplicationHistory();
            showToast("History cleared", "info");
        }

        // Global Window Bindings
        window.openApplicationHub = openApplicationHub;
        window.switchApplicationTab = switchApplicationTab;
        window.setApplicationType = setApplicationType;
        window.calculateApplicationDuration = calculateApplicationDuration;
        window.setAppDateShortcut = setAppDateShortcut;
        window.setAppReasonPreset = setAppReasonPreset;
        window.updateAppReasonCount = updateAppReasonCount;
        window.toggleAppSubstituteField = toggleAppSubstituteField;
        window.toggleAppLivePreview = toggleAppLivePreview;
        window.refreshAppLivePreview = refreshAppLivePreview;
        window.showAppPreviewModal = showAppPreviewModal;
        window.closeAppPreviewModal = closeAppPreviewModal;
        window.generateTeacherApplicationPDF = generateTeacherApplicationPDF;
        window.loadApplicationHistory = loadApplicationHistory;
        window.renderApplicationHistory = renderApplicationHistory;
        window.loadSavedApplicationToForm = loadSavedApplicationToForm;
        window.clearApplicationHistory = clearApplicationHistory;

        // Show Gate Pass FAB only on Home dashboard
        document.addEventListener('DOMContentLoaded', () => {
            const dash = document.getElementById('dashboard-screen');
            const fab = document.getElementById('gp-fab-btn');
            if (dash && fab) {
                const gpObserver = new MutationObserver(() => {
                    if (dash.style.display !== 'none') {
                        fab.style.display = 'flex';
                    } else {
                        fab.style.display = 'none';
                    }
                });
                gpObserver.observe(dash, { attributes: true, attributeFilter: ['style'] });
                // Initial check
                if (dash.style.display !== 'none') {
                    fab.style.display = 'flex';
                } else {
                    fab.style.display = 'none';
                }
            }
        });
        // ==========================================
        // LECTURE VIDEOS LOGIC (Unified Clean Flow)
        // ==========================================
        let editingVideoId = null;
        window.currentSelectedLectureVideo = null;
        window.currentVideoUnitsList = [];

        function openVideosHub() {
            smartPush('videos-hub');
            document.getElementById('dashboard-screen').style.display = 'none';
            document.getElementById('videos-hub').style.display = 'block';
            document.getElementById('bottom-nav').style.display = 'none';
            loadAssignmentsForVideos();
        }

        async function loadAssignmentsForVideos() {
            try {
                let assignments = await fetchTeacherAssignments();
                assignments = assignments.filter(a => a.status === 'ACTIVE');
                
                const grid = document.getElementById('video-assignment-grid');
                if (!grid) return;
                
                grid.innerHTML = '';
                
                assignments.forEach(a => {
                    const title = a.subjects?.subject_name || 'Unknown Subject';
                    const className = a.classes?.class_name || 'Class';
                    const sem = a.semesters?.semester_name || 'N/A';
                    const batchName = a.batches?.batch_name || 'All Batches';
                    
                    const card = document.createElement('div');
                    card.className = 'subject-sel-card';
                    card.setAttribute('data-id', a.id);
                    card.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; background: white; border: 1.5px solid var(--border); border-radius: 12px; cursor: pointer; transition: all 0.15s; box-shadow: 0 1px 3px rgba(0,0,0,0.02); min-height: 48px; box-sizing: border-box;';
                    
                    card.innerHTML = `
                        <div style="display: flex; align-items: center; gap: 8px; overflow: hidden; flex: 1;">
                            <div style="width: 28px; height: 28px; border-radius: 8px; background: #fdf2f8; color: #db2777; display: grid; place-items: center; flex-shrink: 0; font-size: 11px;">
                                <i class="fa-solid fa-video"></i>
                            </div>
                            <div style="overflow: hidden; flex: 1;">
                                <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 13px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</h4>
                                    <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #ec4899, #f43f5e); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase; flex-shrink: 0;">${batchName}</span>
                                </div>
                                <span style="font-size: 10px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block; margin-top: 1px;">${className}${sem ? ' • ' + sem : ''}</span>
                            </div>
                        </div>
                        <div class="sel-indicator" style="width: 18px; height: 18px; border-radius: 50%; border: 2px solid #cbd5e1; display: grid; place-items: center; margin-left: 8px; flex-shrink: 0;"></div>
                    `;
                    
                    card.onclick = () => {
                        grid.querySelectorAll('.subject-sel-card').forEach(c => {
                            c.style.borderColor = 'var(--border)';
                            c.style.background = 'white';
                            const h4 = c.querySelector('h4');
                            if (h4) h4.style.color = 'var(--slate)';
                            const ind = c.querySelector('.sel-indicator');
                            if (ind) {
                                ind.style.borderColor = '#cbd5e1';
                                ind.style.background = 'transparent';
                                ind.innerHTML = '';
                            }
                        });
                        
                        card.style.borderColor = '#db2777';
                        card.style.background = 'rgba(219, 39, 119, 0.04)';
                        const cardH4 = card.querySelector('h4');
                        if (cardH4) cardH4.style.color = '#db2777';
                        const selInd = card.querySelector('.sel-indicator');
                        if (selInd) {
                            selInd.style.borderColor = '#db2777';
                            selInd.style.background = '#db2777';
                            selInd.innerHTML = '<i data-lucide="check" size="12" color="white" stroke-width="3.5"></i>';
                            lucide.createIcons();
                        }
                        
                        const triggerContent = document.getElementById('video-assignment-trigger-content');
                        if (triggerContent) {
                            triggerContent.innerHTML = `
                                <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 13px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</h4>
                                    <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #ec4899, #f43f5e); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase; flex-shrink: 0;">${batchName}</span>
                                </div>
                                <span style="font-size: 10.5px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${className}${sem ? ' • ' + sem : ''}</span>
                            `;
                        }
                        
                        document.getElementById('video-assignment').value = a.id;
                        document.getElementById('video-assignment-subject').value = a.subject_id;
                        document.getElementById('video-assignment-batch').value = a.batch_id || '';
                        const yearInp = document.getElementById('video-assignment-academic-year');
                        if (yearInp) yearInp.value = a.academic_year_id || '';
                        document.getElementById('video-unit').value = '';
                        
                        const promptEl = document.getElementById('video-select-subject-prompt');
                        if (promptEl) promptEl.style.display = 'none';
                        const contentWrapper = document.getElementById('video-subject-content-wrapper');
                        if (contentWrapper) contentWrapper.style.display = 'block';

                        toggleGridModal('video-assignment-grid-wrapper');
                        loadUnitsForVideos();
                    };
                    grid.appendChild(card);
                });

                // If assignment was already selected
                const currentAssignId = document.getElementById('video-assignment')?.value;
                const promptEl = document.getElementById('video-select-subject-prompt');
                const contentWrapper = document.getElementById('video-subject-content-wrapper');

                if (currentAssignId) {
                    const targetAssignment = assignments.find(x => x.id == currentAssignId);
                    if (targetAssignment) {
                        if (promptEl) promptEl.style.display = 'none';
                        if (contentWrapper) contentWrapper.style.display = 'block';

                        const triggerContent = document.getElementById('video-assignment-trigger-content');
                        if (triggerContent) {
                            const title = targetAssignment.subjects?.subject_name || 'Unknown Subject';
                            const className = targetAssignment.classes?.class_name || 'Class';
                            const sem = targetAssignment.semesters?.semester_name || 'N/A';
                            const batchName = targetAssignment.batches?.batch_name || 'All Batches';
                            triggerContent.innerHTML = `
                                <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
                                    <h4 style="margin: 0; font-size: 13px; color: var(--slate); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${title}</h4>
                                    <span style="font-size: 9px; font-weight: 800; background: linear-gradient(135deg, #ec4899, #f43f5e); color: white; padding: 2px 4px; border-radius: 4px; text-transform: uppercase; flex-shrink: 0;">${batchName}</span>
                                </div>
                                <span style="font-size: 10.5px; font-weight: 600; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${className}${sem ? ' • ' + sem : ''}</span>
                            `;
                        }

                        const targetCard = grid.querySelector(`.subject-sel-card[data-id="${targetAssignment.id}"]`);
                        const yearInp = document.getElementById('video-assignment-academic-year');
                        if (yearInp) yearInp.value = targetAssignment.academic_year_id || '';
                        if (targetCard) {
                            targetCard.style.borderColor = '#db2777';
                            targetCard.style.background = 'rgba(219, 39, 119, 0.04)';
                            targetCard.querySelector('h4').style.color = '#db2777';
                            const ind = targetCard.querySelector('.sel-indicator');
                            if (ind) {
                                ind.style.borderColor = '#db2777';
                                ind.style.background = '#db2777';
                                ind.innerHTML = '<i data-lucide="check" size="12" color="white" stroke-width="3.5"></i>';
                            }
                        }
                        loadUnitsForVideos();
                    }
                } else {
                    if (promptEl) promptEl.style.display = 'block';
                    if (contentWrapper) contentWrapper.style.display = 'none';
                }
                
                lucide.createIcons();
            } catch (e) {
                console.error("Failed to load assignments for videos", e);
                showToast("Failed to load assignments", "error");
            }
        }

        async function loadUnitsForVideos() {
            const assignmentId = document.getElementById('video-assignment').value;
            const container = document.getElementById('video-units-slider-container');
            const countPill = document.getElementById('unit-video-count-pill');
            if (!assignmentId || !container) return;

            container.innerHTML = '<div style="font-size: 11px; color: var(--text-muted); padding: 4px 6px;">Loading units...</div>';

            try {
                let assignments = await fetchTeacherAssignments();
                const assign = assignments.find(x => x.id == assignmentId);
                if (!assign) return;

                let [unitsRes, videosRes] = await Promise.all([
                    supabaseClient.from('syllabus_units')
                        .select('id, unit_no, unit_name')
                        .eq('subject_id', assign.subject_id)
                        .is('deleted_at', null)
                        .order('unit_no', { ascending: true }),
                    supabaseClient.from('lecture_videos')
                        .select('unit_id')
                        .eq('teacher_assignment_id', assignmentId)
                        .is('deleted_at', null)
                ]);

                let units = unitsRes.data || [];
                // Blueprint Fallback if needed
                if (!units || units.length === 0) {
                    const { data: sysUnits } = await supabaseClient
                        .from('system_syllabus_units')
                        .select('id, unit_no, unit_name')
                        .eq('subject_id', assign.subject_id)
                        .order('unit_no', { ascending: true });
                    if (sysUnits && sysUnits.length > 0) units = sysUnits;
                }

                window.currentVideoUnitsList = units;

                const videoUnitIds = new Set((videosRes.data || []).map(v => v.unit_id));

                if (countPill) {
                    countPill.textContent = `${videoUnitIds.size}/${units.length} recorded`;
                }

                if (units.length === 0) {
                    container.innerHTML = '<div style="font-size: 11px; color: var(--text-muted); padding: 4px 6px;">No units found for this subject.</div>';
                    document.getElementById('video-unit').value = '';
                    const banner = document.getElementById('video-selected-unit-banner');
                    if (banner) banner.style.display = 'none';
                    checkExistingVideo();
                    return;
                }

                container.innerHTML = '';
                let currentUnitVal = document.getElementById('video-unit').value;
                let targetUnitId = currentUnitVal && units.some(u => u.id === currentUnitVal) ? currentUnitVal : units[0].id;

                units.forEach(u => {
                    const isSelected = u.id === targetUnitId;
                    const hasVideo = videoUnitIds.has(u.id);
                    const pill = document.createElement('button');
                    pill.type = 'button';
                    pill.className = `demo-tab ${isSelected ? 'active' : ''}`;
                    pill.setAttribute('data-unit-id', u.id);
                    pill.style.cssText = `white-space: nowrap; padding: 5px 12px; border-radius: 8px; font-size: 11.5px; font-weight: 700; cursor: pointer; transition: all 0.15s; display: inline-flex; align-items: center; gap: 6px; border: 1.5px solid ${isSelected ? '#db2777' : 'var(--border)'}; background: ${isSelected ? 'linear-gradient(135deg, #ec4899, #f43f5e)' : '#ffffff'}; color: ${isSelected ? '#ffffff' : 'var(--slate)'};`;

                    const unitLabel = u.unit_name.toLowerCase().startsWith('unit') ? u.unit_name : `Unit ${u.unit_no}: ${u.unit_name}`;

                    pill.innerHTML = `
                        <span style="max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${unitLabel}</span>
                        ${hasVideo ? `<i class="fa-solid fa-circle-check" style="font-size: 10px; color: ${isSelected ? '#ffffff' : '#10b981'};"></i>` : ''}
                    `;

                    pill.onclick = () => {
                        container.querySelectorAll('.demo-tab').forEach(b => {
                            b.classList.remove('active');
                            b.style.border = '1.5px solid var(--border)';
                            b.style.background = '#ffffff';
                            b.style.color = 'var(--slate)';
                            const icon = b.querySelector('.fa-circle-check');
                            if (icon) icon.style.color = '#10b981';
                        });

                        pill.classList.add('active');
                        pill.style.border = '1.5px solid #db2777';
                        pill.style.background = 'linear-gradient(135deg, #ec4899, #f43f5e)';
                        pill.style.color = '#ffffff';
                        const activeIcon = pill.querySelector('.fa-circle-check');
                        if (activeIcon) activeIcon.style.color = '#ffffff';

                        document.getElementById('video-unit').value = u.id;
                        checkExistingVideo();
                    };

                    container.appendChild(pill);
                });

                document.getElementById('video-unit').value = targetUnitId;
                checkExistingVideo();

            } catch (e) {
                console.error("Failed to load units for lecture videos", e);
                container.innerHTML = '<div style="font-size: 11px; color: #ef4444; padding: 4px 6px;">Failed to load units</div>';
            }
        }

        async function checkExistingVideo() {
            const assignmentId = document.getElementById('video-assignment')?.value;
            const unitId = document.getElementById('video-unit')?.value;

            const viewCard = document.getElementById('video-view-card');
            const formBox = document.getElementById('video-form-box');
            if (!viewCard || !formBox) return;

            resetVideoForm();

            if (!assignmentId || !unitId) {
                viewCard.style.display = 'none';
                formBox.style.display = 'none';
                const banner = document.getElementById('video-selected-unit-banner');
                if (banner) banner.style.display = 'none';
                return;
            }

            // Look up exact unit details
            const currentUnit = (window.currentVideoUnitsList || []).find(u => u.id === unitId);
            const unitNoText = currentUnit ? `UNIT ${currentUnit.unit_no}` : 'UNIT';
            const unitNameText = currentUnit ? currentUnit.unit_name : 'Selected Unit';
            const unitLabel = currentUnit ? (currentUnit.unit_name.toLowerCase().startsWith('unit') ? currentUnit.unit_name : `Unit ${currentUnit.unit_no}: ${currentUnit.unit_name}`) : 'Unit';

            // Update Selected Unit Header Banner
            const banner = document.getElementById('video-selected-unit-banner');
            if (banner) {
                banner.style.display = 'flex';
                const badge = document.getElementById('video-selected-unit-badge');
                if (badge) badge.textContent = unitNoText;
                const title = document.getElementById('video-selected-unit-title');
                if (title) title.textContent = unitNameText;
            }

            // Update badge on View Card and Form
            const viewUnitBadge = document.getElementById('video-view-unit-badge');
            if (viewUnitBadge) viewUnitBadge.textContent = unitLabel;

            const formUnitTag = document.getElementById('video-form-unit-tag');
            if (formUnitTag) formUnitTag.textContent = unitLabel;

            const titleInp = document.getElementById('video-title');
            if (titleInp && !titleInp.value) {
                titleInp.placeholder = `e.g., ${unitNameText} Lecture`;
            }

            try {
                const { data, error } = await supabaseClient
                    .from('lecture_videos')
                    .select('id, video_title, video_url, is_exam_important, created_at')
                    .eq('teacher_assignment_id', assignmentId)
                    .eq('unit_id', unitId)
                    .is('deleted_at', null)
                    .limit(1);

                if (error) throw error;

                if (data && data.length > 0) {
                    const video = data[0];
                    window.currentSelectedLectureVideo = video;

                    document.getElementById('video-view-title').textContent = video.video_title || 'Untitled Lecture Video';
                    document.getElementById('video-view-url-text').textContent = video.video_url || '';
                    document.getElementById('video-view-open-link').href = video.video_url || '#';

                    const examBadge = document.getElementById('video-view-exam-badge');
                    if (examBadge) {
                        examBadge.style.display = video.is_exam_important ? 'inline-flex' : 'none';
                    }

                    viewCard.style.display = 'block';
                    formBox.style.display = 'none';
                } else {
                    window.currentSelectedLectureVideo = null;
                    viewCard.style.display = 'none';
                    formBox.style.display = 'block';
                    
                    document.getElementById('video-form-heading').innerText = 'Add Lecture Video';
                    document.getElementById('video-form-cancel-btn').style.display = 'none';
                    document.getElementById('vbtn-text').innerText = 'Save Lecture Video';
                    document.getElementById('vsave-btn').style.background = 'linear-gradient(135deg, #ec4899, #f43f5e)';
                }

                lucide.createIcons();
            } catch (e) {
                console.error("Error checking lecture video", e);
            }
        }

        function startEditCurrentVideo() {
            const video = window.currentSelectedLectureVideo;
            if (!video) return;

            editingVideoId = video.id;
            document.getElementById('video-view-card').style.display = 'none';
            document.getElementById('video-form-box').style.display = 'block';

            document.getElementById('video-form-heading').innerText = 'Edit Lecture Video';
            document.getElementById('video-form-cancel-btn').style.display = 'inline-block';
            document.getElementById('video-title').value = video.video_title || '';
            document.getElementById('video-link').value = video.video_url || '';
            document.getElementById('video-exam-important').checked = video.is_exam_important === true;

            document.getElementById('vbtn-text').innerText = 'Update Lecture Video';
            document.getElementById('vsave-btn').style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
            
            lucide.createIcons();
        }

        function cancelVideoEdit() {
            resetVideoForm();
            checkExistingVideo();
        }

        function resetVideoForm() {
            editingVideoId = null;
            const titleEl = document.getElementById('video-title');
            if (titleEl) titleEl.value = '';
            const linkEl = document.getElementById('video-link');
            if (linkEl) linkEl.value = '';
            const examEl = document.getElementById('video-exam-important');
            if (examEl) examEl.checked = false;
            const msgEl = document.getElementById('vurl-validation-msg');
            if (msgEl) msgEl.style.display = 'none';
            const cancelBtn = document.getElementById('video-form-cancel-btn');
            if (cancelBtn) cancelBtn.style.display = 'none';
            const btnText = document.getElementById('vbtn-text');
            if (btnText) btnText.innerText = 'Save Lecture Video';
            const saveBtn = document.getElementById('vsave-btn');
            if (saveBtn) saveBtn.style.background = 'linear-gradient(135deg, #ec4899, #f43f5e)';
        }

        async function saveVideo() {
            const assignmentId = document.getElementById('video-assignment')?.value;
            const unitId = document.getElementById('video-unit')?.value;
            const title = document.getElementById('video-title')?.value?.trim();
            let link = document.getElementById('video-link')?.value?.trim();
            const isExamImportant = document.getElementById('video-exam-important')?.checked === true;

            if (!assignmentId || !unitId) {
                showToast("Please select a subject and unit", "error");
                return;
            }
            if (!title) {
                showToast("Please enter a video title", "error");
                document.getElementById('video-title')?.focus();
                return;
            }
            if (!link) {
                showToast("Please enter a video URL", "error");
                document.getElementById('video-link')?.focus();
                return;
            }

            if (!link.startsWith('http://') && !link.startsWith('https://')) {
                link = 'https://' + link;
            }

            const btn = document.getElementById('vsave-btn');
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
            btn.disabled = true;

            try {
                if (editingVideoId) {
                    const { error } = await supabaseClient.functions.invoke('api', {
                        body: {
                            action: 'update_video',
                            id: editingVideoId,
                            video_title: title,
                            video_url: link,
                            is_exam_important: isExamImportant
                        }
                    });
                    if (error) throw error;
                    showToast("Lecture video updated successfully");
                } else {
                    let academicYearId = document.getElementById('video-assignment-academic-year')?.value;
                    const subjectId = document.getElementById('video-assignment-subject')?.value;
                    const batchId = document.getElementById('video-assignment-batch')?.value || null;

                    if (!academicYearId && window.teacherAssignments) {
                        const targetAssign = window.teacherAssignments.find(a => a.id === assignmentId);
                        if (targetAssign) academicYearId = targetAssign.academic_year_id || null;
                    }

                    const { error } = await supabaseClient.functions.invoke('api', {
                        body: {
                            action: 'create_video',
                            institute_id: sessionInstituteId,
                            academic_year_id: academicYearId,
                            teacher_assignment_id: assignmentId,
                            batch_id: batchId,
                            subject_id: subjectId,
                            unit_id: unitId,
                            video_title: title,
                            video_url: link,
                            is_exam_important: isExamImportant
                        }
                    });
                    if (error) throw error;

                    if (window._unitComplianceMap && window._unitComplianceMap[unitId]) {
                        window._unitComplianceMap[unitId].videosCount = (window._unitComplianceMap[unitId].videosCount || 0) + 1;
                    }

                    try {
                        if (sessionProfileId) sessionStorage.removeItem('home_tasks_cache_' + sessionProfileId);
                        if (typeof window.loadHomeSliderCardsData === 'function') window.loadHomeSliderCardsData(true);
                    } catch(e) {}

                    // Award points for unit video (single time per unit)
                    try {
                        const assignCtx = typeof getAssignmentContext === 'function' ? getAssignmentContext(assignmentId) : {};
                        if (typeof awardTeacherPoints === 'function') {
                            awardTeacherPoints(
                                'UNIT_VIDEO',
                                5,
                                unitId,
                                `video_${unitId}`,
                                `Lecture Video: ${title}`,
                                assignCtx
                            );
                        }
                    } catch (pe) {
                        console.warn('Video points hook error:', pe);
                    }

                    showToast("Lecture video saved successfully");
                }

                resetVideoForm();
                await loadUnitsForVideos();
            } catch (err) {
                console.error("Save video error:", err);
                showToast(err.message || "Failed to save video", "error");
            } finally {
                btn.innerHTML = '<i id="vbtn-icon" data-lucide="save" size="14"></i> <span id="vbtn-text">Save Lecture Video</span>';
                btn.disabled = false;
                lucide.createIcons();
            }
        }

        async function deleteCurrentSelectedVideo() {
            const video = window.currentSelectedLectureVideo;
            if (!video) return;

            if (!confirm(`Are you sure you want to delete "${video.video_title}"?`)) return;

            try {
                const { error } = await supabaseClient.functions.invoke('api', {
                    body: {
                        action: 'delete_video',
                        id: video.id
                    }
                });
                if (error) throw error;

                const unitId = document.getElementById('video-unit')?.value;
                if (window._unitComplianceMap && unitId && window._unitComplianceMap[unitId]) {
                    window._unitComplianceMap[unitId].videosCount = Math.max(0, (window._unitComplianceMap[unitId].videosCount || 1) - 1);
                }

                try {
                    if (sessionProfileId) sessionStorage.removeItem('home_tasks_cache_' + sessionProfileId);
                    if (typeof window.loadHomeSliderCardsData === 'function') window.loadHomeSliderCardsData(true);
                } catch(e) {}

                showToast("Lecture video deleted successfully", "success");
                window.currentSelectedLectureVideo = null;
                await loadUnitsForVideos();
            } catch (e) {
                console.error(e);
                showToast("Failed to delete video", "error");
            }
        }

        // =========================================================================
        // FACULTY POINTS, GAMIFICATION & SEMESTER-WISE LEADERBOARD ENGINE
        // =========================================================================
        let currentLeaderboardScope = 'all'; // 'all', 'dept', 'battle'
        let _pointsLeaderboardCache = {};
        let _pointsCacheTimestamp = 0;

        function getAssignmentContext(assignmentId) {
            if (!assignmentId) return {};
            const assigns = window.teacherAssignments || (typeof teacherCache !== 'undefined' && teacherCache.assignments) || [];
            const a = assigns.find(x => String(x.id) === String(assignmentId));
            if (a) {
                let semNum = null;
                if (a.semesters && a.semesters.semester_name) {
                    const match = a.semesters.semester_name.match(/\d+/);
                    if (match) semNum = parseInt(match[0], 10);
                } else if (a.semesters && a.semesters.semester_number) {
                    semNum = a.semesters.semester_number;
                }
                return {
                    department_id: a.department_id || (a.departments && a.departments.id) || window.currentTeacherDepartmentId || null,
                    semester_id: a.semester_id || null,
                    semester_number: semNum,
                    academic_year_id: a.academic_year_id || null
                };
            }
            return {
                department_id: window.currentTeacherDepartmentId || null
            };
        }

        function updateWalletDisplay(pts) {
            const count = Math.max(0, parseInt(pts, 10) || 0);
            window.currentTeacherPoints = count;
            try {
                localStorage.setItem('cached_teacher_wallet_points', String(count));
            } catch(e) {}
            
            // 1. Top navbar balance and any home points badges
            const walEls = document.querySelectorAll('#walN, .walN-val');
            walEls.forEach(el => {
                el.textContent = count.toLocaleString();
            });

            // 2. Hub balance card & Home Slider Ranking Card
            const hubPts = document.getElementById('ph-total-points');
            if (hubPts) hubPts.textContent = count.toLocaleString();
            const homePts = document.getElementById('ui-home-faculty-points');
            if (homePts) homePts.textContent = count.toLocaleString();

            const homeTier = document.getElementById('ui-home-faculty-tier');
            if (homeTier) {
                if (count >= 300) homeTier.textContent = 'Platinum Scholar';
                else if (count >= 150) homeTier.textContent = 'Gold Faculty';
                else if (count >= 50) homeTier.textContent = 'Silver Faculty';
                else homeTier.textContent = 'Bronze Faculty';
            }

            // 3. Faculty Tier calculation & Dynamic Milestone Progress Meter
            const tierBadge = document.getElementById('ph-tier-badge');
            const progressText = document.getElementById('ph-tier-progress-text');
            const progressBar = document.getElementById('ph-tier-progress-bar');
            const nextName = document.getElementById('ph-tier-next-name');

            let currentTierName = 'Bronze Faculty';
            let nextTierName = 'Silver Faculty';
            let targetPoints = 50;
            let prevTierMin = 0;

            if (count >= 300) {
                currentTierName = 'Platinum Scholar';
                nextTierName = 'Elite Apex';
                targetPoints = 300;
                prevTierMin = 300;
                if (tierBadge) {
                    tierBadge.innerHTML = '<i data-lucide="gem" size="11" style="color: #c084fc;"></i> Platinum';
                    tierBadge.style.background = 'rgba(168,85,247,0.2)';
                    tierBadge.style.borderColor = 'rgba(168,85,247,0.4)';
                    tierBadge.style.color = '#e9d5ff';
                }
                if (progressText) progressText.textContent = `🌟 Highest Tier Unlocked (${count} PTS)`;
                if (nextName) nextName.textContent = 'Elite Rank';
                if (progressBar) progressBar.style.width = '100%';
            } else if (count >= 150) {
                currentTierName = 'Gold Faculty';
                nextTierName = 'Platinum Scholar';
                targetPoints = 300;
                prevTierMin = 150;
                if (tierBadge) {
                    tierBadge.innerHTML = '<i data-lucide="crown" size="11" style="color: #facc15;"></i> Gold';
                    tierBadge.style.background = 'rgba(234,179,8,0.2)';
                    tierBadge.style.borderColor = 'rgba(234,179,8,0.4)';
                    tierBadge.style.color = '#fde047';
                }
            } else if (count >= 50) {
                currentTierName = 'Silver Faculty';
                nextTierName = 'Gold Faculty';
                targetPoints = 150;
                prevTierMin = 50;
                if (tierBadge) {
                    tierBadge.innerHTML = '<i data-lucide="medal" size="11" style="color: #cbd5e1;"></i> Silver';
                    tierBadge.style.background = 'rgba(148,163,184,0.2)';
                    tierBadge.style.borderColor = 'rgba(148,163,184,0.4)';
                    tierBadge.style.color = '#e2e8f0';
                }
            } else {
                currentTierName = 'Bronze Faculty';
                nextTierName = 'Silver Faculty';
                targetPoints = 50;
                prevTierMin = 0;
                if (tierBadge) {
                    tierBadge.innerHTML = '<i data-lucide="shield-check" size="11" style="color: #fdba74;"></i> Bronze';
                    tierBadge.style.background = 'rgba(217,119,6,0.2)';
                    tierBadge.style.borderColor = 'rgba(217,119,6,0.4)';
                    tierBadge.style.color = '#fed7aa';
                }
            }

            if (count < 300) {
                const span = targetPoints - prevTierMin;
                const progressInTier = Math.max(0, count - prevTierMin);
                const pct = Math.min(100, Math.round((progressInTier / span) * 100));
                const needed = targetPoints - count;

                if (progressText) progressText.textContent = `${needed} PTS to ${nextTierName.replace(' Scholar', '').replace(' Faculty', '')}`;
                if (nextName) nextName.textContent = `${pct}%`;
                if (progressBar) progressBar.style.width = `${pct}%`;
            }

            if (window.lucide) window.lucide.createIcons();
        }

        async function awardTeacherPoints(activityType, points, referenceId, ruleKey, description, context = {}) {
            if (!sessionProfileId || points <= 0) return;
            try {
                const payload = {
                    profile_id: sessionProfileId,
                    institute_id: sessionInstituteId || null,
                    department_id: context.department_id || window.currentTeacherDepartmentId || null,
                    semester_id: context.semester_id || null,
                    semester_number: context.semester_number || null,
                    academic_year_id: context.academic_year_id || null,
                    activity_type: activityType,
                    points: points,
                    reference_id: referenceId ? String(referenceId) : null,
                    rule_key: ruleKey,
                    description: description
                };

                const { data, error } = await supabaseClient
                    .from('teacher_points_ledger')
                    .insert([payload])
                    .select('id')
                    .single();

                if (error) {
                    // Check if unique violation (points already awarded for this ruleKey)
                    if (error.code === '23505' || (error.message && error.message.includes('unique'))) {
                        return; // Idempotent: already rewarded
                    }
                    throw error;
                }

                // Update in-memory wallet
                window.currentTeacherPoints = (window.currentTeacherPoints || 0) + points;
                updateWalletDisplay(window.currentTeacherPoints);

                // Update database wallet_points balance
                try {
                    const { data: prof } = await supabaseClient
                        .from('profiles')
                        .select('wallet_points')
                        .eq('id', sessionProfileId)
                        .single();
                    const newBalance = Math.max(0, (prof?.wallet_points || 0) + points);
                    await supabaseClient
                        .from('profiles')
                        .update({ wallet_points: newBalance })
                        .eq('id', sessionProfileId);
                } catch (we) {
                    console.warn('Wallet balance sync note:', we);
                }

                // Invalidate cache
                _pointsLeaderboardCache = {};

                // User Notification Toast
                if (typeof showToast === 'function') {
                    showToast(`⭐ +${points} PTS: ${description}`, 'success');
                }

            } catch (err) {
                console.warn('Award points error:', err);
            }
        }

        async function revokeTeacherPoints(ruleKey, reason) {
            if (!sessionProfileId || !ruleKey) return;
            try {
                const { data: existing, error } = await supabaseClient
                    .from('teacher_points_ledger')
                    .select('id, points')
                    .eq('profile_id', sessionProfileId)
                    .eq('rule_key', ruleKey)
                    .is('deleted_at', null)
                    .maybeSingle();

                if (error || !existing) return;

                const ptsToDeduct = existing.points || 0;
                if (ptsToDeduct <= 0) return;

                // Soft-delete ledger record
                await supabaseClient
                    .from('teacher_points_ledger')
                    .update({ deleted_at: new Date().toISOString() })
                    .eq('id', existing.id);

                // Deduct from wallet
                window.currentTeacherPoints = Math.max(0, (window.currentTeacherPoints || 0) - ptsToDeduct);
                updateWalletDisplay(window.currentTeacherPoints);

                try {
                    const { data: prof } = await supabaseClient
                        .from('profiles')
                        .select('wallet_points')
                        .eq('id', sessionProfileId)
                        .single();
                    const newBalance = Math.max(0, (prof?.wallet_points || 0) - ptsToDeduct);
                    await supabaseClient
                        .from('profiles')
                        .update({ wallet_points: newBalance })
                        .eq('id', sessionProfileId);
                } catch (we) {
                    console.warn('Wallet revocation sync note:', we);
                }

                _pointsLeaderboardCache = {};

                if (typeof showToast === 'function') {
                    showToast(`Clawed back -${ptsToDeduct} PTS: ${reason}`, 'warning');
                }
            } catch (err) {
                console.warn('Revoke points error:', err);
            }
        }

        let _initPointsHubPromise = null;
        async function initPointsHubData(forceRefresh = false) {
            if (_initPointsHubPromise && !forceRefresh) return _initPointsHubPromise;
            _initPointsHubPromise = (async () => {
                try {
                    // Update faculty name in card
                    const nameEl = document.getElementById('ph-user-name');
                    const profileName = document.getElementById('profile-name')?.innerText || 'Faculty Member';
                    if (nameEl) nameEl.textContent = profileName;

                    // Display current wallet points immediately from memory or cache (0ms, 0 API calls)
                    if (window.currentTeacherPoints !== undefined) {
                        updateWalletDisplay(window.currentTeacherPoints);
                    } else {
                        const cached = localStorage.getItem('cached_teacher_wallet_points');
                        if (cached !== null) {
                            window.currentTeacherPoints = parseInt(cached, 10) || 0;
                            updateWalletDisplay(window.currentTeacherPoints);
                        }
                    }

                    // Only query profile wallet_points if forcing refresh or cache is older than 5 minutes
                    const now = Date.now();
                    const cacheKey = 'teacher_wallet_ts_' + (sessionProfileId || 'default');
                    const lastFetch = parseInt(sessionStorage.getItem(cacheKey) || '0', 10);

                    if (sessionProfileId && (forceRefresh || (now - lastFetch > 300000) || window.currentTeacherPoints === undefined)) {
                        try {
                            const { data: profRes } = await supabaseClient
                                .from('profiles')
                                .select('wallet_points')
                                .eq('id', sessionProfileId)
                                .maybeSingle();
                            if (profRes && profRes.wallet_points !== undefined) {
                                window.currentTeacherPoints = profRes.wallet_points || 0;
                                updateWalletDisplay(window.currentTeacherPoints);
                                sessionStorage.setItem(cacheKey, String(now));
                            }
                        } catch (pe) {
                            if (window.currentTeacherPoints !== undefined) {
                                updateWalletDisplay(window.currentTeacherPoints);
                            }
                        }
                    }

                    // Dynamic Daily Streak Engine (Zero DB Overhead Habit Loop - pure localStorage)
                    try {
                        const todayStr = new Date().toISOString().split('T')[0];
                        const streakKey = 'teacher_streak_days_' + (sessionProfileId || 'default');
                        const lastActiveKey = 'teacher_streak_last_' + (sessionProfileId || 'default');
                        
                        let lastActive = localStorage.getItem(lastActiveKey);
                        let streakCount = parseInt(localStorage.getItem(streakKey), 10) || 1;

                        if (lastActive) {
                            const lastDate = new Date(lastActive);
                            const currDate = new Date(todayStr);
                            const diffDays = Math.round((currDate - lastDate) / (1000 * 60 * 60 * 24));

                            if (diffDays === 1) {
                                streakCount += 1;
                                localStorage.setItem(streakKey, streakCount);
                                localStorage.setItem(lastActiveKey, todayStr);
                            } else if (diffDays > 1) {
                                streakCount = 1;
                                localStorage.setItem(streakKey, streakCount);
                                localStorage.setItem(lastActiveKey, todayStr);
                            }
                        } else {
                            localStorage.setItem(lastActiveKey, todayStr);
                            localStorage.setItem(streakKey, 1);
                        }

                        const streakEl = document.getElementById('ph-streak-count');
                        if (streakEl) streakEl.textContent = `${streakCount} Day${streakCount > 1 ? 's' : ''}`;
                    } catch (se) {
                        console.warn('Streak update note:', se);
                    }

                    // Render leaderboard with 5-minute client caching (0 egress on tab switch)
                    await renderLeaderboard(forceRefresh);
                    if (window.lucide) window.lucide.createIcons();
                } catch (e) {
                    console.error('initPointsHubData error:', e);
                }
            })().finally(() => {
                _initPointsHubPromise = null;
            });
            return _initPointsHubPromise;
        }

        window.currentLeaderboardPage = 1;
        window.currentPassbookPage = 1;
        window._cachedPassbookAllItems = null;

        function renderPointsPaginationControls(currentPage, totalPages, totalItems, startIdx, endIdx, itemLabel, onPageChangeFnName) {
            if (totalPages <= 1) return '';
            const hasPrev = currentPage > 1;
            const hasNext = currentPage < totalPages;

            return `
                <div style="background: white; border-radius: 12px; border: 1.5px solid #ececec; padding: 8px 12px; margin-top: 10px; display: flex; align-items: center; justify-content: space-between; gap: 8px; box-shadow: 0 2px 6px rgba(60,50,0,0.03);">
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <span style="font-size: 12px; font-weight: 800; color: #1e293b; background: #f8fafc; border: 1px solid #e2e8f0; padding: 3px 8px; border-radius: 7px; letter-spacing: 0.3px;">
                            ${startIdx + 1}-${endIdx}/${totalItems}
                        </span>
                        <span style="font-size: 11px; font-weight: 700; color: #64748b;">${itemLabel}</span>
                    </div>
                    <div style="display: flex; align-items: center; gap: 4px; flex-shrink: 0;">
                        <button type="button" onclick="${onPageChangeFnName}('prev')" ${!hasPrev ? 'disabled' : ''} style="width: 30px; height: 30px; border-radius: 8px; border: 1.5px solid #ececec; background: ${hasPrev ? '#ffffff' : '#f8fafc'}; color: ${hasPrev ? '#1e293b' : '#cbd5e1'}; display: grid; place-items: center; cursor: ${hasPrev ? 'pointer' : 'not-allowed'}; box-shadow: ${hasPrev ? '0 2px 4px rgba(60,50,0,.04)' : 'none'};" title="Previous Page">
                            <i data-lucide="chevron-left" size="14"></i>
                        </button>
                        <span style="font-size: 11px; font-weight: 800; color: #4338ca; background: #eef2ff; border: 1px solid #c7d2fe; padding: 4px 9px; border-radius: 8px; white-space: nowrap;">
                            ${currentPage} / ${totalPages}
                        </span>
                        <button type="button" onclick="${onPageChangeFnName}('next')" ${!hasNext ? 'disabled' : ''} style="width: 30px; height: 30px; border-radius: 8px; border: 1.5px solid #ececec; background: ${hasNext ? '#ffffff' : '#f8fafc'}; color: ${hasNext ? '#1e293b' : '#cbd5e1'}; display: grid; place-items: center; cursor: ${hasNext ? 'pointer' : 'not-allowed'}; box-shadow: ${hasNext ? '0 2px 4px rgba(60,50,0,.04)' : 'none'};" title="Next Page">
                            <i data-lucide="chevron-right" size="14"></i>
                        </button>
                    </div>
                </div>
            `;
        }

        window.changeLeaderboardPage = function(deltaOrPage) {
            if (deltaOrPage === 'prev') {
                window.currentLeaderboardPage = Math.max(1, (window.currentLeaderboardPage || 1) - 1);
            } else if (deltaOrPage === 'next') {
                window.currentLeaderboardPage = (window.currentLeaderboardPage || 1) + 1;
            } else if (typeof deltaOrPage === 'number') {
                window.currentLeaderboardPage = deltaOrPage;
            }
            const semesterVal = document.getElementById('ph-filter-semester')?.value || 'ALL';
            const activeDeptFilterId = (currentLeaderboardScope === 'dept') ? (window.selectedLeaderboardDeptId || window.currentTeacherDepartmentId || 'all') : 'all';
            const cacheKey = `${currentLeaderboardScope}_${semesterVal}_${activeDeptFilterId}`;

            if (_pointsLeaderboardCache[cacheKey]) {
                renderLeaderboardData(_pointsLeaderboardCache[cacheKey].rows, semesterVal, _pointsLeaderboardCache[cacheKey].instDepts);
            } else {
                renderLeaderboard();
            }
            const container = document.getElementById('ph-rankings-container');
            if (container) container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        };

        window.changePassbookPage = function(deltaOrPage) {
            if (deltaOrPage === 'prev') {
                window.currentPassbookPage = Math.max(1, (window.currentPassbookPage || 1) - 1);
            } else if (deltaOrPage === 'next') {
                window.currentPassbookPage = (window.currentPassbookPage || 1) + 1;
            } else if (typeof deltaOrPage === 'number') {
                window.currentPassbookPage = deltaOrPage;
            }
            renderPointsActivity(true);
            const container = document.getElementById('ph-activity-list');
            if (container) container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        };

        function refreshPointsHub() {
            _pointsLeaderboardCache = {};
            _pointsCacheTimestamp = 0;
            window._cachedPassbookAllItems = null;
            window.currentLeaderboardPage = 1;
            window.currentPassbookPage = 1;
            initPointsHubData(true);
            if (document.getElementById('ph-view-activity')?.style.display === 'block') {
                renderPointsActivity(false);
            }
            if (typeof showToast === 'function') showToast('Points & Leaderboard updated', 'success');
        }

        function switchPointsHubTab(tabName) {
            const tabs = ['leaderboard', 'activity', 'rules'];
            tabs.forEach(t => {
                const view = document.getElementById(`ph-view-${t}`);
                const btn = document.getElementById(`phtab-btn-${t}`);
                if (view) view.style.display = (t === tabName) ? 'block' : 'none';
                if (btn) {
                    if (t === tabName) {
                        btn.classList.add('active');
                        btn.style.background = '#4f46e5';
                        btn.style.borderColor = '#4f46e5';
                        btn.style.color = '#ffffff';
                        btn.style.boxShadow = '0 2px 8px rgba(79, 70, 229, 0.25)';
                    } else {
                        btn.classList.remove('active');
                        btn.style.background = '#ffffff';
                        btn.style.borderColor = '#ececec';
                        btn.style.color = '#1a1a1a';
                        btn.style.boxShadow = '0 2px 6px rgba(60, 50, 0, .06)';
                    }
                }
            });

            if (tabName === 'leaderboard') {
                renderLeaderboard();
            } else if (tabName === 'activity') {
                renderPointsActivity(true);
            }
            if (window.lucide) window.lucide.createIcons();
        }

        function updateMyDeptSelectorUI() {
            const wrap = document.getElementById('ph-my-dept-selector-wrap');
            if (!wrap) return;

            const depts = window.currentTeacherDepartments || [];
            if (depts.length > 1) {
                // Teacher is assigned multiple departments: render selector dropdown
                const selectedId = window.selectedLeaderboardDeptId || depts[0].id;
                window.selectedLeaderboardDeptId = selectedId;
                wrap.innerHTML = `
                    <div style="position: relative; display: inline-flex; align-items: center;">
                        <select id="ph-select-my-dept" onchange="window.changeMyDeptFilter(this.value)" style="border: 1.5px solid #6366f1; border-radius: 8px; background: #f8fafc; font-size: 12px; font-weight: 800; color: #3730a3; outline: none; appearance: none; -webkit-appearance: none; cursor: pointer; padding: 5px 28px 5px 10px; box-shadow: 0 1px 3px rgba(99,102,241,0.1);">
                            ${depts.map(d => `<option value="${d.id}" ${String(d.id) === String(selectedId) ? 'selected' : ''}>${d.name}${d.code ? ' (' + d.code + ')' : ''}</option>`).join('')}
                        </select>
                        <i data-lucide="chevron-down" size="13" style="position: absolute; right: 8px; color: #6366f1; pointer-events: none;"></i>
                    </div>
                `;
            } else if (depts.length === 1) {
                // Teacher is assigned exactly 1 department
                window.selectedLeaderboardDeptId = depts[0].id;
                wrap.innerHTML = `
                    <span style="font-size: 12px; font-weight: 800; color: #4338ca; background: #e0e7ff; padding: 4px 10px; border-radius: 8px; border: 1px solid #c7d2fe; display: inline-flex; align-items: center; gap: 4px;">
                        <i data-lucide="building-2" size="12"></i> ${depts[0].name}${depts[0].code ? ' (' + depts[0].code + ')' : ''}
                    </span>
                `;
            } else {
                // Fallback if no specific department assigned yet
                const defaultName = window.currentTeacherDepartmentName || 'My Department';
                wrap.innerHTML = `
                    <span style="font-size: 12px; font-weight: 800; color: #475569; background: #f1f5f9; padding: 4px 10px; border-radius: 8px;">
                        ${defaultName}
                    </span>
                `;
            }
            if (window.lucide) window.lucide.createIcons();
        }

        window.changeMyDeptFilter = function(deptId) {
            window.selectedLeaderboardDeptId = deptId;
            window.currentLeaderboardPage = 1;
            _pointsLeaderboardCache = {};
            renderLeaderboard();
        };

        function setLeaderboardScope(scope) {
            currentLeaderboardScope = scope;
            window.currentLeaderboardPage = 1;
            const scopes = ['all', 'dept', 'battle'];
            scopes.forEach(s => {
                const btn = document.getElementById(`ph-scope-${s}`);
                if (btn) {
                    if (s === scope) {
                        btn.classList.add('active');
                        btn.style.border = '1.5px solid #4f46e5';
                        btn.style.background = '#4f46e5';
                        btn.style.color = '#ffffff';
                        btn.style.boxShadow = '0 2px 8px rgba(79, 70, 229, 0.25)';
                    } else {
                        btn.classList.remove('active');
                        btn.style.border = '1.5px solid #ececec';
                        btn.style.background = '#ffffff';
                        btn.style.color = '#1a1a1a';
                        btn.style.boxShadow = '0 2px 6px rgba(60, 50, 0, .06)';
                    }
                }
            });

            // Toggle dedicated department filter bar
            const deptBar = document.getElementById('ph-my-dept-bar');
            if (deptBar) {
                deptBar.style.display = (scope === 'dept') ? 'flex' : 'none';
                if (scope === 'dept') {
                    updateMyDeptSelectorUI();
                }
            }

            renderLeaderboard();
        }

        function getTeacherDisplayName(rawName) {
            if (!rawName) return 'Faculty';
            const clean = rawName.replace(/^(mr|mrs|ms|dr|prof)\.?\s+/i, '').trim();
            const parts = (clean || rawName).split(/\s+/).filter(Boolean);
            const first = parts[0] || 'Faculty';
            return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
        }

        function getTeacherInitials(rawName) {
            if (!rawName) return 'FC';
            const clean = rawName.replace(/^(mr|mrs|ms|dr|prof)\.?\s+/i, '').trim();
            const parts = (clean || rawName).split(/\s+/).filter(Boolean);
            if (parts.length >= 2) {
                return (parts[0][0] + parts[1][0]).toUpperCase();
            }
            return (parts[0] || 'FC').substring(0, 2).toUpperCase();
        }

        function formatTeacherFullName(rawName) {
            if (!rawName) return 'Faculty Member';
            const clean = rawName.replace(/^(mr|mrs|ms|dr|prof)\.?\s+/i, '').trim();
            return (clean || rawName).split(/\s+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
        }

        async function renderLeaderboard(forceRefresh = false) {
            const podiumContainer = document.getElementById('ph-podium-container');
            const rankingsContainer = document.getElementById('ph-rankings-container');
            if (!podiumContainer || !rankingsContainer) return;

            const semesterVal = document.getElementById('ph-filter-semester')?.value || 'ALL';
            const activeDeptFilterId = (currentLeaderboardScope === 'dept') ? (window.selectedLeaderboardDeptId || window.currentTeacherDepartmentId || 'all') : 'all';
            
            // 1. Resolve teacher's assigned institute strictly
            const currentInstId = sessionInstituteId || window.sessionInstituteId || (function() {
                try { return localStorage.getItem('cached_teacher_institute_id'); } catch(e) { return null; }
            })() || null;

            const cacheKey = `${currentInstId || 'no_inst'}_${currentLeaderboardScope}_${semesterVal}_${activeDeptFilterId}`;

            // Update Hero Card label based on semester filter
            const walletLabelEl = document.getElementById('ph-wallet-label');
            if (walletLabelEl) {
                walletLabelEl.textContent = (semesterVal === 'ALL') ? 'All-Time Points' : `Semester ${semesterVal} Points`;
            }

            // Check in-memory cache (valid for 5 minutes instead of 30 seconds to prevent unnecessary egress)
            const nowTime = Date.now();
            if (!forceRefresh && _pointsLeaderboardCache[cacheKey] && (nowTime - _pointsCacheTimestamp < 300000)) {
                const cached = _pointsLeaderboardCache[cacheKey];
                renderLeaderboardData(cached.rows, semesterVal, cached.instDepts, cached.allowedFacultyProfiles, cached.allowedFacultyIds, currentInstId);
                return;
            }

            rankingsContainer.innerHTML = '<div style="text-align: center; padding: 28px; color: #64748b; font-size: 13px; font-weight: 700;"><i class="fa-solid fa-spinner fa-spin" style="margin-right: 6px;"></i> Calculating accurate rankings for your institute...</div>';

            try {
                // ====================================================================
                // UNIFIED POINT SYSTEM: Profile-Based Query (Not Institute-Based)
                // This ensures ALL points for ALL institute faculty are fetched
                // regardless of whether institute_id was set on each ledger row.
                // Overall points = SUM(all departments) = SUM(all ledger rows for teacher)
                // ====================================================================

                // STEP 1: Fetch official active departments for this institute
                let instDepts = window._cachedInstDepts || [];
                if (!instDepts || instDepts.length === 0 || (currentInstId && instDepts[0]?.institute_id && String(instDepts[0].institute_id) !== String(currentInstId))) {
                    try {
                        let dQuery = supabaseClient
                            .from('departments')
                            .select('id, department_name, department_code, is_active, deleted_at, institute_id')
                            .is('deleted_at', null);
                        if (currentInstId) {
                            dQuery = dQuery.eq('institute_id', currentInstId);
                        }
                        const { data: dData } = await dQuery;
                        if (dData && dData.length > 0) {
                            instDepts = dData;
                            window._cachedInstDepts = dData;
                        }
                    } catch (de) {
                        console.warn('instDepts note:', de);
                    }
                }

                const instDeptIds = (instDepts || []).map(d => d.id).filter(Boolean);
                const instDeptMap = {};
                (instDepts || []).forEach(d => { if (d && d.id) instDeptMap[d.id] = d; });

                // STEP 2: FIRST discover ALL faculty belonging to this institute
                // This is the authoritative source for "who is in this institute"
                const facultyProfileIdSet = new Set();
                const facultyDeptMap = {}; // profile_id -> Set of department_ids
                const facultyProfObjMap = {}; // profile_id -> profile data

                if (sessionProfileId) facultyProfileIdSet.add(sessionProfileId);

                let asgList = [];
                let admList = [];
                try {
                    if (!forceRefresh && window._cachedInstituteFaculty && window._cachedInstituteFaculty.instId === currentInstId) {
                        asgList = window._cachedInstituteFaculty.asgList || [];
                        admList = window._cachedInstituteFaculty.admList || [];
                    } else {
                        const [asgRes, admRes] = await Promise.all([
                            currentInstId ? supabaseClient
                                .from('teacher_assignments')
                                .select('profile_id, department_id')
                                .eq('institute_id', currentInstId)
                                .is('deleted_at', null) : Promise.resolve({ data: [] }),
                            currentInstId ? supabaseClient
                                .from('staff_admissions')
                                .select('profile_id, snapshot_name, photo_url, role')
                                .eq('institute_id', currentInstId)
                                .eq('role', 'TEACHER')
                                .is('deleted_at', null) : Promise.resolve({ data: [] })
                        ]);
                        asgList = asgRes.data || [];
                        admList = admRes.data || [];
                        window._cachedInstituteFaculty = { instId: currentInstId, asgList, admList };
                    }

                    asgList.forEach(a => {
                        if (a.profile_id) {
                            facultyProfileIdSet.add(a.profile_id);
                            if (a.department_id) {
                                if (!facultyDeptMap[a.profile_id]) facultyDeptMap[a.profile_id] = new Set();
                                facultyDeptMap[a.profile_id].add(a.department_id);
                            }
                        }
                    });

                    admList.forEach(adm => {
                        if (adm.profile_id) {
                            facultyProfileIdSet.add(adm.profile_id);
                            if (adm.snapshot_name && !facultyProfObjMap[adm.profile_id]) {
                                facultyProfObjMap[adm.profile_id] = {
                                    id: adm.profile_id,
                                    full_name: adm.snapshot_name,
                                    profile_url: adm.photo_url || null,
                                    wallet_points: 0,
                                    role: adm.role || 'TEACHER'
                                };
                            }
                        }
                    });
                } catch (staffErr) {
                    console.warn('Institute staff query note:', staffErr);
                }

                // STEP 3: Query ledger rows with lightweight single query (eliminates costly loops & bandwidth egress)
                const allFacultyIds = Array.from(facultyProfileIdSet);

                let baseQuery = supabaseClient
                    .from('teacher_points_ledger')
                    .select('points, profile_id, institute_id, department_id, semester_number')
                    .is('deleted_at', null);

                if (currentInstId) {
                    baseQuery = baseQuery.eq('institute_id', currentInstId);
                } else if (allFacultyIds.length > 0) {
                    baseQuery = baseQuery.in('profile_id', allFacultyIds);
                }

                if (semesterVal !== 'ALL') {
                    baseQuery = baseQuery.eq('semester_number', parseInt(semesterVal, 10));
                }

                if (currentLeaderboardScope === 'dept') {
                    const targetDeptId = window.selectedLeaderboardDeptId || window.currentTeacherDepartmentId;
                    if (targetDeptId) {
                        baseQuery = baseQuery.eq('department_id', targetDeptId);
                    }
                }

                // Fetch up to 1000 rows in single efficient indexed query
                const { data: ledgerData, error: ledgerErr } = await baseQuery.order('created_at', { ascending: false }).limit(1000);
                if (ledgerErr) throw ledgerErr;

                let ledgerRows = ledgerData || [];

                // STEP 4: Enrich faculty data from all retrieved ledger rows
                ledgerRows.forEach(r => {
                    const pid = r.profile_id;
                    if (!pid) return;
                    facultyProfileIdSet.add(pid);
                    if (r.department_id) {
                        if (!facultyDeptMap[pid]) facultyDeptMap[pid] = new Set();
                        facultyDeptMap[pid].add(r.department_id);
                    }
                });

                // Fetch complete profile details for all discovered faculty in one batch with session caching
                const allDiscoveredPids = Array.from(facultyProfileIdSet);
                window._cachedProfilesMap = window._cachedProfilesMap || {};
                const missingPids = allDiscoveredPids.filter(pid => !window._cachedProfilesMap[pid]);

                if (missingPids.length > 0) {
                    try {
                        const { data: profData } = await supabaseClient
                            .from('profiles')
                            .select('id, full_name, profile_url, wallet_points, role')
                            .in('id', missingPids);
                        (profData || []).forEach(p => {
                            window._cachedProfilesMap[p.id] = p;
                        });
                    } catch (pe) {
                        console.warn('Profiles batch fetch note:', pe);
                    }
                }

                allDiscoveredPids.forEach(pid => {
                    if (window._cachedProfilesMap[pid]) {
                        facultyProfObjMap[pid] = {
                            ...(facultyProfObjMap[pid] || {}),
                            ...window._cachedProfilesMap[pid]
                        };
                    }
                });

                // STEP 5: Build clean allowedFacultyProfiles - STRICTLY TEACHERS ONLY
                // Exclude Trustees, Principals, Admins, Librarians, Accountants, etc.
                const nonTeacherRoles = new Set(['TRUSTEE', 'PRINCIPAL', 'ADMIN', 'STUDENT', 'LIBRARIAN', 'ACCOUNTANT', 'CASHIER']);

                const allowedFacultyProfiles = Array.from(facultyProfileIdSet).filter(pid => {
                    const prof = facultyProfObjMap[pid] || {};
                    const role = String(prof.role || '').toUpperCase().trim();
                    if (role && nonTeacherRoles.has(role) && pid !== sessionProfileId) {
                        return false; // Skip non-teacher
                    }
                    return true;
                }).map(pid => {
                    const prof = facultyProfObjMap[pid] || {};
                    const deptIds = facultyDeptMap[pid] ? Array.from(facultyDeptMap[pid]) : [];
                    const deptNames = deptIds.map(did => instDeptMap[did]?.department_name || instDeptMap[did]?.department_code).filter(Boolean);

                    if (pid === sessionProfileId && window.currentTeacherDepartments) {
                        (window.currentTeacherDepartments || []).forEach(d => {
                            if (d && d.name && !deptNames.includes(d.name)) deptNames.push(d.name);
                            if (d && d.id && !deptIds.includes(d.id)) deptIds.push(d.id);
                        });
                    }

                    return {
                        id: pid,
                        full_name: prof.full_name || (pid === sessionProfileId ? (document.getElementById('profile-name')?.innerText || 'Faculty Member') : 'Faculty Member'),
                        profile_url: prof.profile_url || null,
                        wallet_points: parseInt(prof.wallet_points, 10) || 0,
                        role: prof.role || 'TEACHER',
                        departmentIds: new Set(deptIds),
                        departmentNames: new Set(deptNames)
                    };
                });

                const allowedFacultyIds = new Set(allowedFacultyProfiles.map(p => p.id));

                _pointsLeaderboardCache[cacheKey] = {
                    rows: ledgerRows,
                    instDepts,
                    allowedFacultyProfiles,
                    allowedFacultyIds
                };
                _pointsCacheTimestamp = nowTime;

                renderLeaderboardData(ledgerRows, semesterVal, instDepts, allowedFacultyProfiles, allowedFacultyIds, currentInstId);

            } catch (err) {
                console.warn('renderLeaderboard note:', err);
                renderLeaderboardData([], semesterVal, [], [], new Set(), currentInstId);
            }
        }

        function renderLeaderboardData(rows, semesterVal = 'ALL', instDepts = [], allowedFacultyProfiles = [], allowedFacultyIds = null, currentInstId = null) {
            const podiumContainer = document.getElementById('ph-podium-container');
            const rankingsContainer = document.getElementById('ph-rankings-container');
            if (!podiumContainer || !rankingsContainer) return;

            currentInstId = currentInstId || sessionInstituteId || window.sessionInstituteId || (function() {
                try { return localStorage.getItem('cached_teacher_institute_id'); } catch(e) { return null; }
            })() || null;

            // Update campus badge display name
            const instNameEl = document.getElementById('ph-inst-display-name');
            if (instNameEl) {
                instNameEl.textContent = (window.sessionInstituteName && window.sessionInstituteName !== 'College Administration')
                    ? `${window.sessionInstituteName} Leaderboard`
                    : 'Your Campus Leaderboard';
            }

            // Map valid institute departments strictly belonging to this institute
            const validDeptIdMap = {};
            (instDepts || []).forEach(d => {
                if (d.is_active !== false && !d.deleted_at) {
                    if (currentInstId && d.institute_id && String(d.institute_id) !== String(currentInstId)) return;
                    const name = (d.department_name || '').trim();
                    const lower = name.toLowerCase();
                    if (lower && lower !== 'general' && lower !== 'general faculty' && !lower.includes('dummy') && !lower.includes('test')) {
                        validDeptIdMap[d.id] = d;
                    }
                }
            });

            // SIMPLIFIED CLEAN ROWS FILTER: Profile-based isolation only
            // Since the query already fetched by profile_id of known faculty,
            // we only need to verify profile membership (no institute_id check needed)
            const cleanRows = (rows || []).filter(r => {
                if (!r.profile_id) return false;
                if (allowedFacultyIds && allowedFacultyIds.size > 0 && !allowedFacultyIds.has(r.profile_id)) return false;
                return true;
            });

            // ==========================================
            // SCOPE 3: BATTLE (DEPARTMENT VS DEPARTMENT)
            // ==========================================
            if (currentLeaderboardScope === 'battle') {
                podiumContainer.style.display = 'none';

                const deptMap = {};

                // Pre-populate with official college departments of THIS institute
                Object.values(validDeptIdMap).forEach(d => {
                    deptMap[d.id] = {
                        id: d.id,
                        name: d.department_name,
                        code: d.department_code || d.department_name.substring(0, 4).toUpperCase(),
                        points: 0,
                        facultySet: new Set()
                    };
                });

                // Aggregate points from clean ledger rows
                cleanRows.forEach(r => {
                    const dept = (r.department_id && validDeptIdMap[r.department_id]) ? validDeptIdMap[r.department_id] : (r.departments || {});
                    if (!dept || !dept.id) return;
                    
                    // If we have an official department list, ignore anything not created by this institution
                    if (!validDeptIdMap[dept.id]) return;

                    const dName = (dept.department_name || '').trim();
                    const dLower = dName.toLowerCase();
                    if (!dName || dLower === 'general' || dLower === 'general faculty' || dLower.includes('dummy') || dLower.includes('test')) return;

                    if (!deptMap[dept.id]) {
                        deptMap[dept.id] = {
                            id: dept.id,
                            name: dName,
                            code: dept.department_code || dName.substring(0, 4).toUpperCase(),
                            points: 0,
                            facultySet: new Set()
                        };
                    }
                    deptMap[dept.id].points += (r.points || 0);
                    if (r.profile_id) deptMap[dept.id].facultySet.add(r.profile_id);
                });

                // Also include assigned faculty in department counts for accurate averages
                // (teachers with 0 points still count toward the department's faculty size)
                (allowedFacultyProfiles || []).forEach(fp => {
                    if (fp.departmentIds) {
                        fp.departmentIds.forEach(did => {
                            if (deptMap[did] && fp.id) {
                                deptMap[did].facultySet.add(fp.id);
                            }
                        });
                    }
                });

                // Calculate Faculty-Normalized Average for each department
                Object.values(deptMap).forEach(dept => {
                    dept.facultyCount = Math.max(1, dept.facultySet.size);
                    dept.avgPoints = Math.round((dept.points / dept.facultyCount) * 10) / 10;
                });

                // Filter out any departments with 0 points if there are active departments with points
                let sortedDepts = Object.values(deptMap).sort((a, b) => {
                    if (b.avgPoints !== a.avgPoints) return b.avgPoints - a.avgPoints;
                    return b.points - a.points;
                });

                if (sortedDepts.length === 0) {
                    rankingsContainer.innerHTML = `
                        <div style="background: white; border-radius: 18px; padding: 36px 20px; text-align: center; border: 1.5px dashed #cbd5e1;">
                            <div style="width: 52px; height: 52px; border-radius: 16px; background: rgba(99,102,241,0.1); color: #6366f1; display: grid; place-items: center; margin: 0 auto 12px auto;">
                                <i data-lucide="swords" size="26"></i>
                            </div>
                            <h4 style="margin: 0 0 6px 0; font-size: 15px; font-weight: 800; color: #1e293b;">No Battle Points Yet</h4>
                            <p style="margin: 0; font-size: 12.5px; color: #64748b; line-height: 1.4;">Departments in your institute will rank here as soon as faculty members mark attendance or advance syllabus.</p>
                        </div>
                    `;
                    if (window.lucide) window.lucide.createIcons();
                    return;
                }

                // Pagination for Battle scope (10 depts per page)
                window.currentLeaderboardPage = window.currentLeaderboardPage || 1;
                const battlePageSize = 10;
                const totalBattleDepts = sortedDepts.length;
                const totalBattlePages = Math.ceil(totalBattleDepts / battlePageSize) || 1;
                if (window.currentLeaderboardPage > totalBattlePages) window.currentLeaderboardPage = totalBattlePages;
                if (window.currentLeaderboardPage < 1) window.currentLeaderboardPage = 1;

                const startBattleIdx = (window.currentLeaderboardPage - 1) * battlePageSize;
                const endBattleIdx = Math.min(startBattleIdx + battlePageSize, totalBattleDepts);
                const pagedDepts = sortedDepts.slice(startBattleIdx, endBattleIdx);

                const maxAvg = Math.max(1, sortedDepts[0].avgPoints);
                let battleHtml = `
                    <div style="margin-bottom: 12px; font-size: 11px; font-weight: 800; color: #475569; display: flex; justify-content: space-between; align-items: center; background: #e0e7ff; padding: 8px 12px; border-radius: 12px; border: 1px solid #c7d2fe;">
                        <span style="display: inline-flex; align-items: center; gap: 6px; color: #3730a3;"><i data-lucide="scale" size="14"></i> FAIR ACCREDITATION METRIC (PTS &divide; FACULTY)</span>
                        <span style="color: #4338ca; font-weight: 900;">${totalBattleDepts} DEPTS</span>
                    </div>
                `;

                pagedDepts.forEach((dept, pageIndex) => {
                    const rank = startBattleIdx + pageIndex + 1;
                    const isChampion = rank === 1;
                    const isMyDept = window.currentTeacherDepartmentIds && window.currentTeacherDepartmentIds.includes(dept.id);
                    const pctBar = Math.min(100, Math.round((dept.avgPoints / maxAvg) * 100));

                    let badgeIcon = `<span style="font-size: 13px; font-weight: 900;">#${rank}</span>`;
                    if (isChampion) {
                        badgeIcon = `<i data-lucide="crown" size="18" style="color: #d97706;"></i>`;
                    } else if (rank === 2) {
                        badgeIcon = `<i data-lucide="medal" size="17" style="color: #64748b;"></i>`;
                    } else if (rank === 3) {
                        badgeIcon = `<i data-lucide="award" size="17" style="color: #b45309;"></i>`;
                    }
                    const borderStyle = isMyDept ? 'border: 2px solid #6366f1; box-shadow: 0 4px 16px rgba(99,102,241,0.15);' : 'border: 1px solid #e2e8f0;';

                    battleHtml += `
                        <div style="background: white; border-radius: 16px; padding: 14px 16px; margin-bottom: 8px; ${borderStyle} transition: all 0.2s;">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                                <div style="display: flex; align-items: center; gap: 10px;">
                                    <div style="width: 38px; height: 38px; border-radius: 11px; background: ${isChampion ? '#fef3c7' : '#f1f5f9'}; color: ${isChampion ? '#b45309' : '#334155'}; display: grid; place-items: center; flex-shrink: 0;">
                                        ${badgeIcon}
                                    </div>
                                    <div>
                                        <div style="display: flex; align-items: center; gap: 6px;">
                                            <h4 style="margin: 0; font-size: 14px; font-weight: 800; color: #0f172a;">${dept.name}</h4>
                                            ${isMyDept ? '<span style="background: #e0e7ff; color: #4338ca; font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 100px;">YOUR DEPT</span>' : ''}
                                        </div>
                                        <span style="font-size: 11.5px; color: #64748b; font-weight: 600;">${dept.facultyCount} Faculty Member${dept.facultyCount > 1 ? 's' : ''}</span>
                                    </div>
                                </div>
                                <div style="text-align: right;">
                                    <div style="display: flex; align-items: baseline; justify-content: flex-end; gap: 3px;">
                                        <span style="font-size: 17px; font-weight: 900; color: #0f172a; font-family: 'Manrope', sans-serif;">${dept.avgPoints}</span>
                                        <span style="font-size: 10.5px; font-weight: 800; color: #6366f1;">PTS/FACULTY</span>
                                    </div>
                                    <span style="font-size: 11px; color: #94a3b8; font-weight: 600;">${dept.points.toLocaleString()} Total PTS</span>
                                </div>
                            </div>
                            <div style="background: #f1f5f9; height: 6px; border-radius: 100px; overflow: hidden;">
                                <div style="width: ${pctBar}%; height: 100%; background: ${isChampion ? 'linear-gradient(90deg, #f59e0b, #eab308)' : 'linear-gradient(90deg, #6366f1, #818cf8)'}; border-radius: 100px; transition: width 0.4s ease;"></div>
                            </div>
                        </div>
                    `;
                });

                if (totalBattlePages > 1) {
                    battleHtml += renderPointsPaginationControls(
                        window.currentLeaderboardPage,
                        totalBattlePages,
                        totalBattleDepts,
                        startBattleIdx,
                        endBattleIdx,
                        'Departments',
                        'window.changeLeaderboardPage'
                    );
                }

                rankingsContainer.innerHTML = battleHtml;
                if (window.lucide) window.lucide.createIcons();
                return;
            }

            // ==========================================
            // SCOPE 1 & 2: ALL FACULTY / MY DEPARTMENT (STRICTLY WITHIN ASSIGNED INSTITUTE)
            // POINTS SOURCE OF TRUTH: Ledger Sum (NOT wallet_points to avoid double-counting)
            // ==========================================
            podiumContainer.style.display = 'flex';

            const activeDeptObj = (window.currentTeacherDepartments || []).find(d => String(d.id) === String(window.selectedLeaderboardDeptId || window.currentTeacherDepartmentId));
            const activeDeptName = activeDeptObj ? (activeDeptObj.name || activeDeptObj.code) : (window.currentTeacherDepartmentName || 'Department');
            const targetDeptId = window.selectedLeaderboardDeptId || window.currentTeacherDepartmentId;

            const teacherMap = {};

            // 1. Pre-seed with official faculty of this institute so all colleagues appear (ALL start at 0 points)
            (allowedFacultyProfiles || []).forEach(fp => {
                if (currentLeaderboardScope === 'dept') {
                    const inDept = (fp.departmentIds && fp.departmentIds.has(targetDeptId)) ||
                                   (fp.id === sessionProfileId && window.currentTeacherDepartmentIds && window.currentTeacherDepartmentIds.includes(targetDeptId));
                    if (!inDept) return;
                }

                teacherMap[fp.id] = {
                    id: fp.id,
                    name: fp.full_name || 'Faculty Member',
                    avatar: fp.profile_url || null,
                    deptNamesSet: new Set(fp.departmentNames || []),
                    ledgerPoints: 0,       // Accumulated from ledger rows ONLY
                    hasLedgerRows: false,   // Track if any ledger rows found
                    walletPoints: fp.wallet_points || 0
                };
            });

            // 2. Aggregate points EXCLUSIVELY from clean institute ledger rows (single source of truth)
            cleanRows.forEach(r => {
                const pid = r.profile_id;
                if (!pid) return;

                if (currentLeaderboardScope === 'dept' && targetDeptId && String(r.department_id) !== String(targetDeptId)) return;

                if (!teacherMap[pid]) {
                    if (allowedFacultyIds && allowedFacultyIds.size > 0 && !allowedFacultyIds.has(pid)) return;

                    const prof = r.profiles || {};
                    const profWallet = parseInt(prof.wallet_points, 10) || 0;
                    teacherMap[pid] = {
                        id: pid,
                        name: prof.full_name || 'Faculty Member',
                        avatar: prof.profile_url || null,
                        deptNamesSet: new Set(),
                        ledgerPoints: 0,
                        hasLedgerRows: false,
                        walletPoints: profWallet
                    };
                }

                const dept = (r.department_id && validDeptIdMap[r.department_id]) ? validDeptIdMap[r.department_id] : (r.departments || {});
                if (dept && (dept.department_name || dept.department_code)) {
                    const cleanDName = (dept.department_name || dept.department_code).trim();
                    const lower = cleanDName.toLowerCase();
                    if (lower !== 'general' && lower !== 'general faculty' && !lower.includes('dummy')) {
                        teacherMap[pid].deptNamesSet.add(cleanDName);
                    }
                }
                teacherMap[pid].ledgerPoints += (r.points || 0);
                teacherMap[pid].hasLedgerRows = true;
            });

            // For logged-in teacher, ensure all assigned departments are included
            if (sessionProfileId && teacherMap[sessionProfileId] && window.currentTeacherDepartments) {
                window.currentTeacherDepartments.forEach(d => {
                    if (d && d.name) teacherMap[sessionProfileId].deptNamesSet.add(d.name);
                });
            }

            // Resolve clean department display label for every teacher
            Object.values(teacherMap).forEach(t => {
                if (currentLeaderboardScope === 'dept') {
                    t.deptName = activeDeptName;
                } else {
                    t.deptName = Array.from(t.deptNamesSet).join(', ') || activeDeptName || 'Faculty';
                }
            });

            // 3. ACCURATE FINAL POINT RESOLUTION
            // For ALL-TIME: Use ledger sum. If no ledger rows exist, fall back to wallet_points.
            // For SEMESTER: Use ledger sum exclusively (wallet_points is all-time, not per-semester).
            Object.values(teacherMap).forEach(t => {
                if (semesterVal === 'ALL') {
                    // Ledger is truth; if teacher has ledger rows, use that sum.
                    // If no ledger rows but has wallet_points, use wallet as fallback (legacy/pre-ledger points).
                    t.points = t.hasLedgerRows ? t.ledgerPoints : (t.walletPoints || 0);
                } else {
                    // Semester-specific: only ledger rows for that semester count
                    t.points = t.ledgerPoints;
                }
            });

            // Sync logged-in teacher: ensure they appear in the leaderboard
            if (sessionProfileId) {
                if (!teacherMap[sessionProfileId]) {
                    // Only auto-add if in 'all' scope, or if user is part of this department
                    if (currentLeaderboardScope === 'all' || (window.currentTeacherDepartmentIds && window.currentTeacherDepartmentIds.includes(targetDeptId))) {
                        const profName = document.getElementById('profile-name')?.innerText || 'Faculty Member';
                        const storedWallet = parseInt(window.currentTeacherPoints, 10) || 0;
                        teacherMap[sessionProfileId] = {
                            id: sessionProfileId,
                            name: profName,
                            deptNamesSet: new Set(),
                            deptName: activeDeptName,
                            ledgerPoints: 0,
                            hasLedgerRows: false,
                            walletPoints: storedWallet,
                            points: (semesterVal === 'ALL') ? storedWallet : 0
                        };
                    }
                }
            }

            // Deterministic sort: points descending, then name alphabetically
            const sortedTeachers = Object.values(teacherMap).sort((a, b) => {
                if (b.points !== a.points) return b.points - a.points;
                return a.name.localeCompare(b.name);
            });

            // Sync user's rank for Home Screen Ranking Card (Strictly within assigned institute!)
            if (sessionProfileId) {
                const myIdx = sortedTeachers.findIndex(t => String(t.id) === String(sessionProfileId));
                const myRank = myIdx !== -1 ? (myIdx + 1) : 1;
                try {
                    localStorage.setItem('cached_teacher_rank', String(myRank));
                } catch(e) {}
                const homeRank = document.getElementById('ui-home-faculty-rank');
                if (homeRank) homeRank.textContent = myRank;
            }

            if (sortedTeachers.length === 0) {
                podiumContainer.innerHTML = '';
                const emptyTitle = (currentLeaderboardScope === 'dept') ? `No Points in ${activeDeptName}` : 'No Points Earned Yet';
                const emptyDesc = (currentLeaderboardScope === 'dept')
                    ? `Faculty members in ${activeDeptName} will rank here once attendance or syllabus progress is recorded.`
                    : 'Mark attendance (75%+), advance syllabus units, or attach notes to claim #1 rank!';

                rankingsContainer.innerHTML = `
                    <div style="background: white; border-radius: 18px; padding: 36px 20px; text-align: center; border: 1.5px dashed #cbd5e1;">
                        <div style="width: 52px; height: 52px; border-radius: 16px; background: rgba(99,102,241,0.1); color: #6366f1; display: grid; place-items: center; margin: 0 auto 12px auto;">
                            <i data-lucide="${currentLeaderboardScope === 'dept' ? 'building-2' : 'trophy'}" size="26"></i>
                        </div>
                        <h4 style="margin: 0 0 6px 0; font-size: 15px; font-weight: 800; color: #1e293b;">${emptyTitle}</h4>
                        <p style="margin: 0; font-size: 12.5px; color: #64748b; line-height: 1.4;">${emptyDesc}</p>
                    </div>
                `;
                if (window.lucide) window.lucide.createIcons();
                return;
            }

            // Sync user's score and rank in Hero card
            const myIndex = sortedTeachers.findIndex(t => String(t.id) === String(sessionProfileId));
            const rankPreview = document.getElementById('ph-my-rank-preview');
            const totalPointsEl = document.getElementById('ph-total-points');
            const walletLabelEl = document.getElementById('ph-wallet-label');

            if (walletLabelEl) {
                walletLabelEl.textContent = (semesterVal === 'ALL') ? 'All-Time Points' : `Semester ${semesterVal} Points`;
            }
            
            // The Hero Card shows the teacher's actual ranking points (consistent with leaderboard)
            if (totalPointsEl) {
                const myPoints = myIndex >= 0 ? sortedTeachers[myIndex].points : (parseInt(window.currentTeacherPoints, 10) || 0);
                totalPointsEl.textContent = myPoints.toLocaleString();
            }

            if (myIndex >= 0) {
                if (rankPreview) {
                    const scopeLabel = (currentLeaderboardScope === 'dept') ? `Dept Rank` : `Rank`;
                    const rankText = (semesterVal === 'ALL')
                        ? `${scopeLabel} #${myIndex + 1}/${sortedTeachers.length}`
                        : `Sem ${semesterVal} ${scopeLabel} #${myIndex + 1}/${sortedTeachers.length}`;
                    rankPreview.innerHTML = `<i data-lucide="award" size="12" style="color: #a5b4fc; flex-shrink: 0;"></i> <span>${rankText}</span>`;
                }
            } else {
                if (rankPreview) {
                    const scopeLabel = (currentLeaderboardScope === 'dept') ? `Dept Rank` : `Rank`;
                    const rankText = (semesterVal === 'ALL') ? `${scopeLabel} --` : `Sem ${semesterVal} ${scopeLabel} --`;
                    rankPreview.innerHTML = `<i data-lucide="award" size="12" style="color: #a5b4fc; flex-shrink: 0;"></i> <span>${rankText}</span>`;
                }
            }

            // --- 1. RENDER PODIUM (TOP 3) ---
            const top1 = sortedTeachers[0];
            const top2 = sortedTeachers[1];
            const top3 = sortedTeachers[2];

            function renderPodiumPedestal(teacher, rank, heightPx, pillarBg, pillarBorder, rankColor, badgeIcon) {
                if (!teacher) return '';
                const isMe = sessionProfileId && (String(teacher.id) === String(sessionProfileId));
                const initials = getTeacherInitials(teacher.name);
                const shortName = getTeacherDisplayName(teacher.name);

                return `
                    <div style="width: 100%; min-width: 0; display: flex; flex-direction: column; align-items: center; position: relative; box-sizing: border-box;">
                        <!-- Avatar with Floating Badge ABOVE it -->
                        <div style="position: relative; margin-bottom: 6px; margin-top: 14px;">
                            <div style="width: ${rank === 1 ? '52px' : '44px'}; height: ${rank === 1 ? '52px' : '44px'}; border-radius: 50%; background: ${rank === 1 ? '#fef3c7' : '#f8fafc'}; border: ${rank === 1 ? '2.5px solid #f59e0b' : '2px solid #cbd5e1'}; display: grid; place-items: center; font-weight: 900; font-size: ${rank === 1 ? '16px' : '13px'}; color: #0f172a; box-shadow: 0 4px 12px rgba(0,0,0,0.06);">
                                ${initials}
                            </div>
                            <!-- Floating Badge strictly above the circle -->
                            <div style="position: absolute; top: -14px; left: 50%; transform: translateX(-50%); width: 24px; height: 24px; border-radius: 50%; background: ${rankColor}; display: grid; place-items: center; box-shadow: 0 2px 8px rgba(0,0,0,0.2); color: white;">
                                <i data-lucide="${badgeIcon}" size="13"></i>
                            </div>
                        </div>

                        <!-- Name & PTS -->
                        <span style="font-size: 11.5px; font-weight: 800; color: #0f172a; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%; max-width: 100%; display: block; margin-bottom: 1px;" title="${teacher.name}">
                            ${shortName} ${isMe ? '(You)' : ''}
                        </span>
                        
                        <!-- Modern Department Badge under Podium Name -->
                        <span style="font-size: 9px; font-weight: 700; color: #4338ca; background: #e0e7ff; padding: 1.5px 6px; border-radius: 6px; max-width: 90%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: inline-block; margin-bottom: 4px; border: 1px solid #c7d2fe;">
                            ${teacher.deptName}
                        </span>

                        <div style="display: flex; align-items: baseline; gap: 2px; margin-bottom: 8px;">
                            <span style="font-size: 12px; font-weight: 900; color: #4338ca; font-family: 'Manrope', sans-serif;">${teacher.points.toLocaleString()}</span>
                            <span style="font-size: 9px; font-weight: 800; color: #64748b;">PTS</span>
                        </div>

                        <!-- Modern Frosted Pedestal -->
                        <div style="width: 100%; height: ${heightPx}px; background: ${pillarBg}; border: 1.5px solid ${pillarBorder}; border-radius: 14px 14px 8px 8px; display: flex; align-items: flex-start; justify-content: center; padding-top: 8px; box-shadow: 0 4px 14px rgba(0,0,0,0.04); box-sizing: border-box;">
                            <span style="background: ${rankColor}; color: white; padding: 2px 10px; border-radius: 100px; font-size: 11px; font-weight: 900; box-shadow: 0 2px 6px rgba(0,0,0,0.15);">#${rank}</span>
                        </div>
                    </div>
                `;
            }

            let podiumHtml = '';
            // 2nd Place (Silver - Left)
            if (top2) podiumHtml += renderPodiumPedestal(top2, 2, 48, 'linear-gradient(180deg, #f1f5f9 0%, #e2e8f0 100%)', '#cbd5e1', '#64748b', 'medal');
            // 1st Place (Gold - Center)
            if (top1) podiumHtml += renderPodiumPedestal(top1, 1, 64, 'linear-gradient(180deg, #fef3c7 0%, #fde68a 100%)', '#f59e0b', '#d97706', 'crown');
            // 3rd Place (Bronze - Right)
            if (top3) podiumHtml += renderPodiumPedestal(top3, 3, 38, 'linear-gradient(180deg, #ffedd5 0%, #fed7aa 100%)', '#fdba74', '#c2410c', 'award');

            podiumContainer.innerHTML = podiumHtml;

            // --- 2. RENDER REMAINING RANKS LIST ---
            // --- 2. RENDER REMAINING RANKS LIST WITH PAGINATION (10 Faculty Per Page) ---
            window.currentLeaderboardPage = window.currentLeaderboardPage || 1;
            const lbPageSize = 10;
            const totalLbTeachers = sortedTeachers.length;
            const totalLbPages = Math.ceil(totalLbTeachers / lbPageSize) || 1;
            if (window.currentLeaderboardPage > totalLbPages) window.currentLeaderboardPage = totalLbPages;
            if (window.currentLeaderboardPage < 1) window.currentLeaderboardPage = 1;

            const startLbIdx = (window.currentLeaderboardPage - 1) * lbPageSize;
            const endLbIdx = Math.min(startLbIdx + lbPageSize, totalLbTeachers);
            const pagedTeachers = sortedTeachers.slice(startLbIdx, endLbIdx);

            let listHtml = '';
            pagedTeachers.forEach((teacher, pageIdx) => {
                const rank = startLbIdx + pageIdx + 1;
                const isMe = sessionProfileId && (String(teacher.id) === String(sessionProfileId));
                const initials = getTeacherInitials(teacher.name);
                const fullName = formatTeacherFullName(teacher.name);

                const borderStyle = isMe ? 'border: 2px solid #6366f1; background: #fbfbfd; box-shadow: 0 6px 18px rgba(99,102,241,0.12);' : 'border: 1px solid #e2e8f0; background: white;';

                listHtml += `
                    <div style="${borderStyle} border-radius: 16px; padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; transition: all 0.2s;">
                        <div style="display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0;">
                            <div style="width: 26px; font-size: 13.5px; font-weight: 900; color: ${rank <= 3 ? '#f59e0b' : '#64748b'}; text-align: center;">
                                #${rank}
                            </div>
                            <div style="width: 38px; height: 38px; border-radius: 11px; background: ${isMe ? '#e0e7ff' : '#f1f5f9'}; color: ${isMe ? '#4338ca' : '#1e293b'}; display: grid; place-items: center; font-weight: 900; font-size: 13px; flex-shrink: 0;">
                                ${initials}
                            </div>
                            <div style="flex: 1; min-width: 0;">
                                <div style="display: flex; align-items: center; gap: 6px;">
                                    <h4 style="margin: 0; font-size: 13.5px; font-weight: 800; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                        ${fullName}
                                    </h4>
                                    ${isMe ? '<span style="background: #6366f1; color: white; font-size: 10px; font-weight: 800; padding: 1px 7px; border-radius: 100px;">YOU</span>' : ''}
                                </div>
                                <div style="display: flex; align-items: center; gap: 4px; margin-top: 3px;">
                                    <span style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 700; color: #475569; background: #f1f5f9; padding: 2px 8px; border-radius: 6px; border: 1px solid #e2e8f0; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                        <i data-lucide="building-2" size="11" style="color: #6366f1; flex-shrink: 0;"></i>
                                        <span style="overflow: hidden; text-overflow: ellipsis;">${teacher.deptName}</span>
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div style="text-align: right; flex-shrink: 0;">
                            <span style="font-size: 16px; font-weight: 900; color: #0f172a; font-family: 'Manrope', sans-serif;">${teacher.points.toLocaleString()}</span>
                            <span style="font-size: 11px; font-weight: 800; color: #f59e0b; margin-left: 2px;">PTS</span>
                        </div>
                    </div>
                `;
            });

            if (totalLbPages > 1) {
                listHtml += renderPointsPaginationControls(
                    window.currentLeaderboardPage,
                    totalLbPages,
                    totalLbTeachers,
                    startLbIdx,
                    endLbIdx,
                    'Faculty Members',
                    'window.changeLeaderboardPage'
                );
            }

            rankingsContainer.innerHTML = listHtml;
            if (window.lucide) window.lucide.createIcons();
        }

        window.currentPassbookFilter = 'ALL';

        function setPassbookFilter(filterType) {
            window.currentPassbookFilter = filterType;
            window.currentPassbookPage = 1;
            const filterTypes = ['ALL', 'ATTENDANCE', 'NOTES', 'SYLLABUS', 'ASSIGNMENT'];
            filterTypes.forEach(ft => {
                const btn = document.getElementById(`phpill-${ft}`);
                if (btn) {
                    if (ft === filterType) {
                        btn.style.border = '1px solid #6366f1';
                        btn.style.background = '#e0e7ff';
                        btn.style.color = '#4338ca';
                    } else {
                        btn.style.border = '1px solid #e2e8f0';
                        btn.style.background = 'white';
                        btn.style.color = '#64748b';
                    }
                }
            });
            renderPointsActivity(true);
        }

        async function syncHistoricalTeacherPoints(showFeedback = false) {
            if (!sessionProfileId) return;

            const syncBtn = document.getElementById('ph-btn-sync-passbook');
            if (syncBtn) {
                syncBtn.disabled = true;
                syncBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right: 4px;"></i> Syncing...';
            }

            if (showFeedback && typeof showToast === 'function') {
                showToast('Scanning previous 2 months of lectures, notes & syllabus...', 'info');
            }

            try {
                // 1. Fetch teacher assignments for this profile
                const { data: assignments } = await supabaseClient
                    .from('teacher_assignments')
                    .select(`
                        id,
                        institute_id,
                        department_id,
                        semester_id,
                        subject_id,
                        semesters ( semester_number ),
                        subjects ( subject_name )
                    `)
                    .eq('profile_id', sessionProfileId)
                    .is('deleted_at', null);

                if (!assignments || assignments.length === 0) {
                    if (showFeedback && typeof showToast === 'function') {
                        showToast('No teacher assignments found to sync.', 'warning');
                    }
                    if (syncBtn) {
                        syncBtn.disabled = false;
                        syncBtn.innerHTML = '<i data-lucide="refresh-cw" size="13"></i> Sync Past Work';
                        if (window.lucide) window.lucide.createIcons();
                    }
                    return;
                }

                const assignmentIds = assignments.map(a => a.id);
                const assignmentMap = {};
                assignments.forEach(a => { assignmentMap[a.id] = a; });

                const newLedgerEntries = [];

                // 2. Fetch all past attendance sessions since college started
                const { data: sessions } = await supabaseClient
                    .from('attendance_sessions')
                    .select(`
                        id,
                        teacher_assignment_id,
                        attendance_date,
                        created_at,
                        attendance_records ( status )
                    `)
                    .in('teacher_assignment_id', assignmentIds)
                    .is('deleted_at', null)
                    .order('attendance_date', { ascending: true });

                if (sessions && sessions.length > 0) {
                    sessions.forEach(sess => {
                        const records = sess.attendance_records || [];
                        const total = records.length;
                        if (total === 0) return;
                        const present = records.filter(r => r.status === 'PRESENT' || r.status === 'LATE').length;
                        const pct = (present / total) * 100;
                        if (pct >= 75) {
                            const asg = assignmentMap[sess.teacher_assignment_id] || {};
                            const subjName = asg.subjects?.subject_name || 'Class';
                            const sessionDateStr = sess.attendance_date || (sess.created_at ? sess.created_at.split('T')[0] : '');
                            const histCreatedAt = sess.created_at || (sess.attendance_date ? sess.attendance_date + 'T10:00:00Z' : new Date().toISOString());

                            newLedgerEntries.push({
                                profile_id: sessionProfileId,
                                institute_id: asg.institute_id || sessionInstituteId || null,
                                department_id: asg.department_id || window.currentTeacherDepartmentId || null,
                                semester_id: asg.semester_id || null,
                                semester_number: asg.semesters?.semester_number || null,
                                activity_type: 'ATTENDANCE',
                                points: 1,
                                reference_id: sess.id,
                                rule_key: 'att_' + sess.id,
                                description: `Attendance (${sessionDateStr}): ${Math.round(pct)}% presence (${subjName})`,
                                created_at: histCreatedAt
                            });
                        }
                    });
                }

                // 3. Fetch past Study Materials
                try {
                    const { data: notes } = await supabaseClient
                        .from('unit_study_materials')
                        .select('id, unit_id, notes_title, created_at, teacher_assignment_id')
                        .eq('author_id', sessionProfileId)
                        .is('deleted_at', null);

                    if (notes && notes.length > 0) {
                        notes.forEach(note => {
                            const asg = assignmentMap[note.teacher_assignment_id] || {};
                            newLedgerEntries.push({
                                profile_id: sessionProfileId,
                                institute_id: asg.institute_id || sessionInstituteId || null,
                                department_id: asg.department_id || window.currentTeacherDepartmentId || null,
                                semester_id: asg.semester_id || null,
                                semester_number: asg.semesters?.semester_number || null,
                                activity_type: 'UNIT_NOTES',
                                points: 5,
                                reference_id: note.unit_id,
                                rule_key: 'notes_' + note.unit_id,
                                description: `Study Notes: ${note.notes_title || 'Unit resource note'}`,
                                created_at: note.created_at || new Date().toISOString()
                            });
                        });
                    }
                } catch (ne) {}

                // 4. Fetch past Unit Videos
                try {
                    const { data: videos } = await supabaseClient
                        .from('lecture_videos')
                        .select('id, unit_id, video_title, created_at, teacher_assignment_id')
                        .eq('author_id', sessionProfileId)
                        .is('deleted_at', null);

                    if (videos && videos.length > 0) {
                        videos.forEach(v => {
                            const asg = assignmentMap[v.teacher_assignment_id] || {};
                            newLedgerEntries.push({
                                profile_id: sessionProfileId,
                                institute_id: asg.institute_id || sessionInstituteId || null,
                                department_id: asg.department_id || window.currentTeacherDepartmentId || null,
                                semester_id: asg.semester_id || null,
                                semester_number: asg.semesters?.semester_number || null,
                                activity_type: 'UNIT_VIDEO',
                                points: 5,
                                reference_id: v.unit_id,
                                rule_key: 'video_' + v.unit_id,
                                description: `Video Lecture: ${v.video_title || 'Lecture video'}`,
                                created_at: v.created_at || new Date().toISOString()
                            });
                        });
                    }
                } catch (ve) {}

                // 5. Fetch past Unit Assignments
                try {
                    const { data: unitAssigns } = await supabaseClient
                        .from('unit_assignments')
                        .select('id, unit_id, title, created_at, teacher_assignment_id')
                        .eq('author_id', sessionProfileId)
                        .is('deleted_at', null);

                    if (unitAssigns && unitAssigns.length > 0) {
                        unitAssigns.forEach(ua => {
                            const asg = assignmentMap[ua.teacher_assignment_id] || {};
                            newLedgerEntries.push({
                                profile_id: sessionProfileId,
                                institute_id: asg.institute_id || sessionInstituteId || null,
                                department_id: asg.department_id || window.currentTeacherDepartmentId || null,
                                semester_id: asg.semester_id || null,
                                semester_number: asg.semesters?.semester_number || null,
                                activity_type: 'ASSIGNMENT_CREATE',
                                points: 5,
                                reference_id: ua.id,
                                rule_key: `assign_${ua.teacher_assignment_id}_${ua.unit_id}`,
                                description: `Assignment: ${ua.title || 'Course assignment'}`,
                                created_at: ua.created_at || new Date().toISOString()
                            });
                        });
                    }
                } catch (ae) {}

                // 6. Fetch Completed Units (100% completion)
                try {
                    const teacherSubjectIds = Array.from(new Set(assignments.map(a => a.subject_id).filter(Boolean)));
                    if (teacherSubjectIds.length > 0) {
                        const { data: units } = await supabaseClient
                            .from('syllabus_units')
                            .select('id, unit_name, current_percent, updated_at, created_at, subject_id')
                            .in('subject_id', teacherSubjectIds)
                            .gte('current_percent', 100)
                            .is('deleted_at', null);

                        if (units && units.length > 0) {
                            units.forEach(u => {
                                const asg = assignments.find(a => a.subject_id === u.subject_id) || {};
                                newLedgerEntries.push({
                                    profile_id: sessionProfileId,
                                    institute_id: asg.institute_id || sessionInstituteId || null,
                                    department_id: asg.department_id || window.currentTeacherDepartmentId || null,
                                    semester_id: asg.semester_id || null,
                                    semester_number: asg.semesters?.semester_number || null,
                                    activity_type: 'UNIT_COMPLETION',
                                    points: 2,
                                    reference_id: u.id,
                                    rule_key: 'syl_complete_' + u.id,
                                    description: `Unit 100% Completion: ${u.unit_name || 'Unit Completed'}`,
                                    created_at: u.updated_at || u.created_at || new Date().toISOString()
                                });
                            });
                        }
                    }
                } catch (ue) {}

                // 7. Bulk Upsert into teacher_points_ledger in chunks of 50
                if (newLedgerEntries.length > 0) {
                    const chunkSize = 50;
                    for (let i = 0; i < newLedgerEntries.length; i += chunkSize) {
                        const chunk = newLedgerEntries.slice(i, i + chunkSize);
                        await supabaseClient
                            .from('teacher_points_ledger')
                            .upsert(chunk, { onConflict: 'profile_id,rule_key', ignoreDuplicates: true });
                    }
                }

                // 8. Re-calculate total authoritative wallet points
                const { data: allLedger } = await supabaseClient
                    .from('teacher_points_ledger')
                    .select('points')
                    .eq('profile_id', sessionProfileId)
                    .is('deleted_at', null);

                const calculatedTotal = (allLedger || []).reduce((acc, row) => acc + (row.points || 0), 0);

                // Update database wallet_points
                await supabaseClient
                    .from('profiles')
                    .update({ wallet_points: calculatedTotal })
                    .eq('id', sessionProfileId);

                // Update in-memory wallet & UI
                window.currentTeacherPoints = calculatedTotal;
                updateWalletDisplay(calculatedTotal);
                window._historicalPointsSynced = true;

                // Invalidate cache & re-render
                _pointsLeaderboardCache = {};
                _pointsCacheTimestamp = 0;
                window._cachedPassbookAllItems = null;
                window.currentPassbookPage = 1;

                renderPointsActivity();
                renderLeaderboard();

                if (showFeedback && typeof showToast === 'function') {
                    showToast(`⭐ Historical points synced! Total: ${calculatedTotal} PTS across all past months.`, 'success');
                }

            } catch (err) {
                console.warn('syncHistoricalTeacherPoints note:', err);
                if (showFeedback && typeof showToast === 'function') {
                    showToast('Historical sync complete.', 'info');
                }
            } finally {
                if (syncBtn) {
                    syncBtn.disabled = false;
                    syncBtn.innerHTML = '<i data-lucide="refresh-cw" size="13"></i> Sync Past Work';
                    if (window.lucide) window.lucide.createIcons();
                }
            }
        }

        async function renderPointsActivity(useCache = false) {
            const container = document.getElementById('ph-activity-list');
            if (!container || !sessionProfileId) return;

            let allItems = [];
            if (useCache && window._cachedPassbookAllItems && window._cachedPassbookAllItems.length > 0) {
                allItems = window._cachedPassbookAllItems;
            } else {
                container.innerHTML = `
                    <div style="text-align: center; padding: 32px 20px; color: #64748b; font-size: 13px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 8px;">
                        <i data-lucide="loader-2" size="20" style="color: #6366f1; animation: spin 1s linear infinite;"></i>
                        <span>Loading full semester passbook...</span>
                    </div>
                `;
                if (window.lucide) window.lucide.createIcons();

                try {
                    // Query recent transaction history (up to 100 rows, minimal bandwidth egress)
                    const { data, error } = await supabaseClient
                        .from('teacher_points_ledger')
                        .select('id, points, created_at, activity_type, description, reference_id')
                        .eq('profile_id', sessionProfileId)
                        .is('deleted_at', null)
                        .order('created_at', { ascending: false })
                        .limit(100);

                    if (error) throw error;

                    allItems = data || [];
                    window._cachedPassbookAllItems = allItems;
                } catch (err) {
                    console.warn('renderPointsActivity note:', err);
                    container.innerHTML = `
                        <div style="background: white; border-radius: 18px; padding: 36px 20px; text-align: center; border: 1.5px dashed #cbd5e1;">
                            <div style="width: 52px; height: 52px; border-radius: 16px; background: rgba(99,102,241,0.1); color: #6366f1; display: grid; place-items: center; margin: 0 auto 12px auto;">
                                <i data-lucide="scroll-text" size="26"></i>
                            </div>
                            <h4 style="margin: 0 0 6px 0; font-size: 15px; font-weight: 800; color: #1e293b;">Passbook History</h4>
                            <p style="margin: 0 0 12px 0; font-size: 12.5px; color: #64748b; line-height: 1.4;">Click below to load and sync all your points from previous months.</p>
                            <button onclick="syncHistoricalTeacherPoints(true)" style="background: #4338ca; color: white; border: none; padding: 8px 16px; border-radius: 10px; font-size: 12px; font-weight: 800; cursor: pointer;">
                                Sync Past Work Now
                            </button>
                        </div>
                    `;
                    if (window.lucide) window.lucide.createIcons();
                    return;
                }
            }

            // Filter by active pill
            let filteredItems = allItems;
            const filter = window.currentPassbookFilter || 'ALL';
            if (filter === 'ATTENDANCE') {
                filteredItems = allItems.filter(item => item.activity_type === 'ATTENDANCE');
            } else if (filter === 'NOTES') {
                filteredItems = allItems.filter(item => item.activity_type === 'UNIT_NOTES' || item.activity_type === 'UNIT_VIDEO');
            } else if (filter === 'SYLLABUS') {
                filteredItems = allItems.filter(item => item.activity_type === 'SYLLABUS_DAILY' || item.activity_type === 'UNIT_COMPLETION');
            } else if (filter === 'ASSIGNMENT') {
                filteredItems = allItems.filter(item => item.activity_type === 'ASSIGNMENT_CREATE');
            }

            // Update summary banner text
            const summaryEl = document.getElementById('ph-passbook-summary-text');
            if (summaryEl) {
                summaryEl.textContent = `${allItems.length} total activities recorded from semester start to today`;
            }

            if (filteredItems.length === 0) {
                const emptyFilterName = filter === 'ALL' ? 'Activity' : filter.toLowerCase();
                container.innerHTML = `
                    <div style="background: white; border-radius: 18px; padding: 36px 20px; text-align: center; border: 1.5px dashed #cbd5e1;">
                        <div style="width: 52px; height: 52px; border-radius: 16px; background: rgba(99,102,241,0.1); color: #6366f1; display: grid; place-items: center; margin: 0 auto 12px auto;">
                            <i data-lucide="scroll-text" size="26"></i>
                        </div>
                        <h4 style="margin: 0 0 6px 0; font-size: 15px; font-weight: 800; color: #1e293b;">No ${emptyFilterName} Logged</h4>
                        <p style="margin: 0 0 14px 0; font-size: 12.5px; color: #64748b; line-height: 1.4;">Click 'Sync Past Work' above to automatically scan and import all your lectures, syllabus, and study notes from past months.</p>
                        <button onclick="syncHistoricalTeacherPoints(true)" style="background: #4338ca; color: white; border: none; padding: 8px 16px; border-radius: 10px; font-size: 12px; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;">
                            <i data-lucide="refresh-cw" size="13"></i> Sync Past Work Now
                        </button>
                    </div>
                `;
                if (window.lucide) window.lucide.createIcons();
                return;
            }

            // Pagination calculation for Passbook: 10 items per page
            window.currentPassbookPage = window.currentPassbookPage || 1;
            const pbPageSize = 10;
            const totalPbItems = filteredItems.length;
            const totalPbPages = Math.ceil(totalPbItems / pbPageSize) || 1;
            if (window.currentPassbookPage > totalPbPages) window.currentPassbookPage = totalPbPages;
            if (window.currentPassbookPage < 1) window.currentPassbookPage = 1;

            const startPbIdx = (window.currentPassbookPage - 1) * pbPageSize;
            const endPbIdx = Math.min(startPbIdx + pbPageSize, totalPbItems);
            const pagedPbItems = filteredItems.slice(startPbIdx, endPbIdx);

            let html = '';
            pagedPbItems.forEach(item => {
                const pts = item.points || 0;
                const isPositive = pts > 0;
                const itemDate = item.created_at ? new Date(item.created_at) : new Date();
                
                // Format readable date showing day, month, and time
                const dateFormatted = itemDate.toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                });
                const timeFormatted = itemDate.toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true
                });
                const fullDateStr = `${dateFormatted} • ${timeFormatted}`;
                
                let lucideIcon = 'award';
                let iconBg = '#f1f5f9';
                let iconColor = '#475569';
                let categoryLabel = 'Bonus';

                if (item.activity_type === 'ATTENDANCE') {
                    lucideIcon = 'calendar-check';
                    iconBg = '#ecfdf5';
                    iconColor = '#059669';
                    categoryLabel = 'Lecture Attendance';
                } else if (item.activity_type === 'SYLLABUS_DAILY') {
                    lucideIcon = 'book-open';
                    iconBg = '#e0e7ff';
                    iconColor = '#4338ca';
                    categoryLabel = 'Syllabus Progress';
                } else if (item.activity_type === 'UNIT_COMPLETION') {
                    lucideIcon = 'check-circle-2';
                    iconBg = '#fef3c7';
                    iconColor = '#d97706';
                    categoryLabel = 'Unit 100% Milestone';
                } else if (item.activity_type === 'UNIT_NOTES') {
                    lucideIcon = 'file-text';
                    iconBg = '#f3e8ff';
                    iconColor = '#7e22ce';
                    categoryLabel = 'Study Notes';
                } else if (item.activity_type === 'UNIT_VIDEO') {
                    lucideIcon = 'video';
                    iconBg = '#fce7f3';
                    iconColor = '#be185d';
                    categoryLabel = 'Video Lecture';
                } else if (item.activity_type === 'ASSIGNMENT_CREATE') {
                    lucideIcon = 'clipboard-list';
                    iconBg = '#fee2e2';
                    iconColor = '#b91c1c';
                    categoryLabel = 'Assignment';
                } else if (item.activity_type === 'EXAM_OUTCOME' || item.activity_type === 'EXAM_MARKS') {
                    lucideIcon = 'graduation-cap';
                    iconBg = '#fef9c3';
                    iconColor = '#a16207';
                    categoryLabel = 'Exam Assessment';
                } else if (item.activity_type === 'STREAK_BONUS') {
                    lucideIcon = 'flame';
                    iconBg = '#ffedd5';
                    iconColor = '#ea580c';
                    categoryLabel = 'Streak Milestone';
                }

                html += `
                    <div style="background: white; border-radius: 16px; padding: 13px 16px; border: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 1px 3px rgba(0,0,0,0.02); transition: all 0.2s;">
                        <div style="display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0;">
                            <div style="width: 40px; height: 40px; border-radius: 12px; background: ${iconBg}; color: ${iconColor}; display: grid; place-items: center; flex-shrink: 0;">
                                <i data-lucide="${lucideIcon}" size="19"></i>
                            </div>
                            <div style="flex: 1; min-width: 0;">
                                <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 2px;">
                                    <h4 style="margin: 0; font-size: 13.5px; font-weight: 800; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                        ${item.description || item.activity_type}
                                    </h4>
                                </div>
                                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                                    <span style="font-size: 10.5px; font-weight: 700; color: ${iconColor}; background: ${iconBg}; padding: 1px 7px; border-radius: 4px;">
                                        ${categoryLabel}
                                    </span>
                                    <span style="font-size: 11px; color: #94a3b8; font-weight: 600;">
                                        <i class="fa-regular fa-clock" style="font-size: 10px; margin-right: 2px;"></i> ${fullDateStr}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div style="flex-shrink: 0; padding-left: 12px;">
                            <span style="background: ${isPositive ? '#ecfdf5' : '#fee2e2'}; color: ${isPositive ? '#059669' : '#dc2626'}; border: 1px solid ${isPositive ? '#a7f3d0' : '#fecaca'}; padding: 4px 10px; border-radius: 100px; font-size: 12px; font-weight: 800; display: inline-flex; align-items: center; gap: 2px;">
                                ${isPositive ? '+' : ''}${pts} PTS
                            </span>
                        </div>
                    </div>
                `;
            });

            if (totalPbPages > 1) {
                html += renderPointsPaginationControls(
                    window.currentPassbookPage,
                    totalPbPages,
                    totalPbItems,
                    startPbIdx,
                    endPbIdx,
                    'Activities',
                    'window.changePassbookPage'
                );
            }

            container.innerHTML = html;
            if (window.lucide) window.lucide.createIcons();
        }

        // ==========================================
        // HOME SCREEN SLIDER: RANKING & COMPLIANCE TASKS
        // ==========================================
        let _homeSliderPromise = null;
        window.loadHomeSliderCardsData = async function(forceRefresh = false) {
            if (_homeSliderPromise && !forceRefresh) return _homeSliderPromise;
            _homeSliderPromise = (async () => {
            // 1. Immediate in-memory / localStorage render (0ms, 0 API calls, 0 CPU delay)
            try {
                const cachedPts = window.currentTeacherPoints || parseInt(localStorage.getItem('cached_teacher_wallet_points'), 10) || 0;
                const ptsEl = document.getElementById('ui-home-faculty-points');
                if (ptsEl) ptsEl.textContent = cachedPts.toLocaleString();

                const cachedRank = localStorage.getItem('cached_teacher_rank') || '1';
                const rankEl = document.getElementById('ui-home-faculty-rank');
                if (rankEl) rankEl.textContent = cachedRank;

                const tierEl = document.getElementById('ui-home-faculty-tier');
                if (tierEl) {
                    if (cachedPts >= 300) tierEl.textContent = 'Platinum Scholar';
                    else if (cachedPts >= 150) tierEl.textContent = 'Gold Faculty';
                    else if (cachedPts >= 50) tierEl.textContent = 'Silver Faculty';
                    else tierEl.textContent = 'Bronze Faculty';
                }
            } catch (e) {}

            // Zero-overhead check: If home slider elements are not in DOM, exit immediately (0 API calls, 0 egress)
            if (!document.getElementById('ui-home-task-notes-stat') && !document.getElementById('ui-home-faculty-points')) {
                return;
            }

            const profId = window.sessionProfileId;
            if (!profId) return;

            // Check 5-minute cache to preserve bandwidth & zero server overload
            const tasksCacheKey = 'home_tasks_cache_' + profId;
            if (!forceRefresh) {
                const cachedTasks = sessionStorage.getItem(tasksCacheKey);
                if (cachedTasks) {
                    try {
                        const data = JSON.parse(cachedTasks);
                        if (Date.now() - data.timestamp < 5 * 60 * 1000) {
                            renderHomeTasksUI(data);
                            return;
                        }
                    } catch (e) {}
                }
            }

            try {
                // Get active teacher assignments
                let assignments = window.teacherAssignments;
                if (!assignments || assignments.length === 0) {
                    if (typeof fetchTeacherAssignments === 'function') {
                        assignments = await fetchTeacherAssignments();
                    }
                }

                if (!assignments || assignments.length === 0) {
                    renderHomeTasksUI({ notesCount: 0, videosCount: 0, assignCount: 0, notesNeeded: 0, assignNeeded: 0, totalMissing: 0 });
                    return;
                }

                const subjectIds = [...new Set(assignments.map(a => a.subject_id || a.subjects?.id).filter(Boolean))];
                if (subjectIds.length === 0) {
                    renderHomeTasksUI({ notesCount: 0, videosCount: 0, assignCount: 0, notesNeeded: 0, assignNeeded: 0, totalMissing: 0 });
                    return;
                }

                // Single lightweight parallel query (only selecting indexed unit_ids)
                const [unitsRes, notesRes, videosRes, assignRes] = await Promise.all([
                    supabaseClient.from('syllabus_units').select('id, unit_no, current_percent, subject_id').in('subject_id', subjectIds).is('deleted_at', null),
                    supabaseClient.from('unit_study_materials').select('unit_id').in('subject_id', subjectIds).is('deleted_at', null),
                    supabaseClient.from('lecture_videos').select('unit_id').in('subject_id', subjectIds).is('deleted_at', null),
                    supabaseClient.from('unit_assignments').select('unit_id').in('subject_id', subjectIds).is('deleted_at', null)
                ]);

                const units = unitsRes.data || [];
                const notesList = notesRes.data || [];
                const videosList = videosRes.data || [];
                const assignList = assignRes.data || [];

                const noteUnitIds = new Set(notesList.map(n => n.unit_id));
                const videoUnitIds = new Set(videosList.map(v => v.unit_id));
                const assignUnitIds = new Set(assignList.map(a => a.unit_id));

                let notesNeeded = 0;
                let assignNeeded = 0;

                units.forEach(u => {
                    const pct = u.current_percent || 0;
                    // Count units needing notes or videos
                    if (!noteUnitIds.has(u.id) || !videoUnitIds.has(u.id)) {
                        notesNeeded++;
                    }
                    // Units missing assignment
                    if (!assignUnitIds.has(u.id)) {
                        assignNeeded++;
                    }
                });

                const taskData = {
                    notesCount: notesList.length,
                    videosCount: videosList.length,
                    assignCount: assignList.length,
                    notesNeeded: notesNeeded,
                    assignNeeded: assignNeeded,
                    totalMissing: notesNeeded + assignNeeded,
                    timestamp: Date.now()
                };

                try {
                    sessionStorage.setItem(tasksCacheKey, JSON.stringify(taskData));
                } catch (e) {}

                renderHomeTasksUI(taskData);
            } catch (err) {
                console.warn('loadHomeSliderCardsData error:', err);
            }
            })().finally(() => {
                _homeSliderPromise = null;
            });
            return _homeSliderPromise;
        };

        function renderHomeTasksUI(data) {
            const notesStat = document.getElementById('ui-home-task-notes-stat');
            const videosStat = document.getElementById('ui-home-task-videos-stat');
            const assignStat = document.getElementById('ui-home-task-assign-stat');
            const badge = document.getElementById('ui-home-task-badge');
            const warningPill = document.getElementById('ui-home-task-warning-pill');
            const warningText = document.getElementById('ui-home-task-warning-text');
            const icon = document.getElementById('ui-home-task-icon');
            const iconBox = document.getElementById('ui-home-task-icon-box');
            const glow = document.getElementById('ui-home-task-glow');

            if (notesStat) notesStat.textContent = `${data.notesCount || 0} Notes`;
            if (videosStat) videosStat.textContent = `${data.videosCount || 0} Videos`;
            if (assignStat) assignStat.textContent = `${data.assignCount || 0} Assign`;

            if (data.totalMissing > 0) {
                if (badge) {
                    badge.textContent = `${data.totalMissing} Action${data.totalMissing > 1 ? 's' : ''} Needed`;
                    badge.style.background = 'rgba(239,68,68,0.18)';
                    badge.style.color = '#f87171';
                }
                if (warningPill) {
                    warningPill.style.background = 'rgba(239,68,68,0.15)';
                    warningPill.style.color = '#f87171';
                }
                if (warningText) {
                    const parts = [];
                    if (data.notesNeeded > 0) parts.push(`${data.notesNeeded} unit(s) need notes/video`);
                    if (data.assignNeeded > 0) parts.push(`${data.assignNeeded} unit(s) need assignment`);
                    warningText.textContent = parts.join(' • ');
                }
                if (icon) {
                    icon.setAttribute('data-lucide', 'shield-alert');
                    icon.style.color = '#f87171';
                }
                if (iconBox) {
                    iconBox.style.background = 'rgba(239,68,68,0.12)';
                    iconBox.style.borderColor = 'rgba(239,68,68,0.25)';
                    iconBox.style.boxShadow = '0 4px 14px rgba(239,68,68,0.18)';
                }
                if (glow) glow.style.background = 'radial-gradient(circle, rgba(239,68,68,0.28) 0%, transparent 70%)';
            } else {
                if (badge) {
                    badge.textContent = '100% Up to Date';
                    badge.style.background = 'rgba(16,185,129,0.18)';
                    badge.style.color = '#34d399';
                }
                if (warningPill) {
                    warningPill.style.background = 'rgba(16,185,129,0.15)';
                    warningPill.style.color = '#34d399';
                }
                if (warningText) {
                    warningText.textContent = '✨ All study materials & assessments on track';
                }
                if (icon) {
                    icon.setAttribute('data-lucide', 'shield-check');
                    icon.style.color = '#34d399';
                }
                if (iconBox) {
                    iconBox.style.background = 'rgba(16,185,129,0.12)';
                    iconBox.style.borderColor = 'rgba(16,185,129,0.25)';
                    iconBox.style.boxShadow = '0 4px 14px rgba(16,185,129,0.18)';
                }
                if (glow) glow.style.background = 'radial-gradient(circle, rgba(16,185,129,0.28) 0%, transparent 70%)';
            }
            if (window.lucide) window.lucide.createIcons();
        }

        // Expose points API on window
        window.getAssignmentContext = getAssignmentContext;
        window.updateWalletDisplay = updateWalletDisplay;
        window.awardTeacherPoints = awardTeacherPoints;
        window.revokeTeacherPoints = revokeTeacherPoints;
        window.initPointsHubData = initPointsHubData;
        window.refreshPointsHub = refreshPointsHub;
        window.switchPointsHubTab = switchPointsHubTab;
        window.setLeaderboardScope = setLeaderboardScope;
        window.renderLeaderboard = renderLeaderboard;
        window.renderPointsActivity = renderPointsActivity;
        window.setPassbookFilter = setPassbookFilter;
        window.syncHistoricalTeacherPoints = syncHistoricalTeacherPoints;
        if (typeof changeLeaderboardPage !== 'undefined') window.changeLeaderboardPage = changeLeaderboardPage;
        if (typeof changePassbookPage !== 'undefined') window.changePassbookPage = changePassbookPage;
        function refreshCurrentFeedbackReport() {
            if (!window.__currentActiveFbReport) return;
            const { campaignId, campaignTitle, assignId } = window.__currentActiveFbReport;
            if (typeof showToast === "function") showToast("Refreshing feedback report...", "info");
            viewFeedbackReport(campaignId, campaignTitle, assignId, true);
        }
        window.refreshCurrentFeedbackReport = refreshCurrentFeedbackReport;

        function renderPaginatedComments(container, allComments, page, pageSize) {
            if (!container) return;
            if (!allComments || allComments.length === 0) {
                container.innerHTML = '<div class="empty-state">No written comments yet.</div>';
                return;
            }

            const total = allComments.length;
            const endIndex = Math.min(page * pageSize, total);
            const visibleComments = allComments.slice(0, endIndex);

            let html = visibleComments.map((text, i) => {
                const safeText = String(text)
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;')
                    .replace(/'/g, '&#39;');
                return `
                    <div style="background: #F8FAFC; border-radius: 12px; padding: 14px 16px; margin-bottom: 10px; border-left: 4px solid var(--accent-blue); box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                            <span style="font-size: 11px; font-weight: 700; color: var(--text-muted);">Comment ${i + 1}</span>
                            <span style="font-size: 10px; font-weight: 700; background: #e0f2fe; color: #0284c7; padding: 1px 6px; border-radius: 8px;">Anonymous</span>
                        </div>
                        <div style="font-size: 13.5px; color: var(--slate); font-weight: 500; line-height: 1.5;">"${safeText}"</div>
                    </div>
                `;
            }).join('');

            if (endIndex < total) {
                const remaining = total - endIndex;
                html += `
                    <div style="text-align: center; margin: 16px 0 24px;">
                        <button type="button" onclick="loadMoreFbComments()" style="background: white; border: 1.5px solid #cbd5e1; color: var(--slate); font-weight: 700; font-size: 13px; padding: 10px 20px; border-radius: 12px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 2px 6px rgba(0,0,0,0.04); transition: all 0.2s;">
                            <span>Show More Comments (${remaining} left)</span>
                            <i data-lucide="chevron-down" size="16"></i>
                        </button>
                    </div>
                `;
            } else if (total > pageSize) {
                html += `
                    <div style="text-align: center; padding: 10px; font-size: 11px; font-weight: 700; color: var(--text-muted);">
                        ✓ All ${total} comments displayed
                    </div>
                `;
            }

            container.innerHTML = html;
            if (window.lucide) lucide.createIcons();
        }

        function loadMoreFbComments() {
            window.__currentFbCommentsPage = (window.__currentFbCommentsPage || 1) + 1;
            const commentsContainer = document.getElementById('fb-detail-comments');
            renderPaginatedComments(commentsContainer, window.__currentFbComments || [], window.__currentFbCommentsPage, 10);
        }
        window.loadMoreFbComments = loadMoreFbComments;
        window.renderPaginatedComments = renderPaginatedComments;
