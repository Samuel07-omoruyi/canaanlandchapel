const API = "https://canaanlandchapelsite-hkpo.onrender.com/api";

const forgotPasswordForm = document.getElementById("forgot-password-form");
const forgotPasswordStatus = document.getElementById("forgot-password-status");

if (forgotPasswordForm && forgotPasswordStatus) {
  forgotPasswordForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = forgotPasswordForm.querySelector('button[type="submit"]');
    const formData = new FormData(forgotPasswordForm);
    const email = String(formData.get("email") || "").trim();

    button.disabled = true;
    button.textContent = "Sending...";
    forgotPasswordStatus.textContent = "";
    forgotPasswordStatus.classList.remove("error");

    try {
      const response = await fetch(`${API}/auth/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ email })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to process your request.");
      }

      forgotPasswordStatus.textContent =
        data.message ||
        "If an administrator account exists with that email, a reset link will be sent.";

      forgotPasswordForm.reset();
    } catch (error) {
      forgotPasswordStatus.textContent =
        error.message || "Something went wrong. Please try again.";

      forgotPasswordStatus.classList.add("error");
    } finally {
      button.disabled = false;
      button.textContent = "Send reset link";
    }
  });
}