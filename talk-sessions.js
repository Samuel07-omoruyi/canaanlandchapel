

  const TALK_SESSIONS_API =
  "https://canaanlandchapelsite-hkpo.onrender.com/api";

async function loadTalkSessions() {
  const list = document.getElementById("talk-session-list");

  if (!list) return;

  try {
    const response = await fetch(`${TALK_SESSIONS_API}/talk-sessions`);
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Could not load discussions.");
    }

    const sessions = result.data || [];

    list.replaceChildren();

    if (!sessions.length) {
      list.append(
        document.createTextNode("No discussion sessions are available right now.")
      );
      return;
    }

    sessions.forEach((session) => {
      const card = document.createElement("article");
      card.className = "talk-session-card";

      const title = document.createElement("h3");
      title.textContent = session.title;

      const topic = document.createElement("p");
      topic.className = "talk-session-topic";
      topic.textContent = `Topic: ${session.topic}`;

      card.append(title, topic);

      if (session.description) {
        const description = document.createElement("p");
        description.textContent = session.description;
        card.append(description);
      }

      const date = document.createElement("p");
      date.className = "meta";
      date.textContent = new Date(session.scheduledAt).toLocaleString(
        "en-NG",
        {
          dateStyle: "long",
          timeStyle: "short",
        }
      );

      card.append(date);

      if (session.instructions) {
        const instructions = document.createElement("p");
        instructions.textContent = session.instructions;
        card.append(instructions);
      }

      const form = document.createElement("form");
      form.className = "anonymous-question-form";

      const heading = document.createElement("h4");
      heading.textContent = "Ask an Anonymous Question";

      const label = document.createElement("label");
      label.textContent = "Your question";
      label.htmlFor = `question-${session.id}`;

      const textarea = document.createElement("textarea");
      textarea.id = `question-${session.id}`;
      textarea.name = "question";
      textarea.placeholder = "Write your question here...";
      textarea.required = true;
      textarea.maxLength = 2000;
      textarea.rows = 4;

      const note = document.createElement("p");
      note.className = "muted";
      note.textContent =
        "No name, email address or phone number is requested.";

      const button = document.createElement("button");
      button.type = "submit";
      button.className = "btn btn-indigo";
      button.textContent = "Submit Question";

      const status = document.createElement("p");
      status.className = "status";
      status.setAttribute("aria-live", "polite");

      form.append(heading, label, textarea, note, button, status);

      form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const question = textarea.value.trim();

        if (!question) {
          status.textContent = "Please enter your question.";
          status.classList.add("error");
          return;
        }

        button.disabled = true;
        status.classList.remove("error");
        status.textContent = "Submitting your question...";

        try {
          const submission = await fetch(
            `${TALK_SESSIONS_API}/talk-sessions/${session.id}/questions`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ question }),
            }
          );

          const data = await submission.json();

          if (!submission.ok) {
            throw new Error(
              data.message || "Your question could not be submitted."
            );
          }

          form.reset();
          status.textContent =
            "Your question has been submitted anonymously. Thank you!";
        } catch (error) {
          status.textContent = error.message;
          status.classList.add("error");
        } finally {
          button.disabled = false;
        }
      });

      card.append(form);
      list.append(card);
    });
  } catch (error) {
    console.error("Talk Sessions error:", error);

    list.replaceChildren();

    const message = document.createElement("p");
    message.className = "status error";
    message.textContent =
      "We could not load discussion sessions. Please refresh the page.";

    list.append(message);
  }
}

loadTalkSessions();
