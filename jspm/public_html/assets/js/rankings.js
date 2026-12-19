// ================================================================
// PUBLISH RESULTS & EXAM RELEASE COMMAND CENTER
// High Performance Architecture: In-Memory TTL Caching, 
// Zero-Egress Count Projections, Tab Lazy-Loading & Event Debouncing
// ================================================================

// Global state for Publish Results & Rankings
let currentPublishScope = null;
let treeDepts = [];
let treeClasses = [];
let treeSemesters = [];
let currentExamBoardData = [];
let currentRankingsData = [];
let activePublishTab = 'exams'; // 'exams' | 'ranks'

// Client-Side In-Memory Cache Store (5-Minute TTL)
const _pubCache = new Map();
async function getCachedPubData(key, fetcher, ttlMs = 300000) {
    const cached = _pubCache.get(key);
    const now = Date.now();
    if (cached && (now - cached.ts < ttlMs)) {
        return cached.data;
    }
    const data = await fetcher();
    _pubCache.set(key, { data, ts: now });
    return data;
}

// Lazy Load State Flags
window._pubTreeLoaded = false;
window._pubLeaderboardLoaded = false;

// Master View Initializer (Streamlined: Only loads active tab)
window.initPublishResultsView = async function() {
    try {
        // 1. Resolve Institutes (Zero-egress: Reuses globalInstitutes if present)
        let institutes = (typeof globalInstitutes !== 'undefined' && globalInstitutes && globalInstitutes.length > 0)
            ? globalInstitutes
            : await getCachedPubData('institutes', async () => {
                const { data, error } = await supabaseClient.from('institutes').select('id, institute_name').is('deleted_at', null);
                if (error) throw error;
                return data || [];
            });
        
        // Populate Board Institute Filter
        const boardInst = document.getElementById('pub-board-filter-institute');
        if (boardInst) {
            boardInst.innerHTML = '<option value="">Select Institute</option>';
            if (institutes) institutes.forEach(i => boardInst.innerHTML += `<option value="${i.id}">${i.institute_name}</option>`);
            if (institutes && institutes.length > 0 && !boardInst.value) {
                boardInst.value = institutes[0].id;
            }
        }

        // Populate Tree Institute Filter
        const treeInst = document.getElementById('tree-filter-institute');
        if (treeInst) {
            treeInst.innerHTML = '<option value="">Select Institute</option>';
            if (institutes) institutes.forEach(i => treeInst.innerHTML += `<option value="${i.id}">${i.institute_name}</option>`);
            if (institutes && institutes.length > 0 && !treeInst.value) {
                treeInst.value = institutes[0].id;
            }
        }

        // Populate Manual Institute Filter
        const rankInst = document.getElementById('rank-filter-institute');
        if (rankInst) {
            rankInst.innerHTML = '<option value="">Select Institute</option>';
            if (institutes) institutes.forEach(i => rankInst.innerHTML += `<option value="${i.id}">${i.institute_name}</option>`);
            if (institutes && institutes.length > 0 && !rankInst.value) {
                rankInst.value = institutes[0].id;
            }
        }

        // Reset lazy flags on re-init
        window._pubTreeLoaded = false;
        window._pubLeaderboardLoaded = false;

        // 2. Load Only Active Tab (Exam Release Board) to prevent 10x waterfall queries
        await loadPubBoardAcademicYears();
        await refreshPublishKPIs();
        await loadExamReleaseBoard();

    } catch(e) {
        console.error("Error initializing publish results view:", e);
    }
};

// Compatibility Alias
window.initRankingsView = window.initPublishResultsView;

// ================================================================
// TAB SWITCHING: Lazy-Loaded on Demand
// ================================================================
window.switchPublishView = async function(view) {
    const viewTree = document.getElementById('pub-view-tree');
    const viewLeaderboard = document.getElementById('pub-view-leaderboard');
    const viewExams = document.getElementById('pub-view-exams');
    const tabTree = document.getElementById('btn-pub-nav-tree');
    const tabLeaderboard = document.getElementById('btn-pub-nav-leaderboard');
    const tabExams = document.getElementById('btn-pub-nav-exams');

    // Update active tab buttons
    if (tabTree) tabTree.classList.toggle('active', view === 'tree');
    if (tabLeaderboard) tabLeaderboard.classList.toggle('active', view === 'leaderboard');
    if (tabExams) tabExams.classList.toggle('active', view === 'exams');

    // Display appropriate view container
    if (viewTree) viewTree.style.display = view === 'tree' ? 'block' : 'none';
    if (viewLeaderboard) viewLeaderboard.style.display = view === 'leaderboard' ? 'block' : 'none';
    if (viewExams) viewExams.style.display = view === 'exams' ? 'block' : 'none';

    if (view === 'tree') {
        if (!window._pubTreeLoaded) {
            window._pubTreeLoaded = true;
            await loadTreeAcademicYears();
        } else {
            const treeInst = document.getElementById('tree-filter-institute');
            const treeYear = document.getElementById('tree-filter-academic-year');
            const treeExam = document.getElementById('tree-filter-exam');
            if (treeInst?.value && treeYear?.value && treeExam?.value) {
                loadTreeData();
            }
        }
    } else if (view === 'leaderboard') {
        if (!window._pubLeaderboardLoaded) {
            window._pubLeaderboardLoaded = true;
            await loadRankDepartments();
            await loadRankAcademicYears();
        } else {
            checkRankStatus();
        }
    } else if (view === 'exams') {
        loadExamReleaseBoard();
    }
};

// Backward-compatible delegates
window.switchPublishTab = function(tab) {
    if (tab === 'exams') window.switchPublishView('exams');
    else window.switchPublishView('tree');
};

window.jumpToClassRanks = async function(examId) {
    window.switchPublishView('tree');
    if (!window._pubTreeLoaded) {
        window._pubTreeLoaded = true;
        await loadTreeAcademicYears();
    }
    const treeExam = document.getElementById('tree-filter-exam');
    if (treeExam) {
        treeExam.value = examId;
        loadTreeData();
    }
    const rankExam = document.getElementById('rank-filter-exam');
    if (rankExam) {
        rankExam.value = examId;
        checkRankStatus();
    }
};

// ================================================================
// TOP EXECUTIVE KPI REFRESH (Zero-Egress Head Projections)
// ================================================================
window.refreshPublishKPIs = async function() {
    try {
        const instId = document.getElementById('pub-board-filter-institute')?.value;
        let examQuery = supabaseClient.from('exams').select('id, status, is_published, institute_id').is('deleted_at', null);
        if (instId) examQuery = examQuery.eq('institute_id', instId);
        
        const { data: exams, error: examErr } = await examQuery;
        if (!examErr && exams) {
            let publishedExams = 0;
            let pendingExams = 0;
            const examIds = [];
            exams.forEach(e => {
                examIds.push(e.id);
                const isPub = e.status === 'PUBLISHED' || e.status === 'RESULTS_DECLARED' || e.is_published === true;
                if (isPub) publishedExams++;
                else pendingExams++;
            });

            const elPub = document.getElementById('lbl-pub-total-published');
            if (elPub) elPub.textContent = publishedExams;
            const elPen = document.getElementById('lbl-pub-total-pending');
            if (elPen) elPen.textContent = pendingExams;
            const badgeCount = document.getElementById('badge-pub-exams-count');
            if (badgeCount) badgeCount.textContent = exams.length;

            // ULTRA-OPTIMIZED EGRESS: Parallel head-only exact count queries.
            // Transmits 0 row data payload over HTTP wire (only header counts).
            if (examIds.length > 0) {
                const [pubRes, totRes] = await Promise.all([
                    supabaseClient.from('student_exam_ranks')
                        .select('id', { count: 'exact', head: true })
                        .in('exam_id', examIds)
                        .eq('is_published', true),
                    supabaseClient.from('student_exam_ranks')
                        .select('id', { count: 'exact', head: true })
                        .in('exam_id', examIds)
                ]);

                const elRanks = document.getElementById('lbl-pub-total-ranked');
                if (elRanks) elRanks.textContent = pubRes.count || 0;
                const elStudents = document.getElementById('lbl-pub-total-students');
                if (elStudents) elStudents.textContent = totRes.count || 0;
            } else {
                const elRanks = document.getElementById('lbl-pub-total-ranked');
                if (elRanks) elRanks.textContent = 0;
                const elStudents = document.getElementById('lbl-pub-total-students');
                if (elStudents) elStudents.textContent = 0;
            }
        }
    } catch (e) {
        console.error("Error refreshing publish KPIs:", e);
    }
};

// ================================================================
// TAB 1: EXAM RELEASE BOARD (Interactive Executive Table)
// ================================================================
window.loadPubBoardAcademicYears = async function() {
    const instId = document.getElementById('pub-board-filter-institute')?.value;
    const sel = document.getElementById('pub-board-filter-academic-year');
    if (!sel) return;
    if (!instId) {
        sel.innerHTML = '<option value="">Academic Year</option>';
        return;
    }

    // Zero-Egress: Reuse in-memory globalAcademicYears or Cache
    let years = (typeof globalAcademicYears !== 'undefined' && globalAcademicYears && globalAcademicYears.length > 0)
        ? globalAcademicYears.filter(y => y.institute_id === instId)
        : null;

    if (!years || years.length === 0) {
        years = await getCachedPubData(`years_${instId}`, async () => {
            const { data } = await supabaseClient.from('academic_years')
                .select('id, year_name, is_current')
                .eq('institute_id', instId)
                .order('start_date', { ascending: false });
            return data || [];
        });
    }

    sel.innerHTML = '<option value="">All Academic Years</option>';
    let currentYearId = null;
    if (years) {
        years.forEach(y => {
            sel.innerHTML += `<option value="${y.id}">${y.year_name} ${y.is_current ? '(Current)' : ''}</option>`;
            if (y.is_current) currentYearId = y.id;
        });
        if (currentYearId) sel.value = currentYearId;
    }
};

