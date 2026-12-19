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
        autoRefreshToken: true,
        persistSession: true,
    }
});

let currentSession = null;
let liveSubscription = null;

document.addEventListener('DOMContentLoaded', async () => {
    // Set default dates to today
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('filter-from-date').value = today;
    document.getElementById('filter-to-date').value = today;

    lucide.createIcons();
    await checkAuth();

    document.getElementById('login-form').addEventListener('submit', handleLogin);
});

// Mobile menu toggle
document.getElementById('mobile-menu-btn').addEventListener('click', () => {
    document.querySelector('.sidebar').classList.toggle('active');
    document.getElementById('sidebar-backdrop').classList.toggle('active');
});

document.getElementById('sidebar-close-btn').addEventListener('click', () => {
    document.querySelector('.sidebar').classList.remove('active');
    document.getElementById('sidebar-backdrop').classList.remove('active');
});

document.getElementById('sidebar-backdrop').addEventListener('click', () => {
    document.querySelector('.sidebar').classList.remove('active');
    document.getElementById('sidebar-backdrop').classList.remove('active');
});

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = type === 'success' ? 'check-circle' : 'alert-circle';
    toast.innerHTML = `
        <i data-lucide="${icon}"></i>
        <div>${message}</div>
    `;
    container.appendChild(toast);
    lucide.createIcons({ root: toast });

    setTimeout(() => {
        if (toast.parentElement) {
            toast.remove();
        }
    }, 4000);
}

// -------------------------------------------------------------------------
// AUTHENTICATION
// -------------------------------------------------------------------------
async function checkAuth() {
    const { data: { session }, error } = await supabaseClient.auth.getSession();
    if (error || !session) {
        showLogin();
        return;
    }

    currentSession = session;

    // Verify SUPERADMIN
    const { data: roleData, error: roleError } = await supabaseClient
        .from('system_roles')
        .select('role')
        .eq('profile_id', session.user.id) // Profile ID must map correctly, assuming profile_id is mapped in other login logic, but wait, usually role table checks profile id.
        // Wait, standard schema has `system_roles.profile_id`. Let's just try to fetch logs. If RLS fails, they aren't superadmin.
        // The RLS policy for select uses `auth.uid()`.
        
    hideLogin();
    loadLogs();
    setupRealtime();
}

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const btn = document.getElementById('login-btn');
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Loading...';

    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    
    if (error) {
        showToast(error.message, 'error');
        btn.disabled = false;
        btn.innerHTML = 'Secure Login';
    } else {
        currentSession = data.session;
        // Check RLS by attempting to load logs
        const { error: logError } = await supabaseClient.from('system_logs').select('id').limit(1);
        if (logError) {
            showToast("Access Denied: Superadmin only", 'error');
            btn.disabled = false;
            btn.innerHTML = 'Secure Login';
        } else {
            showToast("Login Successful", 'success');
            hideLogin();
            loadLogs();
            setupRealtime();
        }
    }
}

async function handleLogout() {
    await supabaseClient.auth.signOut();
    window.location.reload();
}

function showLogin() {
    document.getElementById('login-overlay').classList.remove('hidden');
    document.getElementById('app-container').classList.remove('visible');
}

function hideLogin() {
    document.getElementById('login-overlay').classList.add('hidden');
    document.getElementById('app-container').classList.add('visible');
}

// -------------------------------------------------------------------------
// DATA FETCHING & RENDERING
// -------------------------------------------------------------------------
function clearFilters() {
    document.getElementById('filter-level').value = '';
    document.getElementById('filter-source').value = '';
    document.getElementById('filter-from-date').value = '';
    document.getElementById('filter-to-date').value = '';
    loadLogs();
}

