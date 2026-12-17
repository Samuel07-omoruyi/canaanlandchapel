// Same-origin API (served by the ASP.NET project). Change to e.g. "https://localhost:5001/api" if hosting separately.
const API = "/api";

// ---------- Helpers ----------
async function request(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const err = new Error(data?.message || data?.title || "Something went wrong. Please try again.");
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

const formatDate = (iso) =>
  new Date(iso.endsWith("Z") ? iso : iso + "Z").toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" });

const naira = (n) => "₦" + Number(n).toLocaleString("en-NG");

function setStatus(form, text, isError = false) {
  const status = form.querySelector(".status");
  status.textContent = text;
  status.classList.toggle("error", isError);
}

function clearErrors(form) {
  form.querySelectorAll(".field-error").forEach((n) => n.remove());
  form.querySelectorAll("[aria-invalid]").forEach((n) => n.removeAttribute("aria-invalid"));
}

function showFieldErrors(form, fieldErrors) {
  for (const [field, messages] of Object.entries(fieldErrors)) {
    const input = form.elements[field.charAt(0).toLowerCase() + field.slice(1)];
    if (!input) continue;
    input.setAttribute("aria-invalid", "true");
    input.insertAdjacentElement("afterend", el("span", { className: "field-error" }, messages[0]));
  }
}

// Wires a form to an endpoint. `build` turns form data into the request body; `onSuccess` handles the reply.
function handleForm(form, { path, build, onSuccess }) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors(form);
    setStatus(form, "Sending…");
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      const data = await request(typeof path === "function" ? path() : path, {
        method: "POST",
        body: JSON.stringify(build(Object.fromEntries(new FormData(form)))),
      });
      setStatus(form, "");
      onSuccess(data, form);
    } catch (err) {
      if (err.fieldErrors) showFieldErrors(form, err.fieldErrors);
      setStatus(form, err.fieldErrors ? "Please fix the highlighted fields." : err.message, true);
    } finally {
      button.disabled = false;
    }
  });
}

// ---------- Announcements ----------
async function loadAnnouncements() {
  const list = document.getElementById("announcement-list");
  const latest = document.getElementById("latest-news");
  try {
    const items = await request("/announcements");
    list.replaceChildren();
    if (!items.length) {
      list.append(el("p", { className: "muted" }, "No announcements right now. Check back soon."));
      return;
    }
    items.forEach((a) => {
      list.append(
        el("article", { className: "announcement" },
          el("h3", {}, a.title),
          el("p", { className: "meta" }, `${a.category}, ${formatDate(a.postedAt)}`),
          el("p", {}, a.body))
      );
    });
    latest.replaceChildren(el("strong", {}, items[0].title), el("span", { className: "muted" }, items[0].body));
  } catch {
    list.replaceChildren(el("p", { className: "status error" }, "We could not load announcements. Please refresh the page."));
  }
}

// ---------- Departments ----------
const joinDialog = document.getElementById("join-dialog");
const joinForm = document.getElementById("join-form");
let selectedDepartment = null;

async function loadDepartments() {
  const grid = document.getElementById("department-list");
  try {
    const depts = await request("/departments");
    grid.replaceChildren();
    depts.forEach((d) => {
      const btn = el("button", { className: "btn btn-indigo", type: "button" }, "Join this department");
      btn.addEventListener("click", () => openJoin(d));
      grid.append(
        el("article", { className: "dept" },
          el("h3", {}, d.name),
          el("p", {}, d.description),
          el("p", { className: "time" }, d.meetingTime),
          btn)
      );
    });
  } catch {
    grid.replaceChildren(el("p", { className: "status error" }, "We could not load departments. Please refresh the page."));
  }
}

function openJoin(dept) {
  selectedDepartment = dept;
  document.getElementById("join-title").textContent = `Join ${dept.name}`;
  joinForm.reset();
  clearErrors(joinForm);
  setStatus(joinForm, "");
  joinDialog.showModal();
}

document.getElementById("join-cancel").addEventListener("click", () => joinDialog.close());

handleForm(joinForm, {
  path: () => `/departments/${selectedDepartment.id}/join`,
  build: (d) => d,
  onSuccess: (data, form) => {
    setStatus(form, data.message);
    setTimeout(() => joinDialog.close(), 2500);
  },
});

// ---------- Prayer & suggestions ----------
handleForm(document.getElementById("prayer-form"), {
  path: "/prayer-requests",
  build: (d) => d,
  onSuccess: (data, form) => { form.reset(); setStatus(form, data.message); },
});

handleForm(document.getElementById("suggestion-form"), {
  path: "/suggestions",
  build: (d) => d,
  onSuccess: (data, form) => { form.reset(); setStatus(form, data.message); },
});

// ---------- Giving ----------
const giveForm = document.getElementById("give-form");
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
  quickAmounts.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.amount === amountInput.value)));
}

function renderBank(info, reference) {
  const box = document.getElementById("bank-info");
  box.hidden = false;
  box.replaceChildren(
    el("h3", {}, reference ? "Complete your gift by bank transfer" : "Bank transfer details"),
    el("p", {}, `${info.bankName}`),
    el("p", {}, `${info.accountName}, ${info.accountNumber}`),
    ...(reference ? [el("p", {}, `Use this reference: `, el("strong", {}, reference))] : [])
  );
}

handleForm(giveForm, {
  path: "/donations",
  build: (d) => ({ ...d, amount: Number(d.amount) }),
  onSuccess: (data, form) => {
    renderBank(data, data.reference);
    form.reset();
    syncAmountButtons();
    setStatus(form, data.message);
  },
});

async function loadGivingInfo() {
  try { renderBank(await request("/giving-info")); } catch { /* optional */ }
}

// ---------- Init ----------
document.getElementById("year").textContent = new Date().getFullYear();
loadAnnouncements();
loadDepartments();
loadGivingInfo();