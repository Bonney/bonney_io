(function() {
    const STORAGE_KEY = 'theme';
    const toggle = document.getElementById('theme-toggle');

    function getSystemTheme() {
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    function getCurrentTheme() {
        return localStorage.getItem(STORAGE_KEY) || getSystemTheme();
    }

    function setTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem(STORAGE_KEY, theme);
        updateAriaLabel(theme);
    }

    function updateAriaLabel(theme) {
        if (toggle) {
            const nextTheme = theme === 'dark' ? 'light' : 'dark';
            toggle.setAttribute('aria-label', `Switch to ${nextTheme} theme`);
        }
    }

    function toggleTheme() {
        const current = getCurrentTheme();
        const next = current === 'dark' ? 'light' : 'dark';
        setTheme(next);
    }

    // Initialize
    if (toggle) {
        toggle.addEventListener('click', toggleTheme);
        updateAriaLabel(getCurrentTheme());
    }

    // Listen for system theme changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(e) {
        // Only update if user hasn't set a preference
        if (!localStorage.getItem(STORAGE_KEY)) {
            document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
            updateAriaLabel(e.matches ? 'dark' : 'light');
        }
    });
})();
