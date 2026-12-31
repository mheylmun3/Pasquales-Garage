// Use the same friendly category names on all recipe drawers.
function recipeCategoryLabel(category) {
  const labels = {
    breakfast: "Breakfast",
    soups: "Soups",
    "crockpot-meals": "Crockpot Meals",
    stove: "Stove Meals",
    "side-dishes": "Side Dishes",
    "sweet-treats": "Desserts",
    desserts: "Desserts"
  };
  const key = String(category || "").trim().toLowerCase();
  return Object.hasOwn(labels, key) ? labels[key] : key.replace(/[-_]+/g, " ") || "Uncategorized";
}

function appendRecipeCategory(parent, recipe) {
  const label = document.createElement("p");
  label.className = "recipe-card-category";
  label.textContent = recipeCategoryLabel(recipe.category);
  parent.append(label);
}