window.loadExamReleaseBoard = async function() {
    const instId = document.getElementById('pub-board-filter-institute')?.value;
    const yearId = document.getElementById('pub-board-filter-academic-year')?.value;
    const statusFilter = document.getElementById('pub-board-filter-status')?.value || 'ALL';
    const container = document.getElementById('pub-exams-list-container');
    if (!container) return;

    container.innerHTML = `<div style="text-align: center; padding: 3rem; color: #64748b;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 2rem; color: #4f46e5; margin-bottom: 0.75rem;"></i>
        <p style="font-weight: 600;">Loading Exam Release Board...</p>
    </div>`;

    try {
        let query = supabaseClient.from('exams')
            .select('id, title, type, grading_system, start_date, end_date, status, institute_id, academic_year_id, institutes(institute_name), academic_years(year_name)')
            .is('deleted_at', null)
            .order('start_date', { ascending: false });

        if (instId) query = query.eq('institute_id', instId);
        if (yearId) query = query.eq('academic_year_id', yearId);

        const { data: exams, error } = await query;
        if (error) throw error;

        currentExamBoardData = exams || [];
        renderExamReleaseBoard(statusFilter);

    } catch (e) {
        console.error("Error loading exam release board:", e);
        container.innerHTML = `<div style="text-align: center; padding: 3rem; color: #ef4444;">
            <i class="fa-solid fa-triangle-exclamation" style="font-size: 2.5rem; margin-bottom: 0.75rem;"></i>
            <p style="font-weight: 700;">Failed to load exams: ${e.message}</p>
        </div>`;
    }
};

