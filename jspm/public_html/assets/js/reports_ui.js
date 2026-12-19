// ==========================================
// REPORTS & PRINTING LOGIC
// ==========================================
let reportsContext = [];
let activeReportExamId = null;
let reportSubjectsList = [];
let reportStudentsList = [];

function initReports() {
    const instSelect = document.getElementById('filter-reports-institute');
    instSelect.innerHTML = '<option value="">Select Institute</option>';
    globalInstitutes.forEach(inst => {
        instSelect.innerHTML += `<option value="${inst.id}">${inst.institute_name}</option>`;
    });
    if (globalInstitutes.length > 0) {
        instSelect.value = globalInstitutes[0].id;
        updateReportsDropdowns('institute');
    }
    document.getElementById('reports-editor-empty').style.display = 'flex';
    document.getElementById('reports-editor-content').style.display = 'none';
}

async function updateReportsDropdowns(type) {
    if (type === 'institute') {
        const instId = document.getElementById('filter-reports-institute').value;
        resetReportsDropdowns(['academic-year', 'exam', 'department', 'class', 'semester', 'subject', 'student']);
        document.getElementById('reports-editor-empty').style.display = 'flex';
        document.getElementById('reports-editor-content').style.display = 'none';

        if(!instId) return;
        
        let years = (typeof globalAcademicYears !== 'undefined' && globalAcademicYears && globalAcademicYears.length > 0)
            ? globalAcademicYears.filter(y => y.institute_id === instId)
            : null;

        if (!years || years.length === 0) {
            acaySelect.innerHTML = '<option value="">Loading...</option>';
            const { data, error } = await supabaseClient
                .from('academic_years')
                .select('id, year_name, is_current')
                .eq('institute_id', instId)
                .order('start_date', { ascending: false });

            if (error || !data) return;
            years = data;
        }
        
        acaySelect.innerHTML = '<option value="">Select Academic Year</option>';
        let currentYearId = null;
        years.forEach(y => {
            acaySelect.innerHTML += `<option value="${y.id}">${y.year_name}</option>`;
            if (y.is_current) currentYearId = y.id;
        });
        if (currentYearId) {
            acaySelect.value = currentYearId;
            updateReportsDropdowns('academic_year');
        }
    } else if (type === 'academic_year') {
        const instId = document.getElementById('filter-reports-institute').value;
        const yearId = document.getElementById('filter-reports-academic-year').value;
        resetReportsDropdowns(['exam', 'department', 'class', 'semester', 'subject', 'student']);
        if(!yearId) return;
        
        const examSelect = document.getElementById('filter-reports-exam');
        const { data: exams, error } = await supabaseClient
            .from('exams')
            .select('id, title')
            .eq('institute_id', instId)
            .eq('academic_year_id', yearId)
            .is('deleted_at', null)
            .order('start_date', { ascending: false });

        examSelect.innerHTML = '<option value="">Select Exam</option>';
        if (exams) exams.forEach(ex => examSelect.innerHTML += `<option value="${ex.id}">${ex.title}</option>`);
    } else if (type === 'exam') {
        activeReportExamId = document.getElementById('filter-reports-exam').value;
        resetReportsDropdowns(['department', 'class', 'semester', 'subject', 'student']);
        if(!activeReportExamId) return;

        const deptSelect = document.getElementById('filter-reports-department');
        const { data, error } = await supabaseClient.rpc('get_exam_marks_subjects', { p_exam_id: activeReportExamId });
        
        reportsContext = data || [];
        deptSelect.innerHTML = '<option value="">Select Department</option>';
        const uniqueDepts = [...new Set(reportsContext.map(item => item.department_name))].filter(Boolean);
        uniqueDepts.forEach(d => deptSelect.innerHTML += `<option value="${d}">${d}</option>`);
    } else if (type === 'department') {
        const deptName = document.getElementById('filter-reports-department').value;
        resetReportsDropdowns(['class', 'semester', 'subject', 'student']);
        if(!deptName) return;

        const clsSelect = document.getElementById('filter-reports-class');
        clsSelect.innerHTML = '<option value="">Select Class</option>';
        const filtered = reportsContext.filter(item => item.department_name === deptName);
        const uniqueClasses = [...new Set(filtered.map(item => item.class_name))].filter(Boolean);
        uniqueClasses.forEach(c => clsSelect.innerHTML += `<option value="${c}">${c}</option>`);
    } else if (type === 'class') {
        const deptName = document.getElementById('filter-reports-department').value;
        const clsName = document.getElementById('filter-reports-class').value;
        resetReportsDropdowns(['semester', 'subject', 'student']);
        if(!clsName) return;

        const semSelect = document.getElementById('filter-reports-semester');
        semSelect.innerHTML = '<option value="">Select Semester</option>';
        const filtered = reportsContext.filter(item => item.department_name === deptName && item.class_name === clsName);
        const uniqueSems = [...new Set(filtered.map(item => item.semester_name))].filter(Boolean);
        uniqueSems.forEach(s => semSelect.innerHTML += `<option value="${s}">${s}</option>`);
    } else if (type === 'semester') {
        const deptName = document.getElementById('filter-reports-department').value;
        const clsName = document.getElementById('filter-reports-class').value;
        const semName = document.getElementById('filter-reports-semester').value;
        resetReportsDropdowns(['subject', 'student']);
        if(!semName) return;

        // Populate Subjects
        const subSelect = document.getElementById('filter-reports-subject');
        subSelect.innerHTML = '<option value="">Select Subject (Optional)</option>';
        const filteredSubs = reportsContext.filter(item => item.department_name === deptName && item.class_name === clsName && item.semester_name === semName);
        filteredSubs.forEach(s => subSelect.innerHTML += `<option value="${s.exam_subject_id}">${s.subject_name}</option>`);

        // Populate Students
        const stSelect = document.getElementById('filter-reports-student');
        stSelect.innerHTML = '<option value="">Loading Students...</option>';
        const { data: students } = await supabaseClient.rpc('get_exam_students_for_filter', { 
            p_exam_id: activeReportExamId, p_department_name: deptName, p_class_name: clsName, p_semester_name: semName
        });
        
        reportStudentsList = students || [];
        reportStudentsList.sort((a,b) => (a.roll_no||'').localeCompare(b.roll_no||'', undefined, {numeric: true}));
        
        stSelect.innerHTML = '<option value="">Select Student (Optional)</option>';
        const consStudentSelect = document.getElementById('filter-reports-consolidated-student');
        if (consStudentSelect) consStudentSelect.innerHTML = '<option value="">Select Student</option>';

        reportStudentsList.forEach(st => {
            stSelect.innerHTML += `<option value="${st.student_enrolment_id}">${st.roll_no} - ${st.full_name}</option>`;
            if (consStudentSelect) consStudentSelect.innerHTML += `<option value="${st.student_enrolment_id}">${st.roll_no} - ${st.full_name}</option>`;
        });

        document.getElementById('reports-editor-empty').style.display = 'none';
        document.getElementById('reports-editor-content').style.display = 'block';
    }
}

