(function () {
  const namespace = (window.QuickTaskCapture = window.QuickTaskCapture || {});
  const COMPOSER_ID = "quick-task-capture-composer";
  const STORAGE_KEY = "quickTaskCapture:lastDraft";

  namespace.openComposer = async function openComposer(options) {
    const existingComposer = document.getElementById(COMPOSER_ID);

    if (existingComposer) {
      existingComposer.remove();
    }

    const { image = null, notice = "" } = options || {};
    const storedDraft = await readDraft();

    const container = document.createElement("div");
    container.id = COMPOSER_ID;
    container.className = "qtc-composer";
    container.innerHTML = [
      '<div class="qtc-composer__header">',
      '  <div class="qtc-composer__title">New Google Task</div>',
      '  <button type="button" class="qtc-close" aria-label="Close">×</button>',
      "</div>",
      notice ? `<div class="qtc-notice">${escapeHtml(notice)}</div>` : "",
      image ? '<img class="qtc-preview" alt="Screenshot preview" />' : "",
      '<label class="qtc-label" for="qtc-task-title">Task title <span class="qtc-label-meta qtc-label-meta--required" aria-hidden="true">*</span></label>',
      `<input id="qtc-task-title" class="qtc-input" placeholder="What needs to be done?" value="${escapeHtml(storedDraft.title || "")}" />`,
      '<label class="qtc-label" for="qtc-task-due">Due date</label>',
      `<input id="qtc-task-due" class="qtc-input" type="date" value="${escapeHtml(storedDraft.due || "")}" />`,
      '<label class="qtc-label" for="qtc-task-reminder">Reminder</label>',
      `<input id="qtc-task-reminder" class="qtc-input" type="datetime-local" value="${escapeHtml(storedDraft.reminder || "")}" />`,
      '<div class="qtc-actions">',
      '  <button type="button" class="qtc-button qtc-button--ghost" data-action="cancel">Cancel</button>',
      '  <button type="button" class="qtc-button" data-action="submit">Create task</button>',
      "</div>",
      '<div class="qtc-status" aria-live="polite"></div>'
    ].join("");

    document.documentElement.appendChild(container);

    const preview = container.querySelector(".qtc-preview");
    const titleInput = container.querySelector("#qtc-task-title");
    const dueInput = container.querySelector("#qtc-task-due");
    const reminderInput = container.querySelector("#qtc-task-reminder");
    const status = container.querySelector(".qtc-status");

    if (preview) {
      preview.src = image;
    }

    const closeComposer = () => {
      container.remove();
    };

    const setStatus = (message, isError) => {
      status.textContent = message || "";
      status.dataset.error = isError ? "true" : "false";
    };

    const persistDraft = async () => {
      await chrome.storage.local.set({
        [STORAGE_KEY]: {
          title: titleInput.value.trim(),
          due: dueInput.value,
          reminder: reminderInput.value
        }
      });
    };

    const clearDraft = async () => {
      await chrome.storage.local.remove(STORAGE_KEY);
    };

    const submit = async () => {
      const title = titleInput.value.trim();
      const due = dueInput.value;
      const reminder = reminderInput.value;

      if (!title) {
        setStatus("Task title is required.", true);
        titleInput.focus();
        return;
      }

      setStatus("Creating task...", false);
      await persistDraft();

      try {
        const response = await chrome.runtime.sendMessage({
          type: "CREATE_TASK",
          payload: { title, due, reminder, image }
        });

        if (!response || !response.ok) {
          throw new Error(response?.error || "Task creation failed.");
        }

        await clearDraft();
        closeComposer();
      } catch (error) {
        console.error("Quick Task Capture task creation failed", error);
        setStatus(error.message || "Task creation failed.", true);
      }
    };

    container.addEventListener("click", async (event) => {
      const actionTarget = event.target.closest("[data-action]");

      if (event.target.classList.contains("qtc-close")) {
        closeComposer();
        return;
      }

      if (!actionTarget) {
        return;
      }

      if (actionTarget.getAttribute("data-action") === "cancel") {
        closeComposer();
        return;
      }

      if (actionTarget.getAttribute("data-action") === "submit") {
        await submit();
      }
    });

    container.addEventListener("keydown", async (event) => {
      if (event.key === "Escape") {
        closeComposer();
        return;
      }

      if (event.key === "Enter" && !event.shiftKey) {
        const target = event.target;

        if (target.tagName === "INPUT") {
          event.preventDefault();
          await submit();
        }
      }
    });

    titleInput.focus();
  };

  async function readDraft() {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    return result[STORAGE_KEY] || {};
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
})();