window.renderExamReleaseBoard = function(statusFilter = 'ALL', searchTxt = '') {
    const container = document.getElementById('pub-exams-list-container');
    if (!container) return;

    let filtered = currentExamBoardData;
    if (statusFilter === 'PUBLISHED') {
        filtered = filtered.filter(e => e.status === 'PUBLISHED' || e.status === 'RESULTS_DECLARED');
    } else if (statusFilter === 'DRAFT') {
        filtered = filtered.filter(e => e.status !== 'PUBLISHED' && e.status !== 'RESULTS_DECLARED');
    }

    if (searchTxt && searchTxt.trim()) {
        const query = searchTxt.toLowerCase().trim();
        filtered = filtered.filter(e => (e.title || '').toLowerCase().includes(query) || (e.type || '').toLowerCase().includes(query));
    }

    if (filtered.length === 0) {
        container.innerHTML = `<div style="background: white; border: 1px solid #e2e8f0; border-radius: 16px; text-align: center; padding: 4rem 2rem; color: #94a3b8;">
            <i class="fa-solid fa-folder-open" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.4;"></i>
            <h4 style="font-family: 'Outfit'; color: #1e293b; margin: 0 0 0.4rem 0;">No Exams Found</h4>
            <p style="font-size: 0.88rem; max-width: 380px; margin: 0 auto;">No exams matching the current criteria were found. Check your filters above or add an exam.</p>
        </div>`;
        return;
    }

    let html = `<div style="display: flex; flex-direction: column; gap: 0.85rem;">`;

    filtered.forEach(ex => {
        const isPublished = (ex.status === 'PUBLISHED' || ex.status === 'RESULTS_DECLARED');
        const statusBadge = isPublished
            ? `<span class="pub-badge-status pub-badge-published"><i class="fa-solid fa-tower-broadcast"></i> Published Live</span>`
            : `<span class="pub-badge-status pub-badge-draft"><i class="fa-solid fa-lock"></i> Draft (Hidden)</span>`;

        const startDateStr = ex.start_date ? new Date(ex.start_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'No start date';
        const endDateStr = ex.end_date ? new Date(ex.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'No end date';

        const publishBtn = isPublished
            ? `<button type="button" class="btn-pub-action btn-pub-amber" onclick="toggleExamPublish('${ex.id}', 'DRAFT')" title="Take offline back to draft">
                <i class="fa-solid fa-lock"></i> Retract to Draft
               </button>`
            : `<button type="button" class="btn-pub-action btn-pub-green" onclick="toggleExamPublish('${ex.id}', 'PUBLISHED')" title="Publish exam results to students">
                <i class="fa-solid fa-rocket"></i> Publish Results
               </button>`;

        html += `
            <div class="publish-exam-card">
                <div style="flex: 1; min-width: 280px;">
                    <div class="pub-exam-title">
                        <span>${ex.title}</span>
                        ${statusBadge}
                    </div>
                    <div class="pub-exam-meta">
                        <span><i class="fa-solid fa-calendar-days" style="color: #6366f1;"></i> ${startDateStr} &ndash; ${endDateStr}</span>
                        <span>&bull;</span>
                        <span><i class="fa-solid fa-tag" style="color: #0ea5e9;"></i> ${ex.type || 'Standard'}</span>
                        <span>&bull;</span>
                        <span><i class="fa-solid fa-graduation-cap" style="color: #10b981;"></i> ${ex.academic_years?.year_name || 'Academic Year'}</span>
                        <span>&bull;</span>
                        <span><i class="fa-solid fa-chart-simple" style="color: #f59e0b;"></i> ${ex.grading_system || 'Marks'}</span>
                    </div>
                </div>
                <div class="pub-action-btn-group">
                    <button type="button" class="btn-pub-action btn-pub-indigo" onclick="jumpToClassRanks('${ex.id}')" title="View class merit lists & rankings">
                        <i class="fa-solid fa-trophy"></i> Manage Class Ranks
                    </button>
                    ${publishBtn}
                </div>
            </div>
        `;
    });

    html += `</div>`;
    container.innerHTML = html;
};

let _examSearchDebounceTimer = null;
window.filterExamReleaseBoard = function() {
    clearTimeout(_examSearchDebounceTimer);
    _examSearchDebounceTimer = setTimeout(() => {
        const status = document.getElementById('pub-board-filter-status')?.value || 'ALL';
        const searchTxt = document.getElementById('pub-board-search-input')?.value || '';
        renderExamReleaseBoard(status, searchTxt);
    }, 200);
};

// Instant One-Click Publish / Retract for Exam
window.toggleExamPublish = async function(examId, targetStatus) {
    const isPublishing = targetStatus === 'PUBLISHED';
    const confirmMsg = isPublishing
        ? "Publish this exam's results to all enrolled students? Students will immediately be able to view their scores and grade sheets."
        : "Retract this exam back to Draft? Results will be hidden from students.";

    if (!confirm(confirmMsg)) return;

    try {
        let rpcWorked = false;
        try {
            const { error: rpcErr } = await supabaseClient.rpc('update_exam_status', {
                p_exam_id: examId,
                p_status: targetStatus
            });
            if (!rpcErr) rpcWorked = true;
        } catch (_) {}

        if (!rpcWorked) {
            // Fallback direct table update
            const { error: updErr } = await supabaseClient.from('exams')
                .update({ status: targetStatus })
                .eq('id', examId);
            if (updErr) throw updErr;
        }

        // Show toast
        if (typeof showToast === 'function') {
            showToast(isPublishing ? "Exam published to student portal successfully!" : "Exam retracted to Draft.", 'success');
        } else {
            alert(isPublishing ? "Exam published to student portal successfully!" : "Exam retracted to Draft.");
        }

        // Refresh KPIs and Board
        await refreshPublishKPIs();
        await loadExamReleaseBoard();

    } catch (err) {
        console.error("Error toggling exam publish status:", err);
        alert("Failed to update status: " + err.message);
    }
};

// ================================================================
// TAB 2: CLASS MERITS & RANKINGS (Tree Mode & Leaderboard)
// Cached Structural Cascades & Debounced Status
// ================================================================

let _rankStatusTimer = null;
window.debouncedCheckRankStatus = function() {
    clearTimeout(_rankStatusTimer);
    _rankStatusTimer = setTimeout(checkRankStatus, 150);
};

window.loadRankDepartments = async function() {
    const instId = document.getElementById('rank-filter-institute')?.value;
    const select = document.getElementById('rank-filter-department');
    if (!select || !instId) return;
    
    const cacheKey = `depts_${instId}_${window.globalUserRole || 'ALL'}`;
    const depts = await getCachedPubData(cacheKey, async () => {
        let query = supabaseClient.from('departments').select('id, department_name').eq('institute_id', instId).is('deleted_at', null).order('department_name');
        if (window.globalUserRole === 'HOD' && window.userProfile) {
            const { data: staff } = await supabaseClient.from('staff_admissions').select('department_id').eq('profile_id', window.userProfile.id).eq('institute_id', instId).is('deleted_at', null);
            if (staff && staff.length > 0) {
                const allowedDeptIds = staff.map(s => s.department_id);
                query = query.in('id', allowedDeptIds);
            }
        }
        const { data } = await query;
        return data || [];
    });
    
    select.innerHTML = '<option value="">Select Department</option>';
    if (depts) {
        depts.forEach(d => select.innerHTML += `<option value="${d.id}">${d.department_name}</option>`);
        if (depts.length > 0) {
            select.value = depts[0].id;
            loadRankClasses();
        }
    }
};

window.loadRankAcademicYears = async function() {
    const instId = document.getElementById('rank-filter-institute')?.value;
    const select = document.getElementById('rank-filter-academic-year');
    if (!select || !instId) return;
    
    let years = (typeof globalAcademicYears !== 'undefined' && globalAcademicYears && globalAcademicYears.length > 0)
        ? globalAcademicYears.filter(y => y.institute_id === instId)
        : null;

    if (!years || years.length === 0) {
        years = await getCachedPubData(`years_${instId}`, async () => {
            const { data } = await supabaseClient.from('academic_years')
                .select('id, year_name, is_current')
                .eq('institute_id', instId)
                .order('start_date', { ascending: false });
            return data || [];
        });
    }

    select.innerHTML = '<option value="">Academic Year</option>';
    let curr = null;
    if (years) {
        years.forEach(y => {
            select.innerHTML += `<option value="${y.id}">${y.year_name}</option>`;
            if (y.is_current) curr = y.id;
        });
        if (curr) select.value = curr;
        loadRankExams();
    }
};

window.loadRankClasses = async function() {
    const deptId = document.getElementById('rank-filter-department')?.value;
    const select = document.getElementById('rank-filter-class');
    if (!select || !deptId) return;
    
    const classes = await getCachedPubData(`classes_${deptId}`, async () => {
        const { data } = await supabaseClient.from('classes').select('id, class_name').eq('department_id', deptId).is('deleted_at', null).order('class_name');
        return data || [];
    });

    select.innerHTML = '<option value="">Select Class</option>';
    if (classes) {
        classes.forEach(c => select.innerHTML += `<option value="${c.id}">${c.class_name}</option>`);
        if (classes.length > 0) {
            select.value = classes[0].id;
            loadRankSemesters();
        }
    }
};

window.loadRankSemesters = async function() {
    const clsId = document.getElementById('rank-filter-class')?.value;
    const select = document.getElementById('rank-filter-semester');
    if (!select || !clsId) return;

    const sems = await getCachedPubData(`sems_${clsId}`, async () => {
        const { data } = await supabaseClient.from('semesters').select('id, semester_name').eq('class_id', clsId).is('deleted_at', null).order('semester_name');
        return data || [];
    });

    select.innerHTML = '<option value="">Select Semester</option>';
    if (sems) {
        sems.forEach(s => select.innerHTML += `<option value="${s.id}">${s.semester_name}</option>`);
        if (sems.length > 0) {
            select.value = sems[0].id;
            debouncedCheckRankStatus();
        }
    }
};

window.loadRankExams = async function() {
    const instId = document.getElementById('rank-filter-institute')?.value;
    const yearId = document.getElementById('rank-filter-academic-year')?.value;
    const select = document.getElementById('rank-filter-exam');
    if (!select || !instId || !yearId) return;
    
    const exams = await getCachedPubData(`exams_${instId}_${yearId}`, async () => {
        const { data } = await supabaseClient.from('exams').select('id, title').eq('institute_id', instId).eq('academic_year_id', yearId).is('deleted_at', null).order('start_date', { ascending: false });
        return data || [];
    });

    select.innerHTML = '<option value="">Select Exam</option>';
    if (exams) {
        exams.forEach(e => select.innerHTML += `<option value="${e.id}">${e.title}</option>`);
        if (exams.length > 0) {
            select.value = exams[0].id;
            debouncedCheckRankStatus();
        }
    }
};

window.toggleRankExamDropdown = function() {
    const type = document.getElementById('rank-filter-type')?.value;
    const examSelect = document.getElementById('rank-filter-exam');
    if (!examSelect) return;
    if (type === 'COMBINED') {
        examSelect.multiple = true;
        examSelect.style.height = '120px';
    } else {
        examSelect.multiple = false;
        examSelect.style.height = 'auto';
    }
};

window.checkRankStatus = async function() {
    const clsId = document.getElementById('rank-filter-class')?.value;
    const semId = document.getElementById('rank-filter-semester')?.value;
    const rankType = document.getElementById('rank-filter-type')?.value || 'SINGLE';
    const examSelect = document.getElementById('rank-filter-exam');
    const statusDiv = document.getElementById('rank-generation-status');
    if (!statusDiv || !examSelect) return;

    let selectedExamIds = Array.from(examSelect.selectedOptions).map(opt => opt.value).filter(val => val !== "");
    if (!clsId || !semId || selectedExamIds.length === 0) {
        statusDiv.innerHTML = '<i class="fa-solid fa-circle-info"></i> Select all filters to check merit release status...';
        statusDiv.style.color = '#64748b';
        return;
    }

    statusDiv.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Checking merit status...';
    let dbRankType = rankType === 'SINGLE' ? 'OVERALL_EXAM' : 'CUSTOM_COMBINED';

    let query = supabaseClient.from('student_exam_ranks')
        .select('created_at, is_published')
        .eq('class_id', clsId)
        .eq('semester_id', semId)
        .eq('rank_type', dbRankType)
        .order('created_at', { ascending: false })
        .limit(1);

    if (rankType === 'SINGLE') {
        query = query.eq('exam_id', selectedExamIds[0]);
    }

    try {
        const { data, error } = await query;
        if (error) throw error;

        if (data && data.length > 0) {
            const dateStr = new Date(data[0].created_at).toLocaleString();
            const pubStatus = data[0].is_published 
                ? '<span style="color:#10b981; font-weight:800; background:#dcfce7; padding:2px 8px; border-radius:12px;">✅ Published Live</span>' 
                : '<span style="color:#b45309; font-weight:800; background:#fef3c7; padding:2px 8px; border-radius:12px;">🔒 Draft (Hidden)</span>';
            statusDiv.innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> Last Generated: ${dateStr} &nbsp; ${pubStatus}`;
            statusDiv.style.color = '#334155';
        } else {
            statusDiv.innerHTML = '<i class="fa-solid fa-circle-exclamation" style="color:#f59e0b;"></i> Ranks not calculated yet. Click Generate below.';
            statusDiv.style.color = '#d97706';
        }
    } catch (e) {
        statusDiv.innerHTML = 'Error checking status.';
    }
};

// ================================================================
// CALCULATE & DISPLAY CLASS LEADERBOARD (EXECUTIVE MATRIX)
// ================================================================
window.generateAndShowRanks = async function() {
    const instId = document.getElementById('rank-filter-institute')?.value;
    const yearId = document.getElementById('rank-filter-academic-year')?.value;
    const deptId = document.getElementById('rank-filter-department')?.value;
    const clsId = document.getElementById('rank-filter-class')?.value;
    const semId = document.getElementById('rank-filter-semester')?.value;
    const rankType = document.getElementById('rank-filter-type')?.value || 'SINGLE';

    const examSelect = document.getElementById('rank-filter-exam');
    let selectedExamIds = Array.from(examSelect.selectedOptions).map(opt => opt.value).filter(val => val !== "");

    if (!instId || !yearId || !deptId || !clsId || !semId || selectedExamIds.length === 0) {
        alert("Please select all filters and an exam to generate rankings.");
        return;
    }

    if (rankType === 'COMBINED' && selectedExamIds.length < 2) {
        alert("Please hold CTRL (or CMD) and select at least TWO exams for Combined Semester Ranking.");
        return;
    }

    const examId = selectedExamIds[0];
    const btn = document.getElementById('btn-generate-ranks');
    const container = document.getElementById('rankings-container');
    const header = document.getElementById('rankings-header-container');

    if (btn) {
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Calculating Ranks...';
        btn.disabled = true;
    }
    if (container) {
        container.style.display = 'block';
        container.innerHTML = `<div style="padding:4rem; text-align:center;">
            <i class="fa-solid fa-spinner fa-spin" style="font-size:2.5rem; color:#4f46e5; margin-bottom:1rem;"></i>
            <h4 style="font-family:'Outfit'; color:#1e293b; margin:0 0 0.5rem 0;">Evaluating High-Performance Merit Roster</h4>
            <p style="color:#64748b; font-size:0.9rem;">Crunching scores, ties, and academic classifications...</p>
        </div>`;
    }
    if (header) header.style.display = 'none';

    try {
        let rpcExecuted = false;
        if (rankType === 'SINGLE') {
            try {
                const { error: rpcError } = await supabaseClient.rpc('calculate_and_save_ranks', {
                    p_exam_id: examId,
                    p_class_id: clsId,
                    p_semester_id: semId
                });
                if (!rpcError) rpcExecuted = true;
            } catch (_) {}
        } else {
            try {
                const { error: rpcError } = await supabaseClient.rpc('calculate_custom_combined_ranks', {
                    p_exam_ids: selectedExamIds,
                    p_class_id: clsId,
                    p_semester_id: semId,
                    p_academic_year_id: yearId
                });
                if (!rpcError) rpcExecuted = true;
            } catch (_) {}
        }

        // Fetch ranks from student_exam_ranks
        let fetchQuery = supabaseClient.from('student_exam_ranks')
            .select('rank_number, total_marks, percentage, is_published, student_enrolments(roll_no, student_admissions(register_no, profiles!student_admissions_profile_id_fkey(full_name, profile_url, register_no)))')
            .eq('class_id', clsId)
            .eq('semester_id', semId)
            .order('rank_number', { ascending: true });

        if (rankType === 'SINGLE') {
            fetchQuery = fetchQuery.eq('exam_id', examId).eq('rank_type', 'OVERALL_EXAM');
        } else {
            fetchQuery = fetchQuery.is('exam_id', null).eq('rank_type', 'CUSTOM_COMBINED');
        }

        const { data: ranks, error: fetchError } = await fetchQuery;
        if (fetchError) throw fetchError;

        currentRankingsData = ranks || [];

        if (currentRankingsData.length === 0) {
            container.innerHTML = `<div style="background: white; border: 1px solid #e2e8f0; border-radius: 16px; text-align: center; padding: 3.5rem; color: #64748b;">
                <i class="fa-solid fa-users-slash" style="font-size: 2.5rem; color: #cbd5e1; margin-bottom: 1rem;"></i>
                <h4 style="font-family: 'Outfit'; color: #1e293b; margin: 0 0 0.4rem 0;">No Marks Found to Rank</h4>
                <p style="font-size: 0.9rem; margin: 0 auto; max-width: 380px;">Please enter marks for this class/exam before generating rankings.</p>
            </div>`;
            return;
        }

        // Render Valedictorian & Class Statistics Cards
        const totalCount = currentRankingsData.length;
        const topStudent = currentRankingsData[0];
        const topName = topStudent?.student_enrolments?.student_admissions?.profiles?.full_name || 'Top Student';
        const topRoll = topStudent?.student_enrolments?.roll_no || topStudent?.student_enrolments?.student_admissions?.register_no || topStudent?.student_enrolments?.student_admissions?.profiles?.register_no || '-';
        const topPercent = topStudent?.percentage || 0;
        const topMarks = topStudent?.total_marks || 0;

        let totalPerc = 0;
        let passCount = 0;
        currentRankingsData.forEach(r => {
            const p = parseFloat(r.percentage) || 0;
            totalPerc += p;
            if (p >= 40) passCount++;
        });
        const classAvg = (totalPerc / totalCount).toFixed(1);
        const passRate = ((passCount / totalCount) * 100).toFixed(1);

        const isPublished = currentRankingsData[0]?.is_published || false;
        currentPublishScope = {
            class_id: clsId,
            semester_id: semId,
            rank_type: rankType === 'SINGLE' ? 'OVERALL_EXAM' : 'CUSTOM_COMBINED',
            exam_id: rankType === 'SINGLE' ? examId : null
        };

        let statsHtml = `
            <div class="rank-summary-grid">
                <div class="rank-valedictorian-card">
                    <div style="font-size: 2.2rem;">🥇</div>
                    <div>
                        <div style="font-size: 0.74rem; font-weight: 800; color: #a16207; text-transform: uppercase; letter-spacing: 0.05em;">Valedictorian (Rank 1)</div>
                        <div style="font-family: 'Outfit'; font-size: 1.15rem; font-weight: 800; color: #0f172a; margin: 2px 0;">${topName}</div>
                        <div style="font-size: 0.8rem; color: #713f12; font-weight: 600;">${topPercent}% &bull; ${topMarks} Marks (${topRoll})</div>
                    </div>
                </div>
                <div class="publish-kpi-card">
                    <div class="publish-kpi-icon icon-emerald"><i class="fa-solid fa-chart-line"></i></div>
                    <div>
                        <div class="publish-kpi-val">${classAvg}%</div>
                        <div class="publish-kpi-lbl">Class Average</div>
                    </div>
                </div>
                <div class="publish-kpi-card">
                    <div class="publish-kpi-icon icon-sky"><i class="fa-solid fa-check-double"></i></div>
                    <div>
                        <div class="publish-kpi-val">${passRate}%</div>
                        <div class="publish-kpi-lbl">Pass Percentage</div>
                    </div>
                </div>
                <div class="publish-kpi-card">
                    <div class="publish-kpi-icon icon-indigo"><i class="fa-solid fa-users"></i></div>
                    <div>
                        <div class="publish-kpi-val">${totalCount}</div>
                        <div class="publish-kpi-lbl">Ranked Students</div>
                    </div>
                </div>
            </div>
        `;

        // Render Leaderboard Container & Controls
        let tableHtml = `
            <div style="background: white; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px -2px rgba(15, 23, 42, 0.04);">
                <div style="padding: 1.25rem 1.5rem; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
                    <div>
                        <h3 style="margin: 0; font-family: 'Outfit'; font-size: 1.15rem; color: #0f172a; font-weight: 700;">
                            Official Class Merit Leaderboard
                        </h3>
                        <div style="font-size: 0.82rem; color: #64748b; margin-top: 3px;">
                            Displaying verified student rankings and performance scores
                        </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                        <input type="text" id="rank-search-input" placeholder="Search student name or roll..." oninput="filterRankingsTable(this.value)" style="padding: 6px 14px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 0.82rem; width: 220px; font-family: inherit;">
                        <button type="button" class="btn" onclick="exportRankingsCSV()" style="padding: 6px 12px; font-size: 0.8rem; border-radius: 8px; background: #f8fafc; border: 1px solid #cbd5e1; color: #334155; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; cursor: pointer;">
                            <i class="fa-solid fa-file-csv" style="color: #10b981;"></i> Export CSV
                        </button>
                        <button type="button" class="btn" onclick="printRankingsGazette()" style="padding: 6px 12px; font-size: 0.8rem; border-radius: 8px; background: #f8fafc; border: 1px solid #cbd5e1; color: #334155; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; cursor: pointer;">
                            <i class="fa-solid fa-print" style="color: #6366f1;"></i> Print Gazette
                        </button>
                    </div>
                </div>

                <div style="overflow-x: auto;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.9rem;">
                        <thead>
                            <tr style="background: #f8fafc; border-bottom: 2px solid #e2e8f0; color: #475569; font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.05em;">
                                <th style="padding: 0.85rem 1.25rem; width: 90px; text-align: center;">Rank</th>
                                <th style="padding: 0.85rem 1.25rem;">Student Details</th>
                                <th style="padding: 0.85rem 1.25rem; text-align: center;">Roll / Reg ID</th>
                                <th style="padding: 0.85rem 1.25rem; text-align: center;">Total Marks</th>
                                <th style="padding: 0.85rem 1.25rem; text-align: center; width: 180px;">Percentage</th>
                                <th style="padding: 0.85rem 1.25rem; text-align: center;">Grade</th>
                                <th style="padding: 0.85rem 1.25rem; text-align: center;">Status</th>
                            </tr>
                        </thead>
                        <tbody id="rank-tbody">
        `;

        currentRankingsData.forEach(r => {
            let rankBadge = '';
            let rowBg = '#ffffff';

            if (r.rank_number === 1) {
                rankBadge = '<span class="rank-badge-pill rank-gold"><i class="fa-solid fa-crown"></i> 1st</span>';
                rowBg = '#fefce8';
            } else if (r.rank_number === 2) {
                rankBadge = '<span class="rank-badge-pill rank-silver"><i class="fa-solid fa-star"></i> 2nd</span>';
                rowBg = '#f8fafc';
            } else if (r.rank_number === 3) {
                rankBadge = '<span class="rank-badge-pill rank-bronze"><i class="fa-solid fa-award"></i> 3rd</span>';
                rowBg = '#fff7ed';
            } else {
                rankBadge = `<span class="rank-badge-pill rank-other">#${r.rank_number}</span>`;
            }

            const stName = r.student_enrolments?.student_admissions?.profiles?.full_name || 'Student';
            const stRoll = r.student_enrolments?.roll_no || r.student_enrolments?.student_admissions?.register_no || r.student_enrolments?.student_admissions?.profiles?.register_no || '-';
            const fallbackAvatar = `https://ui-avatars.com/api/?background=eef2ff&color=4f46e5&name=${encodeURIComponent(stName)}`;
            const avatarUrl = r.student_enrolments?.student_admissions?.profiles?.profile_url || fallbackAvatar;

            const perc = parseFloat(r.percentage) || 0;
            let grade = 'F';
            let gradeColor = '#ef4444';
            let gradeBg = '#fee2e2';
            let resultClass = 'Re-appear';

            if (perc >= 90) { grade = 'O'; gradeColor = '#059669'; gradeBg = '#d1fae5'; resultClass = 'Distinction'; }
            else if (perc >= 80) { grade = 'A+'; gradeColor = '#047857'; gradeBg = '#ecfdf5'; resultClass = 'First Class'; }
            else if (perc >= 70) { grade = 'A'; gradeColor = '#0284c7'; gradeBg = '#e0f2fe'; resultClass = 'First Class'; }
            else if (perc >= 60) { grade = 'B+'; gradeColor = '#2563eb'; gradeBg = '#eff6ff'; resultClass = 'Second Class'; }
            else if (perc >= 50) { grade = 'B'; gradeColor = '#4f46e5'; gradeBg = '#eef2ff'; resultClass = 'Second Class'; }
            else if (perc >= 40) { grade = 'C'; gradeColor = '#d97706'; gradeBg = '#fef3c7'; resultClass = 'Pass'; }

            tableHtml += `
                <tr style="border-bottom: 1px solid #f1f5f9; background: ${rowBg};" class="rank-row" data-name="${stName.toLowerCase()}" data-roll="${stRoll.toLowerCase()}">
                    <td style="padding: 0.85rem 1.25rem; text-align: center;">${rankBadge}</td>
                    <td style="padding: 0.85rem 1.25rem;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <img src="${avatarUrl}" alt="${stName}" onerror="this.src='${fallbackAvatar}'" style="width: 34px; height: 34px; border-radius: 50%; object-fit: cover;">
                            <div>
                                <div style="font-weight: 700; color: #1e293b;">${stName}</div>
                            </div>
                        </div>
                    </td>
                    <td style="padding: 0.85rem 1.25rem; text-align: center; font-weight: 600; color: #475569;">${stRoll}</td>
                    <td style="padding: 0.85rem 1.25rem; text-align: center; font-weight: 800; color: #0f172a; font-family: 'Outfit';">${r.total_marks}</td>
                    <td style="padding: 0.85rem 1.25rem; text-align: center;">
                        <div style="font-weight: 800; color: ${gradeColor}; margin-bottom: 3px;">${perc}%</div>
                        <div style="width: 100%; height: 6px; background: #e2e8f0; border-radius: 4px; overflow: hidden;">
                            <div style="width: ${Math.min(perc, 100)}%; height: 100%; background: ${gradeColor};"></div>
                        </div>
                    </td>
                    <td style="padding: 0.85rem 1.25rem; text-align: center;">
                        <span style="background: ${gradeBg}; color: ${gradeColor}; padding: 3px 10px; border-radius: 6px; font-weight: 800; font-size: 0.82rem;">${grade}</span>
                    </td>
                    <td style="padding: 0.85rem 1.25rem; text-align: center;">
                        <span style="font-size: 0.78rem; font-weight: 600; color: #64748b;">${resultClass}</span>
                    </td>
                </tr>
            `;
        });

        tableHtml += `</tbody></table></div></div>`;
        container.innerHTML = statsHtml + tableHtml;

        // Show the Publication Control Bar
        if (header) {
            header.style.display = 'flex';
            updatePublishButtonUI(isPublished);
        }

    } catch (e) {
        console.error("Error generating rankings:", e);
        if (container) {
            container.innerHTML = `<div style="padding:2rem; text-align:center; color:#ef4444;">
                <i class="fa-solid fa-circle-exclamation" style="font-size:2rem; margin-bottom:0.5rem;"></i>
                <p>Error calculating ranks: ${e.message}</p>
            </div>`;
        }
    } finally {
        if (btn) {
            btn.innerHTML = '<i class="fa-solid fa-bolt"></i> Generate Rankings';
            btn.disabled = false;
        }
        checkRankStatus();
        refreshPublishKPIs();
    }
};

