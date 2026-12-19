// ==========================================
// TEACHER MARKS ENTRY MODULE
// ==========================================

let currentMatrixSubjectId = null;
let currentMatrixSubjectData = null;

function openExamsHub() {
    closeAllHubs();
    document.getElementById('dashboard-screen').style.display = 'none';
    document.getElementById('bottom-nav').style.display = 'none';
    document.getElementById('exams-hub').style.display = 'block';
    
    // Switch to Exam List View initially
    document.getElementById('exam-list-view').style.display = 'block';
    document.getElementById('exam-matrix-view').style.display = 'none';
    
    loadTeacherExams();
}

async function loadTeacherExams() {
    try {
        const userUid = (await supabaseClient.auth.getUser()).data.user.id;
        const { data: profile } = await supabaseClient.from('profiles').select('id').eq('auth_user_id', userUid).single();
        
        const { data: assignments } = await supabaseClient.from('teacher_assignments')
            .select('subject_id')
            .eq('profile_id', profile.id)
            .eq('status', 'ACTIVE')
            .is('deleted_at', null);
            
        const grid = document.getElementById('exam-grid');
        if (!grid) return;
        grid.innerHTML = '';
        
        if (!assignments || assignments.length === 0) {
            grid.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 20px;">No active exams found</div>';
            return;
        }
        
        const subjectIds = [...new Set(assignments.map(a => a.subject_id))];
        
        const { data: examSubjects } = await supabaseClient.from('exam_subjects')
            .select('exam_id')
            .in('subject_id', subjectIds)
            .is('deleted_at', null);
            
        if (!examSubjects || examSubjects.length === 0) {
            grid.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 20px;">No active exams found</div>';
            return;
        }
        
        const examIds = [...new Set(examSubjects.map(es => es.exam_id))];
        
        const { data: exams, error } = await supabaseClient.from('exams')
            .select('id, title, start_date, end_date, status, academic_years(year_name)')
            .in('id', examIds)
            .is('deleted_at', null)
            .neq('status', 'CANCELLED')
            .order('start_date', { ascending: false });
            
        if (error) throw error;
        
        if (!exams || exams.length === 0) {
            grid.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 20px;">No active exams found</div>';
            return;
        }
        
        exams.forEach(ex => {
            const safeTitle = (ex.title || '').replace(/'/g, "\\'");
            const safeYear = (ex.academic_years ? ex.academic_years.year_name : '').replace(/'/g, "\\'");
            const safeStatus = (ex.status || '').replace(/'/g, "\\'");
            
            grid.innerHTML += `
                <div onclick="selectTeacherExam('${ex.id}', '${safeTitle}', '${safeYear}', '${safeStatus}')" style="background: white; border: 1px solid var(--border); border-radius: 16px; padding: 16px; display: flex; align-items: center; gap: 16px; cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 10px rgba(0,0,0,0.02);">
                    <div style="width: 48px; height: 48px; border-radius: 12px; background: #f8fafc; display: grid; place-items: center; flex-shrink: 0; color: #10b981;">
                        <i data-lucide="award" size="24"></i>
                    </div>
                    <div style="flex: 1;">
                        <h3 style="margin: 0 0 4px 0; font-size: 15px; font-weight: 800; color: var(--slate);">${ex.title}</h3>
                        <p style="margin: 0; font-size: 13px; color: var(--text-muted); font-weight: 500;">${safeYear} • ${ex.status}</p>
                    </div>
                    <i data-lucide="chevron-right" style="color: #cbd5e1;"></i>
                </div>
            `;
        });
        
        if (window.lucide) lucide.createIcons();
    } catch (err) {
        console.error('Error loading exams:', err);
        showToast('Failed to load exams', 'error');
    }
}

function selectTeacherExam(id, title, year, status) {
    document.getElementById('teacher-exam-select').value = id;
    document.getElementById('exam-trigger-title').innerText = title;
    document.getElementById('exam-trigger-subtitle').innerText = `${year} • ${status}`;
    
    if (typeof toggleExamGrid === 'function') toggleExamGrid();
    loadTeacherExamSubjects();
}

async function loadTeacherExamSubjects() {
    const examId = document.getElementById('teacher-exam-select').value;
    const container = document.getElementById('teacher-subjects-container');
    container.innerHTML = '';
    
    if (!examId) return;
    
    try {
        container.innerHTML = `<div style="text-align:center; padding: 20px; color: var(--text-muted);"><i class="fas fa-spinner fa-spin"></i> Loading assigned subjects...</div>`;
        
        const userUid = (await supabaseClient.auth.getUser()).data.user.id;
        const { data: profile } = await supabaseClient.from('profiles').select('id').eq('auth_user_id', userUid).single();
        
        const { data: assignments } = await supabaseClient.from('teacher_assignments')
            .select('subject_id')
            .eq('profile_id', profile.id)
            .eq('status', 'ACTIVE')
            .is('deleted_at', null);
            
        const mySubjIds = assignments ? assignments.map(a => a.subject_id) : [];
        
        const { data: subData, error } = await supabaseClient.from('exam_subjects')
            .select('id, exam_mode, max_marks, passing_marks, exam_date, start_time, end_time, subjects(subject_name, subject_code), departments(department_name), classes(class_name), semesters(semester_name)')
            .eq('exam_id', examId)
            .in('subject_id', mySubjIds)
            .is('deleted_at', null);
            
        if (error) throw error;
        
        container.innerHTML = '';
        
        if (!subData || subData.length === 0) {
            container.innerHTML = `
                <div style="background: var(--white); border-radius: 16px; padding: 30px 20px; text-align: center; border: 1px dashed var(--border);">
                    <i class="fas fa-folder-open" style="font-size: 32px; color: #CBD5E1; margin-bottom: 12px;"></i>
                    <h3 style="font-size: 15px; color: var(--slate); margin-bottom: 4px;">No Assigned Subjects</h3>
                    <p style="font-size: 13px; color: var(--text-muted);">You don't have any subjects assigned for grading in this exam.</p>
                </div>
            `;
            return;
        }
        
        const formattedData = subData.map(s => ({
            exam_subject_id: s.id,
            subject_name: s.subjects ? s.subjects.subject_name : '',
            subject_code: s.subjects ? s.subjects.subject_code : '',
            department_name: s.departments ? s.departments.department_name : '',
            class_name: s.classes ? s.classes.class_name : '',
            semester_name: s.semesters ? s.semesters.semester_name : '',
            exam_mode: s.exam_mode,
            max_marks: s.max_marks,
            passing_marks: s.passing_marks,
            exam_date: s.exam_date,
            start_time: s.start_time,
            end_time: s.end_time
        }));
        
        formattedData.forEach(sub => {
            const dateStr = sub.exam_date ? new Date(sub.exam_date).toLocaleDateString() : 'Not Scheduled';
            const timeStr = sub.start_time ? `${sub.start_time} - ${sub.end_time}` : '';
            
            container.innerHTML += `
                <div style="background: white; border-radius: 16px; border: 1px solid var(--border); box-shadow: 0 4px 12px rgba(0,0,0,0.02); overflow: hidden; position: relative;">
                    <!-- Decorative background blur -->
                    <div style="position: absolute; top: -15px; right: -15px; width: 80px; height: 80px; background: radial-gradient(circle, rgba(16,185,129,0.08) 0%, transparent 70%); border-radius: 50%;"></div>
                    
                    <div style="padding: 14px 16px; border-bottom: 1px solid #f1f5f9; display: flex; gap: 14px; align-items: center;">
                        <div style="width: 44px; height: 44px; border-radius: 12px; background: linear-gradient(135deg, #10b981, #059669); color: white; display: grid; place-items: center; flex-shrink: 0; box-shadow: 0 4px 10px rgba(16,185,129,0.2);">
                            <i data-lucide="pen-tool" size="20"></i>
                        </div>
                        <div style="flex: 1; position: relative; z-index: 1;">
                            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                                <h3 style="font-size: 15px; font-weight: 800; color: var(--slate); margin: 0; line-height: 1.2;">${sub.subject_name} <span style="color: var(--text-muted); font-size: 13px; font-weight: 600;">(${sub.subject_code})</span></h3>
                                <span style="display: inline-block; padding: 3px 8px; background: #ecfdf5; color: #059669; font-size: 9px; font-weight: 800; border-radius: 6px; text-transform: uppercase; letter-spacing: 0.5px;">
                                    ${sub.exam_mode}
                                </span>
                            </div>
                            <p style="font-size: 12px; color: var(--text-muted); font-weight: 600; margin: 0; display: flex; align-items: center; gap: 6px;">
                                <i data-lucide="users" size="12"></i> ${sub.class_name} • ${sub.batch_name || 'All Batches'}
                            </p>
                        </div>
                    </div>
                    
                    <div style="padding: 12px 16px; background: #f8fafc; display: flex; justify-content: space-between; align-items: center;">
                        <div style="display: flex; flex-direction: column; gap: 2px;">
                            <div style="font-size: 10px; color: var(--text-muted); text-transform: uppercase; font-weight: 800; letter-spacing: 0.5px;">Marks</div>
                            <div style="font-size: 14px; color: var(--slate); font-weight: 800;">
                                <span style="color: #10b981;">Pass: ${sub.passing_marks}</span> 
                                <span style="color: #cbd5e1; margin: 0 4px;">|</span> 
                                Max: ${sub.max_marks}
                            </div>
                        </div>
                        <button onclick='openTeacherExamMatrix(${JSON.stringify(sub).replace(/'/g, "&#39;")})' style="background: var(--slate); color: white; border: none; padding: 8px 14px; border-radius: 8px; font-size: 12px; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 6px; transition: 0.2s; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.1);">
                            Fill Marks <i data-lucide="arrow-right" size="14"></i>
                        </button>
                    </div>
                </div>
            `;
        });
        
        if (window.lucide) lucide.createIcons();
    } catch (err) {
        console.error('Error loading subjects:', err);
        showToast('Failed to load subjects', 'error');
        container.innerHTML = '';
    }
}

let currentExamStudentsData = [];
window.pendingExamSaves = {};

async function openTeacherExamMatrix(sub) {
    currentMatrixSubjectData = sub;
    const examId = document.getElementById('teacher-exam-select').value;
    window.pendingExamSaves = {};
    
    document.getElementById('matrix-subject-title').innerText = `${sub.subject_name} (${sub.exam_mode})`;
    document.getElementById('matrix-subject-meta').innerText = `${sub.class_name} • ${sub.batch_name || 'All Batches'} • Max: ${sub.max_marks} | Pass: ${sub.passing_marks}`;
    
    document.getElementById('exam-list-view').style.display = 'none';
    document.getElementById('exam-matrix-view').style.display = 'block';
    
    const tbody = document.getElementById('teacher-marks-tbody');
    tbody.innerHTML = `<div style="text-align:center; padding: 40px; color: var(--text-muted); font-size: 13px;"><i class="fas fa-spinner fa-spin"></i> Loading students...</div>`;
    
    try {
        const { data, error } = await supabaseClient.rpc('get_exam_marks_students', {
            p_exam_id: examId,
            p_exam_subject_id: sub.exam_subject_id
        });
        if (error) throw error;
        
        tbody.innerHTML = '';
        
        if (!data || data.length === 0) {
            tbody.innerHTML = `<div style="text-align:center; padding: 40px; color: var(--text-muted); font-size: 13px;">No students found for this class</div>`;
            return;
        }
        
        // Natural numeric sort by Roll Number
        data.sort((a, b) => {
            const numA = parseInt((a.roll_no || '').replace(/[^0-9]/g, '')) || 0;
            const numB = parseInt((b.roll_no || '').replace(/[^0-9]/g, '')) || 0;
            return numA - numB || (a.roll_no || '').localeCompare(b.roll_no || '');
        });

        // Load Draft Auto-Save from localStorage (prevents data loss)
        const draftKey = `draft_marks_${examId}_${sub.exam_subject_id}`;
        let draftData = {};
        try {
            const stored = localStorage.getItem(draftKey);
            if (stored) draftData = JSON.parse(stored);
        } catch(e){}

        currentExamStudentsData = data.map(st => {
            let status = st.attendance_status || 'PRESENT';
            let marks = (st.marks_obtained !== null && st.marks_obtained !== undefined) ? Number(st.marks_obtained) : null;
            let remarks = st.remarks || '';

            if (draftData[st.student_enrolment_id]) {
                const d = draftData[st.student_enrolment_id];
                status = d.status || status;
                marks = (d.marks !== '' && d.marks !== null && d.marks !== undefined) ? Number(d.marks) : null;
                remarks = d.remarks || remarks;
            }

            return {
                student_enrolment_id: st.student_enrolment_id,
                roll_no: st.roll_no || '-',
                full_name: st.full_name || 'Student',
                attendance_status: status,
                marks_obtained: marks,
                remarks: remarks
            };
        });

        document.getElementById('matrix-search').value = '';
        renderExamMatrixRows();
        updateExamStickySaveBar(0);
        
    } catch (err) {
        console.error('Error loading matrix:', err);
        showToast('Failed to load student list', 'error');
        tbody.innerHTML = `<div style="text-align:center; padding: 40px; color: var(--danger); font-size: 13px;">Error loading students</div>`;
    }
}

function renderExamMatrixRows() {
    const tbody = document.getElementById('teacher-marks-tbody');
    if (!tbody || !currentMatrixSubjectData) return;

    const maxMarks = Math.min(100, Math.max(1, parseInt(currentMatrixSubjectData.max_marks) || 40));
    const passMarks = Number(currentMatrixSubjectData.passing_marks) || 0;
    const searchVal = (document.getElementById('matrix-search')?.value || '').toLowerCase().trim();

    let graded = 0;
    let passed = 0;
    let failed = 0;
    let absent = 0;
    let visibleCount = 0;
    let html = '';

    currentExamStudentsData.forEach(st => {
        const searchData = `${st.roll_no} ${st.full_name}`.toLowerCase();
        if (searchVal && !searchData.includes(searchVal)) {
            return;
        }

        visibleCount++;
        const isAbsent = st.attendance_status === 'ABSENT';
        const marksNum = st.marks_obtained;
        const hasMarks = marksNum !== null && !isNaN(marksNum);

        if (isAbsent) {
            absent++;
            graded++;
        } else if (hasMarks) {
            graded++;
            if (marksNum >= passMarks) {
                passed++;
            } else {
                failed++;
            }
        }

        // Color coding: Green for Pass, Red for Fail, Muted for unselected
        const isPass = hasMarks && marksNum >= passMarks;
        const isFail = hasMarks && marksNum < passMarks;
        
        let marksSelectBg = '#f8fafc';
        let marksSelectColor = 'var(--text-muted)';
        let marksSelectBorder = '#e2e8f0';

        if (isPass) {
            marksSelectBg = '#ecfdf5';
            marksSelectColor = '#059669';
            marksSelectBorder = '#a7f3d0';
        } else if (isFail) {
            marksSelectBg = '#fef2f2';
            marksSelectColor = '#dc2626';
            marksSelectBorder = '#fecaca';
        }

        // Build marks select dropdown options 0 to maxMarks
        let marksSelectHtml = '';
        if (isAbsent) {
            marksSelectHtml = `<span style="font-size: 11px; font-weight: 900; background: #fee2e2; color: #b91c1c; padding: 3px 8px; border-radius: 6px; border: 1px solid #fca5a5; letter-spacing: 0.5px; height: 26px; display: inline-flex; align-items: center;">AB</span>`;
        } else {
            marksSelectHtml = `<select class="exam-marks-select" 
                data-student-id="${st.student_enrolment_id}" 
                onchange="onExamMarksSelectChanged('${st.student_enrolment_id}', this.value)"
                style="height: 28px; min-width: 58px; padding: 0 4px; border-radius: 6px; border: 1.5px solid ${marksSelectBorder}; background: ${marksSelectBg}; font-size: 12.5px; font-weight: 800; color: ${marksSelectColor}; outline: none; cursor: pointer; text-align: center; text-align-last: center; transition: all 0.15s;">
                <option value="">--</option>`;

            for (let m = 0; m <= maxMarks; m++) {
                const labelStr = m < 10 ? ('0' + m) : String(m);
                const isSelected = hasMarks && marksNum === m;
                marksSelectHtml += `<option value="${m}" ${isSelected ? 'selected' : ''}>${labelStr}</option>`;
            }
            marksSelectHtml += `</select>`;
        }

        // Compact 20% reduced height card (min-height ~42px)
        html += `
            <div class="matrix-student-card" data-student-id="${st.student_enrolment_id}" 
                style="background: white; border: 1.5px solid ${isAbsent ? '#fed7aa' : (isPass ? '#bbf7d0' : (isFail ? '#fecaca' : '#e2e8f0'))}; border-radius: 10px; padding: 6px 12px; min-height: 42px; display: flex; align-items: center; justify-content: space-between; gap: 10px; box-shadow: 0 1px 3px rgba(0,0,0,0.02); transition: all 0.15s; box-sizing: border-box;">
                
                <!-- Roll & Full Name -->
                <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1;">
                    <div style="width: 28px; height: 28px; border-radius: 7px; background: ${isAbsent ? '#fffbeb' : '#f8fafc'}; color: ${isAbsent ? '#b45309' : 'var(--slate)'}; font-weight: 800; font-size: 11px; display: grid; place-items: center; flex-shrink: 0; border: 1px solid ${isAbsent ? '#fde68a' : '#e2e8f0'};">
                        ${st.roll_no}
                    </div>
                    <span style="font-size: 12.5px; font-weight: 800; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1;">
                        ${st.full_name}
                    </span>
                </div>

                <!-- Right Controls: Marks Select / AB Badge + 1-Tap P/AB Toggle Button -->
                <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                    ${marksSelectHtml}

                    <!-- 1-Tap Attendance Toggle: P in green / AB in red (Zero native dropdown friction) -->
                    <button type="button" onclick="toggleExamStudentAttendance('${st.student_enrolment_id}')" 
                        title="Toggle Present / Absent"
                        style="width: 38px; height: 28px; border-radius: 7px; border: none; font-size: 11px; font-weight: 900; cursor: pointer; transition: all 0.15s; display: inline-flex; align-items: center; justify-content: center; ${isAbsent ? 'background: #ef4444; color: white; box-shadow: 0 2px 5px rgba(239,68,68,0.25);' : 'background: #10b981; color: white; box-shadow: 0 2px 5px rgba(16,185,129,0.2);'}">
                        ${isAbsent ? 'AB' : 'P'}
                    </button>
                </div>
            </div>
        `;
    });

    if (visibleCount === 0) {
        tbody.innerHTML = `<div style="text-align:center; padding: 24px; color: var(--text-muted); font-size: 12px;">No matching students found</div>`;
    } else {
        tbody.innerHTML = html;
    }

    // Update Live 4-Stats
    document.getElementById('stat-graded').innerText = `${graded}/${currentExamStudentsData.length}`;
    document.getElementById('stat-passed').innerText = passed;
    document.getElementById('stat-failed').innerText = failed;
    document.getElementById('stat-absent').innerText = absent;
}

function filterMatrixStudents(term) {
    renderExamMatrixRows();
}

function toggleExamStudentAttendance(studentId) {
    const student = currentExamStudentsData.find(s => s.student_enrolment_id === studentId);
    if (!student) return;

    if (student.attendance_status === 'ABSENT') {
        student.attendance_status = 'PRESENT';
        // Restore default passing marks or leave empty
    } else {
        student.attendance_status = 'ABSENT';
        student.marks_obtained = null; // Cleared when absent
    }

    trackExamPendingSave(studentId, student);
    renderExamMatrixRows();
}

function onExamMarksSelectChanged(studentId, valStr) {
    const student = currentExamStudentsData.find(s => s.student_enrolment_id === studentId);
    if (!student) return;

    student.marks_obtained = (valStr === '' || valStr === null) ? null : Number(valStr);
    student.attendance_status = 'PRESENT';

    trackExamPendingSave(studentId, student);
    renderExamMatrixRows();
}

function trackExamPendingSave(studentId, studentObj) {
    if (!window.pendingExamSaves) window.pendingExamSaves = {};
    window.pendingExamSaves[studentId] = {
        student_enrolment_id: studentId,
        attendance_status: studentObj.attendance_status,
        marks_obtained: studentObj.marks_obtained,
        remarks: studentObj.remarks || null
    };

    // Save in draft localStorage immediately without API call (Zero egress/bandwidth)
    saveExamDraftToLocalStorage();

    const unsavedCount = Object.keys(window.pendingExamSaves).length;
    updateExamStickySaveBar(unsavedCount);
}

function saveExamDraftToLocalStorage() {
    if (!currentMatrixSubjectData) return;
    const examId = document.getElementById('teacher-exam-select').value;
    const subjectId = currentMatrixSubjectData.exam_subject_id;
    const draftKey = `draft_marks_${examId}_${subjectId}`;

    const draftData = {};
    currentExamStudentsData.forEach(st => {
        draftData[st.student_enrolment_id] = {
            status: st.attendance_status,
            marks: st.marks_obtained !== null ? st.marks_obtained : '',
            remarks: st.remarks || ''
        };
    });

    try {
        localStorage.setItem(draftKey, JSON.stringify(draftData));
    } catch(e) {}
}

function updateExamStickySaveBar(unsavedCount) {
    const dot = document.getElementById('exam-save-dot');
    const text = document.getElementById('exam-save-status-text');
    const btn = document.getElementById('exam-marks-save-btn');

    if (unsavedCount > 0) {
        if (dot) dot.style.background = '#f59e0b';
        if (text) text.innerText = `${unsavedCount} Unsaved Change${unsavedCount === 1 ? '' : 's'}`;
        if (btn) {
            btn.style.opacity = '1';
            btn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> <span>Save Marks (${unsavedCount})</span>`;
        }
    } else {
        if (dot) dot.style.background = '#10b981';
        if (text) text.innerText = 'All marks saved';
        if (btn) {
            btn.style.opacity = '0.7';
            btn.innerHTML = `<i class="fa-solid fa-check"></i> <span>Saved</span>`;
        }
    }
}

async function saveTeacherMarks() {
    if (!currentMatrixSubjectData) return;
    
    const examId = document.getElementById('teacher-exam-select').value;
    const subjectId = currentMatrixSubjectData.exam_subject_id;
    
    const payload = currentExamStudentsData.map(st => {
        return {
            exam_subject_id: subjectId,
            student_enrolment_id: st.student_enrolment_id,
            attendance_status: st.attendance_status || 'PRESENT',
            marks_obtained: st.attendance_status === 'ABSENT' ? null : st.marks_obtained,
            grace_marks: 0,
            remarks: st.remarks || null
        };
    });

    const btn = document.getElementById('exam-marks-save-btn');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Saving...</span>';
    }
    
    try {
        // High efficiency: Single Bulk RPC call to prevent egress/server load
        const { data, error } = await supabaseClient.rpc('save_bulk_matrix_marks', {
            p_exam_id: examId,
            p_marks_data: payload
        });
        
        if (error) throw error;
        
        // Clear local draft and pending saves on success
        const draftKey = `draft_marks_${examId}_${subjectId}`;
        localStorage.removeItem(draftKey);
        window.pendingExamSaves = {};
        updateExamStickySaveBar(0);

        // Show smooth celebration confirmation animation modal
        const msgEl = document.getElementById('exam-save-success-msg');
        if (msgEl) {
            msgEl.innerText = `Recorded exam marks for ${payload.length} students.`;
        }
        const modal = document.getElementById('exam-save-success-modal');
        if (modal) modal.style.display = 'flex';

        // Award Faculty Points & Gamification in background
        try {
            const passingMarks = Number(currentMatrixSubjectData.passing_marks) || 0;
            const evaluated = payload.filter(p => p.attendance_status === 'PRESENT' && p.marks_obtained !== null);
            const passed = evaluated.filter(p => p.marks_obtained >= passingMarks);
            const passPct = evaluated.length > 0 ? Math.round((passed.length / evaluated.length) * 100) : 0;

            if (typeof window.awardTeacherPoints === 'function') {
                window.awardTeacherPoints(
                    'EXAM_MARKS',
                    5,
                    subjectId,
                    `marks_${examId}_${subjectId}`,
                    `Exam Marksheet Submitted (${evaluated.length} students)`
                );

                if (evaluated.length >= 5 && passPct >= 60) {
                    let outcomePts = 5;
                    let outcomeTitle = `Class Pass Rate: ${passPct}%`;
                    if (passPct === 100) {
                        outcomePts = 20;
                        outcomeTitle = `🌟 100% Zero Backlog Champion (${passed.length}/${evaluated.length} passed)`;
                    } else if (passPct >= 90) {
                        outcomePts = 15;
                        outcomeTitle = `🥇 Academic Excellence: ${passPct}% Pass Rate`;
                    } else if (passPct >= 75) {
                        outcomePts = 10;
                        outcomeTitle = `🥈 High Achiever: ${passPct}% Pass Rate`;
                    }

                    window.awardTeacherPoints(
                        'EXAM_OUTCOME',
                        outcomePts,
                        subjectId,
                        `exam_outcome_${examId}_${subjectId}`,
                        outcomeTitle
                    );
                }
            }
        } catch (pe) {
            console.warn('Exam marks points error:', pe);
        }
        
    } catch (err) {
        console.error('Error saving marks:', err);
        showToast('Failed to save marks', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
        }
    }
}

function closeExamSaveSuccessModal() {
    const modal = document.getElementById('exam-save-success-modal');
    if (modal) modal.style.display = 'none';
    closeExamMatrix();
}

function attemptCloseExamMatrix() {
    if (window.pendingExamSaves && Object.keys(window.pendingExamSaves).length > 0) {
        if (!confirm("You have unsaved marks! Are you sure you want to leave without saving?")) {
            return;
        }
    }
    closeExamMatrix();
}

function closeExamMatrix() {
    window.pendingExamSaves = {};
    document.getElementById('exam-matrix-view').style.display = 'none';
    document.getElementById('exam-list-view').style.display = 'block';
    loadTeacherExamSubjects();
}
