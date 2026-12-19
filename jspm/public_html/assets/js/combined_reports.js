// ==========================================
// COMBINED REPORTS & PRINTING LOGIC
// ==========================================

let combContextExams = [];
let lastCombReportData = null;
let lastCombMathMode = null;

async function loadCombInstitutes() {
    const instSelect = document.getElementById('comb-filter-institute');
    if(instSelect.options.length <= 1 && typeof globalInstitutes !== 'undefined') {
        globalInstitutes.forEach(inst => {
            instSelect.innerHTML += `<option value="${inst.id}">${inst.institute_name}</option>`;
        });
        if (globalInstitutes.length > 0) {
            instSelect.value = globalInstitutes[0].id;
        }
    }
}

async function loadCombAcademicYears() {
    const instId = document.getElementById('comb-filter-institute').value;
    const acaySelect = document.getElementById('comb-filter-academic-year');
    if (!acaySelect) return;

    let years = (typeof globalAcademicYears !== 'undefined' && globalAcademicYears && globalAcademicYears.length > 0)
        ? globalAcademicYears.filter(y => y.institute_id === instId)
        : null;

    if (!years || years.length === 0) {
        const { data } = await supabaseClient
            .from('academic_years')
            .select('id, year_name, is_current')
            .eq('institute_id', instId)
            .order('start_date', { ascending: false });
        years = data || [];
    }

    acaySelect.innerHTML = '<option value="">Select Academic Year</option>';
    if(years) {
        years.forEach(y => {
            acaySelect.innerHTML += `<option value="${y.id}" ${y.is_current ? 'selected' : ''}>${y.year_name}</option>`;
        });
    }
    loadCombDepartments();
}

async function loadCombDepartments() {
    const instId = document.getElementById('comb-filter-institute').value;
    const deptSelect = document.getElementById('comb-filter-department');
    if(!instId) return;

    const { data: depts } = await supabaseClient.from('departments').select('id, department_name').eq('institute_id', instId);
    deptSelect.innerHTML = '<option value="">Select Department</option>';
    if(depts) {
        depts.forEach(d => deptSelect.innerHTML += `<option value="${d.department_name}">${d.department_name}</option>`);
    }
}

async function loadCombClasses() {
    const deptName = document.getElementById('comb-filter-department').value;
    const instId = document.getElementById('comb-filter-institute').value;
    const clsSelect = document.getElementById('comb-filter-class');
    if(!deptName || !instId) return;

    const { data: dept } = await supabaseClient.from('departments').select('id').eq('department_name', deptName).eq('institute_id', instId).limit(1).single();
    if(dept) {
        const { data: classes } = await supabaseClient.from('classes').select('id, class_name').eq('department_id', dept.id);
        clsSelect.innerHTML = '<option value="">Select Class</option>';
        if(classes) {
            classes.forEach(c => clsSelect.innerHTML += `<option value="${c.class_name}">${c.class_name}</option>`);
        }
    }
}

async function loadCombSemesters() {
    const clsName = document.getElementById('comb-filter-class').value;
    const deptName = document.getElementById('comb-filter-department').value;
    const instId = document.getElementById('comb-filter-institute').value;
    const semSelect = document.getElementById('comb-filter-semester');
    if(!clsName || !deptName || !instId) return;

    const { data: dept } = await supabaseClient.from('departments').select('id').eq('department_name', deptName).eq('institute_id', instId).limit(1).single();
    if(dept) {
        const { data: cls } = await supabaseClient.from('classes').select('id').eq('class_name', clsName).eq('department_id', dept.id).limit(1).single();
        if(cls) {
            const { data: sems } = await supabaseClient.from('semesters').select('id, semester_name').eq('class_id', cls.id);
            semSelect.innerHTML = '<option value="">Select Semester</option>';
            if(sems) {
                sems.forEach(s => semSelect.innerHTML += `<option value="${s.semester_name}">${s.semester_name}</option>`);
            }
        }
    }
}

