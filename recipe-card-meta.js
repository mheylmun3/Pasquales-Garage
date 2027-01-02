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

// A shared drawer layout for both the full catalog and Shop Favorites.
// Reserve the same space whether a recipe has an uploaded photo or not.
function buildRecipeDrawer(recipe, onClick, { featured = false } = {}) {
  const card = document.createElement("a");
  card.className = "recipe-card drawer-photo-card" + (featured ? " featured-recipe-card" : "");
  card.href = `recipe.html?slug=${encodeURIComponent(recipe.slug)}`;
  card.addEventListener("click", onClick);

  const photo = document.createElement("div");
  photo.className = "drawer-photo-bay";
  photo.setAttribute("aria-hidden", "true");
  if (typeof recipe.image === "string" && recipe.image.trim()) {
    const image = document.createElement("img");
    image.className = "drawer-recipe-image";
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => {
      image.remove();
      photo.classList.remove("has-recipe-image");
    }, { once: true });
    image.addEventListener("load", () => photo.classList.add("has-recipe-image"), { once: true });
    photo.append(image);
    image.src = recipe.image;
  }
  const labels = document.createElement("div");
  labels.className = "drawer-card-labels";
  const title = document.createElement("h4");
  title.textContent = recipe.name;
  labels.append(title);
  appendRecipeCategory(labels, recipe);
  const origin = document.createElement("div");
  origin.className = "drawer-origin-slot";
  appendRecipeOrigin(origin, recipe);
  card.append(photo, labels, origin);
  const drawer = document.createElement("div");
  drawer.className = "recipe-drawer";
  drawer.append(card);
  return drawer;
}
