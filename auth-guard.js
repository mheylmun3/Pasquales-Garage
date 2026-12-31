async function getCurrentUserSafe() {
  return getKitchenEditorUser();
}

async function requireApprovedUser() {
  const user = await getCurrentUserSafe();
  if (!user) {
    await showShopNotice("Sign in to this kitchen to make changes.");
    window.location.href = "login.html";
    return null;
  }
  return user;
}

async function toggleProtectedUI() {
  const user = await getCurrentUserSafe();
  document.querySelectorAll("[data-requires-auth='true']").forEach(el => {
    el.hidden = !user;
    el.style.display = user ? "" : "none";
  });
  document.querySelectorAll("[data-requires-guest='true']").forEach(el => {
    el.hidden = !!user;
  });
}

document.addEventListener("DOMContentLoaded", toggleProtectedUI);
// A back/forward cached edit screen must not keep showing old controls.
window.addEventListener("pageshow", event => {
  if (event.persisted) window.location.reload();
});
