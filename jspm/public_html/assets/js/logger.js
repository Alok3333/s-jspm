// Global Logger Script for OneCollege 360 ERP
// Captures unhandled errors and pushes them to Supabase `system_logs`
// Equipped with deduplication, noise filtering, and rate limiting to protect API egress & database IOPS.

(function() {
    let logCount = 0;
    const MAX_SESSION_LOGS = 10;
    const recentErrors = new Map(); // message -> timestamp
    const DEDUPE_WINDOW_MS = 60000; // 1 minute

    const IGNORED_PATTERNS = [
        'ResizeObserver loop',
        'ResizeObserver loop completed with undelivered notifications',
        'AbortError',
        'The operation was aborted',
        'chrome-extension://',
        'moz-extension://',
        'Failed to fetch', // Usually fired on page reload/navigation
        'Load failed',
        'NetworkError when attempting to fetch resource'
    ];

    async function logSystemError(message, details = {}, level = 'ERROR', source = 'FRONTEND') {
        const msgStr = String(message || '');
        
        // Filter out benign browser noise
        if (IGNORED_PATTERNS.some(pat => msgStr.includes(pat) || (details && details.stack && details.stack.includes(pat)))) {
            return;
        }

        // Deduplication within time window
        const now = Date.now();
        const lastLogged = recentErrors.get(msgStr);
        if (lastLogged && (now - lastLogged) < DEDUPE_WINDOW_MS) {
            return;
        }
        recentErrors.set(msgStr, now);

        // Session rate limit to prevent runaway loops
        if (++logCount > MAX_SESSION_LOGS) {
            console.warn(`[SystemLogger] Rate limit exceeded (${MAX_SESSION_LOGS} errors logged). Suppressing further remote logs.`);
            return;
        }

        const client = (typeof supabaseClient !== 'undefined' && supabaseClient)
            || (typeof supabase !== 'undefined' && supabase)
            || (typeof sb !== 'undefined' && sb)
            || window.supabaseClient
            || window.supabase
            || window.sb;

        if (!client || typeof client.from !== 'function') return;

        try {
            let userId = null;
            if (typeof currentSession !== 'undefined' && currentSession && currentSession.user) {
                userId = currentSession.user.id;
            } else if (client.auth && typeof client.auth.getSession === 'function') {
                try {
                    const { data } = await client.auth.getSession();
                    if (data && data.session && data.session.user) {
                        userId = data.session.user.id;
                    }
                } catch (authErr) {
                    // Ignore auth session retrieval error for anonymous logs
                }
            }

            await client.from('system_logs').insert({
                level: level,
                source: source,
                message: msgStr.slice(0, 500),
                details: details,
                user_id: userId,
                url: window.location.href
            });
        } catch (e) {
            console.error("Failed to push log to system_logs:", e);
        }
    }

    // Automatically catch unhandled JavaScript errors
    window.addEventListener('error', (event) => {
        if (!event || !event.message) return;
        const errorDetails = {
            filename: event.filename,
            lineno: event.lineno,
            colno: event.colno,
            stack: event.error ? event.error.stack : null
        };
        logSystemError(`Unhandled JS Error: ${event.message}`, errorDetails, 'ERROR', 'FRONTEND');
    });

    // Automatically catch unhandled Promise rejections
    window.addEventListener('unhandledrejection', (event) => {
        if (!event) return;
        const reason = event.reason;
        const errorMessage = typeof reason === 'string' ? reason : (reason?.message || 'Unknown promise rejection');
        const errorDetails = {
            stack: reason?.stack || null,
            fullReason: typeof reason === 'object' ? JSON.stringify(reason) : String(reason)
        };
        logSystemError(`Unhandled Promise Rejection: ${errorMessage}`, errorDetails, 'ERROR', 'FRONTEND');
    });

    // Expose globally
    window.logSystemError = logSystemError;
})();
