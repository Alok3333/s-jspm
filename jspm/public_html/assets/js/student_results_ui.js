async function openResults(e) {
    if (e && e.preventDefault) e.preventDefault();
    window.__overlaySourceTab = 'hub';
    // Hide other views and active states
    document.querySelectorAll('.view-section').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    let resultsView = document.getElementById('view-results');
    if (!resultsView) {
        resultsView = document.createElement('div');
        resultsView.id = 'view-results';
        resultsView.className = 'view-section';
        resultsView.style.minHeight = '100vh';
        resultsView.style.paddingBottom = '5rem';
        document.getElementById('main-views-wrapper').appendChild(resultsView);
    }
    
    resultsView.classList.add('active');
    resultsView.innerHTML = `
        <div style="position: sticky; top: 0; z-index: 10; background: linear-gradient(135deg, #2a1b4a, #422776); border-radius: 0 0 24px 24px; box-shadow: 0 12px 32px rgba(42, 27, 74, 0.2); margin-bottom: 0.5rem; padding: 0.95rem 1.25rem; display: flex; align-items: center; gap: 1rem;">
            <button onclick="closeResults(event)" style="background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.12); width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; color: white; cursor: pointer; transition: all 0.2s; flex-shrink: 0; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); padding: 0;">
                <i data-lucide="arrow-left" style="width: 18px; height: 18px;"></i>
            </button>
            <div style="flex: 1;">
                <div style="font-size: 1.05rem; font-weight: 800; color: white; font-family: var(--font-head); line-height: 1.1;">Results & Marks</div>
                <div style="font-size: 0.6rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: rgba(255,255,255,0.6); font-family: var(--font-head); margin-top: 3px;">Academic Performance</div>
            </div>
        </div>
        <div class="content-area" id="results-content-area" style="padding-top: 0;">
            <div style="text-align: center; padding: 40px; color: var(--text-muted);">
                <i data-lucide="loader-2" style="width: 30px; height: 30px; animation: spin 2s linear infinite; margin-bottom: 10px;"></i>
                <p>Fetching your results...</p>
            </div>
        </div>
    `;
    lucide.createIcons();

    await loadStudentResults();
}

