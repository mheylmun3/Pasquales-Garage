// Shared backend; the local preview never connects to Supabase.
const supabaseClient = IS_LOCAL_PREVIEW
  ? createLocalPreviewClient()
  : supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function recipeVisibleQuery(query) {
  return query.or("kitchen_id.eq." + KITCHEN_ID + ",is_shared.eq.true");
}
function recipeOriginLabel(recipe) {
  return recipe.kitchenId !== KITCHEN_ID
    ? "Shared by " + OTHER_KITCHEN_NAME
    : recipe.isShared ? "Shared with " + OTHER_KITCHEN_NAME : "";
}
function appendRecipeOrigin(parent, recipe) {
  const label = recipeOriginLabel(recipe);
  if (!label) return;
  const mark = document.createElement("span");
  mark.className = "recipe-origin";
  mark.textContent = label;
  parent.append(mark);
}

document.addEventListener("DOMContentLoaded", async () => {
  if (IS_LOCAL_PREVIEW) {
    // Keep the demo isolated without displaying a sitewide preview banner.
    const loginForm = document.getElementById("loginForm");
    if (loginForm) {
      loginForm.hidden = true;
      loginForm.style.display = "none";
      document.getElementById("logoutBtn").style.display = "none";
      document.getElementById("authStatus").textContent = "Local preview mode — no login or password is needed.";
    }
  } else if (!document.getElementById("loginForm")) {
    const { data } = await supabaseClient.auth.getUser();
    if (!data?.user) {
      const banner = document.createElement("div");
      banner.className = "preview-banner";
      const a = document.createElement("a"); a.href = "login.html"; a.textContent = "Sign in";
      banner.append(a, " to see your kitchen’s recipes and shared recipes.");
      document.querySelector("header")?.after(banner);
    }
  }
});
