/**
 * RECLAIM — BMSCE Lost & Found
 * Supabase Authentication, Profile & Route Guards
 */
(function (global) {
  'use strict';

  const { getCurrentUser, signIn, signUp, updateProfile, addAuditLog } = global.ReclaimDB;
  const { renderHeader, renderFooter, renderUserSidebar, showToast } = global.ReclaimUI;

  // Protect student pages: redirect to login.html if not signed in
  async function requireAuth() {
    const user = await getCurrentUser();
    if (!user) {
      const current = window.location.pathname.split('/').pop() + window.location.search;
      window.location.replace(`login.html?next=${encodeURIComponent(current)}`);
      return null;
    }
    return user;
  }

  // Protect admin.html: only users with role === 'admin' can stay
  async function requireAdmin() {
    const user = await getCurrentUser();
    if (!user || user.role !== 'admin') {
      window.location.replace('login.html');
      return null;
    }
    return user;
  }

  function setFieldError(inputId, msg) {
    const input = document.getElementById(inputId);
    const errEl = document.getElementById(`${inputId}-error`);
    if (input) input.classList.toggle('input-error', Boolean(msg));
    if (errEl) errEl.textContent = msg || '';
  }

  function clearErrors(ids) {
    ids.forEach(id => setFieldError(id, ''));
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function getSafeNextUrl() {
    const params = new URLSearchParams(window.location.search);
    const next = params.get('next');
    if (!next) return '';
    if (/^[a-zA-Z0-9_-]+\.html(\?[a-zA-Z0-9_=&%-]*)?$/.test(next)) {
      return next;
    }
    return '';
  }

  // Handle sign-in form validation and redirect based on role (admin -> admin.html, user -> dashboard.html)
  async function initLoginPage() {
    const existing = await getCurrentUser();
    if (existing) {
      window.location.replace(existing.role === 'admin' ? 'admin.html' : 'dashboard.html');
      return;
    }

    renderHeader('login');
    renderFooter();

    const form = document.getElementById('login-form');
    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');

    form?.addEventListener('submit', async e => {
      e.preventDefault();
      clearErrors(['login-email', 'login-password']);

      const email = emailInput.value.trim().toLowerCase();
      const password = passwordInput.value;

      let valid = true;
      if (!email || !isValidEmail(email)) {
        setFieldError('login-email', 'Enter a valid email address.');
        valid = false;
      }
      if (!password) {
        setFieldError('login-password', 'Enter your password.');
        valid = false;
      }
      if (!valid) return;

      try {
        const user = await signIn(email, password);
        showToast(`Welcome back, ${user.fullName}!`, 'success');
        const nextUrl = getSafeNextUrl();
        if (nextUrl) {
          window.location.href = nextUrl;
        } else {
          window.location.href = user.role === 'admin' ? 'admin.html' : 'dashboard.html';
        }
      } catch (err) {
        setFieldError('login-password', err.message || 'Invalid email or password.');
        showToast(err.message || 'Invalid email or password.', 'error');
      }
    });
  }

  // Handle new user registration with email, password length, and match checks
  async function initRegisterPage() {
    const existing = await getCurrentUser();
    if (existing) {
      window.location.replace(existing.role === 'admin' ? 'admin.html' : 'dashboard.html');
      return;
    }

    renderHeader('register');
    renderFooter();

    const form = document.getElementById('register-form');
    form?.addEventListener('submit', async e => {
      e.preventDefault();
      clearErrors(['reg-name', 'reg-email', 'reg-phone', 'reg-password', 'reg-confirm']);

      const fullName = document.getElementById('reg-name').value.trim();
      const email = document.getElementById('reg-email').value.trim().toLowerCase();
      const phone = document.getElementById('reg-phone').value.trim();
      const password = document.getElementById('reg-password').value;
      const confirm = document.getElementById('reg-confirm').value;

      let valid = true;
      if (fullName.length < 2) {
        setFieldError('reg-name', 'Please enter your full name (at least 2 characters).');
        valid = false;
      }
      if (!email || !isValidEmail(email)) {
        setFieldError('reg-email', 'Please enter a valid email address.');
        valid = false;
      }
      if (password.length < 6) {
        setFieldError('reg-password', 'Password must be at least 6 characters.');
        valid = false;
      }
      if (confirm !== password) {
        setFieldError('reg-confirm', 'Passwords do not match.');
        valid = false;
      }
      if (!valid) return;

      try {
        const data = await signUp({ fullName, email, phone, password });
        if (data.session) {
          await addAuditLog(fullName, 'USER_REGISTER', `New account registered (${email}).`);
          showToast('Account created! Redirecting…', 'success');
          setTimeout(() => { window.location.href = 'dashboard.html'; }, 350);
        } else {
          showToast('Account created! Please check your email to confirm, then sign in.', 'success');
          setTimeout(() => { window.location.href = 'login.html'; }, 1200);
        }
      } catch (err) {
        setFieldError('reg-email', err.message || 'Registration failed.');
        showToast(err.message || 'Registration failed.', 'error');
      }
    });
  }

  // Load and update the user's campus profile (name, role, department, USN, phone)
  async function initProfilePage() {
    const user = await requireAuth();
    if (!user) return;

    await renderUserSidebar('profile');

    const nameInput = document.getElementById('prof-name');
    const emailInput = document.getElementById('prof-email');
    const typeSelect = document.getElementById('prof-type');
    const deptInput = document.getElementById('prof-dept');
    const usnInput = document.getElementById('prof-usn');
    const phoneInput = document.getElementById('prof-phone');

    nameInput.value = user.fullName || '';
    emailInput.value = user.email || '';
    typeSelect.value = user.memberType || 'Student';
    deptInput.value = user.department || '';
    usnInput.value = user.usn || '';
    phoneInput.value = user.phone || '';

    document.getElementById('profile-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      clearErrors(['prof-name', 'prof-dept', 'prof-usn']);

      const fullName = nameInput.value.trim();
      const memberType = typeSelect.value;
      const department = deptInput.value.trim();
      const usn = usnInput.value.trim().toUpperCase();
      const phone = phoneInput.value.trim();

      let valid = true;
      if (fullName.length < 2) {
        setFieldError('prof-name', 'Full name must be at least 2 characters.');
        valid = false;
      }
      if (!department) {
        setFieldError('prof-dept', 'Please enter your department.');
        valid = false;
      }
      if (!valid) return;

      try {
        await updateProfile(user.id, { fullName, memberType, department, usn, phone });
        await renderUserSidebar('profile');
        showToast('Profile saved!', 'success');
      } catch (err) {
        showToast(err.message || 'Failed to save profile.', 'error');
      }
    });
  }

  // Show/Hide password button handler on login and register pages
  function bindPasswordToggles() {
    document.querySelectorAll('[data-toggle-pw]').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.togglePw);
        if (!input) return;
        const isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        btn.textContent = isHidden ? 'Hide' : 'Show';
      });
    });
  }

  global.ReclaimAuth = {
    requireAuth,
    requireAdmin
  };

  document.addEventListener('DOMContentLoaded', () => {
    bindPasswordToggles();
    const page = document.body.dataset.page;
    if (page === 'login') initLoginPage();
    if (page === 'register') initRegisterPage();
    if (page === 'profile') initProfilePage();
  });
})(window);