async function loadStudentResults() {
    try {
        const { data, error } = await supabaseClient.rpc('get_student_exam_results');
        if (error) throw error;

        // Fetch ranks for this student
        let userRanks = {};
        if (typeof currentEnrolmentId !== 'undefined' && currentEnrolmentId) {
            const { data: rd, error: rdErr } = await supabaseClient
                .from('student_exam_ranks')
                .select('exam_id, rank_number')
                .eq('student_enrolment_id', currentEnrolmentId)
                .eq('rank_type', 'OVERALL_EXAM');
                
            if (!rdErr && rd) {
                rd.forEach(r => userRanks[r.exam_id] = r.rank_number);
            }
        }

        const container = document.getElementById('results-content-area');
        
        if (!data || data.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 4rem 1rem;">
                    <div style="width: 80px; height: 80px; border-radius: 24px; background: linear-gradient(135deg, #f8fafc, #f1f5f9); border: 1.5px dashed var(--border); display: flex; align-items: center; justify-content: center; margin: 0 auto 1.5rem;">
                        <i data-lucide="inbox" style="width: 36px; height: 36px; color: #cbd5e1;"></i>
                    </div>
                    <h3 style="font-size: 1.1rem; color: var(--text-2); font-weight: 800; font-family: var(--font-head); margin-bottom: 6px;">No Results Yet</h3>
                    <p style="font-size: 0.85rem; color: var(--text-4); max-width: 260px; margin: 0 auto;">Your teachers haven't published any exam marks yet. Check back later!</p>
                </div>
            `;
            lucide.createIcons();
            return;
        }

        // Filter out exams that have no subjects (after the RPC filter)
        const validData = data.filter(exam => exam.subjects && exam.subjects.length > 0);

        if (validData.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 4rem 1rem;">
                    <div style="width: 80px; height: 80px; border-radius: 24px; background: linear-gradient(135deg, #f8fafc, #f1f5f9); border: 1.5px dashed var(--border); display: flex; align-items: center; justify-content: center; margin: 0 auto 1.5rem;">
                        <i data-lucide="inbox" style="width: 36px; height: 36px; color: #cbd5e1;"></i>
                    </div>
                    <h3 style="font-size: 1.1rem; color: var(--text-2); font-weight: 800; font-family: var(--font-head); margin-bottom: 6px;">No Results Yet</h3>
                    <p style="font-size: 0.85rem; color: var(--text-4); max-width: 260px; margin: 0 auto;">No exams found for your assigned subjects. Check back later!</p>
                </div>
            `;
            lucide.createIcons();
            return;
        }

        // Build exam tabs
        let tabsHtml = `<div style="display: flex; gap: 8px; overflow-x: auto; padding: 0 0.25rem 12px; margin-bottom: 0; scrollbar-width: none; -webkit-overflow-scrolling: touch;" id="exam-tabs-container">`;
        let contentHtml = `<div id="exam-contents-container">`;
        
        validData.forEach((exam, index) => {
            const isFirst = index === 0;
            
            // Tab pill
            tabsHtml += `
                <button onclick="switchExamTab('${exam.exam_id}')" id="tab-${exam.exam_id}" 
                    style="white-space: nowrap; padding: 8px 18px; border-radius: 12px; font-size: 0.78rem; font-weight: 700; cursor: pointer; transition: all 0.25s ease; font-family: var(--font-head); letter-spacing: 0.02em; flex-shrink: 0;
                           ${isFirst 
                               ? 'background: linear-gradient(135deg, #4f46e5, #7c3aed); color: white; border: none; box-shadow: 0 4px 14px rgba(99, 102, 241, 0.35);' 
                               : 'background: var(--surface); color: var(--text-3); border: 1.5px solid var(--border); box-shadow: 0 2px 6px rgba(0,0,0,0.03);'}">
                    ${exam.title}
                </button>
            `;

            // Calculate exam stats
            let totalMax = 0, totalObtained = 0, passCount = 0, failCount = 0;
            let hasPublishedMarks = false;
            let bestSubject = null, worstSubject = null;
            let bestPct = -1, worstPct = 101;

            exam.subjects.forEach(sub => {
                const hasMarks = sub.marks_obtained !== null && sub.marks_obtained !== undefined;
                if (hasMarks) {
                    hasPublishedMarks = true;
                    const obtained = sub.marks_obtained || 0;
                    const max = sub.max_marks || 0;
                    totalMax += max;
                    totalObtained += obtained;
                    const isPass = obtained >= (sub.passing_marks || 0);
                    if (isPass) passCount++; else failCount++;
                    
                    const pct = max > 0 ? (obtained / max) * 100 : 0;
                    if (pct > bestPct) { bestPct = pct; bestSubject = sub.subject_name; }
                    if (pct < worstPct) { worstPct = pct; worstSubject = sub.subject_name; }
                }
            });

            const overallPct = (hasPublishedMarks && totalMax) ? ((totalObtained / totalMax) * 100) : 0;
            const overallPctStr = overallPct.toFixed(1);
            const isOverallPass = failCount === 0 && hasPublishedMarks;
            const totalSubjects = exam.subjects.length;
            const publishedCount = passCount + failCount;
            const pendingCount = totalSubjects - publishedCount;

            // Rank info
            const rankNum = userRanks[exam.exam_id];
            let rankSuffix = 'th';
            if (rankNum) {
                if (rankNum % 10 === 1 && rankNum % 100 !== 11) rankSuffix = 'st';
                else if (rankNum % 10 === 2 && rankNum % 100 !== 12) rankSuffix = 'nd';
                else if (rankNum % 10 === 3 && rankNum % 100 !== 13) rankSuffix = 'rd';
            }

            // SVG ring calculations
            const ringRadius = 38;
            const ringCircum = 2 * Math.PI * ringRadius;
            const ringOffset = hasPublishedMarks ? ringCircum - (overallPct / 100) * ringCircum : ringCircum;

            // Color scheme based on performance
            let insGrad, ringColor, statusText, statusIcon;
            if (!hasPublishedMarks) {
                insGrad = 'linear-gradient(135deg, #334155, #475569)';
                ringColor = 'rgba(255,255,255,0.3)';
                statusText = 'Awaiting Results';
                statusIcon = 'clock';
            } else if (failCount > 0) {
                insGrad = 'linear-gradient(135deg, #450a0a, #7f1d1d)';
                ringColor = '#ef4444';
                statusText = 'Needs Improvement';
                statusIcon = 'alert-triangle';
            } else if (overallPct >= 75) {
                insGrad = 'linear-gradient(135deg, #064e3b, #047857)';
                ringColor = '#34d399';
                statusText = overallPct >= 90 ? 'Outstanding!' : 'Excellent!';
                statusIcon = 'trophy';
            } else {
                insGrad = 'linear-gradient(135deg, #2e1d52, #4a2d85)';
                ringColor = '#f59e0b';
                statusText = 'Good Standing';
                statusIcon = 'check-circle';
            }

            // --- INSIGHTS HERO CARD ---
            let insightsHtml = `
                <div style="margin-bottom: 1rem; background: ${insGrad}; border-radius: 20px; padding: 1.25rem; box-shadow: 0 14px 28px rgba(0,0,0,0.15); position: relative; overflow: hidden;">
                    <!-- Background decorative elements -->
                    <div style="position: absolute; top: -40px; right: -40px; width: 150px; height: 150px; background: rgba(255,255,255,0.04); border-radius: 50%;"></div>
                    <div style="position: absolute; bottom: -30px; left: -30px; width: 100px; height: 100px; background: rgba(255,255,255,0.03); border-radius: 50%;"></div>
                    
                    <div style="position: relative; z-index: 1;">
                        <!-- Top Row: Title + Status -->
                        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem;">
                            <div style="display: flex; align-items: center; gap: 8px;">
                                <h2 style="font-size: 1rem; font-weight: 800; color: white; font-family: var(--font-head); margin: 0;">Performance</h2>
                                <span style="background: rgba(255,255,255,0.15); color: white; padding: 3px 8px; border-radius: 8px; font-size: 0.55rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em;">${exam.title}</span>
                            </div>
                            ${rankNum ? `
                                <div style="background: rgba(245,158,11,0.2); border: 1px solid rgba(245,158,11,0.4); padding: 4px 10px; border-radius: 10px; display: flex; align-items: center; gap: 4px;">
                                    <span style="font-size: 0.65rem;">🏆</span>
                                    <span style="color: #fcd34d; font-size: 0.7rem; font-weight: 800; font-family: var(--font-head);">#${rankNum}<sup style="font-size: 0.5rem;">${rankSuffix}</sup></span>
                                </div>
                            ` : ''}
                        </div>
                        
                        <!-- Middle Row: Ring + Stats -->
                        <div style="display: flex; align-items: center; gap: 1.25rem;">
                            <!-- Score Ring -->
                            <div style="position: relative; width: 90px; height: 90px; flex-shrink: 0;">
                                <svg width="90" height="90" viewBox="0 0 90 90" style="transform: rotate(-90deg);">
                                    <circle cx="45" cy="45" r="${ringRadius}" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="7" />
                                    <circle cx="45" cy="45" r="${ringRadius}" fill="none" stroke="${ringColor}" stroke-width="7" stroke-linecap="round"
                                            style="stroke-dasharray:${ringCircum};stroke-dashoffset:${ringCircum};transition:stroke-dashoffset 1.5s cubic-bezier(0.22,1,0.36,1) 0.3s;"
                                            class="score-ring" data-target="${ringOffset}" />
                                </svg>
                                <div style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;">
                                    <span style="font-size: ${hasPublishedMarks ? '1.3rem' : '0.85rem'}; font-weight: 900; color: white; font-family: var(--font-head); line-height: 1;">${hasPublishedMarks ? overallPctStr : 'TBA'}</span>
                                    ${hasPublishedMarks ? '<span style="font-size: 0.55rem; color: rgba(255,255,255,0.7); font-weight: 700;">%</span>' : ''}
                                </div>
                            </div>
                            
                            <!-- Stats Grid -->
                            <div style="flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                                <div style="background: rgba(255,255,255,0.08); border-radius: 12px; padding: 8px 10px; text-align: center;">
                                    <div style="font-size: 1.1rem; font-weight: 900; color: white; font-family: var(--font-head); line-height: 1;">${hasPublishedMarks ? totalObtained : '--'}</div>
                                    <div style="font-size: 0.55rem; font-weight: 700; color: rgba(255,255,255,0.5); text-transform: uppercase; letter-spacing: 0.05em; margin-top: 2px;">Obtained</div>
                                </div>
                                <div style="background: rgba(255,255,255,0.08); border-radius: 12px; padding: 8px 10px; text-align: center;">
                                    <div style="font-size: 1.1rem; font-weight: 900; color: white; font-family: var(--font-head); line-height: 1;">${hasPublishedMarks ? totalMax : '--'}</div>
                                    <div style="font-size: 0.55rem; font-weight: 700; color: rgba(255,255,255,0.5); text-transform: uppercase; letter-spacing: 0.05em; margin-top: 2px;">Total</div>
                                </div>
                                <div style="background: rgba(16,185,129,0.15); border-radius: 12px; padding: 8px 10px; text-align: center;">
                                    <div style="font-size: 1.1rem; font-weight: 900; color: #34d399; font-family: var(--font-head); line-height: 1;">${passCount}</div>
                                    <div style="font-size: 0.55rem; font-weight: 700; color: rgba(255,255,255,0.5); text-transform: uppercase; letter-spacing: 0.05em; margin-top: 2px;">Passed</div>
                                </div>
                                <div style="background: ${failCount > 0 ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.08)'}; border-radius: 12px; padding: 8px 10px; text-align: center;">
                                    <div style="font-size: 1.1rem; font-weight: 900; color: ${failCount > 0 ? '#f87171' : 'rgba(255,255,255,0.4)'}; font-family: var(--font-head); line-height: 1;">${failCount}</div>
                                    <div style="font-size: 0.55rem; font-weight: 700; color: rgba(255,255,255,0.5); text-transform: uppercase; letter-spacing: 0.05em; margin-top: 2px;">Failed</div>
                                </div>
                            </div>
                        </div>

                        <!-- Bottom Row: Status + Best/Worst -->
                        <div style="margin-top: 0.85rem; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;">
                            <div style="display: flex; align-items: center; gap: 6px;">
                                <i data-lucide="${statusIcon}" style="width: 14px; height: 14px; color: ${ringColor};"></i>
                                <span style="font-size: 0.75rem; font-weight: 700; color: ${ringColor};">${statusText}</span>
                            </div>
                            ${hasPublishedMarks && bestSubject ? `
                                <div style="display: flex; align-items: center; gap: 8px;">
                                    ${bestSubject ? `<span style="font-size: 0.6rem; font-weight: 700; color: rgba(255,255,255,0.5);">Best: <span style="color: #34d399;">${bestSubject}</span></span>` : ''}
                                </div>
                            ` : ''}
                        </div>
                        ${pendingCount > 0 ? `
                            <div style="margin-top: 8px; background: rgba(245,158,11,0.12); border: 1px solid rgba(245,158,11,0.25); border-radius: 10px; padding: 6px 10px; display: flex; align-items: center; gap: 6px;">
                                <i data-lucide="clock" style="width: 12px; height: 12px; color: #fcd34d;"></i>
                                <span style="font-size: 0.7rem; font-weight: 700; color: #fcd34d;">${pendingCount} subject${pendingCount > 1 ? 's' : ''} awaiting results</span>
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;

            // --- SUBJECT CARDS ---
            let subjectsHtml = '';
            const subjectGradients = [
                ['#4f46e5', '#7c3aed'], ['#0891b2', '#06b6d4'], ['#059669', '#10b981'],
                ['#d97706', '#f59e0b'], ['#dc2626', '#ef4444'], ['#7c3aed', '#a855f7'],
                ['#2563eb', '#3b82f6'], ['#0d9488', '#14b8a6'], ['#c026d3', '#d946ef'],
                ['#ea580c', '#f97316'], ['#4338ca', '#6366f1'], ['#15803d', '#22c55e']
            ];

            exam.subjects.forEach((sub, idx) => {
                const hasMarks = sub.marks_obtained !== null && sub.marks_obtained !== undefined;
                const colors = subjectGradients[idx % subjectGradients.length];
                
                if (hasMarks) {
                    const obtained = sub.marks_obtained || 0;
                    const max = sub.max_marks || 0;
                    const passing = sub.passing_marks || 0;
                    const isPass = obtained >= passing;
                    const subPct = max > 0 ? ((obtained / max) * 100).toFixed(1) : 0;
                    
                    subjectsHtml += `
                        <div style="background: var(--surface); border-radius: 16px; padding: 1rem 1.1rem; margin-bottom: 10px; border: 1px solid var(--border); box-shadow: 0 2px 8px rgba(0,0,0,0.03); transition: all 0.2s;">
                            <div style="display: flex; align-items: flex-start; gap: 12px; margin-bottom: 10px;">
                                <!-- Subject icon -->
                                <div style="width: 42px; height: 42px; border-radius: 13px; background: linear-gradient(135deg, ${colors[0]}, ${colors[1]}); display: flex; align-items: center; justify-content: center; flex-shrink: 0; box-shadow: 0 4px 10px ${colors[0]}30;">
                                    <span style="font-size: 1rem; font-weight: 900; color: white; font-family: var(--font-head);">${sub.subject_name.charAt(0)}</span>
                                </div>
                                
                                <div style="flex: 1; min-width: 0;">
                                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                                        <div style="min-width: 0; flex: 1;">
                                            <div style="font-size: 0.9rem; font-weight: 800; color: var(--text-1); font-family: var(--font-head); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${sub.subject_name}</div>
                                            <div style="font-size: 0.65rem; font-weight: 700; color: var(--text-4); letter-spacing: 0.04em; text-transform: uppercase; margin-top: 1px;">${sub.subject_code}${sub.exam_mode ? ' • ' + sub.exam_mode : ''}</div>
                                        </div>
                                        <div style="text-align: right; flex-shrink: 0; margin-left: 8px;">
                                            <div style="font-size: 1.2rem; font-weight: 900; font-family: var(--font-head); color: ${isPass ? '#10b981' : '#ef4444'}; line-height: 1;">
                                                ${obtained}<span style="font-size: 0.75rem; color: var(--text-4); font-weight: 700;">/${max}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            <!-- Progress bar -->
                            <div style="width: 100%; height: 6px; background: var(--surface-3); border-radius: 3px; overflow: hidden; margin-bottom: 8px;">
                                <div style="width: ${subPct}%; height: 100%; background: linear-gradient(90deg, ${isPass ? '#34d399, #10b981' : '#f87171, #ef4444'}); border-radius: 3px; transition: width 1s cubic-bezier(0.4, 0, 0.2, 1);"></div>
                            </div>
                            
                            <!-- Bottom row -->
                            <div style="display: flex; align-items: center; justify-content: space-between;">
                                <div style="display: flex; align-items: center; gap: 6px;">
                                    <span style="font-size: 0.65rem; font-weight: 800; color: ${isPass ? '#10b981' : '#ef4444'}; background: ${isPass ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)'}; padding: 3px 8px; border-radius: 6px; letter-spacing: 0.05em;">${isPass ? '✓ PASS' : '✗ FAIL'}</span>
                                    ${sub.grace_marks > 0 ? `<span style="font-size: 0.65rem; font-weight: 700; color: #f59e0b; background: rgba(245,158,11,0.1); padding: 3px 6px; border-radius: 6px;">+${sub.grace_marks} Grace</span>` : ''}
                                </div>
                                <span style="font-size: 0.7rem; font-weight: 800; color: var(--text-3); font-family: var(--font-head);">${subPct}%</span>
                            </div>
                        </div>
                    `;
                } else {
                    // Scheduled but not published
                    const formattedDate = sub.exam_date ? new Date(sub.exam_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'TBA';
                    let formattedTime = '';
                    if (sub.start_time) {
                        let [h, m] = sub.start_time.split(':');
                        let hour = parseInt(h);
                        let ampm = hour >= 12 ? 'PM' : 'AM';
                        hour = hour % 12 || 12;
                        formattedTime = `${String(hour).padStart(2, '0')}:${m} ${ampm}`;
                        if (sub.end_time) {
                            let [eh, em] = sub.end_time.split(':');
                            let ehour = parseInt(eh);
                            let eampm = ehour >= 12 ? 'PM' : 'AM';
                            ehour = ehour % 12 || 12;
                            formattedTime += ` - ${String(ehour).padStart(2, '0')}:${em} ${eampm}`;
                        }
                    }

                    subjectsHtml += `
                        <div style="background: var(--surface); border-radius: 16px; padding: 1rem 1.1rem; margin-bottom: 10px; border: 1.5px dashed var(--border); opacity: 0.85;">
                            <div style="display: flex; align-items: center; gap: 12px;">
                                <div style="width: 42px; height: 42px; border-radius: 13px; background: linear-gradient(135deg, #94a3b8, #cbd5e1); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                                    <span style="font-size: 1rem; font-weight: 900; color: white; font-family: var(--font-head);">${sub.subject_name.charAt(0)}</span>
                                </div>
                                <div style="flex: 1; min-width: 0;">
                                    <div style="font-size: 0.9rem; font-weight: 800; color: var(--text-2); font-family: var(--font-head); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${sub.subject_name}</div>
                                    <div style="font-size: 0.65rem; font-weight: 700; color: var(--text-4); letter-spacing: 0.04em; text-transform: uppercase; margin-top: 1px;">${sub.subject_code}${sub.exam_mode ? ' • ' + sub.exam_mode : ''}</div>
                                </div>
                                <div style="text-align: right; flex-shrink: 0;">
                                    <div style="font-size: 0.65rem; font-weight: 800; color: #f59e0b; background: #fffbeb; padding: 4px 10px; border-radius: 8px; letter-spacing: 0.05em;">PENDING</div>
                                    <div style="font-size: 0.65rem; font-weight: 700; color: var(--text-4); margin-top: 4px;">${formattedDate}</div>
                                    ${formattedTime ? `<div style="font-size: 0.6rem; font-weight: 600; color: var(--text-4);">${formattedTime}</div>` : ''}
                                </div>
                            </div>
                        </div>
                    `;
                }
            });

            // Assemble content for this exam
            contentHtml += `
                <div id="content-${exam.exam_id}" class="exam-content-view" style="${isFirst ? 'display: block;' : 'display: none;'} animation: fadeUpIn 0.4s ease-out;">
                    ${insightsHtml}
                    
                    <div style="font-size: 0.65rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; color: var(--text-4); font-family: var(--font-head); margin-bottom: 0.75rem; padding-left: 4px;">Subject Breakdown</div>
                    ${subjectsHtml}
                </div>
            `;
        });

        tabsHtml += `</div>`;
        contentHtml += `</div>`;
        
        container.innerHTML = tabsHtml + contentHtml;
        lucide.createIcons();
        
        // Trigger ring animations
        triggerRingAnimations();

    } catch (err) {
        console.error('Error loading results:', err);
        document.getElementById('results-content-area').innerHTML = `
            <div style="padding: 20px; background: rgba(239,68,68,0.08); border: 1px solid rgba(239,68,68,0.2); border-radius: 16px; text-align: center;">
                <i data-lucide="alert-circle" style="width: 24px; height: 24px; color: #ef4444; margin-bottom: 8px;"></i>
                <div style="font-size: 0.9rem; font-weight: 700; color: #ef4444;">Failed to load results</div>
                <div style="font-size: 0.8rem; color: var(--text-4); margin-top: 4px;">Please check your connection and try again.</div>
            </div>
        `;
        lucide.createIcons();
    }
}

// Global Tab Switcher Function
window.switchExamTab = function(examId) {
    // Reset all tabs styling
    document.querySelectorAll('[id^="tab-"]').forEach(tab => {
        tab.style.background = 'var(--surface)';
        tab.style.color = 'var(--text-3)';
        tab.style.border = '1.5px solid var(--border)';
        tab.style.boxShadow = '0 2px 6px rgba(0,0,0,0.03)';
    });
    
    // Set active tab styling
    const activeTab = document.getElementById(`tab-${examId}`);
    if (activeTab) {
        activeTab.style.background = 'linear-gradient(135deg, #4f46e5, #7c3aed)';
        activeTab.style.color = 'white';
        activeTab.style.border = 'none';
        activeTab.style.boxShadow = '0 4px 14px rgba(99, 102, 241, 0.35)';
    }

    // Hide all contents
    document.querySelectorAll('.exam-content-view').forEach(content => {
        content.style.display = 'none';
    });

    // Show active content
    const activeContent = document.getElementById(`content-${examId}`);
    if (activeContent) {
        activeContent.style.display = 'block';
    }
    
    // Re-trigger animation
    triggerRingAnimations();
};

function triggerRingAnimations() {
    setTimeout(() => {
        document.querySelectorAll('.exam-content-view[style*="display: block"] .score-ring').forEach(ring => {
            const target = ring.getAttribute('data-target');
            // Reset to full circle
            ring.style.strokeDashoffset = ring.getAttribute('stroke-dasharray') || ring.style.strokeDasharray.split(',')[0];
            // Force reflow
            ring.getBoundingClientRect();
            // Animate to target
            ring.style.strokeDashoffset = target;
        });
    }, 50);
}

function closeResults(e) {
    if (e) {
        if (e.preventDefault) e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
    }
    const resultsView = document.getElementById('view-results');
    if (resultsView) resultsView.classList.remove('active');
    if (typeof window.switchTab === 'function') {
        window.switchTab(window.__overlaySourceTab || 'hub');
    }
    if (typeof window.guardAgainstGhostClick === 'function') {
        window.guardAgainstGhostClick();
    }
}

window.openResults = openResults;
window.closeResults = closeResults;

