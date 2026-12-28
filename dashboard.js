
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
  "suggestions"
];

const sectionTitle = document.getElementById("section-title");
const dashboardMessage = document.getElementById("dashboard-message");

let records = {
  announcements: [],
  sermons: [],
  departments: []
};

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

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

function showSection(name) {
  if (!sectionNames.includes(name)) return;

  document.querySelectorAll(".dashboard-section").forEach(section => {
    section.hidden = true;
  });

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle("active", button.dataset.section === name);
  });

  const section = document.getElementById(`${name}-section`);

  if (section) section.hidden = false;

  sectionTitle.textContent =
    name.charAt(0).toUpperCase() + name.slice(1);

  showMessage("");
}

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

async function loadRecords() {
  try {
    const [announcements, sermons, departments] = await Promise.all([
      apiRequest("/announcements/admin/all"),
      apiRequest("/sermons/admin/all"),
      apiRequest("/departments/admin/all")
    ]);

    records.announcements = announcements.data || [];
    records.sermons = sermons.data || [];
    records.departments = departments.data || [];

    document.getElementById("announcement-count").textContent =
      records.announcements.length;

    document.getElementById("sermon-count").textContent =
      records.sermons.length;

    document.getElementById("department-count").textContent =
      records.departments.length;

    renderAnnouncements();
    renderSermons();
    renderDepartments();

  } catch (error) {
    showMessage(error.message, true);
  }
}

function renderAnnouncements() {
  const container = document.getElementById("announcements-content");

  if (!records.announcements.length) {
    container.innerHTML = "<p>No announcements have been created yet.</p>";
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
        <button class="btn btn-indigo" data-action="publish-announcement"
          data-id="${escapeHTML(item.id)}"
          data-published="${!item.isPublished}">
          ${item.isPublished ? "Unpublish" : "Publish"}
        </button>
        <button class="btn btn-danger" data-action="delete-announcement"
          data-id="${escapeHTML(item.id)}">Delete</button>
      </div>
    </article>
  `).join("");
}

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
        <small>${item.isPublished ? "Published" : "Draft"}</small>
      </div>
      <div class="record-actions">
        <button class="btn btn-indigo" data-action="publish-sermon"
          data-id="${escapeHTML(item.id)}"
          data-published="${!item.isPublished}">
          ${item.isPublished ? "Unpublish" : "Publish"}
        </button>
        <button class="btn btn-danger" data-action="delete-sermon"
          data-id="${escapeHTML(item.id)}">Delete</button>
      </div>
    </article>
  `).join("");
}

function renderDepartments() {
  const container = document.getElementById("departments-content");

  if (!records.departments.length) {
    container.innerHTML = "<p>No departments have been added yet.</p>";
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
          data-id="${escapeHTML(item.id)}">Edit</button>

        <button class="btn btn-indigo"
          data-action="toggle-department"
          data-id="${escapeHTML(item.id)}"
          data-active="${!item.isActive}">
          ${item.isActive ? "Deactivate" : "Activate"}
        </button>

        <button class="btn btn-danger"
          data-action="delete-department"
          data-id="${escapeHTML(item.id)}">Delete</button>
      </div>
    </article>
  `).join("");
}

// Create or edit a record
function createRecord(type, existingRecord = null) {
  const isEditing = Boolean(existingRecord);

  const forms = {
    announcements: {
      title: "New Announcement",
      fields: [
        { name: "title", label: "Announcement title", required: true },
        { name: "content", label: "Announcement content", type: "textarea", required: true }
      ]
    },

    sermons: {
      title: "New Sermon",
      fields: [
        { name: "title", label: "Sermon title", required: true },
        { name: "preacher", label: "Preacher", required: true },
        { name: "description", label: "Description" },
        { name: "scripture", label: "Scripture reference" },
        { name: "videoUrl", label: "Video URL" },
        { name: "audioUrl", label: "Audio URL" },
        { name: "preachedAt", label: "Date preached", type: "date" }
      ]
    },

    departments: {
      title: "New Department",
      fields: [
        { name: "name", label: "Department name", required: true },
        { name: "description", label: "Description", type: "textarea" },
        { name: "leaderName", label: "HOD, Assistant HODs and Phone Numbers", type: "textarea" }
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

  config.fields.forEach(field => {
    const label = document.createElement("label");
    label.textContent = field.label;

    const input = document.createElement(
      field.type === "textarea" ? "textarea" : "input"
    );

    if (field.type && field.type !== "textarea") {
      input.type = field.type;
    }

    input.name = field.name;
    input.required = Boolean(field.required);

    if (isEditing && existingRecord[field.name] != null) {
      let value = existingRecord[field.name];

      if (field.name === "preachedAt" && value) {
        value = new Date(value).toISOString().slice(0, 10);
      }

      input.value = value;
    }

    label.appendChild(input);
    form.appendChild(label);
  });

  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "btn btn-gold";
  submit.textContent = isEditing ? "Save Changes" : "Save";
  form.appendChild(submit);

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

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const body = Object.fromEntries(new FormData(form).entries());

    if (type === "sermons" && body.preachedAt) {
      body.preachedAt = new Date(body.preachedAt).toISOString();
    }

    submit.disabled = true;
    submit.textContent = isEditing ? "Updating..." : "Saving...";

    try {
      const endpoint = isEditing
        ? `/${type}/${existingRecord.id}`
        : `/${type}`;

      await apiRequest(endpoint, {
        method: isEditing ? "PUT" : "POST",
        body: JSON.stringify(body)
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
      submit.textContent = isEditing ? "Save Changes" : "Save";
    }
  });
}

// Edit department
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
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function handleRecordAction(button) {
  const { action, id, published, active } = button.dataset;

  if (action === "edit-department") {
    editDepartment(id);
    return;
  }

  if (!id) return;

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
        body: JSON.stringify({ isPublished: published === "true" })
      });
    }

    if (action === "publish-sermon") {
      await apiRequest(`/sermons/${id}/publish`, {
        method: "PATCH",
        body: JSON.stringify({ isPublished: published === "true" })
      });
    }

    if (action === "toggle-department") {
      await apiRequest(`/departments/${id}/active`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: active === "true" })
      });
    }

    if (action === "delete-announcement") {
      await apiRequest(`/announcements/${id}`, { method: "DELETE" });
    }

    if (action === "delete-sermon") {
      await apiRequest(`/sermons/${id}`, { method: "DELETE" });
    }

    if (action === "delete-department") {
      await apiRequest(`/departments/${id}`, { method: "DELETE" });
    }

    showMessage("Action completed successfully.");
    await loadRecords();

  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}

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
  if (button) handleRecordAction(button);
});

document.getElementById("logout-button").addEventListener("click", () => {
  sessionStorage.removeItem("adminToken");
  sessionStorage.removeItem("adminDetails");
  window.location.href = "/admin.html";
});

async function startDashboard() {
  const isAdmin = await verifyAdmin();

  if (!isAdmin) return;

  showSection("overview");
  await loadRecords();
}

startDashboard();