async function loadCombExams() {
    const instId = document.getElementById('comb-filter-institute').value;
    const yearId = document.getElementById('comb-filter-academic-year').value;
    const deptName = document.getElementById('comb-filter-department').value;
    const clsName = document.getElementById('comb-filter-class').value;
    const semName = document.getElementById('comb-filter-semester').value;
    
    const checklist = document.getElementById('comb-exam-checklist');

    if(!instId || !yearId || !deptName || !clsName || !semName) {
        checklist.innerHTML = '<div style="color: #64748b; font-size: 0.9rem;">Please select all filters to load exams.</div>';
        return;
    }

    checklist.innerHTML = '<div style="color: #64748b; font-size: 0.9rem;">Loading exams...</div>';

    // We fetch exams that have subjects for this class and semester
    // We can just fetch all exams for the academic year for simplicity and let them choose
    const { data: exams, error } = await supabaseClient
        .from('exams')
        .select('id, title, start_date')
        .eq('institute_id', instId)
        .eq('academic_year_id', yearId)
        .is('deleted_at', null)
        .order('start_date', { ascending: true });

    if(error || !exams || exams.length === 0) {
        checklist.innerHTML = '<div style="color: #ef4444; font-size: 0.9rem;">No exams found for this academic year.</div>';
        return;
    }

    combContextExams = exams;
    checklist.innerHTML = '';
    
    exams.forEach(ex => {
        const dateStr = new Date(ex.start_date).toLocaleDateString();
        checklist.innerHTML += `
            <div style="display: flex; align-items: center; gap: 0.8rem; padding: 0.5rem 0; border-bottom: 1px solid #f1f5f9;">
                <input type="checkbox" id="chk-exam-${ex.id}" value="${ex.id}" class="comb-exam-checkbox" style="width: 18px; height: 18px; accent-color: var(--primary);">
                <label for="chk-exam-${ex.id}" style="font-weight: 500; cursor: pointer;">
                    ${ex.title} 
                    <span style="color: #94a3b8; font-size: 0.8rem; font-weight: 400; margin-left: 5px;">(${dateStr})</span>
                </label>
            </div>
        `;
    });
}

async function generateCombinedReport() {
    const deptName = document.getElementById('comb-filter-department').value;
    const clsName = document.getElementById('comb-filter-class').value;
    const semName = document.getElementById('comb-filter-semester').value;
    const mathMode = document.getElementById('comb-math-mode').value;
    
    // Get checked exams
    const checkboxes = document.querySelectorAll('.comb-exam-checkbox:checked');
    const selectedExamIds = Array.from(checkboxes).map(cb => cb.value);

    if (selectedExamIds.length === 0) {
        alert("Please select at least one exam to generate a combined report.");
        return;
    }
    
    if(!deptName || !clsName || !semName) {
        alert("Please select Department, Class, and Semester.");
        return;
    }

    const btn = document.getElementById('btn-generate-comb');
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating...';
    btn.disabled = true;

    try {
        const { data, error } = await supabaseClient.rpc('get_combined_report_cards', {
            p_exam_ids: selectedExamIds,
            p_department_name: deptName,
            p_class_name: clsName,
            p_semester_name: semName,
            p_math_mode: mathMode
        });

        if (error) throw error;
        
        if (!data || data.length === 0) {
            document.getElementById('combined-report-table-container').style.display = 'block';
            document.getElementById('combined-report-print-area').innerHTML = '<div style="padding: 2rem; text-align:center; color: #ef4444;">No data found for the selected criteria. Ensure marks are entered for the selected exams.</div>';
            return;
        }

        lastCombReportData = data;
        lastCombMathMode = mathMode;

        renderCombinedMarksheets(data, mathMode);
        document.getElementById('combined-report-table-container').style.display = 'block';
        
    } catch (e) {
        console.error(e);
        alert("Failed to generate combined report: " + e.message);
    } finally {
        btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Generate Report';
        btn.disabled = false;
    }
}

