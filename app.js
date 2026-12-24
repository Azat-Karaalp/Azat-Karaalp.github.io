"use strict";

const STORAGE_KEY = "timeCapsuleData";
const MAX_LENGTH = 2000;
const HTML_ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
};

const form = document.getElementById("capsuleForm");
const titleInput = document.getElementById("capsuleTitle");
const senderInput = document.getElementById("senderName");
const recipientInput = document.getElementById("recipient");
const dateInput = document.getElementById("openingDate");
const messageInput = document.getElementById("message");
const charCount = document.getElementById("charCount");

const capsuleList = document.getElementById("capsuleList");
const capsuleCount = document.getElementById("capsuleCount");
const filterButtons = document.querySelectorAll(".filter-btn");
const emptyState = document.getElementById("emptyState");
const emptyTitle = document.getElementById("emptyTitle");
const emptyText = document.getElementById("emptyText");
const emptyCta = document.getElementById("emptyCta");

const dialog = document.getElementById("capsuleDialog");
const dialogTitle = document.getElementById("dialogTitle");
const dialogMeta = document.getElementById("dialogMeta");
const dialogMessage = document.getElementById("dialogMessage");
const closeDialogBtn = document.getElementById("closeDialog");
const dialogDoneBtn = document.getElementById("dialogDone");

const menuToggle = document.getElementById("menuToggle");
const navMenu = document.getElementById("navMenu");
const toast = document.getElementById("toast");

let capsules = loadCapsules();
let activeFilter = "all";
let toastTimer;
const deleteTimers = new Map();

function getTodayString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseLocalDate(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;

  const date = new Date(y, m - 1, d);
  const valid =
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d;

  return valid ? date : null;
}

