/**
 * OneCollege 360 ERP - Student Resume Builder Module
 * Interactive ATS-Friendly Resume Studio, Auto-Populate from ERP, Multi-Template Switcher & A4 PDF Generator
 */

(function () {
    // Master State
    window.resumeState = {
        id: null,
        resume_title: 'My Master Resume',
        target_role: '',
        template_id: 'modern_slate',
        
        // Personal & Contact
        full_name: '',
        email: '',
        phone: '',
        alternate_phone: '',
        city: '',
        state: '',
        pincode: '',
        linkedin_url: '',
        github_url: '',
        portfolio_url: '',
        leetcode_url: '',
        hackerrank_url: '',
        career_objective: '',

        // 10th (SSC)
        ssc_school_name: '',
        ssc_board: '',
        ssc_passing_year: '',
        ssc_percentage: '',

        // 12th (HSC)
        is_12th_completed: true,
        hsc_college_name: '',
        hsc_board: '',
        hsc_stream: 'Science',
        hsc_passing_year: '',
        hsc_percentage: '',

        // Diploma
        has_diploma: false,
        diploma_college_name: '',
        diploma_board: '',
        diploma_branch: '',
        diploma_passing_year: '',
        diploma_percentage: '',

        // Degree
        degree_title: 'B.Tech',
        degree_branch: '',
        degree_college_name: '',
        degree_university: '',
        degree_admission_year: '',
        degree_passing_year: '',
        degree_current_sem: '',
        degree_cgpa: '',
        degree_percentage: '',
        active_backlogs: 0,

        // Skills Arrays
        technical_skills: [],
        frameworks_libraries: [],
        database_skills: [],
        tools_technologies: [],
        soft_skills: [],
        languages_known: [],

        // Dynamic Lists
        experience: [],
        projects: [],
        certifications: [],
        publications: [],
        achievements: [],
        extracurricular: []
    };

    let activeSubTab = 'personal'; // 'personal' | 'education' | 'skills' | 'experience' | 'projects' | 'certificates'
    let isSaving = false;

    // Popular skill recommendations for 1-tap addition
    const POPULAR_SKILLS = {
        technical_skills: ['Java', 'Python', 'C++', 'JavaScript', 'TypeScript', 'SQL', 'HTML5', 'CSS3', 'Data Structures', 'OOP'],
        frameworks_libraries: ['React.js', 'Node.js', 'Express.js', 'Spring Boot', 'Next.js', 'Tailwind CSS', 'Bootstrap', 'Django'],
        database_skills: ['PostgreSQL', 'MySQL', 'MongoDB', 'Firebase', 'Redis', 'SQLite'],
        tools_technologies: ['Git', 'GitHub', 'Docker', 'Postman', 'VS Code', 'Linux', 'AWS', 'Vercel', 'Jira'],
        soft_skills: ['Problem Solving', 'Team Collaboration', 'Communication', 'Critical Thinking', 'Adaptability', 'Time Management'],
        languages_known: ['English', 'Hindi', 'Marathi']
    };

    /**
     * Main entry point called when Resume Builder tab is selected in careerOverlay
     */
    window.loadResumeBuilder = async function (container) {
        if (!container) return;

        container.innerHTML = `
            <div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 3rem 1rem;">
                <i data-lucide="loader-2" style="width: 36px; height: 36px; color: var(--brand, #4318ff); animation: spin 1.5s linear infinite;"></i>
                <div style="margin-top: 1rem; font-weight: 700; color: #475569; font-size: 0.95rem;">Preparing Resume Studio...</div>
                <div style="font-size: 0.8rem; color: #94a3b8; margin-top: 4px;">Syncing your academic profile from database</div>
            </div>
        `;
        if (typeof lucide !== 'undefined') lucide.createIcons();

        try {
            await initResumeData();
            renderResumeStudio(container);
        } catch (err) {
            console.error('Failed to initialize resume builder:', err);
            container.innerHTML = `
                <div style="text-align: center; padding: 2.5rem 1rem;">
                    <div style="color: #ef4444; font-size: 2.5rem; margin-bottom: 0.5rem;"><i class="fa-solid fa-triangle-exclamation"></i></div>
                    <h3 style="font-size: 1.2rem; font-weight: 800; color: #1e293b;">Could Not Load Resume Studio</h3>
                    <p style="font-size: 0.85rem; color: #64748b; margin: 0.5rem 0 1.5rem 0;">${err.message || 'Please check your connection and try again.'}</p>
                    <button onclick="loadResumeBuilder(document.getElementById('career-content-area'))" style="background: #4318ff; color: white; border: none; padding: 8px 18px; border-radius: 10px; font-weight: 700; cursor: pointer;">Retry</button>
                </div>
            `;
        }
    };

    /**
     * Fetch existing resume from Supabase or auto-populate from profile
     */
    async function initResumeData() {
        const profileId = window.globalProfileId || (typeof globalProfileId !== 'undefined' ? globalProfileId : null);
        if (!profileId) {
            // Try fetching auth user profile
            const { data: { user } } = await supabaseClient.auth.getUser();
            if (user) {
                const { data: prof } = await supabaseClient.from('profiles').select('id').eq('auth_user_id', user.id).single();
                if (prof) window.globalProfileId = prof.id;
            }
        }

        const activeProfileId = window.globalProfileId;
        if (!activeProfileId) return;

        // 1. Try to load existing resume from DB
        const { data: existingResume, error: resumeErr } = await supabaseClient
            .from('student_resumes')
            .select('*')
            .eq('student_profile_id', activeProfileId)
            .is('deleted_at', null)
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (existingResume) {
            // Populate state with saved data
            Object.keys(existingResume).forEach(key => {
                if (existingResume[key] !== null && existingResume[key] !== undefined) {
                    window.resumeState[key] = existingResume[key];
                }
            });
            return;
        }

        // 2. First-time creation: Auto-fill from Profile & Enrolment records!
        const { data: profile } = await supabaseClient
            .from('profiles')
            .select('full_name, email, phone, place_of_birth')
            .eq('id', activeProfileId)
            .single();

        if (profile) {
            window.resumeState.full_name = profile.full_name || '';
            window.resumeState.email = profile.email || '';
            window.resumeState.phone = profile.phone || '';
            window.resumeState.city = profile.place_of_birth || '';
        }

        // Fetch academic info (Institute, Department, Class, Semester)
        try {
            const { data: enrols } = await supabaseClient
                .from('student_enrolments')
                .select(`
                    institute_id,
                    student_admissions!inner(profile_id),
                    institutes(institute_name, affiliated_university),
                    departments(department_name),
                    classes(class_name),
                    semesters(semester_name)
                `)
                .eq('student_admissions.profile_id', activeProfileId)
                .is('deleted_at', null)
                .limit(1);

            if (enrols && enrols.length > 0) {
                const e = enrols[0];
                window.resumeState.institute_id = e.institute_id;
                window.resumeState.degree_college_name = e.institutes?.institute_name || '';
                window.resumeState.degree_university = e.institutes?.affiliated_university || '';
                window.resumeState.degree_branch = e.departments?.department_name || '';
                
                // Extract current semester number if present
                const semStr = e.semesters?.semester_name || '';
                const matchSem = semStr.match(/\d+/);
                if (matchSem) window.resumeState.degree_current_sem = parseInt(matchSem[0], 10);
            }
        } catch (enrolErr) {
            console.warn('Could not auto-fetch enrolment details for resume:', enrolErr);
        }

        // Fetch latest CGPA / exam results if present
        try {
            const { data: results } = await supabaseClient
                .from('exam_final_results')
                .select('cgpa, percentage, backlogs_count')
                .eq('student_enrolment_id', window.currentEnrolmentId)
                .order('created_at', { ascending: false })
                .limit(1);

            if (results && results.length > 0) {
                if (results[0].cgpa) window.resumeState.degree_cgpa = results[0].cgpa;
                if (results[0].percentage) window.resumeState.degree_percentage = results[0].percentage;
                if (results[0].backlogs_count !== undefined) window.resumeState.active_backlogs = results[0].backlogs_count;
            }
        } catch(e) {}
    }

    /**
     * Render the Resume Studio Dashboard inside the container
     */
    function renderResumeStudio(container) {
        container.innerHTML = `
            <!-- Top Controls Header Card -->
            <div style="background: white; border-radius: 18px; padding: 1.1rem 1.25rem; box-shadow: 0 4px 20px -2px rgba(0,0,0,0.05); border: 1px solid #e2e8f0; margin-bottom: 1.1rem;">
                <!-- Row 1: Title, Status Badge, Template Picker -->
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; flex-wrap: wrap;">
                    <div style="display: flex; align-items: center; gap: 10px; min-width: 0;">
                        <div style="width: 38px; height: 38px; border-radius: 12px; background: linear-gradient(135deg, #4318ff, #7551ff); display: flex; align-items: center; justify-content: center; color: white; flex-shrink: 0; box-shadow: 0 4px 12px rgba(67, 24, 255, 0.25);">
                            <i data-lucide="sparkles" style="width: 18px; height: 18px;"></i>
                        </div>
                        <div style="min-width: 0;">
                            <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                <span style="font-size: 1.05rem; font-weight: 800; font-family: var(--font-head); color: #0f172a; white-space: nowrap;">Resume Studio</span>
                                <span id="resume-sync-badge" style="background: #ecfdf5; color: #059669; font-size: 0.65rem; font-weight: 700; padding: 2px 7px; border-radius: 6px; border: 1px solid #a7f3d0; white-space: nowrap;">
                                    ${window.resumeState.id ? '● Synced' : '● New Draft'}
                                </span>
                            </div>
                            <div style="font-size: 0.7rem; color: #64748b; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">ATS-Ready • 1-Click PDF Generation</div>
                        </div>
                    </div>

                    <!-- Theme Pill Selector -->
                    <div style="display: inline-flex; align-items: center; gap: 6px; background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 12px; padding: 2px 8px; box-shadow: 0 1px 2px rgba(0,0,0,0.02);">
                        <i data-lucide="palette" style="width: 14px; height: 14px; color: #6366f1; flex-shrink: 0;"></i>
                        <select id="resume-template-select" onchange="changeResumeTemplate(this.value)" style="border: none; background: transparent; font-size: 0.75rem; font-weight: 700; color: #1e293b; outline: none; padding: 6px 4px; cursor: pointer; font-family: inherit;">
                            <option value="modern_slate" ${window.resumeState.template_id === 'modern_slate' ? 'selected' : ''}>Modern Indigo</option>
                            <option value="tech_minimal" ${window.resumeState.template_id === 'tech_minimal' ? 'selected' : ''}>Minimal Tech (ATS)</option>
                            <option value="classic_academic" ${window.resumeState.template_id === 'classic_academic' ? 'selected' : ''}>Classic Formal</option>
                        </select>
                    </div>
                </div>

                <!-- Row 2: 3 Responsive Action Buttons (CSS Grid - mathematically cannot overflow) -->
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; width: 100%;">
                    <!-- Preview Button -->
                    <button type="button" onclick="openResumePreviewModal()" style="background: #f8fafc; color: #334155; border: 1.5px solid #e2e8f0; padding: 9px 8px; border-radius: 12px; font-weight: 700; font-size: 0.78rem; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; transition: all 0.2s; box-shadow: 0 1px 2px rgba(0,0,0,0.03);" onmouseover="this.style.background='#f1f5f9'" onmouseout="this.style.background='#f8fafc'">
                        <i data-lucide="eye" style="width: 15px; height: 15px; color: #64748b;"></i>
                        <span>Preview</span>
                    </button>

                    <!-- Save Cloud Button -->
                    <button type="button" id="resume-save-btn" onclick="saveResumeToDatabase()" style="background: linear-gradient(135deg, #4318ff, #6366f1); color: white; border: none; padding: 9px 8px; border-radius: 12px; font-weight: 700; font-size: 0.78rem; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; box-shadow: 0 4px 12px rgba(67, 24, 255, 0.25); transition: all 0.2s;" onmouseover="this.style.opacity='0.95'" onmouseout="this.style.opacity='1'">
                        <i data-lucide="cloud-upload" style="width: 15px; height: 15px;"></i>
                        <span>Save</span>
                    </button>

                    <!-- Download PDF Button -->
                    <button type="button" onclick="downloadResumePDF()" style="background: #0f172a; color: white; border: none; padding: 9px 8px; border-radius: 12px; font-weight: 700; font-size: 0.78rem; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; box-shadow: 0 4px 12px rgba(15, 23, 42, 0.2); transition: all 0.2s;" onmouseover="this.style.background='#1e293b'" onmouseout="this.style.background='#0f172a'">
                        <i data-lucide="download" style="width: 15px; height: 15px;"></i>
                        <span>PDF</span>
                    </button>
                </div>
            </div>

            <!-- Segmented Sub-Navigation Pills -->
            <div style="display: flex; gap: 8px; overflow-x: auto; padding-bottom: 8px; margin-bottom: 1.1rem; scrollbar-width: none; -ms-overflow-style: none;">
                ${renderSubNavPill('personal', 'Personal & Links', 'user')}
                ${renderSubNavPill('education', 'Education', 'graduation-cap')}
                ${renderSubNavPill('skills', 'Skills', 'code-2')}
                ${renderSubNavPill('experience', 'Internships', 'briefcase')}
                ${renderSubNavPill('projects', 'Projects', 'folder-git-2')}
                ${renderSubNavPill('certificates', 'Certificates & Awards', 'award')}
            </div>

            <!-- Active Section Form Area -->
            <div id="resume-active-section-form" style="background: white; border-radius: 18px; padding: 1.35rem; box-shadow: 0 4px 20px -2px rgba(0,0,0,0.04); border: 1px solid #e2e8f0;">
                ${renderCurrentSectionForm()}
            </div>

            <!-- Live A4 Preview Overlay Modal -->
            <div id="resume-preview-overlay" style="display: none; position: fixed; inset: 0; background: rgba(15, 23, 42, 0.88); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); z-index: 3000; overflow-y: auto; padding: 1rem; flex-direction: column; align-items: center;">
                <div style="width: 100%; max-width: 820px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; color: white;">
                    <div style="font-weight: 800; font-size: 1.05rem; display: flex; align-items: center; gap: 8px;">
                        <i data-lucide="file-text" style="width: 20px; height: 20px; color: #818cf8;"></i> Live A4 Print Preview
                    </div>
                    <div style="display: flex; gap: 8px;">
                        <button type="button" onclick="downloadResumePDF()" style="background: linear-gradient(135deg, #4318ff, #6366f1); color: white; border: none; padding: 8px 16px; border-radius: 10px; font-weight: 700; font-size: 0.8rem; cursor: pointer; display: flex; align-items: center; gap: 6px; box-shadow: 0 4px 12px rgba(67, 24, 255, 0.3);">
                            <i data-lucide="download" style="width: 15px; height: 15px;"></i> Download PDF
                        </button>
                        <button type="button" onclick="closeResumePreviewModal()" style="background: rgba(255,255,255,0.15); color: white; border: 1px solid rgba(255,255,255,0.2); width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center; cursor: pointer;">
                            <i data-lucide="x" style="width: 18px; height: 18px;"></i>
                        </button>
                    </div>
                </div>
                
                <div style="width: 100%; max-width: 820px; overflow-x: auto; -webkit-overflow-scrolling: touch; border-radius: 8px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); margin-bottom: 2rem;">
                    <div id="resume-a4-preview-card" style="min-width: 720px; background: white; overflow: hidden;">
                        <!-- A4 Document Content Rendered Here -->
                    </div>
                </div>
            </div>
        `;

        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    function renderSubNavPill(tabId, label, icon) {
        const isActive = activeSubTab === tabId;
        const bg = isActive ? 'linear-gradient(135deg, #4318ff, #6366f1)' : '#ffffff';
        const color = isActive ? '#ffffff' : '#475569';
        const border = isActive ? 'transparent' : '#e2e8f0';
        const shadow = isActive ? '0 4px 12px rgba(67, 24, 255, 0.25)' : '0 1px 3px rgba(0,0,0,0.02)';

        return `
            <button type="button" onclick="switchResumeSubTab('${tabId}')" style="background: ${bg}; color: ${color}; border: 1.5px solid ${border}; padding: 8px 14px; border-radius: 12px; font-weight: 700; font-size: 0.75rem; flex-shrink: 0; white-space: nowrap; cursor: pointer; display: flex; align-items: center; gap: 6px; box-shadow: ${shadow}; transition: all 0.2s;">
                <i data-lucide="${icon}" style="width: 14px; height: 14px; ${isActive ? 'color: white;' : 'color: #64748b;'}"></i>
                <span>${label}</span>
            </button>
        `;
    }

    window.switchResumeSubTab = function(tabId) {
        activeSubTab = tabId;
        const container = document.getElementById('career-content-area');
        if (container) renderResumeStudio(container);
    };

    window.changeResumeTemplate = function(templateId) {
        window.resumeState.template_id = templateId;
        const badge = document.getElementById('resume-sync-badge');
        if (badge) {
            badge.textContent = 'Unsaved changes';
            badge.style.background = '#fffbeb';
            badge.style.color = '#b45309';
        }
    };

    /**
     * Render the active form section
     */
    function renderCurrentSectionForm() {
        const s = window.resumeState;

        if (activeSubTab === 'personal') {
            return `
                <div style="margin-bottom: 1.25rem;">
                    <h3 style="font-size: 1.1rem; font-weight: 800; color: #0f172a; margin: 0 0 4px 0;">Personal & Online Profiles</h3>
                    <p style="font-size: 0.8rem; color: #64748b; margin: 0;">Add your contact channels, GitHub, LinkedIn, and coding portfolios.</p>
                </div>

                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem;">
                    ${makeInput('full_name', 'Full Name *', s.full_name, 'e.g. Rahul Sharma')}
                    ${makeInput('target_role', 'Target Role / Professional Title', s.target_role, 'e.g. Full Stack Developer')}
                    ${makeInput('email', 'Email Address *', s.email, 'student@college.edu', 'email')}
                    ${makeInput('phone', 'Phone Number *', s.phone, '+91 9876543210', 'tel')}
                    ${makeInput('city', 'City & State', s.city, 'e.g. Pune, Maharashtra')}
                    ${makeInput('pincode', 'Pincode', s.pincode, 'e.g. 411038')}
                    ${makeInput('linkedin_url', 'LinkedIn Profile URL', s.linkedin_url, 'https://linkedin.com/in/...')}
                    ${makeInput('github_url', 'GitHub Profile URL', s.github_url, 'https://github.com/...')}
                    ${makeInput('leetcode_url', 'LeetCode / Coding Handle URL', s.leetcode_url, 'https://leetcode.com/...')}
                    ${makeInput('portfolio_url', 'Portfolio / Personal Website', s.portfolio_url, 'https://...')}
                </div>

                <div style="margin-top: 1rem;">
                    <label style="display: block; font-size: 0.75rem; font-weight: 700; color: #334155; margin-bottom: 4px; text-transform: uppercase;">
                        Career Objective / Summary
                    </label>
                    <textarea onchange="updateResumeField('career_objective', this.value)" rows="3" placeholder="Enthusiastic computer engineering student with proven skills in Full Stack Web Development and problem-solving. Seeking an entry-level software engineering role..." style="width: 100%; padding: 10px 12px; border-radius: 10px; border: 1.5px solid #cbd5e1; font-size: 0.85rem; outline: none; font-family: inherit; resize: vertical;">${s.career_objective || ''}</textarea>
                </div>
            `;
        }

        if (activeSubTab === 'education') {
            return `
                <div style="margin-bottom: 1.25rem;">
                    <h3 style="font-size: 1.1rem; font-weight: 800; color: #0f172a; margin: 0 0 4px 0;">Academic Qualifications</h3>
                    <p style="font-size: 0.8rem; color: #64748b; margin: 0;">Covers Degree, 12th Standard (HSC), and Diploma (Polytechnic).</p>
                </div>

                <!-- Degree Section -->
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.25rem; margin-bottom: 1.25rem;">
                    <div style="font-weight: 800; font-size: 0.95rem; color: #1e293b; margin-bottom: 0.75rem; display: flex; align-items: center; gap: 8px;">
                        <i data-lucide="graduation-cap" style="width: 18px; height: 18px; color: #4318ff;"></i> Degree / Graduation (Current Program)
                    </div>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.85rem;">
                        ${makeInput('degree_title', 'Degree Name', s.degree_title, 'e.g. B.Tech / B.E. / BCA')}
                        ${makeInput('degree_branch', 'Branch / Specialization', s.degree_branch, 'e.g. Computer Engineering')}
                        ${makeInput('degree_college_name', 'Institute / College Name', s.degree_college_name, 'College Name')}
                        ${makeInput('degree_university', 'Affiliated University', s.degree_university, 'University Name')}
                        ${makeInput('degree_current_sem', 'Current Semester', s.degree_current_sem, 'e.g. 7', 'number')}
                        ${makeInput('degree_passing_year', 'Expected Passing Year', s.degree_passing_year, 'e.g. 2026', 'number')}
                        ${makeInput('degree_cgpa', 'Current CGPA (out of 10)', s.degree_cgpa, 'e.g. 8.75', 'number', 'step="0.01"')}
                        ${makeInput('degree_percentage', 'Aggregate % (if applicable)', s.degree_percentage, 'e.g. 78.50', 'number', 'step="0.01"')}
                        ${makeInput('active_backlogs', 'Active Backlogs', s.active_backlogs, '0', 'number')}
                    </div>
                </div>

                <!-- 12th vs. Diploma Toggle -->
                <div style="display: flex; align-items: center; justify-content: space-between; background: #eef2ff; padding: 10px 14px; border-radius: 10px; margin-bottom: 1rem; border: 1px solid #c7d2fe;">
                    <span style="font-size: 0.8rem; font-weight: 700; color: #3730a3;">Did you complete a 3-Year Polytechnic Diploma (Lateral Entry)?</span>
                    <button type="button" onclick="toggleDiplomaMode()" style="background: ${s.has_diploma ? '#4318ff' : '#ffffff'}; color: ${s.has_diploma ? '#ffffff' : '#3730a3'}; border: 1px solid #818cf8; padding: 5px 12px; border-radius: 8px; font-weight: 800; font-size: 0.75rem; cursor: pointer;">
                        ${s.has_diploma ? 'YES (Diploma Entry)' : 'NO (12th Standard)'}
                    </button>
                </div>

                ${s.has_diploma ? `
                    <!-- Diploma Details -->
                    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.25rem; margin-bottom: 1.25rem;">
                        <div style="font-weight: 800; font-size: 0.95rem; color: #1e293b; margin-bottom: 0.75rem; display: flex; align-items: center; gap: 8px;">
                            <i data-lucide="award" style="width: 18px; height: 18px; color: #10b981;"></i> Diploma in Engineering / Polytechnic
                        </div>
                        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.85rem;">
                            ${makeInput('diploma_college_name', 'Polytechnic College Name', s.diploma_college_name, 'e.g. Govt Polytechnic')}
                            ${makeInput('diploma_branch', 'Diploma Branch', s.diploma_branch, 'e.g. Computer Technology')}
                            ${makeInput('diploma_board', 'Board / Technical Council', s.diploma_board, 'e.g. MSBTE')}
                            ${makeInput('diploma_passing_year', 'Passing Year', s.diploma_passing_year, 'e.g. 2023', 'number')}
                            ${makeInput('diploma_percentage', 'Diploma Aggregate %', s.diploma_percentage, 'e.g. 84.60', 'number', 'step="0.01"')}
                        </div>
                    </div>
                ` : `
                    <!-- 12th Standard (HSC) Details -->
                    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.25rem; margin-bottom: 1.25rem;">
                        <div style="font-weight: 800; font-size: 0.95rem; color: #1e293b; margin-bottom: 0.75rem; display: flex; align-items: center; gap: 8px;">
                            <i data-lucide="book-open" style="width: 18px; height: 18px; color: #0284c7;"></i> 12th Standard (HSC / Intermediate)
                        </div>
                        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.85rem;">
                            ${makeInput('hsc_college_name', 'Junior College / School Name', s.hsc_college_name, 'Junior College Name')}
                            ${makeInput('hsc_board', 'Board', s.hsc_board, 'e.g. State Board, CBSE')}
                            ${makeInput('hsc_stream', 'Stream', s.hsc_stream, 'Science / Commerce / Arts')}
                            ${makeInput('hsc_passing_year', 'Passing Year', s.hsc_passing_year, 'e.g. 2022', 'number')}
                            ${makeInput('hsc_percentage', 'HSC Percentage (%)', s.hsc_percentage, 'e.g. 82.40', 'number', 'step="0.01"')}
                        </div>
                    </div>
                `}

                <!-- 10th Standard (SSC) -->
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.25rem;">
                    <div style="font-weight: 800; font-size: 0.95rem; color: #1e293b; margin-bottom: 0.75rem; display: flex; align-items: center; gap: 8px;">
                        <i data-lucide="bookmark" style="width: 18px; height: 18px; color: #f59e0b;"></i> 10th Standard (SSC / High School)
                    </div>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.85rem;">
                        ${makeInput('ssc_school_name', 'School Name', s.ssc_school_name, 'e.g. St. Xavier High School')}
                        ${makeInput('ssc_board', 'Board', s.ssc_board, 'e.g. State Board, CBSE, ICSE')}
                        ${makeInput('ssc_passing_year', 'Passing Year', s.ssc_passing_year, 'e.g. 2020', 'number')}
                        ${makeInput('ssc_percentage', '10th Percentage (%)', s.ssc_percentage, 'e.g. 89.20', 'number', 'step="0.01"')}
                    </div>
                </div>
            `;
        }

        if (activeSubTab === 'skills') {
            return `
                <div style="margin-bottom: 1.25rem;">
                    <h3 style="font-size: 1.1rem; font-weight: 800; color: #0f172a; margin: 0 0 4px 0;">Categorized Technical & Soft Skills</h3>
                    <p style="font-size: 0.8rem; color: #64748b; margin: 0;">Click recommendations to add instantly or type your own custom skills.</p>
                </div>

                ${renderSkillCategoryManager('technical_skills', 'Programming Languages & Core', 'code')}
                ${renderSkillCategoryManager('frameworks_libraries', 'Frameworks & Libraries', 'layers')}
                ${renderSkillCategoryManager('database_skills', 'Databases & ORMs', 'database')}
                ${renderSkillCategoryManager('tools_technologies', 'Developer Tools & Cloud', 'wrench')}
                ${renderSkillCategoryManager('soft_skills', 'Soft Skills & Leadership', 'smile')}
                ${renderSkillCategoryManager('languages_known', 'Languages Known', 'globe')}
            `;
        }

        if (activeSubTab === 'experience') {
            return `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem;">
                    <div>
                        <h3 style="font-size: 1.1rem; font-weight: 800; color: #0f172a; margin: 0 0 4px 0;">Work Experience & Internships</h3>
                        <p style="font-size: 0.8rem; color: #64748b; margin: 0;">Highlight real-world industrial training and company roles.</p>
                    </div>
                    <button onclick="addExperienceEntry()" style="background: #4318ff; color: white; border: none; padding: 7px 14px; border-radius: 10px; font-weight: 700; font-size: 0.75rem; cursor: pointer; display: flex; align-items: center; gap: 5px;">
                        <i data-lucide="plus" style="width: 14px; height: 14px;"></i> Add Experience
                    </button>
                </div>

                <div id="experience-list-container">
                    ${(s.experience && s.experience.length > 0) ? s.experience.map((exp, idx) => renderExperienceCard(exp, idx)).join('') : `
                        <div style="text-align: center; padding: 2.5rem 1rem; border: 2px dashed #e2e8f0; border-radius: 12px; color: #64748b;">
                            <i data-lucide="briefcase" style="width: 32px; height: 32px; color: #cbd5e1; margin-bottom: 8px;"></i>
                            <div style="font-weight: 700; font-size: 0.95rem;">No Internships Added Yet</div>
                            <div style="font-size: 0.8rem; color: #94a3b8; margin: 4px 0 1rem 0;">Click the button above to add your first internship or job experience.</div>
                            <button onclick="addExperienceEntry()" style="background: #f1f5f9; color: #4318ff; border: 1px solid #c7d2fe; padding: 6px 14px; border-radius: 8px; font-weight: 700; font-size: 0.75rem; cursor: pointer;">+ Add Internship</button>
                        </div>
                    `}
                </div>
            `;
        }

        if (activeSubTab === 'projects') {
            return `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem;">
                    <div>
                        <h3 style="font-size: 1.1rem; font-weight: 800; color: #0f172a; margin: 0 0 4px 0;">Academic & Personal Projects</h3>
                        <p style="font-size: 0.8rem; color: #64748b; margin: 0;">Showcase your capstone, web, mobile, or AI projects.</p>
                    </div>
                    <button onclick="addProjectEntry()" style="background: #4318ff; color: white; border: none; padding: 7px 14px; border-radius: 10px; font-weight: 700; font-size: 0.75rem; cursor: pointer; display: flex; align-items: center; gap: 5px;">
                        <i data-lucide="plus" style="width: 14px; height: 14px;"></i> Add Project
                    </button>
                </div>

                <div id="project-list-container">
                    ${(s.projects && s.projects.length > 0) ? s.projects.map((proj, idx) => renderProjectCard(proj, idx)).join('') : `
                        <div style="text-align: center; padding: 2.5rem 1rem; border: 2px dashed #e2e8f0; border-radius: 12px; color: #64748b;">
                            <i data-lucide="folder-git-2" style="width: 32px; height: 32px; color: #cbd5e1; margin-bottom: 8px;"></i>
                            <div style="font-weight: 700; font-size: 0.95rem;">No Projects Added Yet</div>
                            <div style="font-size: 0.8rem; color: #94a3b8; margin: 4px 0 1rem 0;">Projects prove your hands-on coding skills to recruiters.</div>
                            <button onclick="addProjectEntry()" style="background: #f1f5f9; color: #4318ff; border: 1px solid #c7d2fe; padding: 6px 14px; border-radius: 8px; font-weight: 700; font-size: 0.75rem; cursor: pointer;">+ Add Project</button>
                        </div>
                    `}
                </div>
            `;
        }

        if (activeSubTab === 'certificates') {
            return `
                <div style="margin-bottom: 1.5rem;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                        <div>
                            <h3 style="font-size: 1.1rem; font-weight: 800; color: #0f172a; margin: 0 0 4px 0;">Certifications & Online Courses</h3>
                            <p style="font-size: 0.8rem; color: #64748b; margin: 0;">AWS, NPTEL, Coursera, HackerRank, and Workshop credentials.</p>
                        </div>
                        <button onclick="addCertificationEntry()" style="background: #4318ff; color: white; border: none; padding: 6px 12px; border-radius: 8px; font-weight: 700; font-size: 0.75rem; cursor: pointer; display: flex; align-items: center; gap: 4px;">
                            <i data-lucide="plus" style="width: 14px; height: 14px;"></i> Add Certificate
                        </button>
                    </div>

                    <div id="certification-list-container">
                        ${(s.certifications && s.certifications.length > 0) ? s.certifications.map((cert, idx) => renderCertificationCard(cert, idx)).join('') : `
                            <div style="text-align: center; padding: 1.5rem 1rem; border: 1px dashed #cbd5e1; border-radius: 10px; color: #64748b; font-size: 0.8rem;">
                                No certifications added yet. Click "+ Add Certificate" to list your NPTEL/AWS/Coursera courses.
                            </div>
                        `}
                    </div>
                </div>

                <!-- Research & Paper Publications -->
                <div style="margin-bottom: 1.5rem; border-top: 1px solid #e2e8f0; padding-top: 1.25rem;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                        <div>
                            <h3 style="font-size: 1.05rem; font-weight: 800; color: #0f172a; margin: 0 0 4px 0;">Research & Publications</h3>
                            <p style="font-size: 0.75rem; color: #64748b; margin: 0;">IEEE, Springer, or Scopus conference/journal papers.</p>
                        </div>
                        <button onclick="addPublicationEntry()" style="background: #0f172a; color: white; border: none; padding: 6px 12px; border-radius: 8px; font-weight: 700; font-size: 0.75rem; cursor: pointer; display: flex; align-items: center; gap: 4px;">
                            <i data-lucide="plus" style="width: 14px; height: 14px;"></i> Add Paper
                        </button>
                    </div>

                    <div id="publication-list-container">
                        ${(s.publications && s.publications.length > 0) ? s.publications.map((pub, idx) => renderPublicationCard(pub, idx)).join('') : `
                            <div style="text-align: center; padding: 1rem; border: 1px dashed #cbd5e1; border-radius: 10px; color: #94a3b8; font-size: 0.75rem;">
                                No research publications listed. Optional for undergraduate students.
                            </div>
                        `}
                    </div>
                </div>

                <!-- Achievements & Awards -->
                <div style="border-top: 1px solid #e2e8f0; padding-top: 1.25rem;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                        <div>
                            <h3 style="font-size: 1.05rem; font-weight: 800; color: #0f172a; margin: 0 0 4px 0;">Hackathons, Honors & Awards</h3>
                            <p style="font-size: 0.75rem; color: #64748b; margin: 0;">SIH finalists, coding contest ranks, and college honors.</p>
                        </div>
                        <button onclick="addAchievementEntry()" style="background: #10b981; color: white; border: none; padding: 6px 12px; border-radius: 8px; font-weight: 700; font-size: 0.75rem; cursor: pointer; display: flex; align-items: center; gap: 4px;">
                            <i data-lucide="plus" style="width: 14px; height: 14px;"></i> Add Award
                        </button>
                    </div>

                    <div id="achievement-list-container">
                        ${(s.achievements && s.achievements.length > 0) ? s.achievements.map((ach, idx) => renderAchievementCard(ach, idx)).join('') : `
                            <div style="text-align: center; padding: 1rem; border: 1px dashed #cbd5e1; border-radius: 10px; color: #94a3b8; font-size: 0.75rem;">
                                No awards listed yet. Add your hackathon prizes or coding competition ranks.
                            </div>
                        `}
                    </div>
                </div>
            `;
        }

        return '';
    }

    /**
     * Helper for standardized form inputs
     */
    function makeInput(key, label, val, placeholder, type = 'text', extra = '') {
        return `
            <div>
                <label style="display: block; font-size: 0.72rem; font-weight: 700; color: #475569; margin-bottom: 5px; text-transform: uppercase; letter-spacing: 0.03em;">
                    ${label}
                </label>
                <input type="${type}" ${extra} value="${escapeHtml(val || '')}" placeholder="${placeholder}" onchange="updateResumeField('${key}', this.value)" style="width: 100%; box-sizing: border-box; padding: 9px 12px; border-radius: 10px; border: 1.5px solid #cbd5e1; font-size: 0.85rem; outline: none; font-family: inherit; transition: all 0.2s; background: #ffffff;" onfocus="this.style.borderColor='#4318ff'; this.style.boxShadow='0 0 0 3px rgba(67, 24, 255, 0.1)';" onblur="this.style.borderColor='#cbd5e1'; this.style.boxShadow='none';">
            </div>
        `;
    }

    window.updateResumeField = function(key, val) {
        window.resumeState[key] = val;
        markUnsaved();
    };

    window.toggleDiplomaMode = function() {
        window.resumeState.has_diploma = !window.resumeState.has_diploma;
        const container = document.getElementById('career-content-area');
        if (container) renderResumeStudio(container);
        markUnsaved();
    };

    function markUnsaved() {
        const badge = document.getElementById('resume-sync-badge');
        if (badge) {
            badge.textContent = 'Unsaved changes';
            badge.style.background = '#fffbeb';
            badge.style.color = '#b45309';
            badge.style.borderColor = '#fde68a';
        }
    }

    // ==========================================
    // SKILLS TAG MANAGEMENT
    // ==========================================
    function renderSkillCategoryManager(categoryKey, title, icon) {
        const items = window.resumeState[categoryKey] || [];
        const recommended = POPULAR_SKILLS[categoryKey] || [];

        return `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.15rem; margin-bottom: 1rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
                    <div style="font-weight: 800; font-size: 0.9rem; color: #1e293b; display: flex; align-items: center; gap: 6px;">
                        <i data-lucide="${icon}" style="width: 16px; height: 16px; color: #4318ff;"></i> ${title}
                        <span style="font-size: 0.75rem; color: #64748b; font-weight: 600;">(${items.length})</span>
                    </div>
                </div>

                <!-- Current Selected Chips -->
                <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 0.85rem; min-height: 28px;">
                    ${items.map((item, idx) => `
                        <span style="background: #4318ff; color: white; padding: 4px 10px; border-radius: 20px; font-size: 0.75rem; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 1px 3px rgba(67, 24, 255, 0.2);">
                            ${escapeHtml(item)}
                            <button onclick="removeSkillChip('${categoryKey}', ${idx})" style="background: none; border: none; color: rgba(255,255,255,0.8); cursor: pointer; padding: 0; font-size: 12px; display: flex; align-items: center;">&times;</button>
                        </span>
                    `).join('')}
                    ${items.length === 0 ? '<span style="font-size: 0.75rem; color: #94a3b8; font-style: italic;">No skills added yet. Select from below or type custom.</span>' : ''}
                </div>

                <!-- Custom Skill Input -->
                <div style="display: flex; gap: 6px; margin-bottom: 0.75rem;">
                    <input type="text" id="input-${categoryKey}" placeholder="Add custom skill (e.g. OpenCV, Go)..." onkeydown="if(event.key==='Enter'){addCustomSkill('${categoryKey}'); event.preventDefault();}" style="flex: 1; padding: 6px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-size: 0.8rem; outline: none;">
                    <button onclick="addCustomSkill('${categoryKey}')" style="background: #1e293b; color: white; border: none; padding: 6px 12px; border-radius: 8px; font-weight: 700; font-size: 0.75rem; cursor: pointer;">Add</button>
                </div>

                <!-- Quick Suggestions -->
                <div>
                    <span style="font-size: 0.68rem; font-weight: 700; color: #64748b; text-transform: uppercase;">Quick Add:</span>
                    <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px;">
                        ${recommended.filter(r => !items.includes(r)).map(rec => `
                            <button onclick="addSuggestedSkill('${categoryKey}', '${escapeHtml(rec)}')" style="background: white; border: 1px dashed #cbd5e1; color: #475569; padding: 2px 8px; border-radius: 12px; font-size: 0.7rem; font-weight: 600; cursor: pointer; transition: all 0.15s;">
                                + ${escapeHtml(rec)}
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    }

    window.addCustomSkill = function(categoryKey) {
        const input = document.getElementById(`input-${categoryKey}`);
        if (!input) return;
        const val = input.value.trim();
        if (!val) return;

        if (!window.resumeState[categoryKey]) window.resumeState[categoryKey] = [];
        if (!window.resumeState[categoryKey].includes(val)) {
            window.resumeState[categoryKey].push(val);
            input.value = '';
            const container = document.getElementById('career-content-area');
            if (container) renderResumeStudio(container);
            markUnsaved();
        }
    };

    window.addSuggestedSkill = function(categoryKey, skillName) {
        if (!window.resumeState[categoryKey]) window.resumeState[categoryKey] = [];
        if (!window.resumeState[categoryKey].includes(skillName)) {
            window.resumeState[categoryKey].push(skillName);
            const container = document.getElementById('career-content-area');
            if (container) renderResumeStudio(container);
            markUnsaved();
        }
    };

    window.removeSkillChip = function(categoryKey, idx) {
        if (window.resumeState[categoryKey]) {
            window.resumeState[categoryKey].splice(idx, 1);
            const container = document.getElementById('career-content-area');
            if (container) renderResumeStudio(container);
            markUnsaved();
        }
    };

    // ==========================================
    // DYNAMIC EXPERIENCES
    // ==========================================
    function renderExperienceCard(exp, idx) {
        return `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.25rem; margin-bottom: 1rem; position: relative;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.75rem;">
                    <div style="font-weight: 800; font-size: 0.95rem; color: #1e293b;">Role #${idx + 1}</div>
                    <button onclick="removeExperienceEntry(${idx})" style="background: none; border: none; color: #ef4444; font-size: 0.75rem; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 4px;">
                        <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i> Remove
                    </button>
                </div>

                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.75rem; margin-bottom: 0.75rem;">
                    <div>
                        <label style="font-size: 0.7rem; font-weight: 700; color: #475569; text-transform: uppercase;">Company / Organization *</label>
                        <input type="text" value="${escapeHtml(exp.company || '')}" placeholder="e.g. Infosys / Startup" onchange="updateExpField(${idx}, 'company', this.value)" style="width: 100%; padding: 7px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-size: 0.8rem;">
                    </div>
                    <div>
                        <label style="font-size: 0.7rem; font-weight: 700; color: #475569; text-transform: uppercase;">Designation / Title *</label>
                        <input type="text" value="${escapeHtml(exp.role || '')}" placeholder="e.g. Web Development Intern" onchange="updateExpField(${idx}, 'role', this.value)" style="width: 100%; padding: 7px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-size: 0.8rem;">
                    </div>
                    <div>
                        <label style="font-size: 0.7rem; font-weight: 700; color: #475569; text-transform: uppercase;">Location</label>
                        <input type="text" value="${escapeHtml(exp.location || '')}" placeholder="e.g. Pune / Remote" onchange="updateExpField(${idx}, 'location', this.value)" style="width: 100%; padding: 7px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-size: 0.8rem;">
                    </div>
                    <div>
                        <label style="font-size: 0.7rem; font-weight: 700; color: #475569; text-transform: uppercase;">Duration</label>
                        <div style="display: flex; gap: 6px;">
                            <input type="text" value="${escapeHtml(exp.start_date || '')}" placeholder="e.g. Jun 2024" onchange="updateExpField(${idx}, 'start_date', this.value)" style="width: 50%; padding: 7px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-size: 0.8rem;">
                            <input type="text" value="${escapeHtml(exp.end_date || '')}" placeholder="e.g. Aug 2024 / Present" onchange="updateExpField(${idx}, 'end_date', this.value)" style="width: 50%; padding: 7px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-size: 0.8rem;">
                        </div>
                    </div>
                </div>

                <div>
                    <label style="font-size: 0.7rem; font-weight: 700; color: #475569; text-transform: uppercase;">Key Responsibilities / Achievements (One per line)</label>
                    <textarea rows="3" placeholder="• Developed responsive frontend modules using React and Tailwind CSS&#10;• Reduced API payload sizes by 25% through optimized queries" onchange="updateExpHighlights(${idx}, this.value)" style="width: 100%; padding: 8px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-size: 0.8rem; font-family: inherit;">${(exp.highlights || []).join('\n')}</textarea>
                </div>
            </div>
        `;
    }

    window.addExperienceEntry = function() {
        if (!window.resumeState.experience) window.resumeState.experience = [];
        window.resumeState.experience.push({
            company: '',
            role: '',
            type: 'INTERNSHIP',
            location: '',
            start_date: '',
            end_date: '',
            is_current: false,
            highlights: []
        });
        const container = document.getElementById('career-content-area');
        if (container) renderResumeStudio(container);
        markUnsaved();
    };

    window.removeExperienceEntry = function(idx) {
        window.resumeState.experience.splice(idx, 1);
        const container = document.getElementById('career-content-area');
        if (container) renderResumeStudio(container);
        markUnsaved();
    };

    window.updateExpField = function(idx, field, val) {
        if (window.resumeState.experience[idx]) {
            window.resumeState.experience[idx][field] = val;
            markUnsaved();
        }
    };

    window.updateExpHighlights = function(idx, text) {
        if (window.resumeState.experience[idx]) {
            window.resumeState.experience[idx].highlights = text.split('\n').map(l => l.trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean);
            markUnsaved();
        }
    };

    // ==========================================
    // DYNAMIC PROJECTS
    // ==========================================
    function renderProjectCard(proj, idx) {
        return `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.25rem; margin-bottom: 1rem;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.75rem;">
                    <div style="font-weight: 800; font-size: 0.95rem; color: #1e293b;">Project #${idx + 1}</div>
                    <button onclick="removeProjectEntry(${idx})" style="background: none; border: none; color: #ef4444; font-size: 0.75rem; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 4px;">
                        <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i> Remove
                    </button>
                </div>

                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.75rem; margin-bottom: 0.75rem;">
                    <div>
                        <label style="font-size: 0.7rem; font-weight: 700; color: #475569; text-transform: uppercase;">Project Title *</label>
                        <input type="text" value="${escapeHtml(proj.title || '')}" placeholder="e.g. Smart Campus Management App" onchange="updateProjField(${idx}, 'title', this.value)" style="width: 100%; padding: 7px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-size: 0.8rem;">
                    </div>
                    <div>
                        <label style="font-size: 0.7rem; font-weight: 700; color: #475569; text-transform: uppercase;">Tech Stack Used *</label>
                        <input type="text" value="${escapeHtml(proj.tech_stack || '')}" placeholder="e.g. React, Node.js, PostgreSQL" onchange="updateProjField(${idx}, 'tech_stack', this.value)" style="width: 100%; padding: 7px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-size: 0.8rem;">
                    </div>
                    <div>
                        <label style="font-size: 0.7rem; font-weight: 700; color: #475569; text-transform: uppercase;">GitHub Link</label>
                        <input type="text" value="${escapeHtml(proj.github_url || '')}" placeholder="https://github.com/..." onchange="updateProjField(${idx}, 'github_url', this.value)" style="width: 100%; padding: 7px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-size: 0.8rem;">
                    </div>
                    <div>
                        <label style="font-size: 0.7rem; font-weight: 700; color: #475569; text-transform: uppercase;">Live Demo / Video Link</label>
                        <input type="text" value="${escapeHtml(proj.live_demo_url || '')}" placeholder="https://..." onchange="updateProjField(${idx}, 'live_demo_url', this.value)" style="width: 100%; padding: 7px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-size: 0.8rem;">
                    </div>
                </div>

                <div>
                    <label style="font-size: 0.7rem; font-weight: 700; color: #475569; text-transform: uppercase;">Key Features & Impact (One bullet per line)</label>
                    <textarea rows="3" placeholder="• Built full-stack system serving 2,000+ daily active student users&#10;• Implemented automated PDF report generator with 99.8% uptime" onchange="updateProjHighlights(${idx}, this.value)" style="width: 100%; padding: 8px 10px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-size: 0.8rem; font-family: inherit;">${(proj.highlights || []).join('\n')}</textarea>
                </div>
            </div>
        `;
    }

    window.addProjectEntry = function() {
        if (!window.resumeState.projects) window.resumeState.projects = [];
        window.resumeState.projects.push({
            title: '',
            tech_stack: '',
            github_url: '',
            live_demo_url: '',
            highlights: []
        });
        const container = document.getElementById('career-content-area');
        if (container) renderResumeStudio(container);
        markUnsaved();
    };

    window.removeProjectEntry = function(idx) {
        window.resumeState.projects.splice(idx, 1);
        const container = document.getElementById('career-content-area');
        if (container) renderResumeStudio(container);
        markUnsaved();
    };

    window.updateProjField = function(idx, field, val) {
        if (window.resumeState.projects[idx]) {
            window.resumeState.projects[idx][field] = val;
            markUnsaved();
        }
    };

    window.updateProjHighlights = function(idx, text) {
        if (window.resumeState.projects[idx]) {
            window.resumeState.projects[idx].highlights = text.split('\n').map(l => l.trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean);
            markUnsaved();
        }
    };

    // ==========================================
    // DYNAMIC CERTIFICATIONS & AWARDS
    // ==========================================
    function renderCertificationCard(cert, idx) {
        return `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 1rem; margin-bottom: 0.75rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <div style="font-weight: 700; font-size: 0.85rem; color: #1e293b;">Certificate #${idx + 1}</div>
                    <button onclick="removeCertificationEntry(${idx})" style="background: none; border: none; color: #ef4444; font-size: 0.7rem; font-weight: 700; cursor: pointer;">Remove</button>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0.5rem;">
                    <input type="text" value="${escapeHtml(cert.title || '')}" placeholder="Certificate Title (e.g. AWS Cloud Practitioner)" onchange="updateCertField(${idx}, 'title', this.value)" style="padding: 6px 8px; border-radius: 6px; border: 1px solid #cbd5e1; font-size: 0.78rem;">
                    <input type="text" value="${escapeHtml(cert.issuer || '')}" placeholder="Issuer (e.g. Amazon Web Services / NPTEL)" onchange="updateCertField(${idx}, 'issuer', this.value)" style="padding: 6px 8px; border-radius: 6px; border: 1px solid #cbd5e1; font-size: 0.78rem;">
                    <input type="text" value="${escapeHtml(cert.issue_date || '')}" placeholder="Issue Date (e.g. Jul 2024)" onchange="updateCertField(${idx}, 'issue_date', this.value)" style="padding: 6px 8px; border-radius: 6px; border: 1px solid #cbd5e1; font-size: 0.78rem;">
                    <input type="text" value="${escapeHtml(cert.credential_url || '')}" placeholder="Verification URL (https://...)" onchange="updateCertField(${idx}, 'credential_url', this.value)" style="padding: 6px 8px; border-radius: 6px; border: 1px solid #cbd5e1; font-size: 0.78rem;">
                </div>
            </div>
        `;
    }

    window.addCertificationEntry = function() {
        if (!window.resumeState.certifications) window.resumeState.certifications = [];
        window.resumeState.certifications.push({ title: '', issuer: '', issue_date: '', credential_url: '' });
        const container = document.getElementById('career-content-area');
        if (container) renderResumeStudio(container);
        markUnsaved();
    };

    window.removeCertificationEntry = function(idx) {
        window.resumeState.certifications.splice(idx, 1);
        const container = document.getElementById('career-content-area');
        if (container) renderResumeStudio(container);
        markUnsaved();
    };

    window.updateCertField = function(idx, field, val) {
        if (window.resumeState.certifications[idx]) {
            window.resumeState.certifications[idx][field] = val;
            markUnsaved();
        }
    };

    function renderPublicationCard(pub, idx) {
        return `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 1rem; margin-bottom: 0.75rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <div style="font-weight: 700; font-size: 0.85rem; color: #1e293b;">Research Paper #${idx + 1}</div>
                    <button onclick="removePublicationEntry(${idx})" style="background: none; border: none; color: #ef4444; font-size: 0.7rem; font-weight: 700; cursor: pointer;">Remove</button>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0.5rem;">
                    <input type="text" value="${escapeHtml(pub.paper_title || '')}" placeholder="Paper Title" onchange="updatePubField(${idx}, 'paper_title', this.value)" style="padding: 6px 8px; border-radius: 6px; border: 1px solid #cbd5e1; font-size: 0.78rem;">
                    <input type="text" value="${escapeHtml(pub.conference_journal || '')}" placeholder="Conference/Journal Name (IEEE, Springer)" onchange="updatePubField(${idx}, 'conference_journal', this.value)" style="padding: 6px 8px; border-radius: 6px; border: 1px solid #cbd5e1; font-size: 0.78rem;">
                    <input type="text" value="${escapeHtml(pub.doi_or_paper_url || '')}" placeholder="DOI or Paper Link" onchange="updatePubField(${idx}, 'doi_or_paper_url', this.value)" style="padding: 6px 8px; border-radius: 6px; border: 1px solid #cbd5e1; font-size: 0.78rem;">
                </div>
            </div>
        `;
    }

    window.addPublicationEntry = function() {
        if (!window.resumeState.publications) window.resumeState.publications = [];
        window.resumeState.publications.push({ paper_title: '', conference_journal: '', doi_or_paper_url: '' });
        const container = document.getElementById('career-content-area');
        if (container) renderResumeStudio(container);
        markUnsaved();
    };

    window.removePublicationEntry = function(idx) {
        window.resumeState.publications.splice(idx, 1);
        const container = document.getElementById('career-content-area');
        if (container) renderResumeStudio(container);
        markUnsaved();
    };

    window.updatePubField = function(idx, field, val) {
        if (window.resumeState.publications[idx]) {
            window.resumeState.publications[idx][field] = val;
            markUnsaved();
        }
    };

    function renderAchievementCard(ach, idx) {
        return `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 1rem; margin-bottom: 0.75rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <div style="font-weight: 700; font-size: 0.85rem; color: #1e293b;">Award #${idx + 1}</div>
                    <button onclick="removeAchievementEntry(${idx})" style="background: none; border: none; color: #ef4444; font-size: 0.7rem; font-weight: 700; cursor: pointer;">Remove</button>
                </div>
                <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 0.5rem; margin-bottom: 0.5rem;">
                    <input type="text" value="${escapeHtml(ach.title || '')}" placeholder="Award Title (e.g. Smart India Hackathon Finalist)" onchange="updateAchField(${idx}, 'title', this.value)" style="padding: 6px 8px; border-radius: 6px; border: 1px solid #cbd5e1; font-size: 0.78rem;">
                    <input type="text" value="${escapeHtml(ach.year || '')}" placeholder="Year (e.g. 2025)" onchange="updateAchField(${idx}, 'year', this.value)" style="padding: 6px 8px; border-radius: 6px; border: 1px solid #cbd5e1; font-size: 0.78rem;">
                </div>
                <input type="text" value="${escapeHtml(ach.description || '')}" placeholder="Short 1-line description of achievement" onchange="updateAchField(${idx}, 'description', this.value)" style="width: 100%; padding: 6px 8px; border-radius: 6px; border: 1px solid #cbd5e1; font-size: 0.78rem;">
            </div>
        `;
    }

    window.addAchievementEntry = function() {
        if (!window.resumeState.achievements) window.resumeState.achievements = [];
        window.resumeState.achievements.push({ title: '', year: '', description: '' });
        const container = document.getElementById('career-content-area');
        if (container) renderResumeStudio(container);
        markUnsaved();
    };

    window.removeAchievementEntry = function(idx) {
        window.resumeState.achievements.splice(idx, 1);
        const container = document.getElementById('career-content-area');
        if (container) renderResumeStudio(container);
        markUnsaved();
    };

    window.updateAchField = function(idx, field, val) {
        if (window.resumeState.achievements[idx]) {
            window.resumeState.achievements[idx][field] = val;
            markUnsaved();
        }
    };

    // ==========================================
    // SAVE RESUME TO SUPABASE DATABASE
    // ==========================================
    window.saveResumeToDatabase = async function () {
        if (isSaving) return;
        const btn = document.getElementById('resume-save-btn');

        const profileId = window.globalProfileId;
        if (!profileId) {
            alert('Cannot save: No student profile session found.');
            return;
        }

        if (!window.resumeState.full_name || !window.resumeState.email) {
            alert('Please fill in your Full Name and Email before saving.');
            return;
        }

        try {
            isSaving = true;
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i data-lucide="loader-2" style="width:14px;height:14px;animation:spin 1s linear infinite;"></i> Saving...';
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }

            const payload = {
                student_profile_id: profileId,
                institute_id: window.resumeState.institute_id || window.globalInstituteId || null,
                resume_title: window.resumeState.resume_title || 'My Master Resume',
                target_role: window.resumeState.target_role || '',
                is_primary: true,
                template_id: window.resumeState.template_id || 'modern_slate',

                full_name: window.resumeState.full_name,
                email: window.resumeState.email,
                phone: window.resumeState.phone,
                alternate_phone: window.resumeState.alternate_phone || null,
                city: window.resumeState.city || '',
                state: window.resumeState.state || '',
                pincode: window.resumeState.pincode || '',
                linkedin_url: window.resumeState.linkedin_url || null,
                github_url: window.resumeState.github_url || null,
                portfolio_url: window.resumeState.portfolio_url || null,
                leetcode_url: window.resumeState.leetcode_url || null,
                hackerrank_url: window.resumeState.hackerrank_url || null,
                career_objective: window.resumeState.career_objective || '',

                ssc_school_name: window.resumeState.ssc_school_name || null,
                ssc_board: window.resumeState.ssc_board || null,
                ssc_passing_year: parseInt(window.resumeState.ssc_passing_year, 10) || null,
                ssc_percentage: parseFloat(window.resumeState.ssc_percentage) || null,

                is_12th_completed: window.resumeState.has_diploma ? false : true,
                hsc_college_name: window.resumeState.hsc_college_name || null,
                hsc_board: window.resumeState.hsc_board || null,
                hsc_stream: window.resumeState.hsc_stream || null,
                hsc_passing_year: parseInt(window.resumeState.hsc_passing_year, 10) || null,
                hsc_percentage: parseFloat(window.resumeState.hsc_percentage) || null,

                has_diploma: !!window.resumeState.has_diploma,
                diploma_college_name: window.resumeState.diploma_college_name || null,
                diploma_board: window.resumeState.diploma_board || null,
                diploma_branch: window.resumeState.diploma_branch || null,
                diploma_passing_year: parseInt(window.resumeState.diploma_passing_year, 10) || null,
                diploma_percentage: parseFloat(window.resumeState.diploma_percentage) || null,

                degree_title: window.resumeState.degree_title || 'B.Tech',
                degree_branch: window.resumeState.degree_branch || null,
                degree_college_name: window.resumeState.degree_college_name || null,
                degree_university: window.resumeState.degree_university || null,
                degree_admission_year: parseInt(window.resumeState.degree_admission_year, 10) || null,
                degree_passing_year: parseInt(window.resumeState.degree_passing_year, 10) || null,
                degree_current_sem: parseInt(window.resumeState.degree_current_sem, 10) || null,
                degree_cgpa: parseFloat(window.resumeState.degree_cgpa) || null,
                degree_percentage: parseFloat(window.resumeState.degree_percentage) || null,
                active_backlogs: parseInt(window.resumeState.active_backlogs, 10) || 0,

                technical_skills: window.resumeState.technical_skills || [],
                frameworks_libraries: window.resumeState.frameworks_libraries || [],
                database_skills: window.resumeState.database_skills || [],
                tools_technologies: window.resumeState.tools_technologies || [],
                soft_skills: window.resumeState.soft_skills || [],
                languages_known: window.resumeState.languages_known || [],

                experience: window.resumeState.experience || [],
                projects: window.resumeState.projects || [],
                certifications: window.resumeState.certifications || [],
                publications: window.resumeState.publications || [],
                achievements: window.resumeState.achievements || [],
                extracurricular: window.resumeState.extracurricular || []
            };

            let saveResult;
            let currentPayload = { ...payload };
            let maxRetries = 6;

            while (maxRetries > 0) {
                if (window.resumeState.id) {
                    // Update existing
                    saveResult = await supabaseClient
                        .from('student_resumes')
                        .update(currentPayload)
                        .eq('id', window.resumeState.id)
                        .select();
                } else {
                    // Insert new
                    saveResult = await supabaseClient
                        .from('student_resumes')
                        .insert([currentPayload])
                        .select();
                }

                if (saveResult && saveResult.error) {
                    const msg = saveResult.error.message || '';
                    const missingColMatch = msg.match(/Could not find the '([^']+)' column/i);
                    if (missingColMatch && missingColMatch[1] && currentPayload.hasOwnProperty(missingColMatch[1])) {
                        const missingCol = missingColMatch[1];
                        console.warn(`[Resume] Database column '${missingCol}' missing in table schema. Retrying save without it...`);
                        delete currentPayload[missingCol];
                        maxRetries--;
                        continue;
                    }
                    throw saveResult.error;
                }
                break;
            }

            if (saveResult && saveResult.error) throw saveResult.error;

            if (saveResult.data && saveResult.data.length > 0) {
                window.resumeState.id = saveResult.data[0].id;
            }

            const badge = document.getElementById('resume-sync-badge');
            if (badge) {
                badge.textContent = 'Synced with Cloud';
                badge.style.background = '#ecfdf5';
                badge.style.color = '#059669';
                badge.style.borderColor = '#a7f3d0';
            }

            if (typeof window.showToast === 'function') {
                window.showToast('Resume saved to cloud successfully!', 'success');
            } else {
                alert('Resume saved to cloud successfully!');
            }

        } catch (err) {
            console.error('Error saving resume:', err);
            alert('Failed to save resume: ' + (err.message || 'Database error'));
        } finally {
            isSaving = false;
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i data-lucide="cloud-upload" style="width:14px;height:14px;"></i> Save';
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }
    };

    // ==========================================
    // LIVE PREVIEW MODAL
    // ==========================================
    window.openResumePreviewModal = function () {
        const overlay = document.getElementById('resume-preview-overlay');
        const card = document.getElementById('resume-a4-preview-card');
        if (!overlay || !card) return;

        card.innerHTML = generateResumeHTML(window.resumeState);
        overlay.style.display = 'flex';
        document.body.style.overflow = 'hidden';
        if (typeof lucide !== 'undefined') lucide.createIcons();
    };

    window.closeResumePreviewModal = function () {
        const overlay = document.getElementById('resume-preview-overlay');
        if (overlay) {
            overlay.style.display = 'none';
            document.body.style.overflow = '';
        }
    };

    // ==========================================
    // DOWNLOAD ATS A4 PDF VIA html2pdf.js
    // ==========================================
    window.downloadResumePDF = function () {
        const studentName = (window.resumeState.full_name || 'Student').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
        const filename = `${studentName}_Resume.pdf`;

        // Create temporary isolated A4 container positioned at (0, 0) behind viewport so html2canvas computes valid height
        const tempContainer = document.createElement('div');
        tempContainer.id = 'resume-pdf-temp-export';
        tempContainer.style.position = 'absolute';
        tempContainer.style.left = '0';
        tempContainer.style.top = '0';
        tempContainer.style.width = '794px'; // 210mm at 96 DPI
        tempContainer.style.minHeight = '1123px';
        tempContainer.style.zIndex = '-9999';
        tempContainer.style.background = '#ffffff';
        tempContainer.style.opacity = '1';
        tempContainer.style.pointerEvents = 'none';
        tempContainer.innerHTML = generateResumeHTML(window.resumeState);
        document.body.appendChild(tempContainer);

        // Force a layout reflow so offsetHeight is computed accurately
        const measuredHeight = Math.max(tempContainer.scrollHeight || 0, tempContainer.offsetHeight || 0, 1123);

        const opt = {
            margin: [6, 6, 6, 6],
            filename: filename,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: {
                scale: 2,
                useCORS: true,
                letterRendering: true,
                scrollX: 0,
                scrollY: 0,
                windowWidth: 794,
                width: 794,
                height: measuredHeight
            },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
            pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
        };

        if (typeof html2pdf !== 'undefined') {
            // Give browser 60ms to finish webfont rendering & layout before snapshotting
            setTimeout(() => {
                html2pdf().from(tempContainer).set(opt).save().then(() => {
                    if (tempContainer.parentNode) {
                        tempContainer.parentNode.removeChild(tempContainer);
                    }
                    if (typeof window.showToast === 'function') {
                        window.showToast('Resume PDF downloaded successfully!', 'success');
                    }
                }).catch(err => {
                    console.error('PDF generation error:', err);
                    if (tempContainer.parentNode) {
                        tempContainer.parentNode.removeChild(tempContainer);
                    }
                    alert('PDF generation issue: ' + (err.message || 'Please try again'));
                });
            }, 60);
        } else {
            if (tempContainer.parentNode) {
                tempContainer.parentNode.removeChild(tempContainer);
            }
            alert('PDF library not loaded. Please use the Print Preview button.');
        }
    };

    // ==========================================
    // A4 RESUME TEMPLATE GENERATOR
    // ==========================================
    function generateResumeHTML(s) {
        const isMinimal = s.template_id === 'tech_minimal';
        const isAcademic = s.template_id === 'classic_academic';

        // Accent Colors
        const primaryColor = isMinimal ? '#0f172a' : (isAcademic ? '#1e3a8a' : '#2563eb');
        const headingFont = isAcademic ? "'Times New Roman', Georgia, serif" : "'Inter', -apple-system, sans-serif";

        return `
            <div id="resume-document-root" style="padding: 24px 28px; background: #ffffff; color: #1e293b; font-family: 'Inter', -apple-system, sans-serif; font-size: 11px; line-height: 1.45; min-height: 1100px;">
                <!-- Header -->
                <div style="text-align: center; border-bottom: 2px solid ${primaryColor}; padding-bottom: 12px; margin-bottom: 14px;">
                    <h1 style="margin: 0; font-size: 24px; font-weight: 800; color: ${primaryColor}; font-family: ${headingFont}; letter-spacing: -0.5px;">
                        ${escapeHtml(s.full_name || 'STUDENT NAME')}
                    </h1>
                    ${s.target_role ? `<div style="font-size: 13px; font-weight: 700; color: #475569; margin-top: 2px;">${escapeHtml(s.target_role)}</div>` : ''}
                    
                    <div style="display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 10px; margin-top: 6px; font-size: 10px; color: #475569; font-weight: 600;">
                        ${s.phone ? `<span>📞 ${escapeHtml(s.phone)}</span>` : ''}
                        ${s.email ? `<span>✉️ ${escapeHtml(s.email)}</span>` : ''}
                        ${s.city ? `<span>📍 ${escapeHtml(s.city)}</span>` : ''}
                        ${s.linkedin_url ? `<a href="${escapeHtml(s.linkedin_url)}" target="_blank" style="color: ${primaryColor}; text-decoration: none;">🔗 LinkedIn</a>` : ''}
                        ${s.github_url ? `<a href="${escapeHtml(s.github_url)}" target="_blank" style="color: ${primaryColor}; text-decoration: none;">💻 GitHub</a>` : ''}
                        ${s.leetcode_url ? `<a href="${escapeHtml(s.leetcode_url)}" target="_blank" style="color: ${primaryColor}; text-decoration: none;">⚡ LeetCode</a>` : ''}
                        ${s.portfolio_url ? `<a href="${escapeHtml(s.portfolio_url)}" target="_blank" style="color: ${primaryColor}; text-decoration: none;">🌐 Portfolio</a>` : ''}
                    </div>
                </div>

                <!-- Career Objective -->
                ${s.career_objective ? `
                    <div style="margin-bottom: 14px;">
                        ${renderSectionHeader('PROFESSIONAL SUMMARY', primaryColor, headingFont)}
                        <p style="margin: 4px 0 0 0; text-align: justify; color: #334155; font-size: 10.5px;">${escapeHtml(s.career_objective)}</p>
                    </div>
                ` : ''}

                <!-- Education Section (Table format for ATS scanning) -->
                <div style="margin-bottom: 14px;">
                    ${renderSectionHeader('EDUCATION', primaryColor, headingFont)}
                    <table style="width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 10.5px;">
                        <thead>
                            <tr style="background: #f8fafc; border-bottom: 1px solid #cbd5e1; text-align: left;">
                                <th style="padding: 5px 8px; font-weight: 700; color: #0f172a;">Qualification</th>
                                <th style="padding: 5px 8px; font-weight: 700; color: #0f172a;">Institution / University</th>
                                <th style="padding: 5px 8px; font-weight: 700; color: #0f172a; text-align: center;">Year</th>
                                <th style="padding: 5px 8px; font-weight: 700; color: #0f172a; text-align: right;">Score / CGPA</th>
                            </tr>
                        </thead>
                        <tbody>
                            <!-- Degree Row -->
                            <tr style="border-bottom: 1px solid #e2e8f0;">
                                <td style="padding: 6px 8px;"><strong>${escapeHtml(s.degree_title || 'B.Tech')}</strong> in ${escapeHtml(s.degree_branch || 'Engineering')}</td>
                                <td style="padding: 6px 8px;">${escapeHtml(s.degree_college_name || 'Engineering College')} ${s.degree_university ? `(${escapeHtml(s.degree_university)})` : ''}</td>
                                <td style="padding: 6px 8px; text-align: center;">${s.degree_passing_year || 'Pursuing'}</td>
                                <td style="padding: 6px 8px; text-align: right; font-weight: 700; color: ${primaryColor};">
                                    ${s.degree_cgpa ? `CGPA: ${s.degree_cgpa}/10` : (s.degree_percentage ? `${s.degree_percentage}%` : 'N/A')}
                                </td>
                            </tr>
                            ${s.has_diploma ? `
                                <!-- Diploma Row -->
                                <tr style="border-bottom: 1px solid #e2e8f0;">
                                    <td style="padding: 6px 8px;"><strong>Diploma</strong> in ${escapeHtml(s.diploma_branch || 'Engineering')}</td>
                                    <td style="padding: 6px 8px;">${escapeHtml(s.diploma_college_name || 'Polytechnic')} ${s.diploma_board ? `(${escapeHtml(s.diploma_board)})` : ''}</td>
                                    <td style="padding: 6px 8px; text-align: center;">${s.diploma_passing_year || 'N/A'}</td>
                                    <td style="padding: 6px 8px; text-align: right; font-weight: 700;">${s.diploma_percentage ? `${s.diploma_percentage}%` : 'N/A'}</td>
                                </tr>
                            ` : `
                                <!-- 12th Row -->
                                <tr style="border-bottom: 1px solid #e2e8f0;">
                                    <td style="padding: 6px 8px;"><strong>12th Standard (HSC)</strong> - ${escapeHtml(s.hsc_stream || 'Science')}</td>
                                    <td style="padding: 6px 8px;">${escapeHtml(s.hsc_college_name || 'Junior College')} ${s.hsc_board ? `(${escapeHtml(s.hsc_board)})` : ''}</td>
                                    <td style="padding: 6px 8px; text-align: center;">${s.hsc_passing_year || 'N/A'}</td>
                                    <td style="padding: 6px 8px; text-align: right; font-weight: 700;">${s.hsc_percentage ? `${s.hsc_percentage}%` : 'N/A'}</td>
                                </tr>
                            `}
                            <!-- 10th Row -->
                            <tr>
                                <td style="padding: 6px 8px;"><strong>10th Standard (SSC)</strong></td>
                                <td style="padding: 6px 8px;">${escapeHtml(s.ssc_school_name || 'High School')} ${s.ssc_board ? `(${escapeHtml(s.ssc_board)})` : ''}</td>
                                <td style="padding: 6px 8px; text-align: center;">${s.ssc_passing_year || 'N/A'}</td>
                                <td style="padding: 6px 8px; text-align: right; font-weight: 700;">${s.ssc_percentage ? `${s.ssc_percentage}%` : 'N/A'}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- Technical Skills Section -->
                ${renderSkillsSection(s, primaryColor, headingFont)}

                <!-- Projects Section -->
                ${(s.projects && s.projects.length > 0) ? `
                    <div style="margin-bottom: 14px;">
                        ${renderSectionHeader('ACADEMIC & PERSONAL PROJECTS', primaryColor, headingFont)}
                        ${s.projects.map(p => `
                            <div style="margin-top: 6px; margin-bottom: 8px;">
                                <div style="display: flex; justify-content: space-between; align-items: baseline;">
                                    <span style="font-weight: 800; font-size: 11px; color: #0f172a;">
                                        ${escapeHtml(p.title)} 
                                        ${p.tech_stack ? `<span style="font-weight: 600; font-size: 10px; color: #475569;">| ${escapeHtml(p.tech_stack)}</span>` : ''}
                                    </span>
                                    <span style="font-size: 9.5px;">
                                        ${p.github_url ? `<a href="${escapeHtml(p.github_url)}" target="_blank" style="color:${primaryColor}; text-decoration:none; margin-right:6px;">GitHub</a>` : ''}
                                        ${p.live_demo_url ? `<a href="${escapeHtml(p.live_demo_url)}" target="_blank" style="color:${primaryColor}; text-decoration:none;">Live Demo</a>` : ''}
                                    </span>
                                </div>
                                ${(p.highlights && p.highlights.length > 0) ? `
                                    <ul style="margin: 3px 0 0 16px; padding: 0; font-size: 10px; color: #334155;">
                                        ${p.highlights.map(h => `<li style="margin-bottom: 2px;">${escapeHtml(h)}</li>`).join('')}
                                    </ul>
                                ` : ''}
                            </div>
                        `).join('')}
                    </div>
                ` : ''}

                <!-- Experience Section -->
                ${(s.experience && s.experience.length > 0) ? `
                    <div style="margin-bottom: 14px;">
                        ${renderSectionHeader('WORK EXPERIENCE & INTERNSHIPS', primaryColor, headingFont)}
                        ${s.experience.map(e => `
                            <div style="margin-top: 6px; margin-bottom: 8px;">
                                <div style="display: flex; justify-content: space-between; align-items: baseline;">
                                    <span style="font-weight: 800; font-size: 11px; color: #0f172a;">
                                        ${escapeHtml(e.role)} - <span style="font-weight: 600;">${escapeHtml(e.company)}</span>
                                    </span>
                                    <span style="font-size: 9.5px; color: #64748b; font-weight: 600;">
                                        ${escapeHtml(e.start_date || '')} ${e.end_date ? `- ${escapeHtml(e.end_date)}` : ''} ${e.location ? `| ${escapeHtml(e.location)}` : ''}
                                    </span>
                                </div>
                                ${(e.highlights && e.highlights.length > 0) ? `
                                    <ul style="margin: 3px 0 0 16px; padding: 0; font-size: 10px; color: #334155;">
                                        ${e.highlights.map(h => `<li style="margin-bottom: 2px;">${escapeHtml(h)}</li>`).join('')}
                                    </ul>
                                ` : ''}
                            </div>
                        `).join('')}
                    </div>
                ` : ''}

                <!-- Certifications Section -->
                ${(s.certifications && s.certifications.length > 0) ? `
                    <div style="margin-bottom: 12px;">
                        ${renderSectionHeader('CERTIFICATIONS & COURSES', primaryColor, headingFont)}
                        <ul style="margin: 4px 0 0 16px; padding: 0; font-size: 10px; color: #334155;">
                            ${s.certifications.map(c => `
                                <li style="margin-bottom: 3px;">
                                    <strong>${escapeHtml(c.title)}</strong> - ${escapeHtml(c.issuer || '')} ${c.issue_date ? `(${escapeHtml(c.issue_date)})` : ''}
                                    ${c.credential_url ? ` <a href="${escapeHtml(c.credential_url)}" target="_blank" style="color:${primaryColor}; text-decoration:none; font-weight:700;">[Verify]</a>` : ''}
                                </li>
                            `).join('')}
                        </ul>
                    </div>
                ` : ''}

                <!-- Achievements & Awards Section -->
                ${(s.achievements && s.achievements.length > 0) ? `
                    <div style="margin-bottom: 12px;">
                        ${renderSectionHeader('HONORS & ACHIEVEMENTS', primaryColor, headingFont)}
                        <ul style="margin: 4px 0 0 16px; padding: 0; font-size: 10px; color: #334155;">
                            ${s.achievements.map(a => `
                                <li style="margin-bottom: 3px;">
                                    <strong>${escapeHtml(a.title)}</strong> ${a.year ? `(${escapeHtml(a.year)})` : ''} ${a.description ? `- ${escapeHtml(a.description)}` : ''}
                                </li>
                            `).join('')}
                        </ul>
                    </div>
                ` : ''}

                <!-- Research Publications -->
                ${(s.publications && s.publications.length > 0) ? `
                    <div style="margin-bottom: 12px;">
                        ${renderSectionHeader('PUBLICATIONS', primaryColor, headingFont)}
                        <ul style="margin: 4px 0 0 16px; padding: 0; font-size: 10px; color: #334155;">
                            ${s.publications.map(pub => `
                                <li style="margin-bottom: 3px;">
                                    "${escapeHtml(pub.paper_title)}", ${escapeHtml(pub.conference_journal || '')}
                                    ${pub.doi_or_paper_url ? ` <a href="${escapeHtml(pub.doi_or_paper_url)}" target="_blank" style="color:${primaryColor}; text-decoration:none;">[DOI Link]</a>` : ''}
                                </li>
                            `).join('')}
                        </ul>
                    </div>
                ` : ''}
            </div>
        `;
    }

    function renderSectionHeader(title, color, font) {
        return `
            <div style="border-bottom: 1.5px solid ${color}; padding-bottom: 2px; margin-bottom: 4px;">
                <span style="font-weight: 800; font-size: 11.5px; color: ${color}; letter-spacing: 0.5px; font-family: ${font}; text-transform: uppercase;">
                    ${title}
                </span>
            </div>
        `;
    }

    function renderSkillsSection(s, color, font) {
        const rows = [
            { label: 'Languages', items: s.technical_skills },
            { label: 'Frameworks', items: s.frameworks_libraries },
            { label: 'Databases', items: s.database_skills },
            { label: 'Tools & Platforms', items: s.tools_technologies },
            { label: 'Soft Skills', items: s.soft_skills }
        ].filter(r => r.items && r.items.length > 0);

        if (rows.length === 0) return '';

        return `
            <div style="margin-bottom: 14px;">
                ${renderSectionHeader('TECHNICAL & PROFESSIONAL SKILLS', color, font)}
                <div style="margin-top: 4px; font-size: 10px; line-height: 1.6;">
                    ${rows.map(r => `
                        <div>
                            <strong style="color: #0f172a; min-width: 110px; display: inline-block;">${r.label}:</strong>
                            <span style="color: #334155;">${r.items.map(i => escapeHtml(i)).join(', ')}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    function escapeHtml(text) {
        if (!text) return '';
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

})();