function renderCombinedMarksheets(studentsData, mathMode) {
    const container = document.getElementById('combined-report-print-area');
    container.innerHTML = ''; // clear

    // We use the same beautiful CSS styling structure used in reports_ui.js
    let html = `
    <style>
        .report-card { background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 2rem; margin-bottom: 2rem; page-break-after: always; max-width: 900px; margin-left: auto; margin-right: auto; box-shadow: 0 4px 15px rgba(0,0,0,0.02); }
        .report-header { display: flex; align-items: center; border-bottom: 2px solid #primary; padding-bottom: 1.5rem; margin-bottom: 1.5rem; }
        .inst-logo { width: 80px; height: 80px; object-fit: contain; margin-right: 1.5rem; }
        .inst-details h2 { margin: 0; color: #1e293b; font-size: 1.5rem; font-family: 'Outfit', sans-serif; }
        .report-title { font-weight: 700; color: #4f46e5; text-transform: uppercase; font-size: 0.9rem; letter-spacing: 1px; margin-top: 0.5rem; }
        
        .student-meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.5rem; background: #f8fafc; padding: 1rem; border-radius: 8px; font-size: 0.9rem; }
        .meta-row { display: flex; }
        .meta-label { width: 120px; font-weight: 600; color: #64748b; }
        .meta-value { font-weight: 700; color: #1e293b; }
        
        .marks-table { width: 100%; border-collapse: collapse; margin-bottom: 1.5rem; font-size: 0.9rem; }
        .marks-table th, .marks-table td { border: 1px solid #e2e8f0; padding: 0.75rem 1rem; text-align: center; }
        .marks-table th { background: #f1f5f9; font-weight: 600; color: #334155; }
        .marks-table td.subject-name { text-align: left; font-weight: 600; color: #1e293b; }
        
        .result-summary { display: flex; justify-content: space-between; border-top: 2px solid #e2e8f0; padding-top: 1rem; font-weight: 600; }
        
        .text-pass { color: #10b981; font-weight: 700; }
        .text-fail { color: #ef4444; font-weight: 700; }
        
        @media print {
            body * { visibility: hidden; }
            #combined-report-print-area, #combined-report-print-area * { visibility: visible; }
            #combined-report-print-area { position: absolute; left: 0; top: 0; width: 100%; padding: 0; }
            .report-card { box-shadow: none; border: none; margin: 0; max-width: 100%; width: 100%; padding: 10mm; }
            .report-card { page-break-after: always; }
        }
    </style>
    `;

    const modeTitle = mathMode === 'AVERAGE' ? '(Averaged)' : '(Combined Sum)';

    // Extract all unique exam titles across all data to ensure perfect column alignment
    let globalExamCols = [];
    let examColSet = new Set();
    studentsData.forEach(st => {
        if(st.subjects) {
            st.subjects.forEach(sub => {
                if(sub.breakdown) {
                    sub.breakdown.forEach(ex => examColSet.add(ex.exam_title));
                }
            });
        }
    });
    globalExamCols = Array.from(examColSet);
    let hasBreakdown = globalExamCols.length > 0;
    
    let examHeaders = '';
    globalExamCols.forEach(col => {
        examHeaders += `<th>${col}</th>`;
    });

    studentsData.forEach(student => {
        let totalMax = 0;
        let totalObtained = 0;
        let finalPass = true;

        let trs = '';
        if (student.subjects && student.subjects.length > 0) {
            student.subjects.forEach(sub => {
                totalMax += (sub.max_marks || 0);
                totalObtained += (sub.marks_obtained || 0);
                if (!sub.is_pass) finalPass = false;

                let breakdownTds = '';
                if (hasBreakdown) {
                    globalExamCols.forEach(colName => {
                        let val = '-';
                        if (sub.breakdown) {
                            let match = sub.breakdown.find(ex => ex.exam_title === colName);
                            if (match) {
                                val = match.marks_obtained !== null ? match.marks_obtained : '-';
                                if (match.attendance_status === 'ABSENT') val = 'AB';
                            }
                        }
                        breakdownTds += `<td>${val}</td>`;
                    });
                }

                trs += `
                    <tr>
                        <td class="subject-name">${sub.subject_name || 'N/A'}</td>
                        ${breakdownTds}
                        <td>${sub.max_marks || 0}</td>
                        <td>${sub.passing_marks || 0}</td>
                        <td style="font-weight:700;">${sub.marks_obtained !== null ? sub.marks_obtained : '-'}</td>
                        <td class="${sub.is_pass ? 'text-pass' : 'text-fail'}">${sub.is_pass ? 'PASS' : 'FAIL'}</td>
                    </tr>
                `;
            });
        }

        let percentage = totalMax > 0 ? ((totalObtained / totalMax) * 100).toFixed(2) : 0;

        html += `
        <div class="report-card">
            <div class="report-header">
                <img src="${student.logo_url || 'https://via.placeholder.com/80'}" class="inst-logo" alt="Logo">
                <div class="inst-details">
                    <h2>${student.institute_name || 'Institute Name'}</h2>
                    <div class="report-title">COMBINED REPORT CARD ${modeTitle}</div>
                </div>
            </div>
            
            <div class="student-meta-grid">
                <div>
                    <div class="meta-row"><div class="meta-label">Name:</div><div class="meta-value">${student.student_name}</div></div>
                    <div class="meta-row"><div class="meta-label">Roll No:</div><div class="meta-value">${student.roll_no}</div></div>
                    <div class="meta-row"><div class="meta-label">Register No:</div><div class="meta-value">${student.register_no}</div></div>
                </div>
                <div>
                    <div class="meta-row"><div class="meta-label">Department:</div><div class="meta-value">${student.department_name}</div></div>
                    <div class="meta-row"><div class="meta-label">Class:</div><div class="meta-value">${student.class_name}</div></div>
                    <div class="meta-row"><div class="meta-label">Semester:</div><div class="meta-value">${student.semester_name}</div></div>
                </div>
            </div>

            <table class="marks-table">
                <thead>
                    <tr>
                        <th style="text-align:left;">Subject Name</th>
                        ${examHeaders}
                        <th>Max Marks</th>
                        <th>Passing</th>
                        <th>Final Score</th>
                        <th>Result</th>
                    </tr>
                </thead>
                <tbody>
                    ${trs || '<tr><td colspan="10">No subjects found.</td></tr>'}
                </tbody>
            </table>

            <div class="result-summary">
                <div>Total: ${totalObtained} / ${totalMax}</div>
                <div>Percentage: ${percentage}%</div>
                <div class="${finalPass ? 'text-pass' : 'text-fail'}">Final Result: ${finalPass ? 'PASS' : 'FAIL'}</div>
            </div>
        </div>
        `;
    });

    container.innerHTML = html;
}

