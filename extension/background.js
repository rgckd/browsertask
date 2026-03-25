(function () {
  const INJECTED_FILES = [
    "utils/imageCrop.js",
    "composer.js",
    "overlay.js",
    "contentScript.js"
  ];
  const SCREENSHOT_FOLDER_NAME = "Quick Task Capture";
  const SCREENSHOT_FOLDER_STORAGE_KEY = "quickTaskCapture:driveFolderId";

  function isInjectableUrl(url) {
    if (!url) {
      return false;
    }

    const restrictedPrefixes = [
      "chrome://",
      "chrome-extension://",
      "devtools://",
      "edge://",
      "about:",
      "view-source:"
    ];

    return !restrictedPrefixes.some((prefix) => url.startsWith(prefix));
  }

  function getAuthToken(interactive) {
    return new Promise((resolve, reject) => {
      chrome.identity.getAuthToken({ interactive }, (token) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }

        if (!token) {
          reject(new Error("Google authentication did not return a token."));
          return;
        }

        resolve(token);
      });
    });
  }

  function removeCachedToken(token) {
    return new Promise((resolve) => {
      chrome.identity.removeCachedAuthToken({ token }, () => resolve());
    });
  }

  async function getStoredFolderId() {
    const result = await chrome.storage.local.get(SCREENSHOT_FOLDER_STORAGE_KEY);
    return result[SCREENSHOT_FOLDER_STORAGE_KEY] || null;
  }

  async function setStoredFolderId(folderId) {
    await chrome.storage.local.set({
      [SCREENSHOT_FOLDER_STORAGE_KEY]: folderId
    });
  }

  async function findScreenshotFolder(token) {
    const query = [
      `name='${SCREENSHOT_FOLDER_NAME.replace(/'/g, "\\'")}'`,
      "mimeType='application/vnd.google-apps.folder'",
      "trashed=false"
    ].join(" and ");
    const url = new URL("https://www.googleapis.com/drive/v3/files");

    url.searchParams.set("q", query);
    url.searchParams.set("fields", "files(id,name)");
    url.searchParams.set("pageSize", "1");
    url.searchParams.set("spaces", "drive");

    const response = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) {
      throw new Error(`Drive folder lookup failed with status ${response.status}.`);
    }

    const payload = await response.json();
    return payload.files && payload.files.length ? payload.files[0].id : null;
  }

  async function createScreenshotFolder(token) {
    const response = await fetch("https://www.googleapis.com/drive/v3/files", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: SCREENSHOT_FOLDER_NAME,
        mimeType: "application/vnd.google-apps.folder"
      })
    });

    if (!response.ok) {
      throw new Error(`Drive folder creation failed with status ${response.status}.`);
    }

    const folder = await response.json();
    await setStoredFolderId(folder.id);
    return folder.id;
  }

  async function getOrCreateScreenshotFolder(token) {
    const cachedFolderId = await getStoredFolderId();

    if (cachedFolderId) {
      return cachedFolderId;
    }

    const existingFolderId = await findScreenshotFolder(token);

    if (existingFolderId) {
      await setStoredFolderId(existingFolderId);
      return existingFolderId;
    }

    return createScreenshotFolder(token);
  }

  function sanitizeFilePart(value) {
    return String(value || "screenshot")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "screenshot";
  }

  function formatTimestamp(date) {
    const pad = (number) => String(number).padStart(2, "0");

    return [
      date.getFullYear(),
      pad(date.getMonth() + 1),
      pad(date.getDate())
    ].join("") +
      "-" +
      [pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds())].join("");
  }

  function buildScreenshotFilename(taskTitle) {
    const titlePart = sanitizeFilePart(taskTitle);
    const timestamp = formatTimestamp(new Date());
    return `${titlePart}-${timestamp}.png`;
  }

  async function uploadImage(token, dataUrl, taskTitle) {
    const blob = await (await fetch(dataUrl)).blob();
    const folderId = await getOrCreateScreenshotFolder(token);
    const metadata = {
      name: buildScreenshotFilename(taskTitle),
      parents: [folderId]
    };
    const boundary = `quick-task-capture-${Date.now()}`;
    const body = new Blob(
      [
        `--${boundary}\r\n`,
        "Content-Type: application/json; charset=UTF-8\r\n\r\n",
        JSON.stringify(metadata),
        `\r\n--${boundary}\r\n`,
        "Content-Type: image/png\r\n\r\n",
        blob,
        `\r\n--${boundary}--`
      ],
      {
        type: `multipart/related; boundary=${boundary}`
      }
    );
    const response = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": `multipart/related; boundary=${boundary}`
        },
        body
      }
    );

    if (!response.ok) {
      throw new Error(`Drive upload failed with status ${response.status}.`);
    }

    const file = await response.json();
    return `https://drive.google.com/file/d/${file.id}`;
  }

  async function createTask(task) {
    let token;

    try {
      token = await getAuthToken(false);
    } catch (error) {
      token = await getAuthToken(true);
    }

    return createTaskWithRetry(token, task, true);
  }

  async function openScreenshotFolder() {
    let token;

    try {
      token = await getAuthToken(false);
    } catch (error) {
      token = await getAuthToken(true);
    }

    const folderId = await getOrCreateScreenshotFolder(token);
    await chrome.tabs.create({
      url: `https://drive.google.com/drive/folders/${folderId}`
    });

    return {
      folderId,
      name: SCREENSHOT_FOLDER_NAME
    };
  }

  async function getPopupState() {
    const folderId = await getStoredFolderId();

    return {
      folderName: SCREENSHOT_FOLDER_NAME,
      folderId
    };
  }

  async function createTaskWithRetry(token, task, allowRetry) {
    let notes = "";

    if (task.image) {
      try {
        const link = await uploadImage(token, task.image, task.title);
        notes = `Screenshot: ${link}`;
      } catch (error) {
        console.warn("Drive upload failed; creating task without image", error);
      }
    }

    if (task.reminder) {
      notes = notes
        ? `${notes}\nReminder: ${new Date(task.reminder).toLocaleString()}`
        : `Reminder: ${new Date(task.reminder).toLocaleString()}`;
    }

    const payload = {
      title: task.title,
      ...(notes ? { notes } : {}),
      ...(task.due ? { due: new Date(task.due).toISOString() } : {})
    };

    const response = await fetch("https://tasks.googleapis.com/tasks/v1/lists/@default/tasks", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (response.status === 401 && allowRetry) {
      await removeCachedToken(token);
      const refreshedToken = await getAuthToken(true);
      return createTaskWithRetry(refreshedToken, task, false);
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Google Tasks request failed with status ${response.status}: ${errorText}`);
    }

    return response.json();
  }

  async function startCaptureOnActiveTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.id) {
      throw new Error("No active tab found.");
    }

    if (!isInjectableUrl(tab.url)) {
      throw new Error(
        "Capture works only on normal web pages, not browser internal pages like chrome://."
      );
    }

    await chrome.scripting.insertCSS({
      target: { tabId: tab.id },
      files: ["styles.css"]
    });

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: INJECTED_FILES
    });

    return { tabId: tab.id };
  }

  chrome.commands.onCommand.addListener(async (command) => {
    if (command !== "capture-task") {
      return;
    }

    try {
      await startCaptureOnActiveTab();
    } catch (error) {
      console.error("Quick Task Capture injection failed", error);
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "CAPTURE_SCREEN") {
      chrome.tabs.captureVisibleTab(
        sender.tab?.windowId,
        { format: "png" },
        (dataUrl) => {
          if (chrome.runtime.lastError) {
            sendResponse({
              ok: false,
              error: chrome.runtime.lastError.message
            });
            return;
          }

          sendResponse({ ok: true, dataUrl });
        }
      );

      return true;
    }

    if (message.type === "CREATE_TASK") {
      createTask(message.payload)
        .then((result) => sendResponse({ ok: true, result }))
        .catch((error) => {
          sendResponse({
            ok: false,
            error: error.message || "Task creation failed."
          });
        });

      return true;
    }

    if (message.type === "OPEN_SCREENSHOT_FOLDER") {
      openScreenshotFolder()
        .then((result) => sendResponse({ ok: true, result }))
        .catch((error) => {
          sendResponse({
            ok: false,
            error: error.message || "Unable to open screenshot folder."
          });
        });

      return true;
    }

    if (message.type === "GET_POPUP_STATE") {
      getPopupState()
        .then((result) => sendResponse({ ok: true, result }))
        .catch((error) => {
          sendResponse({
            ok: false,
            error: error.message || "Unable to load popup state."
          });
        });

      return true;
    }

    if (message.type === "START_CAPTURE") {
      startCaptureOnActiveTab()
        .then((result) => sendResponse({ ok: true, result }))
        .catch((error) => {
          sendResponse({
            ok: false,
            error: error.message || "Unable to start capture."
          });
        });

      return true;
    }

    return false;
  });
})();