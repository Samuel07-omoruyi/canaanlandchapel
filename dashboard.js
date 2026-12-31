
const API = "https://canaanlandchapelsite-hkpo.onrender.com/api";

const token = sessionStorage.getItem("adminToken");
const adminDetails = JSON.parse(
  sessionStorage.getItem("adminDetails") || "null"
);

const sectionNames = [
  "overview",
  "announcements",
  "sermons",
  "departments",
  "applications",
  "prayers",
  "suggestions",
   "account"
];

const sectionTitle = document.getElementById("section-title");
const dashboardMessage = document.getElementById("dashboard-message");

let records = {
  announcements: [],
  sermons: [],
  departments: [],
  applications: [],
   prayers: [],
   suggestions: [],

};

// ==========================================
// MESSAGES AND HELPERS
// ==========================================

function showMessage(message, isError = false) {
  dashboardMessage.textContent = message;
  dashboardMessage.classList.toggle("error", isError);
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

// ==========================================
// API REQUEST
// Supports JSON and FormData uploads
// ==========================================

async function apiRequest(endpoint, options = {}) {
  const isFormData = options.body instanceof FormData;

  const headers = {
    Authorization: `Bearer ${token}`,
    ...(!isFormData
      ? { "Content-Type": "application/json" }
      : {}),
    ...options.headers
  };

  const response = await fetch(`${API}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

// ==========================================
// NAVIGATION
// ==========================================

function showSection(name) {
  if (!sectionNames.includes(name)) return;

  document.querySelectorAll(".dashboard-section").forEach(section => {
    section.hidden = true;
  });

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.section === name
    );
  });

  const section = document.getElementById(`${name}-section`);

  if (section) section.hidden = false;

  sectionTitle.textContent =
    name.charAt(0).toUpperCase() + name.slice(1);

  showMessage("");
}

// ==========================================
// ADMIN VERIFICATION
// ==========================================

async function verifyAdmin() {
  if (!token) {
    window.location.href = "/admin.html";
    return false;
  }

  try {
    const result = await apiRequest("/auth/me");
    const admin = result.admin || adminDetails;

    if (admin) {
      document.getElementById("admin-name").textContent =
        admin.fullName || admin.email || "Administrator";
    }

    return true;

  } catch (error) {
    sessionStorage.removeItem("adminToken");
    sessionStorage.removeItem("adminDetails");

    window.location.href = "/admin.html";
    return false;
  }
}

// ==========================================
// LOAD RECORDS
// ==========================================

async function loadRecords() {
  try {
    const [
      announcements,
      sermons,
      departments,
      applications,
      prayers,
      suggestions
    ] = await Promise.all([
      apiRequest("/announcements/admin/all"),
      apiRequest("/sermons/admin/all"),
      apiRequest("/departments/admin/all"),
      apiRequest("/membership-applications/admin/all"),
      apiRequest("/prayer-requests/admin/all"),
      apiRequest("/suggestions/admin/all")
    ]);

    records.announcements = announcements.data || [];
    records.sermons = sermons.data || [];
    records.departments = departments.data || [];
    records.applications = applications.data || [];
    records.prayers = prayers.data || [];
    records.suggestions = suggestions.data || [];

    document.getElementById("announcement-count").textContent =
      records.announcements.length;

    document.getElementById("sermon-count").textContent =
      records.sermons.length;

    document.getElementById("department-count").textContent =
      records.departments.length;

    renderAnnouncements();
    renderSermons();
    renderDepartments();
    renderApplications();
    renderPrayerRequests();
    renderSuggestions();

  } catch (error) {
    showMessage(error.message, true);
  }
}

// ==========================================
// ANNOUNCEMENTS
// ==========================================

function renderAnnouncements() {
  const container = document.getElementById("announcements-content");

  if (!records.announcements.length) {
    container.innerHTML =
      "<p>No announcements have been created yet.</p>";
    return;
  }

  container.innerHTML = records.announcements.map(item => `
    <article class="record-item">
      <div>
        <h3>${escapeHTML(item.title)}</h3>
        <p>${escapeHTML(item.content)}</p>
        <small>${item.isPublished ? "Published" : "Draft"}</small>
      </div>

      <div class="record-actions">
        <button class="btn btn-indigo"
          data-action="publish-announcement"
          data-id="${escapeHTML(item.id)}"
          data-published="${!item.isPublished}">
          ${item.isPublished ? "Unpublish" : "Publish"}
        </button>

        <button class="btn btn-danger"
          data-action="delete-announcement"
          data-id="${escapeHTML(item.id)}">
          Delete
        </button>
      </div>
    </article>
  `).join("");
}

// ==========================================
// SERMONS
// ==========================================

function renderSermons() {
  const container = document.getElementById("sermons-content");

  if (!records.sermons.length) {
    container.innerHTML = "<p>No sermons have been added yet.</p>";
    return;
  }

  container.innerHTML = records.sermons.map(item => `
    <article class="record-item">
      <div>
        <h3>${escapeHTML(item.title)}</h3>
        <p>Preacher: ${escapeHTML(item.preacher)}</p>
        <p>${escapeHTML(item.scripture || "")}</p>

        <small>
          ${item.isPublished ? "Published" : "Draft"}
        </small>

        <p>
          ${item.videoUrl ? "Video attached" : "No video"}
          |
          ${item.audioUrl ? "Audio attached" : "No audio"}
        </p>
      </div>

      <div class="record-actions">
        <button class="btn btn-gold"
          data-action="edit-sermon"
          data-id="${escapeHTML(item.id)}">
          Edit
        </button>

        <button class="btn btn-indigo"
          data-action="publish-sermon"
          data-id="${escapeHTML(item.id)}"
          data-published="${!item.isPublished}">
          ${item.isPublished ? "Unpublish" : "Publish"}
        </button>

        <button class="btn btn-danger"
          data-action="delete-sermon"
          data-id="${escapeHTML(item.id)}">
          Delete
        </button>
      </div>
    </article>
  `).join("");
}

// ==========================================
// DEPARTMENTS
// ==========================================

function renderDepartments() {
  const container = document.getElementById("departments-content");

  if (!records.departments.length) {
    container.innerHTML =
      "<p>No departments have been added yet.</p>";
    return;
  }

  container.innerHTML = records.departments.map(item => `
    <article class="record-item">
      <div>
        <h3>${escapeHTML(item.name)}</h3>
        <p>${escapeHTML(item.description || "")}</p>
        <p>Leader: ${escapeHTML(item.leaderName || "Not assigned")}</p>
        <small>${item.isActive ? "Active" : "Inactive"}</small>
      </div>

      <div class="record-actions">
        <button class="btn btn-gold"
          data-action="edit-department"
          data-id="${escapeHTML(item.id)}">
          Edit
        </button>

        <button class="btn btn-indigo"
          data-action="toggle-department"
          data-id="${escapeHTML(item.id)}"
          data-active="${!item.isActive}">
          ${item.isActive ? "Deactivate" : "Activate"}
        </button>

        <button class="btn btn-danger"
          data-action="delete-department"
          data-id="${escapeHTML(item.id)}">
          Delete
        </button>
      </div>
    </article>
  `).join("");
}

// ==========================================
// MEMBERSHIP APPLICATIONS
// ==========================================

function renderApplications() {
  const container = document.getElementById("applications-content");

  if (!container) return;

  if (!records.applications.length) {
    container.innerHTML = "<p>No membership applications yet.</p>";
    return;
  }

  container.innerHTML = records.applications.map(item => {
    const applicationDate = item.createdAt
      ? new Date(item.createdAt).toLocaleDateString()
      : "Date unavailable";

    return `
      <article class="record-item">
        <div>
          <h3>${escapeHTML(item.fullName)}</h3>

          <p>Email: ${escapeHTML(item.email)}</p>
          <p>Phone: ${escapeHTML(item.phone)}</p>
          <p>Department: ${escapeHTML(item.departmentName || "Unknown")}</p>
          <p>Applied: ${escapeHTML(applicationDate)}</p>

          <strong>Status: ${escapeHTML(item.status)}</strong>
        </div>

        ${
          item.status === "Pending"
            ? `
              <div class="record-actions">
                <button class="btn btn-gold"
                  data-action="approve-application"
                  data-id="${escapeHTML(item.id)}">
                  Approve
                </button>

                <button class="btn btn-danger"
                  data-action="reject-application"
                  data-id="${escapeHTML(item.id)}">
                  Reject
                </button>
              </div>
            `
            : ""
        }
      </article>
    `;
  }).join("");
}

// ==========================================
// PRAYER REQUESTS
// ==========================================

function renderPrayerRequests() {
  const container = document.getElementById("prayers-content");

  if (!container) return;

  if (!records.prayers.length) {
    container.innerHTML = "<p>No prayer requests yet.</p>";
    return;
  }

  container.innerHTML = records.prayers.map(item => {
    const submittedDate = item.createdAt
      ? new Date(item.createdAt).toLocaleString("en-NG", {
          dateStyle: "medium",
          timeStyle: "short"
        })
      : "Date unavailable";

    return `
      <article class="record-item">
        <div>
          <h3>${escapeHTML(item.name || "Anonymous")}</h3>

          ${
            item.email
              ? `<p>Email: ${escapeHTML(item.email)}</p>`
              : ""
          }

          <p>${escapeHTML(item.request)}</p>
          <p>Submitted: ${escapeHTML(submittedDate)}</p>

          <strong>Status: ${escapeHTML(item.status)}</strong>
        </div>

        <div class="record-actions">
          ${
            item.status === "Pending"
              ? `
                <button class="btn btn-gold"
                  data-action="prayer-status"
                  data-status="Prayed"
                  data-id="${escapeHTML(item.id)}">
                  Mark as Prayed
                </button>
              `
              : ""
          }

          ${
            item.status !== "Archived"
              ? `
                <button class="btn btn-danger"
                  data-action="prayer-status"
                  data-status="Archived"
                  data-id="${escapeHTML(item.id)}">
                  Archive
                </button>
              `
              : ""
          }
        </div>
      </article>
    `;
  }).join("");
}

// ==========================================
// SUGGESTIONS
// ==========================================

function renderSuggestions() {
  const container = document.getElementById("suggestions-content");

  if (!container) return;

  if (!records.suggestions.length) {
    container.innerHTML = "<p>No suggestions yet.</p>";
    return;
  }

  container.innerHTML = records.suggestions.map(item => {
    const submittedDate = item.createdAt
      ? new Date(item.createdAt).toLocaleString("en-NG", {
          dateStyle: "medium",
          timeStyle: "short"
        })
      : "Date unavailable";

    return `
      <article class="record-item">
        <div>
          <h3>${escapeHTML(item.name || "Anonymous")}</h3>

          <p>Topic: ${escapeHTML(item.category || "General")}</p>

          <p>${escapeHTML(item.message)}</p>

          <p>Submitted: ${escapeHTML(submittedDate)}</p>

          <strong>Status: ${escapeHTML(item.status)}</strong>
        </div>

        <div class="record-actions">
          ${
            item.status === "Pending"
              ? `
                <button class="btn btn-gold"
                  data-action="suggestion-status"
                  data-status="Reviewed"
                  data-id="${escapeHTML(item.id)}">
                  Mark as Reviewed
                </button>
              `
              : ""
          }

          ${
            item.status !== "Archived"
              ? `
                <button class="btn btn-danger"
                  data-action="suggestion-status"
                  data-status="Archived"
                  data-id="${escapeHTML(item.id)}">
                  Archive
                </button>
              `
              : ""
          }
        </div>
      </article>
    `;
  }).join("");
}

// ==========================================
// CREATE OR EDIT RECORD
// ==========================================

function createRecord(type, existingRecord = null) {
  const isEditing = Boolean(existingRecord);

  const forms = {
    announcements: {
      title: "New Announcement",
      fields: [
        {
          name: "title",
          label: "Announcement title",
          required: true
        },
        {
          name: "content",
          label: "Announcement content",
          type: "textarea",
          required: true
        }
      ]
    },

    sermons: {
      title: "New Sermon",
      fields: [
        {
          name: "title",
          label: "Sermon title",
          required: true
        },
        {
          name: "preacher",
          label: "Preacher",
          required: true
        },
        {
          name: "description",
          label: "Description"
        },
        {
          name: "scripture",
          label: "Scripture reference"
        },
        {
          name: "videoUrl",
          label: "Video URL (optional)"
        },
        {
          name: "videoFile",
          label: "Upload Sermon Video (optional)",
          type: "file",
          accept: "video/*"
        },
        {
          name: "audioUrl",
          label: "Audio URL (optional)"
        },
        {
          name: "audioFile",
          label: "Upload Sermon Audio (optional)",
          type: "file",
          accept: "audio/*"
        },
        {
          name: "preachedAt",
          label: "Date preached",
          type: "date"
        }
      ]
    },

    departments: {
      title: "New Department",
      fields: [
        {
          name: "name",
          label: "Department name",
          required: true
        },
        {
          name: "description",
          label: "Description",
          type: "textarea"
        },
        {
          name: "leaderName",
          label: "HOD, Assistant HODs and Phone Numbers",
          type: "textarea"
        }
      ]
    }
  };

  const config = forms[type];

  if (!config) return;

  const form = document.createElement("form");
  form.className = "record-form";

  const heading = document.createElement("h3");

  heading.textContent = isEditing
    ? `Edit ${existingRecord.name || existingRecord.title}`
    : config.title;

  form.appendChild(heading);

  // Build form fields
  config.fields.forEach(field => {
    const label = document.createElement("label");
    label.textContent = field.label;

    const input = document.createElement(
      field.type === "textarea" ? "textarea" : "input"
    );

    if (field.type) {
      input.type = field.type;
    }

    if (field.accept) {
      input.accept = field.accept;
    }

    input.name = field.name;
    input.required = Boolean(field.required);

    // Do not attempt to prefill file inputs.
    if (
      field.type !== "file" &&
      isEditing &&
      existingRecord[field.name] != null
    ) {
      let value = existingRecord[field.name];

      if (field.name === "preachedAt" && value) {
        value = new Date(value).toISOString().slice(0, 10);
      }

      input.value = value;
    }

    label.appendChild(input);

    // Show existing media during sermon editing.
    if (
      isEditing &&
      type === "sermons" &&
      field.name === "videoFile" &&
      existingRecord.videoUrl
    ) {
      const info = document.createElement("small");
      info.textContent = "An existing video is attached. Leave this empty to keep it.";
      label.appendChild(info);
    }

    if (
      isEditing &&
      type === "sermons" &&
      field.name === "audioFile" &&
      existingRecord.audioUrl
    ) {
      const info = document.createElement("small");
      info.textContent = "An existing audio file is attached. Leave this empty to keep it.";
      label.appendChild(info);
    }

    form.appendChild(label);
  });

  // Submit button
  const submit = document.createElement("button");

  submit.type = "submit";
  submit.className = "btn btn-gold";
  submit.textContent = isEditing ? "Save Changes" : "Save";

  form.appendChild(submit);

  // Cancel button
  const cancel = document.createElement("button");

  cancel.type = "button";
  cancel.className = "btn btn-indigo";
  cancel.textContent = "Cancel";

  cancel.addEventListener("click", () => form.remove());

  form.appendChild(cancel);

  const container = document.getElementById(`${type}-content`);

  const previousForm = container.querySelector(".record-form");

  if (previousForm) previousForm.remove();

  container.prepend(form);

  // ==========================================
  // FORM SUBMISSION
  // ==========================================

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const formData = new FormData(form);

    // Convert sermon date to ISO format.
    if (type === "sermons") {
      const date = formData.get("preachedAt");

      if (date) {
        formData.set(
          "preachedAt",
          new Date(date).toISOString()
        );
      }
    }

    submit.disabled = true;

    submit.textContent = isEditing
      ? "Updating..."
      : "Saving...";

    try {
      const endpoint = isEditing
        ? `/${type}/${existingRecord.id}`
        : `/${type}`;

      let body;
      let headers = {};

      if (type === "sermons") {
        // Remove empty file selections.
        // Keep only files actually selected by the administrator.
        ["videoFile", "audioFile"].forEach(fieldName => {
          const file = formData.get(fieldName);

          if (!(file instanceof File) || file.size === 0) {
            formData.delete(fieldName);
          }
        });

        body = formData;
      } else {
        body = JSON.stringify(
          Object.fromEntries(formData.entries())
        );

        headers["Content-Type"] = "application/json";
      }

      await apiRequest(endpoint, {
        method: isEditing ? "PUT" : "POST",
        headers,
        body
      });

      form.remove();

      showMessage(
        isEditing
          ? "Record updated successfully."
          : "Record saved successfully."
      );

      await loadRecords();

    } catch (error) {
      showMessage(error.message, true);

      submit.disabled = false;

      submit.textContent = isEditing
        ? "Save Changes"
        : "Save";
    }
  });
}

// ==========================================
// EDIT DEPARTMENT
// ==========================================

function editDepartment(id) {
  const department = records.departments.find(
    item => String(item.id) === String(id)
  );

  if (!department) {
    showMessage("Department not found.", true);
    return;
  }

  createRecord("departments", department);

  document.querySelector("#departments-content .record-form")
    ?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
}

// ==========================================
// EDIT SERMON
// ==========================================

function editSermon(id) {
  const sermon = records.sermons.find(
    item => String(item.id) === String(id)
  );

  if (!sermon) {
    showMessage("Sermon not found.", true);
    return;
  }

  createRecord("sermons", sermon);

  document.querySelector("#sermons-content .record-form")
    ?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
}

// ==========================================
// RECORD ACTIONS
// ==========================================

async function handleRecordAction(button) {
  const { action, id, published, active } = button.dataset;

  if (action === "edit-department") {
    editDepartment(id);
    return;
  }

  if (action === "edit-sermon") {
    editSermon(id);
    return;
  }

  if (!id) return;
  if (
  action === "approve-application" ||
  action === "reject-application"
) {
  const status = action === "approve-application"
    ? "Approved"
    : "Rejected";

  const confirmed = confirm(
    `Are you sure you want to ${status.toLowerCase()} this application?`
  );

  if (!confirmed) return;

  button.disabled = true;

  try {
    await apiRequest(`/membership-applications/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });

    showMessage(`Application ${status.toLowerCase()} successfully.`);
    await loadRecords();

  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }

  return;
}

