        // ==========================================
        // BULK MARKS ENTRY LOGIC (MATRIX VIEW)
        // ==========================================
        let bulkMarksContext = [];
        let activeBulkExamId = null;
        let bulkStudentsList = [];
        let bulkFilteredStudents = [];
        let bulkSubjectsList = [];
        let existingMarksData = [];
        let currentBulkPage = 1;
        let bulkPageSize = 50;

        function initBulkMarksEntry() {
            const instSelect = document.getElementById('filter-bulk-institute');
            instSelect.innerHTML = '<option value="">Select Institute</option>';
            globalInstitutes.forEach(inst => {
                instSelect.innerHTML += `<option value="${inst.id}">${inst.institute_name}</option>`;
            });
            if (globalInstitutes.length > 0) {
                instSelect.value = globalInstitutes[0].id;
                updateBulkMarksDropdowns('institute');
            }
            document.getElementById('bulk-editor-empty').style.display = 'flex';
            document.getElementById('bulk-editor-content').style.display = 'none';
        }

        async function updateBulkMarksDropdowns(type) {
            if (type === 'institute') {
                const instId = document.getElementById('filter-bulk-institute').value;
                resetBulkDropdowns(['academic-year', 'exam', 'department', 'class', 'semester']);
                document.getElementById('bulk-editor-empty').style.display = 'flex';
                document.getElementById('bulk-editor-content').style.display = 'none';

                if(!instId) return;
                
                const acaySelect = document.getElementById('filter-bulk-academic-year');
                acaySelect.innerHTML = '<option value="">Loading...</option>';
                const { data: years, error } = await supabaseClient
                    .from('academic_years')
                    .select('id, year_name, is_current')
                    .eq('institute_id', instId)
                    .order('start_date', { ascending: false });

                if (error || !years) {
                    acaySelect.innerHTML = `<option value="">Error</option>`;
                    return;
                }
                
                acaySelect.innerHTML = '<option value="">Select Academic Year</option>';
                let currentYearId = null;
                years.forEach(y => {
                    acaySelect.innerHTML += `<option value="${y.id}">${y.year_name}</option>`;
                    if (y.is_current) currentYearId = y.id;
                });
                
                if (currentYearId) {
                    acaySelect.value = currentYearId;
                    updateBulkMarksDropdowns('academic_year');
                }

            } else if (type === 'academic_year') {
                const instId = document.getElementById('filter-bulk-institute').value;
                const yearId = document.getElementById('filter-bulk-academic-year').value;
                resetBulkDropdowns(['exam', 'department', 'class', 'semester']);
                document.getElementById('bulk-editor-empty').style.display = 'flex';
                document.getElementById('bulk-editor-content').style.display = 'none';

                if(!instId || !yearId) return;
                
                const examSelect = document.getElementById('filter-bulk-exam');
                examSelect.innerHTML = '<option value="">Loading Exams...</option>';
                const { data: exams, error } = await supabaseClient
                    .from('exams')
                    .select('id, title, start_date')
                    .eq('institute_id', instId)
                    .eq('academic_year_id', yearId)
                    .is('deleted_at', null)
                    .order('start_date', { ascending: false });

                if (error || !exams) {
                    examSelect.innerHTML = `<option value="">Error</option>`;
                    return;
                }
                
                examSelect.innerHTML = '<option value="">Select Exam</option>';
                exams.forEach(ex => examSelect.innerHTML += `<option value="${ex.id}">${ex.title}</option>`);

            } else if (type === 'exam') {
                activeBulkExamId = document.getElementById('filter-bulk-exam').value;
                resetBulkDropdowns(['department', 'class', 'semester']);
                document.getElementById('bulk-editor-empty').style.display = 'flex';
                document.getElementById('bulk-editor-content').style.display = 'none';

                if(!activeBulkExamId) return;

                const deptSelect = document.getElementById('filter-bulk-department');
                deptSelect.innerHTML = '<option value="">Loading Departments...</option>';

                const { data, error } = await supabaseClient.rpc('get_exam_marks_subjects', { p_exam_id: activeBulkExamId });
                if (error || !data) {
                    deptSelect.innerHTML = `<option value="">Error</option>`;
                    return;
                }

                bulkMarksContext = data;
                deptSelect.innerHTML = '<option value="">Select Department</option>';
                
                const uniqueDepts = [...new Set(data.map(item => item.department_name))].filter(Boolean);
                uniqueDepts.forEach(d => deptSelect.innerHTML += `<option value="${d}">${d}</option>`);

            } else if (type === 'department') {
                const deptName = document.getElementById('filter-bulk-department').value;
                resetBulkDropdowns(['class', 'semester']);
                document.getElementById('bulk-editor-empty').style.display = 'flex';
                document.getElementById('bulk-editor-content').style.display = 'none';

                if(!deptName) return;

                const clsSelect = document.getElementById('filter-bulk-class');
                clsSelect.innerHTML = '<option value="">Select Class</option>';
                
                const filtered = bulkMarksContext.filter(item => item.department_name === deptName);
                const uniqueClasses = [...new Set(filtered.map(item => item.class_name))].filter(Boolean);
                uniqueClasses.forEach(c => clsSelect.innerHTML += `<option value="${c}">${c}</option>`);

            } else if (type === 'class') {
                const deptName = document.getElementById('filter-bulk-department').value;
                const clsName = document.getElementById('filter-bulk-class').value;
                resetBulkDropdowns(['semester']);
                document.getElementById('bulk-editor-empty').style.display = 'flex';
                document.getElementById('bulk-editor-content').style.display = 'none';

                if(!clsName) return;

                const semSelect = document.getElementById('filter-bulk-semester');
                semSelect.innerHTML = '<option value="">Select Semester</option>';
                
                const filtered = bulkMarksContext.filter(item => item.department_name === deptName && item.class_name === clsName);
                const uniqueSems = [...new Set(filtered.map(item => item.semester_name))].filter(Boolean);
                uniqueSems.forEach(s => semSelect.innerHTML += `<option value="${s}">${s}</option>`);

            } else if (type === 'semester') {
                const clsName = document.getElementById('filter-bulk-class').value;
                const semName = document.getElementById('filter-bulk-semester').value;
                
                if(!semName) {
                    document.getElementById('bulk-editor-empty').style.display = 'flex';
                    document.getElementById('bulk-editor-content').style.display = 'none';
                    return;
                }

                await fetchBulkMatrixData(clsName, semName);
            }
        }

        function resetBulkDropdowns(ids) {
            ids.forEach(id => {
                const el = document.getElementById(`filter-bulk-${id}`);
                const cap = id.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
                if(el) el.innerHTML = `<option value="">Select ${cap}</option>`;
            });
        }

        async function fetchBulkMatrixData(clsName, semName) {
            const container = document.getElementById('bulk-matrix-container');
            container.innerHTML = '<div style="text-align:center; padding: 3rem; color: #64748b;"><i class="fa-solid fa-spinner fa-spin"></i> Loading Matrix...</div>';
            
            document.getElementById('bulk-editor-empty').style.display = 'none';
            document.getElementById('bulk-editor-content').style.display = 'block';

            // 1. Get Students
            const deptName = document.getElementById('filter-bulk-department').value;
            const { data: students, error: stErr } = await supabaseClient.rpc('get_exam_students_for_filter', { 
                p_exam_id: activeBulkExamId,
                p_department_name: deptName,
                p_class_name: clsName,
                p_semester_name: semName
            });

            if (stErr) {
                container.innerHTML = `<div style="color:red; padding: 2rem;">Error fetching students: ${stErr.message}</div>`;
                return;
            }
            
            // Natural Sort for Roll Numbers (so 2 comes before 10)
            let sortedStudents = students || [];
            sortedStudents.sort((a, b) => {
                const rA = a.roll_no || '';
                const rB = b.roll_no || '';
                return rA.localeCompare(rB, undefined, {numeric: true, sensitivity: 'base'});
            });

            bulkStudentsList = sortedStudents;
            bulkFilteredStudents = [...bulkStudentsList];
            currentBulkPage = 1;

            // 2. Get Subjects
            bulkSubjectsList = bulkMarksContext.filter(item => item.department_name === deptName && item.class_name === clsName && item.semester_name === semName);

            if (bulkSubjectsList.length === 0 || bulkStudentsList.length === 0) {
                container.innerHTML = '<div style="text-align:center; padding: 3rem; color: #64748b;">No students or subjects found to build matrix.</div>';
                return;
            }

            // 3. Get existing marks
            const subjectIds = bulkSubjectsList.map(s => s.exam_subject_id);
            const { data: marks, error: marksErr } = await supabaseClient
                .from('exam_student_marks')
                .select('exam_subject_id, student_enrolment_id, attendance_status, marks_obtained')
                .in('exam_subject_id', subjectIds)
                .eq('exam_id', activeBulkExamId);

            existingMarksData = marks || [];

            drawMatrixPage();
        }

        function drawMatrixPage() {
            const container = document.getElementById('bulk-matrix-container');
            const totalPages = Math.ceil(bulkFilteredStudents.length / bulkPageSize) || 1;
            if (currentBulkPage > totalPages) currentBulkPage = totalPages;
            if (currentBulkPage < 1) currentBulkPage = 1;

            const startIndex = (currentBulkPage - 1) * bulkPageSize;
            const pageStudents = bulkFilteredStudents.slice(startIndex, startIndex + bulkPageSize);

            let html = `
            <style>
                .matrix-table { border-collapse: separate; border-spacing: 0; width: max-content; min-width: 100%; font-family: 'Outfit', sans-serif; }
                .matrix-table th, .matrix-table td { border-bottom: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0; padding: 0.75rem; text-align: center; }
                .matrix-table th { background: rgba(248, 250, 252, 0.95); backdrop-filter: blur(8px); font-weight: 600; color: #334155; white-space: nowrap; }
                .matrix-table td { background: #fff; transition: background 0.2s; }
                .matrix-table tbody tr:hover td { background: #f8fafc; }
                .matrix-table .sticky-col { position: sticky; left: 0; z-index: 2; border-right: 2px solid #cbd5e1; box-shadow: 4px 0 15px rgba(0,0,0,0.03); background: rgba(255,255,255,0.95); backdrop-filter: blur(8px); }
                .matrix-table .sticky-head { position: sticky; top: 0; z-index: 3; box-shadow: 0 4px 15px rgba(0,0,0,0.03); border-bottom: 2px solid #cbd5e1; }
                .matrix-table .sticky-corner { position: sticky; top: 0; left: 0; z-index: 4; background: rgba(248, 250, 252, 0.95); backdrop-filter: blur(8px); border-right: 2px solid #cbd5e1; border-bottom: 2px solid #cbd5e1; box-shadow: 4px 4px 15px rgba(0,0,0,0.03); }
                
                .matrix-input-wrapper { position: relative; display: inline-block; width: 70px; }
                .matrix-input { width: 100%; text-align: center; border: 1px solid #cbd5e1; background: #f1f5f9; padding: 0.4rem 0.2rem; font-weight: 600; font-family: 'Outfit', sans-serif; border-radius: 8px; font-size: 0.95rem; transition: all 0.2s; color: #1e293b; }
                .matrix-input:hover { border-color: #94a3b8; background: #fff; }
                .matrix-input:focus { border-color: var(--primary); outline: none; background: #fff; box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.15); transform: scale(1.05); z-index: 10; position: relative; }
                
                .val-pass { background: #dcfce7 !important; border-color: #22c55e !important; color: #166534 !important; }
                .val-fail { background: #fee2e2 !important; border-color: #ef4444 !important; color: #991b1b !important; }
                .val-a { background: #fef08a !important; border-color: #eab308 !important; color: #854d0e !important; }
                .val-m { background: #fecaca !important; border-color: #dc2626 !important; color: #991b1b !important; }
                
                .sub-title { font-size: 0.9rem; color: #1e293b; font-weight: 700; margin-bottom: 0.2rem; }
                .sub-meta { font-size: 0.75rem; color: #64748b; font-weight: 500; display: flex; gap: 0.5rem; justify-content: center; }
                .sub-meta span { background: #e2e8f0; padding: 0.1rem 0.4rem; border-radius: 4px; }
            </style>

            <div style="margin-bottom: 1.5rem; display: flex; justify-content: space-between; align-items: center; position: sticky; left: 0;">
                <div style="position: relative;">
                    <i class="fa-solid fa-search" style="position: absolute; left: 1rem; top: 50%; transform: translateY(-50%); color: #94a3b8;"></i>
                    <input type="text" id="bulk-search-input" placeholder="Search student name or roll..." onkeyup="filterBulkMatrix()" style="padding: 0.6rem 1rem 0.6rem 2.5rem; border-radius: 10px; border: 1px solid #cbd5e1; width: 350px; font-family: 'Outfit'; font-size: 0.95rem; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                </div>
                <div style="display: flex; gap: 0.5rem; align-items: center; background: #fff; padding: 0.3rem; border-radius: 10px; border: 1px solid #e2e8f0; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                    <button class="btn btn-secondary" style="padding: 0.4rem 1rem; border-radius: 6px; background: #f8fafc; border: none; font-weight: 600;" onclick="changeBulkPage(-1)" ${currentBulkPage === 1 ? 'disabled' : ''}><i class="fa-solid fa-chevron-left"></i> Prev</button>
                    <span style="font-size: 0.9rem; font-weight: 700; color: #475569; padding: 0 0.5rem;">Page ${currentBulkPage} of ${totalPages}</span>
                    <button class="btn btn-secondary" style="padding: 0.4rem 1rem; border-radius: 6px; background: #f8fafc; border: none; font-weight: 600;" onclick="changeBulkPage(1)" ${currentBulkPage === totalPages ? 'disabled' : ''}>Next <i class="fa-solid fa-chevron-right"></i></button>
                </div>
            </div>

            <table class="matrix-table">
                <thead>
                    <tr>
                        <th class="sticky-corner" style="min-width: 280px; text-align: left; padding: 1rem;">
                            <div style="color: #1e293b; font-size: 1.1rem;"><i class="fa-solid fa-users" style="color: var(--primary); margin-right: 0.5rem;"></i> Student List</div>
                            <div style="font-size: 0.8rem; color: #64748b; margin-top: 0.2rem; font-weight: 400;">Found ${bulkFilteredStudents.length} students</div>
                        </th>
            `;

            bulkSubjectsList.forEach(sub => {
                html += `<th class="sticky-head">
                    <div class="sub-title">${sub.subject_name}</div>
                    <div class="sub-meta">
                        <span>Max: <b style="color: #0f172a;">${sub.max_marks}</b></span>
                        <span>Pass: <b style="color: #0f172a;">${sub.passing_marks}</b></span>
                    </div>
                </th>`;
            });
            html += `</tr></thead><tbody>`;

            if (pageStudents.length === 0) {
                html += `<tr><td colspan="${bulkSubjectsList.length + 1}" style="padding: 4rem; color: #94a3b8; font-size: 1.1rem;"><i class="fa-solid fa-search" style="font-size: 2rem; margin-bottom: 1rem; display: block;"></i> No students found matching search.</td></tr>`;
            } else {
                pageStudents.forEach(st => {
                    html += `<tr class="matrix-st-row">
                        <td class="sticky-col" style="text-align: left; padding: 0.75rem 1rem;">
                            <div style="display: flex; align-items: center; gap: 1rem;">
                                <div style="width: 36px; height: 36px; border-radius: 50%; background: #e2e8f0; overflow: hidden; flex-shrink: 0; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                                    <img src="${st.profile_url || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(st.full_name)}" style="width:100%; height:100%; object-fit:cover;">
                                </div>
                                <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 200px;">
                                    <div style="font-weight: 700; color: #1e293b; font-size: 0.95rem;">${st.full_name}</div>
                                    <div style="font-size: 0.8rem; color: #64748b; font-weight: 500; margin-top: 0.1rem;">Roll: <span style="color: #0f172a;">${st.roll_no}</span> | Reg: <span style="color: #0f172a;">${st.register_no || '-'}</span></div>
                                </div>
                            </div>
                        </td>`;

                    bulkSubjectsList.forEach(sub => {
                        const existing = existingMarksData.find(m => m.exam_subject_id === sub.exam_subject_id && m.student_enrolment_id === st.student_enrolment_id);
                        let displayVal = '';
                        let colorClass = '';
                        if (existing) {
                            if (existing.attendance_status === 'ABSENT') { displayVal = 'A'; colorClass = 'val-a'; }
                            else if (existing.attendance_status === 'MALPRACTICE') { displayVal = 'M'; colorClass = 'val-m'; }
                            else if (existing.attendance_status === 'EXEMPTED') { displayVal = 'E'; }
                            else { 
                                displayVal = existing.marks_obtained; 
                                colorClass = (parseFloat(displayVal) >= parseFloat(sub.passing_marks)) ? 'val-pass' : 'val-fail';
                            }
                        }

                        html += `<td>
                            <div class="matrix-input-wrapper">
                                <input type="text" class="matrix-input ${colorClass}" 
                                    data-student="${st.student_enrolment_id}" 
                                    data-subject="${sub.exam_subject_id}" 
                                    data-max="${sub.max_marks}"
                                    data-pass="${sub.passing_marks}"
                                    value="${displayVal}"
                                    placeholder="-"
                                    oninput="validateMatrixInput(this)"
                                    onchange="cacheInputMark(this)"
                                >
                            </div>
                        </td>`;
                    });
                    html += `</tr>`;
                });
            }

            html += `</tbody></table>`;
            container.innerHTML = html;

            // Restore search input value to avoid losing focus/typing state when re-rendering isn't instant
            // But actually we are totally re-rendering, so we shouldn't steal focus. 
            // In a pro app, we'd only hide/show rows, but pagination makes it tricky.
        }

        // Cache the input into existingMarksData so when page changes, marks are not lost!
        function cacheInputMark(input) {
            let val = input.value.trim().toUpperCase();
            
            let existing = existingMarksData.find(m => m.exam_subject_id === input.dataset.subject && m.student_enrolment_id === input.dataset.student);

            if (val === '' && !existing) return;

            let attendance = 'PRESENT';
            let marks = 0;

            if (val === 'A') attendance = 'ABSENT';
            else if (val === 'M') attendance = 'MALPRACTICE';
            else if (val === 'E') attendance = 'EXEMPTED';
            else if (val !== '') marks = parseFloat(val) || 0;

            if (existing) {
                if (existing.attendance_status !== attendance || existing.marks_obtained != marks || val === '') {
                    existing.attendance_status = attendance;
                    existing.marks_obtained = marks;
                    existing.is_dirty = true;
                }
            } else {
                existingMarksData.push({
                    exam_subject_id: input.dataset.subject,
                    student_enrolment_id: input.dataset.student,
                    attendance_status: attendance,
                    marks_obtained: marks,
                    is_dirty: true
                });
            }
        }

        function filterBulkMatrix() {
            // Because pagination re-renders, we just filter the list and draw page 1
            const val = document.getElementById('bulk-search-input').value.toLowerCase();
            if (!val) {
                bulkFilteredStudents = [...bulkStudentsList];
            } else {
                bulkFilteredStudents = bulkStudentsList.filter(st => 
                    (st.full_name && st.full_name.toLowerCase().includes(val)) || 
                    (st.roll_no && st.roll_no.toLowerCase().includes(val))
                );
            }
            currentBulkPage = 1;
            drawMatrixPage();
            // Re-focus the input
            const input = document.getElementById('bulk-search-input');
            if(input) {
                input.value = val;
                input.focus();
            }
        }

        function changeBulkPage(dir) {
            currentBulkPage += dir;
            drawMatrixPage();
        }

        function validateMatrixInput(input) {
            let val = input.value.trim().toUpperCase();
            const max = parseFloat(input.dataset.max);
            const pass = parseFloat(input.dataset.pass);
            
            input.classList.remove('val-error', 'val-a', 'val-m', 'val-pass', 'val-fail');

            if (val === '') return;
            
            if (val === 'A') { input.classList.add('val-a'); return; }
            if (val === 'M') { input.classList.add('val-m'); return; }
            if (val === 'E') { return; }

            const num = parseFloat(val);
            if (isNaN(num)) {
                input.value = '';
                return;
            }

            if (num > max) {
                input.value = max;
                input.classList.add('val-error');
                setTimeout(() => input.classList.remove('val-error'), 500);
            } else if (num < 0) {
                input.value = 0;
            } else {
                if (num >= pass) {
                    input.classList.add('val-pass');
                } else {
                    input.classList.add('val-fail');
                }
            }
        }

        async function saveBulkMatrix() {
            const btn = document.getElementById('btn-save-bulk');
            btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Saving...';
            btn.disabled = true;

            // We must collect from existingMarksData where is_dirty = true OR collect from DOM?
            // Since we implemented pagination, we MUST use the cached data (existingMarksData).
            // But wait, what if they typed in the current page and didn't trigger 'change' event? 
            // The DOM holds the most recent state for the current page. Let's sync DOM to cache first.
            const inputs = document.querySelectorAll('.matrix-input');
            inputs.forEach(input => cacheInputMark(input));

            let payload = [];
            existingMarksData.forEach(m => {
                if (m.is_dirty) {
                    payload.push({
                        exam_subject_id: m.exam_subject_id,
                        student_enrolment_id: m.student_enrolment_id,
                        attendance_status: m.attendance_status,
                        marks_obtained: m.marks_obtained,
                        grace_marks: 0,
                        remarks: ''
                    });
                }
            });

            if (payload.length === 0) {
                alert("No changes detected to save!");
                btn.innerHTML = '<i class="fa-solid fa-save"></i> Save All Marks';
                btn.disabled = false;
                return;
            }

            const { error } = await supabaseClient.rpc('save_bulk_matrix_marks', {
                p_exam_id: activeBulkExamId,
                p_marks_data: payload
            });

            btn.innerHTML = '<i class="fa-solid fa-save"></i> Save All Marks';
            btn.disabled = false;

            if (error) {
                alert('Error saving marks: ' + error.message);
            } else {
                // Clear dirty flags
                existingMarksData.forEach(m => m.is_dirty = false);
                alert(`Successfully saved ${payload.length} entries!`);
            }
        }
