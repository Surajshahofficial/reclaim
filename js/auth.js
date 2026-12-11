/**
 * RECLAIM — BMSCE Lost & Found
 * Supabase Authentication, Forgot/Reset Password, Profile & Route Guards
 */
(function (global) {
  'use strict';

  const {
    client,
    getCurrentUser,
    signIn,
    signUp,
    sendPasswordReset,
    updatePassword,
    updateProfile,
    addAuditLog
  } = global.ReclaimDB;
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

  // Handle sign-in, forgot password, and recovery password update
  async function initLoginPage() {
    renderHeader('login');
    renderFooter();

    const loginView = document.getElementById('login-view');
    const forgotView = document.getElementById('forgot-view');
    const recoveryView = document.getElementById('recovery-view');

    function showAuthView(view) {
      loginView?.classList.toggle('hidden', view !== 'login');
      forgotView?.classList.toggle('hidden', view !== 'forgot');
      recoveryView?.classList.toggle('hidden', view !== 'recovery');
    }

    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const authError = params.get('error_description') || hashParams.get('error_description');
    if (authError) {
      showToast(authError, 'error');
    }

    const isRecovery =
      params.get('mode') === 'recovery' ||
      hashParams.get('type') === 'recovery' ||
      window.location.hash.includes('type=recovery');

    client.auth.onAuthStateChange(event => {
      if (event === 'PASSWORD_RECOVERY') {
        showAuthView('recovery');
      }
    });

    if (isRecovery) {
      showAuthView('recovery');
    } else {
      const existing = await getCurrentUser();
      if (existing) {
        window.location.replace(existing.role === 'admin' ? 'admin.html' : 'dashboard.html');
        return;
      }
    }

    document.getElementById('show-forgot-btn')?.addEventListener('click', e => {
      e.preventDefault();
      const typedEmail = document.getElementById('login-email')?.value.trim();
      const forgotEmail = document.getElementById('forgot-email');
      if (typedEmail && forgotEmail) forgotEmail.value = typedEmail;
      showAuthView('forgot');
    });

    document.getElementById('back-to-login-btn')?.addEventListener('click', e => {
      e.preventDefault();
      showAuthView('login');
    });

    // Sign-in form
    const form = document.getElementById('login-form');
    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');
    const loginBtn = document.getElementById('login-submit-btn');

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
        if (loginBtn) { loginBtn.disabled = true; loginBtn.textContent = 'Signing in…'; }
        const user = await signIn(email, password);
        showToast(`Welcome back, ${user.fullName}!`, 'success');
        const nextUrl = getSafeNextUrl();
        if (nextUrl) {
          window.location.href = nextUrl;
        } else {
          window.location.href = user.role === 'admin' ? 'admin.html' : 'dashboard.html';
        }
      } catch (err) {
        if (loginBtn) { loginBtn.disabled = false; loginBtn.textContent = 'Sign in'; }
        setFieldError('login-password', err.message || 'Invalid email or password.');
        showToast(err.message || 'Invalid email or password.', 'error');
      }
    });

    // Forgot password form
    const forgotForm = document.getElementById('forgot-form');
    const forgotBtn = document.getElementById('forgot-submit-btn');
    forgotForm?.addEventListener('submit', async e => {
      e.preventDefault();
      clearErrors(['forgot-email']);

      const email = document.getElementById('forgot-email').value.trim().toLowerCase();
      if (!email || !isValidEmail(email)) {
        setFieldError('forgot-email', 'Enter a valid email address.');
        return;
      }

      const redirectUrl = 'https://surajshahofficial.github.io/reclaim/login.html?mode=recovery';
      try {
        if (forgotBtn) { forgotBtn.disabled = true; forgotBtn.textContent = 'Sending link…'; }
        await sendPasswordReset(email, redirectUrl);
        showToast('Password reset link sent! Check your email inbox.', 'success');
        if (forgotBtn) { forgotBtn.disabled = false; forgotBtn.textContent = 'Resend Reset Link'; }
      } catch (err) {
        if (forgotBtn) { forgotBtn.disabled = false; forgotBtn.textContent = 'Send Reset Link'; }
        const rawMsg = err.message || 'Could not send reset link.';
        const friendly = /rate limit/i.test(rawMsg)
          ? 'Supabase email rate limit reached. Configure Custom SMTP in Supabase Auth settings or wait a few minutes.'
          : rawMsg;
        setFieldError('forgot-email', friendly);
        showToast(friendly, 'error');
      }
    });

    // Set new password form (recovery mode)
    const recoveryForm = document.getElementById('recovery-form');
    const recoveryBtn = document.getElementById('recovery-submit-btn');
    recoveryForm?.addEventListener('submit', async e => {
      e.preventDefault();
      clearErrors(['rec-password', 'rec-confirm']);

      const pw = document.getElementById('rec-password').value;
      const confirm = document.getElementById('rec-confirm').value;

      let valid = true;
      if (pw.length < 6) {
        setFieldError('rec-password', 'Password must be at least 6 characters.');
        valid = false;
      }
      if (confirm !== pw) {
        setFieldError('rec-confirm', 'Passwords do not match.');
        valid = false;
      }
      if (!valid) return;

      try {
        if (recoveryBtn) { recoveryBtn.disabled = true; recoveryBtn.textContent = 'Updating…'; }
        await updatePassword(pw);
        showToast('Password updated! Redirecting…', 'success');
        const user = await getCurrentUser();
        setTimeout(() => {
          window.location.href = (user && user.role === 'admin') ? 'admin.html' : 'dashboard.html';
        }, 500);
      } catch (err) {
        if (recoveryBtn) { recoveryBtn.disabled = false; recoveryBtn.textContent = 'Update Password'; }
        setFieldError('rec-password', err.message || 'Could not update password.');
        showToast(err.message || 'Could not update password.', 'error');
      }
    });
  }

  // Handle new user registration with email, password length, and match checks
  async function initRegisterPage() {
    renderHeader('register');
    renderFooter();

    const existing = await getCurrentUser();
    if (existing) {
      window.location.replace(existing.role === 'admin' ? 'admin.html' : 'dashboard.html');
      return;
    }

    const form = document.getElementById('register-form');
    const submitBtn = form?.querySelector('button[type="submit"]');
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
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Creating account…'; }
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
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Create Account'; }
        setFieldError('reg-email', err.message || 'Registration failed.');
        showToast(err.message || 'Registration failed.', 'error');
      }
    });
  }

  // Load and update the user's campus profile (name, role, department, USN, phone)
  async function initProfilePage() {
    renderHeader('profile');
    renderFooter();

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