function printCombinedReport() {
    window.print();
}

function downloadCombinedReportCSV() {
    if (!lastCombReportData || lastCombReportData.length === 0) {
        alert("No data available to download.");
        return;
    }

    let csv = [];
    
    // Extract all unique exam titles across all data to ensure perfect column alignment
    let examCols = [];
    let examColSet = new Set();
    lastCombReportData.forEach(st => {
        if(st.subjects) {
            st.subjects.forEach(sub => {
                if(sub.breakdown) {
                    sub.breakdown.forEach(ex => examColSet.add(ex.exam_title));
                }
            });
        }
    });
    examCols = Array.from(examColSet);
    let hasBreakdown = examCols.length > 0;

    let headerRow = ['Roll No', 'Register No', 'Student Name', 'Department', 'Class', 'Semester', 'Subject Name'];
    examCols.forEach(col => headerRow.push(`"${col}"`));
    headerRow.push('Max Marks', 'Passing', 'Final Score', 'Subject Result');
    csv.push(headerRow.join(','));

    lastCombReportData.forEach(student => {
        if (student.subjects && student.subjects.length > 0) {
            student.subjects.forEach(sub => {
                let row = [
                    `"${student.roll_no || ''}"`,
                    `"${student.register_no || ''}"`,
                    `"${student.student_name || ''}"`,
                    `"${student.department_name || ''}"`,
                    `"${student.class_name || ''}"`,
                    `"${student.semester_name || ''}"`,
                    `"${sub.subject_name || 'N/A'}"`
                ];
                
                if (hasBreakdown) {
                    examCols.forEach(colName => {
                        let val = '-';
                        if (sub.breakdown) {
                            let match = sub.breakdown.find(ex => ex.exam_title === colName);
                            if (match) {
                                val = match.marks_obtained !== null ? match.marks_obtained : '-';
                                if (match.attendance_status === 'ABSENT') val = 'AB';
                            }
                        }
                        row.push(`"${val}"`);
                    });
                }
                
                row.push(sub.max_marks || 0);
                row.push(sub.passing_marks || 0);
                row.push(`"${sub.marks_obtained !== null ? sub.marks_obtained : '-'}"`);
                row.push(sub.is_pass ? 'PASS' : 'FAIL');
                
                csv.push(row.join(','));
            });
        }
    });

    let csvString = csv.join('\r\n');
    let blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    let url = window.URL.createObjectURL(blob);
    let a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', `Combined_Report_${lastCombMathMode}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

// Ensure the dropdowns initialize when view is opened
document.addEventListener('DOMContentLoaded', () => {
    // Monkey patch the switchView function from exams.html to trigger load Comb when nav clicked
    const oldSwitch = window.switchView;
    window.switchView = function(viewId, element) {
        if(oldSwitch) oldSwitch(viewId, element);
        if(viewId === 'combined-reports') {
            loadCombInstitutes();
        }
    };
});