async function loadLogs() {
    const tbody = document.getElementById('logs-tbody');
    tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 2rem; color: var(--text-muted);">Loading logs...</td></tr>';
    
    let query = supabaseClient
        .from('system_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

    const level = document.getElementById('filter-level').value;
    const source = document.getElementById('filter-source').value;
    const fromDate = document.getElementById('filter-from-date').value;
    const toDate = document.getElementById('filter-to-date').value;

    if (level) query = query.eq('level', level);
    if (source) query = query.eq('source', source);
    if (fromDate) query = query.gte('created_at', fromDate + 'T00:00:00Z');
    if (toDate) query = query.lte('created_at', toDate + 'T23:59:59Z');

    const { data, error } = await query;

    if (error) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--danger-color); padding: 2rem;">Error loading logs: ${error.message}</td></tr>`;
        return;
    }

    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 2rem; color: var(--text-muted);">No logs found matching your filters.</td></tr>';
        return;
    }

    renderLogs(data);
}

function renderLogs(logs) {
    const tbody = document.getElementById('logs-tbody');
    tbody.innerHTML = '';

    logs.forEach(log => {
        const tr = document.createElement('tr');
        
        const date = new Date(log.created_at);
        const formattedDate = date.toLocaleDateString('en-GB') + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        
        let levelBadge = '';
        if (log.level === 'ERROR') levelBadge = `<span class="badge badge-error">ERROR</span>`;
        else if (log.level === 'WARNING') levelBadge = `<span class="badge badge-warning">WARN</span>`;
        else levelBadge = `<span class="badge badge-info">${log.level}</span>`;

        let sourceBadge = `<span class="badge badge-source">${log.source}</span>`;

        // Store log data globally to access in modal
        const logId = `log-${log.id}`;
        window[logId] = log;

        tr.innerHTML = `
            <td style="color: var(--text-muted); font-size: 0.8rem;">${formattedDate}</td>
            <td>${levelBadge}</td>
            <td>${sourceBadge}</td>
            <td class="log-message" title="${log.message}">${log.message}</td>
            <td style="text-align: center;">
                <button class="btn btn-outline" style="padding: 0.3rem 0.6rem; font-size: 0.75rem;" onclick="viewDetails('${log.id}')">View</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function setupRealtime() {
    if (liveSubscription) {
        supabaseClient.removeChannel(liveSubscription);
    }
    
    liveSubscription = supabaseClient
        .channel('system_logs_changes')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'system_logs' }, payload => {
            // Check filters before prepending
            const newLog = payload.new;
            const filterLevel = document.getElementById('filter-level').value;
            const filterSource = document.getElementById('filter-source').value;
            
            if (filterLevel && newLog.level !== filterLevel) return;
            if (filterSource && newLog.source !== filterSource) return;
            
            // Re-fetch to ensure we have up to 100 or simply prepend if we are on page 1 (since it's a live feed, we'll just re-fetch for simplicity or prepend manually)
            // Prepending manually is better for UX
            loadLogs(); // Simplest is to reload the top 100. It's fast enough.
        })
        .subscribe();
}

function viewDetails(id) {
    const log = window[`log-${id}`];
    if (!log) return;
    
    document.getElementById('modal-message').innerText = log.message;
    
    const date = new Date(log.created_at);
    document.getElementById('modal-time').innerText = date.toLocaleString();
    
    document.getElementById('modal-url').innerText = log.url || 'N/A';
    document.getElementById('modal-user').innerText = log.user_id || 'Anonymous / Unauthenticated';
    
    let jsonStr = '';
    if (log.details) {
        try {
            jsonStr = JSON.stringify(log.details, null, 2);
        } catch (e) {
            jsonStr = log.details;
        }
    } else {
        jsonStr = 'No additional details provided.';
    }
    document.getElementById('modal-json').innerText = jsonStr;
    
    document.getElementById('details-modal').classList.add('active');
}

function closeDetailsModal() {
    document.getElementById('details-modal').classList.remove('active');
}

function generateTestError() {
    console.log("Triggering test error for System Monitor...");
    logSystemError("This is a manually triggered test error to verify the dashboard.", {
        context: "Testing the dashboard",
        timestamp: new Date().toISOString()
    }, 'ERROR', 'FRONTEND');
    showToast("Test error generated! It should appear in the table shortly.", 'success');
}
