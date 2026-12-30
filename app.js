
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
    // Empty response body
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
  "\u20A6" + Number(n).toLocaleString("en-NG");

function setStatus(form, text, isError = false) {
  const status = form?.querySelector(".status");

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
    setStatus(form, "Sending...");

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
      if (err.fieldErrors) {
        showFieldErrors(form, err.fieldErrors);
      }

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
      (a, b) =>
        new Date(b.publishedAt) - new Date(a.publishedAt)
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

// ---------- Sermon Media Helpers ----------

function getYouTubeEmbedUrl(value) {
  try {
    const url = new URL(value);
    let videoId = "";

    if (
      url.hostname === "youtu.be" ||
      url.hostname === "www.youtu.be"
    ) {
      videoId = url.pathname.slice(1);
    } else if (
      url.hostname === "youtube.com" ||
      url.hostname === "www.youtube.com" ||
      url.hostname === "m.youtube.com" ||
      url.hostname === "youtube-nocookie.com"
    ) {
      videoId =
        url.searchParams.get("v") ||
        url.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1] ||
        "";
    }

    if (!videoId) return null;

    return (
      "https://www.youtube-nocookie.com/embed/" +
      encodeURIComponent(videoId)
    );
  } catch {
    return null;
  }
}

function isDirectVideoFile(value) {
  try {
    const url = new URL(value);

    return (
      ["http:", "https:"].includes(url.protocol) &&
      /\.(mp4|webm|ogg|mov)$/i.test(url.pathname)
    );
  } catch {
    return false;
  }
}

function createSermonVideo(videoUrl, title) {
  const youtubeUrl = getYouTubeEmbedUrl(videoUrl);

  if (youtubeUrl) {
    const iframe = el("iframe", {
      src: youtubeUrl,
      title: `Watch ${title}`,
      allow:
        "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
      allowFullscreen: true,
      loading: "lazy",
      referrerPolicy: "strict-origin-when-cross-origin",
    });

    iframe.style.width = "100%";
    iframe.style.aspectRatio = "16 / 9";
    iframe.style.border = "0";
    iframe.style.display = "block";

    return iframe;
  }

  if (isDirectVideoFile(videoUrl)) {
    const video = el("video", {
      controls: true,
      playsInline: true,
      preload: "metadata",
    });

    video.src = videoUrl;
    video.style.width = "100%";
    video.style.display = "block";

    return video;
  }

  // Other video links open externally.
  return el(
    "a",
    {
      href: videoUrl,
      target: "_blank",
      rel: "noopener noreferrer",
      className: "sermon-watch",
    },
    "▶ Watch Sermon"
  );
}

