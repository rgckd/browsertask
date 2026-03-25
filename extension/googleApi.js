(function () {
  const namespace = (window.QuickTaskCapture = window.QuickTaskCapture || {});

  namespace.getAuthToken = async function getAuthToken(options) {
    const interactive = Boolean(options && options.interactive);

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
  };

  namespace.removeCachedToken = function removeCachedToken(token) {
    return new Promise((resolve) => {
      chrome.identity.removeCachedAuthToken({ token }, () => resolve());
    });
  };

  namespace.uploadImage = async function uploadImage(token, dataUrl) {
    const blob = await (await fetch(dataUrl)).blob();
    const response = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=media&fields=id",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "image/png"
        },
        body: blob
      }
    );

    if (!response.ok) {
      throw new Error(`Drive upload failed with status ${response.status}.`);
    }

    const file = await response.json();
    return `https://drive.google.com/file/d/${file.id}/view`;
  };

  namespace.createTask = async function createTask(task) {
    let token;

    try {
      token = await namespace.getAuthToken({ interactive: false });
    } catch (error) {
      token = await namespace.getAuthToken({ interactive: true });
    }

    return createTaskWithRetry(token, task, true);
  };

  async function createTaskWithRetry(token, task, allowRetry) {
    let notes = "";

    if (task.image) {
      try {
        const link = await namespace.uploadImage(token, task.image);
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
      await namespace.removeCachedToken(token);
      const refreshedToken = await namespace.getAuthToken({ interactive: true });
      return createTaskWithRetry(refreshedToken, task, false);
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Google Tasks request failed with status ${response.status}: ${errorText}`);
    }

    return response.json();
  }
})();