function resetReportsDropdowns(ids) {
    ids.forEach(id => {
        const el = document.getElementById(`filter-reports-${id}`);
        const cap = id.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        if(el) el.innerHTML = `<option value="">Select ${cap}</option>`;
    });
}

let activeReportTab = 'marksheet';
let reportCardMode = 'single';

function switchReportTab(tab) {
    document.querySelectorAll('.report-tab').forEach(el => {
        el.classList.remove('active');
        el.style.borderBottomColor = 'transparent';
        el.style.color = '#64748b';
    });
    
    const activeEl = document.getElementById(`tab-${tab}`);
    if (activeEl) {
        activeEl.classList.add('active');
        activeEl.style.borderBottomColor = 'var(--primary)';
        activeEl.style.color = 'var(--primary)';
    }

    document.querySelectorAll('.report-panel').forEach(el => el.style.display = 'none');
    document.getElementById(`panel-${tab}`).style.display = 'block';
    
    activeReportTab = tab;
    
    if (tab === 'csv') {
        document.getElementById('preview-pane-container').style.display = 'none';
    } else if (tab === 'rankings') {
        document.getElementById('preview-pane-container').style.display = 'flex';
        renderToppersListPreview();
    } else {
        document.getElementById('preview-pane-container').style.display = 'flex';
        renderReportPreview();
    }
}

function toggleReportCardMode(mode) {
    reportCardMode = mode;
    const singleBtn = document.getElementById('rc-mode-single');
    const batchBtn = document.getElementById('rc-mode-batch');
    
    if (mode === 'single') {
        singleBtn.style.background = 'white';
        singleBtn.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
        singleBtn.style.color = 'var(--primary)';
        singleBtn.style.fontWeight = '600';
        
        batchBtn.style.background = 'transparent';
        batchBtn.style.boxShadow = 'none';
        batchBtn.style.color = '#64748b';
        batchBtn.style.fontWeight = '500';
        
        document.getElementById('rc-student-select-wrap').style.display = 'block';
        document.getElementById('rc-batch-info-wrap').style.display = 'none';
    } else {
        batchBtn.style.background = 'white';
        batchBtn.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
        batchBtn.style.color = 'var(--primary)';
        batchBtn.style.fontWeight = '600';
        
        singleBtn.style.background = 'transparent';
        singleBtn.style.boxShadow = 'none';
        singleBtn.style.color = '#64748b';
        singleBtn.style.fontWeight = '500';
        
        document.getElementById('rc-student-select-wrap').style.display = 'none';
        document.getElementById('rc-batch-info-wrap').style.display = 'block';
    }
    renderReportPreview();
}

let cachedPreviewHTML = '';

