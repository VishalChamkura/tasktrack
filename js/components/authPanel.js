import { escapeHtml } from "../utils/dom.js";

// Login / sign-up screen shown when cloud mode is on and nobody
// is signed in. Also renders the signed-in user chip + logout.
export function renderAuthScreen(element, { onSignIn, onSignUp }) {
  element.innerHTML = `
    <div class="auth-card panel">
      <div class="brand">Task<span>Track</span></div>
      <h1>Welcome back</h1>
      <p class="muted-text">Log in to see your tasks on every device.
      New here? Create a free account with the same form.</p>
      <form id="authForm" novalidate>
        <label class="form-field"><span>Email</span>
          <input id="authEmail" type="email" required autocomplete="email" placeholder="you@example.com" />
        </label>
        <label class="form-field"><span>Password</span>
          <input id="authPassword" type="password" required minlength="6"
                 autocomplete="current-password" placeholder="Minimum 6 characters" />
        </label>
        <p id="authError" class="form-error" role="alert" hidden></p>
        <p id="authNotice" class="auth-notice" hidden></p>
        <div class="modal-actions" style="justify-content:stretch">
          <button type="button" id="signUpButton" class="button" style="flex:1">Create account</button>
          <button type="submit" id="signInButton" class="button button--primary" style="flex:1">Log in</button>
        </div>
      </form>
    </div>`;

  const read = () => ({
    email: element.querySelector("#authEmail").value.trim(),
    password: element.querySelector("#authPassword").value,
  });
  const showError = (message) => {
    const error = element.querySelector("#authError");
    error.textContent = message; error.hidden = false;
  };
  const showNotice = (message) => {
    const notice = element.querySelector("#authNotice");
    notice.textContent = message; notice.hidden = false;
  };
  const guard = async (action, button) => {
    const { email, password } = read();
    if (!email || password.length < 6) { showError("Enter your email and a password of at least 6 characters."); return; }
    element.querySelector("#authError").hidden = true;
    const originalText = button.textContent;
    button.disabled = true; button.textContent = "Please wait…";
    try { await action(email, password, showNotice); }
    catch (error) { showError(error.message || "Something went wrong. Try again."); }
    finally { button.disabled = false; button.textContent = originalText; }
  };
  element.querySelector("#authForm").addEventListener("submit", (e) => {
    e.preventDefault(); guard(onSignIn, element.querySelector("#signInButton"));
  });
  element.querySelector("#signUpButton").addEventListener("click", (e) => guard(onSignUp, e.currentTarget));
}

export function renderUserChip(element, user, { onSignOut }) {
  if (!user) { element.innerHTML = ""; return; }
  element.innerHTML = `
    <span class="user-chip" title="${escapeHtml(user.email || "")}">${escapeHtml(user.email || "Signed in")}</span>
    <button type="button" id="signOutButton" class="button button--small">Log out</button>`;
  element.querySelector("#signOutButton").addEventListener("click", onSignOut);
}
