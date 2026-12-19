// ================================================================
    // 1. CONFIG
    // ================================================================
    const SUPABASE_URL = 'https://nlaubmgnlzzrieybrkak.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5sYXVibWdubHp6cmlleWJya2FrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMjg4NjQsImV4cCI6MjA5OTcwNDg2NH0.rPHyUX403TnEvnJ0BiFd2cC97yMnnlr9GAgcdUbsRCE';
    try {
        if (!localStorage.getItem('onecollege_auth_token') && localStorage.getItem('jspmapp_auth_token')) {
            localStorage.setItem('onecollege_auth_token', localStorage.getItem('jspmapp_auth_token'));
        }
    } catch(e) {}
    const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
            storageKey: 'onecollege_auth_token',
            autoRefreshToken: true,
            persistSession: true,
        }
    });

    // Global errors handled by logger.js

    const HIERARCHY = [
      { key: 'institute_id', label: 'Institute', table: 'institutes', nameField: 'institute_name' },
      { key: 'academic_year_id', label: 'Academic Year', table: 'academic_years', nameField: 'year_name', dependsOn: 'institute_id' },
      { key: 'department_id', label: 'Department', table: 'departments', nameField: 'department_name', dependsOn: 'academic_year_id' },
      { key: 'class_id', label: 'Class', table: 'classes', nameField: 'class_name', dependsOn: 'department_id' },
      { key: 'semester_id', label: 'Semester', table: 'semesters', nameField: 'semester_name', dependsOn: 'class_id' },
      { key: 'subject_id', label: 'Subject', table: 'subjects', nameField: 'subject_name', dependsOn: 'semester_id' },
      { key: 'unit_id', label: 'Unit', table: 'syllabus_units', nameField: 'unit_name', dependsOn: 'subject_id' }
    ];

    const TABS = {
      dashboard: { isDashboard: true, title: 'Dashboard', sub: 'Overview of academic hierarchy', filters: ['institute_id', 'academic_year_id'] },
      institutes: { title: 'Institutes', sub: 'Manage institute profiles', action: 'create_institute', table: 'institutes', filters: [], cols: ['institute_name', 'institute_code', 'institute_type', 'city', 'email'], orderField: 'created_at', orderAsc: false },
      academic_years: { title: 'Academic Years', sub: 'Set up and manage academic years', action: 'create_academic_year', table: 'academic_years', filters: ['institute_id'], cols: ['year_name', 'start_date', 'end_date', 'is_current'], orderField: 'start_date', orderAsc: false },
      departments: { title: 'Departments', sub: 'Organize departments per year', action: 'create_department', table: 'departments', filters: ['institute_id', 'academic_year_id'], cols: ['department_name', 'department_code'], orderField: 'department_name', orderAsc: true },
      classes: { title: 'Classes', sub: 'Manage classes per department', action: 'create_class', table: 'classes', filters: ['institute_id', 'academic_year_id', 'department_id'], cols: ['class_name'], orderField: 'class_name', orderAsc: true },
      semesters: { title: 'Semesters', sub: 'Set up semesters per class', action: 'create_semester', table: 'semesters', filters: ['institute_id', 'academic_year_id', 'department_id', 'class_id'], cols: ['semester_name', 'semester_number', 'start_date', 'end_date', 'is_current'], orderField: 'semester_number', orderAsc: true },
      batches: { title: 'Batches', sub: 'Define theory & practical batches', action: 'create_batch', table: 'batches', filters: ['institute_id', 'academic_year_id', 'department_id', 'class_id', 'semester_id'], cols: ['batch_name', 'batch_type'], orderField: 'batch_name', orderAsc: true },
      subjects: { title: 'Subjects', sub: 'Manage subjects per semester', action: 'create_subject', table: 'subjects', filters: ['institute_id', 'academic_year_id', 'department_id', 'class_id', 'semester_id'], cols: ['subject_name', 'short_name', 'subject_code', 'subject_type', 'subject_category', 'lecture_hours', 'tutorial_hours', 'practical_hours', 'credits'], orderField: 'subject_name', orderAsc: true },
      syllabus_units: { title: 'Syllabus Units', sub: 'Track syllabus units per subject', action: 'create_syllabus_unit', table: 'syllabus_units', filters: ['institute_id', 'academic_year_id', 'department_id', 'class_id', 'semester_id', 'subject_id'], cols: ['unit_no', 'unit_name', 'description', 'completed_topics', 'current_percent'], orderField: 'unit_no', orderAsc: true },
      syllabus_topics: { title: 'Syllabus Topics', sub: 'Manage subtopics (1.1, 1.2...) and lecture progress per unit', action: 'create_syllabus_topic', table: 'syllabus_topics', filters: ['institute_id', 'academic_year_id', 'department_id', 'class_id', 'semester_id', 'subject_id', 'unit_id'], cols: ['topic_no', 'topic_title', 'is_completed', 'completed_at'], orderField: 'topic_no', orderAsc: true, perPage: 10 }
    };

    window.updateCheckboxCardState = function(input) {
      const card = input.closest('.checkbox-field');
      if (!card) return;
      const badge = card.querySelector('.toggle-status-badge');
      if (input.checked) {
        card.classList.add('checked');
        if (badge) {
          badge.className = 'toggle-status-badge badge badge-green';
          badge.innerHTML = '<i class="fa-solid fa-circle-check" style="margin-right:4px;"></i> ' + (badge.dataset.activeText || 'CURRENT ACTIVE');
        }
      } else {
        card.classList.remove('checked');
        if (badge) {
          badge.className = 'toggle-status-badge badge';
          badge.innerHTML = 'INACTIVE';
        }
      }
    };

    // ================================================================
    // 1b. DEPARTMENT PRESETS (Polytechnic, Engineering, Degree Colleges)
    // ================================================================
    const DEPARTMENT_PRESETS = {
      msbte_polytechnic: {
        label: 'MSBTE Polytechnic (Maharashtra Diploma)',
        groups: [
          {
            category: 'Computer & Information Technology',
            items: [
              { code: 'CO', name: 'Computer Engineering' },
              { code: 'IF', name: 'Information Technology' },
              { code: 'AI', name: 'Artificial Intelligence' },
              { code: 'AN', name: 'Artificial Intelligence & Machine Learning' },
              { code: 'DS', name: 'Data Sciences' },
              { code: 'BD', name: 'Cloud Computing & Big Data' },
              { code: 'CST', name: 'Computer Software Technology' },
              { code: 'SE', name: 'Computer Science' },
              { code: 'HA', name: 'Computer Hardware & Maintenance' }
            ]
          },
          {
            category: 'Civil & Construction Engineering',
            items: [
              { code: 'CE', name: 'Civil Engineering' },
              { code: 'CR', name: 'Civil & Rural Engineering' },
              { code: 'CS', name: 'Construction Technology' },
              { code: 'LE', name: 'Civil & Environmental Engineering' }
            ]
          },
          {
            category: 'Mechanical, Automobile & Production',
            items: [
              { code: 'ME', name: 'Mechanical Engineering' },
              { code: 'AE', name: 'Automobile Engineering' },
              { code: 'PG', name: 'Production Engineering' },
              { code: 'MK', name: 'Mechatronics Engineering' },
              { code: 'FAB', name: 'Fabrication Technology' },
              { code: 'PKG', name: 'Packaging Technology' }
            ]
          },
          {
            category: 'Electrical, Electronics & Telecom',
            items: [
              { code: 'EE', name: 'Electrical Engineering' },
              { code: 'EP', name: 'Electrical Power Systems' },
              { code: 'EJ', name: 'Electronics & Telecommunication Engineering' },
              { code: 'ET', name: 'Electronics Engineering' },
              { code: 'IE', name: 'Industrial Electronics' },
              { code: 'DE', name: 'Digital Electronics' },
              { code: 'IS', name: 'Instrumentation Engineering' },
              { code: 'IC', name: 'Instrumentation & Control Engineering' }
            ]
          },
          {
            category: 'Chemical, Aeronautical, Bamboo & Allied',
            items: [
              { code: 'CH', name: 'Chemical Engineering' },
              { code: 'DAE', name: 'Aeronautical Engineering' },
              { code: 'DBT', name: 'Bamboo Technology' },
              { code: 'PL', name: 'Plastic Engineering' },
              { code: 'TX', name: 'Textile Technology' }
            ]
          }
        ]
      },
      engineering_degree: {
        label: 'Engineering Degree (B.Tech / B.E.)',
        groups: [
          {
            category: 'Engineering Degree Departments',
            items: [
              { code: 'COMP', name: 'Computer Engineering' },
              { code: 'IT', name: 'Information Technology' },
              { code: 'AIDS', name: 'Artificial Intelligence & Data Science' },
              { code: 'AIML', name: 'Computer Science & Engineering (AIML)' },
              { code: 'ENTC', name: 'Electronics & Telecommunication Engineering' },
              { code: 'MECH', name: 'Mechanical Engineering' },
              { code: 'CIVIL', name: 'Civil Engineering' },
              { code: 'ELEC', name: 'Electrical Engineering' },
              { code: 'ROBO', name: 'Robotics & Automation' },
              { code: 'CHEM', name: 'Chemical Engineering' },
              { code: 'BIOTECH', name: 'Biotechnology' },
              { code: 'FE', name: 'First Year / Applied Sciences' }
            ]
          }
        ]
      },
      senior_college: {
        label: 'Senior College (Arts, Science, Commerce, BCA)',
        groups: [
          {
            category: 'Undergraduate Programs',
            items: [
              { code: 'BCA', name: 'Bachelor of Computer Applications' },
              { code: 'BCS', name: 'B.Sc. Computer Science' },
              { code: 'BBA', name: 'Bachelor of Business Administration' },
              { code: 'BCOM', name: 'Bachelor of Commerce' },
              { code: 'BSC', name: 'Bachelor of Science' },
              { code: 'BA', name: 'Bachelor of Arts' },
              { code: 'BMS', name: 'Bachelor of Management Studies' }
            ]
          },
          {
            category: 'Postgraduate Programs',
            items: [
              { code: 'MCA', name: 'Master of Computer Applications' },
              { code: 'MSCCS', name: 'M.Sc. Computer Science' },
              { code: 'MCOM', name: 'Master of Commerce' },
              { code: 'MBA', name: 'Master of Business Administration' },
              { code: 'MA', name: 'Master of Arts' }
            ]
          }
        ]
      },
      pharmacy_medical: {
        label: 'Pharmacy & Medical Sciences',
        groups: [
          {
            category: 'Pharmacy Programs',
            items: [
              { code: 'DPHARM', name: 'Diploma in Pharmacy' },
              { code: 'BPHARM', name: 'Bachelor of Pharmacy' },
              { code: 'MPHARM', name: 'Master of Pharmacy' }
            ]
          },
          {
            category: 'Nursing & Allied Health',
            items: [
              { code: 'GNM', name: 'General Nursing & Midwifery' },
              { code: 'BSCN', name: 'B.Sc Nursing' },
              { code: 'BPT', name: 'Bachelor of Physiotherapy' }
            ]
          }
        ]
      }
    };

    let activeDeptPresetKey = 'msbte_polytechnic';

    window.changeDeptPreset = function(presetKey) {
      activeDeptPresetKey = presetKey;
      const searchInp = $('dept-preset-search');
      if (searchInp) searchInp.value = '';
      renderDeptPresetList(presetKey);
    };

    window.renderDeptPresetList = function(presetKey = activeDeptPresetKey, query = '') {
      const container = $('dept-preset-list');
      if (!container) return;
      const preset = DEPARTMENT_PRESETS[presetKey];
      if (!preset) return;

      const bulkEl = $('f-bulk');
      const currentCodes = new Set();
      if (bulkEl && bulkEl.value) {
        bulkEl.value.trim().split('\n').forEach(l => {
          const parts = l.split('/');
          if (parts[1]) currentCodes.add(parts[1].trim().toUpperCase());
        });
      }

      const q = query.trim().toLowerCase();
      let html = '';
      let totalFound = 0;

      preset.groups.forEach(group => {
        const filtered = group.items.filter(item => {
          if (!q) return true;
          return item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q);
        });

        if (filtered.length > 0) {
          totalFound += filtered.length;
          html += `<div class="dept-category-title">${group.category} <span style="font-weight:400;font-size:10px;color:#94a3b8;">(${filtered.length})</span></div>`;
          filtered.forEach(item => {
            const isChecked = currentCodes.has(item.code.toUpperCase());
            html += `
              <label class="dept-item-label ${isChecked ? 'selected' : ''}" id="dept-lbl-${item.code}">
                <input type="checkbox" name="dept_preset_item" value="${item.code}" data-name="${item.name.replace(/"/g, '&quot;')}" ${isChecked ? 'checked' : ''} onchange="syncDeptCheckbox(this)">
                <span class="dept-code-tag">${item.code}</span>
                <span style="flex:1;font-weight:500;color:#1e293b;">${item.name}</span>
              </label>
            `;
          });
        }
      });

      if (totalFound === 0) {
        html = '<div style="padding:20px;text-align:center;color:#94a3b8;font-size:12px;">No matching departments found.</div>';
      }

      container.innerHTML = html;
      const countEl = $('dept-preset-count');
      if (countEl) countEl.textContent = totalFound;
      updateDeptSelectedCount();
    };

    window.filterDeptPresets = function(query) {
      renderDeptPresetList(activeDeptPresetKey, query);
    };

    window.syncDeptCheckbox = function(cb) {
      const code = cb.value.trim().toUpperCase();
      const name = cb.dataset.name.trim();
      const lbl = cb.closest('.dept-item-label');
      if (lbl) {
        if (cb.checked) lbl.classList.add('selected');
        else lbl.classList.remove('selected');
      }

      const bulkEl = $('f-bulk');
      if (!bulkEl) return;

      let lines = bulkEl.value.trim().split('\n').map(l => l.trim()).filter(Boolean);
      
      if (cb.checked) {
        // Add if not already present
        const exists = lines.some(l => {
          const parts = l.split('/');
          return parts[1] && parts[1].trim().toUpperCase() === code;
        });
        if (!exists) {
          lines.push(`${name} / ${code}`);
        }
      } else {
        // Remove if unchecked
        lines = lines.filter(l => {
          const parts = l.split('/');
          const c = parts[1] ? parts[1].trim().toUpperCase() : '';
          return c !== code;
        });
      }

      bulkEl.value = lines.join('\n');
      updateDeptQueueBadge();
      updateDeptSelectedCount();
    };

    window.selectAllPresetDepts = function(check) {
      const cbs = document.querySelectorAll('input[name="dept_preset_item"]');
      const bulkEl = $('f-bulk');
      let lines = bulkEl ? bulkEl.value.trim().split('\n').map(l => l.trim()).filter(Boolean) : [];

      if (check) {
        const existingCodes = new Set(lines.map(l => {
          const parts = l.split('/');
          return parts[1] ? parts[1].trim().toUpperCase() : '';
        }).filter(Boolean));

        cbs.forEach(cb => {
          cb.checked = true;
          const lbl = cb.closest('.dept-item-label');
          if (lbl) lbl.classList.add('selected');

          const code = cb.value.trim().toUpperCase();
          const name = cb.dataset.name.trim();
          if (!existingCodes.has(code)) {
            lines.push(`${name} / ${code}`);
            existingCodes.add(code);
          }
        });
      } else {
        const visibleCodes = new Set(Array.from(cbs).map(cb => cb.value.trim().toUpperCase()));
        cbs.forEach(cb => {
          cb.checked = false;
          const lbl = cb.closest('.dept-item-label');
          if (lbl) lbl.classList.remove('selected');
        });
        lines = lines.filter(l => {
          const parts = l.split('/');
          const c = parts[1] ? parts[1].trim().toUpperCase() : '';
          return !visibleCodes.has(c);
        });
      }

      if (bulkEl) bulkEl.value = lines.join('\n');
      updateDeptQueueBadge();
      updateDeptSelectedCount();
    };

    window.updateDeptSelectedCount = function() {
      const checked = document.querySelectorAll('input[name="dept_preset_item"]:checked');
      const el = $('dept-selected-count');
      if (el) el.textContent = `${checked.length} selected`;
    };

    window.updateDeptQueueBadge = function() {
      const bulkEl = $('f-bulk');
      const badge = $('dept-queue-badge');
      if (!bulkEl || !badge) return;
      const lines = bulkEl.value.trim().split('\n').map(l => l.trim()).filter(Boolean);
      badge.textContent = `${lines.length} ready`;
    };

    // ================================================================
    // 2. STATE
    // ================================================================
    const S = {
      tab: 'dashboard',
      institutes: [],
      sel: { institute_id: null, academic_year_id: null, department_id: null, class_id: null, semester_id: null, subject_id: null, unit_id: null },
      rows: [], filtered: [],
      query: '',
      page: 1, perPage: 10,
      deleteId: null, editItem: null, restoreId: null, showDeleted: false,
      tableScrollTop: 0,
      cache: {} // cache for dropdown options
    };

    function invalidateCache(table) {
      if (!S.cache) { S.cache = {}; return; }
      if (table === 'syllabus_topics') {
        delete S.cache['units_map'];
        return;
      }
      if (table === 'syllabus_units') {
        Object.keys(S.cache).forEach(k => {
          if (k.startsWith('syllabus_units_') || k === 'units_map') delete S.cache[k];
        });
        return;
      }
      if (table === 'subjects') {
        Object.keys(S.cache).forEach(k => {
          if (k.startsWith('subjects_') || k.startsWith('syllabus_units_') || k === 'units_map') delete S.cache[k];
        });
        return;
      }
      if (table === 'semesters') {
        Object.keys(S.cache).forEach(k => {
          if (k.startsWith('semesters_') || k.startsWith('subjects_') || k.startsWith('syllabus_units_') || k === 'units_map') delete S.cache[k];
        });
        return;
      }
      if (table === 'classes') {
        Object.keys(S.cache).forEach(k => {
          if (k.startsWith('classes_') || k.startsWith('semesters_') || k.startsWith('subjects_') || k.startsWith('syllabus_units_') || k === 'units_map') delete S.cache[k];
        });
        return;
      }
      if (table === 'departments') {
        Object.keys(S.cache).forEach(k => {
          if (k.startsWith('departments_') || k.startsWith('classes_') || k.startsWith('semesters_') || k.startsWith('subjects_') || k.startsWith('syllabus_units_') || k === 'units_map') delete S.cache[k];
        });
        return;
      }
      S.cache = {};
    }

    let currentRole = 'SUPERADMIN';
    let currentInstituteId = null;
    let currentDepartmentIds = [];
    let trusteeInstituteIds = [];
    const RANK_MAP = {
      SUPERADMIN: 1, TRUSTEE: 2, PRINCIPAL: 3, VICE_PRINCIPAL: 4,
      ADMIN: 5, HOD: 5, STAFF_MANAGER: 6,
      TEACHER: 7, ACCOUNTANT: 7, CASHIER: 7, LIBRARY_MANAGER: 7,
      LIBRARY_CLERK: 8, STUDENT: 9
    };

    // ================================================================
    // 3. UTILITIES
    // ================================================================
    function $(id) { return document.getElementById(id); }

    function toast(msg, type = 'success') {
      const t = document.createElement('div');
      t.className = `toast ${type}`;
      t.innerHTML = `<i data-lucide="${type === 'success' ? 'check-circle' : 'alert-octagon'}"></i><span>${msg}</span>`;
      $('toast-container').appendChild(t);
      lucide.createIcons({ nodes: [t] });
      setTimeout(() => { t.classList.add('fade-out'); setTimeout(() => t.remove(), 300); }, 3800);
    }

    function openBackdrop() { 
      try {
        if (typeof closeProfilePopup === 'function') closeProfilePopup();
        document.querySelectorAll('.profile-popup-card.open, .admin-switcher-menu, #admin-switcher-menu, .admin-switcher-dropdown').forEach(el => {
          el.classList.remove('open');
          if (el.id === 'admin-switcher-menu' || el.classList.contains('admin-switcher-menu')) el.remove();
        });
      } catch(e) {}
      $('backdrop').classList.add('open'); 
    }
    function closeBackdrop() { $('backdrop').classList.remove('open'); }

    function openModal(id) { 
      openBackdrop(); 
      $(id).classList.add('open'); 
      lucide.createIcons({ nodes: [$(id)] });
    }
    function closeModal(id) { $(id).classList.remove('open'); closeBackdrop(); }
    window.openModal = openModal;
    window.closeModal = closeModal;

    function fmtCol(key) {
      if (key === 'short_name') return 'Abbr';
      if (key === 'subject_code') return 'Code';
      if (key === 'lecture_hours') return 'L (Hrs)';
      if (key === 'tutorial_hours') return 'T (Hrs)';
      if (key === 'practical_hours') return 'P (Hrs)';
      if (key === 'subject_category') return 'Category';
      if (key === 'unit_no') return 'Unit #';
      if (key === 'topic_no') return 'Topic #';
      if (key === 'topic_title') return 'Topic Title';
      if (key === 'total_topics') return 'Topics';
      if (key === 'completed_topics') return 'Completed';
      if (key === 'current_percent') return 'Syllabus %';
      return key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    }

    function cellValue(val, col, row) {
      if (val === null || val === undefined || val === '') return '<span style="color:#cbd5e1">—</span>';
      if (col === 'current_percent') {
        const pct = Math.min(100, Math.max(0, Number(val) || 0));
        const color = pct >= 100 ? '#16a34a' : (pct >= 50 ? '#2563eb' : '#f59e0b');
        return `
          <div style="display:flex;align-items:center;gap:8px;">
            <div style="flex:1;min-width:65px;height:7px;background:#e2e8f0;border-radius:4px;overflow:hidden;">
              <div style="width:${pct}%;height:100%;background:${color};border-radius:4px;"></div>
            </div>
            <span style="font-weight:700;font-size:11.5px;color:#334155;">${pct}%</span>
          </div>`;
      }
      if (col === 'completed_topics') {
        return `<span style="font-weight:600;font-size:12px;color:#1e293b;">${val || 0}</span>`;
      }
      if (col === 'total_topics') {
        const cnt = Number(val) || 0;
        if (row && row.unit_no !== undefined) {
          return `
            <button type="button" class="btn btn-sm ${cnt === 0 ? 'btn-primary' : 'btn-outline'}" onclick='openTopicsModal("${row.id}", "${row.unit_no}", "${(row.unit_name||'').replace(/"/g, "&quot;")}", ${cnt})' style="padding:2px 8px;font-size:11.5px;font-weight:700;display:inline-flex;align-items:center;gap:4px;cursor:pointer;" title="Click to view/create topics">
              <i data-lucide="${cnt === 0 ? 'plus-circle' : 'list-checks'}" style="width:12px;height:12px;"></i>
              ${cnt === 0 ? '+ Create Topics' : cnt + ' Topics'}
            </button>`;
        }
        return `<span class="badge badge-gray" style="font-weight:700;">${cnt} Topics</span>`;
      }
      if (col === 'topic_no') {
        return `<span class="badge badge-blue" style="font-weight:700;font-size:12px;letter-spacing:0.3px;">${val}</span>`;
      }
      if (col === 'completed_at') {
        if (!val) return '<span style="color:#cbd5e1">—</span>';
        const d = new Date(val);
        return `<span style="font-size:12px;color:#475569;">${d.toLocaleDateString()}</span>`;
      }
      if (col === 'is_completed') {
        if (row && row._from_unit_desc) {
          return '<span class="badge" style="background:#e0e7ff;color:#3730a3;font-weight:600;">Unit Definition</span>';
        }
        return val
          ? '<span class="badge badge-green" style="font-weight:700;"><i class="fa-solid fa-circle-check" style="margin-right:4px;"></i> Completed</span>'
          : '<span class="badge" style="background:#f1f5f9;color:#64748b;font-weight:500;">Pending</span>';
      }
      if (col === 'is_current') {
        return val
          ? '<span class="badge badge-green" style="font-weight:700;"><i class="fa-solid fa-circle-check" style="margin-right:4px;"></i> Current</span>'
          : '<span class="badge" style="background:#f1f5f9;color:#64748b;font-weight:500;">Inactive</span>';
      }
      if (typeof val === 'boolean') return val
        ? '<span class="badge badge-green">Yes</span>'
        : '<span class="badge badge-red">No</span>';
      if (col === 'subject_type' || col === 'course_type' || col === 'batch_type') {
        const isTheory = val === 'THEORY';
        return `<span class="badge ${isTheory ? 'badge-blue' : 'badge-purple'}">${val}</span>`;
      }
      if (col === 'subject_category') {
        const catMap = {
          'CORE': '<span class="badge badge-green" style="font-weight:700;">CORE</span>',
          'PROGRAM_ELECTIVE': '<span class="badge badge-amber" style="font-weight:700;">PROG ELECTIVE</span>',
          'OPEN_ELECTIVE': '<span class="badge badge-blue" style="font-weight:700;">OPEN ELECTIVE</span>',
          'AUDIT': '<span class="badge" style="background:#f1f5f9;color:#64748b;font-weight:600;">AUDIT</span>'
        };
        return catMap[val] || `<span class="badge">${val}</span>`;
      }
      if (col === 'short_name') {
        return `<span class="badge" style="font-family:monospace;font-weight:700;background:#f8fafc;color:#0f172a;border:1px solid #e2e8f0;">${val}</span>`;
      }
      return `<span>${val}</span>`;
    }

    // ================================================================
    // 4. AUTH & SAVED ACCOUNTS
    // ================================================================
    const SAVED_ACCOUNTS_STORAGE_KEY = 'college_saved_accounts';
    const LEGACY_STORAGE_KEY = 'exams_saved_accounts';
    const EMAIL_VALIDATION_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

    function sanitizeAccounts(list) {
      if (!Array.isArray(list)) return [];
      const seenEmails = new Set();
      const cleaned = [];
      for (const acc of list) {
        const em = (acc.email || '').toLowerCase().trim();
        if (!EMAIL_VALIDATION_REGEX.test(em)) continue;
        if (em.endsWith('.co') && list.some(o => (o.email || '').toLowerCase().trim() === em + 'm')) continue;
        if (seenEmails.has(em)) continue;
        seenEmails.add(em);
        cleaned.push(acc);
      }
      if (cleaned.length !== list.length) {
        try {
          localStorage.setItem(SAVED_ACCOUNTS_STORAGE_KEY, JSON.stringify(cleaned));
          localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(cleaned));
        } catch(e) {}
      }
      return cleaned;
    }

    function getSavedAccounts() {
      let accounts = [];
      try {
        const stored = localStorage.getItem(SAVED_ACCOUNTS_STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
        if (stored) {
          accounts = JSON.parse(stored);
          if (!Array.isArray(accounts)) accounts = [];
          return sanitizeAccounts(accounts);
        }
      } catch (e) {
        accounts = [];
      }
      return [];
    }

    function saveAccount(email, password, displayName, role) {
      if (!email) return;
      email = email.trim();
      if (!EMAIL_VALIDATION_REGEX.test(email.toLowerCase())) return;
      let accounts = getSavedAccounts();
      const existingIndex = accounts.findIndex(a => a.email.toLowerCase() === email.toLowerCase());
      const accountData = {
        email: email,
        password: password || (existingIndex > -1 ? accounts[existingIndex].password : ''),
        displayName: displayName || (existingIndex > -1 ? accounts[existingIndex].displayName : '') || email.split('@')[0],
        role: role || (existingIndex > -1 ? accounts[existingIndex].role : '') || 'User',
        lastLogin: new Date().toISOString()
      };
      if (existingIndex > -1) {
        accounts[existingIndex] = { ...accounts[existingIndex], ...accountData };
      } else {
        accounts.unshift(accountData);
      }
      accounts = accounts.slice(0, 6);
      try {
        localStorage.setItem(SAVED_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
        localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(accounts));
      } catch (e) {}
    }

    function updateSavedAccountProfile(email, displayName, role) {
      if (!email) return;
      let accounts = getSavedAccounts();
      const idx = accounts.findIndex(a => a.email.toLowerCase() === email.toLowerCase());
      if (idx > -1) {
        if (displayName) accounts[idx].displayName = displayName;
        if (role) accounts[idx].role = role;
        try {
          localStorage.setItem(SAVED_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
          localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(accounts));
        } catch (e) {}
      }
    }

    function removeSavedAccount(email, event) {
      if (event) event.stopPropagation();
      let accounts = getSavedAccounts().filter(a => a.email.toLowerCase() !== email.toLowerCase());
      try {
        localStorage.setItem(SAVED_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
        localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(accounts));
      } catch (e) {}
      renderSavedAccounts();
    }

    function selectSavedAccount(email) {
      const accounts = getSavedAccounts();
      const acc = accounts.find(a => a.email.toLowerCase() === email.toLowerCase());
      if (!acc) return;
      const emailInput = $('login-email');
      const passwordInput = $('login-password');
      const rememberMe = $('remember-me');
      if (emailInput) emailInput.value = acc.email;
      if (passwordInput) passwordInput.value = acc.password || '';
      if (rememberMe) rememberMe.checked = true;
      addNewAccountMode();
    }

    async function selectAndLoginSavedAccount(email) {
      selectSavedAccount(email);
      const form = $('login-form');
      if (form) {
        if (typeof form.requestSubmit === 'function') {
          form.requestSubmit();
        } else {
          form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        }
      }
    }

    function addNewAccountMode() {
      const savedSection = $('saved-accounts-section');
      const form = $('login-form');
      if (savedSection) savedSection.style.display = 'none';
      if (form) form.style.display = 'block';
      const emailInput = $('login-email');
      const passInput = $('login-password');
      if (emailInput && !emailInput.value) {
        emailInput.focus();
      } else if (passInput) {
        passInput.focus();
      }
    }

    function renderSavedAccounts() {
      const accounts = getSavedAccounts();
      const savedSection = $('saved-accounts-section');
      const accountsList = $('saved-accounts-list');
      const form = $('login-form');

      if (!savedSection || !accountsList || !form) return;

      if (accounts.length === 0) {
        savedSection.style.display = 'none';
        form.style.display = 'block';
        return;
      }

      savedSection.style.display = 'block';
      form.style.display = 'none';

      accountsList.innerHTML = accounts.map(acc => {
        const initials = (acc.displayName || acc.email).split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';
        const roleName = acc.role ? acc.role.toUpperCase() : 'USER';
        return `
          <div class="saved-account-card" onclick="selectAndLoginSavedAccount('${acc.email.replace(/'/g, "\\'")}')" title="Sign in as ${acc.displayName || acc.email}">
            <div class="saved-account-avatar">${initials}</div>
            <div class="saved-account-info">
              <div class="saved-account-name">
                <span>${acc.displayName || acc.email.split('@')[0]}</span>
                <span class="saved-account-role">${roleName}</span>
              </div>
              <div class="saved-account-email">${acc.email}</div>
            </div>
            <button type="button" class="btn-remove-account" onclick="removeSavedAccount('${acc.email.replace(/'/g, "\\'")}', event)" title="Remove account">✕</button>
          </div>
        `;
      }).join('');
    }

    function loadSavedLogin() {
      const accounts = getSavedAccounts();
      if (accounts.length > 0) {
        renderSavedAccounts();
      } else {
        const savedSection = $('saved-accounts-section');
        const form = $('login-form');
        if (savedSection) savedSection.style.display = 'none';
        if (form) form.style.display = 'block';
      }
    }

    window.selectAndLoginSavedAccount = selectAndLoginSavedAccount;
    window.selectSavedAccount = selectSavedAccount;
    window.removeSavedAccount = removeSavedAccount;
    window.addNewAccountMode = addNewAccountMode;

    async function init() {
      lucide.createIcons();
      loadSavedLogin();
      sb.auth.onAuthStateChange((event, session) => {
        if (session) {
          showApp(session.user);
        } else if (event === 'SIGNED_OUT') {
          showLogin();
        }
      });
      const { data: { session } } = await sb.auth.getSession();
      if (session) {
        showApp(session.user);
      } else {
        showLogin();
      }

      $('login-form').addEventListener('submit', async e => {
        e.preventDefault();
        const btn = $('btn-login'); const err = $('login-error');
        btn.disabled = true; 
        btn.innerHTML = '<i data-lucide="loader-2" style="animation:spin 1s linear infinite"></i> Signing in…'; 
        lucide.createIcons({ nodes: [btn] });
        err.style.display = 'none';
        const email = $('login-email').value;
        const password = $('login-password').value;
        const rememberMe = $('remember-me') ? $('remember-me').checked : true;

        const { data, error } = await sb.auth.signInWithPassword({
          email: email, password: password
        });
        if (error) { 
          err.textContent = error.message; 
          err.style.display = 'block'; 
          btn.disabled = false; 
          btn.innerHTML = '<i data-lucide="log-in"></i> Sign In'; 
          lucide.createIcons({ nodes: [btn] });
          return; 
        }
        if (rememberMe) {
          saveAccount(email, password);
        }
        btn.disabled = false; 
        btn.innerHTML = '<i data-lucide="log-in"></i> Sign In'; 
        lucide.createIcons({ nodes: [btn] });
        if (data && data.user) {
          showApp(data.user);
        }
      });
    }

    function showLogin() {
      const loginScreen = $('login-screen');
      try {
        document.documentElement.classList.add('auth-cleared');
        document.documentElement.classList.remove('has-stored-session');
      } catch(e) {}
      if (loginScreen) {
        loginScreen.style.display = 'flex';
        loginScreen.classList.remove('hide');
      }
      const app = $('app');
      if (app) app.style.opacity = '0';
      const btn = $('btn-login');
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i data-lucide="log-in"></i> Sign In';
        if (window.lucide) lucide.createIcons({ nodes: [btn] });
      }
      const err = $('login-error');
      if (err) err.style.display = 'none';
      loadSavedLogin();
    }

    async function showApp(user) {
      $('login-screen').classList.add('hide');
      setTimeout(() => { $('login-screen').style.display = 'none'; }, 400);
      $('app').style.opacity = '1';
      // Fetch profile and determine role
      let displayName = user.email.split('@')[0];
      trusteeInstituteIds = [];
      let profile = null;
      try {
        const { data: pAuth } = await sb.from('profiles').select('id, full_name, email, phone').eq('auth_user_id', user.id).maybeSingle();
        profile = pAuth;
        if (!profile && user.email) {
          const { data: pEmail } = await sb.from('profiles').select('id, full_name, email, phone').eq('email', user.email).maybeSingle();
          if (pEmail) {
            profile = pEmail;
            try { await sb.from('profiles').update({ auth_user_id: user.id }).eq('id', profile.id); } catch(e) {}
          }
        }
      } catch(e) {
        console.warn('Error fetching profile:', e);
      }

      if (profile && profile.full_name) displayName = profile.full_name;

      let role = null;

      // 1. Check RPC get_caller_context
      try {
        const { data: ctx } = await sb.rpc('get_caller_context', { p_auth_user_id: user.id });
        if (ctx && ctx.role && ctx.role !== 'UNKNOWN') {
          role = ctx.role;
        }
      } catch(e) {}

      // 2. Direct query on system_roles
      if (!role && profile?.id) {
        try {
          const { data: sysRole } = await sb.from('system_roles').select('role').eq('profile_id', profile.id).maybeSingle();
          if (sysRole?.role) {
            role = sysRole.role;
          }
        } catch(e) {}
      }

      // 3. Always query staff_admissions to resolve institute and department assignments for HOD/ADMIN
      if (profile?.id) {
        try {
          const { data: staffList } = await sb.from('staff_admissions')
            .select('id, role, institute_id')
            .eq('profile_id', profile.id)
            .is('deleted_at', null)
            .order('created_at', { ascending: false });

          if (staffList && staffList.length > 0) {
            const staff = staffList[0];
            if (!role) role = staff.role;
            if (staff.institute_id) {
              currentInstituteId = staff.institute_id;
            }
            trusteeInstituteIds = [...new Set(staffList.map(s => s.institute_id).filter(Boolean))];

            const staffIds = staffList.map(s => s.id);
            const { data: deptAssigns } = await sb.from('department_assignments')
              .select('department_id, institute_id')
              .in('staff_admission_id', staffIds)
              .is('deleted_at', null);

            if (deptAssigns && deptAssigns.length > 0) {
              currentDepartmentIds = [...new Set(deptAssigns.map(d => d.department_id).filter(Boolean))];
              if (!currentInstituteId) {
                const asgInst = deptAssigns.find(d => d.institute_id);
                if (asgInst) currentInstituteId = asgInst.institute_id;
              }
            }
          }
        } catch(e) {}
      }

      // 4. Fallback to auth metadata
      if (!role) {
        const metaRole = user?.user_metadata?.role || user?.app_metadata?.role;
        if (metaRole) role = metaRole;
      }

      // 5. Fallback to email heuristic
      if (!role && user.email) {
        const emailLower = user.email.toLowerCase();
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
          const matched = savedAccounts.find(a => (a.email || '').toLowerCase() === (user.email || '').toLowerCase());
          if (matched && matched.role && matched.role.toUpperCase() !== 'NO ROLE' && matched.role.toUpperCase() !== 'UNKNOWN') {
            role = matched.role;
          }
        } catch(e) {}
      }

      if (!role || role.toUpperCase() === 'NO ROLE' || role.toUpperCase() === 'UNKNOWN') {
        role = 'SUPERADMIN';
      }

      currentRole = role;

      // system_roles is read-only via RLS on client (role already resolved from RPC/staff_admissions)

      // SECURITY GATE: Block TEACHER, STUDENT, or non-admin roles from Academic Master
      // SECURITY GATE: Block TEACHER or STUDENT accounts from Academic Master
      const ALLOWED_ACADEMIC_ROLES = ['SUPERADMIN', 'TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL', 'ADMIN', 'HOD', 'STAFF_MANAGER'];
      const upperAcademicRole = (currentRole || '').toUpperCase().trim();
      const isExplicitlyDeniedAcademic = upperAcademicRole === 'TEACHER' || upperAcademicRole === 'STUDENT';
      const isDisallowedAcademic = upperAcademicRole && upperAcademicRole !== 'NO ROLE' && !ALLOWED_ACADEMIC_ROLES.includes(upperAcademicRole);

      if (isExplicitlyDeniedAcademic || isDisallowedAcademic) {
        $('login-screen').classList.remove('hide');
        $('login-screen').style.display = '';
        $('app').style.opacity = '0';
        const err = $('login-error');
        if (err) {
          const targetPortal = upperAcademicRole === 'TEACHER' 
            ? '<br><a href="teacher.html" style="display:inline-block; margin-top:8px; padding:6px 14px; background:#4f46e5; color:#fff; border-radius:8px; text-decoration:none; font-weight:700;">Open Teacher Portal ➔</a>' 
            : (upperAcademicRole === 'STUDENT' 
                ? '<br><a href="student.html" style="display:inline-block; margin-top:8px; padding:6px 14px; background:#4f46e5; color:#fff; border-radius:8px; text-decoration:none; font-weight:700;">Open Student Portal ➔</a>' 
                : '');
          err.innerHTML = `<strong>Access Denied:</strong> ${upperAcademicRole === 'TEACHER' ? 'Teacher' : (upperAcademicRole === 'STUDENT' ? 'Student' : currentRole)} accounts are restricted on Academic Master. ${targetPortal}`;
          err.style.display = 'block';
        }
        const btn = $('btn-login');
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<i data-lucide="log-in"></i> Sign In';
          if (window.lucide) lucide.createIcons({ nodes: [btn] });
        }
        // NEVER call sb.auth.signOut() here - only logout button should log out!
        return;
      }

      if (user && user.email) {
        updateSavedAccountProfile(user.email, displayName, currentRole);
      }

      // Populate Topbar & Profile Popup UI
      const initials = displayName.split(' ').filter(Boolean).map(s => s[0]).join('').toUpperCase().slice(0, 2) || 'U';
      if ($('display-name')) $('display-name').textContent = displayName;
      if ($('display-role')) $('display-role').textContent = currentRole;
      if ($('header-avatar')) $('header-avatar').textContent = initials;
      if ($('popup-avatar')) $('popup-avatar').textContent = initials;
      if ($('popup-user-name')) $('popup-user-name').textContent = displayName;
      if ($('popup-user-role')) $('popup-user-role').textContent = currentRole;
      if ($('popup-user-email')) $('popup-user-email').textContent = user.email || '';
      if ($('popup-access-level')) $('popup-access-level').textContent = (currentRole === 'SUPERADMIN') ? 'Full System Control' : 'Academic Master';

      // Safe fallback for legacy elements if present
      if ($('sidebar-user-name')) $('sidebar-user-name').textContent = displayName;
      if ($('sidebar-user-role')) $('sidebar-user-role').textContent = currentRole;
      if ($('user-avatar')) $('user-avatar').textContent = initials;

      // Hide sidebar items based on role
      document.querySelectorAll('.only-superadmin').forEach(el => {
        el.style.display = (currentRole === 'SUPERADMIN') ? '' : 'none';
      });

      // For TRUSTEE without a fixed institute, load all their assigned institutes
      // For others with a fixed institute, only that institute
      if (!S.institutes.length) await loadInstitutes();
      setupNav(); setupEventListeners(); renderTab();
    }

    async function loadInstitutes() {
      let query = sb.from('institutes').select('id,institute_name').is('deleted_at', null).eq('is_active', true);
      if (currentRole === 'TRUSTEE' && trusteeInstituteIds.length > 0) {
        query = query.in('id', trusteeInstituteIds);
      } else if (currentRole !== 'SUPERADMIN' && currentInstituteId) {
        query = query.eq('id', currentInstituteId);
      }
      const { data } = await query;
      S.institutes = data || [];
      if (!currentInstituteId && S.institutes.length > 0) {
        currentInstituteId = S.institutes[0].id;
      }
      if (!S.sel.institute_id && S.institutes.length > 0) {
        const found = currentInstituteId && S.institutes.some(i => i.id === currentInstituteId);
        S.sel.institute_id = found ? currentInstituteId : S.institutes[0].id;
      }
    }

    let isAcademicLoggingOut = false;
    async function handleLogout() {
      if (isAcademicLoggingOut) return;
      isAcademicLoggingOut = true;

      const btns = document.querySelectorAll('#btn-logout, #topbar-logout-btn, .popup-logout-btn');
      btns.forEach(b => {
        b.disabled = true;
        b.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Logging Out...</span>';
      });

      if (typeof closeProfilePopup === 'function') closeProfilePopup();

      try {
        document.documentElement.classList.add('auth-cleared');
        document.documentElement.classList.remove('has-stored-session');
      } catch(e) {}

      if (sb && sb.auth && typeof sb.auth.signOut === 'function') {
        try {
          await Promise.race([
            sb.auth.signOut({ scope: 'local' }),
            new Promise(r => setTimeout(r, 1200))
          ]);
        } catch (e) {
          console.warn('Signout warning:', e);
        }
      }

      try {
        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && (key.includes('auth') || key.includes('token') || key.includes('supabase') || key.includes('onecollege') || key.includes('jspm'))) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach(k => localStorage.removeItem(k));
        sessionStorage.clear();
      } catch(e) {}

      window.location.replace(window.location.pathname);
    }
    window.handleLogout = handleLogout;
    $('btn-logout')?.addEventListener('click', handleLogout);
    $('topbar-logout-btn')?.addEventListener('click', handleLogout);

    // --- TOPBAR PROFILE POPUP CONTROLS ---
    function toggleProfilePopup(e) {
      if (e) e.stopPropagation();
      const popup = document.getElementById('profile-popup-card');
      const trigger = document.getElementById('topbar-profile-trigger');
      if (!popup) return;
      const isOpen = popup.classList.toggle('open');
      if (trigger) {
        trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        trigger.classList.toggle('active', isOpen);
      }
    }
    window.toggleProfilePopup = toggleProfilePopup;

    function closeProfilePopup() {
      const popup = document.getElementById('profile-popup-card');
      const trigger = document.getElementById('topbar-profile-trigger');
      if (popup && popup.classList.contains('open')) {
        popup.classList.remove('open');
        if (trigger) {
          trigger.setAttribute('aria-expanded', 'false');
          trigger.classList.remove('active');
        }
      }
    }
    window.closeProfilePopup = closeProfilePopup;

    document.addEventListener('click', (e) => {
      const container = document.getElementById('profile-dropdown-container');
      if (container && !container.contains(e.target)) {
        closeProfilePopup();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeProfilePopup();
    });

    // ================================================================
    // 5. NAV
    // ================================================================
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
        backdrop.classList.toggle('active', sidebar.classList.contains('mobile-open'));
      }
    }

    // Ensure sidebar is hidden on mobile at load, then wire buttons
    function initMobileNav() {
      const sidebar = document.querySelector('.sidebar');
      if (sidebar && window.innerWidth <= 1024) {
        sidebar.classList.remove('mobile-open');
        const backdrop = document.getElementById('sidebar-backdrop');
        if (backdrop) backdrop.classList.remove('active');
      }
      document.getElementById('mobile-menu-btn')?.addEventListener('click', () => toggleMobileSidebar(true));
      document.getElementById('sidebar-close-btn')?.addEventListener('click', () => toggleMobileSidebar(false));
      document.getElementById('sidebar-backdrop')?.addEventListener('click', () => toggleMobileSidebar(false));
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initMobileNav);
    } else {
      initMobileNav();
    }

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (window.innerWidth > 1024) toggleMobileSidebar(false);
      }, 100);
    });

    function setupNav() {

      $('sidebar-nav').addEventListener('click', e => {
        const item = e.target.closest('.nav-item');
        if (!item) return;
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        item.classList.add('active');
        S.tab = item.dataset.tab;
        S.query = ''; S.page = 1;
        $('search-input').value = '';
        renderTab();
        // Auto-close sidebar on mobile
        if (window.innerWidth <= 1024) toggleMobileSidebar(false);
      });
    }

    // ================================================================
    // 6. FILTERS (Stable – created once, shown/hidden per tab)
    // ================================================================
    const FILTER_IDS = ['institute_id', 'academic_year_id', 'department_id', 'class_id', 'semester_id', 'subject_id', 'unit_id'];
    let filterGroups = {}; // will store DOM elements by key

    function initFilterBar() {
      const bar = $('filter-bar');
      bar.innerHTML = '';
      // Create all filter groups with a container, but they will be hidden initially
      FILTER_IDS.forEach((key, idx) => {
        const h = HIERARCHY.find(x => x.key === key);
        const group = document.createElement('div');
        group.className = 'filter-group';
        group.id = `fg-${key}`;
        group.style.display = 'none'; // hidden by default
        const lbl = document.createElement('div'); lbl.className = 'filter-label'; lbl.textContent = h.label;
        const sel = document.createElement('select'); sel.className = 'filter-select'; sel.id = `f-${key}`;
        sel.dataset.key = key;
        sel.innerHTML = `<option value="">— Select ${h.label} —</option>`;
        sel.disabled = true;
        group.appendChild(lbl); group.appendChild(sel);
        if (idx > 0) { const div = document.createElement('div'); div.className = 'filter-divider'; div.id = `div-${key}`; div.style.display = 'none'; bar.appendChild(div); }
        bar.appendChild(group);
        filterGroups[key] = group;
      });
    }

    async function loadDashboardStats() {
      const els = ['departments', 'classes', 'semesters', 'subjects', 'batches', 'syllabus'];
      if (!S.sel.institute_id || !S.sel.academic_year_id) {
        els.forEach(k => { document.getElementById(`stat-${k}`).textContent = '-'; });
        return;
      }
      try {
        const { data, error } = await sb.rpc('get_dashboard_stats', {
          p_institute_id: S.sel.institute_id,
          p_academic_year_id: S.sel.academic_year_id
        });
        
        if (error) throw error;
        
        if (data) {
          document.getElementById('stat-departments').textContent = data.departments || 0;
          document.getElementById('stat-classes').textContent = data.classes || 0;
          document.getElementById('stat-semesters').textContent = data.semesters || 0;
          document.getElementById('stat-subjects').textContent = data.subjects || 0;
          document.getElementById('stat-batches').textContent = data.batches || 0;
          document.getElementById('stat-syllabus').textContent = data.syllabus_units || 0;
        }
      } catch (e) {
        console.error('Error fetching dashboard stats:', e);
      }
    }

    async function updateFilters() {
      const cfg = TABS[S.tab];
      if (!cfg) return;

      const required = [...(cfg.filters || [])];

      // Role-based auto-fill institute_id for scoped users
      const hideInstitute = currentRole !== 'SUPERADMIN' && currentRole !== 'TRUSTEE' && currentInstituteId;
      if (hideInstitute) {
        S.sel.institute_id = currentInstituteId;
      }

      // Hide all filter groups and dividers first
      FILTER_IDS.forEach(key => {
        const group = filterGroups[key];
        if (group) {
          group.style.display = 'none';
          const div = document.getElementById(`div-${key}`);
          if (div) div.style.display = 'none';
        }
      });

      // Show fixed institute label for scoped (non-TRUSTEE) users
      const fixedInstEl = document.getElementById('fixed-institute-label');
      if (fixedInstEl) fixedInstEl.style.display = 'none';

      // Determine which filters to actually show
      let visibleFilters = required;
      if (hideInstitute) {
        visibleFilters = required.filter(f => f !== 'institute_id');
      }

      // Show visible filter groups
      for (let i = 0; i < visibleFilters.length; i++) {
        const fk = visibleFilters[i];
        const group = filterGroups[fk];
        if (group) {
          group.style.display = 'flex';
          const div = document.getElementById(`div-${fk}`);
          if (div && i > 0) div.style.display = 'block';
        }
      }

      // Show fixed institute label when institute filter is hidden
      if (hideInstitute && required.includes('institute_id')) {
        if (fixedInstEl) {
          const inst = S.institutes.find(i => i.id === currentInstituteId);
          fixedInstEl.innerHTML = `<span class="filter-label">Institute</span><span class="fixed-value">${inst ? inst.institute_name : 'Loading...'}</span>`;
          fixedInstEl.style.display = 'flex';
        }
      }

      // Populate and enable each required select
      for (let i = 0; i < required.length; i++) {
        const fk = required[i];
        const sel = document.getElementById(`f-${fk}`);
        if (!sel) continue;
        const h = HIERARCHY.find(x => x.key === fk);

        let opts = [];
        if (fk === 'institute_id') {
          opts = S.institutes.map(x => ({ id: x.id, name: x.institute_name }));
          sel.disabled = false;
        } else if (h.dependsOn && S.sel[h.dependsOn]) {
          const parentVal = S.sel[h.dependsOn];
          
          let cacheKey = `${h.table}_${h.dependsOn}_${parentVal}`;
          if (fk === 'department_id' && currentDepartmentIds.length > 0) {
            cacheKey += `_${currentDepartmentIds.join(',')}`;
          }

          if (S.cache[cacheKey]) {
            opts = S.cache[cacheKey];
            if (fk === 'unit_id') {
              if (!S.cache['units_map']) S.cache['units_map'] = {};
              opts.forEach(x => { S.cache['units_map'][x.id] = x; });
            }
          } else {
            if (fk === 'unit_id') {
              const { data } = await sb.from('syllabus_units')
                .select('id,unit_no,unit_name,description,total_topics,completed_topics,current_percent,institute_id,subject_id')
                .eq('subject_id', parentVal)
                .is('deleted_at', null)
                .order('unit_no');
              if (!S.cache['units_map']) S.cache['units_map'] = {};
              opts = (data || []).map(x => {
                S.cache['units_map'][x.id] = x;
                const uDisplayName = (x.unit_name && /^(unit|module|exp|experiment|pro|pr|lab|chapter)\b/i.test(x.unit_name.trim()))
                  ? x.unit_name
                  : `Unit ${x.unit_no}${x.unit_name ? ': ' + x.unit_name : ''}`;
                return { 
                  id: x.id, 
                  name: uDisplayName, 
                  unit_no: x.unit_no, 
                  unit_name: x.unit_name,
                  description: x.description,
                  total_topics: x.total_topics,
                  completed_topics: x.completed_topics,
                  current_percent: x.current_percent,
                  institute_id: x.institute_id,
                  subject_id: x.subject_id
                };
              });
              S.cache[cacheKey] = opts;
            } else {
              let query = sb.from(h.table).select(`id,${h.nameField}`).eq(h.dependsOn, parentVal).is('deleted_at', null).order(h.nameField);
              // Scope departments for ADMIN/HOD
              if (fk === 'department_id') {
                if (currentDepartmentIds && currentDepartmentIds.length > 0) {
                  query = query.in('id', currentDepartmentIds);
                }
              }
              const { data } = await query;
              opts = (data || []).map(x => ({ id: x.id, name: x[h.nameField] }));
              S.cache[cacheKey] = opts;
            }
          }
          sel.disabled = false;
        } else {
          sel.disabled = true;
        }

        let newHtml = `<option value="">— Select ${h.label} —</option>`;
        opts.forEach(o => {
          newHtml += `<option value="${o.id}">${o.name}</option>`;
        });

        if (sel.innerHTML !== newHtml) {
          sel.innerHTML = newHtml;
        }

        const currentVal = S.sel[fk];
        if (currentVal && opts.some(o => o.id === currentVal)) {
          sel.value = currentVal;
        } else if (opts.length > 0 && (fk === 'institute_id' || fk === 'academic_year_id' || (S.tab === 'syllabus_topics' && fk === 'unit_id'))) {
          sel.value = opts[0].id;
          S.sel[fk] = opts[0].id;
        } else {
          sel.value = '';
          if (S.sel[fk]) S.sel[fk] = null;
        }
      }

      // Clear state for filters not in required list
      FILTER_IDS.forEach(key => {
        if (!required.includes(key)) {
          S.sel[key] = null;
        }
      });

      // Hide create button for ADMIN/HOD on departments tab
      const addBtn = document.getElementById('btn-add');
      if (addBtn) {
        if (S.tab === 'departments' && (currentRole === 'ADMIN' || currentRole === 'HOD')) {
          addBtn.style.display = 'none';
        } else {
          addBtn.style.display = '';
        }
      }
    }

    // Global change listener for filter selects
    $('filter-bar').addEventListener('change', async (e) => {
      const sel = e.target.closest('.filter-select');
      if (!sel) return;
      const fk = sel.dataset.key;
      const cfg = TABS[S.tab];
      if (!cfg) return;
      const required = cfg.filters || [];
      const idx = required.indexOf(fk);
      if (idx === -1) return;

      S.sel[fk] = sel.value || null;
      // Clear all subsequent filters
      for (let j = idx + 1; j < required.length; j++) {
        const nextKey = required[j];
        S.sel[nextKey] = null;
        const nextSel = document.getElementById(`f-${nextKey}`);
        if (nextSel) {
          nextSel.value = '';
          nextSel.innerHTML = `<option value="">— Select ${HIERARCHY.find(h => h.key === nextKey).label} —</option>`;
          nextSel.disabled = true;
        }
      }
      S.page = 1;
      // Re-populate dependent filters
      await updateFilters();
      if (cfg.isDashboard) {
        await loadDashboardStats();
        return;
      }
      // Refresh table
      await fetchData();
    });

    // ================================================================
    // 7. TABLE RENDERING
    // ================================================================
    async function renderTab() {
      const cfg = TABS[S.tab];
      if (!cfg) return;
      if (cfg.isDashboard) {
        // Show dashboard, hide table
        document.getElementById('view-dashboard').style.display = 'flex';
        document.getElementById('table-card').style.display = 'none';
        $('filter-bar').style.display = 'flex';
        $('page-title').textContent = cfg.title;
        $('page-sub').textContent = cfg.sub;
        await updateFilters();
        await loadDashboardStats();
        if (window.lucide) lucide.createIcons();
        return;
      }

      // Hide dashboard, show table
      document.getElementById('view-dashboard').style.display = 'none';
      document.getElementById('table-card').style.display = 'flex';
      $('filter-bar').style.display = 'flex';

      $('page-title').textContent = cfg.title;
      $('page-sub').textContent = cfg.sub;
      const addBtn = $('btn-add');
      if (addBtn) {
        if (S.tab === 'syllabus_topics') {
          addBtn.innerHTML = '<i data-lucide="plus"></i> Add Topics';
        } else if (S.tab === 'syllabus_units') {
          addBtn.innerHTML = '<i data-lucide="plus"></i> Add Unit';
        } else {
          addBtn.innerHTML = '<i data-lucide="plus"></i> Add New';
        }
      }
      const bulkBtn = $('btn-bulk-syllabus');
      if (bulkBtn) {
        if (S.tab === 'syllabus_units') {
          bulkBtn.style.display = 'inline-flex';
          bulkBtn.innerHTML = '<i data-lucide="layers"></i> <span>Bulk Unit Builder</span>';
          bulkBtn.onclick = () => openBulkSemesterUnitModal();
          if (window.lucide) lucide.createIcons({ nodes: [bulkBtn] });
        } else if (S.tab === 'syllabus_topics') {
          bulkBtn.style.display = 'inline-flex';
          bulkBtn.innerHTML = '<i data-lucide="sparkles"></i> <span>Bulk Syllabus Builder</span>';
          bulkBtn.onclick = () => openBulkMultiUnitModal();
          if (window.lucide) lucide.createIcons({ nodes: [bulkBtn] });
        } else {
          bulkBtn.style.display = 'none';
        }
      }
      await updateFilters();
      await fetchData();
    }

    async function fetchData() {
      const cfg = TABS[S.tab];
      if (!cfg || cfg.isDashboard) return;
      S.perPage = cfg.perPage || 10;
      renderSkeletons(cfg.cols.length + 1);
      $('empty-state').style.display = 'none';
      $('pagination').style.display = 'none';

      // check required filters are set
      if (S.tab === 'syllabus_topics') {
        if (!S.sel.unit_id) {
          $('tbl-head').innerHTML = '';
          $('tbl-body').innerHTML = '';
          const bannerEl = document.getElementById('topics-unit-banner');
          if (bannerEl) { bannerEl.style.display = 'none'; bannerEl.innerHTML = ''; }
          $('empty-state').style.display = 'flex';
          const emptyTitle = $('empty-state').querySelector('.empty-title');
          const emptySub = $('empty-state').querySelector('.empty-sub');
          if (emptyTitle) emptyTitle.textContent = 'Select Unit to View Topics';
          if (emptySub) emptySub.innerHTML = 'Choose a Unit from the filter bar above, or click <strong>+ Add Topics</strong> to create topics.';
          S.rows = []; S.totalRecords = 0; return;
        }
      } else if (cfg.filters.length && !cfg.filters.every(f => S.sel[f])) {
        $('tbl-head').innerHTML = '';
        $('tbl-body').innerHTML = '';
        const bannerEl = document.getElementById('topics-unit-banner');
        if (bannerEl) { bannerEl.style.display = 'none'; bannerEl.innerHTML = ''; }
        $('empty-state').style.display = 'flex';
        const emptyTitle = $('empty-state').querySelector('.empty-title');
        const emptySub = $('empty-state').querySelector('.empty-sub');
        if (emptyTitle) emptyTitle.textContent = 'No records found';
        if (emptySub) emptySub.textContent = 'Try adjusting your filters or add a new record.';
        S.rows = []; S.totalRecords = 0; return;
      }

      const selectCols = (S.tab === 'syllabus_topics') ? 'id,unit_id,institute_id,topic_no,topic_title,is_completed,completed_at,deleted_at,created_at' : ('id,' + cfg.cols.join(','));
      let q = sb.from(cfg.table).select(selectCols, { count: 'exact' });
      if (S.showDeleted) {
        q = q.not('deleted_at', 'is', null);
      } else {
        q = q.is('deleted_at', null);
      }
      q = q.order(cfg.orderField || 'created_at', { ascending: cfg.orderAsc ?? false });
      if (S.tab === 'syllabus_topics') {
        q = q.eq('unit_id', S.sel.unit_id);
      } else if (cfg.filters.length) {
        const last = cfg.filters[cfg.filters.length - 1];
        q = q.eq(last, S.sel[last]);
      }
      
      if (S.query) {
        const textCols = cfg.cols.filter(c => !['is_current', 'is_completed', 'completed_at', 'credits', 'unit_no', 'total_topics', 'completed_topics', 'current_percent', 'semester_number', 'lecture_hours', 'tutorial_hours', 'practical_hours'].includes(c));
        if (textCols.length > 0) {
          const orFilter = textCols.map(c => `${c}.ilike.%${S.query}%`).join(',');
          q = q.or(orFilter);
        }
      }

      const start = (S.page - 1) * S.perPage;
      const end = start + S.perPage - 1;
      q = q.range(start, end);

      let { data, error, count } = await q;
      if (error) { toast(error.message, 'error'); $('tbl-body').innerHTML = ''; return; }

      let rows = data || [];
      let totalCount = count || 0;

      // FAST IN-MEMORY OR DATABASE CHECK: If 0 records in syllabus_topics, check unit definition!
      if (S.tab === 'syllabus_topics' && rows.length === 0 && S.sel.unit_id && !S.showDeleted) {
        let unitObj = S.cache?.['units_map']?.[S.sel.unit_id];
        if (!unitObj) {
          try {
            const { data: u } = await sb.from('syllabus_units')
              .select('id,unit_no,unit_name,description,total_topics,completed_topics,current_percent,institute_id,subject_id')
              .eq('id', S.sel.unit_id)
              .maybeSingle();
            if (u) {
              unitObj = u;
              if (!S.cache['units_map']) S.cache['units_map'] = {};
              S.cache['units_map'][u.id] = u;
            }
          } catch(e) {}
        }

        let allDrafts = [];
        if (unitObj && unitObj.description && unitObj.description.trim()) {
          const lines = unitObj.description.split(/[\r\n]+/).map(l => l.trim()).filter(Boolean);
          if (lines.length > 0) {
            allDrafts = lines.map((l, idx) => {
              const match = l.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:-]?\s*(.*)$/);
              return {
                id: `draft_topic_${idx + 1}`,
                topic_no: match ? match[1] : `${unitObj.unit_no}.${idx + 1}`,
                topic_title: match ? (match[2].trim() || match[1]) : l,
                is_completed: false,
                completed_at: null,
                _from_unit_desc: true
              };
            });
          }
        } else if (unitObj && Number(unitObj.total_topics) > 0) {
          const cnt = Number(unitObj.total_topics);
          const uNo = unitObj.unit_no || '1';
          for (let i = 1; i <= cnt; i++) {
            allDrafts.push({
              id: `draft_topic_${i}`,
              topic_no: `${uNo}.${i}`,
              topic_title: `Topic ${uNo}.${i}`,
              is_completed: false,
              completed_at: null,
              _from_unit_desc: true
            });
          }
        }

        if (allDrafts.length > 0) {
          // Natural sort draft topics
          allDrafts.sort((a, b) => {
            const numA = parseFloat(a.topic_no) || 0;
            const numB = parseFloat(b.topic_no) || 0;
            if (numA !== numB) return numA - numB;
            return String(a.topic_no || '').localeCompare(String(b.topic_no || ''), undefined, { numeric: true });
          });
          S.allDraftRows = allDrafts;
          totalCount = allDrafts.length;
          const pStart = (S.page - 1) * S.perPage;
          rows = allDrafts.slice(pStart, pStart + S.perPage);
        } else {
          S.allDraftRows = [];
        }
      } else {
        S.allDraftRows = [];
      }

      // Natural sort topic numbers so 1.1, 1.2, ..., 1.10 are properly ordered
      if (S.tab === 'syllabus_topics' && rows.length > 0 && !rows[0]._from_unit_desc) {
        rows.sort((a, b) => {
          const numA = parseFloat(a.topic_no) || 0;
          const numB = parseFloat(b.topic_no) || 0;
          if (numA !== numB) return numA - numB;
          return String(a.topic_no || '').localeCompare(String(b.topic_no || ''), undefined, { numeric: true });
        });
      }

      S.rows = rows;
      S.totalRecords = totalCount;
      buildTableHead(cfg.cols);
      renderTableBody();
      renderPagination();
    }

    function applyFilter() {
      S.page = 1;
      fetchData();
    }

    function buildTableHead(cols) {
      $('tbl-head').innerHTML = '<tr>' +
        cols.map(c => `<th>${fmtCol(c)}</th>`).join('') +
        '<th style="text-align:right;width:90px;">Actions</th></tr>';
    }

    function renderTableBody() {
      const cfg = TABS[S.tab];
      if (!cfg || cfg.isDashboard) return;

      const bannerEl = document.getElementById('topics-unit-banner');
      if (bannerEl) {
        if (S.tab === 'syllabus_topics' && S.rows.some(r => r._from_unit_desc)) {
          bannerEl.innerHTML = `
            <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
              <div style="display:flex;align-items:center;gap:8px;font-size:13px;color:#1e40af;">
                <i data-lucide="info" style="width:18px;height:18px;color:#2563eb;flex:0 0 auto;"></i>
                <span><strong>${S.rows.length} Topics Loaded from Unit Definition:</strong> These topics exist in the unit syllabus. Click <strong>Save to Database</strong> to enable tracking.</span>
              </div>
              <button type="button" class="btn btn-primary btn-sm" onclick="saveUnitSyllabusTopics(this)" style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;padding:6px 14px;white-space:nowrap;">
                <i data-lucide="save"></i> Save to Database
              </button>
            </div>`;
          bannerEl.style.display = 'block';
          if (window.lucide) lucide.createIcons({ nodes: [bannerEl] });
        } else {
          bannerEl.style.display = 'none';
          bannerEl.innerHTML = '';
        }
      }

      if (!S.rows.length) {
        $('tbl-body').innerHTML = '';
        $('empty-state').style.display = 'flex';
        $('pagination').style.display = 'none';
        const emptyTitle = $('empty-state').querySelector('.empty-title');
        const emptySub = $('empty-state').querySelector('.empty-sub');
        if (emptyTitle && emptySub) {
          if (S.tab === 'syllabus_topics') {
            const unitObj = S.cache?.['units_map']?.[S.sel.unit_id];
            const uName = unitObj ? `Unit ${unitObj.unit_no}: ${unitObj.unit_name}` : 'this Unit';
            emptyTitle.textContent = `No Topics in ${uName}`;
            emptySub.innerHTML = `This unit currently has no subtopics. Click <strong>+ Add Topics</strong> above to create topics.`;
          } else {
            emptyTitle.textContent = 'No records found';
            emptySub.textContent = 'Try adjusting your filters or add a new record.';
          }
        }
        return;
      }
      $('empty-state').style.display = 'none';

      $('tbl-body').innerHTML = S.rows.map(row => {
        let actionsHtml = '';
        if (S.showDeleted) {
          actionsHtml = `
            <button class="btn btn-outline btn-icon btn-sm" onclick='confirmRestore("${row.id}")' title="Restore">
              <i data-lucide="rotate-ccw" style="width:13px;height:13px;"></i>
            </button>`;
        } else {
          let makeCurrentBtn = '';
          if (S.tab === 'academic_years' && !row.is_current) {
            makeCurrentBtn = `
              <button class="btn btn-outline btn-icon btn-sm" onclick='setAsCurrentYear("${row.id}")' title="Activate as Current Year" style="color:#16a34a;border-color:#bbf7d0;background:#f0fdf4;">
                <i data-lucide="check-circle" style="width:13px;height:13px;"></i>
              </button>`;
          } else if (S.tab === 'semesters' && !row.is_current) {
            makeCurrentBtn = `
              <button class="btn btn-outline btn-icon btn-sm" onclick='setAsCurrentSemester("${row.id}")' title="Activate as Current Semester" style="color:#16a34a;border-color:#bbf7d0;background:#f0fdf4;">
                <i data-lucide="check-circle" style="width:13px;height:13px;"></i>
              </button>`;
          }
          let topicsBtn = '';
          let topicToggleBtn = '';
          if (S.tab === 'syllabus_topics') {
            if (row._from_unit_desc) {
              actionsHtml = `
                <span class="badge" style="background:#e0e7ff;color:#3730a3;font-size:11px;font-weight:600;margin-right:4px;">Draft</span>
                <button class="btn btn-ghost btn-icon btn-sm" onclick='openEditDraftTopic("${row.id}")' title="Edit Topic">
                  <i data-lucide="pencil" style="width:13px;height:13px;"></i>
                </button>
                <button class="btn btn-danger btn-icon btn-sm" onclick='deleteDraftTopic("${row.id}")' title="Delete Topic">
                  <i data-lucide="trash-2" style="width:13px;height:13px;"></i>
                </button>`;
            } else {
              const isDone = !!row.is_completed;
              topicToggleBtn = `
                <button class="btn btn-outline btn-icon btn-sm" onclick='toggleTopicDirect("${row.id}", ${!isDone})' title="${isDone ? 'Mark as Pending' : 'Mark as Completed'}" style="${isDone ? 'color:#15803d;border-color:#bbf7d0;background:#f0fdf4;' : 'color:#64748b;border-color:#e2e8f0;background:#f8fafc;'}">
                  <i data-lucide="${isDone ? 'check-circle' : 'circle'}" style="width:13px;height:13px;"></i>
                </button>`;
              actionsHtml = `
                ${topicToggleBtn}
                <button class="btn btn-ghost btn-icon btn-sm" onclick='openEdit("${row.id}")' title="Edit Topic">
                  <i data-lucide="pencil" style="width:13px;height:13px;"></i>
                </button>
                <button class="btn btn-danger btn-icon btn-sm" onclick='confirmDelete("${row.id}")' title="Soft Delete Topic">
                  <i data-lucide="trash-2" style="width:13px;height:13px;"></i>
                </button>`;
            }
          } else {
            actionsHtml = `
              ${makeCurrentBtn}
              ${topicsBtn}
              <button class="btn btn-ghost btn-icon btn-sm" onclick='openEdit("${row.id}")' title="Edit">
                <i data-lucide="pencil" style="width:13px;height:13px;"></i>
              </button>
              <button class="btn btn-danger btn-icon btn-sm" onclick='confirmDelete("${row.id}")' title="Delete">
                <i data-lucide="trash-2" style="width:13px;height:13px;"></i>
              </button>`;
          }
        }
        return `
    <tr>
      ${cfg.cols.map(c => `<td>${cellValue(row[c], c, row)}</td>`).join('')}
      <td style="text-align:right;white-space:nowrap;">${actionsHtml}</td>
    </tr>`;
      }).join('');
      lucide.createIcons({ nodes: [$('tbl-body')] });
    }

    function renderSkeletons(cols) {
      $('tbl-head').innerHTML = '';
      $('tbl-body').innerHTML = Array.from({ length: 6 }, () => `<tr>${Array.from({ length: cols }, (_, i) => `<td><div class="skeleton sk-text ${i > 0 ? 'sk-short' : ''}"></div></td>`).join('')}</tr>`).join('');
    }

    function renderPagination() {
      const total = S.totalRecords || 0;
      const pages = Math.ceil(total / S.perPage) || 1;
      if (total === 0) { $('pagination').style.display = 'none'; return; }
      $('pagination').style.display = 'flex';

      const start = (S.page - 1) * S.perPage + 1;
      const end = Math.min(S.page * S.perPage, total);
      const entityLabel = (S.tab === 'syllabus_topics') ? 'topics' : 'records';
      $('pg-info').textContent = `Showing ${start}–${end} of ${total} ${entityLabel}`;
      $('btn-prev').disabled = S.page <= 1;
      $('btn-next').disabled = S.page >= pages;

      // page number buttons (show max 5)
      const container = $('pg-pages'); container.innerHTML = '';
      let from = Math.max(1, S.page - 2), to = Math.min(pages, from + 4);
      from = Math.max(1, to - 4);
      for (let p = from; p <= to; p++) {
        const b = document.createElement('button');
        b.className = 'page-btn' + (p === S.page ? ' active' : '');
        b.textContent = p;
        b.onclick = () => { S.page = p; fetchData(); };
        container.appendChild(b);
      }
    }

    // ================================================================
    
    // ================================================================
    // CSV TEMPLATE & CLIENT-SIDE IMPORT (ZERO SERVER EGRESS)
    // ================================================================
    window.downloadAcademicSample = function(tab) {
      let headers = '';
      let sample = '';
      let filename = `sample_${tab}.csv`;
      if (tab === 'departments') {
        headers = 'department_name,department_code\n';
        sample = 'Computer Engineering,COMP\nInformation Technology,IT\nMechanical Engineering,MECH\n';
      } else if (tab === 'classes') {
        headers = 'class_name\n';
        sample = 'First Year\nSecond Year\nThird Year\n';
      } else if (tab === 'semesters') {
        headers = 'semester_name,semester_number,start_date,end_date,is_current\n';
        sample = 'Semester 1,1,2024-07-01,2024-11-30,true\nSemester 2,2,2024-12-01,2025-04-30,false\n';
      } else if (tab === 'subjects') {
        headers = 'subject_name,short_name,subject_code,subject_type,subject_category,lecture_hours,tutorial_hours,practical_hours,credits\n';
        sample = 'Data Structures using C,DSU,22317,THEORY,CORE,3,0,2,4\nDatabase Management System,DMS,22319,THEORY,CORE,3,0,2,4\nProgramming in C Lab,PIC,22014,PRACTICAL,CORE,0,0,2,2\n';
      } else if (tab === 'batches') {
        headers = 'batch_name,batch_type\n';
        sample = 'Div A,THEORY\nDiv B,THEORY\nBatch A1,PRACTICAL\nBatch A2,PRACTICAL\n';
      } else if (tab === 'syllabus_units') {
        headers = 'unit_no,unit_name,description,total_topics\n';
        sample = '1,Unit 1: Introduction,Fundamentals & Overview,5\n2,Unit 2: Architecture,Core Concepts & Design,6\n';
      } else if (tab === 'syllabus_topics') {
        headers = 'topic_no,topic_title\n';
        sample = '1.1,Introduction to Concepts\n1.2,Architecture & Core Components\n1.3,Implementation Techniques\n1.4,Testing & Debugging\n1.5,Summary & Case Studies\n';
      }
      const blob = new Blob([headers + sample], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };

    window.handleAcademicCsvUpload = function(input, tab) {
      const file = input.files?.[0];
      if (!file) return;
      if (typeof Papa === 'undefined') {
        toast('CSV Parser not ready. Please refresh.', 'error');
        return;
      }
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: function(results) {
          const rows = results.data || [];
          if (!rows.length) {
            toast('No valid rows found in CSV.', 'error');
            return;
          }
          if (['departments', 'classes', 'semesters'].includes(tab)) {
            const lines = [];
            for (const r of rows) {
              if (tab === 'departments' && r.department_name) {
                lines.push(`${r.department_name.trim()} / ${(r.department_code || '').trim()}`);
              } else if (tab === 'classes' && r.class_name) {
                lines.push(r.class_name.trim());
              } else if (tab === 'semesters' && r.semester_name) {
                const sDate = r.start_date ? ` / ${r.start_date.trim()}` : '';
                const eDate = r.end_date ? ` / ${r.end_date.trim()}` : '';
                const isCurr = r.is_current !== undefined ? ` / ${r.is_current}` : '';
                lines.push(`${r.semester_name.trim()} / ${r.semester_number || 1}${sDate}${eDate}${isCurr}`);
              }
            }
            const textarea = $('f-bulk');
            if (textarea) {
              textarea.value = lines.join('\n');
              toast(`Loaded ${lines.length} items from CSV into preview.`, 'success');
            }
          } else if (tab === 'batches') {
            const c = $('dyn-rows');
            if (c) c.innerHTML = '';
            rows.forEach(r => {
              const name = r.batch_name || r.name || '';
              const type = (r.batch_type || r.type || 'THEORY').toUpperCase();
              if (name) {
                addDynRow('batches');
                const rowEls = document.querySelectorAll('#dyn-rows .dyn-row');
                const last = rowEls[rowEls.length - 1];
                if (last) {
                  last.querySelector('[name=name]').value = name;
                  last.querySelector('[name=type]').value = type === 'PRACTICAL' ? 'PRACTICAL' : 'THEORY';
                }
              }
            });
            toast(`Loaded ${rows.length} batches from CSV.`, 'success');
          } else if (tab === 'subjects') {
            const c = $('dyn-rows');
            if (c) c.innerHTML = '';
            rows.forEach(r => {
              const name = r.subject_name || r.name || '';
              const shortName = r.short_name || r.abbr || '';
              const code = r.subject_code || r.code || '';
              const type = (r.subject_type || r.type || 'THEORY').toUpperCase();
              const cat = (r.subject_category || r.category || 'CORE').toUpperCase();
              const l = (r.lecture_hours !== undefined && r.lecture_hours !== '') ? (parseInt(r.lecture_hours) || 0) : 0;
              const t = (r.tutorial_hours !== undefined && r.tutorial_hours !== '') ? (parseInt(r.tutorial_hours) || 0) : 0;
              const p = (r.practical_hours !== undefined && r.practical_hours !== '') ? (parseInt(r.practical_hours) || 0) : 0;
              const credits = (r.credits !== undefined && r.credits !== '') ? (parseInt(r.credits) || 0) : 0;
              if (name) {
                addDynRow('subjects');
                const rowEls = document.querySelectorAll('#dyn-rows .dyn-row');
                const last = rowEls[rowEls.length - 1];
                if (last) {
                  last.querySelector('[name=name]').value = name;
                  if (last.querySelector('[name=short_name]')) last.querySelector('[name=short_name]').value = shortName;
                  last.querySelector('[name=code]').value = code;
                  last.querySelector('[name=type]').value = type === 'PRACTICAL' ? 'PRACTICAL' : 'THEORY';
                  if (last.querySelector('[name=category]')) last.querySelector('[name=category]').value = cat;
                  if (last.querySelector('[name=l_hours]')) last.querySelector('[name=l_hours]').value = l;
                  if (last.querySelector('[name=t_hours]')) last.querySelector('[name=t_hours]').value = t;
                  if (last.querySelector('[name=p_hours]')) last.querySelector('[name=p_hours]').value = p;
                  if (last.querySelector('[name=credits]')) last.querySelector('[name=credits]').value = credits;
                }
              }
            });
            toast(`Loaded ${rows.length} subjects from CSV.`, 'success');
          } else if (tab === 'syllabus_units') {
            const c = $('dyn-rows');
            if (c) c.innerHTML = '';
            rows.forEach((r, idx) => {
              const uNo = r.unit_no || (idx + 1);
              const uName = r.unit_name || r.name || '';
              const uDesc = r.description || r.desc || '';
              const uTopics = r.total_topics || r.topics || 0;
              if (uName) {
                addDynRow('syllabus_units');
                const rowEls = document.querySelectorAll('#dyn-rows .dyn-row');
                const last = rowEls[rowEls.length - 1];
                if (last) {
                  last.querySelector('[name=unit_no]').value = uNo;
                  last.querySelector('[name=name]').value = uName;
                  last.querySelector('[name=desc]').value = uDesc;
                  last.querySelector('[name=topics]').value = uTopics;
                }
              }
            });
            toast(`Loaded ${rows.length} syllabus units from CSV.`, 'success');
          } else if (tab === 'syllabus_topics') {
            const c = $('dyn-rows');
            if (c) c.innerHTML = '';
            rows.forEach((r, idx) => {
              const tNo = r.topic_no || r.no || `1.${idx + 1}`;
              const tTitle = r.topic_title || r.title || r.name || '';
              if (tTitle) {
                addDynRow('syllabus_topics');
                const rowEls = document.querySelectorAll('#dyn-rows .dyn-row');
                const last = rowEls[rowEls.length - 1];
                if (last) {
                  last.querySelector('[name=topic_no]').value = tNo;
                  last.querySelector('[name=topic_title]').value = tTitle;
                }
              }
            });
            toast(`Loaded ${rows.length} topics from CSV.`, 'success');
          }
          input.value = '';
        },
        error: function(err) {
          toast('Failed to parse CSV: ' + err.message, 'error');
          input.value = '';
        }
      });
    };

    // 8. CREATE FORM
    // ================================================================
    async function buildCreateForm(tab) {

      const csvToolbar = '';

      const fks = { ...S.sel };
      const today = new Date().toISOString().split('T')[0];
      const nxt = new Date(); nxt.setFullYear(nxt.getFullYear() + 1);

      if (tab === 'institutes') return `
    <div class="form-section-title"><i data-lucide="building-2"></i> General & Institute Profile</div>
    <div class="form-grid cols-3">
      <div class="field"><label class="field-label">Institute Code <span>*</span></label><input id="f-inst-code" class="field-input" placeholder="e.g. JS11" required></div>
      <div class="field"><label class="field-label">Institute Name <span>*</span></label><input id="f-inst-name" class="field-input" placeholder="e.g. Podar School Latur" required></div>
      <div class="field"><label class="field-label">Institute Type</label>
        <select id="f-inst-type" class="field-select"><option value="SCHOOL">School</option><option value="COLLEGE" selected>College</option><option value="UNIVERSITY">University</option></select></div>
      <div class="field"><label class="field-label">Foundation Date</label><input id="f-inst-fdate" type="date" class="field-input"></div>
      <div class="field"><label class="field-label">Registration No.</label><input id="f-inst-reg" class="field-input" placeholder="REG-123"></div>
      <div class="field"><label class="field-label">GST No.</label><input id="f-inst-gst" class="field-input" placeholder="27AABCU1234D1Z"></div>
      <div class="field form-full">
        <label class="checkbox-field checked" for="f-inst-active">
          <div style="display:flex;align-items:center;gap:12px;flex:1;">
            <input type="checkbox" id="f-inst-active" checked onchange="updateCheckboxCardState(this)">
            <span class="cb-title">Active Institute Status</span>
          </div>
          <span class="toggle-status-badge badge badge-green" data-active-text="ACTIVE" style="font-weight:700;font-size:11px;padding:4px 10px;">
            <i class="fa-solid fa-circle-check" style="margin-right:4px;"></i> ACTIVE
          </span>
        </label>
      </div>
    </div>

    <div class="form-section-title"><i data-lucide="map-pin"></i> Contact & Campus Location</div>
    <div class="form-grid cols-3">
      <div class="field"><label class="field-label">Official Email</label><input id="f-inst-email" type="email" class="field-input" placeholder="info@example.com"></div>
      <div class="field"><label class="field-label">Contact Phone</label><input id="f-inst-phone" class="field-input" placeholder="+91 9876543210"></div>
      <div class="field"><label class="field-label">Official Website</label><input id="f-inst-website" type="url" class="field-input" placeholder="https://example.com"></div>
      <div class="field"><label class="field-label">City</label><input id="f-inst-city" class="field-input" placeholder="Mumbai"></div>
      <div class="field"><label class="field-label">State</label><input id="f-inst-state" class="field-input" placeholder="Maharashtra"></div>
      <div class="field"><label class="field-label">Pincode</label><input id="f-inst-pin" class="field-input" placeholder="400001"></div>
      <div class="field form-full"><label class="field-label">Full Campus Address</label><input id="f-inst-addr" class="field-input" placeholder="Street, landmark, campus area…"></div>
    </div>

    <div class="form-section-title"><i data-lucide="award"></i> Regulatory & Affiliation</div>
    <div class="form-grid cols-2">
      <div class="field"><label class="field-label">AICTE / Approval Code</label><input id="f-inst-aicte" class="field-input" placeholder="1-123456789"></div>
      <div class="field"><label class="field-label">Affiliated University</label><input id="f-inst-univ" class="field-input" placeholder="Mumbai University"></div>
    </div>`;

      if (tab === 'academic_years') return `
    <div class="form-grid cols-3">
      <div class="field"><label class="field-label">Academic Year Name <span>*</span></label><input id="f-ay-name" class="field-input" placeholder="e.g. 2024-25" required></div>
      <div class="field"><label class="field-label">Start Date</label><input id="f-ay-start" type="date" class="field-input" value="${today}"></div>
      <div class="field"><label class="field-label">End Date</label><input id="f-ay-end" type="date" class="field-input" value="${nxt.toISOString().split('T')[0]}"></div>
      <div class="field form-full">
        <label class="checkbox-field checked" for="f-ay-current">
          <div style="display:flex;align-items:center;gap:12px;flex:1;">
            <input type="checkbox" id="f-ay-current" checked onchange="updateCheckboxCardState(this)">
            <span class="cb-title">Set as Current Academic Year</span>
          </div>
          <span class="toggle-status-badge badge badge-green" data-active-text="CURRENT ACTIVE" style="font-weight:700;font-size:11px;padding:4px 10px;">
            <i class="fa-solid fa-circle-check" style="margin-right:4px;"></i> CURRENT ACTIVE
          </span>
        </label>
      </div>
    </div>`;

      if (tab === 'departments') {
        setTimeout(() => {
          if (typeof renderDeptPresetList === 'function') {
            renderDeptPresetList('msbte_polytechnic');
          }
          if (typeof lucide !== 'undefined' && lucide.createIcons) {
            lucide.createIcons();
          }
        }, 20);

        return `
      <div class="dept-builder-grid" style="margin-top:0;">
        <!-- LEFT: PRESET SELECTOR & MULTI-SELECT -->
        <div class="dept-preset-panel">
          <div class="dept-preset-header">
            <label style="font-size:12px; font-weight:700; color:#334155; display:flex; align-items:center; gap:6px;">
              <i data-lucide="layers" style="width:14px;height:14px;color:var(--blue);"></i>
              Select Board / Stream:
            </label>
            <select id="dept-preset-select" class="field-select" style="height:32px; padding:0 10px; font-size:12px; max-width:260px;" onchange="changeDeptPreset(this.value)">
              <option value="msbte_polytechnic" selected>MSBTE Polytechnic (Diploma)</option>
              <option value="engineering_degree">Engineering Degree (B.Tech / B.E.)</option>
              <option value="senior_college">Senior College (Arts / Sci / Comm / BCA)</option>
              <option value="pharmacy_medical">Pharmacy & Medical Sciences</option>
            </select>
          </div>

          <input type="text" id="dept-preset-search" class="dept-search-input" placeholder="🔍 Search department or code (e.g. Computer, CO, ME)..." oninput="filterDeptPresets(this.value)">

          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; font-size:11.5px;">
            <div style="color:#64748b;"><span id="dept-preset-count">0</span> departments available</div>
            <div style="display:flex; gap:8px;">
              <a href="javascript:void(0)" onclick="selectAllPresetDepts(true)" style="color:var(--blue); font-weight:600; text-decoration:none;">Select All</a>
              <span style="color:#cbd5e1">|</span>
              <a href="javascript:void(0)" onclick="selectAllPresetDepts(false)" style="color:#64748b; font-weight:600; text-decoration:none;">Clear</a>
            </div>
          </div>

          <div id="dept-preset-list" class="dept-list-scroll">
            <!-- Rendered dynamically -->
          </div>

          <div class="dept-actions-bar" style="padding-top:10px;">
            <span style="font-size:12px; font-weight:600; color:#16a34a; display:flex; align-items:center; gap:5px;">
              <i data-lucide="check-check" style="width:14px;height:14px;color:#16a34a;"></i> Auto-syncs directly to list
            </span>
            <span style="font-size:12px; font-weight:700; color:#2563eb;" id="dept-selected-count">0 selected</span>
          </div>
        </div>

        <!-- RIGHT: FINAL LIST QUEUE & TEXTAREA -->
        <div style="display:flex; flex-direction:column; height:100%;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <label class="field-label" style="font-weight:700; margin:0;">
              Departments to Create <span style="font-weight:400; color:#64748b;">(one per line)</span>
            </label>
            <span class="badge badge-blue" id="dept-queue-badge" style="font-size:11px;">0 ready</span>
          </div>
          <div style="margin-bottom:8px; padding:8px 12px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; font-size:11.5px; color:#1e40af; display:flex; align-items:center; justify-content:space-between;">
            <span>Format: <strong>DEPARTMENT NAME / CODE</strong> (edit or type below anytime)</span>
            <span style="color:#2563eb; font-weight:600;">Click Save Record when done ➔</span>
          </div>
          <textarea id="f-bulk" class="field-input field-textarea" rows="14" style="flex:1; min-height:360px; font-family:monospace; font-size:13.5px; line-height:1.6;" placeholder="Computer Engineering / CO&#10;Mechanical Engineering / ME&#10;Civil Engineering / CE&#10;Electronics & Telecommunication Engineering / EJ" oninput="updateDeptQueueBadge()"></textarea>
        </div>
      </div>`;
      }

      if (tab === 'classes') {
        let deptChecks = '<div style="font-size:12px; color:var(--text-muted); margin-bottom:10px;">No departments found for the selected year. Create departments first.</div>';

        if (S.sel.institute_id && S.sel.academic_year_id) {
          let query = sb.from('departments')
            .select('id, department_name')
            .eq('institute_id', S.sel.institute_id)
            .eq('academic_year_id', S.sel.academic_year_id)
            .is('deleted_at', null)
            .order('department_name');

          let skipQuery = false;
          if (currentRole === 'ADMIN' || currentRole === 'HOD') {
            if (currentDepartmentIds && currentDepartmentIds.length > 0) {
              query = query.in('id', currentDepartmentIds);
            } else {
              skipQuery = true;
            }
          }

          let depts = [];
          if (!skipQuery) {
            const { data } = await query;
            depts = data || [];
          }

          if (depts && depts.length > 0) {
            const cbs = depts.map(d => `<label style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" name="target_departments" value="${d.id}"> ${d.department_name}</label>`).join('');
            deptChecks = `
          <div style="margin-bottom:12px;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
            <div style="font-size:12px;font-weight:600;margin-bottom:8px">Create in Departments:</div>
            <div style="display:flex;gap:12px;flex-wrap:wrap;max-height:150px;overflow-y:auto;">
              ${cbs}
            </div>
          </div>
        `;
          }
        }

        return `
      ${deptChecks}
      <div class="quick-fill-bar">
        <div class="quick-fill-label">Quick Fill</div>
        <span class="chip" onclick="$('f-bulk').value='FY\\nSY'">FY / SY</span>
        <span class="chip" onclick="$('f-bulk').value='FY\\nSY\\nTY'">FY / SY / TY</span>
        <span class="chip" onclick="$('f-bulk').value='FE\\nSE\\nTE\\nBE'">FE / SE / TE / BE</span>
        <span class="chip" onclick="$('f-bulk').value='1st Year\\n2nd Year\\n3rd Year\\n4th Year'">1st – 4th Year</span>
        <span class="chip" onclick="$('f-bulk').value='1st Std\\n2nd Std\\n3rd Std\\n4th Std\\n5th Std\\n6th Std\\n7th Std\\n8th Std\\n9th Std\\n10th Std'">1st – 10th Std</span>
      </div>
      <textarea id="f-bulk" class="field-input field-textarea" rows="12" style="font-family:monospace;font-size:13.5px;line-height:1.6;" placeholder="First Year&#10;Second Year&#10;Third Year"></textarea>
      <div style="margin: 10px 0 6px 0;">
        <label class="checkbox-field checked" for="f-auto-semesters" style="background:#eff6ff; border-color:#bfdbfe;">
          <div style="display:flex; align-items:center; gap:10px; flex:1;">
            <input type="checkbox" id="f-auto-semesters" checked onchange="updateCheckboxCardState(this)" style="accent-color:#2563eb;">
            <span class="cb-title" style="color:#1e40af; font-size:13px;">Automatically generate 2 Semesters per class (Sem 1 & 2 for FY, Sem 3 & 4 for SY, etc.)</span>
          </div>
          <span class="toggle-status-badge badge badge-blue" data-active-text="AUTO GENERATE" style="font-weight:700; font-size:11px;">AUTO GENERATE</span>
        </label>
      </div>
      <div class="bulk-hint">Enter one class name per line. These will be created in ALL selected departments above.</div>`;
      }

      if (tab === 'semesters') {
        let classChecks = '<div style="font-size:12px; color:var(--text-muted); margin-bottom:10px;">No classes found for the selected department. Create classes first.</div>';

        if (S.sel.institute_id && S.sel.department_id) {
          const { data: cls } = await sb.from('classes')
            .select('id, class_name')
            .eq('institute_id', S.sel.institute_id)
            .eq('department_id', S.sel.department_id)
            .is('deleted_at', null)
            .order('class_name');

          if (cls && cls.length > 0) {
            const cbs = cls.map(c => `<label style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" name="target_classes" value="${c.id}" data-name="${c.class_name.replace(/"/g, '&quot;')}"> ${c.class_name}</label>`).join('');
            classChecks = `
          <div style="margin-bottom:12px;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
            <div style="font-size:12px;font-weight:600;margin-bottom:8px">Create in Classes:</div>
            <div style="display:flex;gap:12px;flex-wrap:wrap;max-height:150px;overflow-y:auto;">
              ${cbs}
            </div>
          </div>
        `;
          }
        }

        return `
      ${classChecks}
      <div class="quick-fill-bar">
        <div class="quick-fill-label">Quick Fill</div>
        <span class="chip" onclick="$('f-bulk').value='Semester 1 / 1\\nSemester 2 / 2'">1-2 Sem</span>
        <span class="chip" onclick="$('f-bulk').value='Semester 3 / 3\\nSemester 4 / 4'">3-4 Sem</span>
        <span class="chip" onclick="$('f-bulk').value='Semester 5 / 5\\nSemester 6 / 6'">5-6 Sem</span>
        <span class="chip" onclick="$('f-bulk').value='FY: Semester 1 / 1, Semester 2 / 2\\nSY: Semester 3 / 3, Semester 4 / 4'">FY/SY Map</span>
        <span class="chip" onclick="$('f-bulk').value='FY: Semester 1 / 1, Semester 2 / 2\\nSY: Semester 3 / 3, Semester 4 / 4\\nTY: Semester 5 / 5, Semester 6 / 6'">FY/SY/TY Map</span>
        <span class="chip" onclick="$('f-bulk').value='First Year: Semester 1 / 1, Semester 2 / 2\\nSecond Year: Semester 3 / 3, Semester 4 / 4'">1st-2nd Yr Map</span>
        <span class="chip" onclick="$('f-bulk').value='First Year: Semester 1 / 1, Semester 2 / 2\\nSecond Year: Semester 3 / 3, Semester 4 / 4\\nThird Year: Semester 5 / 5, Semester 6 / 6'">1st-3rd Yr Map</span>
      </div>
      <textarea id="f-bulk" class="field-input field-textarea" rows="12" style="font-family:monospace;font-size:13.5px;line-height:1.6;" placeholder="Semester 1 / 1&#10;Semester 2 / 2&#10;OR&#10;FY: Semester 1 / 1, Semester 2 / 2"></textarea>
      <div class="bulk-hint">Format: <strong>Semester Name / Number</strong>. Use <code>Class: Sem/Num, Sem/Num</code> for smart mapping.</div>`;
      }

      // Dynamic rows: batches, subjects, syllabus_units
      let extra = '';
      if (tab === 'subjects') {
        extra = `
    <!-- Section 2: File Upload (CSV) - hidden by default -->
    <div id="subj-sec-upload" style="display:none; margin-bottom:18px;">
      <div style="background:#f8fafc; border:2px dashed #cbd5e1; border-radius:14px; padding:32px 24px; text-align:center;">
        <div style="width:48px; height:48px; border-radius:12px; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; margin:0 auto 12px auto; box-shadow:0 2px 8px rgba(37,99,235,0.12);">
          <i data-lucide="upload-cloud" style="width:24px; height:24px;"></i>
        </div>
        <div style="font-size:15px; font-weight:800; color:#0f172a; margin-bottom:4px;">Bulk Upload Subjects via CSV</div>
        <div style="font-size:12px; color:#64748b; max-width:460px; margin:0 auto 18px auto; line-height:1.5;">
          Download our formatted CSV template, fill in your subjects (Theory & Practical Labs), and upload it here. Records will be loaded instantly into the table with L-T-P ready to review and save.
        </div>
        <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap; margin-bottom:16px;">
          <button type="button" class="btn btn-outline btn-sm" onclick="downloadAcademicSample('subjects')" style="padding:8px 16px; font-size:12px; font-weight:700; background:white;">
            <i data-lucide="download" style="width:14px; height:14px;"></i> Download Sample CSV
          </button>
          <label class="btn btn-primary btn-sm" style="padding:8px 18px; font-size:12px; font-weight:700; cursor:pointer; background:linear-gradient(135deg, #0284c7, #4f46e5); border:none; display:inline-flex; align-items:center; gap:6px;">
            <i data-lucide="file-up" style="width:14px; height:14px;"></i> Choose CSV File
            <input type="file" accept=".csv" style="display:none;" onchange="handleSubjectCsvUploadAndSwitch(this)">
          </label>
        </div>
        <div style="font-size:11px; color:#94a3b8; font-family:monospace;">
          Columns: subject_name, short_name, subject_code, subject_type, subject_category, lecture_hours, tutorial_hours, practical_hours, credits
        </div>
      </div>
    </div>

    <!-- Section 1: Manual Bulk Entry Header -->
    <div id="subj-sec-manual">
      <!-- Quick Practical Format Selector Toolbar -->
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; padding:8px 14px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; flex-wrap:wrap; gap:8px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:11.5px; font-weight:700; color:#334155; display:flex; align-items:center; gap:5px;">
            <i data-lucide="copy-plus" style="width:14px; height:14px; color:#4f46e5;"></i> Practical Duplicate (+):
          </span>
          <div id="subj-pr-suffix-pills" style="display:flex; gap:3px; background:#e2e8f0; padding:2px; border-radius:8px;">
            <button type="button" class="pr-suffix-btn" data-sfx="(PR)" onclick="setSubjectPracticalSuffix('(PR)')" style="border:none; background:#4f46e5; color:white; font-size:11px; font-weight:800; padding:3px 10px; border-radius:6px; cursor:pointer; transition:all 0.15s ease; box-shadow:0 1px 3px rgba(79,70,229,0.3);">(PR)</button>
            <button type="button" class="pr-suffix-btn" data-sfx="Lab" onclick="setSubjectPracticalSuffix('Lab')" style="border:none; background:transparent; color:#475569; font-size:11px; font-weight:600; padding:3px 10px; border-radius:6px; cursor:pointer; transition:all 0.15s ease;">Lab</button>
            <button type="button" class="pr-suffix-btn" data-sfx="PR" onclick="setSubjectPracticalSuffix('PR')" style="border:none; background:transparent; color:#475569; font-size:11px; font-weight:600; padding:3px 10px; border-radius:6px; cursor:pointer; transition:all 0.15s ease;">PR</button>
            <button type="button" class="pr-suffix-btn" data-sfx="Practical" onclick="setSubjectPracticalSuffix('Practical')" style="border:none; background:transparent; color:#475569; font-size:11px; font-weight:600; padding:3px 10px; border-radius:6px; cursor:pointer; transition:all 0.15s ease;">Practical</button>
          </div>
        </div>
        <div style="font-size:11.5px; color:#64748b;">
          Works with full names (<em>Physics</em>) & abbreviations (<em>OSY</em>, <em>STE</em>)
        </div>
      </div>

      <div class="dyn-header-row">
        <span style="flex:2;">Subject Name</span>
        <span style="flex:0 0 80px;">Abbr</span>
        <span style="flex:1;">Code</span>
        <span style="flex:0 0 95px;">Type</span>
        <span style="flex:0 0 110px;">Category</span>
        <span style="flex:0 0 55px;" title="Lecture Hours/Week (Default: 0)">L (0)</span>
        <span style="flex:0 0 55px;" title="Tutorial Hours/Week (Default: 0)">T (0)</span>
        <span style="flex:0 0 55px;" title="Practical Hours/Week (Default: 0)">P (0)</span>
        <span style="flex:0 0 65px;" title="Credits (Default: 0)">Credits (0)</span>
        <span style="width:74px;"></span>
      </div>
    </div>`;
      }
      if (tab === 'batches') {
        extra = `
    <!-- 1-Click University / Institute Presets -->
    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:12px 16px; margin-bottom:14px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
        <div style="font-size:12px; font-weight:800; color:#1e293b; display:flex; align-items:center; gap:6px;">
          <i data-lucide="sparkles" style="width:15px; height:15px; color:#4f46e5;"></i>
          <span>1-Click Institute Presets (Theory + Practicals)</span>
        </div>
        <span style="font-size:11px; color:#64748b;">Instant setup for any college naming pattern</span>
      </div>

      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        <!-- Preset 1: User's Institute Style -->
        <button type="button" class="btn btn-outline btn-sm" onclick="applyBatchPreset('div_batch_abc')" style="background:white; font-size:11.5px; font-weight:700; padding:6px 12px; border-radius:8px; border-color:#cbd5e1; display:flex; align-items:center; gap:5px;">
          <i data-lucide="layers" style="width:13px; height:13px; color:#0284c7;"></i>
          <span>Div A + Batch A, B, C</span>
        </button>

        <!-- Preset 2: MSBTE / SPPU Sub-Batches -->
        <button type="button" class="btn btn-outline btn-sm" onclick="applyBatchPreset('div_a123')" style="background:white; font-size:11.5px; font-weight:700; padding:6px 12px; border-radius:8px; border-color:#cbd5e1; display:flex; align-items:center; gap:5px;">
          <i data-lucide="layers" style="width:13px; height:13px; color:#4f46e5;"></i>
          <span>Div A + A1, A2, A3</span>
        </button>

        <!-- Preset 3: Div A & B Dual Division -->
        <button type="button" class="btn btn-outline btn-sm" onclick="applyBatchPreset('dual_div_sub')" style="background:white; font-size:11.5px; font-weight:700; padding:6px 12px; border-radius:8px; border-color:#cbd5e1; display:flex; align-items:center; gap:5px;">
          <i data-lucide="layers" style="width:13px; height:13px; color:#059669;"></i>
          <span>Dual Div: Div A (A1..A3) & Div B (B1..B3)</span>
        </button>

        <!-- Preset 4: Section + Batch 1, 2, 3 -->
        <button type="button" class="btn btn-outline btn-sm" onclick="applyBatchPreset('sec_batch123')" style="background:white; font-size:11.5px; font-weight:700; padding:6px 12px; border-radius:8px; border-color:#cbd5e1; display:flex; align-items:center; gap:5px;">
          <i data-lucide="layers" style="width:13px; height:13px; color:#d97706;"></i>
          <span>Section A + Batch 1, 2, 3</span>
        </button>

        <!-- Preset 5: Simple B1, B2, B3 -->
        <button type="button" class="btn btn-outline btn-sm" onclick="applyBatchPreset('simple_b123')" style="background:white; font-size:11.5px; font-weight:700; padding:6px 12px; border-radius:8px; border-color:#cbd5e1; display:flex; align-items:center; gap:5px;">
          <i data-lucide="layers" style="width:13px; height:13px; color:#64748b;"></i>
          <span>Div A + B1, B2, B3</span>
        </button>
      </div>
    </div>

    <!-- Quick Add Single Chip bar -->
    <div class="quick-fill-bar" style="margin-bottom:12px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
      <div class="quick-fill-label" style="font-weight:700; font-size:11.5px; color:#475569;">+ Add Single:</div>
      <span class="chip" onclick="fillBatch('Div A', 'THEORY')" style="font-weight:700;">+ Div A (TH)</span>
      <span class="chip" onclick="fillBatch('Div B', 'THEORY')" style="font-weight:700;">+ Div B (TH)</span>
      <span class="chip" onclick="fillBatch('Batch A', 'PRACTICAL')" style="color:#047857; border-color:#a7f3d0; background:#ecfdf5; font-weight:700;">+ Batch A (PR)</span>
      <span class="chip" onclick="fillBatch('Batch B', 'PRACTICAL')" style="color:#047857; border-color:#a7f3d0; background:#ecfdf5; font-weight:700;">+ Batch B (PR)</span>
      <span class="chip" onclick="fillBatch('Batch C', 'PRACTICAL')" style="color:#047857; border-color:#a7f3d0; background:#ecfdf5; font-weight:700;">+ Batch C (PR)</span>
      <span class="chip" onclick="fillBatch('A1', 'PRACTICAL')" style="color:#3730a3; border-color:#c7d2fe; background:#eef2ff; font-weight:700;">+ A1 (PR)</span>
      <span class="chip" onclick="fillBatch('A2', 'PRACTICAL')" style="color:#3730a3; border-color:#c7d2fe; background:#eef2ff; font-weight:700;">+ A2 (PR)</span>
      <span class="chip" onclick="fillBatch('A3', 'PRACTICAL')" style="color:#3730a3; border-color:#c7d2fe; background:#eef2ff; font-weight:700;">+ A3 (PR)</span>
    </div>

    <div class="dyn-header-row">
      <span style="flex:2;">Batch / Division Name</span>
      <span style="flex:1;">Type</span>
      <span style="width:36px;"></span>
    </div>`;
      }
      if (tab === 'syllabus_units') {
        extra = `
    <div style="margin-bottom:14px;padding:14px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
      <div>
        <div style="font-weight:800;color:#0369a1;font-size:13.5px;"><i data-lucide="layers" style="width:16px;height:16px;display:inline;margin-right:4px;"></i> Bulk Semester Unit Builder</div>
        <div style="font-size:12px;color:#0284c7;margin-top:2px;">Create units across all subjects in this semester with + and - steppers & zero duplicates.</div>
      </div>
      <button type="button" class="btn btn-primary btn-sm" onclick="closeModal('create-modal'); openBulkSemesterUnitModal();" style="background:linear-gradient(135deg,#0284c7,#4f46e5); border:none; font-weight:800;">
        <i data-lucide="sparkles"></i> Open Bulk Unit Matrix
      </button>
    </div>
    <div class="dyn-header-row">
      <span style="flex:0 0 75px;">Unit #</span>
      <span style="flex:1.4;">Unit Title</span>
      <span style="flex:2.2;">Subtopics (1.1, 1.2, 1.3... per line)</span>
      <span style="flex:0 0 75px;">Topics</span>
      <span style="width:36px;"></span>
    </div>`;
      }
      if (tab === 'syllabus_topics') {
        let allUnits = [];
        if (S.sel.subject_id) {
          const { data } = await sb.from('syllabus_units')
            .select('id, unit_no, unit_name, total_topics')
            .eq('subject_id', S.sel.subject_id)
            .is('deleted_at', null)
            .order('unit_no');
          allUnits = data || [];
        }

        if (allUnits.length > 0) {
          if (!S.cache['units_map']) S.cache['units_map'] = {};
          allUnits.forEach(u => { S.cache['units_map'][u.id] = u; });
          if (!S.sel.unit_id || !allUnits.some(u => u.id === S.sel.unit_id)) {
            S.sel.unit_id = allUnits[0].id;
            const fUnit = document.getElementById('f-unit_id');
            if (fUnit) fUnit.value = allUnits[0].id;
          }
        }

        const unitOptions = (allUnits.length > 0) 
          ? allUnits.map(u => `<option value="${u.id}" ${u.id === S.sel.unit_id ? 'selected' : ''}>Unit ${u.unit_no}: ${u.unit_name} (${u.total_topics || 0} Topics)</option>`).join('')
          : '<option value="">No units found for this subject. Please create units first.</option>';

        extra = `
    <div style="margin-bottom:14px;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
      <div style="flex:1;min-width:260px;">
        <label class="field-label" style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;display:block;">Select Syllabus Unit</label>
        <select id="modal-select-unit" class="field-select" style="height:36px;font-weight:600;" onchange="onModalUnitChange(this.value)">
          ${unitOptions}
        </select>
      </div>
      <div style="font-size:12px;color:#64748b;align-self:flex-end;margin-bottom:4px;">Topics will be created and linked directly to this unit in the database</div>
    </div>
    <div class="quick-fill-bar" style="margin-bottom:14px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
      <div class="quick-fill-label" style="font-weight:700;color:#1e40af;"><i data-lucide="zap" style="width:13px;height:13px;display:inline;margin-right:4px;"></i> Quick Generate Subtopics:</div>
      <span class="chip" onclick="generateTopics(3)">3 Topics</span>
      <span class="chip" onclick="generateTopics(4)">4 Topics</span>
      <span class="chip" onclick="generateTopics(5)" style="background:#eff6ff;color:#1d4ed8;border-color:#bfdbfe;font-weight:700;">⚡ 5 Topics</span>
      <span class="chip" onclick="generateTopics(6)">6 Topics</span>
      <span class="chip" onclick="generateTopics(8)">8 Topics</span>
      <span class="chip" onclick="generateTopics(10)">10 Topics</span>
      <span class="chip" onclick="generateTopics(12)">12 Topics</span>
      <div style="display:flex;align-items:center;gap:6px;margin-left:auto;">
        <span style="font-size:12px;color:#64748b;">Custom:</span>
        <input type="number" id="custom-topic-count" min="1" max="50" value="5" class="field-input" style="width:58px;height:28px;padding:2px 6px;text-align:center;font-weight:600;">
        <button type="button" class="btn btn-outline btn-sm" onclick="generateTopics(parseInt(document.getElementById('custom-topic-count').value)||5)" style="height:28px;padding:0 10px;font-size:12px;">
          <i data-lucide="zap" style="width:12px;height:12px;"></i> Generate
        </button>
      </div>
    </div>
    <div class="dyn-header-row">
      <span style="flex:0 0 110px;">Topic #</span>
      <span style="flex:2.5;">Topic Title / Subtopic Name</span>
      <span style="width:36px;"></span>
    </div>`;
      }
      return `${extra}<div id="dyn-rows"></div>
    <div id="dyn-rows-actions" style="display:flex; align-items:center; gap:8px; margin-top:10px; flex-wrap:wrap;">
      <button type="button" class="add-row-btn" onclick="addDynRow('${tab}')" style="margin-top:0;">
        <i data-lucide="plus"></i> Add Row
      </button>
      ${tab === 'subjects' ? `
        <button type="button" class="btn btn-outline btn-sm" onclick="addMultipleSubjectRows(3)" style="font-size:12px; font-weight:700; height:36px; padding:0 12px; border-radius:8px;">+3 Rows</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="addMultipleSubjectRows(5)" style="font-size:12px; font-weight:700; height:36px; padding:0 12px; border-radius:8px;">+5 Rows</button>
      ` : ''}
      ${tab === 'batches' ? `
        <button type="button" class="btn btn-outline btn-sm" onclick="addCustomBatchRow('THEORY')" style="font-size:12px; font-weight:700; height:36px; padding:0 12px; border-radius:8px; color:#0369a1; border-color:#bae6fd; background:#f0f9ff; display:inline-flex; align-items:center; gap:5px;">
          <i data-lucide="plus-circle" style="width:13px;height:13px;"></i> + Theory Division
        </button>
        <button type="button" class="btn btn-outline btn-sm" onclick="addCustomBatchRow('PRACTICAL')" style="font-size:12px; font-weight:700; height:36px; padding:0 12px; border-radius:8px; color:#047857; border-color:#a7f3d0; background:#ecfdf5; display:inline-flex; align-items:center; gap:5px;">
          <i data-lucide="plus-circle" style="width:13px;height:13px;"></i> + Practical Batch
        </button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="clearAllBatchRows()" style="font-size:12px; font-weight:600; color:#ef4444; height:36px; margin-left:auto;">
          Clear All
        </button>
      ` : ''}
    </div>`;
    }

    window.switchSubjectAddSection = function(mode) {
      const manualBtn = document.getElementById('subj-tab-manual-btn');
      const uploadBtn = document.getElementById('subj-tab-upload-btn');
      const manualSec = document.getElementById('subj-sec-manual');
      const uploadSec = document.getElementById('subj-sec-upload');
      const dynRows = document.getElementById('dyn-rows');
      const dynActions = document.getElementById('dyn-rows-actions');

      if (mode === 'upload') {
        if (manualBtn) { manualBtn.style.background = 'transparent'; manualBtn.style.color = '#64748b'; manualBtn.style.boxShadow = 'none'; }
        if (uploadBtn) { uploadBtn.style.background = 'white'; uploadBtn.style.color = '#0f172a'; uploadBtn.style.boxShadow = '0 1px 3px rgba(0,0,0,0.08)'; }
        if (manualSec) manualSec.style.display = 'none';
        if (dynRows) dynRows.style.display = 'none';
        if (dynActions) dynActions.style.display = 'none';
        if (uploadSec) uploadSec.style.display = 'block';
      } else {
        if (manualBtn) { manualBtn.style.background = 'white'; manualBtn.style.color = '#0f172a'; manualBtn.style.boxShadow = '0 1px 3px rgba(0,0,0,0.08)'; }
        if (uploadBtn) { uploadBtn.style.background = 'transparent'; uploadBtn.style.color = '#64748b'; uploadBtn.style.boxShadow = 'none'; }
        if (manualSec) manualSec.style.display = 'block';
        if (dynRows) dynRows.style.display = 'block';
        if (dynActions) dynActions.style.display = 'flex';
        if (uploadSec) uploadSec.style.display = 'none';
      }
      if (window.lucide) lucide.createIcons();
    };

    window.addMultipleSubjectRows = function(n) {
      for (let i = 0; i < n; i++) {
        addDynRow('subjects');
      }
    };

    window.handleSubjectCsvUploadAndSwitch = function(input) {
      handleAcademicCsvUpload(input, 'subjects');
      switchSubjectAddSection('manual');
    };

    window.applyBatchPreset = function(presetKey) {
      const c = $('dyn-rows');
      if (!c) return;
      c.innerHTML = '';

      let items = [];
      if (presetKey === 'div_batch_abc') {
        // User's Institute Style: Div A (Theory) + Batch A, B, C (Practical)
        items = [
          { name: 'Div A', type: 'THEORY' },
          { name: 'Batch A', type: 'PRACTICAL' },
          { name: 'Batch B', type: 'PRACTICAL' },
          { name: 'Batch C', type: 'PRACTICAL' }
        ];
        toast('Applied Div A + Batch A, B, C preset', 'success');
      } else if (presetKey === 'div_a123') {
        // MSBTE / SPPU Style: Div A (Theory) + A1, A2, A3 (Practical)
        items = [
          { name: 'Div A', type: 'THEORY' },
          { name: 'A1', type: 'PRACTICAL' },
          { name: 'A2', type: 'PRACTICAL' },
          { name: 'A3', type: 'PRACTICAL' }
        ];
        toast('Applied Div A + A1, A2, A3 preset', 'success');
      } else if (presetKey === 'dual_div_sub') {
        // Dual Division: Div A + A1..A3, Div B + B1..B3
        items = [
          { name: 'Div A', type: 'THEORY' },
          { name: 'A1', type: 'PRACTICAL' },
          { name: 'A2', type: 'PRACTICAL' },
          { name: 'A3', type: 'PRACTICAL' },
          { name: 'Div B', type: 'THEORY' },
          { name: 'B1', type: 'PRACTICAL' },
          { name: 'B2', type: 'PRACTICAL' },
          { name: 'B3', type: 'PRACTICAL' }
        ];
        toast('Applied Dual Division (Div A & B) preset', 'success');
      } else if (presetKey === 'sec_batch123') {
        // Section & Batches: Section A + Batch 1, 2, 3
        items = [
          { name: 'Section A', type: 'THEORY' },
          { name: 'Batch 1', type: 'PRACTICAL' },
          { name: 'Batch 2', type: 'PRACTICAL' },
          { name: 'Batch 3', type: 'PRACTICAL' }
        ];
        toast('Applied Section A + Batch 1, 2, 3 preset', 'success');
      } else if (presetKey === 'simple_b123') {
        // Single Division: Div A + B1, B2, B3
        items = [
          { name: 'Div A', type: 'THEORY' },
          { name: 'B1', type: 'PRACTICAL' },
          { name: 'B2', type: 'PRACTICAL' },
          { name: 'B3', type: 'PRACTICAL' }
        ];
        toast('Applied Div A + B1, B2, B3 preset', 'success');
      }

      items.forEach(it => {
        addDynRow('batches');
        const rows = document.querySelectorAll('#dyn-rows .dyn-row');
        const last = rows[rows.length - 1];
        if (last) {
          const nameInput = last.querySelector('[name=name]');
          const typeSelect = last.querySelector('[name=type]');
          if (nameInput) nameInput.value = it.name;
          if (typeSelect) typeSelect.value = it.type;
        }
      });
    };

    window.addCustomBatchRow = function(type) {
      addDynRow('batches');
      const rows = document.querySelectorAll('#dyn-rows .dyn-row');
      const last = rows[rows.length - 1];
      if (last) {
        const typeSelect = last.querySelector('[name=type]');
        if (typeSelect) typeSelect.value = type;
        const nameInput = last.querySelector('[name=name]');
        if (nameInput) {
          const count = Array.from(rows).filter(r => r.querySelector('[name=type]')?.value === type).length;
          if (type === 'THEORY') {
            const letter = String.fromCharCode(64 + count);
            nameInput.value = `Div ${letter}`;
          } else {
            nameInput.value = `Batch ${String.fromCharCode(64 + count)}`;
          }
          nameInput.focus();
        }
      }
    };

    window.clearAllBatchRows = function() {
      const c = $('dyn-rows');
      if (c) c.innerHTML = '';
      addDynRow('batches');
    };

    window.fillBatch = function (name, type) {
      let rows = Array.from(document.querySelectorAll('#dyn-rows .dyn-row'));
      let targetRow = rows.find(r => !r.querySelector('[name=name]').value);
      if (!targetRow) {
        addDynRow('batches');
        rows = Array.from(document.querySelectorAll('#dyn-rows .dyn-row'));
        targetRow = rows[rows.length - 1];
      }
      targetRow.querySelector('[name=name]').value = name;
      targetRow.querySelector('[name=type]').value = type;
    };

    window._subjectPracticalSuffix = '(PR)';

    window.setSubjectPracticalSuffix = function(sfx) {
      window._subjectPracticalSuffix = sfx;
      document.querySelectorAll('.pr-suffix-btn').forEach(b => {
        if (b.dataset.sfx === sfx) {
          b.style.background = '#4f46e5';
          b.style.color = '#ffffff';
          b.style.fontWeight = '800';
          b.style.boxShadow = '0 1px 3px rgba(79,70,229,0.3)';
        } else {
          b.style.background = 'transparent';
          b.style.color = '#475569';
          b.style.fontWeight = '600';
          b.style.boxShadow = 'none';
        }
      });
    };

    window.onSubjectNameInput = function(input) {
      const val = (input.value || '').trim();
      const row = input.closest('.dyn-row');
      if (!row) return;
      const abbrInput = row.querySelector('[name=short_name]');
      if (!abbrInput || abbrInput.dataset.manualEdit === 'true') return;

      // If user typed a short code/abbreviation (e.g. OSY, STE, DSU, DMS, PHY, MATH)
      if (/^[a-zA-Z0-9]{2,6}$/.test(val)) {
        abbrInput.value = val.toUpperCase();
      } else if (val.length > 5) {
        // Multi-word full name (e.g. "Operating System" -> "OS" or "Software Testing" -> "ST")
        const words = val.split(/[\s_-]+/).filter(Boolean);
        if (words.length > 1) {
          const acronym = words.map(w => w[0]).join('').toUpperCase().slice(0, 5);
          abbrInput.value = acronym;
        }
      }
    };

    window.dupPractical = function (btn) {
      const row = btn.closest('.dyn-row');
      const rawName = (row.querySelector('[name=name]')?.value || '').trim();
      let shortName = (row.querySelector('[name=short_name]')?.value || '').trim();
      const code = (row.querySelector('[name=code]')?.value || '').trim();
      const cat = row.querySelector('[name=category]') ? row.querySelector('[name=category]').value : 'CORE';
      
      const sfx = window._subjectPracticalSuffix || '(PR)';

      // Strip existing trailing Theory, (TH), Lab, (PR), PR, Practical
      const cleanName = rawName.replace(/\s*(Theory|\(TH\)|TH|Lab|\(PR\)|PR|Practical)\s*$/i, '').trim();
      
      // If user typed only abbreviation as Subject Name (e.g. OSY, STE) and left Abbr empty
      if (!shortName && /^[a-zA-Z0-9]{2,6}$/.test(cleanName)) {
        shortName = cleanName.toUpperCase();
      }

      // Generate practical title
      let prName = '';
      if (cleanName) {
        if (sfx === '(PR)') prName = `${cleanName} (PR)`;
        else if (sfx === 'Lab') prName = `${cleanName} Lab`;
        else if (sfx === 'PR') prName = `${cleanName} PR`;
        else if (sfx === 'Practical') prName = `${cleanName} Practical`;
        else prName = `${cleanName} ${sfx}`;
      }

      // Generate practical abbreviation
      let prAbbr = '';
      if (shortName) {
        const cleanAbbr = shortName.replace(/[-_]?(TH|L|PR|P)$/i, '').trim();
        if (sfx === 'Lab') {
          prAbbr = `${cleanAbbr}L`;
        } else if (sfx === '(PR)') {
          prAbbr = `${cleanAbbr}-PR`;
        } else if (sfx === 'PR') {
          prAbbr = `${cleanAbbr}P`;
        } else {
          prAbbr = `${cleanAbbr}-PR`;
        }
      }

      addDynRow('subjects');
      const rows = Array.from(document.querySelectorAll('#dyn-rows .dyn-row'));
      const newRow = rows[rows.length - 1];
      
      if (newRow) {
        newRow.querySelector('[name=name]').value = prName;
        if (newRow.querySelector('[name=short_name]')) {
          newRow.querySelector('[name=short_name]').value = prAbbr;
        }
        newRow.querySelector('[name=code]').value = code ? (code.endsWith('P') ? code : code + 'P') : (prAbbr || '');
        newRow.querySelector('[name=type]').value = 'PRACTICAL';
        if (newRow.querySelector('[name=category]')) newRow.querySelector('[name=category]').value = cat;
        if (newRow.querySelector('[name=l_hours]')) newRow.querySelector('[name=l_hours]').value = 0;
        if (newRow.querySelector('[name=t_hours]')) newRow.querySelector('[name=t_hours]').value = 0;
        if (newRow.querySelector('[name=p_hours]')) newRow.querySelector('[name=p_hours]').value = 2; // Practical hours default to 2
        if (newRow.querySelector('[name=credits]')) newRow.querySelector('[name=credits]').value = 1;
      }
    };

    window.fillUnitTopics = function(btn, count) {
      const row = btn.closest('.dyn-row');
      if (!row) return;
      const uNo = row.querySelector('[name=unit_no]')?.value || '1';
      const txt = row.querySelector('[name=topics_text]');
      const cnt = row.querySelector('[name=topics]');
      if (!txt) return;
      const safeCount = Math.min(Math.max(1, count), 10);
      const lines = [];
      for (let i = 1; i <= safeCount; i++) {
        lines.push(`${uNo}.${i} Topic ${uNo}.${i}`);
      }
      txt.value = lines.join('\n');
      if (cnt) cnt.value = safeCount;
    };

    window.onModalUnitChange = function(newUnitId) {
      S.sel.unit_id = newUnitId;
      const fUnit = document.getElementById('f-unit_id');
      if (fUnit) fUnit.value = newUnitId;
      generateTopics(5);
    };

    window.generateTopics = function (count) {
      const c = $('dyn-rows');
      if (!c) return;
      c.innerHTML = '';
      const modalUnitSelect = document.getElementById('modal-select-unit');
      const unitId = (modalUnitSelect && modalUnitSelect.value) ? modalUnitSelect.value : S.sel.unit_id;
      const unitInfo = (S.cache && S.cache['units_map'] && S.cache['units_map'][unitId]) 
        ? S.cache['units_map'][unitId] 
        : { unit_no: '1' };
      const uNo = unitInfo.unit_no || '1';

      // Find highest existing topic number suffix from in-memory S.rows
      let maxSuffix = 0;
      if (S.rows && S.rows.length > 0) {
        S.rows.forEach(t => {
          const m = String(t.topic_no || '').match(/\.([0-9]+)$/);
          if (m) {
            const num = parseInt(m[1], 10);
            if (num > maxSuffix) maxSuffix = num;
          } else {
            const numOnly = parseInt(t.topic_no, 10);
            if (numOnly > maxSuffix) maxSuffix = numOnly;
          }
        });
      }

      for (let i = 1; i <= count; i++) {
        addDynRow('syllabus_topics');
      }
      const rows = Array.from(document.querySelectorAll('#dyn-rows .dyn-row'));
      for (let i = 0; i < count; i++) {
        const nextNum = maxSuffix + i + 1;
        const tNo = `${uNo}.${nextNum}`;
        if (rows[i]) {
          const noInp = rows[i].querySelector('[name=topic_no]');
          const titleInp = rows[i].querySelector('[name=topic_title]');
          if (noInp) noInp.value = tNo;
          if (titleInp) titleInp.value = `Topic ${tNo}`;
        }
      }
    };

    window.generateUnits = function (count, prefix = 'Unit') {
      const c = $('dyn-rows');
      c.innerHTML = '';
      for (let i = 1; i <= count; i++) {
        addDynRow('syllabus_units');
      }
      let rows = Array.from(document.querySelectorAll('#dyn-rows .dyn-row'));
      for (let i = 0; i < count; i++) {
        rows[i].querySelector('[name=unit_no]').value = i + 1;
        rows[i].querySelector('[name=name]').value = prefix + ' ' + (i + 1);
      }
    };

    function addDynRow(tab) {
      const c = $('dyn-rows');
      const row = document.createElement('div'); row.className = 'dyn-row';
      let h = '';
      if (tab === 'batches') {
        h = `
          <div style="flex:2;">
            <input name="name" class="field-input" placeholder="e.g. Div A or Batch A or A1" style="font-weight:600;">
          </div>
          <div style="flex:1;">
            <select name="type" class="field-select" style="font-weight:700;">
              <option value="THEORY">THEORY</option>
              <option value="PRACTICAL">PRACTICAL</option>
            </select>
          </div>`;
      }
      if (tab === 'subjects') {
        h = `
          <div style="flex:2;"><input name="name" class="field-input" placeholder="Subject Name (e.g. Physics or OSY)" oninput="onSubjectNameInput(this)"></div>
          <div style="flex:0 0 80px;"><input name="short_name" class="field-input" placeholder="Abbr" style="text-transform:uppercase;" oninput="this.dataset.manualEdit='true'"></div>
          <div style="flex:1;"><input name="code" class="field-input" placeholder="Code"></div>
          <div style="flex:0 0 95px;"><select name="type" class="field-select"><option value="THEORY">THEORY</option><option value="PRACTICAL">PRACTICAL</option></select></div>
          <div style="flex:0 0 110px;"><select name="category" class="field-select"><option value="CORE">CORE</option><option value="PROGRAM_ELECTIVE">ELECTIVE</option><option value="OPEN_ELECTIVE">OPEN ELEC</option><option value="AUDIT">AUDIT</option></select></div>
          <div style="flex:0 0 55px;" title="Lecture Hours/Week (Default: 0)"><input name="l_hours" type="number" class="field-input" placeholder="L" value="0" min="0"></div>
          <div style="flex:0 0 55px;" title="Tutorial Hours/Week (Default: 0)"><input name="t_hours" type="number" class="field-input" placeholder="T" value="0" min="0"></div>
          <div style="flex:0 0 55px;" title="Practical Hours/Week (Default: 0)"><input name="p_hours" type="number" class="field-input" placeholder="P" value="0" min="0"></div>
          <div style="flex:0 0 65px;" title="Credits (Default: 0)"><input name="credits" type="number" class="field-input" placeholder="Credits" value="0" min="0"></div>
          <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick="dupPractical(this)" title="Duplicate as Practical Lab"><i data-lucide="copy-plus"></i></button>`;
      }
      if (tab === 'syllabus_units') {
        h = `
          <div style="flex:0 0 75px;"><input name="unit_no" type="number" class="field-input" placeholder="No."></div>
          <div style="flex:1.4;"><input name="name" class="field-input" placeholder="Unit Title / Name"></div>
          <div style="flex:2.2;">
            <textarea name="topics_text" class="field-input" placeholder="1.1 Intro to...\n1.2 Overview...\n(Max 10 subtopics per unit)" rows="1" style="resize:vertical;min-height:36px;font-size:12px;padding:6px 8px;font-family:inherit;" oninput="autoUpdateTopicCount(this)"></textarea>
            <div style="margin-top:2px;display:flex;gap:4px;align-items:center;">
              <span style="font-size:10.5px;color:#64748b;">Quick:</span>
              <button type="button" class="btn btn-ghost btn-sm" onclick="fillUnitTopics(this, 3)" style="padding:1px 5px;font-size:10.5px;height:18px;">+3</button>
              <button type="button" class="btn btn-ghost btn-sm" onclick="fillUnitTopics(this, 5)" style="padding:1px 5px;font-size:10.5px;height:18px;font-weight:700;color:#2563eb;">+5</button>
              <button type="button" class="btn btn-ghost btn-sm" onclick="fillUnitTopics(this, 6)" style="padding:1px 5px;font-size:10.5px;height:18px;">+6</button>
              <button type="button" class="btn btn-ghost btn-sm" onclick="fillUnitTopics(this, 10)" style="padding:1px 5px;font-size:10.5px;height:18px;font-weight:700;color:#059669;">+10 (Max)</button>
            </div>
          </div>
          <div style="flex:0 0 75px;" title="Total topic count (Max 10)"><input name="topics" type="number" class="field-input" placeholder="Count" value="0" min="0" max="10" oninput="if(parseInt(this.value)>10){this.value=10;toast('Maximum 10 topics allowed per unit','warning');}"></div>`;
      }
      if (tab === 'syllabus_topics') {
        const unitId = S.sel.unit_id;
        const unitInfo = (S.cache && S.cache['units_map'] && S.cache['units_map'][unitId]) 
          ? S.cache['units_map'][unitId] 
          : { unit_no: '1' };
        const uNo = unitInfo.unit_no || '1';
        const existingCount = document.querySelectorAll('#dyn-rows .dyn-row').length + 1;
        const defNo = `${uNo}.${existingCount}`;

        h = `
          <div style="flex:0 0 110px;"><input name="topic_no" class="field-input" placeholder="e.g. ${defNo}" value="${defNo}" style="font-weight:700;"></div>
          <div style="flex:2.5;"><input name="topic_title" class="field-input" placeholder="Topic Title / Concept Name" value="Topic ${defNo}"></div>`;
      }
      h += `<button type="button" class="btn btn-danger btn-icon btn-sm" onclick="this.closest('.dyn-row').remove()"><i data-lucide="trash-2"></i></button>`;
      row.innerHTML = h;
      c.appendChild(row); lucide.createIcons({ nodes: [row] });
    }

    // ================================================================
    // 9. FORM SUBMIT (CREATE)
    // ================================================================
    async function handleCreate() {
      const tab = S.tab; const cfg = TABS[tab];
      if (cfg.isDashboard) return;
      const btn = $('modal-submit');
      btn.disabled = true; btn.innerHTML = '<i data-lucide="loader-2" style="animation:spin 1s linear infinite;width:14px;height:14px;"></i> Saving…'; lucide.createIcons({ nodes: [btn] });

      try {
        const fks = { ...S.sel };
        let payloads = [];

        if (tab === 'institutes') payloads.push({
          institute_code: $('f-inst-code').value, institute_name: $('f-inst-name').value,
          institute_type: $('f-inst-type').value, email: $('f-inst-email').value || null,
          phone: $('f-inst-phone').value || null, website: $('f-inst-website').value || null,
          city: $('f-inst-city').value || null, state: $('f-inst-state').value || null,
          pincode: $('f-inst-pin').value || null, address: $('f-inst-addr').value || null,
          aicte_code: $('f-inst-aicte').value || null, affiliated_university: $('f-inst-univ').value || null,
          registration_no: $('f-inst-reg').value || null,
          foundation_date: $('f-inst-fdate').value || null, gst_no: $('f-inst-gst').value || null,
          is_active: $('f-inst-active').checked
        });
        else if (tab === 'academic_years') payloads.push({
          ...fks,
          year_name: $('f-ay-name').value, start_date: $('f-ay-start').value,
          end_date: $('f-ay-end').value, is_current: $('f-ay-current').checked
        });
        else if (['departments', 'classes', 'semesters'].includes(tab)) {
          const lines = $('f-bulk').value.trim().split('\n').filter(l => l.trim());
          for (const ln of lines) {
            if (tab === 'departments') {
              const p = ln.split('/').map(x => x.trim());
              payloads.push({ ...fks, department_name: p[0], department_code: p[1] });
            }
            if (tab === 'classes') {
              const p = ln.split('/').map(x => x.trim());
              const checkedDepts = Array.from(document.querySelectorAll('input[name="target_departments"]:checked')).map(cb => cb.value);
              if (checkedDepts.length > 0) {
                checkedDepts.forEach(dId => {
                  payloads.push({ ...fks, department_id: dId, class_name: p[0] });
                });
              } else {
                payloads.push({ ...fks, class_name: p[0] });
              }
            }
            if (tab === 'semesters') {
              const checkedClasses = Array.from(document.querySelectorAll('input[name="target_classes"]:checked')).map(cb => ({ id: cb.value, name: cb.dataset.name }));

              if (ln.includes(':')) {
                const parts = ln.split(':');
                const cName = parts[0].trim().toLowerCase();
                const semsPart = parts[1].trim();
                const targetClass = checkedClasses.find(c => c.name.toLowerCase() === cName);
                if (targetClass) {
                  const sems = semsPart.split(',');
                  for (const sem of sems) {
                    if (!sem.trim()) continue;
                    const pSem = sem.split('/').map(x => x.trim());
                    const sNum = parseInt(pSem[1]) || 1;
                    const isCurr = pSem[4] !== undefined ? (pSem[4].toLowerCase() === 'true' || pSem[4] === '1') : (sNum % 2 === 1);
                    payloads.push({
                      ...fks,
                      class_id: targetClass.id,
                      semester_name: pSem[0],
                      semester_number: sNum,
                      start_date: pSem[2] || null,
                      end_date: pSem[3] || null,
                      is_current: isCurr
                    });
                  }
                } else {
                  throw new Error(`Class "${parts[0].trim()}" not found in selected classes. Please check it above.`);
                }
              } else {
                const p = ln.split('/').map(x => x.trim());
                const sNum = parseInt(p[1]) || 1;
                const isCurr = p[4] !== undefined ? (p[4].toLowerCase() === 'true' || p[4] === '1') : (sNum % 2 === 1);
                if (checkedClasses.length > 0) {
                  checkedClasses.forEach(c => {
                    payloads.push({
                      ...fks,
                      class_id: c.id,
                      semester_name: p[0],
                      semester_number: sNum,
                      start_date: p[2] || null,
                      end_date: p[3] || null,
                      is_current: isCurr
                    });
                  });
                } else {
                  payloads.push({
                    ...fks,
                    semester_name: p[0],
                    semester_number: sNum,
                    start_date: p[2] || null,
                    end_date: p[3] || null,
                    is_current: isCurr
                  });
                }
              }
            }
          }
        }
        else {
          window._seenFormTopicNos = new Set();
          const usedSubjectCodes = new Set();
          document.querySelectorAll('.dyn-row').forEach(row => {
            if (tab === 'batches') {
              const bName = (row.querySelector('[name=name]')?.value || '').trim();
              const bType = row.querySelector('[name=type]')?.value || 'THEORY';
              if (bName) {
                payloads.push({ ...fks, batch_name: bName, batch_type: bType });
              }
            }
            if (tab === 'subjects') {
              const name = (row.querySelector('[name=name]')?.value || '').trim();
              if (name) {
                const shortName = row.querySelector('[name=short_name]')?.value?.trim() || null;
                const subType = row.querySelector('[name=type]')?.value || 'THEORY';
                let code = (row.querySelector('[name=code]')?.value || '').trim();

                // If user did not enter a subject code, auto-generate a unique code
                // to prevent PostgreSQL unique constraint violations (idx_unique_subject_code_per_sem)
                if (!code) {
                  let base = (shortName || name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6) || 'SUB').toUpperCase();
                  if (subType === 'PRACTICAL' && !base.endsWith('P') && !base.endsWith('PR')) {
                    base += 'P';
                  }
                  code = base;
                  if (usedSubjectCodes.has(code)) {
                    let counter = 1;
                    while (usedSubjectCodes.has(`${code}_${counter}`)) { counter++; }
                    code = `${code}_${counter}`;
                  }
                }
                usedSubjectCodes.add(code);

                payloads.push({ 
                  ...fks, 
                  subject_name: name, 
                  subject_code: code, 
                  short_name: shortName,
                  subject_type: subType, 
                  subject_category: row.querySelector('[name=category]')?.value || 'CORE',
                  lecture_hours: parseInt(row.querySelector('[name=l_hours]')?.value) || 0,
                  tutorial_hours: parseInt(row.querySelector('[name=t_hours]')?.value) || 0,
                  practical_hours: parseInt(row.querySelector('[name=p_hours]')?.value) || 0,
                  credits: parseInt(row.querySelector('[name=credits]')?.value) || 0 
                });
              }
            }
            if (tab === 'syllabus_units') {
              const checkedSubs = Array.from(document.querySelectorAll('input[name="target_subjects"]:checked')).map(cb => cb.value);
              const uNo = parseInt(row.querySelector('[name=unit_no]').value);
              const uName = row.querySelector('[name=name]').value;
              const topicsText = row.querySelector('[name=topics_text]') ? row.querySelector('[name=topics_text]').value.trim() : '';
              const uDesc = topicsText || null;
              const uTop = parseInt(row.querySelector('[name=topics]').value) || 0;
              const unitPayload = {
                ...fks,
                unit_no: uNo,
                unit_name: uName,
                description: uDesc,
                total_topics: uTop,
                topics_text: topicsText
              };
              if (checkedSubs.length > 0) {
                checkedSubs.forEach(subId => payloads.push({ ...unitPayload, subject_id: subId }));
              } else {
                payloads.push(unitPayload);
              }
            }
            if (tab === 'syllabus_topics') {
              const modalUnitSelect = document.getElementById('modal-select-unit');
              const targetUnitId = (modalUnitSelect && modalUnitSelect.value) ? modalUnitSelect.value : fks.unit_id;
              window._lastCreatedUnitId = targetUnitId;
              const tNo = row.querySelector('[name=topic_no]')?.value?.trim();
              const tTitle = row.querySelector('[name=topic_title]')?.value?.trim();
              if (tNo && tTitle) {
                if (!window._seenFormTopicNos) window._seenFormTopicNos = new Set();
                const key = tNo.toLowerCase();
                if (window._seenFormTopicNos.has(key)) {
                  throw new Error(`Duplicate topic number "${tNo}" in form. Each topic in a unit must have a unique number.`);
                }
                window._seenFormTopicNos.add(key);
                payloads.push({
                  institute_id: fks.institute_id,
                  subject_id: fks.subject_id,
                  unit_id: targetUnitId,
                  topic_no: tNo,
                  topic_title: tTitle
                });
              }
            }
          });
        }

        if (!payloads.length) throw new Error('No data to submit.');

        let ok = 0, errs = [];
        const { data: res, error } = await sb.functions.invoke('api', { body: { action: cfg.action, data: payloads } });
        
        if (error) { 
          errs.push(error.message); 
        } else if (res && !res.success) { 
          errs.push(res.error || 'Unknown error'); 
        } else { 
          ok = payloads.length; 
        }

        if (errs.length) {
          toast(ok > 0 ? `Created ${ok}. Failed ${errs.length}: ${errs[0]}` : errs[0], 'error');
        } else {
          toast(`${ok} record${ok > 1 ? 's' : ''} created successfully.`, 'success');

        if (tab === 'classes' && $('f-auto-semesters')?.checked && !errs.length) {
          try {
            const createdClasses = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
            if (createdClasses.length > 0) {
              const semPayloads = [];
              for (const cls of createdClasses) {
                const cName = (cls.class_name || '').toUpperCase();
                let s1 = { name: 'Semester 1', num: 1 }, s2 = { name: 'Semester 2', num: 2 };
                if (cName.includes('SY') || cName.includes('SECOND') || cName.includes('SE')) {
                  s1 = { name: 'Semester 3', num: 3 }; s2 = { name: 'Semester 4', num: 4 };
                } else if (cName.includes('TY') || cName.includes('THIRD') || cName.includes('TE')) {
                  s1 = { name: 'Semester 5', num: 5 }; s2 = { name: 'Semester 6', num: 6 };
                } else if (cName.includes('FINAL') || cName.includes('FOURTH') || cName.includes('BE')) {
                  s1 = { name: 'Semester 7', num: 7 }; s2 = { name: 'Semester 8', num: 8 };
                }
                semPayloads.push({ institute_id: cls.institute_id || fks.institute_id, class_id: cls.id, semester_name: s1.name, semester_number: s1.num, is_current: true });
                semPayloads.push({ institute_id: cls.institute_id || fks.institute_id, class_id: cls.id, semester_name: s2.name, semester_number: s2.num, is_current: false });
              }
              if (semPayloads.length > 0) {
                await sb.functions.invoke('api', { body: { action: 'create_semester', data: semPayloads } });
              }
            }
          } catch (autoErr) {
            console.warn('Auto semester creation warning:', autoErr);
          }
        }

        }
        closeModal('create-modal'); 
        invalidateCache(tab);
        if (tab === 'institutes') await loadInstitutes();
        if (tab === 'syllabus_topics' && window._lastCreatedUnitId) {
          S.sel.unit_id = window._lastCreatedUnitId;
        }
        await updateFilters();
        if (tab === 'syllabus_topics' && window._lastCreatedUnitId) {
          S.sel.unit_id = window._lastCreatedUnitId;
          const fUnit = document.getElementById('f-unit_id');
          if (fUnit) fUnit.value = window._lastCreatedUnitId;
        }
        fetchData();
      } catch (e) { toast(e.message, 'error'); }
      finally {
        btn.disabled = false; btn.innerHTML = '<i data-lucide="save"></i> Save Record'; lucide.createIcons({ nodes: [btn] });
      }
    }

    // ================================================================
    // 10. EDIT
    // ================================================================
    
    window.deleteDraftTopic = function(topicId) {
      if (!confirm('Are you sure you want to remove this draft topic?')) return;
      if (S.allDraftRows && S.allDraftRows.length > 0) {
        S.allDraftRows = S.allDraftRows.filter(r => r.id !== topicId);
        S.totalRecords = S.allDraftRows.length;
        const maxPages = Math.ceil(S.totalRecords / S.perPage) || 1;
        if (S.page > maxPages) S.page = maxPages;
        const pStart = (S.page - 1) * S.perPage;
        S.rows = S.allDraftRows.slice(pStart, pStart + S.perPage);
      } else {
        S.rows = (S.rows || []).filter(r => r.id !== topicId);
        S.totalRecords = S.rows.length;
      }
      renderTableBody();
      renderPagination();
      toast('Draft topic removed.', 'info');
    };

    window.openEditDraftTopic = function(topicId) {
      const row = (S.rows || []).find(r => r.id === topicId);
      if (!row) return;
      const newTitle = prompt('Edit Topic Title:', row.topic_title);
      if (newTitle === null) return;
      if (!newTitle.trim()) { toast('Topic title cannot be empty', 'warning'); return; }
      const newNo = prompt('Edit Topic Number (e.g. 1.1):', row.topic_no);
      if (newNo === null) return;
      row.topic_title = newTitle.trim();
      row.topic_no = (newNo.trim() || row.topic_no);
      renderTableBody();
      toast('Draft topic updated.', 'success');
    };

    window.openEdit = function (itemOrId) {
      let item = itemOrId;
      if (typeof itemOrId === 'string') {
        item = (S.rows || []).find(r => String(r.id) === String(itemOrId));
        if (!item && S.allDraftRows) {
          item = S.allDraftRows.find(r => String(r.id) === String(itemOrId));
        }
      }
      if (!item) return;
      S.editItem = item;
      const cfg = TABS[S.tab];
      if (cfg.isDashboard) return;
      const editModalTitle = document.getElementById('edit-modal-title');
      if (editModalTitle) {
        editModalTitle.textContent = (S.tab === 'syllabus_topics') 
          ? `Edit Topic — ${item.topic_no || ''}` 
          : `Edit — ${cfg.title}`;
      }
      let html = '<div class="form-grid">';
      cfg.cols.forEach(col => {
        if (S.tab === 'syllabus_topics' && col === 'completed_at') return; // Handled automatically
        const val = item[col] !== null ? item[col] : '';
        if (typeof item[col] === 'boolean' || col === 'is_current') {
          const isCurr = !!item[col];
          const isCurrentCol = col === 'is_current';
          const labelTitle = isCurrentCol 
            ? (S.tab === 'academic_years' ? 'Set as Current Academic Year' : 'Set as Current Active Semester for this Class') 
            : fmtCol(col);
          const badgeText = isCurr ? (isCurrentCol ? 'CURRENT ACTIVE' : 'ACTIVE') : 'INACTIVE';
          const badgeClass = isCurr ? 'badge-green' : '';

          html += `
            <div class="field form-full">
              <label class="checkbox-field ${isCurr ? 'checked' : ''}" for="e-${col}">
                <div style="display:flex;align-items:center;gap:12px;flex:1;">
                  <input type="checkbox" id="e-${col}" ${isCurr ? 'checked' : ''} onchange="updateCheckboxCardState(this)">
                  <span class="cb-title">${labelTitle}</span>
                </div>
                <span class="toggle-status-badge badge ${badgeClass}" data-active-text="${isCurrentCol ? 'CURRENT ACTIVE' : 'ACTIVE'}" style="font-weight:700;font-size:11px;padding:4px 10px;">
                  ${isCurr ? '<i class="fa-solid fa-circle-check" style="margin-right:4px;"></i> ' : ''}${badgeText}
                </span>
              </label>
            </div>`;
        } else if (col === 'batch_type' || col === 'subject_type') {
          html += `<div class="field"><label class="field-label">${fmtCol(col)}</label><select id="e-${col}" class="field-select"><option value="THEORY"${val === 'THEORY' ? ' selected' : ''}>THEORY</option><option value="PRACTICAL"${val === 'PRACTICAL' ? ' selected' : ''}>PRACTICAL</option></select></div>`;
        } else if (col === 'subject_category') {
          html += `<div class="field"><label class="field-label">${fmtCol(col)}</label><select id="e-${col}" class="field-select"><option value="CORE"${val === 'CORE' ? ' selected' : ''}>CORE</option><option value="PROGRAM_ELECTIVE"${val === 'PROGRAM_ELECTIVE' ? ' selected' : ''}>PROGRAM ELECTIVE</option><option value="OPEN_ELECTIVE"${val === 'OPEN_ELECTIVE' ? ' selected' : ''}>OPEN ELECTIVE</option><option value="AUDIT"${val === 'AUDIT' ? ' selected' : ''}>AUDIT</option></select></div>`;
        } else if (['lecture_hours', 'tutorial_hours', 'practical_hours', 'credits'].includes(col)) {
          html += `<div class="field"><label class="field-label">${fmtCol(col)}</label><input type="number" id="e-${col}" class="field-input" value="${val !== '' ? val : 0}" min="0"></div>`;
        } else if (col === 'start_date' || col === 'end_date') {
          html += `<div class="field"><label class="field-label">${fmtCol(col)}</label><input type="date" id="e-${col}" class="field-input" value="${String(val).replace(/"/g, '&quot;')}"></div>`;
        } else if (col === 'institute_type') {
          html += `<div class="field"><label class="field-label">${fmtCol(col)}</label><select id="e-${col}" class="field-select"><option value="SCHOOL"${val === 'SCHOOL' ? ' selected' : ''}>School</option><option value="COLLEGE"${val === 'COLLEGE' ? ' selected' : ''}>College</option><option value="UNIVERSITY"${val === 'UNIVERSITY' ? ' selected' : ''}>University</option></select></div>`;
        } else {
          html += `<div class="field"><label class="field-label">${fmtCol(col)}</label><input id="e-${col}" class="field-input" value="${String(val).replace(/"/g, '&quot;')}"></div>`;
        }
      });
      html += '</div>';
      $('edit-body').innerHTML = html;
      openModal('edit-modal');
    };

    $('edit-submit').addEventListener('click', async () => {
      if (!S.editItem) return;
      const btn = $('edit-submit');
      btn.disabled = true; btn.innerHTML = '<i data-lucide="loader-2" style="animation:spin 1s linear infinite;width:14px;height:14px;"></i> Updating…'; lucide.createIcons({ nodes: [btn] });
      const cfg = TABS[S.tab];
      if (cfg.isDashboard) return;
      try {
        const payload = {};
        cfg.cols.forEach(col => {
          const inp = $(`e-${col}`);
          if (!inp) return;
          if (inp.type === 'checkbox') {
            payload[col] = inp.checked;
          } else { 
            const v = inp.value; 
            if (v === '') {
              payload[col] = null;
            } else if (col === 'topic_no') {
              payload[col] = String(v).trim();
            } else {
              // Preserve strings that are just numbers with leading zeros (e.g. "01")
              // but convert obvious numbers like "4" or "10" to integers.
              payload[col] = (!isNaN(v) && String(Number(v)) === v) ? Number(v) : v;
            }
          }
        });
        if (S.tab === 'syllabus_topics') {
          if (payload.is_completed === true) {
            payload.completed_at = S.editItem.completed_at || new Date().toISOString();
          } else if (payload.is_completed === false) {
            payload.completed_at = null;
          }
        }
        const { data: res, error } = await sb.functions.invoke('api', { body: { action: 'update_record', data: { table: cfg.table, id: S.editItem.id, payload } } });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Update failed');
        toast('Record updated successfully.', 'success');
        closeModal('edit-modal'); 
        if ((cfg.table === 'academic_years' || cfg.table === 'semesters') && payload.is_current === true) {
          invalidateCache(cfg.table);
          await updateFilters();
        } else {
          invalidateCache(cfg.table);
        }
        fetchData();
      } catch (e) { toast(e.message, 'error'); }
      finally { btn.disabled = false; btn.innerHTML = '<i data-lucide="save"></i> Update Record'; lucide.createIcons({ nodes: [btn] }); }
    });

    // 10b. SINGLE ACTIVE YEAR ENFORCEMENT
    window.setAsCurrentYear = async function(id) {
      try {
        const { data: res, error } = await sb.functions.invoke('api', { 
          body: { 
            action: 'update_record', 
            data: { table: 'academic_years', id, payload: { is_current: true } } 
          } 
        });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Failed to activate academic year');
        
        invalidateCache('academic_years');
        toast('Academic year activated as current.', 'success');
        await updateFilters();
        fetchData();
      } catch (e) {
        toast(e.message, 'error');
      }
    };

    window.setAsCurrentSemester = async function(id) {
      try {
        const { data: res, error } = await sb.functions.invoke('api', { 
          body: { 
            action: 'update_record', 
            data: { table: 'semesters', id, payload: { is_current: true } } 
          } 
        });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Failed to activate semester');
        
        invalidateCache('semesters');
        toast('Semester activated as current for this class.', 'success');
        await updateFilters();
        fetchData();
      } catch (e) {
        toast(e.message, 'error');
      }
    };

    // ================================================================
    // 11. DELETE
    // ================================================================
    window.confirmDelete = async function (id) {
      S.deleteId = id;
      const impactEl = $('delete-impact-container');
      if (impactEl) {
        impactEl.style.display = 'none';
        impactEl.innerHTML = '';
      }
      openModal('delete-modal');

      // Zero-egress count checks on dependents
      try {
        let warnings = [];
        if (S.tab === 'classes') {
          const [enrolRes, taRes] = await Promise.all([
            sb.from('student_enrolments').select('id', { count: 'exact', head: true }).eq('class_id', id).is('deleted_at', null),
            sb.from('teacher_assignments').select('id', { count: 'exact', head: true }).eq('class_id', id).is('deleted_at', null)
          ]);
          if (enrolRes.count > 0) warnings.push(`<strong>${enrolRes.count}</strong> enrolled student(s) belong to this class.`);
          if (taRes.count > 0) warnings.push(`<strong>${taRes.count}</strong> teacher allocation(s) are bound to this class.`);
        } else if (S.tab === 'semesters') {
          const [enrolRes, taRes, subRes] = await Promise.all([
            sb.from('student_enrolments').select('id', { count: 'exact', head: true }).eq('semester_id', id).is('deleted_at', null),
            sb.from('teacher_assignments').select('id', { count: 'exact', head: true }).eq('semester_id', id).is('deleted_at', null),
            sb.from('subjects').select('id', { count: 'exact', head: true }).eq('semester_id', id).is('deleted_at', null)
          ]);
          if (enrolRes.count > 0) warnings.push(`<strong>${enrolRes.count}</strong> enrolled student(s) currently in this semester.`);
          if (taRes.count > 0) warnings.push(`<strong>${taRes.count}</strong> teacher allocation(s) assigned.`);
          if (subRes.count > 0) warnings.push(`<strong>${subRes.count}</strong> subject(s) exist in this semester.`);
        } else if (S.tab === 'subjects') {
          const [subjEnrolRes, taRes] = await Promise.all([
            sb.from('student_subjects').select('id', { count: 'exact', head: true }).eq('subject_id', id).is('deleted_at', null),
            sb.from('teacher_assignments').select('id', { count: 'exact', head: true }).eq('subject_id', id).is('deleted_at', null)
          ]);
          if (subjEnrolRes.count > 0) warnings.push(`<strong>${subjEnrolRes.count}</strong> student subject enrolment(s) linked.`);
          if (taRes.count > 0) warnings.push(`<strong>${taRes.count}</strong> faculty member(s) allocated to teach this subject.`);
        } else if (S.tab === 'batches') {
          const [bRes, taRes] = await Promise.all([
            sb.from('student_batches').select('id', { count: 'exact', head: true }).eq('batch_id', id).is('deleted_at', null),
            sb.from('teacher_assignments').select('id', { count: 'exact', head: true }).eq('batch_id', id).is('deleted_at', null)
          ]);
          if (bRes.count > 0) warnings.push(`<strong>${bRes.count}</strong> student(s) assigned to this batch.`);
          if (taRes.count > 0) warnings.push(`<strong>${taRes.count}</strong> teacher allocation(s) for this batch.`);
        } else if (S.tab === 'departments') {
          const clsRes = await sb.from('classes').select('id', { count: 'exact', head: true }).eq('department_id', id).is('deleted_at', null);
          if (clsRes.count > 0) warnings.push(`<strong>${clsRes.count}</strong> class(es) exist under this department.`);
        } else if (S.tab === 'syllabus_topics') {
          warnings.push('This topic will be soft-deleted and hidden from active view.');
          warnings.push('Unit completion stats and topic counts will automatically be updated.');
        }

        if (warnings.length > 0 && impactEl) {
          impactEl.innerHTML = `
            <div style="background: #fffbeb; border: 1.5px solid #fde68a; border-radius: 10px; padding: 12px 14px; font-size: 12px; color: #92400e;">
              <div style="display:flex; align-items:center; gap:6px; font-weight:700; color:#b45309; margin-bottom: 6px;">
                <i class="fa-solid fa-triangle-exclamation" style="font-size:14px;"></i> Active Dependents Detected:
              </div>
              <ul style="margin: 0 0 0 16px; padding: 0; line-height: 1.6;">
                ${warnings.map(w => `<li>${w}</li>`).join('')}
              </ul>
              <div style="margin-top: 6px; font-size: 11px; opacity: 0.85;">Soft-deleting will hide this record, but linked records will remain preserved in the database.</div>
            </div>
          `;
          impactEl.style.display = 'block';
        }
      } catch (e) {
        console.warn('Dependency check warning:', e);
      }
    };

    $('delete-confirm').addEventListener('click', async () => {
      if (!S.deleteId) return;
      const btn = $('delete-confirm');
      btn.disabled = true; btn.innerHTML = '<i data-lucide="loader-2" style="animation:spin 1s linear infinite;width:14px;height:14px;"></i>'; lucide.createIcons({ nodes: [btn] });
      try {
        const cfg = TABS[S.tab];
        if (cfg.isDashboard) return;
        const { data: res, error } = await sb.functions.invoke('api', { body: { action: 'soft_delete_record', data: { table: cfg.table, id: S.deleteId } } });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Delete failed');
        toast('Record deleted.', 'success');
        closeModal('delete-modal'); invalidateCache(cfg.table); fetchData();
      } catch (e) { toast(e.message, 'error'); }
      finally { btn.disabled = false; btn.innerHTML = '<i data-lucide="trash-2"></i> Yes, Delete'; lucide.createIcons({ nodes: [btn] }); S.deleteId = null; }
    });

    $('delete-cancel').addEventListener('click', () => closeModal('delete-modal'));

    // ================================================================
    // 11b. RESTORE
    // ================================================================
    window.confirmRestore = function (id) {
      S.restoreId = id; openModal('restore-modal');
    };

    $('restore-confirm').addEventListener('click', async () => {
      if (!S.restoreId) return;
      const btn = $('restore-confirm');
      btn.disabled = true; btn.innerHTML = '<i data-lucide="loader-2" style="animation:spin 1s linear infinite;width:14px;height:14px;"></i>'; lucide.createIcons({ nodes: [btn] });
      try {
        const cfg = TABS[S.tab];
        if (cfg.isDashboard) return;
        const { data: res, error } = await sb.functions.invoke('api', { body: { action: 'restore_record', data: { table: cfg.table, id: S.restoreId } } });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Restore failed');
        toast('Record restored.', 'success');
        closeModal('restore-modal'); invalidateCache(cfg.table); fetchData();
      } catch (e) { toast(e.message, 'error'); }
      finally { btn.disabled = false; btn.innerHTML = '<i data-lucide="rotate-ccw"></i> Yes, Restore'; lucide.createIcons({ nodes: [btn] }); S.restoreId = null; }
    });

    $('restore-cancel').addEventListener('click', () => closeModal('restore-modal'));

    // ================================================================
    // 12. EVENT LISTENERS & INIT
    // ================================================================
    
        window.saveUnitSyllabusTopics = async function(btn) {
      if (!S.sel.unit_id) return;
      let unitObj = S.cache?.['units_map']?.[S.sel.unit_id];
      if (!unitObj) {
        try {
          const { data: u } = await sb.from('syllabus_units').select('id,unit_no,unit_name,description,total_topics,completed_topics,current_percent,institute_id,subject_id').eq('id', S.sel.unit_id).maybeSingle();
          if (u) unitObj = u;
        } catch(e) {}
      }

      const draftRows = (S.allDraftRows && S.allDraftRows.length > 0) 
        ? S.allDraftRows 
        : (S.rows || []).filter(r => r._from_unit_desc);
      if (draftRows.length === 0) return;

      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i data-lucide="loader-2" style="animation:spin 1s linear infinite;width:13px;height:13px;"></i> Saving...';
        if (window.lucide) lucide.createIcons({ nodes: [btn] });
      }

      const payloads = draftRows.map(r => ({
        institute_id: unitObj?.institute_id || S.sel.institute_id,
        subject_id: unitObj?.subject_id || S.sel.subject_id,
        unit_id: S.sel.unit_id,
        topic_no: r.topic_no,
        topic_title: r.topic_title
      }));

      try {
        const { data: res, error } = await sb.functions.invoke('api', {
          body: { action: 'create_syllabus_topic', data: payloads }
        });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Failed to save topics');
        toast(`${payloads.length} topic(s) saved to database successfully.`, 'success');
        await fetchData();
      } catch (err) {
        toast(err.message, 'error');
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<i data-lucide="save"></i> Save to Database';
          if (window.lucide) lucide.createIcons({ nodes: [btn] });
        }
      }
    };

    window.toggleTopicDirect = async function(topicId, isCompleted) {
      try {
        const { data: res, error } = await sb.functions.invoke('api', {
          body: {
            action: 'toggle_topic_completion',
            data: { topic_id: topicId, is_completed: isCompleted }
          }
        });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Failed to update topic status');
        toast(isCompleted ? 'Topic marked as completed' : 'Topic marked as pending', 'success');
        fetchData();
      } catch (err) {
        toast(err.message, 'error');
      }
    };

    window.quickGenerateTopicsModal = async function(unitId, unitNo, count) {
      try {
        const { data: existing } = await sb.from('syllabus_topics')
          .select('topic_no, topic_title')
          .eq('unit_id', unitId)
          .is('deleted_at', null);

        const currentCount = existing ? existing.length : 0;
        if (currentCount >= 10) {
          toast('Maximum limit of 10 topics reached for this unit.', 'warning');
          return;
        }

        const maxCanAdd = 10 - currentCount;
        const countToAdd = Math.min(count, maxCanAdd);

        let maxSuffix = 0;
        const existingNoSet = new Set();
        if (existing && existing.length > 0) {
          existing.forEach(t => {
            const tNoStr = String(t.topic_no || '').trim();
            existingNoSet.add(tNoStr.toLowerCase());
            const m = tNoStr.match(/\.([0-9]+)$/);
            if (m) {
              const num = parseInt(m[1], 10);
              if (num > maxSuffix) maxSuffix = num;
            } else {
              const numOnly = parseInt(tNoStr, 10);
              if (numOnly > maxSuffix) maxSuffix = numOnly;
            }
          });
        }

        const payloads = [];
        for (let i = 1; i <= countToAdd; i++) {
          const tNo = `${unitNo}.${maxSuffix + i}`;
          if (existingNoSet.has(tNo.toLowerCase())) continue;
          payloads.push({
            institute_id: S.sel.institute_id,
            subject_id: S.sel.subject_id,
            unit_id: unitId,
            topic_no: tNo,
            topic_title: `Topic ${tNo}`
          });
        }

        if (payloads.length === 0) {
          toast('All topics for this unit already exist or maximum limit of 10 topics reached.', 'info');
          return;
        }

        const { data: res, error } = await sb.functions.invoke('api', {
          body: { action: 'create_syllabus_topic', data: payloads }
        });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Failed to generate topics');
        toast(`${payloads.length} topic(s) generated successfully (Max 10 per unit)`, 'success');
        await loadUnitTopics(unitId, unitNo);
        fetchData();
      } catch (err) {
        toast(err.message, 'error');
      }
    };

    // ================================================================
    // TOPICS MANAGEMENT MODAL (MSBTE 1.1, 1.2 Subtopics)
    // ================================================================
    window.autoUpdateTopicCount = function(textarea) {
      const row = textarea.closest('.dyn-row');
      if (!row) return;
      const countInput = row.querySelector('[name=topics]');
      let lines = textarea.value.split(/[\n]+/).map(s => s.trim()).filter(Boolean);
      if (lines.length > 10) {
        toast('Maximum 10 topics allowed per unit. Extra lines truncated.', 'warning');
        lines = lines.slice(0, 10);
        textarea.value = lines.join('\n');
      }
      if (countInput) {
        countInput.value = Math.min(lines.length, 10);
      }
    };

    let currentModalUnit = null;

    window.switchToTopicsTab = function(unitId) {
      if (unitId) S.sel.unit_id = unitId;
      const navItem = document.querySelector('.nav-item[data-tab="syllabus_topics"]');
      if (navItem) {
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        navItem.classList.add('active');
        S.tab = 'syllabus_topics';
        S.query = ''; S.page = 1;
        $('search-input').value = '';
        renderTab();
      }
    };

    window.openTopicsModal = async function(unitId, unitNo, unitName, totalTopics) {
      currentModalUnit = { id: unitId, unitNo: unitNo, unitName: unitName, totalTopics: totalTopics };
      const titleEl = $('topics-modal-title');
      const subEl = $('topics-modal-sub');
      if (titleEl) titleEl.textContent = `Unit ${unitNo}: ${unitName}`;
      if (subEl) subEl.textContent = `Manage subtopics (${unitNo}.1, ${unitNo}.2...) & lecture syllabus completion`;
      openModal('topics-modal');
      await loadUnitTopics(unitId, unitNo);
    };

    window.loadUnitTopics = async function(unitId, unitNo) {
      const body = $('topics-modal-body');
      const summaryEl = $('topics-summary-badge');
      if (!body) return;

      body.innerHTML = `<div style="padding:32px;text-align:center;color:#64748b;"><i data-lucide="loader-2" style="animation:spin 1s linear infinite;width:24px;height:24px;margin-bottom:8px;"></i><div>Loading topics breakdown...</div></div>`;
      lucide.createIcons({ nodes: [body] });

      try {
        const { data: topics, error } = await sb
          .from('syllabus_topics')
          .select('id,unit_id,institute_id,topic_no,topic_title,is_completed,completed_at')
          .eq('unit_id', unitId)
          .is('deleted_at', null)
          .order('topic_no', { ascending: true });

        if (error) throw error;

        let list = topics || [];

        // If list is empty, check unit definition
        if (list.length === 0 && unitId) {
          let unitObj = S.cache?.['units_map']?.[unitId];
          if (!unitObj) {
            try {
              const { data: u } = await sb.from('syllabus_units').select('id,unit_no,unit_name,description,total_topics,completed_topics,current_percent,institute_id,subject_id').eq('id', unitId).maybeSingle();
              if (u) {
                unitObj = u;
                if (!S.cache['units_map']) S.cache['units_map'] = {};
                S.cache['units_map'][u.id] = u;
              }
            } catch(e) {}
          }
          if (unitObj && unitObj.description && unitObj.description.trim()) {
            const lines = unitObj.description.split(/[\r\n]+/).map(l => l.trim()).filter(Boolean);
            if (lines.length > 0) {
              list = lines.map((l, idx) => {
                const match = l.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:-]?\s*(.*)$/);
                return {
                  id: `modal_draft_${idx + 1}`,
                  topic_no: match ? match[1] : `${unitObj.unit_no}.${idx + 1}`,
                  topic_title: match ? (match[2].trim() || match[1]) : l,
                  is_completed: false,
                  completed_at: null,
                  _from_unit_desc: true
                };
              });
            }
          } else if (unitObj && Number(unitObj.total_topics) > 0) {
            const count = Number(unitObj.total_topics);
            const uNo = unitObj.unit_no || unitNo || '1';
            list = [];
            for (let i = 1; i <= count; i++) {
              list.push({
                id: `modal_draft_${i}`,
                topic_no: `${uNo}.${i}`,
                topic_title: `Topic ${uNo}.${i}`,
                is_completed: false,
                completed_at: null,
                _from_unit_desc: true
              });
            }
          }
        }

        const total = list.length;
        const completed = list.filter(t => t.is_completed).length;
        const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

        if (summaryEl) {
          summaryEl.innerHTML = `
            <span style="color:#0f172a;font-weight:700;">${completed} of ${total} Subtopics Completed</span>
            <span style="margin-left:8px;padding:3px 8px;border-radius:12px;font-size:11.5px;font-weight:700;background:${pct === 100 ? '#dcfce7' : (pct > 0 ? '#eff6ff' : '#f1f5f9')};color:${pct === 100 ? '#15803d' : (pct > 0 ? '#1d4ed8' : '#64748b')};">${pct}%</span>
          `;
        }

        let maxSuffix = 0;
        list.forEach(t => {
          const m = String(t.topic_no || '').match(/\.([0-9]+)$/);
          if (m) {
            const num = parseInt(m[1], 10);
            if (num > maxSuffix) maxSuffix = num;
          } else {
            const numOnly = parseInt(t.topic_no, 10);
            if (numOnly > maxSuffix) maxSuffix = numOnly;
          }
        });
        const nextSubNo = `${unitNo}.${maxSuffix + 1}`;

        let html = `
          ${list.length >= 10 ? `
            <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:12px 14px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
              <div style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:#b45309;">
                <i data-lucide="shield-alert" style="width:16px;height:16px;color:#d97706;"></i> Maximum Unit Limit Reached: 10 of 10 Topics Added
              </div>
              <span style="font-size:11px;font-weight:700;background:#fef3c7;color:#92400e;padding:3px 8px;border-radius:6px;">No more topics can be added</span>
            </div>
          ` : `
            <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:12px 14px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
              <div style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:#1e40af;">
                <i data-lucide="zap" style="width:15px;height:15px;color:#2563eb;"></i> ⚡ 1-Click Generate (Max 10/Unit):
              </div>
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                ${(10 - list.length) >= 3 ? `<button type="button" class="btn btn-outline btn-sm" onclick="quickGenerateTopicsModal('${unitId}', '${unitNo}', 3)" style="background:#fff;padding:4px 10px;font-size:11.5px;">+3 Topics</button>` : ''}
                ${(10 - list.length) >= 5 ? `<button type="button" class="btn btn-primary btn-sm" onclick="quickGenerateTopicsModal('${unitId}', '${unitNo}', 5)" style="padding:4px 12px;font-size:11.5px;font-weight:700;">⚡ +5 Topics</button>` : ''}
                ${(10 - list.length) > 0 ? `<button type="button" class="btn btn-outline btn-sm" onclick="quickGenerateTopicsModal('${unitId}', '${unitNo}', ${10 - list.length})" style="background:#fff;padding:4px 10px;font-size:11.5px;font-weight:700;color:#059669;">+${10 - list.length} (Fill to 10)</button>` : ''}
                <button type="button" class="btn btn-outline btn-sm" onclick="closeModal('topics-modal'); switchToTopicsTab('${unitId}')" style="background:#fff;padding:4px 10px;font-size:11.5px;color:#2563eb;border-color:#bfdbfe;font-weight:700;display:inline-flex;align-items:center;gap:4px;">
                  <i data-lucide="external-link" style="width:12px;height:12px;"></i> Table View
                </button>
              </div>
            </div>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin-bottom:16px;">
              <div style="font-size:12.5px;font-weight:700;color:#1e293b;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;">
                <span style="display:inline-flex;align-items:center;gap:6px;"><i data-lucide="plus-circle" style="width:15px;height:15px;color:#2563eb;"></i> Quick Add Subtopic</span>
                <span style="font-size:11px;font-weight:700;color:#64748b;background:#e2e8f0;padding:2px 8px;border-radius:6px;">${list.length} / 10 Topics (${10 - list.length} slots left)</span>
              </div>
          `}
          ${list.length < 10 ? `
            <div style="display:flex;gap:8px;align-items:center;">
              <div style="flex:0 0 85px;">
                <input id="new-topic-no" class="field-input" placeholder="No." value="${nextSubNo}" style="font-weight:600;text-align:center;">
              </div>
              <div style="flex:1;">
                <input id="new-topic-title" class="field-input" placeholder="Topic title (e.g. Introduction & Basic Concepts)" onkeydown="if(event.key==='Enter') addSingleTopic('${unitId}', '${unitNo}')">
              </div>
              <button class="btn btn-primary btn-sm" onclick="addSingleTopic('${unitId}', '${unitNo}')" style="white-space:nowrap;">
                <i data-lucide="plus"></i> Add
              </button>
            </div>
            <div style="margin-top:10px;padding-top:10px;border-top:1px dashed #cbd5e1;display:flex;justify-content:space-between;align-items:center;">
              <button type="button" class="btn btn-ghost btn-sm" onclick="toggleBulkTopicsBox()" style="font-size:12px;color:#2563eb;padding:0;">
                <i data-lucide="file-text" style="width:13px;height:13px;"></i> Bulk Import Multiple Topics
              </button>
            </div>
            <div id="bulk-topics-box" style="display:none;margin-top:10px;">
              <textarea id="bulk-topics-text" class="field-input" rows="4" placeholder="${unitNo}.1 Topic one\n${unitNo}.2 Topic two\n${unitNo}.3 Topic three\n(One per line - max ${10 - list.length} topics allowed)" style="resize:vertical;font-size:12px;padding:8px;"></textarea>
              <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px;">
                <button type="button" class="btn btn-ghost btn-sm" onclick="toggleBulkTopicsBox()">Cancel</button>
                <button type="button" class="btn btn-primary btn-sm" onclick="addBulkTopics('${unitId}', '${unitNo}')">
                  <i data-lucide="upload"></i> Import Topics
                </button>
              </div>
            </div>
          </div>` : ''}
        `;

        if (list.length === 0) {
          html += `
            <div style="text-align:center;padding:36px 16px;background:#ffffff;border:1px dashed #cbd5e1;border-radius:12px;color:#64748b;">
              <i data-lucide="book-open" style="width:32px;height:32px;color:#94a3b8;margin-bottom:8px;"></i>
              <div style="font-size:14px;font-weight:600;color:#334155;">No subtopics added yet</div>
              <div style="font-size:12px;color:#94a3b8;margin-top:4px;">Add subtopics using the quick add box above (e.g. ${unitNo}.1, ${unitNo}.2)</div>
            </div>
          `;
        } else {
          html += `<div style="display:flex;flex-direction:column;gap:8px;">`;
          for (const item of list) {
            const isDone = !!item.is_completed;
            const completedDate = item.completed_at ? new Date(item.completed_at).toLocaleDateString() : '';
            html += `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:${isDone ? '#f0fdf4' : '#ffffff'};border:1px solid ${isDone ? '#bbf7d0' : '#e2e8f0'};border-radius:10px;transition:all 0.15s ease;">
                <div style="display:flex;align-items:center;gap:12px;flex:1;min-width:0;">
                  <input type="checkbox" ${isDone ? 'checked' : ''} onchange="toggleTopic('${item.id}', this.checked, '${unitId}', '${unitNo}')" style="width:16px;height:16px;cursor:pointer;accent-color:#16a34a;">
                  <span style="padding:2px 8px;border-radius:6px;background:${isDone ? '#dcfce7' : '#eff6ff'};color:${isDone ? '#166534' : '#1e40af'};font-weight:700;font-size:12px;flex:0 0 auto;">
                    ${item.topic_no}
                  </span>
                  <div style="flex:1;min-width:0;">
                    <div style="font-size:13px;font-weight:${isDone ? '500' : '600'};color:${isDone ? '#475569' : '#0f172a'};${isDone ? 'text-decoration:line-through;' : ''}white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                      ${item.topic_title}
                    </div>
                    ${completedDate ? `<div style="font-size:11px;color:#16a34a;margin-top:1px;"><i class="fa-solid fa-check" style="margin-right:3px;"></i> Covered on ${completedDate}</div>` : ''}
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;margin-left:12px;flex:0 0 auto;">
                  <span class="badge ${isDone ? 'badge-green' : 'badge-gray'}" style="font-size:11px;font-weight:600;">
                    ${isDone ? 'Completed' : 'Pending'}
                  </span>
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" onclick='editTopicModal("${item.id}", "${(item.topic_no||'').replace(/"/g, "&quot;")}", "${(item.topic_title||'').replace(/"/g, "&quot;")}", "${unitId}", "${unitNo}")' title="Edit Topic" style="width:28px;height:28px;padding:0;">
                    <i data-lucide="pencil" style="width:13px;height:13px;"></i>
                  </button>
                  <button type="button" class="btn btn-danger btn-icon btn-sm" onclick="deleteTopic('${item.id}', '${unitId}', '${unitNo}')" title="Soft Delete Topic" style="width:28px;height:28px;padding:0;">
                    <i data-lucide="trash-2" style="width:13px;height:13px;"></i>
                  </button>
                </div>
              </div>
            `;
          }
          html += `</div>`;
        }

        body.innerHTML = html;
        lucide.createIcons({ nodes: [body] });
      } catch (err) {
        body.innerHTML = `<div style="padding:20px;text-align:center;color:#ef4444;"><i data-lucide="alert-circle" style="width:24px;height:24px;margin-bottom:6px;"></i><div>${err.message || 'Failed to load subtopics'}</div></div>`;
        lucide.createIcons({ nodes: [body] });
      }
    };

    window.toggleBulkTopicsBox = function() {
      const box = $('bulk-topics-box');
      if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
    };

    window.toggleTopic = async function(topicId, isCompleted, unitId, unitNo) {
      try {
        const { data: res, error } = await sb.functions.invoke('api', {
          body: {
            action: 'toggle_topic_completion',
            data: { topic_id: topicId, is_completed: isCompleted }
          }
        });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Failed to update topic status');

        toast(isCompleted ? 'Topic marked as completed' : 'Topic marked as pending', 'success');
        await loadUnitTopics(unitId, unitNo);
        // Refresh underlying table to update completed count and progress bar
        fetchData();
      } catch (err) {
        toast(err.message, 'error');
        await loadUnitTopics(unitId, unitNo);
      }
    };

    window.addSingleTopic = async function(unitId, unitNo) {
      const noInput = $('new-topic-no');
      const titleInput = $('new-topic-title');
      const topicNo = noInput ? noInput.value.trim() : '';
      const topicTitle = titleInput ? titleInput.value.trim() : '';

      if (!topicTitle) {
        toast('Please enter a topic title', 'warning');
        if (titleInput) titleInput.focus();
        return;
      }

      // Check existing topics in unit to prevent duplicates & enforce 10 topics max limit
      const effectiveNo = topicNo || `${unitNo}.1`;
      const { data: exTopics } = await sb.from('syllabus_topics')
        .select('topic_no, topic_title')
        .eq('unit_id', unitId)
        .is('deleted_at', null);

      if (exTopics && exTopics.length >= 10) {
        toast('Maximum limit of 10 topics reached for this unit. Cannot add more.', 'warning');
        return;
      }

      if (exTopics && exTopics.length > 0) {
        const noNorm = effectiveNo.trim().toLowerCase();
        const titleNorm = topicTitle.trim().toLowerCase();
        if (exTopics.some(t => String(t.topic_no || '').trim().toLowerCase() === noNorm)) {
          toast(`Topic number "${effectiveNo}" already exists in this unit. Please use a unique number.`, 'warning');
          return;
        }
        if (exTopics.some(t => String(t.topic_title || '').trim().toLowerCase() === titleNorm)) {
          toast(`A topic with title "${topicTitle}" already exists in this unit.`, 'warning');
          return;
        }
      }

      try {
        const payload = {
          institute_id: S.sel.institute_id,
          subject_id: S.sel.subject_id,
          unit_id: unitId,
          topic_no: effectiveNo,
          topic_title: topicTitle
        };

        const { data: res, error } = await sb.functions.invoke('api', {
          body: { action: 'create_syllabus_topic', data: payload }
        });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Failed to create topic');

        toast('Topic added successfully', 'success');
        await loadUnitTopics(unitId, unitNo);
        fetchData();
      } catch (err) {
        toast(err.message, 'error');
      }
    };

    window.addBulkTopics = async function(unitId, unitNo) {
      const textEl = $('bulk-topics-text');
      const text = textEl ? textEl.value.trim() : '';
      if (!text) {
        toast('Please enter one or more topics', 'warning');
        return;
      }

      let lines = text.split(/[\n]+/).map(l => l.trim()).filter(Boolean);

      const { data: exTopicsForBulk } = await sb.from('syllabus_topics')
        .select('topic_no')
        .eq('unit_id', unitId)
        .is('deleted_at', null);

      const currentCount = exTopicsForBulk ? exTopicsForBulk.length : 0;
      if (currentCount >= 10) {
        toast('Maximum limit of 10 topics reached for this unit.', 'warning');
        return;
      }

      const availableSlots = 10 - currentCount;
      if (lines.length > availableSlots) {
        toast(`Only ${availableSlots} slot(s) remaining (Max 10 topics per unit). Importing the first ${availableSlots} topic(s).`, 'warning');
        lines = lines.slice(0, availableSlots);
      }

      const payloads = lines.map((line, idx) => {
        const match = line.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:-]?\s*(.*)$/);
        return {
          institute_id: S.sel.institute_id,
          subject_id: S.sel.subject_id,
          unit_id: unitId,
          topic_no: match ? match[1] : `${unitNo}.${idx + 1}`,
          topic_title: match ? (match[2].trim() || match[1]) : line
        };
      });

      try {
        const { data: res, error } = await sb.functions.invoke('api', {
          body: { action: 'create_syllabus_topic', data: payloads }
        });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Failed to import topics');

        toast(`${payloads.length} topic(s) imported successfully`, 'success');
        if (textEl) textEl.value = '';
        toggleBulkTopicsBox();
        await loadUnitTopics(unitId, unitNo);
        fetchData();
      } catch (err) {
        toast(err.message, 'error');
      }
    };

    
    window.editTopicModal = async function(topicId, currentNo, currentTitle, unitId, unitNo) {
      let tNo = currentNo, tTitle = currentTitle;
      if (!tTitle && S.rows) {
        const found = S.rows.find(r => String(r.id) === String(topicId));
        if (found) { tNo = found.topic_no; tTitle = found.topic_title; }
      }
      const newTitle = prompt('Edit Topic Title:', tTitle);
      if (newTitle === null) return;
      if (!newTitle.trim()) { toast('Topic title cannot be empty', 'warning'); return; }
      const newNo = prompt('Edit Topic Number (e.g. 1.1):', currentNo);
      if (newNo === null) return;

      try {
        const { data: res, error } = await sb.functions.invoke('api', {
          body: {
            action: 'update_record',
            data: {
              table: 'syllabus_topics',
              id: topicId,
              payload: {
                topic_no: (newNo.trim() || currentNo),
                topic_title: newTitle.trim()
              }
            }
          }
        });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Failed to update topic');
        toast('Topic updated successfully', 'success');
        await loadUnitTopics(unitId, unitNo);
        fetchData();
      } catch(e) {
        toast(e.message, 'error');
      }
    };

    window.deleteTopic = async function(topicId, unitId, unitNo) {
      if (!confirm('Are you sure you want to delete this topic?')) return;

      try {
        const { data: res, error } = await sb.functions.invoke('api', {
          body: { action: 'delete_record', data: { table: 'syllabus_topics', id: topicId } }
        });
        if (error) throw error;
        if (res && !res.success) throw new Error(res.error || 'Failed to delete topic');

        toast('Topic deleted', 'success');
        // Unit stats already updated atomically by soft_delete_record in api.ts
        await loadUnitTopics(unitId, unitNo);
        fetchData();
      } catch (err) {
        toast(err.message, 'error');
      }
    };

    function setupEventListeners() {
      $('toggle-deleted').addEventListener('change', e => {
        S.showDeleted = e.target.checked;
        S.page = 1;
        fetchData();
      });

      // search
      let searchTimeout;
      $('search-input').addEventListener('input', e => {
        S.query = e.target.value.trim();
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => { S.page = 1; fetchData(); }, 400);
      });

      // pagination arrows
      $('btn-prev').addEventListener('click', () => { if (S.page > 1) { S.page--; fetchData(); } });
      $('btn-next').addEventListener('click', () => { const p = Math.ceil((S.totalRecords || 0) / S.perPage) || 1; if (S.page < p) { S.page++; fetchData(); } });

      // add new
      $('btn-add').addEventListener('click', async () => {
        const cfg = TABS[S.tab];
        if (cfg.isDashboard) return;

        if (S.tab === 'syllabus_units') {
          openBulkSemesterUnitModal();
          return;
        }

        if (S.tab === 'syllabus_topics') {
          if (!S.sel.unit_id) {
            toast('Please select a Unit in the filter bar above first.', 'warning');
            return;
          }
          openBulkMultiUnitModal(S.sel.unit_id);
          return;
        }

        const reqFilters = cfg.filters || [];
        if (reqFilters.length && !reqFilters.every(f => S.sel[f])) {
          toast(`Please select ${reqFilters.map(f => (HIERARCHY.find(h => h.key === f) || {}).label || f).join(', ')} first.`, 'warning');
          return;
        }
        $('modal-title').textContent = (S.tab === 'syllabus_topics') ? 'Add Topics' : `Add New — ${cfg.title}`;

        // Header CSV actions toolbar beside close button
        const headerCsvEl = $('modal-header-csv');
        if (headerCsvEl) {
          if (S.tab === 'subjects') {
            headerCsvEl.innerHTML = `
              <div style="display:flex; align-items:center; gap:10px;">
                <div style="display:flex; gap:4px; background:#f1f5f9; padding:4px; border-radius:10px; border:1px solid #e2e8f0;">
                  <button type="button" id="subj-tab-manual-btn" onclick="switchSubjectAddSection('manual')" style="border:none; background:white; color:#0f172a; font-weight:700; font-size:12px; padding:6px 14px; border-radius:7px; cursor:pointer; box-shadow:0 1px 3px rgba(0,0,0,0.06); display:flex; align-items:center; gap:6px; transition:all 0.15s ease;">
                    <i data-lucide="layers" style="width:14px; height:14px;"></i> <span>Manual Bulk Entry</span>
                  </button>
                  <button type="button" id="subj-tab-upload-btn" onclick="switchSubjectAddSection('upload')" style="border:none; background:transparent; color:#64748b; font-weight:700; font-size:12px; padding:6px 14px; border-radius:7px; cursor:pointer; display:flex; align-items:center; gap:6px; transition:all 0.15s ease;">
                    <i data-lucide="file-spreadsheet" style="width:14px; height:14px;"></i> <span>File Upload (CSV)</span>
                  </button>
                </div>
              </div>
            `;
            if (window.lucide) lucide.createIcons({ nodes: [headerCsvEl] });
          } else if (['departments', 'classes', 'semesters', 'batches', 'syllabus_units', 'syllabus_topics'].includes(S.tab)) {
            headerCsvEl.innerHTML = `
              <div style="display:flex; align-items:center; gap:8px;">
                <button type="button" class="btn btn-outline btn-sm" onclick="downloadAcademicSample('${S.tab}')" style="font-size:11.5px; padding:5px 12px; border-radius:8px; display:inline-flex; align-items:center; gap:6px; background:#fff;">
                  <i class="fa-solid fa-download" style="color:var(--blue);"></i> Sample CSV
                </button>
                <label class="btn btn-primary btn-sm" style="font-size:11.5px; padding:5px 12px; border-radius:8px; cursor:pointer; margin:0; display:inline-flex; align-items:center; gap:6px;">
                  <i class="fa-solid fa-upload"></i> Upload CSV
                  <input type="file" accept=".csv" style="display:none;" onchange="handleAcademicCsvUpload(this, '${S.tab}')">
                </label>
              </div>
            `;
          } else {
            headerCsvEl.innerHTML = '';
          }
        }

        $('modal-body').innerHTML = '<div style="padding:20px;text-align:center"><i data-lucide="loader-2" style="animation:spin 1s linear infinite"></i> Loading...</div>';
        lucide.createIcons({ nodes: [$('modal-body')] });
        const modalBox = $('create-modal').querySelector('.modal-box');
        if (S.tab === 'syllabus_units' || S.tab === 'syllabus_topics') {
          modalBox.classList.add('full');
        } else {
          modalBox.classList.remove('full');
        }
        openModal('create-modal');

        $('modal-body').innerHTML = await buildCreateForm(S.tab);
        if (['batches', 'subjects', 'syllabus_units', 'syllabus_topics'].includes(S.tab)) {
          if (S.tab === 'syllabus_topics') {
            generateTopics(5);
          } else {
            addDynRow(S.tab);
          }
        }
        lucide.createIcons({ nodes: [$('modal-body')] });
      });

      // refresh
      $('btn-refresh').addEventListener('click', fetchData);

      // modal close buttons
      $('modal-close').addEventListener('click', () => closeModal('create-modal'));
      $('modal-cancel').addEventListener('click', () => closeModal('create-modal'));
      $('edit-close').addEventListener('click', () => closeModal('edit-modal'));
      $('edit-cancel').addEventListener('click', () => closeModal('edit-modal'));
      $('delete-cancel').addEventListener('click', () => closeModal('delete-modal'));

      // submit
      $('modal-submit').addEventListener('click', handleCreate);

      // close on backdrop click
      $('backdrop').addEventListener('click', () => {
        closeModal('create-modal');
        closeModal('edit-modal');
        closeModal('delete-modal');
        closeModal('topics-modal');
        closeModal('bulk-syllabus-modal');
      });
    }

    // ================================================================
    // BULK MULTI-UNIT SYLLABUS BUILDER (ZERO DUPLICATES · MAX 10/UNIT)
    // ================================================================
    window._bulkSyllabusMode = 'matrix';
    window._bulkSyllabusUnits = [];
    window._bulkSyllabusTopicsMap = {};
    window._bulkSyllabusCounts = {};
    window._bulkParsedPayloads = [];

    window.openBulkMultiUnitModal = async function(targetUnitId) {
      window._singleUnitTargetId = targetUnitId || null;
      // 1. Resolve active subject
      let subId = S.sel.subject_id;
      if (!subId && S.sel.unit_id) {
        const u = S.cache?.['units_map']?.[S.sel.unit_id];
        if (u && u.subject_id) subId = u.subject_id;
      }
      if (!subId && targetUnitId) {
        const u = S.cache?.['units_map']?.[targetUnitId];
        if (u && u.subject_id) subId = u.subject_id;
      }
      if (!subId) {
        toast('Please select a Subject in the filter bar above first.', 'warning');
        return;
      }

      openModal('bulk-syllabus-modal');
      const body = $('bulk-syllabus-modal-body');
      const subTag = $('bulk-subject-name-tag');
      const subTitle = $('bulk-syllabus-modal-sub');
      const modalTitleEl = document.querySelector('#bulk-syllabus-modal .modal-title');

      // Fetch Subject Name
      let subjName = 'Selected Subject';
      try {
        const { data: sData } = await sb.from('subjects').select('subject_name, subject_code').eq('id', subId).maybeSingle();
        if (sData) subjName = `${sData.subject_name}${sData.subject_code ? ' (' + sData.subject_code + ')' : ''}`;
      } catch(e) {}
      if (modalTitleEl) {
        modalTitleEl.textContent = window._singleUnitTargetId ? 'Add Unit Topics' : 'Bulk Multi-Unit Syllabus Builder';
      }
      if (subTag) {
        subTag.textContent = subjName;
      } else if (subTitle) {
        subTitle.innerHTML = `<span id="bulk-subject-name-tag" style="background:#e0e7ff; color:#3730a3; padding:2px 8px; border-radius:6px; font-weight:800; font-size:12px;">${subjName}</span> <span style="color:#64748b;">&bull; Max 10 topics/unit &bull; Zero duplicates</span>`;
      }

      body.innerHTML = `
        <div style="padding:40px; text-align:center; color:#64748b;">
          <i data-lucide="loader-2" style="animation:spin 1s linear infinite; width:28px; height:28px; margin-bottom:10px; color:#4f46e5;"></i>
          <div style="font-size:13.5px; font-weight:700;">Loading subject units and existing topics...</div>
        </div>
      `;
      if (window.lucide) lucide.createIcons({ nodes: [body] });

      try {
        // 2. Fetch all active units for this subject
        const { data: allUnits, error: uErr } = await sb
          .from('syllabus_units')
          .select('id, unit_no, unit_name, description, total_topics, current_percent, institute_id, subject_id')
          .eq('subject_id', subId)
          .is('deleted_at', null)
          .order('unit_no', { ascending: true });

        if (uErr) throw uErr;

        let units = allUnits || [];
        if (window._singleUnitTargetId) {
          const filtered = units.filter(u => u.id === window._singleUnitTargetId);
          if (filtered.length > 0) units = filtered;
        }

        // If single unit mode, update header to show the specific unit
        if (window._singleUnitTargetId && units.length > 0) {
          const targetUnit = units[0];
          if (modalTitleEl) {
            modalTitleEl.textContent = `Add Topics — Unit ${targetUnit.unit_no}`;
          }
          if (subTitle) {
            subTitle.innerHTML = `
              <span style="background:#e0e7ff; color:#3730a3; padding:2px 8px; border-radius:6px; font-weight:800; font-size:12px; margin-right:6px;">${subjName}</span>
              <span style="background:#f1f5f9; color:#1e293b; padding:2px 8px; border-radius:6px; font-weight:800; font-size:12px; margin-right:6px;">Unit ${targetUnit.unit_no}: ${targetUnit.unit_name}</span>
              <span style="color:#64748b;">&bull; Max 10 topics/unit &bull; Zero duplicates</span>
            `;
          }
        }

        // If no units exist yet:
        if (!units || units.length === 0) {
          body.innerHTML = `
            <div style="padding: 30px 20px; text-align: center;">
              <div style="width: 52px; height: 52px; border-radius: 14px; background: #eff6ff; color: #3b82f6; display: grid; place-items: center; margin: 0 auto 14px; font-size: 24px;">
                <i data-lucide="layers"></i>
              </div>
              <h3 style="margin: 0 0 6px 0; font-size: 16px; font-weight: 800; color: #1e293b;">No Units Found</h3>
              <p style="margin: 0 0 20px 0; font-size: 13px; color: #64748b; max-width: 420px; margin-inline: auto;">
                Please create units for this subject before adding topics.
              </p>
              <button type="button" class="btn btn-primary" onclick="autoCreateSubjectUnits('${subId}')" style="background: linear-gradient(135deg, #4f46e5, #7c3aed); border: none; padding: 10px 20px; font-size: 13.5px; font-weight: 800;">
                <i data-lucide="sparkles"></i> ⚡ Auto-Create Standard Units (Unit 1 to 5)
              </button>
            </div>
          `;
          if (window.lucide) lucide.createIcons({ nodes: [body] });
          return;
        }

        window._bulkSyllabusUnits = units;

        // 3. Fetch all existing topics for these units from syllabus_topics
        const unitIds = units.map(u => u.id);
        let topics = [];
        try {
          const { data: tData, error: tErr } = await sb
            .from('syllabus_topics')
            .select('id, unit_id, topic_no, topic_title, is_completed')
            .in('unit_id', unitIds)
            .is('deleted_at', null)
            .order('topic_no', { ascending: true });
          if (!tErr && tData) topics = tData;
        } catch (e) {
          console.warn('Topics query notice:', e);
        }

        // Map topics by unit_id
        const topicsMap = {};
        units.forEach(u => topicsMap[u.id] = []);
        if (topics && topics.length > 0) {
          topics.forEach(t => {
            if (topicsMap[t.unit_id]) topicsMap[t.unit_id].push(t);
          });
        }

        // If unit has 0 topics in syllabus_topics, check syllabus_units.description and total_topics
        units.forEach(u => {
          if (topicsMap[u.id].length === 0) {
            if (u.description && u.description.trim()) {
              const lines = u.description.split(/[\r\n]+/).map(l => l.trim()).filter(Boolean);
              lines.forEach((l, idx) => {
                const match = l.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:-]?\s*(.*)$/);
                topicsMap[u.id].push({
                  id: `desc_${u.id}_${idx}`,
                  unit_id: u.id,
                  topic_no: match ? match[1] : `${u.unit_no}.${idx + 1}`,
                  topic_title: match ? (match[2].trim() || match[1]) : l,
                  is_completed: false,
                  is_from_desc: true
                });
              });
            } else if (Number(u.total_topics) > 0) {
              const cnt = Math.min(10, Number(u.total_topics));
              for (let i = 1; i <= cnt; i++) {
                topicsMap[u.id].push({
                  id: `tot_${u.id}_${i}`,
                  unit_id: u.id,
                  topic_no: `${u.unit_no}.${i}`,
                  topic_title: `Topic ${u.unit_no}.${i}`,
                  is_completed: false,
                  is_from_desc: true
                });
              }
            }
          }

          // Natural sort existing topics (1.1, 1.2 ... 1.10)
          topicsMap[u.id].sort((a, b) => {
            const numA = parseFloat(a.topic_no) || 0;
            const numB = parseFloat(b.topic_no) || 0;
            if (numA !== numB) return numA - numB;
            return String(a.topic_no || '').localeCompare(String(b.topic_no || ''), undefined, { numeric: true });
          });
        });
        window._bulkSyllabusTopicsMap = topicsMap;

        // Initialize proposed counts per unit (0 if already populated, 4 if empty)
        window._bulkSyllabusCounts = {};
        units.forEach(u => {
          const exCount = topicsMap[u.id].length;
          const slots = Math.max(0, 10 - exCount);
          window._bulkSyllabusCounts[u.id] = (exCount === 0) ? Math.min(4, slots) : 0;
        });

        // Switch to current tab
        switchBulkSyllabusTab(window._bulkSyllabusMode || 'matrix');

      } catch (err) {
        body.innerHTML = `<div style="padding:24px; color:#ef4444; text-align:center;">Failed to load syllabus units: ${err.message}</div>`;
        console.error(err);
      }
    };

    window.switchBulkSyllabusTab = function(mode) {
      window._bulkSyllabusMode = mode;
      const matrixBtn = $('bulk-tab-matrix-btn');
      const pasteBtn = $('bulk-tab-paste-btn');

      if (matrixBtn && pasteBtn) {
        if (mode === 'matrix') {
          matrixBtn.style.background = 'white';
          matrixBtn.style.color = '#1e293b';
          matrixBtn.style.boxShadow = '0 1px 3px rgba(0,0,0,0.06)';
          pasteBtn.style.background = 'transparent';
          pasteBtn.style.color = '#64748b';
          pasteBtn.style.boxShadow = 'none';
        } else {
          pasteBtn.style.background = 'white';
          pasteBtn.style.color = '#1e293b';
          pasteBtn.style.boxShadow = '0 1px 3px rgba(0,0,0,0.06)';
          matrixBtn.style.background = 'transparent';
          matrixBtn.style.color = '#64748b';
          matrixBtn.style.boxShadow = 'none';
        }
      }

      if (mode === 'matrix') {
        renderBulkMatrixView();
      } else {
        renderBulkPasteView();
      }
    };

    window.renderBulkMatrixView = function() {
      const body = $('bulk-syllabus-modal-body');
      if (!body) return;
      const units = window._bulkSyllabusUnits || [];
      const topicsMap = window._bulkSyllabusTopicsMap || {};
      const isSingle = (units.length === 1);

      let topBannerHtml = '';
      if (isSingle) {
        topBannerHtml = `
          <div style="margin-bottom:14px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; padding:10px 14px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
            <div style="font-size:12px; color:#1e40af; font-weight:700; display:flex; align-items:center; gap:6px;">
              <i data-lucide="sparkles" style="width:15px; height:15px; color:#2563eb;"></i> Set how many new topics to create for Unit ${units[0].unit_no} (Max 10 total).
            </div>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn-outline btn-xs" onclick="setBulkUnitCount('${units[0].id}', 3)" style="font-size:11px; font-weight:700; background:white;">+3 Topics</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="setBulkUnitCount('${units[0].id}', 5)" style="font-size:11px; font-weight:700; background:white;">+5 Topics</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="adjustBulkUnitCount('${units[0].id}', 1)" style="font-size:11px; font-weight:700; background:white;">➕ Add 1</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="setBulkUnitCount('${units[0].id}', 0)" style="font-size:11px; font-weight:700; background:white;">🔄 Reset</button>
            </div>
          </div>
        `;
      } else {
        topBannerHtml = `
          <div style="margin-bottom:14px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; padding:10px 14px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
            <div style="font-size:12px; color:#1e40af; font-weight:700; display:flex; align-items:center; gap:6px;">
              <i data-lucide="sparkles" style="width:15px; height:15px; color:#2563eb;"></i> Set how many new topics to create for each unit (Max 10 total/unit).
            </div>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn-outline btn-xs" onclick="setAllBulkMatrixCounts('empty4')" style="font-size:11px; font-weight:700; background:white;">⚡ 4 Topics to Empty</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="setAllBulkMatrixCounts('add1')" style="font-size:11px; font-weight:700; background:white;">➕ Add 1 to Each</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="setAllBulkMatrixCounts('reset0')" style="font-size:11px; font-weight:700; background:white;">🔄 Reset All to 0</button>
            </div>
          </div>
        `;
      }

      let html = topBannerHtml + `<div style="display:flex; flex-direction:column; gap:12px;">`;

      let totalNewTopics = 0;

      units.forEach(u => {
        const exTopics = topicsMap[u.id] || [];
        const exCount = exTopics.length;
        const slotsRemaining = Math.max(0, 10 - exCount);
        const currentSelected = Math.min(slotsRemaining, Math.max(0, window._bulkSyllabusCounts[u.id] || 0));
        window._bulkSyllabusCounts[u.id] = currentSelected;
        totalNewTopics += currentSelected;

        // Calculate highest existing suffix for unit (e.g. if 2.1 exists, next is 2.2)
        let maxSuffix = 0;
        exTopics.forEach(t => {
          const m = String(t.topic_no || '').match(/\.([0-9]+)$/);
          if (m) {
            const num = parseInt(m[1], 10);
            if (num > maxSuffix) maxSuffix = num;
          } else {
            const numOnly = parseInt(t.topic_no, 10);
            if (numOnly > maxSuffix) maxSuffix = numOnly;
          }
        });

        // Proposed preview numbers
        const proposedPills = [];
        for (let i = 1; i <= currentSelected; i++) {
          const nextNo = `${u.unit_no}.${maxSuffix + i}`;
          proposedPills.push(nextNo);
        }

        const showCustom = !!(window._bulkTopicShowCustom && window._bulkTopicShowCustom[u.id]);

        html += `
          <div style="background:white; border:1.5px solid ${currentSelected > 0 ? '#818cf8' : '#e2e8f0'}; border-radius:14px; padding:14px 18px; box-shadow:0 1px 4px rgba(0,0,0,0.03); transition:all 0.15s ease;">
            <!-- Unit Header -->
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:10px; padding-bottom:8px; border-bottom:1px solid #f1f5f9;">
              <div style="display:flex; align-items:center; gap:8px;">
                <span style="background:#e0e7ff; color:#3730a3; font-weight:800; font-size:12px; padding:3px 9px; border-radius:6px; font-family:monospace;">
                  UNIT ${u.unit_no}
                </span>
                <span style="font-size:14px; font-weight:800; color:#0f172a;">${u.unit_name || 'Unit ' + u.unit_no}</span>
              </div>
              <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:12px; font-weight:800; padding:3px 10px; border-radius:6px; background:${exCount >= 10 ? '#fef2f2' : (exCount > 0 ? '#ecfdf5' : '#f8fafc')}; color:${exCount >= 10 ? '#dc2626' : (exCount > 0 ? '#059669' : '#64748b')}; border:1px solid ${exCount >= 10 ? '#fecaca' : (exCount > 0 ? '#a7f3d0' : '#e2e8f0')};">
                  ${exCount >= 10 ? '🔒 10/10 MAX' : `${exCount} / 10 Topics`}
                </span>
              </div>
            </div>

            <!-- Existing Topics Section (Prominent) -->
            ${exTopics.length > 0 ? `
              <div style="margin-bottom:10px;">
                <div style="font-size:11.5px; font-weight:800; color:#15803d; display:flex; align-items:center; gap:5px; margin-bottom:6px;">
                  <i class="fa-solid fa-circle-check" style="color:#10b981; font-size:12px;"></i>
                  <span>${exCount} Existing Topics in Unit ${u.unit_no}:</span>
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                  ${exTopics.map(t => `
                    <span style="background:#ecfdf5; border:1px solid #a7f3d0; color:#065f46; font-size:11.5px; font-weight:700; padding:4px 9px; border-radius:7px; display:inline-flex; align-items:center; gap:6px;" title="${t.topic_title || ''}">
                      <span style="background:#10b981; color:white; padding:1px 5px; border-radius:4px; font-size:10px; font-family:monospace; font-weight:800;">${t.topic_no}</span>
                      <span style="font-weight:600; color:#0f172a; max-width:160px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${t.topic_title || ('Topic ' + t.topic_no)}</span>
                    </span>
                  `).join('')}
                </div>
              </div>
            ` : `
              <div style="margin-bottom:10px; padding:6px 10px; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px; font-size:12px; color:#64748b; display:flex; align-items:center; gap:6px;">
                <span style="width:7px; height:7px; border-radius:50%; background:#94a3b8; display:inline-block;"></span>
                <span>No existing topics created yet for this unit (0 of 10 slots used).</span>
              </div>
            `}

            <!-- Add Topics Stepper -->
            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; padding-top:8px; border-top:1px dashed #e2e8f0;">
              <div style="display:flex; align-items:center; gap:8px;">
                <span style="font-size:12px; font-weight:800; color:#334155;">Add New Topics:</span>
                ${slotsRemaining > 0 ? `
                  <div style="display:inline-flex; align-items:center; background:#f1f5f9; border:1px solid #cbd5e1; border-radius:8px; overflow:hidden;">
                    <button type="button" onclick="adjustBulkUnitCount('${u.id}', -1)" style="border:none; background:transparent; width:30px; height:30px; cursor:pointer; font-weight:800; color:#475569; display:grid; place-items:center; font-size:14px;">-</button>
                    <input type="number" min="0" max="${slotsRemaining}" value="${currentSelected}" id="bulk-input-${u.id}" onchange="setBulkUnitCount('${u.id}', this.value)" 
                      style="width:40px; height:30px; border:none; text-align:center; font-weight:800; font-size:13px; background:white; outline:none; margin:0 !important; padding:0;">
                    <button type="button" onclick="adjustBulkUnitCount('${u.id}', 1)" style="border:none; background:transparent; width:30px; height:30px; cursor:pointer; font-weight:800; color:#475569; display:grid; place-items:center; font-size:14px;">+</button>
                  </div>
                  <span style="font-size:11px; font-weight:700; color:#64748b;">(${slotsRemaining} slot(s) left)</span>
                ` : `
                  <span style="background:#fee2e2; color:#991b1b; font-size:11px; font-weight:800; padding:3px 9px; border-radius:6px;">🔒 Maximum limit reached (10 topics)</span>
                `}
              </div>

              <!-- Proposed Topics Preview (Zero Duplicates) -->
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                ${proposedPills.length > 0 ? `
                  <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                    <span style="font-size:11px; font-weight:800; color:#4f46e5;">✨ Will create:</span>
                    ${proposedPills.map(p => `
                      <span style="background:#e0e7ff; color:#3730a3; font-size:11px; font-weight:800; padding:2px 8px; border-radius:5px; border:1px solid #c7d2fe; font-family:monospace;">
                        ${p}
                      </span>
                    `).join('')}
                  </div>
                  <button type="button" onclick="toggleBulkTopicCustomTitles('${u.id}')" style="border:none; background:transparent; color:#6366f1; font-weight:700; font-size:11px; cursor:pointer; text-decoration:underline;">
                    ${showCustom ? 'Hide Titles' : 'Customize Titles'}
                  </button>
                ` : ''}
              </div>
            </div>

            <!-- Optional Custom Titles Expansion -->
            ${(showCustom && proposedPills.length > 0) ? `
              <div style="margin-top:10px; padding:10px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px;">
                <div style="font-size:11px; font-weight:700; color:#64748b; margin-bottom:8px;">Custom Topic Titles (Optional):</div>
                <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:8px;">
                  ${proposedPills.map(p => `
                    <div style="display:flex; align-items:center; gap:6px;">
                      <span style="font-size:11px; font-weight:800; color:#475569; width:35px;">${p}:</span>
                      <input type="text" class="field-input" placeholder="e.g. Topic ${p} Title" value="${window._bulkTopicCustomTitles?.[u.id]?.[p] || ''}" 
                        oninput="window._bulkTopicCustomTitles = window._bulkTopicCustomTitles || {}; window._bulkTopicCustomTitles['${u.id}'] = window._bulkTopicCustomTitles['${u.id}'] || {}; window._bulkTopicCustomTitles['${u.id}']['${p}'] = this.value;"
                        style="height:28px; font-size:12px; padding:2px 8px;">
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        `;
      });

      html += `</div>`;
      body.innerHTML = html;
      if (window.lucide) lucide.createIcons({ nodes: [body] });

      const summaryBadge = $('bulk-syllabus-summary-badge');
      if (summaryBadge) {
        if (isSingle) {
          summaryBadge.innerHTML = `<span style="font-weight:800; color:#4338ca;">⚡ ${totalNewTopics} new topic(s)</span> will be created for Unit ${units[0].unit_no} (Zero duplicates)`;
        } else {
          summaryBadge.innerHTML = `<span style="font-weight:800; color:#4338ca;">⚡ ${totalNewTopics} new topic(s)</span> will be created across ${units.length} units (Zero duplicates)`;
        }
      }
    };

    window.toggleBulkTopicCustomTitles = function(unitId) {
      window._bulkTopicShowCustom = window._bulkTopicShowCustom || {};
      window._bulkTopicShowCustom[unitId] = !window._bulkTopicShowCustom[unitId];
      renderBulkMatrixView();
    };

    window.adjustBulkUnitCount = function(unitId, delta) {
      const units = window._bulkSyllabusUnits || [];
      const topicsMap = window._bulkSyllabusTopicsMap || {};
      const exCount = (topicsMap[unitId] || []).length;
      const slots = Math.max(0, 10 - exCount);
      const curr = window._bulkSyllabusCounts[unitId] || 0;
      const next = Math.max(0, Math.min(slots, curr + delta));
      window._bulkSyllabusCounts[unitId] = next;
      renderBulkMatrixView();
    };

    window.setBulkUnitCount = function(unitId, val) {
      const units = window._bulkSyllabusUnits || [];
      const topicsMap = window._bulkSyllabusTopicsMap || {};
      const exCount = (topicsMap[unitId] || []).length;
      const slots = Math.max(0, 10 - exCount);
      const num = parseInt(val, 10) || 0;
      window._bulkSyllabusCounts[unitId] = Math.max(0, Math.min(slots, num));
      renderBulkMatrixView();
    };

    window.setAllBulkMatrixCounts = function(mode) {
      const units = window._bulkSyllabusUnits || [];
      const topicsMap = window._bulkSyllabusTopicsMap || {};
      units.forEach(u => {
        const exCount = (topicsMap[u.id] || []).length;
        const slots = Math.max(0, 10 - exCount);
        if (mode === 'empty4') {
          if (exCount === 0) window._bulkSyllabusCounts[u.id] = Math.min(slots, 4);
        } else if (mode === 'add1') {
          window._bulkSyllabusCounts[u.id] = Math.min(slots, (window._bulkSyllabusCounts[u.id] || 0) + 1);
        } else if (mode === 'reset0') {
          window._bulkSyllabusCounts[u.id] = 0;
        } else if (typeof mode === 'number') {
          window._bulkSyllabusCounts[u.id] = Math.min(slots, mode);
        }
      });
      renderBulkMatrixView();
    };

    window.renderBulkPasteView = function() {
      const body = $('bulk-syllabus-modal-body');
      if (!body) return;
      const units = window._bulkSyllabusUnits || [];
      const isSingle = (units.length === 1);

      body.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; padding:12px 14px;">
            <div style="font-size:12.5px; font-weight:800; color:#1e40af; margin-bottom:4px; display:flex; align-items:center; gap:6px;">
              <i data-lucide="file-text" style="width:16px; height:16px; color:#2563eb;"></i> ${isSingle ? `Paste Subtopics for Unit ${units[0].unit_no} (${units[0].unit_name || 'Unit ' + units[0].unit_no})` : 'Paste Full Syllabus Text (PDF / Document)'}
            </div>
            <div style="font-size:11.5px; color:#475569; line-height:1.45;">
              ${isSingle ? `Paste subtopics line-by-line for Unit ${units[0].unit_no}. Topic numbers (${units[0].unit_no}.1, ${units[0].unit_no}.2...) will be assigned automatically. Existing topics are skipped to avoid duplicates!` : `Copy and paste directly from your syllabus. The parser identifies <b>Unit 1, Unit 2...</b> and each topic (<b>1.1, 1.2, 2.1...</b>). Any topic numbers that already exist in the database are automatically skipped!`}
            </div>
          </div>

          <div>
            <textarea id="bulk-paste-textarea" oninput="parseBulkPasteText()" placeholder="${isSingle ? `${units[0].unit_no}.1 Software Requirements Specification\n${units[0].unit_no}.2 Requirement Elicitation\n${units[0].unit_no}.3 Use Case Modeling` : `Unit 1: Introduction\n1.1 Concepts and Definitions\n1.2 System Architecture\n\nUnit 2: Advanced Topics\n2.1 Core Algorithms\n2.2 Process Lifecycle`}" 
              style="width:100%; box-sizing:border-box; height:180px; padding:12px 14px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:12.5px; font-family:monospace; line-height:1.45; outline:none; background:#f8fafc;"></textarea>
          </div>

          <!-- Parse Results Preview Container -->
          <div id="bulk-paste-results"></div>
        </div>
      `;
      if (window.lucide) lucide.createIcons({ nodes: [body] });
      parseBulkPasteText();
    };

    window.parseBulkPasteText = function() {
      const textarea = $('bulk-paste-textarea');
      const resultsEl = $('bulk-paste-results');
      const summaryBadge = $('bulk-syllabus-summary-badge');
      if (!textarea || !resultsEl) return;

      const raw = textarea.value || '';
      const units = window._bulkSyllabusUnits || [];
      const topicsMap = window._bulkSyllabusTopicsMap || {};

      const lines = raw.split(/[\r\n]+/).map(l => l.trim()).filter(Boolean);
      if (lines.length === 0) {
        resultsEl.innerHTML = '<div style="font-size:12px; color:#94a3b8; font-style:italic; padding:6px 0;">Paste syllabus text above to see live preview.</div>';
        window._bulkParsedPayloads = [];
        if (summaryBadge) summaryBadge.innerHTML = '0 new topics will be created';
        return;
      }

      // Parse by tracking current unit
      let currentUnitObj = (units.length === 1) ? units[0] : null;
      const parsedByUnit = {};
      units.forEach(u => parsedByUnit[u.id] = []);

      // Build map of existing topic numbers in database to guarantee zero duplicates
      const existingNoSet = new Set();
      units.forEach(u => {
        (topicsMap[u.id] || []).forEach(t => {
          existingNoSet.add(`${u.id}::${String(t.topic_no).trim().toLowerCase()}`);
        });
      });

      const newPayloads = [];
      const duplicatePills = [];

      lines.forEach(line => {
        // Detect Unit header: e.g. "Unit 1: ...", "Unit - 2 ...", "Chapter 3 ...", "Module 4 ..."
        const uMatch = line.match(/^(?:unit|chapter|module)\s*[-:]?\s*([0-9IVXLCDM]+)(?:[\s:.-]+(.*))?$/i);
        if (uMatch) {
          const rawNo = uMatch[1];
          let matchedUnit = units.find(u => String(u.unit_no).trim().toLowerCase() === rawNo.trim().toLowerCase());
          if (!matchedUnit) {
            const romanMap = { 'i': '1', 'ii': '2', 'iii': '3', 'iv': '4', 'v': '5', 'vi': '6' };
            const arab = romanMap[rawNo.toLowerCase()];
            if (arab) matchedUnit = units.find(u => String(u.unit_no) === arab);
          }
          if (matchedUnit) {
            currentUnitObj = matchedUnit;
            return;
          }
        }

        // Detect Topic item: e.g. "1.1 Concept of ...", "2.3 Memory ...", "1: Title"
        const tMatch = line.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:-]?\s*(.*)$/);
        if (tMatch) {
          let tNo = tMatch[1];
          const tTitle = tMatch[2].trim() || `Topic ${tNo}`;

          // Determine target unit
          let targetUnit = currentUnitObj;
          if (!targetUnit) {
            // Infer from topic_no prefix (e.g. "2.1" implies Unit 2)
            const prefix = tNo.split('.')[0];
            targetUnit = units.find(u => String(u.unit_no) === prefix);
          }
          if (!targetUnit) targetUnit = units[0]; // fallback to first unit

          if (targetUnit) {
            const key = `${targetUnit.id}::${tNo.toLowerCase()}`;
            const exCount = (topicsMap[targetUnit.id] || []).length;
            const parsedCount = parsedByUnit[targetUnit.id].filter(p => !p.is_dup).length;

            if (existingNoSet.has(key)) {
              parsedByUnit[targetUnit.id].push({
                topic_no: tNo,
                topic_title: tTitle,
                is_dup: true,
                reason: 'Already in DB'
              });
              duplicatePills.push(`${targetUnit.unit_no}.${tNo}`);
            } else if (exCount + parsedCount >= 10) {
              parsedByUnit[targetUnit.id].push({
                topic_no: tNo,
                topic_title: tTitle,
                is_dup: true,
                reason: 'Exceeds 10 topics limit'
              });
            } else {
              existingNoSet.add(key); // prevent duplicate in same paste
              const item = {
                institute_id: targetUnit.institute_id || S.sel.institute_id,
                subject_id: targetUnit.subject_id || S.sel.subject_id,
                unit_id: targetUnit.id,
                topic_no: tNo,
                topic_title: tTitle
              };
              parsedByUnit[targetUnit.id].push(item);
              newPayloads.push(item);
            }
          }
        }
      });

      window._bulkParsedPayloads = newPayloads;

      // Render parsed overview
      let previewHtml = `
        <div style="font-size:12px; font-weight:800; color:#1e293b; margin-bottom:8px; display:flex; align-items:center; justify-content:space-between;">
          <span>Parsed Preview (${newPayloads.length} new topics detected):</span>
          ${duplicatePills.length > 0 ? `<span style="color:#d97706; font-size:11px; font-weight:700;"><i class="fa-solid fa-filter"></i> ${duplicatePills.length} duplicate(s) skipped</span>` : ''}
        </div>
        <div style="display:flex; flex-direction:column; gap:8px;">
      `;

      units.forEach(u => {
        const list = parsedByUnit[u.id] || [];
        if (list.length === 0) return;
        previewHtml += `
          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:9px 12px;">
            <div style="font-size:12px; font-weight:800; color:#334155; margin-bottom:4px;">
              Unit ${u.unit_no}: ${u.unit_name} (${list.filter(t => !t.is_dup).length} new)
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:5px;">
              ${list.map(t => `
                <span style="font-size:11px; font-weight:700; padding:2px 7px; border-radius:6px; display:inline-flex; align-items:center; gap:4px; ${t.is_dup ? 'background:#fee2e2; color:#ef4444; border:1px solid #fecaca;' : 'background:#e0e7ff; color:#3730a3; border:1px solid #c7d2fe;'}">
                  ${t.is_dup ? '⚠️ Skipped' : '✨'} <b>${t.topic_no}</b> ${t.topic_title}
                </span>
              `).join('')}
            </div>
          </div>
        `;
      });

      previewHtml += `</div>`;
      resultsEl.innerHTML = previewHtml;

      if (summaryBadge) {
        summaryBadge.innerHTML = `<span style="font-weight:800; color:#4338ca;">⚡ ${newPayloads.length} new topic(s)</span> will be created across ${units.length} units (Zero duplicates)`;
      }
    };

    window.autoCreateSubjectUnits = async function(subjectId) {
      try {
        const instId = S.sel.institute_id;
        const defaultUnits = [
          { unit_no: '1', unit_name: 'Unit 1: Fundamentals', total_topics: 0 },
          { unit_no: '2', unit_name: 'Unit 2: Core Concepts', total_topics: 0 },
          { unit_no: '3', unit_name: 'Unit 3: Applied Principles', total_topics: 0 },
          { unit_no: '4', unit_name: 'Unit 4: Advanced Techniques', total_topics: 0 },
          { unit_no: '5', unit_name: 'Unit 5: Synthesis & Evaluation', total_topics: 0 }
        ];

        const inserts = defaultUnits.map(du => ({
          institute_id: instId,
          subject_id: subjectId,
          unit_no: du.unit_no,
          unit_name: du.unit_name,
          total_topics: du.total_topics,
          current_percent: 0,
          completed_topics: 0
        }));

        const { data: res, error } = await sb.functions.invoke('api', {
          body: { action: 'create_syllabus_unit', data: inserts }
        });
        if (error) throw error;
        toast('5 Standard Units created successfully! Now loading builder...', 'success');
        await openBulkMultiUnitModal();
        fetchData();
      } catch (e) {
        toast('Failed to create default units: ' + e.message, 'error');
      }
    };

    window.submitBulkMultiUnitSyllabus = async function() {
      const btn = $('btn-submit-bulk-syllabus');
      const units = window._bulkSyllabusUnits || [];
      const topicsMap = window._bulkSyllabusTopicsMap || {};

      let payloads = [];
      const newTopicsByUnit = {};

      if (window._bulkSyllabusMode === 'paste') {
        payloads = window._bulkParsedPayloads || [];
        payloads.forEach(p => {
          if (!newTopicsByUnit[p.unit_id]) newTopicsByUnit[p.unit_id] = [];
          newTopicsByUnit[p.unit_id].push(p);
        });
      } else {
        // Matrix mode
        units.forEach(u => {
          const exTopics = topicsMap[u.id] || [];
          const count = window._bulkSyllabusCounts[u.id] || 0;
          if (count <= 0) return;

          // Highest existing suffix
          let maxSuffix = 0;
          exTopics.forEach(t => {
            const m = String(t.topic_no || '').match(/\.([0-9]+)$/);
            if (m) {
              const num = parseInt(m[1], 10);
              if (num > maxSuffix) maxSuffix = num;
            } else {
              const numOnly = parseInt(t.topic_no, 10);
              if (numOnly > maxSuffix) maxSuffix = numOnly;
            }
          });

          newTopicsByUnit[u.id] = [];
          for (let i = 1; i <= count; i++) {
            const tNo = `${u.unit_no}.${maxSuffix + i}`;
            const customTitle = (window._bulkTopicCustomTitles?.[u.id]?.[tNo] || '').trim();
            const row = {
              institute_id: u.institute_id || S.sel.institute_id,
              subject_id: u.subject_id || S.sel.subject_id,
              unit_id: u.id,
              topic_no: tNo,
              topic_title: customTitle || `Topic ${tNo}`
            };
            payloads.push(row);
            newTopicsByUnit[u.id].push(row);
          }
        });
      }

      if (payloads.length === 0) {
        toast('No new topics to create. Please specify topic counts or paste syllabus.', 'info');
        return;
      }

      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i data-lucide="loader-2" style="animation:spin 1s linear infinite; width:14px; height:14px;"></i> Saving...';
        if (window.lucide) lucide.createIcons({ nodes: [btn] });
      }

      try {
        const affectedUnitIds = Array.from(new Set(payloads.map(p => p.unit_id).filter(Boolean)));

        // 1. Primary Save to syllabus_topics via Edge Function or Direct Insert
        let invokeSuccess = false;
        try {
          const { data: res, error } = await sb.functions.invoke('api', {
            body: { action: 'create_syllabus_topic', data: payloads }
          });
          if (!error && (res?.success || Array.isArray(res?.data) || Array.isArray(res))) {
            invokeSuccess = true;
          }
        } catch (apiErr) {
          console.warn('API edge invoke warning:', apiErr);
        }

        // Direct client fallback to ensure syllabus_topics rows exist in database
        try {
          const cleanPayloads = payloads.map(p => ({
            institute_id: p.institute_id,
            subject_id: p.subject_id,
            unit_id: p.unit_id,
            topic_no: p.topic_no,
            topic_title: p.topic_title,
            is_completed: false
          }));
          await sb.from('syllabus_topics').insert(cleanPayloads);
        } catch (dirErr) {
          console.warn('Direct client insert notice:', dirErr);
        }

        // 2. Synchronize syllabus_units table (total_topics & description text)
        // This ensures the unit card immediately reflects topic count and topics list
        for (const uId of affectedUnitIds) {
          try {
            const exTopics = topicsMap[uId] || [];
            const newAdded = newTopicsByUnit[uId] || [];
            const allTopicLines = [
              ...exTopics.map(t => `${t.topic_no} ${t.topic_title || ''}`.trim()),
              ...newAdded.map(t => `${t.topic_no} ${t.topic_title || ''}`.trim())
            ].filter(Boolean);

            const totalCount = allTopicLines.length;
            const descText = allTopicLines.join('\n');

            // Direct update to syllabus_units
            await sb.from('syllabus_units').update({
              total_topics: totalCount,
              description: descText,
              updated_at: new Date().toISOString()
            }).eq('id', uId);

            // Also invoke update_record on api for complete backend synchronization
            try {
              await sb.functions.invoke('api', {
                body: {
                  action: 'update_record',
                  data: {
                    table: 'syllabus_units',
                    id: uId,
                    payload: { total_topics: totalCount, description: descText }
                  }
                }
              });
            } catch(e) {}
          } catch (unitErr) {
            console.warn('Unit update notice:', unitErr);
          }
        }

        // 3. Update in-memory state so reopening modal or viewing tables immediately reflects
        affectedUnitIds.forEach(uId => {
          if (!window._bulkSyllabusTopicsMap[uId]) window._bulkSyllabusTopicsMap[uId] = [];
          const added = newTopicsByUnit[uId] || [];
          added.forEach(a => {
            window._bulkSyllabusTopicsMap[uId].push({
              id: a.id || ('top_' + Math.random().toString(36).substr(2, 9)),
              unit_id: a.unit_id,
              topic_no: a.topic_no,
              topic_title: a.topic_title,
              is_completed: false
            });
          });
          window._bulkSyllabusCounts[uId] = 0; // Reset counter after successful save
        });

        invalidateCache('syllabus_topics');
        invalidateCache('syllabus_units');
        if (S.cache) {
          delete S.cache['units_map'];
          delete S.cache['syllabus_topics'];
          delete S.cache['syllabus_units'];
        }

        toast(`🎉 Successfully saved ${payloads.length} topic(s) across units into database!`, 'success');
        closeModal('bulk-syllabus-modal');

        // If on syllabus_topics tab, set filter to first unit so table immediately displays topics
        if (S.tab === 'syllabus_topics' && affectedUnitIds.length > 0) {
          S.sel.unit_id = affectedUnitIds[0];
          const fUnit = document.getElementById('f-unit_id');
          if (fUnit) fUnit.value = affectedUnitIds[0];
        }

        await updateFilters();
        await fetchData();

      } catch (err) {
        toast('Error creating topics: ' + err.message, 'error');
        console.error(err);
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<i data-lucide="save"></i> <span>Save</span>';
          if (window.lucide) lucide.createIcons({ nodes: [btn] });
        }
      }
    };

    // ================================================================
    // BULK SEMESTER UNIT BUILDER (Multi-Subject Matrix with + / -)
    // ================================================================

    window.openBulkSemesterUnitModal = async function() {
      let semId = S.sel.semester_id;
      if (!semId && S.sel.subject_id) {
        const s = S.cache['subjects_map'] && S.cache['subjects_map'][S.sel.subject_id];
        if (s && s.semester_id) semId = s.semester_id;
      }
      if (!semId) {
        toast('Please select a Semester in the filter bar above first.', 'warning');
        return;
      }

      openModal('bulk-unit-modal');
      const body = $('bulk-unit-modal-body');
      const semTag = $('bulk-unit-semester-tag');

      // Fetch Semester Name
      let semName = 'Selected Semester';
      try {
        const { data: semData } = await sb.from('semesters').select('semester_name, semester_number').eq('id', semId).maybeSingle();
        if (semData) semName = semData.semester_name || `Semester ${semData.semester_number}`;
      } catch(e) {}
      if (semTag) semTag.textContent = semName;

      body.innerHTML = `
        <div style="padding:40px; text-align:center; color:#64748b;">
          <i data-lucide="loader-2" style="animation:spin 1s linear infinite; width:28px; height:28px; margin-bottom:10px; color:#0284c7;"></i>
          <div style="font-size:13.5px; font-weight:700;">Loading semester subjects and existing units...</div>
        </div>
      `;
      if (window.lucide) lucide.createIcons({ nodes: [body] });

      try {
        // Fetch all active subjects for this semester
        const { data: subjects, error: sErr } = await sb
          .from('subjects')
          .select('id, subject_name, subject_code, short_name, subject_type, subject_category')
          .eq('semester_id', semId)
          .is('deleted_at', null)
          .order('subject_name');
        if (sErr) throw sErr;

        if (!subjects || subjects.length === 0) {
          body.innerHTML = `
            <div style="padding:40px; text-align:center; color:#64748b;">
              <i data-lucide="alert-circle" style="width:36px; height:36px; color:#f59e0b; margin-bottom:12px;"></i>
              <div style="font-size:15px; font-weight:800; color:#0f172a;">No subjects found for ${semName}.</div>
              <div style="font-size:12.5px; margin-top:4px;">Please add subjects to this semester before creating syllabus units.</div>
            </div>
          `;
          if (window.lucide) lucide.createIcons({ nodes: [body] });
          return;
        }

        // Fetch existing units for all subjects in this semester
        const subIds = subjects.map(s => s.id);
        const { data: units, error: uErr } = await sb
          .from('syllabus_units')
          .select('id, unit_no, unit_name, description, total_topics, subject_id')
          .in('subject_id', subIds)
          .is('deleted_at', null)
          .order('unit_no');
        if (uErr) throw uErr;

        const existingMap = {};
        subjects.forEach(s => { existingMap[s.id] = []; });
        (units || []).forEach(u => {
          if (existingMap[u.subject_id]) existingMap[u.subject_id].push(u);
        });

        window._bulkUnitSubjects = subjects;
        window._bulkUnitExistingMap = existingMap;
        window._bulkUnitCounts = window._bulkUnitCounts || {};
        window._bulkUnitPrefixes = window._bulkUnitPrefixes || {};
        window._bulkUnitCustomNames = window._bulkUnitCustomNames || {};
        window._bulkUnitShowCustom = window._bulkUnitShowCustom || {};

        // Smart initialization of counts and prefixes:
        subjects.forEach(s => {
          const isPrac = (s.subject_type === 'PRACTICAL');
          if (!window._bulkUnitPrefixes[s.id]) {
            window._bulkUnitPrefixes[s.id] = isPrac ? 'Exp' : 'Unit';
          }
          if (window._bulkUnitCounts[s.id] === undefined) {
            const ex = existingMap[s.id] || [];
            window._bulkUnitCounts[s.id] = (ex.length === 0 && !isPrac) ? 5 : 0;
          }
        });

        renderBulkUnitMatrixView();

      } catch (err) {
        body.innerHTML = `<div style="padding:24px; color:#ef4444; text-align:center; font-weight:700;">Failed to load subjects: ${err.message}</div>`;
        console.error(err);
      }
    };

    window.setGlobalUniversityPattern = function(pattern) {
      const subjects = window._bulkUnitSubjects || [];
      window._bulkUnitPrefixes = window._bulkUnitPrefixes || {};
      window._bulkUnitCounts = window._bulkUnitCounts || {};
      const existingMap = window._bulkUnitExistingMap || {};

      subjects.forEach(s => {
        const isPrac = (s.subject_type === 'PRACTICAL');
        const ex = (existingMap[s.id] || []).length;

        if (pattern === 'mumbai') {
          // Mumbai University (MU): Modules for theory (6), Experiments for lab (10)
          window._bulkUnitPrefixes[s.id] = isPrac ? 'Exp' : 'Module';
          window._bulkUnitCounts[s.id] = isPrac ? Math.max(0, 10 - ex) : Math.max(0, 6 - ex);
        } else if (pattern === 'msbte') {
          // MSBTE Polytechnic: Units for theory (5), PrOs for lab manuals (12)
          window._bulkUnitPrefixes[s.id] = isPrac ? 'PrO' : 'Unit';
          window._bulkUnitCounts[s.id] = isPrac ? Math.max(0, 12 - ex) : Math.max(0, 5 - ex);
        } else if (pattern === 'sppu') {
          // SPPU / AICTE Engineering: Units (6), Experiments (10)
          window._bulkUnitPrefixes[s.id] = isPrac ? 'Exp' : 'Unit';
          window._bulkUnitCounts[s.id] = isPrac ? Math.max(0, 10 - ex) : Math.max(0, 6 - ex);
        } else if (pattern === 'it') {
          // Autonomous / CS / IT Labs: Modules (5), Lab Sessions (8)
          window._bulkUnitPrefixes[s.id] = isPrac ? 'Lab' : 'Module';
          window._bulkUnitCounts[s.id] = isPrac ? Math.max(0, 8 - ex) : Math.max(0, 5 - ex);
        }
      });

      toast(`Applied ${pattern.toUpperCase()} pattern across all subjects!`, 'info');
      renderBulkUnitMatrixView();
    };

    window.setBulkUnitSubjectPrefix = function(subId, prefix) {
      window._bulkUnitPrefixes = window._bulkUnitPrefixes || {};
      window._bulkUnitPrefixes[subId] = prefix;
      renderBulkUnitMatrixView();
    };

    window.renderBulkUnitMatrixView = function() {
      const body = $('bulk-unit-modal-body');
      if (!body) return;
      const subjects = window._bulkUnitSubjects || [];
      const existingMap = window._bulkUnitExistingMap || {};
      const counts = window._bulkUnitCounts || {};
      const prefixes = window._bulkUnitPrefixes || {};

      let html = `
        <!-- Top Board & Preset Toolbar -->
        <div style="margin-bottom:14px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; padding:12px 16px;">
          <!-- Row 1: University Pattern Presets -->
          <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid #e2e8f0;">
            <div style="font-size:12px; font-weight:800; color:#334155; display:flex; align-items:center; gap:6px;">
              <i data-lucide="graduation-cap" style="width:16px; height:16px; color:#4f46e5;"></i> University / Board Pattern:
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-xs" onclick="setGlobalUniversityPattern('mumbai')" style="font-size:11px; font-weight:700; background:white; color:#1e293b; border-color:#cbd5e1;">
                🏛️ Mumbai Univ (Module / Exp)
              </button>
              <button type="button" class="btn btn-outline btn-xs" onclick="setGlobalUniversityPattern('msbte')" style="font-size:11px; font-weight:700; background:white; color:#1e293b; border-color:#cbd5e1;">
                📜 MSBTE (Unit / PrO)
              </button>
              <button type="button" class="btn btn-outline btn-xs" onclick="setGlobalUniversityPattern('sppu')" style="font-size:11px; font-weight:700; background:white; color:#1e293b; border-color:#cbd5e1;">
                🔬 SPPU / Engg (Unit / Exp)
              </button>
              <button type="button" class="btn btn-outline btn-xs" onclick="setGlobalUniversityPattern('it')" style="font-size:11px; font-weight:700; background:white; color:#1e293b; border-color:#cbd5e1;">
                💻 CS / IT Labs (Module / Lab)
              </button>
            </div>
          </div>

          <!-- Row 2: Batch Quick Actions -->
          <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
            <div style="font-size:12px; color:#0f766e; font-weight:700; display:flex; align-items:center; gap:6px;">
              <i data-lucide="sparkles" style="width:15px; height:15px; color:#0d9488;"></i> Quick Counts & Presets:
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-xs" onclick="setAllBulkUnitCounts('theory5')" style="font-size:11px; font-weight:700; background:white; color:#0f172a;">⚡ 5 Units to Theory</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="setAllBulkUnitCounts('all6')" style="font-size:11px; font-weight:700; background:white; color:#0f172a;">⚡ 6 to All</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="setAllBulkUnitCounts('add1')" style="font-size:11px; font-weight:700; background:white; color:#0f172a;">➕ Add 1 to Each</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="setAllBulkUnitCounts('reset0')" style="font-size:11px; font-weight:700; background:white; color:#0f172a;">🔄 Reset All to 0</button>
            </div>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:12px;">
      `;

      let totalNewUnits = 0;
      let affectedSubjects = 0;

      subjects.forEach(s => {
        const exUnits = existingMap[s.id] || [];
        const exCount = exUnits.length;
        const currentSelected = Math.max(0, parseInt(counts[s.id]) || 0);
        window._bulkUnitCounts[s.id] = currentSelected;
        if (currentSelected > 0) {
          totalNewUnits += currentSelected;
          affectedSubjects++;
        }

        // Find highest existing unit_no
        let maxUnitNo = 0;
        exUnits.forEach(u => {
          const n = parseInt(u.unit_no, 10);
          if (!isNaN(n) && n > maxUnitNo) maxUnitNo = n;
        });

        const isPractical = (s.subject_type === 'PRACTICAL');
        const defaultPrefix = isPractical ? 'Exp' : 'Unit';
        const currentPrefix = prefixes[s.id] || defaultPrefix;

        // Proposed preview units with chosen prefix and zero duplicates
        const proposedPills = [];
        const proposedUnitsList = [];
        for (let i = 1; i <= currentSelected; i++) {
          const uNo = maxUnitNo + i;
          const defaultLabel = `${currentPrefix} ${uNo}`;
          const customName = (window._bulkUnitCustomNames?.[s.id]?.[uNo] || '').trim();
          proposedPills.push(defaultLabel);
          proposedUnitsList.push({ uNo, defaultLabel, customName });
        }

        const typeBadgeBg = isPractical ? '#ecfdf5' : '#e0e7ff';
        const typeBadgeColor = isPractical ? '#047857' : '#3730a3';
        const typeLabel = isPractical ? 'PRACTICAL' : 'THEORY';
        const showCustom = !!window._bulkUnitShowCustom[s.id];

        // Format pill options for this subject type
        const prefixOptions = isPractical 
          ? ['Exp', 'PrO', 'Lab', 'PR']
          : ['Unit', 'Module', 'Chapter'];

        html += `
          <div style="background:white; border:1.5px solid ${currentSelected > 0 ? '#6366f1' : '#e2e8f0'}; border-radius:14px; padding:14px 18px; box-shadow:0 1px 4px rgba(0,0,0,0.03); transition:all 0.15s ease;">
            <!-- Subject Header -->
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:10px; padding-bottom:8px; border-bottom:1px solid #f1f5f9;">
              <div style="display:flex; align-items:center; gap:8px;">
                <span style="background:${typeBadgeBg}; color:${typeBadgeColor}; font-weight:800; font-size:11px; padding:3px 8px; border-radius:6px; letter-spacing:0.5px;">
                  ${typeLabel}
                </span>
                <span style="font-size:14.5px; font-weight:800; color:#0f172a;">${s.subject_name}</span>
                ${s.subject_code ? `<span style="font-size:12px; font-weight:700; color:#64748b; font-family:monospace;">(${s.subject_code})</span>` : ''}
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <!-- Prefix Switcher for this subject -->
                <div style="display:inline-flex; align-items:center; gap:3px; background:#f1f5f9; padding:2px 4px; border-radius:8px; border:1px solid #e2e8f0;">
                  <span style="font-size:10.5px; font-weight:800; color:#64748b; margin-right:2px; padding-left:2px;">Format:</span>
                  ${prefixOptions.map(p => `
                    <button type="button" onclick="setBulkUnitSubjectPrefix('${s.id}', '${p}')" style="border:none; padding:2px 8px; font-size:11px; font-weight:700; border-radius:6px; cursor:pointer; background:${currentPrefix === p ? (isPractical ? '#059669' : '#4f46e5') : 'transparent'}; color:${currentPrefix === p ? 'white' : '#475569'}; transition:all 0.12s ease;">
                      ${p}
                    </button>
                  `).join('')}
                </div>

                <span style="font-size:12px; font-weight:800; padding:3px 10px; border-radius:6px; background:${exCount > 0 ? '#ecfdf5' : '#f8fafc'}; color:${exCount > 0 ? '#059669' : '#64748b'}; border:1px solid ${exCount > 0 ? '#a7f3d0' : '#e2e8f0'};">
                  ${exCount > 0 ? `✔️ ${exCount} Existing` : '0 Created Yet'}
                </span>
              </div>
            </div>

            <!-- Existing Units Section -->
            ${exUnits.length > 0 ? `
              <div style="margin-bottom:10px;">
                <div style="font-size:11.5px; font-weight:800; color:#15803d; display:flex; align-items:center; gap:5px; margin-bottom:6px;">
                  <i class="fa-solid fa-circle-check" style="color:#10b981; font-size:12px;"></i>
                  <span>${exCount} Existing Item(s) in Database:</span>
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                  ${exUnits.map(u => `
                    <span style="background:#ecfdf5; border:1px solid #a7f3d0; color:#065f46; font-size:11.5px; font-weight:700; padding:4px 9px; border-radius:7px; display:inline-flex; align-items:center; gap:6px;">
                      <span style="background:#10b981; color:white; padding:1px 5px; border-radius:4px; font-size:10px; font-family:monospace; font-weight:800;">${u.unit_no}</span>
                      <span style="font-weight:600; color:#0f172a; max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${u.unit_name || ('Unit ' + u.unit_no)}</span>
                      ${u.total_topics > 0 ? `<span style="font-size:10px; color:#059669;">(${u.total_topics} topics)</span>` : ''}
                    </span>
                  `).join('')}
                </div>
              </div>
            ` : `
              <div style="margin-bottom:10px; padding:6px 10px; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px; font-size:12px; color:#64748b; display:flex; align-items:center; gap:6px;">
                <span style="width:7px; height:7px; border-radius:50%; background:#94a3b8; display:inline-block;"></span>
                <span>No units or experiments created yet for this subject.</span>
              </div>
            `}

            <!-- Add Units Stepper Row -->
            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; padding-top:8px; border-top:1px dashed #e2e8f0;">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span style="font-size:12px; font-weight:800; color:#334155;">Add ${currentPrefix}s:</span>
                <div style="display:inline-flex; align-items:center; background:#f1f5f9; border:1px solid #cbd5e1; border-radius:8px; overflow:hidden;">
                  <button type="button" onclick="adjustBulkUnitSubjectCount('${s.id}', -1)" style="border:none; background:transparent; width:30px; height:30px; cursor:pointer; font-weight:800; color:#475569; display:grid; place-items:center; font-size:14px;">-</button>
                  <input type="number" min="0" max="30" value="${currentSelected}" id="bulk-unit-input-${s.id}" onchange="setBulkUnitSubjectCount('${s.id}', this.value)" 
                    style="width:44px; height:30px; border:none; text-align:center; font-weight:800; font-size:13px; background:white; outline:none; margin:0 !important; padding:0;">
                  <button type="button" onclick="adjustBulkUnitSubjectCount('${s.id}', 1)" style="border:none; background:transparent; width:30px; height:30px; cursor:pointer; font-weight:800; color:#475569; display:grid; place-items:center; font-size:14px;">+</button>
                </div>
                <div style="display:flex; gap:4px;">
                  <button type="button" class="chip" onclick="setBulkUnitSubjectCount('${s.id}', 1)">+1</button>
                  <button type="button" class="chip" onclick="setBulkUnitSubjectCount('${s.id}', 5)">5</button>
                  <button type="button" class="chip" onclick="setBulkUnitSubjectCount('${s.id}', 6)">6</button>
                  ${isPractical ? `
                    <button type="button" class="chip" onclick="setBulkUnitSubjectCount('${s.id}', 10)">10</button>
                    <button type="button" class="chip" onclick="setBulkUnitSubjectCount('${s.id}', 12)">12</button>
                  ` : ''}
                </div>
              </div>

              <!-- Proposed Preview (Zero Duplicates with Selected Format) -->
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                ${proposedPills.length > 0 ? `
                  <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                    <span style="font-size:11px; font-weight:800; color:#4f46e5;">✨ Will create:</span>
                    ${proposedPills.map(p => `
                      <span style="background:#e0e7ff; color:#3730a3; font-size:11px; font-weight:800; padding:2px 8px; border-radius:5px; border:1px solid #c7d2fe; font-family:monospace;">
                        ${p}
                      </span>
                    `).join('')}
                  </div>
                  <button type="button" onclick="toggleBulkUnitCustomNames('${s.id}')" style="border:none; background:transparent; color:#6366f1; font-weight:700; font-size:11px; cursor:pointer; text-decoration:underline;">
                    ${showCustom ? 'Hide Titles' : 'Customize Titles'}
                  </button>
                ` : ''}
              </div>
            </div>

            <!-- Optional Custom Names Expansion -->
            ${(showCustom && proposedUnitsList.length > 0) ? `
              <div style="margin-top:10px; padding:10px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px;">
                <div style="font-size:11px; font-weight:700; color:#64748b; margin-bottom:8px;">Custom Titles for each ${currentPrefix} (Optional):</div>
                <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(240px, 1fr)); gap:8px;">
                  ${proposedUnitsList.map(pu => `
                    <div style="display:flex; align-items:center; gap:6px;">
                      <span style="font-size:11px; font-weight:800; color:#475569; width:65px; white-space:nowrap;">${pu.defaultLabel}:</span>
                      <input type="text" class="field-input" placeholder="e.g. Title for ${pu.defaultLabel}" value="${pu.customName}" 
                        oninput="window._bulkUnitCustomNames['${s.id}'] = window._bulkUnitCustomNames['${s.id}'] || {}; window._bulkUnitCustomNames['${s.id}'][${pu.uNo}] = this.value;"
                        style="height:28px; font-size:12px; padding:2px 8px;">
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        `;
      });

      html += `</div>`;
      body.innerHTML = html;
      if (window.lucide) lucide.createIcons({ nodes: [body] });

      const summary = $('bulk-unit-summary-badge');
      if (summary) {
        summary.textContent = `${totalNewUnits} new item(s) will be created across ${affectedSubjects} subject(s)`;
      }
    };

    window.adjustBulkUnitSubjectCount = function(subId, delta) {
      window._bulkUnitCounts = window._bulkUnitCounts || {};
      const cur = parseInt(window._bulkUnitCounts[subId]) || 0;
      window._bulkUnitCounts[subId] = Math.max(0, Math.min(30, cur + delta));
      renderBulkUnitMatrixView();
    };

    window.setBulkUnitSubjectCount = function(subId, val) {
      window._bulkUnitCounts = window._bulkUnitCounts || {};
      window._bulkUnitCounts[subId] = Math.max(0, Math.min(30, parseInt(val) || 0));
      renderBulkUnitMatrixView();
    };

    window.toggleBulkUnitCustomNames = function(subId) {
      window._bulkUnitShowCustom = window._bulkUnitShowCustom || {};
      window._bulkUnitShowCustom[subId] = !window._bulkUnitShowCustom[subId];
      renderBulkUnitMatrixView();
    };

    window.setAllBulkUnitCounts = function(mode) {
      const subjects = window._bulkUnitSubjects || [];
      const existingMap = window._bulkUnitExistingMap || {};
      window._bulkUnitCounts = window._bulkUnitCounts || {};

      subjects.forEach(s => {
        const ex = (existingMap[s.id] || []).length;
        if (mode === 'theory5') {
          window._bulkUnitCounts[s.id] = (s.subject_type === 'THEORY') ? Math.max(0, 5 - ex) : 0;
        } else if (mode === 'all6') {
          window._bulkUnitCounts[s.id] = Math.max(0, 6 - ex);
        } else if (mode === 'add1') {
          window._bulkUnitCounts[s.id] = Math.min(30, (window._bulkUnitCounts[s.id] || 0) + 1);
        } else if (mode === 'reset0') {
          window._bulkUnitCounts[s.id] = 0;
        }
      });
      renderBulkUnitMatrixView();
    };

    window.submitBulkSemesterUnits = async function() {
      const btn = $('btn-submit-bulk-units');
      const subjects = window._bulkUnitSubjects || [];
      const counts = window._bulkUnitCounts || {};
      const existingMap = window._bulkUnitExistingMap || {};
      const prefixes = window._bulkUnitPrefixes || {};

      const payloads = [];
      let subjectCount = 0;

      subjects.forEach(s => {
        const cnt = parseInt(counts[s.id]) || 0;
        if (cnt <= 0) return;
        subjectCount++;

        const exUnits = existingMap[s.id] || [];
        let maxUnitNo = 0;
        exUnits.forEach(u => {
          const n = parseInt(u.unit_no, 10);
          if (!isNaN(n) && n > maxUnitNo) maxUnitNo = n;
        });

        const isPractical = (s.subject_type === 'PRACTICAL');
        const prefix = prefixes[s.id] || (isPractical ? 'Exp' : 'Unit');

        for (let i = 1; i <= cnt; i++) {
          const uNo = maxUnitNo + i;
          const defaultName = `${prefix} ${uNo}`;
          let customName = (window._bulkUnitCustomNames?.[s.id]?.[uNo] || '').trim();
          let finalName = defaultName;
          if (customName) {
            if (customName.toLowerCase().startsWith(prefix.toLowerCase())) {
              finalName = customName;
            } else {
              finalName = `${prefix} ${uNo}: ${customName}`;
            }
          }

          payloads.push({
            institute_id: S.sel.institute_id,
            subject_id: s.id,
            unit_no: uNo,  // Pure integer 1, 2, 3...
            unit_name: finalName, // Exact board formatted title
            total_topics: 0,
            description: null
          });
        }
      });

      if (payloads.length === 0) {
        toast('No new units to create. Please use + / - steppers to add units.', 'info');
        return;
      }

      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i data-lucide="loader-2" style="animation:spin 1s linear infinite; width:14px; height:14px;"></i> Saving...';
        if (window.lucide) lucide.createIcons({ nodes: [btn] });
      }

      try {
        // 1. Invoke API edge function
        let success = false;
        try {
          const { data: res, error } = await sb.functions.invoke('api', {
            body: { action: 'create_syllabus_unit', data: payloads }
          });
          if (!error && (res?.success || Array.isArray(res?.data) || Array.isArray(res))) {
            success = true;
          }
        } catch(apiErr) {
          console.warn('API edge invoke warning:', apiErr);
        }

        // 2. Direct Supabase insert fallback
        if (!success) {
          const { error: insErr } = await sb.from('syllabus_units').insert(payloads);
          if (insErr) throw insErr;
        }

        // Reset counts
        subjects.forEach(s => { window._bulkUnitCounts[s.id] = 0; });

        invalidateCache('syllabus_units');
        if (S.cache) {
          delete S.cache['units_map'];
          delete S.cache['syllabus_units'];
        }

        toast(`🎉 Successfully created ${payloads.length} item(s) across ${subjectCount} subject(s)!`, 'success');
        closeModal('bulk-unit-modal');

        await updateFilters();
        await fetchData();

      } catch (err) {
        toast('Error creating items: ' + err.message, 'error');
        console.error(err);
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<i data-lucide="save"></i> <span>Save</span>';
          if (window.lucide) lucide.createIcons({ nodes: [btn] });
        }
      }
    };

    // CSS for spin animation
    const style = document.createElement('style');
    style.textContent = `@keyframes spin { to { transform: rotate(360deg); } }`;
    document.head.appendChild(style);

    // Initialize filter bar once on load
    initFilterBar();

    document.addEventListener('DOMContentLoaded', init);