window.filterRankingsTable = function(query) {
    const rows = document.querySelectorAll('.rank-row');
    const q = (query || '').toLowerCase().trim();
    rows.forEach(r => {
        const name = r.dataset.name || '';
        const roll = r.dataset.roll || '';
        if (!q || name.includes(q) || roll.includes(q)) {
            r.style.display = '';
        } else {
            r.style.display = 'none';
        }
    });
};

window.updatePublishButtonUI = function(isPublished) {
    const btn = document.getElementById('btn-publish-ranks');
    const icon = document.getElementById('publish-icon');
    const text = document.getElementById('publish-text');
    if (!btn || !icon || !text) return;

    if (isPublished) {
        btn.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
        btn.style.color = '#ffffff';
        btn.style.borderColor = '#10b981';
        btn.style.boxShadow = '0 3px 10px rgba(16, 185, 129, 0.3)';
        icon.className = 'fa-solid fa-eye';
        text.textContent = 'Published to Student Portal (Live)';
        btn.setAttribute('data-state', 'true');
    } else {
        btn.style.background = '#ffffff';
        btn.style.color = '#475569';
        btn.style.borderColor = '#cbd5e1';
        btn.style.boxShadow = 'none';
        icon.className = 'fa-solid fa-eye-slash';
        text.textContent = 'Hidden from Students (Draft)';
        btn.setAttribute('data-state', 'false');
    }
};

