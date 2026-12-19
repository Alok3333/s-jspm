/**
 * OneCollege 360 ERP - Students Master Report & Dossier
 * Step 1: Clean, deduplicated Student List with Roll No, Student Name, and Parent Phone Number.
 */
(function() {
    let smrFilteredStudents = [];

    // Cascaded Dropdowns for Students Master Report
    async function cascadeSMR() {
        const yearSelect = document.getElementById('smr-year');
        const deptSelect = document.getElementById('smr-dept');
        const classSelect = document.getElementById('smr-class');
        const semSelect = document.getElementById('smr-sem');
        const batchSelect = document.getElementById('smr-batch');

        if (!yearSelect || !deptSelect) return;

        // Auto-populate Academic Year options from global year selector
        const globalYearSelect = document.getElementById('global-academic-year');
        if (yearSelect && globalYearSelect && yearSelect.options.length <= 1) {
            yearSelect.innerHTML = globalYearSelect.innerHTML;
            if (globalYearSelect.value) yearSelect.value = globalYearSelect.value;
        }

        // Auto-select initial filters matching global bar if available
        const globalInst = document.getElementById('global-institute')?.value;
        const globalYear = document.getElementById('global-academic-year')?.value;

        if (globalYear && (!yearSelect.value || yearSelect.value !== globalYear)) {
            yearSelect.value = globalYear;
        }

        // Populate Departments if empty
        if (deptSelect.options.length <= 1) {
            const instId = globalInst || (document.getElementById('global-institute')?.options[0]?.value);
            if (instId) {
                const { data: depts } = await supabaseClient
                    .from('departments')
                    .select('id, department_name, short_name')
                    .eq('institute_id', instId)
                    .is('deleted_at', null)
                    .order('department_name');

                deptSelect.innerHTML = '<option value="">Select Department</option>';
                (depts || []).forEach(d => {
                    const opt = document.createElement('option');
                    opt.value = d.id;
                    opt.textContent = d.short_name ? `${d.department_name} (${d.short_name})` : d.department_name;
                    deptSelect.appendChild(opt);
                });
            }
        }

        deptSelect.onchange = async () => {
            const deptId = deptSelect.value;
            classSelect.innerHTML = '<option value="">Select Class</option>';
            if (semSelect) semSelect.innerHTML = '<option value="">All Semesters</option>';
            if (batchSelect) batchSelect.innerHTML = '<option value="">All Batches</option>';
            if (!deptId) return;

            const { data: classes } = await supabaseClient
                .from('classes')
                .select('id, class_name')
                .eq('department_id', deptId)
                .is('deleted_at', null)
                .order('class_name');

            (classes || []).forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.id;
                opt.textContent = c.class_name;
                classSelect.appendChild(opt);
            });
        };

        classSelect.onchange = async () => {
            const classId = classSelect.value;
            if (semSelect) semSelect.innerHTML = '<option value="">All Semesters</option>';
            if (batchSelect) batchSelect.innerHTML = '<option value="">All Batches</option>';
            if (!classId) return;

            const [semRes, batchRes] = await Promise.all([
                supabaseClient
                    .from('semesters')
                    .select('id, semester_name')
                    .eq('class_id', classId)
                    .is('deleted_at', null)
                    .order('semester_name'),
                supabaseClient
                    .from('batches')
                    .select('id, batch_name')
                    .eq('class_id', classId)
                    .is('deleted_at', null)
                    .order('batch_name')
            ]);

            if (semSelect) {
                (semRes.data || []).forEach(s => {
                    const opt = document.createElement('option');
                    opt.value = s.id;
                    opt.textContent = s.semester_name;
                    semSelect.appendChild(opt);
                });
            }

            if (batchSelect) {
                (batchRes.data || []).forEach(b => {
                    const opt = document.createElement('option');
                    opt.value = b.id;
                    opt.textContent = b.batch_name;
                    batchSelect.appendChild(opt);
                });
            }
        };
    }

    async function generateStudentsMasterReport() {
        let yearId = document.getElementById('smr-year')?.value;
        if (!yearId) {
            yearId = document.getElementById('global-academic-year')?.value;
            const yearSelect = document.getElementById('smr-year');
            if (yearSelect && yearId) yearSelect.value = yearId;
        }

        const classId = document.getElementById('smr-class')?.value;
        const semId = document.getElementById('smr-sem')?.value || null;
        const batchId = document.getElementById('smr-batch')?.value || null;

        if (!yearId || !classId) {
            showToast("Please select Academic Year and Class to load students", "warning");
            return;
        }

        const tableCard = document.getElementById('smr-table-card');
        const statsContainer = document.getElementById('smr-stats-container');
        const tableContainer = document.getElementById('smr-table-container');

        if (tableCard) tableCard.style.display = 'block';
        if (statsContainer) statsContainer.style.display = 'block';
        if (tableContainer) {
            tableContainer.innerHTML = `
                <div style="padding:60px 20px; text-align:center;">
                    <div style="width:48px; height:48px; border-radius:50%; border:3px solid rgba(99,102,241,0.2); border-top-color:var(--primary-color); animation:smrSpin 0.8s linear infinite; margin:0 auto 16px;"></div>
                    <div style="font-size:1.05rem; font-weight:700; color:var(--text-main); font-family:'Outfit',sans-serif;">Loading Semester Master Dossier</div>
                    <div style="font-size:0.75rem; color:var(--text-muted); margin-top:6px;">Retrieving entire semester attendance, marks, and student dossiers...</div>
                </div>
                <style>@keyframes smrSpin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }</style>
            `;
        }

        try {
            // 1. FETCH ACTIVE STUDENT ENROLMENTS (Direct indexed queries for instant load)
            let enrolQuery = supabaseClient
                .from('student_enrolments')
                .select(`
                    id, roll_no, pnr_no, status, student_admission_id, semester_id, created_at,
                    student_admissions (
                        id, profile_id, parent_phone, snapshot_phone,
                        profiles:profile_id (full_name, email, phone, parent_phone)
                    ),
                    student_batches (
                        batch_id,
                        batches (id, batch_name)
                    )
                `)
                .eq('class_id', classId)
                .is('deleted_at', null);

            if (yearId) enrolQuery = enrolQuery.eq('academic_year_id', yearId);
            if (semId) enrolQuery = enrolQuery.eq('semester_id', semId);

            let { data: rawEnrols, error } = await enrolQuery;

            // Fallback 1: If 0 students found with semester filter, retry without semester filter
            // (in case student_enrolments.semester_id is NULL)
            if ((!rawEnrols || rawEnrols.length === 0) && semId) {
                let retry1 = supabaseClient
                    .from('student_enrolments')
                    .select(`
                        id, roll_no, pnr_no, status, student_admission_id, semester_id, created_at,
                        student_admissions (
                            id, profile_id, parent_phone, snapshot_phone,
                            profiles:profile_id (full_name, email, phone, parent_phone)
                        ),
                        student_batches (
                            batch_id,
                            batches (id, batch_name)
                        )
                    `)
                    .eq('class_id', classId)
                    .is('deleted_at', null);
                if (yearId) retry1 = retry1.eq('academic_year_id', yearId);
                const res1 = await retry1;
                if (res1.data && res1.data.length > 0) rawEnrols = res1.data;
            }

            // Fallback 2: If still 0 students found, retry without academic_year_id
            if (!rawEnrols || rawEnrols.length === 0) {
                let retry2 = supabaseClient
                    .from('student_enrolments')
                    .select(`
                        id, roll_no, pnr_no, status, student_admission_id, semester_id, created_at,
                        student_admissions (
                            id, profile_id, parent_phone, snapshot_phone,
                            profiles:profile_id (full_name, email, phone, parent_phone)
                        ),
                        student_batches (
                            batch_id,
                            batches (id, batch_name)
                        )
                    `)
                    .eq('class_id', classId)
                    .is('deleted_at', null);
                const res2 = await retry2;
                if (res2.data && res2.data.length > 0) rawEnrols = res2.data;
            }

            if (error && (!rawEnrols || rawEnrols.length === 0)) throw error;

            // DEDUPLICATION: Ensure each student appears strictly ONCE
            const uniqueStudentsMap = new Map();

            (rawEnrols || []).forEach(enrol => {
                const adm = enrol.student_admissions || {};
                const profile = adm.profiles || {};
                const key = enrol.student_admission_id || adm.id || enrol.pnr_no || (enrol.roll_no + '_' + (profile.full_name || ''));
                if (!uniqueStudentsMap.has(key)) {
                    uniqueStudentsMap.set(key, enrol);
                } else {
                    const existing = uniqueStudentsMap.get(key);
                    // If existing has no roll number but this one does, prefer this one
                    if ((!existing.roll_no || existing.roll_no === '-') && enrol.roll_no) {
                        uniqueStudentsMap.set(key, enrol);
                    }
                }
            });

            let enrolList = Array.from(uniqueStudentsMap.values());

            // Apply local Batch filter if selected
            if (batchId) {
                enrolList = enrolList.filter(e => {
                    const batches = e.student_batches || [];
                    return batches.some(b => String(b.batch_id) === String(batchId));
                });
            }

            // --- FETCH ALL ASSIGNED SUBJECTS FOR THIS CLASS / SEMESTER ---
            const subjectMap = new Map();

            if (semId) {
                const { data: semSubjs } = await supabaseClient
                    .from('subjects')
                    .select('id, subject_name, subject_code, semester_id, subject_type')
                    .eq('semester_id', semId)
                    .is('deleted_at', null)
                    .order('subject_name');
                (semSubjs || []).forEach(s => subjectMap.set(s.id, s));
            } else {
                // Fetch all semesters for this class
                const { data: sems } = await supabaseClient
                    .from('semesters')
                    .select('id')
                    .eq('class_id', classId)
                    .is('deleted_at', null);
                const semIds = (sems || []).map(s => s.id);
                if (semIds.length > 0) {
                    const { data: classSubjs } = await supabaseClient
                        .from('subjects')
                        .select('id, subject_name, subject_code, semester_id, subject_type')
                        .in('semester_id', semIds)
                        .is('deleted_at', null)
                        .order('subject_name');
                    (classSubjs || []).forEach(s => subjectMap.set(s.id, s));
                }
            }

            // Also include any subjects from teacher assignments for this class & year
            try {
                let taQuery = supabaseClient
                    .from('teacher_assignments')
                    .select('subject_id, academic_year_id, subjects(id, subject_name, subject_code, semester_id, subject_type)')
                    .eq('class_id', classId)
                    .is('deleted_at', null);

                if (yearId) taQuery = taQuery.eq('academic_year_id', yearId);

                let { data: taList } = await taQuery;
                if ((!taList || taList.length === 0) && yearId) {
                    const fallbackTa = await supabaseClient
                        .from('teacher_assignments')
                        .select('subject_id, academic_year_id, subjects(id, subject_name, subject_code, semester_id, subject_type)')
                        .eq('class_id', classId)
                        .is('deleted_at', null);
                    if (fallbackTa.data && fallbackTa.data.length > 0) {
                        taList = fallbackTa.data;
                    }
                }

                (taList || []).forEach(ta => {
                    if (ta.subjects && !subjectMap.has(ta.subjects.id)) {
                        subjectMap.set(ta.subjects.id, ta.subjects);
                    }
                });
            } catch (taErr) {
                console.warn('Teacher assignments fetch note:', taErr);
            }

            const subjectsList = Array.from(subjectMap.values());
            // Natural sort subjects alphabetically by subject_name
            subjectsList.sort((a, b) => (a.subject_name || '').localeCompare(b.subject_name || '', undefined, { numeric: true }));

            // --- FETCH ALL EXAMS SCHEDULED FOR SUBJECTS IN THIS CLASS / SEMESTER ---
            const subjIds = subjectsList.map(s => s.id);
            const subjectExamsMap = new Map(); // subjectId -> array of { examSubjectId, examId, title, maxMarks }
            const examSubjectToSubjMap = new Map(); // exam_subject_id -> subject_id

            if (subjIds.length > 0) {
                try {
                    let examSubjQuery = supabaseClient
                        .from('exam_subjects')
                        .select(`
                            id, exam_id, subject_id, class_id, semester_id, max_marks, passing_marks,
                            exams (id, title, type, status, start_date, academic_year_id, deleted_at)
                        `)
                        .in('subject_id', subjIds)
                        .is('deleted_at', null);

                    const { data: rawExamSubjects, error: esErr } = await examSubjQuery;
                    if (esErr) console.warn('exam_subjects query note:', esErr);

                    (rawExamSubjects || []).forEach(es => {
                        if (!es.exams || es.exams.deleted_at) return;
                        if (es.exams.status === 'CANCELLED') return;

                        // Match academic year if specified
                        if (yearId) {
                            const examYear = es.exams.academic_year_id || es.academic_year_id;
                            if (examYear && examYear !== yearId) return;
                        }

                        // Match class if specified on exam_subjects
                        if (classId && es.class_id && es.class_id !== classId) return;

                        // Match semester if specific semester chosen and specified on exam_subjects
                        if (semId && es.semester_id && es.semester_id !== semId) return;

                        examSubjectToSubjMap.set(es.id, es.subject_id);

                        if (!subjectExamsMap.has(es.subject_id)) {
                            subjectExamsMap.set(es.subject_id, []);
                        }
                        const list = subjectExamsMap.get(es.subject_id);
                        if (!list.some(e => e.examId === es.exam_id)) {
                            list.push({
                                examSubjectId: es.id,
                                examId: es.exam_id,
                                title: (es.exams.title || 'Exam').trim(),
                                type: es.exams.type,
                                maxMarks: parseFloat(es.max_marks) || 100
                            });
                        }
                    });
                } catch (esEx) {
                    console.warn('Exam subjects query exception:', esEx);
                }
            }

            // --- FETCH MARKS FOR ALL ENROLLED STUDENTS ---
            const allEnrolIds = enrolList.map(e => e.id);
            const marksLookup = new Map(); // multi-key: studentEnrolmentId + '_' + subjectId + '_' + examId, or studentEnrolmentId + '_' + examSubjectId

            // Direct query exam_student_marks with deep join to guarantee ALL taken exams and marks appear
            if (allEnrolIds.length > 0) {
                try {
                    const { data: rawMarks, error: marksErr } = await supabaseClient
                        .from('exam_student_marks')
                        .select(`
                            id, exam_id, exam_subject_id, student_enrolment_id, marks_obtained, attendance_status, is_pass,
                            exam_subjects (
                                id, exam_id, subject_id, max_marks, passing_marks,
                                exams (id, title, type, status, academic_year_id, deleted_at),
                                subjects (id, subject_name, subject_code)
                            )
                        `)
                        .in('student_enrolment_id', allEnrolIds)
                        .is('deleted_at', null);

                    if (marksErr) console.warn('exam_student_marks query note:', marksErr);

                    (rawMarks || []).forEach(m => {
                        const es = m.exam_subjects;
                        const ex = es ? es.exams : null;
                        const subj = es ? es.subjects : null;
                        const subjId = (es && es.subject_id) ? es.subject_id : examSubjectToSubjMap.get(m.exam_subject_id);
                        const examId = m.exam_id || (es ? es.exam_id : null) || (ex ? ex.id : null);

                        // If marks exist for an exam taken, ensure the exam column exists under this subject
                        if (subjId && ex && !ex.deleted_at && ex.status !== 'CANCELLED') {
                            if (es && es.id) examSubjectToSubjMap.set(es.id, subjId);

                                // If subject wasn't in list (e.g. elective taken), dynamically register
                                if (!subjectMap.has(subjId) && subj) {
                                    subjectMap.set(subjId, subj);
                                    if (!subjectsList.some(s => s.id === subjId)) {
                                        subjectsList.push(subj);
                                    }
                                }

                                if (!subjectExamsMap.has(subjId)) {
                                    subjectExamsMap.set(subjId, []);
                                }
                                const list = subjectExamsMap.get(subjId);
                                const existing = list.find(e => e.examId === ex.id);
                                if (!existing) {
                                    list.push({
                                        examSubjectId: es ? es.id : m.exam_subject_id,
                                        examId: ex.id,
                                        title: (ex.title || 'Exam').trim(),
                                        type: ex.type,
                                        maxMarks: (es && es.max_marks) ? parseFloat(es.max_marks) : 100
                                    });
                                } else if (!existing.examSubjectId && es && es.id) {
                                    existing.examSubjectId = es.id;
                                    if (es.max_marks) existing.maxMarks = parseFloat(es.max_marks);
                                }
                            }

                        const markObj = {
                            marks_obtained: m.marks_obtained,
                            attendance_status: (m.attendance_status || 'PRESENT').toUpperCase(),
                            is_pass: m.is_pass
                        };

                        // Multi-key indexing for guaranteed lookups
                        if (m.student_enrolment_id) {
                            if (subjId && examId) {
                                marksLookup.set(`${m.student_enrolment_id}_${subjId}_${examId}`, markObj);
                            }
                            if (m.exam_subject_id) {
                                marksLookup.set(`${m.student_enrolment_id}_${m.exam_subject_id}`, markObj);
                            }
                            if (examId) {
                                marksLookup.set(`${m.student_enrolment_id}_${examId}`, markObj);
                            }
                        }
                    });
                } catch (mErr) {
                    console.warn('exam_student_marks fetch note:', mErr);
                }
            }

            // Natural sort exams under each subject by title (e.g. Test 1 before Test 2)
            subjectExamsMap.forEach(exams => {
                exams.sort((a, b) => (a.title || '').localeCompare(b.title || '', undefined, { numeric: true }));
            });

            // Extract all unique semester exams across all subjects
            const allSemesterExamsMap = new Map(); // examId -> { examId, title, type }
            subjectExamsMap.forEach(exams => {
                exams.forEach(ex => {
                    if (!allSemesterExamsMap.has(ex.examId)) {
                        allSemesterExamsMap.set(ex.examId, {
                            examId: ex.examId,
                            title: ex.title,
                            type: ex.type
                        });
                    }
                });
            });
            const semesterExamsList = Array.from(allSemesterExamsMap.values());
            semesterExamsList.sort((a, b) => (a.title || '').localeCompare(b.title || '', undefined, { numeric: true }));

            // --- FETCH ENTIRE SEMESTER ATTENDANCE (WITH ACADEMIC SUMMARY PARITY) ---
            const attStatsMap = new Map(); // key: enrolId + '_' + subjectId -> { present: 0, total: 0 }

            if (allEnrolIds.length > 0) {
                // 1. Identify subjects in the chosen semester (if semester filter is active)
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
                        console.warn("SMR sem subjects fetch note:", sErr);
                    }
                }

                let rpcAttSuccess = false;
                try {
                    const globalInst = document.getElementById('global-institute')?.value || null;
                    const { data: matrixData, error: matrixErr } = await supabaseClient.rpc('get_academic_attendance_matrix', {
                        p_institute_id: globalInst,
                        p_year_id: yearId || null,
                        p_class_id: classId,
                        p_batch_id: batchId || null
                    });

                    if (!matrixErr && Array.isArray(matrixData) && matrixData.length > 0) {
                        rpcAttSuccess = true;
                        matrixData.forEach(row => {
                            if (semSubjectIds && !semSubjectIds.has(row.subject_id)) return;
                            const key = row.student_enrolment_id + '_' + row.subject_id;
                            attStatsMap.set(key, {
                                present: parseInt(row.attended, 10) || 0,
                                total: parseInt(row.held, 10) || 0
                            });
                        });
                    }
                } catch (rpcEx) {
                    console.warn("get_academic_attendance_matrix RPC note in SMR, using direct query:", rpcEx);
                }

                // 2. Resilient direct query fallback: Retrieve entire semester sessions without date bounds
                if (!rpcAttSuccess) {
                    try {
                        let taQuery = supabaseClient
                            .from('teacher_assignments')
                            .select('id, subject_id, class_id, academic_year_id, subjects(id, semester_id)')
                            .eq('class_id', classId)
                            .is('deleted_at', null);

                        if (yearId) taQuery = taQuery.eq('academic_year_id', yearId);
                        if (batchId) taQuery = taQuery.or(`batch_id.is.null,batch_id.eq.${batchId}`);

                        let { data: classTas } = await taQuery;
                        if ((!classTas || classTas.length === 0) && yearId) {
                            const fallbackTa = await supabaseClient
                                .from('teacher_assignments')
                                .select('id, subject_id, class_id, academic_year_id, subjects(id, semester_id)')
                                .eq('class_id', classId)
                                .is('deleted_at', null);
                            if (fallbackTa.data && fallbackTa.data.length > 0) classTas = fallbackTa.data;
                        }

                        let matchingTas = classTas || [];
                        if (semId) {
                            const semFiltered = matchingTas.filter(ta => ta.subjects && ta.subjects.semester_id === semId);
                            if (semFiltered.length > 0) matchingTas = semFiltered;
                        }

                        const taMap = new Map();
                        matchingTas.forEach(ta => {
                            if (ta.subject_id) taMap.set(ta.id, ta.subject_id);
                        });

                        const taIds = Array.from(taMap.keys());
                        if (taIds.length > 0) {
                            let { data: rawSessions } = await supabaseClient
                                .from('attendance_sessions')
                                .select('id, teacher_assignment_id, attendance_date, status')
                                .in('teacher_assignment_id', taIds)
                                .neq('status', 'CANCELLED')
                                .is('deleted_at', null);

                            const sessionSubjMap = new Map();
                            (rawSessions || []).forEach(s => {
                                const subjId = taMap.get(s.teacher_assignment_id);
                                if (subjId) sessionSubjMap.set(s.id, subjId);
                            });

                            const sessionIds = Array.from(sessionSubjMap.keys());
                            if (sessionIds.length > 0) {
                                const chunkSize = 200;
                                for (let i = 0; i < sessionIds.length; i += chunkSize) {
                                    const chunk = sessionIds.slice(i, i + chunkSize);
                                    const { data: rawAttRecords } = await supabaseClient
                                        .from('attendance_records')
                                        .select('attendance_session_id, student_enrolment_id, status')
                                        .in('attendance_session_id', chunk)
                                        .in('student_enrolment_id', allEnrolIds)
                                        .is('deleted_at', null);

                                    (rawAttRecords || []).forEach(rec => {
                                        const subjId = sessionSubjMap.get(rec.attendance_session_id);
                                        if (!subjId) return;
                                        const key = rec.student_enrolment_id + '_' + subjId;
                                        if (!attStatsMap.has(key)) {
                                            attStatsMap.set(key, { present: 0, total: 0 });
                                        }
                                        const stat = attStatsMap.get(key);
                                        stat.total++;
                                        if (rec.status === 'PRESENT' || rec.status === 'LATE') {
                                            stat.present++;
                                        }
                                    });
                                }
                            }
                        }
                    } catch (attErr) {
                        console.warn("Direct semester attendance fallback query note:", attErr);
                    }
                }
            }

            // --- FETCH SUBJECT-WISE ASSIGNMENTS ---
            const assignStatsMap = new Map(); // key: enrolId + '_' + subjectId -> { completed: 0, total: 0 }

            if (subjectsList.length > 0 && allEnrolIds.length > 0) {
                try {
                    const subjIds = subjectsList.map(s => s.id);
                    let assignQuery = supabaseClient
                        .from('unit_assignments')
                        .select('id, subject_id, batch_id')
                        .in('subject_id', subjIds)
                        .is('deleted_at', null);

                    if (yearId) assignQuery = assignQuery.eq('academic_year_id', yearId);

                    const { data: rawAssignments } = await assignQuery;
                    const validAssignments = rawAssignments || [];
                    const assignmentIds = validAssignments.map(a => a.id);

                    const assignmentsBySubj = new Map();
                    validAssignments.forEach(a => {
                        if (!assignmentsBySubj.has(a.subject_id)) {
                            assignmentsBySubj.set(a.subject_id, []);
                        }
                        assignmentsBySubj.get(a.subject_id).push(a);
                    });

                    const submissionsSet = new Set();
                    if (assignmentIds.length > 0) {
                        const { data: rawSubs } = await supabaseClient
                            .from('student_assignment_submissions')
                            .select('assignment_id, student_enrolment_id, is_completed')
                            .in('assignment_id', assignmentIds)
                            .in('student_enrolment_id', allEnrolIds)
                            .eq('is_completed', true);

                        (rawSubs || []).forEach(s => {
                            submissionsSet.add(s.student_enrolment_id + '_' + s.assignment_id);
                        });
                    }

                    enrolList.forEach(enrol => {
                        const studentBatchIds = (enrol.student_batches || []).map(sb => String(sb.batch_id));

                        subjectsList.forEach(subj => {
                            const subjAssignments = assignmentsBySubj.get(subj.id) || [];
                            const applicable = subjAssignments.filter(a => {
                                if (!a.batch_id) return true;
                                return studentBatchIds.includes(String(a.batch_id));
                            });

                            const total = applicable.length;
                            let completed = 0;
                            applicable.forEach(a => {
                                if (submissionsSet.has(enrol.id + '_' + a.id)) {
                                    completed++;
                                }
                            });

                            assignStatsMap.set(enrol.id + '_' + subj.id, { completed, total });
                        });
                    });
                } catch (asgnErr) {
                    console.warn("Subject assignments fetch note:", asgnErr);
                }
            }

            // Build Student Records: Roll No, Student Name, Parent Phone, and Subject Marks, Attendance & Assignments
            const students = enrolList.map(enrol => {
                const adm = enrol.student_admissions || {};
                const profile = adm.profiles || {};
                const parentPhone = adm.parent_phone || profile.parent_phone || '';
                const studentPhone = profile.phone || adm.snapshot_phone || '';

                const batchNames = (enrol.student_batches || [])
                    .map(sb => sb.batches?.batch_name)
                    .filter(Boolean);
                const batchDisplay = batchNames.length > 0 ? batchNames.join(', ') : 'General';

                // Map of marks for each subject and exam
                const studentMarks = {};
                const studentSubjExamTotals = {}; // subjId -> { obtained, max, pct, absentCount, takenCount, allAbsent }
                const studentAttendance = {};
                const studentAssignments = {};
                const studentExamTotals = {}; // examId -> { obtained, max, pct, absentCount, takenCount, allAbsent }

                let totalAttPresent = 0;
                let totalAttSessions = 0;
                let totalAssignCompleted = 0;
                let totalAssignCount = 0;
                let totalExamObtained = 0;
                let totalExamMax = 0;
                let examsTakenCount = 0;

                subjectsList.forEach(subj => {
                    const exams = subjectExamsMap.get(subj.id) || [];
                    let subjObtained = 0;
                    let subjMax = 0;
                    let subjAbsent = 0;
                    let subjTaken = 0;

                    exams.forEach(ex => {
                        const mark = marksLookup.get(`${enrol.id}_${subj.id}_${ex.examId}`)
                            || (ex.examSubjectId ? marksLookup.get(`${enrol.id}_${ex.examSubjectId}`) : null)
                            || marksLookup.get(`${enrol.id}_${ex.examId}`)
                            || null;
                        studentMarks[subj.id + '_' + ex.examId] = mark;

                        if (mark) {
                            const isAb = mark.attendance_status === 'ABSENT' || mark.attendance_status === 'AB' || mark.is_absent;
                            const mx = parseFloat(ex.maxMarks) || 100;

                            if (!studentExamTotals[ex.examId]) {
                                studentExamTotals[ex.examId] = { obtained: 0, max: 0, absentCount: 0, takenCount: 0 };
                            }

                            if (isAb) {
                                subjMax += mx;
                                subjAbsent++;
                                subjTaken++;

                                studentExamTotals[ex.examId].max += mx;
                                studentExamTotals[ex.examId].absentCount++;
                                studentExamTotals[ex.examId].takenCount++;

                                totalExamMax += mx;
                                examsTakenCount++;
                            } else if (mark.marks_obtained !== null && mark.marks_obtained !== undefined && mark.marks_obtained !== '') {
                                const ob = parseFloat(mark.marks_obtained);
                                if (!isNaN(ob)) {
                                    subjObtained += ob;
                                    subjMax += mx;
                                    subjTaken++;

                                    studentExamTotals[ex.examId].obtained += ob;
                                    studentExamTotals[ex.examId].max += mx;
                                    studentExamTotals[ex.examId].takenCount++;

                                    totalExamObtained += ob;
                                    totalExamMax += mx;
                                    examsTakenCount++;
                                }
                            }
                        }
                    });

                    // Subject Combined Exam Totals
                    studentSubjExamTotals[subj.id] = {
                        obtained: Math.round(subjObtained * 10) / 10,
                        max: subjMax,
                        pct: subjMax > 0 ? Math.round((subjObtained / subjMax) * 1000) / 10 : null,
                        absentCount: subjAbsent,
                        takenCount: subjTaken,
                        allAbsent: subjTaken > 0 && subjAbsent === subjTaken
                    };

                    // Attendance %
                    const att = attStatsMap.get(enrol.id + '_' + subj.id);
                    if (att && att.total > 0) {
                        studentAttendance[subj.id] = {
                            present: att.present,
                            total: att.total,
                            pct: Math.round((att.present / att.total) * 100)
                        };
                        totalAttPresent += att.present;
                        totalAttSessions += att.total;
                    } else {
                        studentAttendance[subj.id] = null;
                    }

                    // Assignments Done / Total
                    const asgn = assignStatsMap.get(enrol.id + '_' + subj.id);
                    if (asgn && asgn.total > 0) {
                        studentAssignments[subj.id] = {
                            completed: asgn.completed,
                            total: asgn.total
                        };
                        totalAssignCompleted += asgn.completed;
                        totalAssignCount += asgn.total;
                    } else {
                        studentAssignments[subj.id] = null;
                    }
                });

                // Finalize percentages for studentExamTotals
                Object.keys(studentExamTotals).forEach(exId => {
                    const item = studentExamTotals[exId];
                    item.pct = item.max > 0 ? Math.round((item.obtained / item.max) * 1000) / 10 : null;
                    item.allAbsent = item.takenCount > 0 && item.absentCount === item.takenCount;
                });

                const overallAttPct = totalAttSessions > 0 ? Math.round((totalAttPresent / totalAttSessions) * 100) : null;
                const overallAssignPct = totalAssignCount > 0 ? Math.round((totalAssignCompleted / totalAssignCount) * 100) : null;
                const overallExamPct = totalExamMax > 0 ? Math.round((totalExamObtained / totalExamMax) * 1000) / 10 : null;

                const overall = {
                    attendance: {
                        present: totalAttPresent,
                        total: totalAttSessions,
                        pct: overallAttPct
                    },
                    assignments: {
                        completed: totalAssignCompleted,
                        total: totalAssignCount,
                        pct: overallAssignPct
                    },
                    exams: {
                        obtained: Math.round(totalExamObtained * 10) / 10,
                        max: totalExamMax,
                        pct: overallExamPct,
                        count: examsTakenCount
                    }
                };

                return {
                    id: enrol.id,
                    roll_no: enrol.roll_no || '-',
                    pnr_no: enrol.pnr_no || '-',
                    name: profile.full_name || 'Student',
                    email: profile.email || '',
                    mobile: studentPhone,
                    parent_phone: parentPhone,
                    batch_name: batchDisplay,
                    semester_id: enrol.semester_id,
                    marks: studentMarks,
                    subjExamTotals: studentSubjExamTotals,
                    examTotals: studentExamTotals,
                    attendanceBySubject: studentAttendance,
                    assignmentsBySubject: studentAssignments,
                    overall: overall
                };
            });

            // Natural numeric sort by Roll Number
            students.sort((a, b) => {
                const numA = parseInt(a.roll_no);
                const numB = parseInt(b.roll_no);
                if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
                return (a.roll_no || '').localeCompare(b.roll_no || '', undefined, { numeric: true });
            });

            // Cache data
            const classEl = document.getElementById('smr-class');
            const deptEl = document.getElementById('smr-dept');
            const yearEl = document.getElementById('smr-year');
            const semEl = document.getElementById('smr-sem');

            window.smrData = {
                students: students,
                subjects: subjectsList,
                subjectExamsMap: subjectExamsMap,
                semesterExamsList: semesterExamsList,
                meta: {
                    className: classEl ? classEl.options[classEl.selectedIndex]?.text : '',
                    deptName: deptEl ? deptEl.options[deptEl.selectedIndex]?.text : '',
                    yearName: yearEl ? yearEl.options[yearEl.selectedIndex]?.text : '',
                    semName: (semEl && semEl.value) ? semEl.options[semEl.selectedIndex]?.text : 'All Semesters'
                }
            };

            // Update KPI Stats Cards
            updateSMRStats(students, subjectsList);

            // Render Two-Tier Table (Roll No, Student Name, Parent Phone, and Subject Exams)
            applySMRFilters();
            showToast(`Loaded ${students.length} students & ${subjectsList.length} subjects successfully`, 'success');

        } catch (err) {
            console.error("Error loading students master:", err);
            showToast("Failed to load students: " + (err.message || err), "error");
            if (tableContainer) {
                tableContainer.innerHTML = `
                    <div style="padding:40px; text-align:center; color:var(--danger-color);">
                        <i class="fa-solid fa-triangle-exclamation fa-2x"></i>
                        <div style="font-weight:700; margin-top:12px;">Failed to load Students</div>
                        <div style="font-size:0.75rem; color:var(--text-muted); margin-top:4px;">${err.message || 'Check database connection and permissions'}</div>
                    </div>
                `;
            }
        }
    }

    function updateSMRStats(students, subjects) {
        const total = students.length;
        let withParentPhone = 0;

        students.forEach(s => {
            if (s.parent_phone && s.parent_phone.trim().length > 0) {
                withParentPhone++;
            }
        });

        const missingPhone = total - withParentPhone;
        const subjCount = (subjects || window.smrData?.subjects || []).length;
        const subjectExamsMap = window.smrData?.subjectExamsMap || new Map();
        
        let totalExamsCount = 0;
        (subjects || []).forEach(subj => {
            const exams = subjectExamsMap.get(subj.id) || [];
            totalExamsCount += exams.length;
        });

        const statTotalEl = document.getElementById('smr-stat-total');
        if (statTotalEl) statTotalEl.innerText = total;

        const statActiveEl = document.getElementById('smr-stat-active-note');
        if (statActiveEl) statActiveEl.innerText = `Unique active students`;

        const statAttAvgEl = document.getElementById('smr-stat-att-avg');
        if (statAttAvgEl) statAttAvgEl.innerText = `${withParentPhone}`;

        const statDefaultersEl = document.getElementById('smr-stat-defaulters');
        if (statDefaultersEl) {
            statDefaultersEl.innerHTML = `<span style="color:var(--success-color); font-weight:600;"><i class="fa-solid fa-phone" style="margin-right:4px;"></i> Verified Contacts</span>`;
        }

        const statExamAvgEl = document.getElementById('smr-stat-exam-avg');
        if (statExamAvgEl) statExamAvgEl.innerText = `${missingPhone}`;

        const statExamPassEl = document.getElementById('smr-stat-exam-pass');
        if (statExamPassEl) statExamPassEl.innerText = `Not Listed`;

        const statSubjsEl = document.getElementById('smr-stat-subjects-count');
        if (statSubjsEl) statSubjsEl.innerText = `${subjCount}`;

        const statSubjsNote = document.getElementById('smr-stat-subjects-note');
        if (statSubjsNote) statSubjsNote.innerText = `${subjCount} Subjects (${totalExamsCount} Exams)`;

        if (window.lucide) lucide.createIcons();
    }

    function applySMRFilters() {
        if (!window.smrData || !window.smrData.students) return;

        const searchTerm = (document.getElementById('smr-search-input')?.value || '').trim().toLowerCase();

        let list = window.smrData.students.filter(s => {
            if (searchTerm) {
                const matchName = (s.name || '').toLowerCase().includes(searchTerm);
                const matchRoll = (s.roll_no || '').toLowerCase().includes(searchTerm);
                const matchPnr = (s.pnr_no || '').toLowerCase().includes(searchTerm);
                const matchPhone = (s.parent_phone || '').toLowerCase().includes(searchTerm);
                if (!matchName && !matchRoll && !matchPnr && !matchPhone) return false;
            }
            return true;
        });

        smrFilteredStudents = list;
        renderSMRTable(list);
    }

    // Step 3: Render Two-Tier Table with Subject & Exam Sub-Columns
    function renderSMRTable(students) {
        const container = document.getElementById('smr-table-container');
        const countEl = document.getElementById('smr-showing-count');
        if (!container) return;

        const totalInDataset = window.smrData?.students?.length || 0;
        const subjects = window.smrData?.subjects || [];
        const subjectExamsMap = window.smrData?.subjectExamsMap || new Map();
        const semesterExamsList = window.smrData?.semesterExamsList || [];

        // Calculate total exams across all subjects
        let totalExamsCount = 0;
        subjects.forEach(subj => {
            const exams = subjectExamsMap.get(subj.id) || [];
            totalExamsCount += exams.length;
        });

        const hasAnyExams = totalExamsCount > 0;

        if (countEl) {
            countEl.innerText = `Showing ${students.length} of ${totalInDataset} student(s) across ${subjects.length} subject(s) (${totalExamsCount} Exam Column${totalExamsCount === 1 ? '' : 's'})`;
        }

        if (students.length === 0) {
            container.innerHTML = `
                <div style="padding:50px 20px; text-align:center; color:var(--text-muted);">
                    <i class="fa-solid fa-filter-circle-xmark fa-2x" style="opacity:0.4; margin-bottom:12px;"></i>
                    <div style="font-weight:700; color:var(--text-main);">No matching student records found</div>
                    <div style="font-size:0.75rem; margin-top:4px;">Try modifying your search keywords.</div>
                </div>
            `;
            return;
        }

        // --- Build Two-Tier Header ---
        let theadRow1 = '';
        let theadRow2 = '';

        // Fixed Left Columns (Rowspan = 2)
        theadRow1 += `
            <th rowspan="2" style="width:85px; text-align:center; padding:12px 14px; font-size:0.78rem; text-transform:uppercase; color:#64748b; font-weight:700; letter-spacing:0.6px; position:sticky; left:0; top:0; background:#f8fafc; z-index:4; box-shadow:2px 0 4px rgba(0,0,0,0.03); vertical-align:middle;">Roll No</th>
            <th rowspan="2" style="text-align:left; padding:12px 18px; font-size:0.78rem; text-transform:uppercase; color:#64748b; font-weight:700; letter-spacing:0.6px; min-width:230px; position:sticky; left:85px; top:0; background:#f8fafc; z-index:4; box-shadow:2px 0 4px rgba(0,0,0,0.03); vertical-align:middle;">Student Name</th>
            <th rowspan="2" style="text-align:left; padding:12px 18px; font-size:0.78rem; text-transform:uppercase; color:#64748b; font-weight:700; letter-spacing:0.6px; min-width:170px; border-right:2px solid #cbd5e1; top:0; background:#f8fafc; z-index:3; vertical-align:middle;">Parent Phone No</th>
        `;

        subjects.forEach(subj => {
            const exams = subjectExamsMap.get(subj.id) || [];
            // If 2 or more exams exist for this subject, display a dedicated Combined Exam Marks sub-column
            const hasCombinedCol = exams.length >= 2;
            const examColsCount = exams.length > 0 ? (exams.length + (hasCombinedCol ? 1 : 0)) : 1;
            const totalSubjCols = examColsCount + 2; // +1 for Att. %, +1 for Assignments

            // Tier 1: Subject Header (Spans all Exams + Combined + Att. % + Assign.)
            theadRow1 += `
                <th colspan="${totalSubjCols}" style="text-align:center; padding:10px 14px; border-right:2px solid #cbd5e1; background:rgba(99,102,241,0.05); color:#4338ca; border-bottom:1px solid #cbd5e1; top:0; z-index:3;">
                    <div style="font-weight:700; font-size:0.85rem; line-height:1.2;">${subj.subject_name}</div>
                    <div style="font-size:0.68rem; color:#6366f1; font-weight:700; margin-top:2px;">${subj.subject_code || ''}</div>
                </th>
            `;

            // Tier 2: Sub-Columns for Exams
            if (exams.length > 0) {
                exams.forEach(ex => {
                    theadRow2 += `
                        <th style="text-align:center; padding:8px 10px; font-size:0.75rem; font-weight:700; min-width:92px; border-right:1px solid #e2e8f0; background:#f8fafc; color:#334155; top:42px; z-index:3;">
                            <div style="white-space:nowrap;">${ex.title}</div>
                            <div style="font-size:0.65rem; color:#64748b; font-weight:500; margin-top:2px;">Max: ${ex.maxMarks}</div>
                        </th>
                    `;
                });

                // Combined Exam Marks Sub-Column for this subject
                if (hasCombinedCol) {
                    const subjTotalMax = exams.reduce((acc, ex) => acc + (parseFloat(ex.maxMarks) || 100), 0);
                    theadRow2 += `
                        <th style="text-align:center; padding:8px 10px; font-size:0.75rem; font-weight:700; min-width:105px; border-right:1px solid #e2e8f0; background:rgba(99,102,241,0.08); color:#3730a3; top:42px; z-index:3;">
                            <div style="white-space:nowrap;"><i class="fa-solid fa-calculator" style="font-size:0.7rem; margin-right:3px;"></i>Combined</div>
                            <div style="font-size:0.65rem; color:#4338ca; font-weight:600; margin-top:2px;">Max: ${subjTotalMax}</div>
                        </th>
                    `;
                }
            } else {
                theadRow2 += `
                    <th style="text-align:center; padding:8px 10px; font-size:0.75rem; font-weight:700; min-width:88px; border-right:1px solid #e2e8f0; background:#f8fafc; color:#94a3b8; top:42px; z-index:3;">
                        <div>Exams</div>
                        <div style="font-size:0.65rem; color:#94a3b8; font-weight:500; margin-top:2px;">(No Exams)</div>
                    </th>
                `;
            }

            // Tier 2: Sub-Column - Attendance %
            theadRow2 += `
                <th style="text-align:center; padding:8px 10px; font-size:0.75rem; font-weight:700; min-width:85px; border-right:1px solid #e2e8f0; background:rgba(34,197,94,0.06); color:#166534; top:42px; z-index:3;">
                    <div style="white-space:nowrap;"><i class="fa-solid fa-user-check" style="font-size:0.7rem; margin-right:3px;"></i>Att. %</div>
                    <div style="font-size:0.65rem; color:#15803d; font-weight:600; margin-top:2px;">Subject %</div>
                </th>
            `;

            // Tier 2: Sub-Column - Assignments Done / Total
            theadRow2 += `
                <th style="text-align:center; padding:8px 10px; font-size:0.75rem; font-weight:700; min-width:95px; border-right:2px solid #cbd5e1; background:rgba(245,158,11,0.08); color:#92400e; top:42px; z-index:3;">
                    <div style="white-space:nowrap;"><i class="fa-solid fa-clipboard-check" style="font-size:0.7rem; margin-right:3px;"></i>Assign.</div>
                    <div style="font-size:0.65rem; color:#b45309; font-weight:600; margin-top:2px;">Done/Total</div>
                </th>
            `;
        });

        // Tier 1: Final Overall Performance Master Column Group
        const hasMultipleSemesterExams = semesterExamsList.length >= 2;
        const overallColsCount = 2 + (hasMultipleSemesterExams ? semesterExamsList.length + 1 : 1);

        theadRow1 += `
            <th colspan="${overallColsCount}" style="text-align:center; padding:10px 14px; border-left:2px solid #cbd5e1; border-right:2px solid #cbd5e1; background:linear-gradient(135deg, #1e293b, #0f172a); color:#ffffff; border-bottom:1px solid #334155; top:0; z-index:3;">
                <div style="font-weight:800; font-size:0.85rem; line-height:1.2; letter-spacing:0.6px; text-transform:uppercase;">
                    <i class="fa-solid fa-chart-pie" style="margin-right:6px; color:#38bdf8;"></i>Overall Summary
                </div>
                <div style="font-size:0.68rem; color:#94a3b8; font-weight:600; margin-top:2px;">Att. + Assign. + Exams Breakdown</div>
            </th>
        `;

        // Tier 2: Overall Sub-Columns
        theadRow2 += `
            <th style="text-align:center; padding:8px 10px; font-size:0.75rem; font-weight:700; min-width:96px; border-left:2px solid #cbd5e1; border-right:1px solid #e2e8f0; background:rgba(34,197,94,0.08); color:#15803d; top:42px; z-index:3;">
                <div style="white-space:nowrap;"><i class="fa-solid fa-user-check" style="font-size:0.7rem; margin-right:3px;"></i>Overall Att.</div>
                <div style="font-size:0.65rem; color:#166534; font-weight:600; margin-top:2px;">Total %</div>
            </th>
            <th style="text-align:center; padding:8px 10px; font-size:0.75rem; font-weight:700; min-width:105px; border-right:1px solid #e2e8f0; background:rgba(245,158,11,0.08); color:#92400e; top:42px; z-index:3;">
                <div style="white-space:nowrap;"><i class="fa-solid fa-clipboard-check" style="font-size:0.7rem; margin-right:3px;"></i>Overall Assign.</div>
                <div style="font-size:0.65rem; color:#b45309; font-weight:600; margin-top:2px;">Done/Total</div>
            </th>
        `;

        if (hasMultipleSemesterExams) {
            semesterExamsList.forEach(semEx => {
                theadRow2 += `
                    <th style="text-align:center; padding:8px 10px; font-size:0.75rem; font-weight:700; min-width:96px; border-right:1px solid #e2e8f0; background:rgba(99,102,241,0.06); color:#3730a3; top:42px; z-index:3;">
                        <div style="white-space:nowrap;">${semEx.title}</div>
                        <div style="font-size:0.65rem; color:#4f46e5; font-weight:600; margin-top:2px;">Overall %</div>
                    </th>
                `;
            });

            theadRow2 += `
                <th style="text-align:center; padding:8px 10px; font-size:0.75rem; font-weight:700; min-width:115px; border-right:2px solid #cbd5e1; background:rgba(99,102,241,0.12); color:#312e81; top:42px; z-index:3;">
                    <div style="white-space:nowrap;"><i class="fa-solid fa-award" style="font-size:0.72rem; margin-right:3px;"></i>Combined Exams</div>
                    <div style="font-size:0.65rem; color:#4338ca; font-weight:700; margin-top:2px;">Total & %</div>
                </th>
            `;
        } else {
            theadRow2 += `
                <th style="text-align:center; padding:8px 10px; font-size:0.75rem; font-weight:700; min-width:115px; border-right:2px solid #cbd5e1; background:rgba(99,102,241,0.08); color:#4338ca; top:42px; z-index:3;">
                    <div style="white-space:nowrap;"><i class="fa-solid fa-award" style="font-size:0.72rem; margin-right:3px;"></i>Overall Exams</div>
                    <div style="font-size:0.65rem; color:#4f46e5; font-weight:600; margin-top:2px;">Score & %</div>
                </th>
            `;
        }

        // --- Build Table Body Rows ---
        let tbody = '';
        students.forEach((s) => {
            const initial = (s.name || '?').charAt(0).toUpperCase();

            let subjectCells = '';
            subjects.forEach(subj => {
                const exams = subjectExamsMap.get(subj.id) || [];
                const hasCombinedCol = exams.length >= 2;

                // 1. Exam Marks Columns
                if (exams.length > 0) {
                    exams.forEach(ex => {
                        const mark = s.marks ? s.marks[subj.id + '_' + ex.examId] : null;

                        const isAbsent = mark && (mark.attendance_status === 'ABSENT' || mark.attendance_status === 'AB' || mark.is_absent);
                        if (isAbsent) {
                            subjectCells += `
                                <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle;">
                                    <span style="color:#ef4444; font-weight:700; font-size:0.75rem; background:#fef2f2; padding:3px 7px; border-radius:4px; border:1px solid #fecaca;">AB</span>
                                </td>
                            `;
                        } else if (mark && mark.marks_obtained !== undefined && mark.marks_obtained !== null && mark.marks_obtained !== '') {
                            subjectCells += `
                                <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle;">
                                    <span style="font-weight:700; font-size:0.88rem; color:#0f172a;">${mark.marks_obtained}</span>
                                    <span style="font-size:0.68rem; color:#94a3b8; margin-left:2px;">/${ex.maxMarks}</span>
                                </td>
                            `;
                        } else {
                            subjectCells += `
                                <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle; color:#cbd5e1; font-size:0.85rem; font-weight:500;">
                                    &mdash;
                                </td>
                            `;
                        }
                    });

                    // Combined Exam Marks Cell for this subject
                    if (hasCombinedCol) {
                        const subjTot = s.subjExamTotals ? s.subjExamTotals[subj.id] : null;
                        if (subjTot && subjTot.allAbsent) {
                            subjectCells += `
                                <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle; background:rgba(99,102,241,0.02);">
                                    <span style="color:#ef4444; font-weight:700; font-size:0.75rem; background:#fef2f2; padding:3px 7px; border-radius:4px; border:1px solid #fecaca;">AB</span>
                                </td>
                            `;
                        } else if (subjTot && subjTot.max > 0) {
                            const colColor = subjTot.pct >= 75 ? '#15803d' : (subjTot.pct >= 40 ? '#4338ca' : '#b91c1c');
                            subjectCells += `
                                <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle; background:rgba(99,102,241,0.03);">
                                    <div style="font-weight:800; font-size:0.88rem; color:${colColor};">${subjTot.obtained}/${subjTot.max}</div>
                                    <div style="font-size:0.68rem; color:#6366f1; font-weight:700; margin-top:2px;">${subjTot.pct}%</div>
                                </td>
                            `;
                        } else {
                            subjectCells += `
                                <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle; color:#cbd5e1; font-size:0.85rem; background:rgba(99,102,241,0.02);">
                                    &mdash;
                                </td>
                            `;
                        }
                    }
                } else {
                    subjectCells += `
                        <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle; color:#cbd5e1; font-size:0.85rem; font-weight:500;">
                            &mdash;
                        </td>
                    `;
                }

                // 2. Attendance % Column
                const att = s.attendanceBySubject ? s.attendanceBySubject[subj.id] : null;
                if (att && att.total > 0) {
                    const pct = att.pct;
                    const badgeBg = pct >= 75 ? 'rgba(34,197,94,0.12)' : (pct >= 50 ? 'rgba(245,158,11,0.12)' : 'rgba(239,68,68,0.12)');
                    const badgeColor = pct >= 75 ? '#15803d' : (pct >= 50 ? '#b45309' : '#b91c1c');
                    subjectCells += `
                        <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle;">
                            <span style="font-weight:700; font-size:0.82rem; padding:3px 8px; border-radius:6px; background:${badgeBg}; color:${badgeColor}; display:inline-block;" title="${att.present}/${att.total} sessions attended">
                                ${pct}%
                            </span>
                        </td>
                    `;
                } else {
                    subjectCells += `
                        <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle; color:#cbd5e1; font-size:0.85rem;">
                            &mdash;
                        </td>
                    `;
                }

                // 3. Assignments (Completed / Total) Column
                const asgn = s.assignmentsBySubject ? s.assignmentsBySubject[subj.id] : null;
                if (asgn && asgn.total > 0) {
                    const isComplete = asgn.completed === asgn.total;
                    subjectCells += `
                        <td style="text-align:center; padding:10px 10px; border-right:2px solid #cbd5e1; vertical-align:middle;">
                            <span style="font-weight:800; font-size:0.88rem; color:${isComplete ? '#15803d' : '#0f172a'};">${asgn.completed}</span><span style="font-size:0.72rem; color:#94a3b8; font-weight:600;">/${asgn.total}</span>
                        </td>
                    `;
                } else {
                    subjectCells += `
                        <td style="text-align:center; padding:10px 10px; border-right:2px solid #cbd5e1; vertical-align:middle; color:#cbd5e1; font-size:0.85rem;">
                            &mdash;
                        </td>
                    `;
                }
            });

            // 4. Overall Performance Cells
            let overallCells = '';
            const ov = s.overall || {};
            const ovAtt = ov.attendance;
            const ovAsgn = ov.assignments;
            const ovEx = ov.exams;

            // Overall Attendance
            if (ovAtt && ovAtt.total > 0) {
                const pct = ovAtt.pct;
                const badgeBg = pct >= 75 ? 'rgba(34,197,94,0.12)' : (pct >= 50 ? 'rgba(245,158,11,0.12)' : 'rgba(239,68,68,0.12)');
                const badgeColor = pct >= 75 ? '#15803d' : (pct >= 50 ? '#b45309' : '#b91c1c');
                overallCells += `
                    <td style="text-align:center; padding:10px 10px; border-left:2px solid #cbd5e1; border-right:1px solid #f1f5f9; vertical-align:middle; background:rgba(248,250,252,0.6);">
                        <span style="font-weight:800; font-size:0.84rem; padding:3px 8px; border-radius:6px; background:${badgeBg}; color:${badgeColor}; display:inline-block;" title="${ovAtt.present}/${ovAtt.total} total sessions attended">
                            ${pct}%
                        </span>
                        <div style="font-size:0.65rem; color:#64748b; margin-top:2px; font-weight:500;">${ovAtt.present}/${ovAtt.total}</div>
                    </td>
                `;
            } else {
                overallCells += `
                    <td style="text-align:center; padding:10px 10px; border-left:2px solid #cbd5e1; border-right:1px solid #f1f5f9; vertical-align:middle; color:#cbd5e1; font-size:0.85rem; background:rgba(248,250,252,0.6);">
                        &mdash;
                    </td>
                `;
            }

            // Overall Assignments
            if (ovAsgn && ovAsgn.total > 0) {
                const isAllDone = ovAsgn.completed === ovAsgn.total;
                overallCells += `
                    <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle; background:rgba(248,250,252,0.6);">
                        <span style="font-weight:800; font-size:0.88rem; color:${isAllDone ? '#15803d' : '#0f172a'};">${ovAsgn.completed}</span><span style="font-size:0.72rem; color:#94a3b8; font-weight:600;">/${ovAsgn.total}</span>
                        <div style="font-size:0.65rem; color:#b45309; font-weight:600; margin-top:2px;">${ovAsgn.pct}%</div>
                    </td>
                `;
            } else {
                overallCells += `
                    <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle; color:#cbd5e1; font-size:0.85rem; background:rgba(248,250,252,0.6);">
                        &mdash;
                    </td>
                `;
            }

            // Overall Exams: Per-Exam columns + Combined Exams
            if (hasMultipleSemesterExams) {
                semesterExamsList.forEach(semEx => {
                    const exTot = s.examTotals ? s.examTotals[semEx.examId] : null;
                    if (exTot && exTot.allAbsent) {
                        overallCells += `
                            <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle; background:rgba(248,250,252,0.6);">
                                <span style="color:#ef4444; font-weight:700; font-size:0.75rem; background:#fef2f2; padding:3px 7px; border-radius:4px; border:1px solid #fecaca;">AB</span>
                            </td>
                        `;
                    } else if (exTot && exTot.max > 0) {
                        const exColor = exTot.pct >= 75 ? '#15803d' : (exTot.pct >= 40 ? '#4338ca' : '#b91c1c');
                        overallCells += `
                            <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle; background:rgba(248,250,252,0.6);">
                                <div style="font-weight:800; font-size:0.86rem; color:${exColor};">${exTot.pct}%</div>
                                <div style="font-size:0.65rem; color:#64748b; font-weight:600; margin-top:2px;">${exTot.obtained}/${exTot.max}</div>
                            </td>
                        `;
                    } else {
                        overallCells += `
                            <td style="text-align:center; padding:10px 10px; border-right:1px solid #f1f5f9; vertical-align:middle; color:#cbd5e1; font-size:0.85rem; background:rgba(248,250,252,0.6);">
                                &mdash;
                            </td>
                        `;
                    }
                });

                // Combined Overall Exams
                if (ovEx && ovEx.max > 0) {
                    const pct = ovEx.pct;
                    const examColor = pct >= 75 ? '#15803d' : (pct >= 40 ? '#4338ca' : '#b91c1c');
                    overallCells += `
                        <td style="text-align:center; padding:10px 10px; border-right:2px solid #cbd5e1; vertical-align:middle; background:rgba(238,242,255,0.7);">
                            <div style="font-weight:800; font-size:0.88rem; color:${examColor};">${pct}%</div>
                            <div style="font-size:0.65rem; color:#4338ca; font-weight:700; margin-top:2px;">${ovEx.obtained}/${ovEx.max}</div>
                        </td>
                    `;
                } else {
                    overallCells += `
                        <td style="text-align:center; padding:10px 10px; border-right:2px solid #cbd5e1; vertical-align:middle; color:#cbd5e1; font-size:0.85rem; background:rgba(238,242,255,0.7);">
                            &mdash;
                        </td>
                    `;
                }
            } else {
                if (ovEx && ovEx.max > 0) {
                    const pct = ovEx.pct;
                    const examColor = pct >= 75 ? '#15803d' : (pct >= 40 ? '#4338ca' : '#b91c1c');
                    overallCells += `
                        <td style="text-align:center; padding:10px 10px; border-right:2px solid #cbd5e1; vertical-align:middle; background:rgba(248,250,252,0.6);">
                            <div style="font-weight:800; font-size:0.88rem; color:${examColor};">${pct}%</div>
                            <div style="font-size:0.65rem; color:#64748b; font-weight:600; margin-top:2px;">${ovEx.obtained}/${ovEx.max}</div>
                        </td>
                    `;
                } else {
                    overallCells += `
                        <td style="text-align:center; padding:10px 10px; border-right:2px solid #cbd5e1; vertical-align:middle; color:#cbd5e1; font-size:0.85rem; background:rgba(248,250,252,0.6);">
                            &mdash;
                        </td>
                    `;
                }
            }

            tbody += `
                <tr style="transition:background 0.15s ease; border-bottom:1px solid #f1f5f9;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#fff'">
                    <td style="font-weight:700; text-align:center; padding:12px 14px; font-size:0.92rem; color:var(--text-main); width:85px; position:sticky; left:0; background:#fff; z-index:2; box-shadow:2px 0 4px rgba(0,0,0,0.03);">
                        ${s.roll_no}
                    </td>
                    <td style="padding:12px 18px; position:sticky; left:85px; background:#fff; z-index:2; box-shadow:2px 0 4px rgba(0,0,0,0.03); min-width:230px;">
                        <div style="display:flex; align-items:center; gap:10px;">
                            <div style="width:32px; height:32px; border-radius:50%; background:var(--primary-gradient-soft); color:var(--primary-color); display:flex; align-items:center; justify-content:center; font-weight:800; font-size:0.8rem; flex-shrink:0;">
                                ${initial}
                            </div>
                            <div style="min-width:0;">
                                <div style="color:#0f172a; font-weight:700; font-size:0.92rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                                    ${s.name}
                                </div>
                                <div style="font-size:0.72rem; color:#64748b; display:flex; align-items:center; gap:6px; margin-top:2px;">
                                    <span>PRN: ${s.pnr_no || '-'}</span> &bull; <span>${s.batch_name || 'General'}</span>
                                </div>
                            </div>
                        </div>
                    </td>
                    <td style="padding:12px 18px; font-size:0.92rem; border-right:2px solid #cbd5e1; min-width:170px;">
                        ${s.parent_phone ? `
                            <a href="tel:${s.parent_phone}" style="color:#0284c7; text-decoration:none; display:inline-flex; align-items:center; gap:8px; font-weight:600; padding:4px 10px; border-radius:8px; background:rgba(2,132,199,0.06); transition:background 0.15s ease;" onmouseover="this.style.background='rgba(2,132,199,0.12)'" onmouseout="this.style.background='rgba(2,132,199,0.06)'">
                                <i class="fa-solid fa-phone" style="font-size:11px; color:#0284c7;"></i>
                                ${s.parent_phone}
                            </a>
                        ` : `
                            <span style="color:#94a3b8; font-weight:500; font-size:0.85rem; display:inline-flex; align-items:center; gap:6px;">
                                <i class="fa-solid fa-phone-slash" style="font-size:11px; opacity:0.6;"></i> Not Available
                            </span>
                        `}
                    </td>
                    ${subjectCells}
                    ${overallCells}
                </tr>
            `;
        });

        container.innerHTML = `
            <div style="overflow-x:auto; width:100%;">
                <table class="report-table" style="border-collapse:collapse; width:100%; white-space:nowrap;">
                    <thead style="background:#f8fafc; border-bottom:2px solid #cbd5e1;">
                        <tr>
                            ${theadRow1}
                        </tr>
                        <tr>${theadRow2}</tr>
                    </thead>
                    <tbody>
                        ${tbody}
                    </tbody>
                </table>
            </div>
        `;
    }

    function exportStudentsMaster(format = 'xlsx') {
        if (!window.smrData || !window.smrData.students || window.smrData.students.length === 0) {
            showToast("Please load students before exporting", "warning");
            return;
        }

        const students = smrFilteredStudents.length > 0 ? smrFilteredStudents : window.smrData.students;
        const subjects = window.smrData?.subjects || [];
        const subjectExamsMap = window.smrData?.subjectExamsMap || new Map();
        const semesterExamsList = window.smrData?.semesterExamsList || [];
        const hasMultipleSemesterExams = semesterExamsList.length >= 2;
        const meta = window.smrData.meta || {};
        const sanitizedClass = (meta.className || 'Class').replace(/[^a-zA-Z0-9_-]/g, '_');
        const dateStr = new Date().toISOString().split('T')[0];

        if (typeof XLSX !== 'undefined') {
            const headers = ['Roll No', 'Student Name', 'PRN', 'Batch', 'Parent Phone No'];
            subjects.forEach(subj => {
                const exams = subjectExamsMap.get(subj.id) || [];
                const hasCombinedCol = exams.length >= 2;
                if (exams.length > 0) {
                    exams.forEach(ex => {
                        headers.push(`${subj.subject_name} - ${ex.title} (Max: ${ex.maxMarks})`);
                    });
                    if (hasCombinedCol) {
                        const totalMax = exams.reduce((acc, ex) => acc + (parseFloat(ex.maxMarks) || 100), 0);
                        headers.push(`${subj.subject_name} - Combined Exams (Total/${totalMax} & %)`);
                    }
                } else {
                    headers.push(`${subj.subject_name} - Exams`);
                }
                headers.push(`${subj.subject_name} - Attendance %`);
                headers.push(`${subj.subject_name} - Assignments (Done/Total)`);
            });

            // Append Overall Summary Columns
            headers.push('Overall Attendance %');
            headers.push('Overall Attendance (Sessions)');
            headers.push('Overall Assignments (Done/Total)');
            headers.push('Overall Assignments %');

            if (hasMultipleSemesterExams) {
                semesterExamsList.forEach(semEx => {
                    headers.push(`Overall ${semEx.title} (Score & %)`);
                });
                headers.push('Overall Combined Exams (Score & %)');
            } else {
                headers.push('Overall Exams (Score)');
                headers.push('Overall Exams %');
            }

            const rows = [headers];

            students.forEach(s => {
                const row = [
                    s.roll_no,
                    s.name,
                    s.pnr_no || '',
                    s.batch_name || '',
                    s.parent_phone || 'Not Available'
                ];
                subjects.forEach(subj => {
                    const exams = subjectExamsMap.get(subj.id) || [];
                    const hasCombinedCol = exams.length >= 2;
                    if (exams.length > 0) {
                        exams.forEach(ex => {
                            const mark = s.marks ? s.marks[subj.id + '_' + ex.examId] : null;
                            const isAbsent = mark && (mark.attendance_status === 'ABSENT' || mark.attendance_status === 'AB' || mark.is_absent);
                            if (isAbsent) {
                                row.push('AB');
                            } else if (mark && mark.marks_obtained !== undefined && mark.marks_obtained !== null && mark.marks_obtained !== '') {
                                row.push(`${mark.marks_obtained}/${ex.maxMarks}`);
                            } else {
                                row.push('-');
                            }
                        });

                        if (hasCombinedCol) {
                            const subjTot = s.subjExamTotals ? s.subjExamTotals[subj.id] : null;
                            if (subjTot && subjTot.allAbsent) {
                                row.push('AB');
                            } else if (subjTot && subjTot.max > 0) {
                                row.push(`${subjTot.obtained}/${subjTot.max} (${subjTot.pct}%)`);
                            } else {
                                row.push('-');
                            }
                        }
                    } else {
                        row.push('-');
                    }

                    // Attendance %
                    const att = s.attendanceBySubject ? s.attendanceBySubject[subj.id] : null;
                    row.push(att && att.total > 0 ? `${att.pct}%` : '-');

                    // Assignments
                    const asgn = s.assignmentsBySubject ? s.assignmentsBySubject[subj.id] : null;
                    row.push(asgn && asgn.total > 0 ? `${asgn.completed}/${asgn.total}` : '-');
                });

                // Append Overall Summary metrics
                const ov = s.overall || {};
                const ovAtt = ov.attendance;
                const ovAsgn = ov.assignments;
                const ovEx = ov.exams;

                row.push(ovAtt && ovAtt.total > 0 ? `${ovAtt.pct}%` : '-');
                row.push(ovAtt && ovAtt.total > 0 ? `${ovAtt.present}/${ovAtt.total}` : '-');
                row.push(ovAsgn && ovAsgn.total > 0 ? `${ovAsgn.completed}/${ovAsgn.total}` : '-');
                row.push(ovAsgn && ovAsgn.total > 0 ? `${ovAsgn.pct}%` : '-');

                if (hasMultipleSemesterExams) {
                    semesterExamsList.forEach(semEx => {
                        const exTot = s.examTotals ? s.examTotals[semEx.examId] : null;
                        if (exTot && exTot.allAbsent) {
                            row.push('AB');
                        } else if (exTot && exTot.max > 0) {
                            row.push(`${exTot.obtained}/${exTot.max} (${exTot.pct}%)`);
                        } else {
                            row.push('-');
                        }
                    });

                    row.push(ovEx && ovEx.max > 0 ? `${ovEx.obtained}/${ovEx.max} (${ovEx.pct}%)` : '-');
                } else {
                    row.push(ovEx && ovEx.max > 0 ? `${ovEx.obtained}/${ovEx.max}` : '-');
                    row.push(ovEx && ovEx.max > 0 ? `${ovEx.pct}%` : '-');
                }

                rows.push(row);
            });

            const ws = XLSX.utils.aoa_to_sheet(rows);
            const cols = [{ wch: 10 }, { wch: 32 }, { wch: 18 }, { wch: 14 }, { wch: 20 }];
            for (let i = 5; i < headers.length; i++) {
                cols.push({ wch: 18 });
            }
            ws['!cols'] = cols;

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Students");

            if (format === 'csv') {
                XLSX.writeFile(wb, `Students_Master_Dossier_${sanitizedClass}_${dateStr}.csv`, { bookType: 'csv' });
                showToast("CSV exported successfully", "success");
            } else {
                XLSX.writeFile(wb, `Students_Master_Dossier_${sanitizedClass}_${dateStr}.xlsx`);
                showToast("Excel spreadsheet exported successfully", "success");
            }
            return;
        }

        window.print();
    }

    function printStudentsMaster() {
        if (!window.smrData || !window.smrData.students || window.smrData.students.length === 0) {
            showToast("Please load students before printing", "warning");
            return;
        }
        window.print();
    }

    function resetSMRFilters() {
        const searchInput = document.getElementById('smr-search-input');
        if (searchInput) searchInput.value = '';
        applySMRFilters();
    }

    // Attach to window for HTML onclick triggers
    window.cascadeSMR = cascadeSMR;
    window.generateStudentsMasterReport = generateStudentsMasterReport;
    window.applySMRFilters = applySMRFilters;
    window.resetSMRFilters = resetSMRFilters;
    window.exportStudentsMaster = exportStudentsMaster;
    window.printStudentsMaster = printStudentsMaster;
})();
