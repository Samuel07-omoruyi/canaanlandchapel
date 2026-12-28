
// ---------- API Configuration ----------
const API = "https://canaanlandchapelsite-hkpo.onrender.com/api";

// ---------- Helpers ----------
async function request(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }

  if (!res.ok) {
    const err = new Error(
      data?.message || data?.title || "Something went wrong. Please try again."
    );
    err.fieldErrors = data?.errors || null;
    err.status = res.status;
    throw err;
  }

  return data;
}

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

const formatDate = (iso) => {
  if (!iso) return "Date unavailable";

  return new Date(iso).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const naira = (n) =>
  "₦" + Number(n).toLocaleString("en-NG");

function setStatus(form, text, isError = false) {
  const status = form.querySelector(".status");
  if (!status) return;

  status.textContent = text;
  status.classList.toggle("error", isError);
}

function clearErrors(form) {
  form.querySelectorAll(".field-error").forEach((n) => n.remove());
  form.querySelectorAll("[aria-invalid]").forEach((n) =>
    n.removeAttribute("aria-invalid")
  );
}

function showFieldErrors(form, fieldErrors) {
  for (const [field, messages] of Object.entries(fieldErrors)) {
    const input =
      form.elements[field.charAt(0).toLowerCase() + field.slice(1)];

    if (!input) continue;

    input.setAttribute("aria-invalid", "true");
    input.insertAdjacentElement(
      "afterend",
      el("span", { className: "field-error" }, messages[0])
    );
  }
}

// ---------- Form Handler ----------
function handleForm(form, { path, build, onSuccess }) {
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors(form);
    setStatus(form, "Sending…");

    const button = form.querySelector("button[type=submit]");
    if (button) button.disabled = true;

    try {
      const data = await request(
        typeof path === "function" ? path() : path,
        {
          method: "POST",
          body: JSON.stringify(
            build(Object.fromEntries(new FormData(form)))
          ),
        }
      );

      setStatus(form, "");
      onSuccess(data, form);
    } catch (err) {
      if (err.fieldErrors) showFieldErrors(form, err.fieldErrors);

      setStatus(
        form,
        err.fieldErrors
          ? "Please fix the highlighted fields."
          : err.message,
        true
      );
    } finally {
      if (button) button.disabled = false;
    }
  });
}

// ---------- Announcements ----------
async function loadAnnouncements() {
  const list = document.getElementById("announcement-list");
  const latest = document.getElementById("latest-news");

  if (!list) return;

  try {
    const result = await request("/announcements");
    const items = (result.data || []).sort(
  (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt)
);
    list.replaceChildren();

    if (!items.length) {
      list.append(
        el(
          "p",
          { className: "muted" },
          "No announcements right now. Check back soon."
        )
      );
      return;
    }

    items.forEach((a) => {
      list.append(
        el(
          "article",
          { className: "announcement" },
          el("h3", {}, a.title),
          el("p", { className: "meta" }, formatDate(a.publishedAt)),
          el("p", {}, a.content)
        )
      );
    });

    if (latest) {
      latest.replaceChildren(
        el("strong", {}, items[0].title),
        el("span", { className: "muted" }, items[0].content)
      );
    }
  } catch (error) {
    console.error("Announcements error:", error);

    list.replaceChildren(
      el(
        "p",
        { className: "status error" },
        "We could not load announcements. Please refresh the page."
      )
    );
  }
}

// ---------- Sermons ----------
async function loadSermons() {
  const list = document.getElementById("sermon-list");

  if (!list) return;

  try {
    const result = await request("/sermons");
    const sermons = result.data || [];

    list.replaceChildren();

    if (!sermons.length) {
      list.append(
        el(
          "p",
          { className: "muted" },
          "Messages Coming Soon. Check back for our latest sermons."
        )
      );
      return;
    }

    sermons.forEach((sermon) => {
      const article = el("article", { className: "sermon" });

      article.append(
        el("h3", {}, sermon.title),
        el("p", { className: "meta" },
          sermon.preacher || "Canaanland Chapel"
        ),
        el("p", {}, sermon.description || "")
      );

      if (sermon.scripture) {
        article.append(
          el("p", { className: "meta" }, sermon.scripture)
        );
      }

      if (sermon.preachedAt) {
        article.append(
          el("p", { className: "meta" }, formatDate(sermon.preachedAt))
        );
      }

      if (sermon.videoUrl) {
        article.append(
          el(
            "a",
            {
              href: sermon.videoUrl,
              target: "_blank",
              rel: "noopener noreferrer",
            },
            "Watch Sermon"
          )
        );
      }

      if (sermon.audioUrl) {
        article.append(
          el(
            "a",
            {
              href: sermon.audioUrl,
              target: "_blank",
              rel: "noopener noreferrer",
            },
            "Listen to Sermon"
          )
        );
      }

      list.append(article);
    });
  } catch (error) {
    console.error("Sermons error:", error);

    list.replaceChildren(
      el(
        "p",
        { className: "status error" },
        "We could not load sermons. Please refresh the page."
      )
    );
  }
}