async function renderReportPreview() {
    const previewEl = document.getElementById('report-preview-content');
    previewEl.innerHTML = '<div style="text-align:center; color:#94a3b8; margin-top: 10cm;"><i class="fa-solid fa-spinner fa-spin" style="font-size:2rem; margin-bottom:1rem;"></i><br>Generating Live Preview...</div>';
    cachedPreviewHTML = '';

    if (activeReportTab === 'marksheet') {
        const subId = document.getElementById('filter-reports-subject').value;
        if (!subId) {
            previewEl.innerHTML = '<div style="text-align:center; color:#94a3b8; margin-top: 10cm;">Select a subject to view marksheet.</div>';
            return;
        }

        const { data, error } = await supabaseClient.rpc('get_subject_marksheet', { p_exam_id: activeReportExamId, p_exam_subject_id: subId });
        if (error || !data) {
            previewEl.innerHTML = `<div style="text-align:center; color:red; margin-top: 10cm;">Error fetching data: ${error?.message || ''}</div>`;
            return;
        }

        cachedPreviewHTML = renderSubjectMarksheetHTML(data);
        previewEl.innerHTML = cachedPreviewHTML;

    } else if (activeReportTab === 'reportcard') {
        if (reportCardMode === 'single') {
            const stId = document.getElementById('filter-reports-student').value;
            if (!stId) {
                previewEl.innerHTML = '<div style="text-align:center; color:#94a3b8; margin-top: 10cm;">Select a student to view report card.</div>';
                return;
            }
            const { data, error } = await supabaseClient.rpc('get_student_report_card', { p_exam_id: activeReportExamId, p_student_enrolment_id: stId });
            if (error || !data) {
                previewEl.innerHTML = `<div style="text-align:center; color:red; margin-top: 10cm;">Error fetching data.</div>`;
                return;
            }
            cachedPreviewHTML = renderStudentReportCardHTML(data);
            previewEl.innerHTML = cachedPreviewHTML;
        } else {
            // Batch Mode Preview
            const dept = document.getElementById('filter-reports-department').value;
            const cls = document.getElementById('filter-reports-class').value;
            const sem = document.getElementById('filter-reports-semester').value;
            
            const { data, error } = await supabaseClient.rpc('get_bulk_report_cards', {
                p_exam_id: activeReportExamId,
                p_department_name: dept,
                p_class_name: cls,
                p_semester_name: sem
            });
            
            if (error || !data || data.length === 0) {
                previewEl.innerHTML = '<div style="text-align:center; color:#94a3b8; margin-top: 10cm;">No students found for batch processing.</div>';
                return;
            }
            
            // Only preview the first 2 students to save UI rendering overhead
            const previewCount = Math.min(data.length, 2);
            let combinedHtml = '';
            for (let i = 0; i < previewCount; i++) {
                combinedHtml += renderStudentReportCardHTML(data[i]) + (i < previewCount - 1 ? '<div class="page-break" style="height:2cm; border-bottom:2px dashed #cbd5e1; margin:2cm 0;"></div>' : '');
            }
            
            if (data.length > 2) {
                combinedHtml += `<div style="text-align:center; padding: 2rem; background:#f1f5f9; color:#64748b; border-radius:8px; margin-top:2rem;"><i>+ ${data.length - 2} more report cards will be generated on print</i></div>`;
            }
            
            cachedPreviewHTML = combinedHtml; // Only for preview
            previewEl.innerHTML = cachedPreviewHTML;
        }
    } else if (activeReportTab === 'consolidated') {
        const stId = document.getElementById('filter-reports-consolidated-student').value;
        if (!stId) {
            previewEl.innerHTML = '<div style="text-align:center; color:#94a3b8; margin-top: 10cm;">Select a student to view consolidated transcript.</div>';
            return;
        }
        const { data, error } = await supabaseClient.rpc('get_consolidated_transcript', { p_student_enrolment_id: stId });
        if (error || !data) {
            previewEl.innerHTML = `<div style="text-align:center; color:red; margin-top: 10cm;">Error fetching data: ${error?.message || ''}</div>`;
            return;
        }

        cachedPreviewHTML = renderConsolidatedTranscriptHTML(data);
        previewEl.innerHTML = cachedPreviewHTML;
    } else if (activeReportTab === 'analytics') {
        const btn = document.getElementById('btn-generate-analytics');
        const ogText = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating...';
        btn.disabled = true;

        const dept = document.getElementById('filter-reports-department').value;
        const cls = document.getElementById('filter-reports-class').value;
        const sem = document.getElementById('filter-reports-semester').value;

        const { data, error } = await supabaseClient.rpc('get_bulk_report_cards', {
            p_exam_id: activeReportExamId,
            p_department_name: dept,
            p_class_name: cls,
            p_semester_name: sem
        });

        btn.innerHTML = ogText;
        btn.disabled = false;

        if (error || !data || data.length === 0) {
            previewEl.innerHTML = '<div style="text-align:center; color:#94a3b8; margin-top: 10cm;">No data available for analytics.</div>';
            return;
        }

        // Process data
        let totalPass = 0;
        let totalFail = 0;
        let subjectStats = {}; // { "Math": { totalMarks: 100, maxMarks: 200, count: 2 } }

        data.forEach(st => {
            let stFailed = false;
            st.subjects.forEach(sub => {
                if (!subjectStats[sub.subject_name]) {
                    subjectStats[sub.subject_name] = { totalObtained: 0, totalMax: 0, count: 0 };
                }
                
                if (sub.attendance_status === 'ABSENT' || sub.attendance_status === 'MALPRACTICE' || !sub.is_pass) {
                    stFailed = true;
                }

                if (sub.marks_obtained !== null && sub.attendance_status !== 'ABSENT' && sub.attendance_status !== 'MALPRACTICE' && sub.attendance_status !== 'EXEMPTED') {
                    subjectStats[sub.subject_name].totalObtained += parseFloat(sub.marks_obtained);
                    subjectStats[sub.subject_name].totalMax += parseFloat(sub.max_marks || 0);
                    subjectStats[sub.subject_name].count++;
                }
            });
            if (stFailed) totalFail++; else totalPass++;
        });

        previewEl.innerHTML = `
            <div style="padding: 2rem; background: white; min-height: 100%;">
                <h2 style="color: #0f172a; margin-top: 0;">Class Performance Analytics</h2>
                <p style="color: #64748b; margin-bottom: 2rem;">${data[0].exam_title} | ${data[0].class_name} | ${data[0].semester_name}</p>
                
                <div style="display: flex; gap: 2rem; margin-bottom: 3rem;">
                    <div style="flex: 1; background: #f8fafc; padding: 1.5rem; border-radius: 12px; border: 1px solid #e2e8f0; display:flex; flex-direction:column; align-items:center;">
                        <h3 style="margin-top:0; color:#475569; font-size: 1rem;">Pass vs Fail Ratio</h3>
                        <div style="width: 250px; height: 250px;">
                            <canvas id="chart-pass-fail"></canvas>
                        </div>
                    </div>
                    <div style="flex: 2; background: #f8fafc; padding: 1.5rem; border-radius: 12px; border: 1px solid #e2e8f0;">
                        <h3 style="margin-top:0; color:#475569; font-size: 1rem;">Subject Average Percentage</h3>
                        <div style="width: 100%; height: 250px;">
                            <canvas id="chart-subject-avg"></canvas>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Render Pie Chart
        new Chart(document.getElementById('chart-pass-fail'), {
            type: 'doughnut',
            data: {
                labels: ['Passed', 'Failed'],
                datasets: [{
                    data: [totalPass, totalFail],
                    backgroundColor: ['#10b981', '#ef4444'],
                    borderWidth: 0
                }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });

        // Render Bar Chart
        const subLabels = Object.keys(subjectStats);
        const subAvgs = subLabels.map(lbl => {
            const stat = subjectStats[lbl];
            if (stat.totalMax === 0) return 0;
            return ((stat.totalObtained / stat.totalMax) * 100).toFixed(1);
        });

        new Chart(document.getElementById('chart-subject-avg'), {
            type: 'bar',
            data: {
                labels: subLabels,
                datasets: [{
                    label: 'Class Average (%)',
                    data: subAvgs,
                    backgroundColor: '#3b82f6',
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, max: 100 }
                }
            }
        });
    }
}

async function printActiveReport() {
    if (activeReportTab === 'marksheet') {
        if (!cachedPreviewHTML) return alert("Preview is empty. Select a subject first.");
        openPrintWindow(cachedPreviewHTML);
    } else if (activeReportTab === 'reportcard') {
        if (reportCardMode === 'single') {
            if (!cachedPreviewHTML) return alert("Preview is empty. Select a student first.");
            openPrintWindow(cachedPreviewHTML);
        } else {
            // Batch Mode Full Generation
            const btn = document.querySelector('#panel-reportcard .btn-primary');
            const ogHtml = btn.innerHTML;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating Batch PDF...';
            btn.disabled = true;

            const dept = document.getElementById('filter-reports-department').value;
            const cls = document.getElementById('filter-reports-class').value;
            const sem = document.getElementById('filter-reports-semester').value;

            const { data } = await supabaseClient.rpc('get_bulk_report_cards', {
                p_exam_id: activeReportExamId,
                p_department_name: dept,
                p_class_name: cls,
                p_semester_name: sem
            });
            
            let finalHtml = '';
            if (data) {
                for (let i = 0; i < data.length; i++) {
                    finalHtml += renderStudentReportCardHTML(data[i]);
                    if (i < data.length - 1) finalHtml += '<div class="page-break"></div>';
                }
            }
            
            btn.innerHTML = ogHtml;
            btn.disabled = false;
            
            if (finalHtml) openPrintWindow(finalHtml);
        }
    } else if (activeReportTab === 'consolidated') {
        if (!cachedPreviewHTML) return alert("Preview is empty. Select a student first.");
        openPrintWindow(cachedPreviewHTML);
    }
}

function downloadPDF() {
    printActiveReport();
}

const REPORT_CSS = `
<style>
    .report-header { text-align: center; margin-bottom: 2rem; border-bottom: 2px solid #e2e8f0; padding-bottom: 1.5rem; }
    .report-header h1 { margin: 0; font-size: 24px; color: #0f172a; text-transform: uppercase; letter-spacing: 1px; }
    .report-header h2 { margin: 0.5rem 0 0 0; font-size: 16px; color: #475569; font-weight: 500; }
    .report-header p { margin: 0.2rem 0; font-size: 14px; color: #64748b; }
    
    .meta-box { display: flex; justify-content: space-between; background: #f8fafc; padding: 1rem; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 2rem; align-items: center; }
    .meta-col { display: flex; flex-direction: column; gap: 0.3rem; }
    .meta-item { font-size: 14px; color: #475569; }
    .meta-item b { color: #0f172a; }

    .data-table { width: 100%; border-collapse: collapse; margin-bottom: 2rem; }
    .data-table th, .data-table td { border: 1px solid #cbd5e1; padding: 0.6rem; text-align: center; font-size: 14px; }
    .data-table th { background: #f1f5f9; font-weight: 600; color: #334155; }
    
    .status-pass { color: #16a34a; font-weight: bold; }
    .status-fail { color: #dc2626; font-weight: bold; }
    
    .summary-box { background: #f8fafc; padding: 1.5rem; border-radius: 8px; border: 1px solid #e2e8f0; display: flex; justify-content: space-around; text-align: center; }
    .summary-item h3 { margin: 0; font-size: 12px; color: #64748b; text-transform: uppercase; }
    .summary-item p { margin: 0.5rem 0 0 0; font-size: 24px; font-weight: 700; color: #0f172a; }

    .footer { margin-top: 4rem; display: flex; justify-content: space-between; }
    .sig-line { border-top: 1px solid #94a3b8; width: 200px; text-align: center; padding-top: 0.5rem; font-size: 14px; color: #475569; }

    @media print {
        .page-break { page-break-after: always; }
        body { padding: 0; }
    }
</style>
`;

function openPrintWindow(content) {
    const win = window.open('', '_blank');
    win.document.write(`
        <html>
        <head>
            <title>Print Report</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap');
                body { font-family: 'Outfit', sans-serif; padding: 0; margin: 0; color: #1e293b; }
            </style>
        </head>
        <body onload="setTimeout(() => window.print(), 500);">
            ${content}
        </body>
        </html>
    `);
    win.document.close();
}

function renderSubjectMarksheetHTML(data) {
    let tbody = '';
    let passCount = 0;
    
    // Check toggles
    const showLogo = document.getElementById('report-opt-logo')?.checked ?? true;
    const showAnalytics = document.getElementById('report-opt-analytics')?.checked ?? true;
    const showSigs = document.getElementById('report-opt-signatures')?.checked ?? true;
    
    const students = data.students || [];
    students.forEach((st, idx) => {
        let markStr = '-';
        let statusStr = '-';
        if (st.attendance_status === 'ABSENT') { markStr = 'A'; statusStr = '<span class="status-fail">FAIL</span>'; }
        else if (st.attendance_status === 'MALPRACTICE') { markStr = 'M'; statusStr = '<span class="status-fail">FAIL</span>'; }
        else if (st.attendance_status === 'EXEMPTED') { markStr = 'E'; statusStr = '-'; }
        else if (st.marks_obtained !== null) {
            markStr = st.marks_obtained;
            if (st.is_pass) { statusStr = '<span class="status-pass">PASS</span>'; passCount++; }
            else { statusStr = '<span class="status-fail">FAIL</span>'; }
        }

        tbody += `
            <tr>
                <td>${idx + 1}</td>
                <td style="text-align: left;">${st.student_name}</td>
                <td>${st.roll_no}</td>
                <td style="font-weight: 600;">${markStr}</td>
                <td>${statusStr}</td>
            </tr>
        `;
    });

    const passPercentage = students.length ? ((passCount / students.length) * 100).toFixed(1) : 0;

    let logoHtml = showLogo ? `<div style="text-align:center; margin-bottom: 10px;"><i class="fa-solid fa-building-columns" style="font-size:40px; color:var(--primary);"></i></div>` : '';

    let analyticsHtml = showAnalytics ? `
        <div class="summary-box">
            <div class="summary-item"><h3>Total Students</h3><p>${students.length}</p></div>
            <div class="summary-item"><h3>Total Passed</h3><p style="color:#16a34a;">${passCount}</p></div>
            <div class="summary-item"><h3>Total Failed</h3><p style="color:#dc2626;">${students.length - passCount}</p></div>
            <div class="summary-item"><h3>Pass Percentage</h3><p>${passPercentage}%</p></div>
        </div>
    ` : '';

    let sigsHtml = showSigs ? `
        <div class="footer">
            <div class="sig-line">Subject Teacher</div>
            <div class="sig-line">Head of Department</div>
            <div class="sig-line">Principal</div>
        </div>
    ` : '';

    return REPORT_CSS + `
        ${logoHtml}
        <div class="report-header">
            <h1>${data.institute_name}</h1>
            <h2>Subject Marksheet</h2>
            <p>${data.exam_title}</p>
        </div>

        <div class="meta-box">
            <div class="meta-col">
                <div class="meta-item">Department: <b>${data.department_name}</b></div>
                <div class="meta-item">Class: <b>${data.class_name}</b></div>
                <div class="meta-item">Semester: <b>${data.semester_name}</b></div>
            </div>
            <div class="meta-col">
                <div class="meta-item">Subject: <b style="color:var(--primary);">${data.subject_name}</b></div>
                <div class="meta-item">Max Marks: <b>${data.max_marks}</b></div>
                <div class="meta-item">Passing Marks: <b>${data.passing_marks}</b></div>
            </div>
        </div>

        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 50px;">Sr.No</th>
                    <th style="text-align: left;">Student Name</th>
                    <th>Roll No</th>
                    <th>Obtained</th>
                    <th>Result</th>
                </tr>
            </thead>
            <tbody>
                ${tbody}
            </tbody>
        </table>

        ${analyticsHtml}
        ${sigsHtml}
    `;
}

function renderStudentReportCardHTML(data) {
    let tbody = '';
    let grandMax = 0;
    let grandObtained = 0;
    let hasFailed = false;

    // Check toggles
    const showLogo = document.getElementById('report-opt-rc-logo')?.checked ?? true;
    const showGrace = document.getElementById('report-opt-rc-grace')?.checked ?? true;
    const showSigs = document.getElementById('report-opt-rc-signatures')?.checked ?? true;

    const subjects = data.subjects || [];
    subjects.forEach((sub, idx) => {
        grandMax += sub.max_marks || 0;
        
        let markStr = '-';
        let statusStr = '-';
        if (sub.attendance_status === 'ABSENT') { markStr = 'AB'; statusStr = '<span class="status-fail">FAIL</span>'; hasFailed = true; }
        else if (sub.attendance_status === 'MALPRACTICE') { markStr = 'UFM'; statusStr = '<span class="status-fail">FAIL</span>'; hasFailed = true; }
        else if (sub.attendance_status === 'EXEMPTED') { markStr = 'EX'; statusStr = '-'; }
        else if (sub.marks_obtained !== null) {
            markStr = sub.marks_obtained;
            grandObtained += parseFloat(sub.marks_obtained);
            if (sub.is_pass) { statusStr = '<span class="status-pass">PASS</span>'; }
            else { statusStr = '<span class="status-fail">FAIL</span>'; hasFailed = true; }
        }

        let graceHtml = showGrace ? `<td>-</td>` : '';

        tbody += `
            <tr>
                <td>${idx + 1}</td>
                <td style="text-align: left;">${sub.subject_name}</td>
                <td>${sub.max_marks}</td>
                <td>${sub.passing_marks}</td>
                <td style="font-weight: 600;">${markStr}</td>
                ${graceHtml}
                <td>${statusStr}</td>
            </tr>
        `;
    });

    const percentage = grandMax > 0 ? ((grandObtained / grandMax) * 100).toFixed(2) : 0;
    const finalResult = hasFailed ? '<span class="status-fail">FAIL</span>' : '<span class="status-pass">PASS</span>';

    let logoHtml = showLogo ? `<div style="text-align:center; margin-bottom: 10px;"><i class="fa-solid fa-graduation-cap" style="font-size:40px; color:var(--primary);"></i></div>` : '';
    let graceTh = showGrace ? `<th>Grace Marks</th>` : '';
    
    let sigsHtml = showSigs ? `
        <div class="footer">
            <div class="sig-line">Class Coordinator</div>
            <div class="sig-line">Head of Department</div>
            <div class="sig-line">Principal</div>
        </div>
    ` : '';

    return REPORT_CSS + `
        ${logoHtml}
        <div class="report-header">
            <h1>${data.institute_name}</h1>
            <h2>Academic Report Card</h2>
            <p>${data.exam_title}</p>
        </div>

        <div class="meta-box" style="align-items: center;">
            <div style="display: flex; gap: 1.5rem; align-items: center;">
                <div style="width: 80px; height: 80px; border-radius: 8px; border: 1px solid #cbd5e1; overflow: hidden; background: #fff;">
                    <img src="${data.profile_url || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(data.student_name)+'&background=random'}" style="width:100%; height:100%; object-fit:cover;">
                </div>
                <div class="meta-col">
                    <div style="font-size: 20px; font-weight: 700; color: #0f172a;">${data.student_name}</div>
                    <div class="meta-item">Roll No: <b>${data.roll_no}</b></div>
                </div>
            </div>
            <div class="meta-col" style="text-align: right;">
                <div class="meta-item">Department: <b>${data.department_name}</b></div>
                <div class="meta-item">Class: <b>${data.class_name}</b></div>
                <div class="meta-item">Semester: <b>${data.semester_name}</b></div>
            </div>
        </div>

        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 50px;">Sr.No</th>
                    <th style="text-align: left;">Subject Name</th>
                    <th>Max Marks</th>
                    <th>Passing Marks</th>
                    <th>Marks Obtained</th>
                    ${graceTh}
                    <th>Result</th>
                </tr>
            </thead>
            <tbody>
                ${tbody}
            </tbody>
        </table>

        <div class="summary-box">
            <div class="summary-item"><h3>Total Max Marks</h3><p>${grandMax}</p></div>
            <div class="summary-item"><h3>Total Obtained</h3><p>${grandObtained}</p></div>
            <div class="summary-item"><h3>Percentage</h3><p>${percentage}%</p></div>
            <div class="summary-item"><h3>Final Result</h3><p>${finalResult}</p></div>
        </div>

        ${sigsHtml}
    `;
}

function renderConsolidatedTranscriptHTML(data) {
    let examsHtml = '';
    let grandTotalMax = 0;
    let grandTotalObtained = 0;
    let anyFailed = false;

    const exams = data.exams || [];
    exams.forEach(ex => {
        let tbody = '';
        let exMax = 0;
        let exObtained = 0;
        
        ex.subjects.forEach((sub, idx) => {
            exMax += sub.max_marks || 0;
            let markStr = '-';
            let statusStr = '-';
            if (sub.attendance_status === 'ABSENT') { markStr = 'AB'; statusStr = '<span class="status-fail">FAIL</span>'; anyFailed = true; }
            else if (sub.attendance_status === 'MALPRACTICE') { markStr = 'UFM'; statusStr = '<span class="status-fail">FAIL</span>'; anyFailed = true; }
            else if (sub.attendance_status === 'EXEMPTED') { markStr = 'EX'; statusStr = '-'; }
            else if (sub.marks_obtained !== null) {
                markStr = sub.marks_obtained;
                exObtained += parseFloat(sub.marks_obtained);
                if (sub.is_pass) { statusStr = '<span class="status-pass">PASS</span>'; }
                else { statusStr = '<span class="status-fail">FAIL</span>'; anyFailed = true; }
            }

            tbody += `
                <tr>
                    <td style="text-align: left;">${sub.subject_name}</td>
                    <td>${sub.max_marks}</td>
                    <td>${sub.passing_marks}</td>
                    <td style="font-weight: 600;">${markStr}</td>
                    <td>${statusStr}</td>
                </tr>
            `;
        });

        grandTotalMax += exMax;
        grandTotalObtained += exObtained;

        examsHtml += `
            <h3 style="margin-top: 2rem; color: var(--primary); font-size: 1.2rem; border-bottom: 2px solid #e2e8f0; padding-bottom: 0.5rem;">${ex.exam_title}</h3>
            <table class="data-table">
                <thead>
                    <tr>
                        <th style="text-align: left;">Subject Name</th>
                        <th>Max Marks</th>
                        <th>Passing Marks</th>
                        <th>Marks Obtained</th>
                        <th>Result</th>
                    </tr>
                </thead>
                <tbody>
                    ${tbody}
                    <tr style="background: #f8fafc; font-weight: 600;">
                        <td style="text-align: right;">Exam Total:</td>
                        <td>${exMax}</td>
                        <td>-</td>
                        <td style="color: var(--primary);">${exObtained}</td>
                        <td>-</td>
                    </tr>
                </tbody>
            </table>
        `;
    });

    const percentage = grandTotalMax > 0 ? ((grandTotalObtained / grandTotalMax) * 100).toFixed(2) : 0;
    const finalResult = anyFailed ? '<span class="status-fail">FAIL</span>' : '<span class="status-pass">PASS</span>';

    return REPORT_CSS + `
        <div style="text-align:center; margin-bottom: 10px;"><i class="fa-solid fa-award" style="font-size:40px; color:var(--primary);"></i></div>
        <div class="report-header">
            <h1>${data.institute_name}</h1>
            <h2>Consolidated Semester Transcript</h2>
            <p>${data.semester_name} - ${data.department_name}</p>
        </div>

        <div class="meta-box" style="align-items: center;">
            <div style="display: flex; gap: 1.5rem; align-items: center;">
                <div style="width: 80px; height: 80px; border-radius: 8px; border: 1px solid #cbd5e1; overflow: hidden; background: #fff;">
                    <img src="${data.profile_url || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(data.student_name)+'&background=random'}" style="width:100%; height:100%; object-fit:cover;">
                </div>
                <div class="meta-col">
                    <div style="font-size: 20px; font-weight: 700; color: #0f172a;">${data.student_name}</div>
                    <div class="meta-item">Roll No: <b>${data.roll_no}</b> | Reg No: <b>${data.register_no}</b></div>
                </div>
            </div>
            <div class="meta-col" style="text-align: right;">
                <div class="meta-item">Class: <b>${data.class_name}</b></div>
            </div>
        </div>

        ${examsHtml}

        <div class="summary-box" style="margin-top: 3rem; background: #f0fdf4; border-color: #bbf7d0;">
            <div class="summary-item"><h3 style="color:#166534;">Cumulative Max</h3><p style="color:#15803d;">${grandTotalMax}</p></div>
            <div class="summary-item"><h3 style="color:#166534;">Cumulative Obtained</h3><p style="color:#15803d;">${grandTotalObtained}</p></div>
            <div class="summary-item"><h3 style="color:#166534;">Overall Percentage</h3><p style="color:#15803d;">${percentage}%</p></div>
            <div class="summary-item"><h3 style="color:#166534;">Final Status</h3><p>${finalResult}</p></div>
        </div>

        <div class="footer">
            <div class="sig-line">Class Coordinator</div>
            <div class="sig-line">Head of Department</div>
            <div class="sig-line">Principal</div>
        </div>
    `;
}

async function exportSemesterCSV() {
    const dept = document.getElementById('filter-reports-department').value;
    const cls = document.getElementById('filter-reports-class').value;
    const sem = document.getElementById('filter-reports-semester').value;

    const btn = document.getElementById('btn-export-csv');
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating CSV...';
    btn.disabled = true;

    try {
        const { data, error } = await supabaseClient.rpc('get_bulk_report_cards', {
            p_exam_id: activeReportExamId,
            p_department_name: dept,
            p_class_name: cls,
            p_semester_name: sem
        });

        if (error || !data || data.length === 0) {
            alert("No students found in this semester to export.");
            btn.innerHTML = '<i class="fa-solid fa-file-csv"></i> Download CSV';
            btn.disabled = false;
            return;
        }

        let csvContent = "";
        let headerRow = ["Roll No", "Register No", "Student Name"];
        let subjectHeaders = [];

        for (let i = 0; i < data.length; i++) {
            const stData = data[i];

            if (i === 0) {
                stData.subjects.forEach(sub => {
                    subjectHeaders.push(sub.subject_name);
                });
                headerRow = headerRow.concat(subjectHeaders);
                headerRow.push("Total Max", "Total Obtained", "Percentage", "Result");
                csvContent += headerRow.map(h => `"${h}"`).join(",") + "\n";
            }

            let row = [
                `"${stData.roll_no}"`,
                `"${stData.register_no}"`,
                `"${stData.student_name}"`
            ];

            let grandMax = 0;
            let grandObtained = 0;
            let hasFailed = false;

            stData.subjects.forEach(sub => {
                grandMax += sub.max_marks || 0;
                let markStr = '-';
                if (sub.attendance_status === 'ABSENT') { markStr = 'AB'; hasFailed = true; }
                else if (sub.attendance_status === 'MALPRACTICE') { markStr = 'UFM'; hasFailed = true; }
                else if (sub.attendance_status === 'EXEMPTED') { markStr = 'EX'; }
                else if (sub.marks_obtained !== null) {
                    markStr = sub.marks_obtained;
                    grandObtained += parseFloat(sub.marks_obtained);
                    if (!sub.is_pass) hasFailed = true;
                }
                row.push(`"${markStr}"`);
            });

            const percentage = grandMax > 0 ? ((grandObtained / grandMax) * 100).toFixed(2) : 0;
            const finalResult = hasFailed ? "FAIL" : "PASS";

            row.push(grandMax, grandObtained, `"${percentage}%"`, `"${finalResult}"`);
            csvContent += row.join(",") + "\n";
        }

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `Semester_Result_Export.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

    } catch (e) {
        alert("Error exporting CSV: " + e.message);
    }

    btn.innerHTML = '<i class="fa-solid fa-file-csv"></i> Download CSV';
    btn.disabled = false;
}

// ==========================================
// RANKINGS LOGIC
// ==========================================
async function calculateClassRanks() {
    const examId = document.getElementById('filter-reports-exam').value;
    const clsName = document.getElementById('filter-reports-class').value;
    const semName = document.getElementById('filter-reports-semester').value;
    const deptName = document.getElementById('filter-reports-department').value;
    const instId = document.getElementById('filter-reports-institute').value;

    if(!examId || !clsName || !semName || !deptName || !instId) {
        alert("Please ensure Institute, Exam, Department, Class, and Semester are all selected.");
        return;
    }

    const btn = document.getElementById('btn-calculate-ranks');
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Calculating...';
    btn.disabled = true;

    try {
        const { data: dept } = await supabaseClient.from('departments').select('id').eq('department_name', deptName).eq('institute_id', instId).limit(1).single();
        if(!dept) throw new Error("Department not found");

        const { data: cls } = await supabaseClient.from('classes').select('id').eq('class_name', clsName).eq('department_id', dept.id).limit(1).single();
        if(!cls) throw new Error("Class not found");

        const { data: sem } = await supabaseClient.from('semesters').select('id').eq('semester_name', semName).eq('class_id', cls.id).limit(1).single();
        if(!sem) throw new Error("Semester not found");

        const { error } = await supabaseClient.rpc('calculate_and_save_ranks', {
            p_exam_id: examId,
            p_class_id: cls.id,
            p_semester_id: sem.id
        });

        if (error) throw error;
        
        alert("Ranks generated successfully! The Zero-CPU ranking cache is now locked in.");
        renderToppersListPreview();

    } catch (e) {
        console.error(e);
        alert("Error generating ranks: " + e.message);
    } finally {
        btn.innerHTML = '<i class="fa-solid fa-bolt"></i> Generate Rankings';
        btn.disabled = false;
    }
}

async function renderToppersListPreview() {
    const previewArea = document.getElementById('report-preview-content');
    const examId = document.getElementById('filter-reports-exam').value;
    const clsName = document.getElementById('filter-reports-class').value;
    const semName = document.getElementById('filter-reports-semester').value;
    const deptName = document.getElementById('filter-reports-department').value;
    const instId = document.getElementById('filter-reports-institute').value;

    if(!examId || !clsName || !semName || !deptName || !instId) return;

    previewArea.innerHTML = '<div style="text-align:center; padding: 3rem;"><i class="fa-solid fa-spinner fa-spin" style="font-size: 2rem; color: var(--primary);"></i><br><br>Loading Toppers...</div>';
    
    try {
        const { data: dept } = await supabaseClient.from('departments').select('id').eq('department_name', deptName).eq('institute_id', instId).limit(1).single();
        const { data: cls } = await supabaseClient.from('classes').select('id').eq('class_name', clsName).eq('department_id', dept.id).limit(1).single();
        const { data: sem } = await supabaseClient.from('semesters').select('id').eq('semester_name', semName).eq('class_id', cls.id).limit(1).single();

        const { data: ranks, error } = await supabaseClient.from('student_exam_ranks')
            .select('rank_number, total_marks, percentage, student_enrolments(roll_no, student_admissions(profiles!student_admissions_profile_id_fkey(full_name)))')
            .eq('exam_id', examId)
            .eq('class_id', cls.id)
            .eq('semester_id', sem.id)
            .eq('rank_type', 'OVERALL_EXAM')
            .order('rank_number', { ascending: true })
            .limit(10);

        if (error) throw error;
        
        if (!ranks || ranks.length === 0) {
            previewArea.innerHTML = '<div style="text-align:center; padding: 3rem; color: #64748b;">No rankings found for this exact selection. Please click "Generate Rankings" to calculate them.</div>';
            return;
        }

        let html = `
        <div style="background: white; padding: 2rem; border-radius: 12px; max-width: 800px; margin: 0 auto; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
            <div style="text-align: center; margin-bottom: 2rem;">
                <h2 style="font-family: 'Outfit'; color: #1e293b; margin:0;">Top Performers</h2>
                <p style="color: #64748b; margin: 5px 0 0 0;">${clsName} • ${semName}</p>
            </div>
            <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.9rem;">
                <thead>
                    <tr style="background: #f8fafc; border-bottom: 2px solid #e2e8f0;">
                        <th style="padding: 1rem; font-weight: 600; color: #475569;">Rank</th>
                        <th style="padding: 1rem; font-weight: 600; color: #475569;">Roll No</th>
                        <th style="padding: 1rem; font-weight: 600; color: #475569;">Student Name</th>
                        <th style="padding: 1rem; font-weight: 600; color: #475569;">Total Marks</th>
                        <th style="padding: 1rem; font-weight: 600; color: #475569;">Percentage</th>
                    </tr>
                </thead>
                <tbody>
        `;

        ranks.forEach(r => {
            let rankBadge = r.rank_number;
            if(r.rank_number === 1) rankBadge = '🥇 1st';
            if(r.rank_number === 2) rankBadge = '🥈 2nd';
            if(r.rank_number === 3) rankBadge = '🥉 3rd';

            const fullName = r.student_enrolments?.student_admissions?.profiles?.full_name || 'Unknown';

            html += `
                <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 1rem; font-weight: 700; color: ${r.rank_number <= 3 ? '#d97706' : '#1e293b'}; font-size: 1.1rem;">${rankBadge}</td>
                    <td style="padding: 1rem; color: #475569;">${r.student_enrolments?.roll_no || '-'}</td>
                    <td style="padding: 1rem; font-weight: 600; color: #0f172a;">${fullName}</td>
                    <td style="padding: 1rem; color: #0f172a; font-weight: 600;">${r.total_marks}</td>
                    <td style="padding: 1rem; color: #10b981; font-weight: 700;">${r.percentage}%</td>
                </tr>
            `;
        });

        html += `</tbody></table></div>`;
        previewArea.innerHTML = html;

    } catch (e) {
        console.error(e);
        previewArea.innerHTML = '<div style="text-align:center; padding: 3rem; color: #ef4444;">Error fetching toppers: ' + e.message + '</div>';
    }
}
