(function () {
  const captureButton = document.getElementById("capture-now");
  const shortcutButton = document.getElementById("change-shortcut");
  const folderButton = document.getElementById("open-folder");
  const shortcutValue = document.getElementById("shortcut-value");
  const folderValue = document.getElementById("folder-value");
  const status = document.getElementById("status");

  function setStatus(message, isError) {
    status.textContent = message || "";
    status.dataset.error = isError ? "true" : "false";
  }

  function setButtonsDisabled(disabled) {
    captureButton.disabled = disabled;
    shortcutButton.disabled = disabled;
    folderButton.disabled = disabled;
  }

  async function loadShortcut() {
    const commands = await chrome.commands.getAll();
    const captureCommand = commands.find((command) => command.name === "capture-task");

    shortcutValue.textContent = captureCommand && captureCommand.shortcut
      ? captureCommand.shortcut
      : "Not set";
  }

  async function loadPopupState() {
    const response = await chrome.runtime.sendMessage({ type: "GET_POPUP_STATE" });

    if (response && response.ok && response.result) {
      folderValue.textContent = response.result.folderName || "Quick Task Capture";
      return;
    }

    folderValue.textContent = "Quick Task Capture";
  }

  captureButton.addEventListener("click", async () => {
    setButtonsDisabled(true);
    setStatus("Starting capture...", false);

    try {
      const response = await chrome.runtime.sendMessage({ type: "START_CAPTURE" });

      if (!response || !response.ok) {
        throw new Error(response?.error || "Unable to start capture.");
      }

      window.close();
    } catch (error) {
      setStatus(error.message || "Unable to start capture.", true);
      setButtonsDisabled(false);
    }
  });

  shortcutButton.addEventListener("click", async () => {
    setButtonsDisabled(true);
    setStatus("Opening Chrome shortcut settings...", false);

    await chrome.tabs.create({
      url: "chrome://extensions/shortcuts"
    });

    window.close();
  });

  folderButton.addEventListener("click", async () => {
    setButtonsDisabled(true);
    setStatus("Opening screenshot folder...", false);

    try {
      const response = await chrome.runtime.sendMessage({
        type: "OPEN_SCREENSHOT_FOLDER"
      });

      if (!response || !response.ok) {
        throw new Error(response?.error || "Unable to open screenshot folder.");
      }

      window.close();
    } catch (error) {
      setStatus(error.message || "Unable to open screenshot folder.", true);
      setButtonsDisabled(false);
    }
  });

  Promise.allSettled([loadShortcut(), loadPopupState()]).then((results) => {
    const failed = results.find((result) => result.status === "rejected");

    if (failed) {
      setStatus(failed.reason?.message || "Some popup details could not be loaded.", true);
    }
  });
})();