// ---------- Departments ----------
const joinDialog = document.getElementById("join-dialog");
const joinForm = document.getElementById("join-form");
let selectedDepartment = null;


async function loadDepartments() {
  const grid = document.getElementById("department-list");

  if (!grid) return;

  grid.replaceChildren(
    el("p", { className: "muted" }, "Loading departments...")
  );

  try {
    const result = await request("/departments");
    const departments = result.data || [];

    grid.replaceChildren();

    if (!departments.length) {
      grid.append(
        el("p", { className: "muted" }, "No departments available yet.")
      );
      return;
    }

    departments.forEach((dept) => {
      const card = el("article", { className: "dept" });

      card.append(
        el("h3", {}, dept.name),
        el("p", { className: "dept-description" }, dept.description || "")
      );

      if (dept.leaderName) {
        const leaders = el("details", { className: "dept-leaders" });

        leaders.append(
          el("summary", {}, "View Department Leaders"),
          el("p", { className: "department-leaders" }, dept.leaderName)
        );

        card.append(leaders);
      }

      card.append(
        el(
          "button",
          {
            type: "button",
            className: "btn btn-indigo",
            onclick: () => openJoin(dept)
          },
          "Join Department"
        )
      );

      grid.append(card);
    });

  } catch (error) {
    console.error("Departments error:", error);

    grid.replaceChildren(
      el(
        "p",
        { className: "status error" },
        "We could not load departments. Please refresh the page."
      )
    );
  }
}


function openJoin(dept) {
  selectedDepartment = dept;

  if (!joinDialog || !joinForm) return;

  document.getElementById("join-title").textContent =
    `Join ${dept.name}`;

  joinForm.reset();
  clearErrors(joinForm);
  setStatus(joinForm, "");
  joinDialog.showModal();
}

if (document.getElementById("join-cancel")) {
  document
    .getElementById("join-cancel")
    .addEventListener("click", () => joinDialog?.close());
}

// ---------- Prayer & Suggestions ----------
const prayerForm = document.getElementById("prayer-form");

if (prayerForm) {
  prayerForm.addEventListener("submit", (e) => {
    e.preventDefault();
    setStatus(
      prayerForm,
      "Prayer request submissions are being connected. Please check back soon."
    );
  });
}

const suggestionForm = document.getElementById("suggestion-form");

if (suggestionForm) {
  suggestionForm.addEventListener("submit", (e) => {
    e.preventDefault();
    setStatus(
      suggestionForm,
      "Suggestion submissions are being connected. Please check back soon."
    );
  });
}

// ---------- Giving ----------
const giveForm = document.getElementById("give-form");

if (giveForm) {
  const amountInput = giveForm.elements.amount;
  const quickAmounts = giveForm.querySelectorAll(".amounts button");

  quickAmounts.forEach((b) =>
    b.addEventListener("click", () => {
      amountInput.value = b.dataset.amount;
      syncAmountButtons();
    })
  );

  amountInput.addEventListener("input", syncAmountButtons);

  function syncAmountButtons() {
    quickAmounts.forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.amount === amountInput.value)
      )
    );
  }
}

function renderBank(info, reference) {
  const box = document.getElementById("bank-info");

  if (!box) return;

  box.hidden = false;

  box.replaceChildren(
    el(
      "h3",
      {},
      reference
        ? "Complete your gift by bank transfer"
        : "Bank transfer details"
    ),
    el("p", {}, info.bankName || ""),
    el(
      "p",
      {},
      `${info.accountName || ""}, ${info.accountNumber || ""}`
    ),
    ...(reference
      ? [
          el(
            "p",
            {},
            "Use this reference: ",
            el("strong", {}, reference)
          ),
        ]
      : [])
  );
}

if (giveForm) {
  giveForm.addEventListener("submit", (e) => {
    e.preventDefault();
    setStatus(
      giveForm,
      "Giving services are being connected. Please check back soon."
    );
  });
}

async function loadGivingInfo() {
  // Giving API will be connected when its backend endpoints are ready.
}

// ---------- Init ----------
const yearElement = document.getElementById("year");

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

loadAnnouncements();
loadSermons();
loadDepartments();
loadGivingInfo();
