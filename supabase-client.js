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

// A valid Auth session alone is not enough: the user must be a member of
// this kitchen. All actual write authorization is enforced by database RLS.
let editorLookup = null;
async function getKitchenEditorUser() {
  if (editorLookup) return editorLookup;
  editorLookup = (async () => {
    try {
      const { data, error } = await supabaseClient.auth.getUser();
      if (error || !data?.user) return null;
      if (IS_LOCAL_PREVIEW) return data.user;
      const { data: membership, error: membershipError } = await supabaseClient
        .from("kitchen_members").select("kitchen_id")
        .eq("user_id", data.user.id).eq("kitchen_id", KITCHEN_ID).maybeSingle();
      if (membershipError) { console.error("Unable to verify kitchen membership", membershipError); return null; }
      return membership ? data.user : null;
    } catch (error) {
      console.error("Unable to verify kitchen membership", error);
      return null;
    }
  })();
  try { return await editorLookup; }
  finally { editorLookup = null; }
}

document.addEventListener("DOMContentLoaded", () => {
  if (!IS_LOCAL_PREVIEW) return;
  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.hidden = true;
    loginForm.style.display = "none";
    document.getElementById("logoutBtn").style.display = "none";
    document.getElementById("authStatus").textContent = "Local preview mode — no login or password is needed.";
  }
});