if (action === "suggestion-status") {
  const status = button.dataset.status;

  if (!["Reviewed", "Archived"].includes(status)) return;

  const confirmed = confirm(
    `Are you sure you want to mark this suggestion as ${status.toLowerCase()}?`
  );

  if (!confirmed) return;

  button.disabled = true;

  try {
    await apiRequest(`/suggestions/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });

    showMessage(`Suggestion marked as ${status.toLowerCase()}.`);
    await loadRecords();

  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }

  return;
}

  if (action === "prayer-status") {
    const status = button.dataset.status;

    if (!["Prayed", "Archived"].includes(status)) return;

    const confirmed = confirm(
      `Are you sure you want to mark this prayer request as ${status.toLowerCase()}?`
    );

    if (!confirmed) return;

    button.disabled = true;

    try {
      await apiRequest(`/prayer-requests/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });

      showMessage(`Prayer request marked as ${status.toLowerCase()}.`);
      await loadRecords();

    } catch (error) {
      showMessage(error.message, true);
      button.disabled = false;
    }

    return;
  }

  if (
    action.startsWith("delete-") &&
    !confirm("Are you sure you want to delete this record?")
  ) {
    return;
  }

  button.disabled = true;

  try {
    if (action === "publish-announcement") {
      await apiRequest(`/announcements/${id}/publish`, {
        method: "PATCH",
        body: JSON.stringify({
          isPublished: published === "true"
        })
      });
    }

    if (action === "publish-sermon") {
      await apiRequest(`/sermons/${id}/publish`, {
        method: "PATCH",
        body: JSON.stringify({
          isPublished: published === "true"
        })
      });
    }

    if (action === "toggle-department") {
      await apiRequest(`/departments/${id}/active`, {
        method: "PATCH",
        body: JSON.stringify({
          isActive: active === "true"
        })
      });
    }

    if (action === "delete-announcement") {
      await apiRequest(`/announcements/${id}`, {
        method: "DELETE"
      });
    }

    if (action === "delete-sermon") {
      await apiRequest(`/sermons/${id}`, {
        method: "DELETE"
      });
    }

    if (action === "delete-department") {
      await apiRequest(`/departments/${id}`, {
        method: "DELETE"
      });
    }

    showMessage("Action completed successfully.");

    await loadRecords();

  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}

