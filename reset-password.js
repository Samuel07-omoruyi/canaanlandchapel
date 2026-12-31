const API = "https://canaanlandchapelsite-hkpo.onrender.com/api";

const resetPasswordForm = document.getElementById("reset-password-form");
const resetPasswordStatus = document.getElementById("reset-password-status");

const urlParams = new URLSearchParams(window.location.search);
const resetToken = urlParams.get("token");
if (resetToken) {
  window.history.replaceState({}, document.title, window.location.pathname);
}

if (resetPasswordForm && resetPasswordStatus) {
  // Show / hide password buttons.
  document.querySelectorAll("[data-toggle-password]").forEach((toggleButton) => {
    toggleButton.addEventListener("click", () => {
      const inputId = toggleButton.dataset.togglePassword;
      const passwordInput = document.getElementById(inputId);

      if (!passwordInput) return;

      const isHidden = passwordInput.type === "password";

      passwordInput.type = isHidden ? "text" : "password";
      toggleButton.textContent = isHidden ? "Hide" : "Show";
      toggleButton.setAttribute(
        "aria-label",
        isHidden ? "Hide password" : "Show password"
      );
      toggleButton.setAttribute("aria-pressed", String(isHidden));
    });
  });

  if (!resetToken) {
    resetPasswordStatus.textContent =
      "This reset link is missing its token. Please request a new one.";

    resetPasswordStatus.classList.add("error");
    resetPasswordForm.querySelector('button[type="submit"]').disabled = true;
  }

  resetPasswordForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const password = document.getElementById("new-password").value;
    const confirmPassword = document.getElementById("confirm-password").value;
    const button = resetPasswordForm.querySelector('button[type="submit"]');

    resetPasswordStatus.textContent = "";
    resetPasswordStatus.classList.remove("error");

    if (!resetToken) return;

    if (password.length < 8 || password.length > 128) {
      resetPasswordStatus.textContent =
        "Your password must be between 8 and 128 characters.";
      resetPasswordStatus.classList.add("error");
      return;
    }

    if (password !== confirmPassword) {
      resetPasswordStatus.textContent =
        "The passwords do not match.";
      resetPasswordStatus.classList.add("error");
      return;
    }

    button.disabled = true;
    button.textContent = "Resetting password...";

    try {
      const response = await fetch(`${API}/auth/reset-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
               body: JSON.stringify({
          token: resetToken,
          newPassword: password
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to reset your password.");
      }

      resetPasswordStatus.textContent =
        data.message || "Password reset successfully. You can now sign in.";

      resetPasswordForm.reset();

      setTimeout(() => {
        window.location.href = "/admin.html";
      }, 2500);
    } catch (error) {
      resetPasswordStatus.textContent =
        error.message || "Something went wrong. Please try again.";

      resetPasswordStatus.classList.add("error");
    } finally {
      button.disabled = false;
      button.textContent = "Reset password";
    }
  });
}