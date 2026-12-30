
// ==========================================
// TALK SESSIONS DASHBOARD
// ==========================================

sectionNames.push("talk-sessions");

records.talkSessions = [];

const talkSessionsContainer =
  document.getElementById("talk-sessions-content");

const addTalkSessionButton =
  document.getElementById("add-talk-session");

// ==========================================
// LOAD TALK SESSIONS
// ==========================================

async function loadTalkSessions() {
  try {
    const result = await apiRequest("/talk-sessions/admin/all");

    records.talkSessions = result.data || [];

    const counter = document.getElementById("talk-session-count");

    if (counter) {
      counter.textContent = records.talkSessions.length;
    }

    renderTalkSessions();

  } catch (error) {
    showMessage(error.message, true);
  }
}

// ==========================================
// DISPLAY TALK SESSIONS
// ==========================================

function renderTalkSessions() {
  if (!records.talkSessions.length) {
    talkSessionsContainer.innerHTML =
      "<p>No talk sessions have been created yet.</p>";
    return;
  }

  talkSessionsContainer.innerHTML =
    records.talkSessions.map(session => `
      <article class="record-item">
        <div>
          <h3>${escapeHTML(session.title)}</h3>

          <p>
            <strong>Topic:</strong>
            ${escapeHTML(session.topic)}
          </p>

          <p>${escapeHTML(session.description || "")}</p>

          <p>
            <strong>Date:</strong>
            ${escapeHTML(
              new Date(session.scheduledAt).toLocaleString()
            )}
          </p>

          <p>
            <strong>Instructions:</strong>
            ${escapeHTML(session.instructions || "None provided")}
          </p>

          <small>
            ${session.isPublished ? "Published" : "Draft"}
          </small>
        </div>

        <div class="record-actions">

          <button class="btn btn-gold"
            data-talk-action="edit"
            data-id="${escapeHTML(session.id)}">
            Edit
          </button>

          <button class="btn btn-indigo"
            data-talk-action="publish"
            data-id="${escapeHTML(session.id)}"
            data-published="${!session.isPublished}">
            ${session.isPublished ? "Unpublish" : "Publish"}
          </button>

          <button class="btn btn-indigo"
            data-talk-action="questions"
            data-id="${escapeHTML(session.id)}">
            View Questions
          </button>

          <button class="btn btn-danger"
            data-talk-action="delete"
            data-id="${escapeHTML(session.id)}">
            Delete
          </button>

        </div>

        <div
          id="questions-${escapeHTML(session.id)}"
          class="discussion-questions"
          hidden>
        </div>
      </article>
    `).join("");
}

// ==========================================
// CREATE OR EDIT TALK SESSION
// ==========================================

function createTalkSession(existingSession = null) {
  const isEditing = Boolean(existingSession);

  const form = document.createElement("form");

  form.className = "record-form";

  const heading = document.createElement("h3");

  heading.textContent = isEditing
    ? "Edit Talk Session"
    : "New Talk Session";

  form.appendChild(heading);

  const fields = [
    {
      name: "title",
      label: "Session title",
      type: "text",
      required: true
    },
    {
      name: "topic",
      label: "Discussion topic",
      type: "text",
      required: true
    },
    {
      name: "description",
      label: "Description",
      type: "textarea"
    },
    {
      name: "scheduledAt",
      label: "Session date and time",
      type: "datetime-local",
      required: true
    },
    {
      name: "instructions",
      label: "Instructions for participants",
      type: "textarea"
    }
  ];

  fields.forEach(field => {
    const label = document.createElement("label");

    label.textContent = field.label;

    const input = document.createElement(
      field.type === "textarea" ? "textarea" : "input"
    );

    if (field.type !== "textarea") {
      input.type = field.type;
    }

    input.name = field.name;
    input.required = Boolean(field.required);

    if (
      isEditing &&
      existingSession[field.name] != null
    ) {
      let value = existingSession[field.name];

      if (field.name === "scheduledAt") {
        const date = new Date(value);

        const localDate = new Date(
          date.getTime() - date.getTimezoneOffset() * 60000
        );

        value = localDate.toISOString().slice(0, 16);
      }

      input.value = value;
    }

    label.appendChild(input);

    form.appendChild(label);
  });

  const submit = document.createElement("button");

  submit.type = "submit";
  submit.className = "btn btn-gold";
  submit.textContent = isEditing
    ? "Save Changes"
    : "Create Session";

  form.appendChild(submit);

  const cancel = document.createElement("button");

  cancel.type = "button";
  cancel.className = "btn btn-indigo";
  cancel.textContent = "Cancel";

  cancel.addEventListener("click", () => form.remove());

  form.appendChild(cancel);

  const previousForm =
    talkSessionsContainer.querySelector(".record-form");

  if (previousForm) {
    previousForm.remove();
  }

  talkSessionsContainer.prepend(form);

  form.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });

  // ==========================================
  // SUBMIT FORM
  // ==========================================

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const formData = new FormData(form);

    const sessionData = Object.fromEntries(
      formData.entries()
    );

    sessionData.scheduledAt = new Date(
      sessionData.scheduledAt
    ).toISOString();

    submit.disabled = true;
    submit.textContent = "Saving...";

    try {
      const endpoint = isEditing
        ? `/talk-sessions/${existingSession.id}`
        : "/talk-sessions";

      await apiRequest(endpoint, {
        method: isEditing ? "PUT" : "POST",
        body: JSON.stringify(sessionData)
      });

      form.remove();

      showMessage(
        isEditing
          ? "Talk session updated successfully."
          : "Talk session created successfully. It is currently a draft."
      );

      await loadTalkSessions();

    } catch (error) {
      showMessage(error.message, true);

      submit.disabled = false;

      submit.textContent = isEditing
        ? "Save Changes"
        : "Create Session";
    }
  });
}

