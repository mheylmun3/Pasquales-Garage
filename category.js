const params = new URLSearchParams(window.location.search);
const requestedCategory = params.get("type") || window.defaultRecipeCategory;
const category = requestedCategory === "desserts" ? "sweet-treats" : requestedCategory;
const title = document.getElementById("categoryTitle");
const desc = document.getElementById("categoryDescription");
const recipeGrid = document.getElementById("recipeGrid");
const descriptions = {
  "sweet-treats": ["Desserts", "Desserts and sweet snacks."],
  "breakfast": ["Breakfast", "Start the day with something good."],
  "soups": ["Soups", "Comforting bowls of homemade goodness."],
  "crockpot-meals": ["Crockpot Meals", "Slow-cooked meals for any day."],
  "stove": ["Stove Meals", "Satisfying dishes made on the stove."],
  "side-dishes": ["Side Dishes", "Perfect pairings to complete a meal."]
};
async function loadCategoryPage() {
  if (!descriptions[category]) { title.textContent = "Category not found"; return; }
  [title.textContent, desc.textContent] = descriptions[category];
  try {
    const recipes = (await fetchAllRecipesFromSupabase()).filter(r => r.category === category);
    recipeGrid.replaceChildren();
    if (!recipes.length) { recipeGrid.textContent = "No recipes in this category yet."; return; }
    for (const recipe of recipes) {
      const card = document.createElement("a"); card.className = "recipe-card";
      card.href = "recipe.html?slug=" + encodeURIComponent(recipe.slug);
      const h = document.createElement("h4"); h.textContent = recipe.name;
      const labels = document.createElement("div"); labels.className = "drawer-card-labels";
      labels.append(h); appendRecipeCategory(labels, recipe); card.append(labels);
      appendRecipeOrigin(card,recipe);
      card.addEventListener("click", () => {
        const key = KITCHEN_ID + ":clicks-" + recipe.slug;
        localStorage.setItem(key, String((parseInt(localStorage.getItem(key),10)||0)+1));
      });
      const drawer = document.createElement("div");
      drawer.className = "recipe-drawer";
      drawer.append(card);
      recipeGrid.append(drawer);
    }
  } catch (e) { recipeGrid.textContent = e.message || "Failed to load recipes."; }
}
loadCategoryPage();