window.togglePublishRanks = async function() {
    if (!currentPublishScope) return;
    const btn = document.getElementById('btn-publish-ranks');
    const currentState = btn.getAttribute('data-state') === 'true';
    const newState = !currentState;
    const icon = document.getElementById('publish-icon');
    if (icon) icon.className = 'fa-solid fa-spinner fa-spin';

    try {
        let rpcWorked = false;
        try {
            const rpcPayload = {
                p_exam_id: currentPublishScope.rank_type === 'OVERALL_EXAM' ? currentPublishScope.exam_id : null,
                p_class_id: currentPublishScope.class_id,
                p_semester_id: currentPublishScope.semester_id,
                p_rank_type: currentPublishScope.rank_type,
                p_is_published: newState
            };
            const { error: rpcErr } = await supabaseClient.rpc('publish_secure_ranks', rpcPayload);
            if (!rpcErr) rpcWorked = true;
        } catch (_) {}

        if (!rpcWorked) {
            // Fallback direct update to student_exam_ranks
            let upd = supabaseClient.from('student_exam_ranks')
                .update({ is_published: newState })
                .eq('class_id', currentPublishScope.class_id)
                .eq('semester_id', currentPublishScope.semester_id)
                .eq('rank_type', currentPublishScope.rank_type);
            if (currentPublishScope.rank_type === 'OVERALL_EXAM') {
                upd = upd.eq('exam_id', currentPublishScope.exam_id);
            }
            const { error: updErr } = await upd;
            if (updErr) throw updErr;
        }

        updatePublishButtonUI(newState);
        if (typeof showToast === 'function') {
            showToast(newState ? "Class rankings are now LIVE on the Student Portal!" : "Class rankings are now hidden from students.", 'success');
        } else {
            alert(newState ? "Class rankings are now LIVE on the Student Portal!" : "Class rankings are now hidden from students.");
        }

        checkRankStatus();
        refreshPublishKPIs();

    } catch (err) {
        console.error("Error updating publish status:", err);
        alert("Failed to update status: " + err.message);
        updatePublishButtonUI(currentState);
    }
};