// ==========================================
// LOAD QUESTIONS FOR A SESSION
// ==========================================

async function loadDiscussionQuestions(sessionId) {
  const container = document.getElementById(
    `questions-${sessionId}`
  );

  if (!container) return;

  container.hidden = false;
  container.innerHTML = "<p>Loading questions...</p>";

  try {
    const result = await apiRequest(
      `/talk-sessions/admin/${sessionId}/questions`
    );

    const questions = result.data || [];

    if (!questions.length) {
      container.innerHTML =
        "<p>No questions have been submitted for this session yet.</p>";
      return;
    }

    container.innerHTML = `
      <h3>Anonymous Questions (${questions.length})</h3>

      ${questions.map(question => `
        <article class="record-item">
          <div>
            <p>${escapeHTML(question.question)}</p>

            <small>
              Submitted:
              ${escapeHTML(
                new Date(question.createdAt).toLocaleString()
              )}
            </small>

            <p>
              <strong>
                ${question.isAddressed ? "Addressed" : "Unanswered"}
              </strong>
            </p>
          </div>

          <div class="record-actions">
            <button
              class="btn ${question.isAddressed ? "btn-indigo" : "btn-gold"}"
              data-question-action="toggle"
              data-question-id="${escapeHTML(question.id)}"
              data-addressed="${!question.isAddressed}"
              data-session-id="${sessionId}">
              ${question.isAddressed
                ? "Mark Unanswered"
                : "Mark Addressed"}
            </button>
          </div>
        </article>
      `).join("")}
    `;

  } catch (error) {
    container.innerHTML =
      "<p>Unable to load questions. Please try again.</p>";

    showMessage(error.message, true);
  }
}

// ==========================================
// UPDATE QUESTION STATUS
// ==========================================

async function updateQuestionStatus(button) {
  const {
    questionId,
    addressed,
    sessionId
  } = button.dataset;

  button.disabled = true;

  try {
    await apiRequest(
      `/talk-sessions/admin/questions/${questionId}/addressed`,
      {
        method: "PATCH",
        body: JSON.stringify({
          isAddressed: addressed === "true"
        })
      }
    );

    showMessage(
      addressed === "true"
        ? "Question marked as addressed."
        : "Question marked as unanswered."
    );

    await loadDiscussionQuestions(sessionId);

  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}

// ==========================================
// TALK SESSION ACTIONS
// ==========================================

async function handleTalkSessionAction(button) {
  const { talkAction, id, published } = button.dataset;

  const session = records.talkSessions.find(
    item => String(item.id) === String(id)
  );

  if (!session) {
    showMessage("Talk session not found.", true);
    return;
  }

  if (talkAction === "edit") {
    createTalkSession(session);
    return;
  }

  if (talkAction === "questions") {
    const container = document.getElementById(`questions-${id}`);

    if (container && !container.hidden) {
      container.hidden = true;
      return;
    }

    await loadDiscussionQuestions(id);
    return;
  }

  if (
    talkAction === "delete" &&
    !confirm(
      "Are you sure you want to delete this talk session? Its linked discussion questions will also be deleted."
    )
  ) {
    return;
  }

  button.disabled = true;

  try {
    if (talkAction === "publish") {
      await apiRequest(`/talk-sessions/${id}/publish`, {
        method: "PATCH",
        body: JSON.stringify({
          isPublished: published === "true"
        })
      });

      showMessage(
        published === "true"
          ? "Talk session published successfully."
          : "Talk session unpublished successfully."
      );
    }

    if (talkAction === "delete") {
      await apiRequest(`/talk-sessions/${id}`, {
        method: "DELETE"
      });

      showMessage("Talk session deleted successfully.");
    }

    await loadTalkSessions();

  } catch (error) {
    showMessage(error.message, true);
    button.disabled = false;
  }
}

// ==========================================
// EVENT LISTENERS
// ==========================================

addTalkSessionButton.addEventListener("click", () => {
  createTalkSession();
});

talkSessionsContainer.addEventListener("click", event => {
  const target = event.target;

  const sessionButton = target.closest("[data-talk-action]");

  if (sessionButton) {
    handleTalkSessionAction(sessionButton);
    return;
  }

  const questionButton = target.closest("[data-question-action]");

  if (questionButton) {
    updateQuestionStatus(questionButton);
  }
});

// ==========================================
// INITIAL LOAD
// ==========================================

loadTalkSessions();