function formatDate(dateStr) {
  const date = parseLocalDate(dateStr);
  if (!date) return "Geçersiz tarih";
  return date.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function isUnlocked(capsule) {
  const target = parseLocalDate(capsule.openingDate);
  return target ? Date.now() >= target.getTime() : false;
}

function formatCountdown(dateStr) {
  const target = parseLocalDate(dateStr);
  if (!target) return "Tarih geçersiz";

  const diff = target.getTime() - Date.now();
  if (diff <= 0) return "Açılmaya hazır";

  const totalMinutes = Math.ceil(diff / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days} gün ${hours} sa kaldı`;
  if (hours > 0) return `${hours} sa ${minutes} dk kaldı`;
  return `${minutes} dk kaldı`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

function loadCapsules() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) => item && item.title && item.message && item.openingDate
    );
  } catch {
    return [];
  }
}

function saveCapsules() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(capsules));
    return true;
  } catch {
    showToast("Tarayıcı depolama alanına kaydedilemedi.");
    return false;
  }
}

function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function getVisibleCapsules() {
  const sorted = [...capsules].sort((a, b) => {
    const timeA = parseLocalDate(a.openingDate)?.getTime() ?? 0;
    const timeB = parseLocalDate(b.openingDate)?.getTime() ?? 0;
    return timeA - timeB;
  });

  if (activeFilter === "locked") return sorted.filter((c) => !isUnlocked(c));
  if (activeFilter === "ready") return sorted.filter((c) => isUnlocked(c));
  return sorted;
}

function renderEmptyState(visibleCount) {
  if (visibleCount > 0) {
    emptyState.hidden = true;
    return;
  }

  emptyState.hidden = false;

  if (capsules.length === 0) {
    emptyTitle.textContent = "Henüz kapsül yok.";
    emptyText.textContent = "İlk notunu oluşturduğunda burada listelenecek.";
    emptyCta.hidden = false;
  } else {
    emptyTitle.textContent = "Bu filtrede kapsül yok.";
    emptyText.textContent = "Diğer sekmeden kayıtlı kapsüllerini görebilirsin.";
    emptyCta.hidden = true;
  }
}

function renderCapsules() {
  const visible = getVisibleCapsules();
  capsuleCount.textContent = capsules.length;
  capsuleList.innerHTML = "";
  renderEmptyState(visible.length);

  if (visible.length === 0) return;

  const fragment = document.createDocumentFragment();

  for (const capsule of visible) {
    const ready = isUnlocked(capsule);
    const id = escapeHtml(capsule.id);
    const card = document.createElement("article");
    card.className = "capsule-card";
    card.dataset.id = capsule.id;

    card.innerHTML = `
      <div class="card-top">
        <span class="badge ${ready ? "badge-ready" : "badge-locked"}">
          ${ready ? "Açılabilir" : "Kilitli"}
        </span>
        <button type="button" class="card-delete" data-action="delete" data-id="${id}">
          Sil
        </button>
      </div>

      <h3>${escapeHtml(capsule.title)}</h3>
      <p class="card-recipient">
        ${capsule.recipient ? `Alıcı: ${escapeHtml(capsule.recipient)}` : "Kişisel not"}
      </p>

      <div class="card-meta">
        <div class="card-meta-row">
          <span>Açılma tarihi</span>
          <span class="mono">${escapeHtml(formatDate(capsule.openingDate))}</span>
        </div>
        <div class="card-meta-row">
          <span>Durum</span>
          <span class="card-countdown mono ${ready ? "ready" : ""}">
            ${escapeHtml(formatCountdown(capsule.openingDate))}
          </span>
        </div>
      </div>

      <button
        type="button"
        class="card-open"
        data-action="open"
        data-id="${id}"
        ${ready ? "" : "disabled"}
      >
        ${ready ? "Mesajı oku" : "Henüz açılamaz"}
      </button>
    `;

    fragment.appendChild(card);
  }

  capsuleList.appendChild(fragment);
}

// Kilit durumu değişirse filtreyle çelişmemesi için listeyi yeniden çiz
function syncCountdowns() {
  const byId = new Map(capsules.map((c) => [String(c.id), c]));
  let statusChanged = false;

  capsuleList.querySelectorAll(".capsule-card").forEach((card) => {
    const capsule = byId.get(card.dataset.id);
    if (!capsule) return;

    const ready = isUnlocked(capsule);
    const openBtn = card.querySelector(".card-open");
    const wasReady = !openBtn.disabled;

    if (ready !== wasReady) {
      statusChanged = true;
      return;
    }

    const countdownEl = card.querySelector(".card-countdown");
    countdownEl.textContent = formatCountdown(capsule.openingDate);
  });

  if (statusChanged) renderCapsules();
}

function setFilter(nextFilter) {
  activeFilter = nextFilter;
  filterButtons.forEach((btn) => {
    const isActive = btn.dataset.filter === nextFilter;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });
  renderCapsules();
}

function handleDeleteClick(id, button) {
  if (button.dataset.confirm === "true") {
    clearTimeout(deleteTimers.get(id));
    deleteTimers.delete(id);

    const prev = capsules;
    capsules = capsules.filter((c) => String(c.id) !== id);

    if (saveCapsules()) {
      renderCapsules();
      showToast("Kapsül silindi.");
    } else {
      capsules = prev;
    }
    return;
  }

  button.dataset.confirm = "true";
  button.classList.add("confirming");
  button.textContent = "Emin misin?";

  const timer = setTimeout(() => {
    delete button.dataset.confirm;
    button.classList.remove("confirming");
    button.textContent = "Sil";
    deleteTimers.delete(id);
  }, 3000);

  deleteTimers.set(id, timer);
}

function openCapsule(id) {
  const capsule = capsules.find((c) => String(c.id) === id);
  if (!capsule) return;

  if (!isUnlocked(capsule)) {
    showToast("Bu kapsülün açılma tarihi henüz gelmedi.");
    return;
  }

  const sender = capsule.sender || "Bilinmiyor";
  const recipientText = capsule.recipient ? ` → ${capsule.recipient}` : "";

  dialogTitle.textContent = capsule.title;
  dialogMeta.textContent = `${sender}${recipientText} · ${formatDate(capsule.openingDate)}`;
  dialogMessage.textContent = capsule.message;

  dialog.showModal();
}

function createId() {
  return typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const title = titleInput.value.trim();
  const sender = senderInput.value.trim();
  const recipient = recipientInput.value.trim();
  const message = messageInput.value.trim();
  const openingDate = dateInput.value;

  if (!title || !sender || !message || !openingDate) {
    showToast("Lütfen zorunlu alanları doldur.");
    return;
  }

  if (message.length > MAX_LENGTH) {
    showToast(`Mesaj en fazla ${MAX_LENGTH} karakter olabilir.`);
    return;
  }

  const target = parseLocalDate(openingDate);
  const today = parseLocalDate(getTodayString());

  if (!target || target < today) {
    showToast("Geçmiş bir tarih seçemezsin.");
    return;
  }

  capsules.push({
    id: createId(),
    title,
    sender,
    recipient,
    message,
    openingDate,
    createdAt: getTodayString()
  });

  if (!saveCapsules()) {
    capsules.pop();
    return;
  }

  form.reset();
  charCount.textContent = `0 / ${MAX_LENGTH}`;
  dateInput.min = getTodayString();
  setFilter("all");
  showToast("Kapsül kaydedildi.");

  document.getElementById("kapsullerim").scrollIntoView({ behavior: "smooth" });
});

messageInput.addEventListener("input", () => {
  charCount.textContent = `${messageInput.value.length} / ${MAX_LENGTH}`;
});

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => setFilter(btn.dataset.filter));
});

capsuleList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const { action, id } = button.dataset;
  if (action === "open") openCapsule(id);
  if (action === "delete") handleDeleteClick(id, button);
});

closeDialogBtn.addEventListener("click", () => dialog.close());
dialogDoneBtn.addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

menuToggle.addEventListener("click", () => {
  const isOpen = navMenu.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

navMenu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    navMenu.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

dateInput.min = getTodayString();
renderCapsules();
setInterval(syncCountdowns, 15000);