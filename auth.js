// ============================================================
// AUTH.JS — User Registration, Login, Session
// ============================================================

const AUTH_KEY = 'expense_tracker_users';
const SESSION_KEY = 'expense_tracker_session';

/** Get all registered users */
function getUsers() {
  return LS.get(AUTH_KEY, []);
}

/** Save users */
function saveUsers(users) {
  LS.set(AUTH_KEY, users);
}

/** Get current logged-in user */
function getCurrentUser() {
  return SS.get(SESSION_KEY, null);
}

/** Check if user is logged in */
function isLoggedIn() {
  return getCurrentUser() !== null;
}

/** Register a new user */
function registerUser(name, email, password) {
  const users = getUsers();
  if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
    return { success: false, error: 'Email already registered. Please login.' };
  }
  if (password.length < 6) {
    return { success: false, error: 'Password must be at least 6 characters.' };
  }
  const user = {
    id: generateUUID(),
    name: name.trim(),
    email: email.toLowerCase().trim(),
    password: hashPassword(password),
    createdAt: Date.now()
  };
  users.push(user);
  saveUsers(users);
  // Auto-login after register
  const sessionUser = { id: user.id, name: user.name, email: user.email };
  SS.set(SESSION_KEY, sessionUser);
  return { success: true, user: sessionUser };
}

/** Login an existing user */
function loginUser(email, password) {
  const users = getUsers();
  const user = users.find(u => u.email.toLowerCase() === email.toLowerCase().trim());
  if (!user) {
    return { success: false, error: 'No account found with this email.' };
  }
  if (user.password !== hashPassword(password)) {
    return { success: false, error: 'Incorrect password. Please try again.' };
  }
  const sessionUser = { id: user.id, name: user.name, email: user.email };
  SS.set(SESSION_KEY, sessionUser);
  return { success: true, user: sessionUser };
}

/** Logout */
function logoutUser() {
  SS.remove(SESSION_KEY);
}

/** Update user profile */
function updateUserProfile(name) {
  const current = getCurrentUser();
  if (!current) return;
  const users = getUsers();
  const idx = users.findIndex(u => u.id === current.id);
  if (idx !== -1) {
    users[idx].name = name;
    saveUsers(users);
  }
  const updated = { ...current, name };
  SS.set(SESSION_KEY, updated);
  return updated;
}

// ── Auth UI ──────────────────────────────────────────────────

function initAuthUI() {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');

  // Tab switching
  tabLogin.addEventListener('click', () => switchAuthTab('login'));
  tabRegister.addEventListener('click', () => switchAuthTab('register'));

  // Login form submit
  loginForm.addEventListener('submit', e => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const btn = loginForm.querySelector('.auth-btn');
    btn.classList.add('loading');
    btn.disabled = true;
    setTimeout(() => {
      const result = loginUser(email, password);
      btn.classList.remove('loading');
      btn.disabled = false;
      if (result.success) {
        showToast(`Welcome back, ${result.user.name}! 👋`, 'success');
        setTimeout(() => initApp(), 600);
      } else {
        showToast(result.error, 'error');
        loginForm.querySelector('.auth-error').textContent = result.error;
      }
    }, 600);
  });

  // Register form submit
  registerForm.addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('reg-name').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;
    const confirm = document.getElementById('reg-confirm').value;
    if (password !== confirm) {
      showToast('Passwords do not match!', 'error');
      registerForm.querySelector('.auth-error').textContent = 'Passwords do not match!';
      return;
    }
    const btn = registerForm.querySelector('.auth-btn');
    btn.classList.add('loading');
    btn.disabled = true;
    setTimeout(() => {
      const result = registerUser(name, email, password);
      btn.classList.remove('loading');
      btn.disabled = false;
      if (result.success) {
        showToast(`Account created! Welcome, ${result.user.name}! 🎉`, 'success');
        setTimeout(() => initApp(), 600);
      } else {
        showToast(result.error, 'error');
        registerForm.querySelector('.auth-error').textContent = result.error;
      }
    }, 600);
  });

  // Toggle password visibility
  document.querySelectorAll('.toggle-password').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const isText = input.type === 'text';
      input.type = isText ? 'password' : 'text';
      btn.textContent = isText ? '👁️' : '🙈';
    });
  });
}

function switchAuthTab(tab) {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  // Clear errors
  document.querySelectorAll('.auth-error').forEach(el => el.textContent = '');

  if (tab === 'login') {
    loginForm.style.display = 'flex';
    registerForm.style.display = 'none';
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
  } else {
    loginForm.style.display = 'none';
    registerForm.style.display = 'flex';
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
  }
}
