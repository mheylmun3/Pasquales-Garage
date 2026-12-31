/* A close icon for each dialog, delegating to its existing cancel/OK handler
   so the original callbacks and confirmation behavior remain intact. */
(() => {
  const dismissButtons = {
    authRequiredModal: "closeAuthRequiredBtn",
    authMessageModal: "authMessageOkBtn",
    ingredientMessageModal: "closeIngredientMessageBtn",
    archiveIngredientModal: "cancelArchiveIngredientBtn",
    groceryMessageModal: "closeGroceryMessageBtn",
    deleteRecipeModal: "cancelDeleteRecipeBtn"
  };

  function decorateClose(button) {
    button.type = "button";
    button.classList.add("modal-close-btn");
    button.setAttribute("aria-label", "Close dialog");
    button.title = "Close";
    const icon = document.createElement("img");
    icon.src = "images/crossed-wrenches.svg?v=15";
    icon.alt = "";
    icon.width = 34;
    icon.height = 34;
    button.replaceChildren(icon);
  }

  for (const overlay of document.querySelectorAll(".custom-modal-overlay")) {
    const panel = overlay.querySelector(".custom-modal");
    if (!panel) continue;
    const dismissId = dismissButtons[overlay.id];
    const existing = panel.querySelector(".modal-close-btn");
    let close = existing;
    if (!close && dismissId) {
      const dismiss = document.getElementById(dismissId);
      if (!dismiss) continue;
      close = document.createElement("button");
      close.addEventListener("click", () => dismiss.click());
      panel.prepend(close);
    }
    if (!close) continue;
    decorateClose(close);
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    const heading = panel.querySelector("h3");
    if (heading) {
      heading.id ||= overlay.id + "-heading";
      panel.setAttribute("aria-labelledby", heading.id);
    }
  }

  // Also close any open legacy panel with Escape, through its safe close
  // control, not through the destructive confirm action.
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
    const open = [...document.querySelectorAll(".custom-modal-overlay")]
      .filter(overlay => getComputedStyle(overlay).display !== "none").pop();
    if (!open) return;
    const close = open.querySelector(".modal-close-btn");
    if (close) { event.preventDefault(); close.click(); }
  });

  // Style actual validation/authentication errors without using the
  // browser's unthemeable alert box. Return a promise for redirects that
  // need to wait until the user acknowledges the message.
  window.showShopNotice = function(message, title = "Attention") {
    let dialog = document.getElementById("shopNotice");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "shopNotice";
      dialog.className = "custom-modal shop-notice";
      dialog.setAttribute("aria-labelledby", "shopNoticeTitle");
      dialog.setAttribute("aria-describedby", "shopNoticeText");

      const close = document.createElement("button");
      decorateClose(close);
      close.addEventListener("click", () => dialog.close());
      const heading = document.createElement("h3");
      heading.id = "shopNoticeTitle";
      const text = document.createElement("p");
      text.id = "shopNoticeText";
      const actions = document.createElement("div");
      actions.className = "custom-modal-actions";
      const okay = document.createElement("button");
      okay.type = "button";
      okay.textContent = "OK";
      okay.autofocus = true;
      okay.addEventListener("click", () => dialog.close());
      actions.append(okay);
      dialog.append(close, heading, text, actions);
      document.body.append(dialog);
    }
    dialog.querySelector("#shopNoticeTitle").textContent = title;
    dialog.querySelector("#shopNoticeText").textContent = String(message);
    return new Promise(resolve => {
      dialog.addEventListener("close", resolve, { once: true });
      if (!dialog.open) dialog.showModal();
    });
  };
})();
