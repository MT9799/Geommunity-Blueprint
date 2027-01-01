/* theme.js */
/**
 * 深色模式：状态存在 localStorage（geombp-theme），在 <head> 同步执行，
 * 首帧前就给 <html> 挂上 data-theme，避免切换页面时闪一下浅色。
 * 同时负责右上角「语言 + 深色模式」控件在手机端收进菜单的交互。
 */
(function () {
    'use strict';

    const STORAGE_KEY = 'geombp-theme';
    const MENU_BREAKPOINT = 760;
    const root = document.documentElement;

    function readStoredTheme() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved === 'dark' || saved === 'light') return saved;
        } catch (error) { /* 隐私模式忽略 */ }
        return 'light';
    }

    function applyTheme(theme) {
        root.setAttribute('data-theme', theme);
        document.querySelectorAll('[data-theme-toggle]').forEach(button => {
            const isDark = theme === 'dark';
            button.setAttribute('aria-pressed', String(isDark));
            const label = typeof t === 'function'
                ? t(isDark ? 'index.switchToLight' : 'index.switchToDark')
                : (isDark ? '切换到浅色模式' : '切换到深色模式');
            button.setAttribute('aria-label', label);
            button.setAttribute('title', label);
        });
    }

    /** 当前主题：'dark' | 'light' */
    function currentTheme() {
        return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    }

    /** 设置主题并写入 localStorage */
    function setTheme(theme) {
        const next = theme === 'dark' ? 'dark' : 'light';
        try { localStorage.setItem(STORAGE_KEY, next); } catch (error) { /* 隐私模式忽略 */ }
        applyTheme(next);
        window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: next } }));
    }

    /** 切换深色 / 浅色 */
    function toggleTheme() {
        setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    }

    // 首帧前生效
    applyTheme(readStoredTheme());

    // 多标签页同步
    window.addEventListener('storage', event => {
        if (event.key === STORAGE_KEY) {
            const before = currentTheme();
            const next = readStoredTheme();
            applyTheme(next);
            if (next !== before) {
                window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: next } }));
            }
        }
    });

    // 语言切换后刷新深色模式按钮的提示文案与语言滑块
    window.addEventListener('i18nchange', () => {
        applyTheme(currentTheme());
        syncLangSwitch(false);
    });

    /** 语言蓝色滑块跟随当前按钮（首页） */
    function syncLangSwitch(animate = true) {
        document.querySelectorAll('.lang-switch').forEach(switchEl => {
            const thumb = switchEl.querySelector('.lang-thumb');
            const active = switchEl.querySelector('button.active');
            if (!thumb || !active) return;
            if (!animate) thumb.style.transition = 'none';
            thumb.style.width = `${active.offsetWidth}px`;
            thumb.style.transform = `translateX(${active.offsetLeft}px)`;
            if (!animate) {
                void thumb.offsetWidth;
                thumb.style.transition = '';
            }
        });
    }

    function mountControls() {
        const menuButton = document.querySelector('.header-menu-button');
        const actions = document.querySelector('.header-actions');
        const controls = document.getElementById('header-controls');

        document.querySelectorAll('[data-theme-toggle]').forEach(button => {
            button.addEventListener('click', toggleTheme);
        });

        // 语言切换按钮：标出当前语言，点击切换
        const lang = typeof currentLang === 'function' ? currentLang() : 'zh';
        document.querySelectorAll('.lang-switch button[data-lang]').forEach(button => {
            button.classList.toggle('active', button.dataset.lang === lang);
            button.addEventListener('click', () => {
                if (typeof setLang === 'function') setLang(button.dataset.lang);
            });
        });
        syncLangSwitch(false);
        applyTheme(currentTheme());

        if (menuButton && actions && controls) {
            const setMenuOpen = open => {
                actions.classList.toggle('menu-open', open);
                menuButton.setAttribute('aria-expanded', String(open));
                window.dispatchEvent(new CustomEvent('header-menu-toggle', { detail: { open } }));
            };
            const isOpen = () => actions.classList.contains('menu-open');

            menuButton.addEventListener('click', event => {
                event.stopPropagation();
                setMenuOpen(!isOpen());
            });
            document.addEventListener('click', event => {
                if (isOpen() && !actions.contains(event.target)) setMenuOpen(false);
            });
            document.addEventListener('keydown', event => {
                if (event.key === 'Escape' && isOpen()) {
                    setMenuOpen(false);
                    menuButton.focus();
                }
            });
            window.addEventListener('resize', () => {
                if (window.innerWidth > MENU_BREAKPOINT && isOpen()) setMenuOpen(false);
                syncLangSwitch(false);
            });
        }
    }

    window.Theme = {
        STORAGE_KEY,
        currentTheme,
        setTheme,
        toggleTheme,
        syncLangSwitch,
        mountControls,
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountControls);
    } else {
        mountControls();
    }
})();