// ==========================================
// EVENT LISTENERS
// ==========================================

document.querySelectorAll("[data-section]").forEach(button => {
  button.addEventListener("click", () => {
    showSection(button.dataset.section);
  });
});

document.getElementById("add-announcement").addEventListener("click", () => {
  createRecord("announcements");
});

document.getElementById("add-sermon").addEventListener("click", () => {
  createRecord("sermons");
});

document.getElementById("add-department").addEventListener("click", () => {
  createRecord("departments");
});

document.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");

  if (button) {
    handleRecordAction(button);
  }
});

document.getElementById("logout-button").addEventListener("click", () => {
  sessionStorage.removeItem("adminToken");
  sessionStorage.removeItem("adminDetails");

  window.location.href = "/admin.html";
});

// ==========================================
// START DASHBOARD
// ==========================================

async function startDashboard() {
  const isAdmin = await verifyAdmin();

  if (!isAdmin) return;

  showSection("overview");

  await loadRecords();
}
// ==========================================
// ACCOUNT SETTINGS: CHANGE PASSWORD
// ==========================================

const changePasswordForm = document.getElementById("change-password-form");
const changePasswordStatus = document.getElementById("change-password-status");

if (changePasswordForm && changePasswordStatus) {
  // Show / hide password fields.
  document.querySelectorAll("[data-toggle-password]").forEach(button => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.togglePassword);

      if (!input) return;

      const isHidden = input.type === "password";

      input.type = isHidden ? "text" : "password";
      button.textContent = isHidden ? "Hide" : "Show";
      button.setAttribute(
        "aria-label",
        isHidden ? "Hide password" : "Show password"
      );
      button.setAttribute("aria-pressed", String(isHidden));
    });
  });

  changePasswordForm.addEventListener("submit", async event => {
    event.preventDefault();

    const currentPassword =
      document.getElementById("current-password").value;

    const newPassword =
      document.getElementById("change-new-password").value;

    const confirmPassword =
      document.getElementById("change-confirm-password").value;

    const button = changePasswordForm.querySelector('button[type="submit"]');

    changePasswordStatus.textContent = "";
    changePasswordStatus.classList.remove("error");

    if (newPassword.length < 8 || newPassword.length > 128) {
      changePasswordStatus.textContent =
        "Your new password must be between 8 and 128 characters.";
      changePasswordStatus.classList.add("error");
      return;
    }

    if (newPassword !== confirmPassword) {
      changePasswordStatus.textContent =
        "Your new passwords do not match.";
      changePasswordStatus.classList.add("error");
      return;
    }

    button.disabled = true;
    button.textContent = "Updating...";

    try {
      const result = await apiRequest("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword,
          newPassword
        })
      });

      changePasswordStatus.textContent =
        result.message || "Your password has been changed successfully.";

      changePasswordForm.reset();

    } catch (error) {
      changePasswordStatus.textContent = error.message;
      changePasswordStatus.classList.add("error");

    } finally {
      button.disabled = false;
      button.textContent = "Update Password";
    }
  });
}

startDashboard();