window.exportRankingsCSV = function() {
    if (!currentRankingsData || currentRankingsData.length === 0) {
        alert("No rankings data to export.");
        return;
    }

    let csv = 'Rank,Roll No,Student Name,Total Marks,Percentage,Grade\n';
    currentRankingsData.forEach(r => {
        const name = (r.student_enrolments?.student_admissions?.profiles?.full_name || '').replace(/,/g, ' ');
        const roll = r.student_enrolments?.roll_no || r.student_enrolments?.student_admissions?.register_no || r.student_enrolments?.student_admissions?.profiles?.register_no || '';
        const marks = r.total_marks || 0;
        const perc = r.percentage || 0;
        let grade = 'F';
        if (perc >= 90) grade = 'O';
        else if (perc >= 80) grade = 'A+';
        else if (perc >= 70) grade = 'A';
        else if (perc >= 60) grade = 'B+';
        else if (perc >= 50) grade = 'B';
        else if (perc >= 40) grade = 'C';

        csv += `${r.rank_number},${roll},${name},${marks},${perc}%,${grade}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Class_Rankings_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
};

window.printRankingsGazette = function() {
    window.print();
};

// ================================================================
// PUBLISHING COMMAND CENTER — TREE MODE
// ================================================================

window.switchPublishMode = function(mode) {
    if (mode === 'tree') window.switchPublishView('tree');
    else window.switchPublishView('leaderboard');
};

// ================================================================
// PERSISTENT NODE EXPANSION STATE TRACKER
// ================================================================
window._treeExpandedDepts = window._treeExpandedDepts || new Set();
window._treeExpandedClasses = window._treeExpandedClasses || new Set();

window.toggleDept = function(deptId) {
    if (window._treeExpandedDepts.has(deptId)) {
        window._treeExpandedDepts.delete(deptId);
    } else {
        window._treeExpandedDepts.add(deptId);
    }
    const body = document.getElementById(`dept-body-${deptId}`);
    const caret = document.getElementById(`dept-caret-${deptId}`);
    const isOpen = window._treeExpandedDepts.has(deptId);
    if (body) body.style.display = isOpen ? 'block' : 'none';
    if (caret) caret.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(-90deg)';
};

window.toggleClass = function(classId) {
    if (window._treeExpandedClasses.has(classId)) {
        window._treeExpandedClasses.delete(classId);
    } else {
        window._treeExpandedClasses.add(classId);
    }
    const body = document.getElementById(`class-body-${classId}`);
    const caret = document.getElementById(`class-caret-${classId}`);
    const isOpen = window._treeExpandedClasses.has(classId);
    if (body) body.style.display = isOpen ? 'block' : 'none';
    if (caret) caret.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(-90deg)';
};

window.toggleAllTreeNodes = function() {
    const btn = document.getElementById('btn-tree-expand-all');
    const deptBodies = document.querySelectorAll('[id^="dept-body-"]');
    const classBodies = document.querySelectorAll('[id^="class-body-"]');
    
    const anyCollapsed = Array.from(deptBodies).some(el => el.style.display === 'none') ||
                         Array.from(classBodies).some(el => el.style.display === 'none');

    if (anyCollapsed) {
        deptBodies.forEach(el => {
            el.style.display = 'block';
            window._treeExpandedDepts.add(el.id.replace('dept-body-', ''));
        });
        classBodies.forEach(el => {
            el.style.display = 'block';
            window._treeExpandedClasses.add(el.id.replace('class-body-', ''));
        });
        document.querySelectorAll('[id^="dept-caret-"], [id^="class-caret-"]').forEach(c => c.style.transform = 'rotate(0deg)');
        if (btn) btn.innerHTML = '<i class="fa-solid fa-down-left-and-up-right-to-center"></i> <span>Collapse All</span>';
    } else {
        deptBodies.forEach(el => {
            el.style.display = 'none';
            window._treeExpandedDepts.delete(el.id.replace('dept-body-', ''));
        });
        classBodies.forEach(el => {
            el.style.display = 'none';
            window._treeExpandedClasses.delete(el.id.replace('class-body-', ''));
        });
        document.querySelectorAll('[id^="dept-caret-"], [id^="class-caret-"]').forEach(c => c.style.transform = 'rotate(-90deg)');
        if (btn) btn.innerHTML = '<i class="fa-solid fa-up-right-and-down-left-from-center"></i> <span>Expand All</span>';
    }
};

window.toggleTreeExamDropdown = function() {
    const type = document.getElementById('tree-filter-rank-type')?.value || 'SINGLE';
    const examSelect = document.getElementById('tree-filter-exam');
    if (!examSelect) return;
    if (type === 'COMBINED') {
        examSelect.multiple = true;
        examSelect.style.height = '100px';
    } else {
        examSelect.multiple = false;
        examSelect.style.height = '32px';
    }
};

window.loadTreeAcademicYears = async function() {
    const instId = document.getElementById('tree-filter-institute')?.value;
    const sel = document.getElementById('tree-filter-academic-year');
    if (!sel || !instId) return;

    let years = (typeof globalAcademicYears !== 'undefined' && globalAcademicYears && globalAcademicYears.length > 0)
        ? globalAcademicYears.filter(y => y.institute_id === instId)
        : null;

    if (!years || years.length === 0) {
        years = await getCachedPubData(`years_${instId}`, async () => {
            const { data } = await supabaseClient.from('academic_years')
                .select('id, year_name, is_current')
                .eq('institute_id', instId)
                .order('start_date', { ascending: false });
            return data || [];
        });
    }

    sel.innerHTML = '<option value="">Academic Year</option>';
    let curr = null;
    if (years) {
        years.forEach(y => {
            sel.innerHTML += `<option value="${y.id}">${y.year_name}</option>`;
            if (y.is_current) curr = y.id;
        });
        if (curr) sel.value = curr;
        await loadTreeExams();
    }
};

window.loadTreeExams = async function() {
    const instId = document.getElementById('tree-filter-institute')?.value;
    const yearId = document.getElementById('tree-filter-academic-year')?.value;
    const sel = document.getElementById('tree-filter-exam');
    if (!sel || !instId || !yearId) return;

    const exams = await getCachedPubData(`exams_${instId}_${yearId}`, async () => {
        const { data } = await supabaseClient.from('exams')
            .select('id, title')
            .eq('institute_id', instId)
            .eq('academic_year_id', yearId)
            .is('deleted_at', null)
            .order('start_date', { ascending: false });
        return data || [];
    });

    sel.innerHTML = '<option value="">Select Exam</option>';
    if (exams) {
        exams.forEach(e => sel.innerHTML += `<option value="${e.id}">${e.title}</option>`);
        if (exams.length > 0) {
            sel.value = exams[0].id;
            loadTreeData();
        }
    }
};

// ================================================================
// LOAD TREE DATA — ZERO JUMP & STATE PRESERVING
// ================================================================
window.loadTreeData = async function(isSilentRefresh = false) {
    const instId = document.getElementById('tree-filter-institute')?.value;
    const yearId = document.getElementById('tree-filter-academic-year')?.value;
    const rankType = document.getElementById('tree-filter-rank-type')?.value || 'SINGLE';
    const examSelect = document.getElementById('tree-filter-exam');
    const container = document.getElementById('publish-tree-container');
    if (!container || !examSelect) return;

    // Track scroll offset before update
    const scrollEl = document.querySelector('.dashboard-body') || document.documentElement;
    const savedScrollTop = scrollEl.scrollTop || window.scrollY || 0;

    const selectedExamIds = Array.from(examSelect.selectedOptions).map(opt => opt.value).filter(val => val !== "");
    if (!instId || !yearId || selectedExamIds.length === 0) {
        container.innerHTML = `<div style="text-align: center; padding: 2.5rem; color: #94a3b8;">
            <i class="fa-solid fa-sitemap" style="font-size: 2.2rem; margin-bottom: 0.6rem; opacity: 0.3;"></i>
            <p style="font-weight: 600; font-size: 0.88rem;">Select Institute, Academic Year & Exam to load department tree.</p>
        </div>`;
        return;
    }

    if (rankType === 'COMBINED' && selectedExamIds.length < 2) {
        container.innerHTML = `<div style="text-align: center; padding: 2.5rem; color: #f59e0b;">
            <i class="fa-solid fa-triangle-exclamation" style="font-size: 2.2rem; margin-bottom: 0.6rem; opacity: 0.6;"></i>
            <p style="font-weight: 600; font-size: 0.88rem;">Please select at least 2 exams (CTRL+Click) for Combined Ranking.</p>
        </div>`;
        return;
    }

    if (!isSilentRefresh) {
        container.innerHTML = `<div style="text-align: center; padding: 2.5rem; color: #64748b;">
            <i class="fa-solid fa-spinner fa-spin" style="font-size: 1.8rem; margin-bottom: 0.6rem; color: #4f46e5;"></i>
            <p style="font-weight: 600; font-size: 0.88rem;">Loading department tree structure...</p>
        </div>`;
    }

    try {
        const { data: examSubjects, error: esErr } = await supabaseClient.from('exam_subjects')
            .select('department_id, class_id, semester_id')
            .in('exam_id', selectedExamIds)
            .is('deleted_at', null);
        
        if (esErr) throw esErr;
        if (!examSubjects || examSubjects.length === 0) {
            container.innerHTML = `<div style="text-align: center; padding: 2.5rem; color: #94a3b8;">
                <i class="fa-solid fa-folder-open" style="font-size: 2.2rem; margin-bottom: 0.6rem; opacity: 0.3;"></i>
                <p style="font-weight: 600; font-size: 0.88rem;">No subjects configured for this exam yet.</p>
            </div>`;
            return;
        }

        const examDeptIds = [...new Set(examSubjects.map(es => es.department_id))];
        const examClassIds = [...new Set(examSubjects.map(es => es.class_id))];
        const examSemIds = [...new Set(examSubjects.map(es => es.semester_id))];
        const validCombos = new Set(examSubjects.map(es => `${es.class_id}_${es.semester_id}`));

        let deptQuery = supabaseClient.from('departments').select('id, department_name').in('id', examDeptIds).is('deleted_at', null).order('department_name');
        if (window.globalUserRole === 'HOD' && window.userProfile) {
            const { data: staff } = await supabaseClient.from('staff_admissions').select('department_id').eq('profile_id', window.userProfile.id).eq('institute_id', instId).is('deleted_at', null);
            if (staff && staff.length > 0) {
                const allowedDeptIds = staff.map(s => s.department_id);
                const filteredDeptIds = examDeptIds.filter(id => allowedDeptIds.includes(id));
                deptQuery = supabaseClient.from('departments').select('id, department_name').in('id', filteredDeptIds).is('deleted_at', null).order('department_name');
            }
        }
        const { data: depts } = await deptQuery;
        if (!depts || depts.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 2.5rem; color: #94a3b8;"><p style="font-weight: 600;">No departments found for this exam.</p></div>';
            return;
        }

        const { data: classes } = await supabaseClient.from('classes').select('id, class_name, department_id').in('id', examClassIds).is('deleted_at', null).order('class_name');
        const { data: sems } = await supabaseClient.from('semesters').select('id, semester_name, class_id').in('id', examSemIds).is('deleted_at', null).order('semester_name');
        const semesters = sems || [];

        // Save for PDF generation resolution
        treeDepts = depts;
        treeClasses = classes || [];
        treeSemesters = semesters;

        const classIds = classes ? classes.map(c => c.id) : [];
        const semIds = semesters.map(s => s.id);
        let rankRecords = [];
        if (semIds.length > 0) {
            let rankQuery = supabaseClient.from('student_exam_ranks')
                .select('class_id, semester_id, rank_type, is_published, created_at')
                .in('semester_id', semIds)
                .in('class_id', classIds);
                
            if (rankType === 'COMBINED') {
                rankQuery = rankQuery.eq('rank_type', 'CUSTOM_COMBINED').is('exam_id', null);
            } else {
                rankQuery = rankQuery.eq('rank_type', 'OVERALL_EXAM').eq('exam_id', selectedExamIds[0]);
            }
            const { data: ranks } = await rankQuery;
            rankRecords = ranks || [];
        }

        const rankLookup = {};
        rankRecords.forEach(r => {
            const key = `${r.class_id}_${r.semester_id}`;
            if (!rankLookup[key] || new Date(r.created_at) > new Date(rankLookup[key].created_at)) {
                rankLookup[key] = r;
            }
        });

        // Initialize default expansion state on first load: open all depts & classes
        if (window._treeExpandedDepts.size === 0) {
            depts.forEach(d => window._treeExpandedDepts.add(d.id));
        }
        if (window._treeExpandedClasses.size === 0 && classes) {
            classes.forEach(c => window._treeExpandedClasses.add(c.id));
        }

        let html = '';
        let totalSemesters = 0, publishedCount = 0, generatedCount = 0, pendingCount = 0;

        depts.forEach(dept => {
            const deptClasses = (classes || []).filter(c => c.department_id === dept.id);
            if (deptClasses.length === 0) return;

            const isDeptOpen = window._treeExpandedDepts.has(dept.id);
            let classesHtml = '';

            deptClasses.forEach(cls => {
                const clsSems = semesters.filter(s => s.class_id === cls.id && validCombos.has(`${cls.id}_${s.id}`));
                if (clsSems.length === 0) return;

                const isClassOpen = window._treeExpandedClasses.has(cls.id);
                let semsHtml = '';

                clsSems.forEach(sem => {
                    totalSemesters++;
                    const key = `${cls.id}_${sem.id}`;
                    const rec = rankLookup[key];

                    let statusBadge, statusColor, actionBtn;
                    if (rec && rec.is_published) {
                        publishedCount++;
                        statusBadge = '<span style="background: #dcfce7; color: #166534; padding: 3px 8px; border-radius: 12px; font-size: 0.7rem; font-weight: 800;">✅ Published</span>';
                        statusColor = '#10b981';
                        const dateStr = new Date(rec.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                        actionBtn = `<span style="font-size: 0.7rem; color: #64748b; margin-right: 6px;"><i class="fa-regular fa-clock"></i> ${dateStr}</span>
                                     <button type="button" class="btn-pub-sm btn-pub-pdf" onclick="treeGeneratePDF('${cls.id}','${sem.id}', this)"><i class="fa-solid fa-file-pdf"></i> PDF</button>
                                     <button type="button" class="btn-pub-sm btn-pub-unpublish" onclick="treeUnpublish('${cls.id}','${sem.id}', this)"><i class="fa-solid fa-eye-slash"></i> Unpublish</button>`;
                    } else if (rec) {
                        generatedCount++;
                        statusBadge = '<span style="background: #fef3c7; color: #92400e; padding: 3px 8px; border-radius: 12px; font-size: 0.7rem; font-weight: 800;">🟡 Draft</span>';
                        statusColor = '#f59e0b';
                        const dateStr = new Date(rec.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                        actionBtn = `<span style="font-size: 0.7rem; color: #64748b; margin-right: 6px;"><i class="fa-regular fa-clock"></i> ${dateStr}</span>
                                     <button type="button" class="btn-pub-sm btn-pub-pdf" onclick="treeGeneratePDF('${cls.id}','${sem.id}', this)"><i class="fa-solid fa-file-pdf"></i> PDF</button>
                                     <button type="button" class="btn-pub-sm btn-pub-publish" onclick="treePublish('${cls.id}','${sem.id}', this)"><i class="fa-solid fa-bullhorn"></i> Publish</button>`;
                    } else {
                        pendingCount++;
                        statusBadge = '<span style="background: #fee2e2; color: #991b1b; padding: 3px 8px; border-radius: 12px; font-size: 0.7rem; font-weight: 800;">🔴 Pending</span>';
                        statusColor = '#ef4444';
                        actionBtn = `<button type="button" class="btn-pub-sm btn-pub-generate" onclick="treeGenerate('${cls.id}','${sem.id}','${yearId}', this)"><i class="fa-solid fa-bolt"></i> Generate</button>`;
                    }

                    semsHtml += `
                        <div class="tree-sem-row" style="border-left: 4px solid ${statusColor};">
                            <div style="display: flex; align-items: center; gap: 8px;">
                                <i class="fa-solid fa-graduation-cap" style="color: ${statusColor}; font-size: 0.8rem;"></i>
                                <span style="font-weight: 600; font-size: 0.84rem; color: #1e293b;">${sem.semester_name}</span>
                                ${statusBadge}
                            </div>
                            <div style="display: flex; align-items: center; gap: 5px;">
                                ${actionBtn}
                            </div>
                        </div>`;
                });

                classesHtml += `
                    <div class="tree-class-block">
                        <div class="tree-class-header" onclick="toggleClass('${cls.id}')">
                            <i id="class-caret-${cls.id}" class="fa-solid fa-chevron-down tree-caret-icon" style="transform: ${isClassOpen ? 'rotate(0deg)' : 'rotate(-90deg)'};"></i>
                            <i class="fa-solid fa-users" style="color: #4f46e5; font-size: 0.8rem;"></i>
                            <span style="font-weight: 700; font-size: 0.88rem; color: #0f172a;">${cls.class_name}</span>
                            <span style="font-size: 0.72rem; color: #94a3b8; font-weight: 600;">(${clsSems.length} sems)</span>
                        </div>
                        <div id="class-body-${cls.id}" style="display: ${isClassOpen ? 'block' : 'none'}; padding-left: 1.25rem; margin-top: 4px;">
                            ${semsHtml}
                        </div>
                    </div>`;
            });

            html += `
                <div class="tree-dept-card">
                    <div class="tree-dept-header" onclick="toggleDept('${dept.id}')">
                        <div class="tree-dept-title-wrap">
                            <i id="dept-caret-${dept.id}" class="fa-solid fa-chevron-down tree-caret-icon" style="transform: ${isDeptOpen ? 'rotate(0deg)' : 'rotate(-90deg)'};"></i>
                            <i class="fa-solid fa-building-columns" style="color: #6366f1; font-size: 0.95rem;"></i>
                            <span style="font-family: 'Outfit'; font-weight: 800; font-size: 0.96rem; color: #0f172a;">${dept.department_name}</span>
                            <span style="font-size: 0.72rem; color: #64748b; font-weight: 700; background: #e2e8f0; padding: 2px 7px; border-radius: 10px;">${deptClasses.length} classes</span>
                        </div>
                        <div style="font-size: 0.72rem; color: #94a3b8; font-weight: 600;">Click to toggle</div>
                    </div>
                    <div id="dept-body-${dept.id}" style="display: ${isDeptOpen ? 'block' : 'none'}; padding: 0.65rem 0.95rem;">
                        ${classesHtml}
                    </div>
                </div>`;
        });

        // Update live status chips in docked toolbar
        const elPub = document.getElementById('lbl-tree-published');
        if (elPub) elPub.textContent = publishedCount;
        const elGen = document.getElementById('lbl-tree-generated');
        if (elGen) elGen.textContent = generatedCount;
        const elPen = document.getElementById('lbl-tree-pending');
        if (elPen) elPen.textContent = pendingCount;
        const elTot = document.getElementById('lbl-tree-total');
        if (elTot) elTot.textContent = totalSemesters;

        // Render clean tree directly without top clutter
        container.innerHTML = html;

        // Restore scroll position smoothly
        requestAnimationFrame(() => {
            if (scrollEl) scrollEl.scrollTop = savedScrollTop;
        });

    } catch (e) {
        console.error('Tree load error:', e);
        container.innerHTML = `<div style="text-align: center; padding: 2rem; color: #ef4444;"><p style="font-weight: 600;">Error loading tree: ${e.message}</p></div>`;
    }
};

// ================================================================
// GENERATE, PUBLISH & UNPUBLISH — ZERO RESET ACTIONS
// ================================================================
window.treeGenerate = async function(classId, semId, yearId, btnEl) {
    const origHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
        btnEl.disabled = true;
        btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating...';
    }

    const rankType = document.getElementById('tree-filter-rank-type')?.value || 'SINGLE';
    const examSelect = document.getElementById('tree-filter-exam');
    const selectedExamIds = Array.from(examSelect.selectedOptions).map(opt => opt.value).filter(val => val !== "");
    
    try {
        if (rankType === 'COMBINED') {
            const { error } = await supabaseClient.rpc('calculate_custom_combined_ranks', {
                p_exam_ids: selectedExamIds,
                p_class_id: classId,
                p_semester_id: semId,
                p_academic_year_id: yearId
            });
            if (error) throw error;
        } else {
            const { error } = await supabaseClient.rpc('calculate_and_save_ranks', {
                p_exam_id: selectedExamIds[0],
                p_class_id: classId,
                p_semester_id: semId
            });
            if (error) throw error;
        }
        
        if (typeof showToast === 'function') showToast('Rankings generated successfully!', 'success');
        // Silent refresh preserves expanded nodes and scroll offset
        await loadTreeData(true);
        refreshPublishKPIs();
    } catch(e) {
        console.error(e);
        if (typeof showToast === 'function') showToast('Error generating ranks: ' + e.message, 'error');
        else alert('Error generating ranks: ' + e.message);
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.innerHTML = origHtml;
        }
    }
};

window.treePublish = async function(classId, semId, btnEl) {
    const origHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
        btnEl.disabled = true;
        btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Publishing...';
    }

    const rankType = document.getElementById('tree-filter-rank-type')?.value || 'SINGLE';
    const examSelect = document.getElementById('tree-filter-exam');
    const selectedExamIds = Array.from(examSelect.selectedOptions).map(opt => opt.value).filter(val => val !== "");
    
    try {
        const { error } = await supabaseClient.rpc('publish_secure_ranks', {
            p_exam_id: rankType === 'COMBINED' ? null : selectedExamIds[0],
            p_class_id: classId,
            p_semester_id: semId,
            p_rank_type: rankType === 'COMBINED' ? 'CUSTOM_COMBINED' : 'OVERALL_EXAM',
            p_is_published: true
        });
        if (error) throw error;
        if (typeof showToast === 'function') showToast('Published to student portal!', 'success');
        await loadTreeData(true);
        refreshPublishKPIs();
    } catch(e) {
        console.error(e);
        if (typeof showToast === 'function') showToast('Error publishing: ' + e.message, 'error');
        else alert('Error publishing: ' + e.message);
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.innerHTML = origHtml;
        }
    }
};

window.treeUnpublish = async function(classId, semId, btnEl) {
    const origHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
        btnEl.disabled = true;
        btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Hiding...';
    }

    const rankType = document.getElementById('tree-filter-rank-type')?.value || 'SINGLE';
    const examSelect = document.getElementById('tree-filter-exam');
    const selectedExamIds = Array.from(examSelect.selectedOptions).map(opt => opt.value).filter(val => val !== "");
    
    try {
        const { error } = await supabaseClient.rpc('publish_secure_ranks', {
            p_exam_id: rankType === 'COMBINED' ? null : selectedExamIds[0],
            p_class_id: classId,
            p_semester_id: semId,
            p_rank_type: rankType === 'COMBINED' ? 'CUSTOM_COMBINED' : 'OVERALL_EXAM',
            p_is_published: false
        });
        if (error) throw error;
        if (typeof showToast === 'function') showToast('Rankings hidden from students.', 'info');
        await loadTreeData(true);
        refreshPublishKPIs();
    } catch(e) {
        console.error(e);
        if (typeof showToast === 'function') showToast('Error unpublishing: ' + e.message, 'error');
        else alert('Error unpublishing: ' + e.message);
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.innerHTML = origHtml;
        }
    }
};

// ================================================================
// OFFICIAL REPORT CARDS PDF GENERATOR — 100% ACCURATE & NON-BLANK
// ================================================================
const REPORT_CARD_PRINT_STYLES = `
<style>
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap');
    @page {
        size: A4 portrait;
        margin: 12mm 10mm;
    }
    * { box-sizing: border-box; }
    body {
        font-family: 'Outfit', sans-serif;
        margin: 0;
        padding: 0;
        background: #ffffff;
        color: #0f172a;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
    }
    .report-card-sheet {
        page-break-after: always;
        break-after: page;
        min-height: 260mm;
        padding: 10mm;
        margin: 0 auto 20px auto;
        max-width: 800px;
        background: white;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
    }
    @media print {
        body { padding: 0; margin: 0; }
        .report-card-sheet {
            border: none;
            border-radius: 0;
            padding: 0;
            margin: 0;
            min-height: auto;
            max-width: none;
        }
        .no-print { display: none !important; }
    }
    .report-header { text-align: center; margin-bottom: 1.5rem; border-bottom: 2px solid #0f172a; padding-bottom: 1rem; }
    .report-header h1 { margin: 0; font-size: 22px; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 800; }
    .report-header h2 { margin: 0.35rem 0 0 0; font-size: 15px; color: #475569; font-weight: 600; text-transform: uppercase; }
    .report-header p { margin: 0.2rem 0 0 0; font-size: 13px; color: #64748b; font-weight: 500; }
    
    .meta-box { display: flex; justify-content: space-between; background: #f8fafc; padding: 10px 14px; border-radius: 8px; border: 1px solid #cbd5e1; margin-bottom: 1.25rem; align-items: center; }
    .meta-col { display: flex; flex-direction: column; gap: 0.25rem; }
    .meta-item { font-size: 13px; color: #475569; }
    .meta-item b { color: #0f172a; font-weight: 700; }

    .data-table { width: 100%; border-collapse: collapse; margin-bottom: 1.25rem; }
    .data-table th, .data-table td { border: 1px solid #cbd5e1; padding: 0.5rem 0.6rem; text-align: center; font-size: 12.5px; }
    .data-table th { background: #f1f5f9; font-weight: 700; color: #1e293b; text-transform: uppercase; font-size: 11.5px; }
    
    .status-pass { color: #16a34a; font-weight: 800; }
    .status-fail { color: #dc2626; font-weight: 800; }
    
    .summary-box { background: #f8fafc; padding: 1rem; border-radius: 8px; border: 1px solid #cbd5e1; display: flex; justify-content: space-around; text-align: center; margin-bottom: 2rem; }
    .summary-item h3 { margin: 0; font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700; }
    .summary-item p { margin: 0.25rem 0 0 0; font-size: 20px; font-weight: 800; color: #0f172a; }

    .footer { margin-top: 3.5rem; display: flex; justify-content: space-between; padding: 0 1rem; }
    .sig-line { border-top: 1.5px solid #64748b; width: 160px; text-align: center; padding-top: 0.4rem; font-size: 12px; font-weight: 600; color: #334155; }
</style>
`;

window.treeGeneratePDF = async function(classId, semId, btnEl) {
    const rankType = document.getElementById('tree-filter-rank-type')?.value || 'SINGLE';
    const examSelect = document.getElementById('tree-filter-exam');
    const selectedExamIds = Array.from(examSelect.selectedOptions).map(opt => opt.value).filter(val => val !== "");
    
    if (selectedExamIds.length === 0) {
        if (typeof showToast === 'function') showToast("Please select an exam first.", "warning");
        else alert("Please select at least one exam to generate PDF report cards.");
        return;
    }

    const clsObj = treeClasses.find(c => c.id === classId);
    const semObj = treeSemesters.find(s => s.id === semId);
    const deptObj = treeDepts.find(d => d.id === (clsObj ? clsObj.department_id : null));

    if (!clsObj || !semObj || !deptObj) {
        if (typeof showToast === 'function') showToast("Could not resolve class/semester details.", "error");
        else alert("Could not resolve class/semester details.");
        return;
    }

    const ogHtml = btnEl.innerHTML;
    btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Preparing...';
    btnEl.disabled = true;

    try {
        let reportData = [];
        if (rankType === 'COMBINED') {
            const { data, error } = await supabaseClient.rpc('get_combined_report_cards', {
                p_exam_ids: selectedExamIds,
                p_department_name: deptObj.department_name,
                p_class_name: clsObj.class_name,
                p_semester_name: semObj.semester_name,
                p_math_mode: 'AVERAGE'
            });
            if (error) throw error;
            reportData = data;
        } else {
            const { data, error } = await supabaseClient.rpc('get_bulk_report_cards', {
                p_exam_id: selectedExamIds[0],
                p_department_name: deptObj.department_name,
                p_class_name: clsObj.class_name,
                p_semester_name: semObj.semester_name
            });
            if (error) throw error;
            reportData = data;
        }

        if (!reportData || reportData.length === 0) {
            if (typeof showToast === 'function') showToast('No student marks found for this semester.', 'warning');
            else alert('No student data found for this class/semester.');
            btnEl.innerHTML = ogHtml;
            btnEl.disabled = false;
            return;
        }

        if (typeof renderStudentReportCardHTML !== 'function') {
            if (typeof showToast === 'function') showToast('Report renderer loading, please try again.', 'info');
            else alert('Report card renderer is loading, please try again in a moment.');
            btnEl.innerHTML = ogHtml;
            btnEl.disabled = false;
            return;
        }

        // Assemble clean sheets with dedicated page-break wrappers
        let allSheetsHtml = '';
        for (let i = 0; i < reportData.length; i++) {
            allSheetsHtml += `<div class="report-card-sheet">${renderStudentReportCardHTML(reportData[i])}</div>`;
        }

        const docTitle = `${clsObj.class_name}_${semObj.semester_name}_ReportCards`.replace(/\s+/g, '_');

        // Open pristine print / Save-as-PDF window
        const printWin = window.open('', '_blank');
        if (printWin) {
            printWin.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="utf-8">
                    <title>${docTitle}</title>
                    ${REPORT_CARD_PRINT_STYLES}
                </head>
                <body onload="setTimeout(() => window.print(), 500);">
                    <div class="no-print" style="position: sticky; top: 0; z-index: 1000; background: #eef2ff; border-bottom: 2px solid #c7d2fe; padding: 10px 16px; display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: #3730a3; font-weight: 600; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <i class="fa-solid fa-file-pdf" style="font-size: 16px; color: #4f46e5;"></i>
                            <span>Official Report Cards for <b>${clsObj.class_name} - ${semObj.semester_name}</b> (${reportData.length} Students). Select <b>"Save as PDF"</b> in printer destination.</span>
                        </div>
                        <button onclick="window.print()" style="background: #4f46e5; color: white; border: none; padding: 6px 14px; border-radius: 6px; font-weight: 700; cursor: pointer;">
                            <i class="fa-solid fa-print"></i> Print / Save as PDF
                        </button>
                    </div>
                    ${allSheetsHtml}
                </body>
                </html>
            `);
            printWin.document.close();
        } else {
            // Direct download fallback with properly positioned container (never offscreen -9999px!)
            const container = document.createElement('div');
            container.innerHTML = REPORT_CARD_PRINT_STYLES + allSheetsHtml;
            container.style.position = 'fixed';
            container.style.left = '0';
            container.style.top = '0';
            container.style.width = '210mm';
            container.style.background = '#ffffff';
            container.style.zIndex = '-99999';
            container.style.opacity = '1';
            container.style.pointerEvents = 'none';
            document.body.appendChild(container);

            if (typeof html2pdf === 'function') {
                const opt = {
                    margin:       [10, 10, 10, 10],
                    filename:     `${docTitle}.pdf`,
                    image:        { type: 'jpeg', quality: 0.98 },
                    html2canvas:  { scale: 2, useCORS: true },
                    jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
                };
                await html2pdf().set(opt).from(container).save();
            }
            document.body.removeChild(container);
        }

        btnEl.innerHTML = '<i class="fa-solid fa-check"></i> Ready';
        if (typeof showToast === 'function') showToast('Report Cards opened for printing/PDF export!', 'success');
        setTimeout(() => {
            btnEl.innerHTML = ogHtml;
            btnEl.disabled = false;
        }, 2500);

    } catch (e) {
        console.error("PDF Generation Error:", e);
        if (typeof showToast === 'function') showToast('Error generating PDF: ' + e.message, 'error');
        else alert('Error generating PDF: ' + e.message);
        btnEl.innerHTML = ogHtml;
        btnEl.disabled = false;
    }
};

// Auto-run on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    const pubView = document.getElementById('view-rankings');
    if (pubView && pubView.classList.contains('active')) {
        initPublishResultsView();
    }
});
