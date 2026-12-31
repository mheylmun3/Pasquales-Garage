const loginForm = document.getElementById("loginForm");
const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const loginSubmitBtn = document.getElementById("loginSubmitBtn");
const logoutBtn = document.getElementById("logoutBtn");
const authStatus = document.getElementById("authStatus");
const accountPanel = document.getElementById("accountPanel");
const accountEmail = document.getElementById("accountEmail");
const accountAccess = document.getElementById("accountAccess");
const loginError = document.getElementById("loginError");
const logoutError = document.getElementById("logoutError");
const authRetryBtn = document.getElementById("authRetryBtn");

let activeUser = null;
let resolved = false;
let busy = false;
let revision = 0;
let pendingRefresh = null;
let deferredRefresh = false;

function showStatus(message) {
  authStatus.textContent = message;
  authStatus.hidden = !message;
}
function showError(element, message = "") {
  element.textContent = message;
  element.hidden = !message;
}
function setBusy(value) {
  busy = value;
  loginSubmitBtn.disabled = value;
  logoutBtn.disabled = value;
  authRetryBtn.disabled = value;
  loginForm.setAttribute("aria-busy", String(value && !activeUser));
  accountPanel.setAttribute("aria-busy", String(value && !!activeUser));
  loginSubmitBtn.textContent = value && !activeUser ? "Signing In…" : "Sign In";
  logoutBtn.textContent = value && activeUser ? "Signing Out…" : "Sign Out";
}
function renderAuth(user, canEdit = false) {
  const changed = activeUser?.id !== user?.id || !resolved;
  activeUser = user;
  resolved = true;
  authRetryBtn.hidden = true;
  showStatus("");
  loginForm.hidden = !!user;
  accountPanel.hidden = !user;
  if (user) {
    accountEmail.textContent = user.email || "Your account";
    accountAccess.textContent = canEdit ? "" : "This account has read-only access to this kitchen.";
    accountAccess.hidden = canEdit;
    loginPassword.value = "";
  } else {
    accountEmail.textContent = "";
    accountAccess.hidden = true;
  }
  if (changed) {
    showError(loginError);
    showError(logoutError);
  }
}
async function refreshAuth() {
  if (IS_LOCAL_PREVIEW) {
    loginForm.hidden = true;
    accountPanel.hidden = true;
    showStatus("Local preview mode — no login or password is needed.");
    return;
  }
  const ticket = ++revision;
  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    const user = data?.session?.user || null;
    const canEdit = user ? !!(await getKitchenEditorUser()) : false;
    if (ticket !== revision || busy) return;
    renderAuth(user,canEdit);
  } catch (error) {
    if (ticket !== revision || busy) return;
    // A missing session is normal; a network error is not proof of sign-out.
    if (error?.name === "AuthSessionMissingError" || error?.code === "session_not_found") {
      renderAuth(null);
      return;
    }
    if (!resolved) {
      loginForm.hidden = true;
      accountPanel.hidden = true;
    }
    showStatus("Unable to check your sign-in status. Please try again.");
    authRetryBtn.hidden = false;
  }
}
function scheduleRefresh() {
  if (pendingRefresh !== null) clearTimeout(pendingRefresh);
  // Run outside Supabase's auth-change callback so subsequent Auth calls
  // never wait on the callback's own session lock.
  pendingRefresh = setTimeout(() => {
    pendingRefresh = null;
    if (!busy) refreshAuth();
    else deferredRefresh = true;
  },0);
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (busy || !resolved || activeUser || IS_LOCAL_PREVIEW) return;
  ++revision;
  showError(loginError);
  setBusy(true);
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: loginEmail.value.trim(),
      password: loginPassword.value
    });
    if (error) throw error;
    if (!data?.user) throw new Error("Sign-in could not be confirmed. Please try again.");
    const canEdit = !!(await getKitchenEditorUser());
    renderAuth(data.user,canEdit);
    logoutBtn.focus();
  } catch (error) {
    showError(loginError,error.message || "Sign in failed. Please try again.");
  } finally {
    setBusy(false);
    if (deferredRefresh) { deferredRefresh = false; scheduleRefresh(); }
  }
});
logoutBtn.addEventListener("click", async () => {
  if (busy || !resolved || !activeUser || IS_LOCAL_PREVIEW) return;
  ++revision;
  showError(logoutError);
  setBusy(true);
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    loginPassword.value = "";
    renderAuth(null);
    loginEmail.focus();
  } catch (error) {
    showError(logoutError,error.message || "Sign out failed. Please try again.");
  } finally {
    setBusy(false);
    if (deferredRefresh) { deferredRefresh = false; scheduleRefresh(); }
  }
});
authRetryBtn.addEventListener("click",refreshAuth);

document.addEventListener("DOMContentLoaded", () => {
  if (!IS_LOCAL_PREVIEW && typeof supabaseClient.auth.onAuthStateChange === "function") {
    supabaseClient.auth.onAuthStateChange(scheduleRefresh);
  }
  refreshAuth();
});
window.addEventListener("pageshow",event => {
  if (event.persisted && !busy) refreshAuth();
});
