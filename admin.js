
const API = "https://canaanlandchapelsite-hkpo.onrender.com/api";

const loginForm = document.getElementById("admin-login-form");
const loginStatus = document.getElementById("login-status");

if (loginForm && loginStatus) {
  loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const button = loginForm.querySelector('button[type="submit"]');
  const formData = new FormData(loginForm);

  const email = formData.get("email").trim();
  const password = formData.get("password");

  button.disabled = true;
  button.textContent = "Signing in...";
  loginStatus.textContent = "";
  loginStatus.classList.remove("error");

  try {
    const response = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Login failed.");
    }

    // Keep the login token for this browser session.
    sessionStorage.setItem("adminToken", data.token);
    sessionStorage.setItem("adminDetails", JSON.stringify(data.admin));

    loginStatus.textContent = "Login successful. Opening dashboard...";

    window.location.href = "/dashboard.html";

  } catch (error) {
    loginStatus.textContent = error.message;
    loginStatus.classList.add("error");
  } finally {
    button.disabled = false;
    button.textContent = "Sign in to dashboard";
  }

});
}

// ==========================================
// SHOW / HIDE ADMIN PASSWORD
// ==========================================

const adminPassword = document.getElementById("admin-password");
const toggleAdminPassword = document.getElementById("toggle-admin-password");

if (adminPassword && toggleAdminPassword) {
  toggleAdminPassword.addEventListener("click", () => {
    const isHidden = adminPassword.type === "password";

    adminPassword.type = isHidden ? "text" : "password";
    toggleAdminPassword.textContent = isHidden ? "Hide" : "Show";

    toggleAdminPassword.setAttribute(
      "aria-label",
      isHidden ? "Hide password" : "Show password"
    );

    toggleAdminPassword.setAttribute(
      "aria-pressed",
      String(isHidden)
    );
  });
}