// ---------- Sermons ----------
async function loadSermons() {
  const list = document.getElementById("sermon-list");

  if (!list) return;

  list.classList.add("sermon-grid");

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
      const article = el("article", {
        className: "sermon-card",
      });

      const media = el("div", {
        className: "sermon-media",
      });

      const content = el("div", {
        className: "sermon-content",
      });

      // Video section
      if (sermon.videoUrl) {
        const videoElement = createSermonVideo(
          sermon.videoUrl,
          sermon.title
        );

        media.replaceChildren(videoElement);

        media.style.height = "auto";
        media.style.padding = "0";
      } else {
        media.append(
          el(
            "span",
            { className: "sermon-media-icon" },
            "▶"
          ),
          el(
            "span",
            { className: "sermon-media-label" },
            "CANAANLAND CHAPEL"
          )
        );
      }

      article.append(media);

      // Sermon information
      content.append(
        el(
          "h3",
          { className: "sermon-title" },
          sermon.title
        ),
        el(
          "p",
          { className: "sermon-preacher" },
          sermon.preacher || "Canaanland Chapel"
        )
      );

      if (sermon.description) {
        content.append(
          el(
            "p",
            { className: "sermon-description" },
            sermon.description
          )
        );
      }

      if (sermon.scripture) {
        content.append(
          el(
            "p",
            { className: "sermon-scripture" },
            sermon.scripture
          )
        );
      }

      if (sermon.preachedAt) {
        content.append(
          el(
            "p",
            { className: "sermon-date" },
            "📅 " + formatDate(sermon.preachedAt)
          )
        );
      }

      // Audio section
      if (sermon.audioUrl) {
        const audio = el("audio", {
          controls: true,
          preload: "metadata",
        });

        audio.src = sermon.audioUrl;
        audio.style.width = "100%";

        content.append(
          el(
            "p",
            { className: "sermon-scripture" },
            "🎵 Listen to this message"
          ),
          audio
        );
      }

      // No recording available
      if (!sermon.videoUrl && !sermon.audioUrl) {
        content.append(
          el(
            "span",
            { className: "sermon-unavailable" },
            "Recording not available yet"
          )
        );
      }

      article.append(content);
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
        el(
          "p",
          { className: "muted" },
          "No departments available yet."
        )
      );

      return;
    }

    departments.forEach((dept) => {
      const card = el("article", {
        className: "dept",
      });

      card.append(
        el("h3", {}, dept.name),
        el(
          "p",
          { className: "dept-description" },
          dept.description || ""
        )
      );

      if (dept.leaderName) {
        const leaders = el("details", {
          className: "dept-leaders",
        });

        leaders.append(
          el("summary", {}, "View Department Leaders"),
          el(
            "p",
            { className: "department-leaders" },
            dept.leaderName
          )
        );

        card.append(leaders);
      }

      card.append(
        el(
          "button",
          {
            type: "button",
            className: "btn btn-indigo",
            onclick: () => openJoin(dept),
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
// ---------- Membership Applications ----------

handleForm(joinForm, {
  path: "/membership-applications",

  build: (values) => ({
    fullName: values.fullName,
    email: values.email,
    phone: values.phone,
    departmentId: selectedDepartment?.id,
  }),

  onSuccess: (data, form) => {
    setStatus(
      form,
      data.message || "Your application was submitted successfully."
    );

    form.reset();
    selectedDepartment = null;
  },
});

// ---------- Prayer Requests ----------
const prayerForm = document.getElementById("prayer-form");

if (prayerForm) {
  prayerForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    clearErrors(prayerForm);

    const formData = new FormData(prayerForm);

    const payload = {
      name: formData.get("name")?.trim() || "",
      email: formData.get("email")?.trim() || "",
      request: formData.get("request")?.trim() || "",
    };

    if (!payload.request) {
      setStatus(prayerForm, "Please enter your prayer request.", true);
      return;
    }

    const submitButton = prayerForm.querySelector('button[type="submit"]');

    if (submitButton) submitButton.disabled = true;

    setStatus(prayerForm, "Sending your prayer request...");

    try {
      const result = await request("/prayer-requests", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setStatus(
        prayerForm,
        result.message || "Your prayer request has been received."
      );

      prayerForm.reset();
    } catch (error) {
      setStatus(
        prayerForm,
        error.message || "Unable to send your prayer request. Please try again.",
        true
      );
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}


// ---------- Suggestions ----------
const suggestionForm = document.getElementById("suggestion-form");

if (suggestionForm) {
  suggestionForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors(suggestionForm);

    const formData = new FormData(suggestionForm);

    const payload = {
      name: formData.get("name")?.trim() || "",
      category: formData.get("category") || "General",
      message: formData.get("message")?.trim() || "",
    };

    if (!payload.message) {
      setStatus(suggestionForm, "Please enter your suggestion.", true);
      return;
    }

    const submitButton = suggestionForm.querySelector(
      'button[type="submit"]'
    );

    if (submitButton) submitButton.disabled = true;

    setStatus(suggestionForm, "Sending your suggestion...");

    try {
      const result = await request("/suggestions", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setStatus(
        suggestionForm,
        result.message || "Thank you! Your suggestion has been received."
      );

      suggestionForm.reset();
    } catch (error) {
      setStatus(
        suggestionForm,
        error.message || "Unable to submit your suggestion. Please try again.",
        true
      );
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}


// ---------- Giving ----------
const giveForm = document.getElementById("give-form");

if (giveForm) {
  const amountInput = giveForm.elements.amount;
  const quickAmounts = giveForm.querySelectorAll(".amounts button");

  quickAmounts.forEach((button) =>
    button.addEventListener("click", () => {
      amountInput.value = button.dataset.amount;
      syncAmountButtons();
    })
  );

  amountInput.addEventListener("input", syncAmountButtons);

  function syncAmountButtons() {
    quickAmounts.forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.amount === amountInput.value)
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

// ---------- Copy Church Account Number ----------
const copyAccountButton = document.getElementById("copy-account-number");
const churchAccountNumber = document.getElementById("church-account-number");
const copyAccountStatus = document.getElementById("copy-account-status");

if (copyAccountButton && churchAccountNumber && copyAccountStatus) {
  copyAccountButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(
        churchAccountNumber.textContent.trim()
      );

      copyAccountStatus.textContent = "Account number copied successfully!";
    } catch (error) {
      copyAccountStatus.textContent =
        "Unable to copy. Please copy the account number manually.";
    }
  });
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
