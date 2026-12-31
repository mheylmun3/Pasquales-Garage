const recipeGrid = document.getElementById("recipeGrid");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const sharedFilterBtn = document.getElementById("sharedFilterBtn");

const categoryFilterButtons = document.querySelectorAll(
  ".all-recipes-category-buttons .category-filter-btn"
);

let allRecipes = [];
let selectedCategory = "";

function getRequestedCategory() {
  const query = new URLSearchParams(window.location.search);
  const requested = (query.get("category") || query.get("type") || "").trim().toLowerCase();
  return requested === "desserts" ? "sweet-treats" : requested;
}

function syncCategoryUrl(category) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete("type");
    if (category) url.searchParams.set("category", category);
    else url.searchParams.delete("category");
    window.history.replaceState(null, "", url);
  } catch (error) {
    // The filter itself still works from local file previews where history APIs may be restricted.
  }
}
let sharedOnly = false;

function recipeMatchesSharing(recipe) {
  return !sharedOnly || (recipe.isShared === true && recipe.kitchenId !== KITCHEN_ID);
}

function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function trackRecipeClick(slug) {
  const key = `${KITCHEN_ID}:clicks-${slug}`;
  const currentCount =
    parseInt(localStorage.getItem(key), 10) || 0;

  localStorage.setItem(
    key,
    String(currentCount + 1)
  );
}

function getRecipeClickCount(recipe) {
  return (
    parseInt(
      localStorage.getItem(`${KITCHEN_ID}:clicks-${recipe.slug}`),
      10
    ) || 0
  );
}

function recipeMatchesSearch(recipe, searchTerm) {
  if (!searchTerm) {
    return true;
  }

  const normalizedName = normalizeText(recipe.name);
  const normalizedCategory = normalizeText(
    recipe.category === "sweet-treats" ? "desserts sweet-treats" : recipe.category
  );

  return (
    normalizedName.includes(searchTerm) ||
    normalizedCategory.includes(searchTerm)
  );
}

function recipeMatchesCategory(recipe) {
  if (!selectedCategory) {
    return true;
  }

  return (
    normalizeText(recipe.category) ===
    normalizeText(selectedCategory)
  );
}

function sortRecipes(recipes, sortBy) {
  const sortedRecipes = [...recipes];

  if (sortBy === "popularity") {
    sortedRecipes.sort((a, b) => {
      const clickDifference =
        getRecipeClickCount(b) -
        getRecipeClickCount(a);

      if (clickDifference !== 0) {
        return clickDifference;
      }

      return a.name.localeCompare(b.name);
    });

    return sortedRecipes;
  }

  sortedRecipes.sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  return sortedRecipes;
}

function createRecipeCard(recipe) {
  const card = document.createElement("a");

  card.className = "recipe-card";
  card.href =
    `recipe.html?slug=${encodeURIComponent(recipe.slug)}`;

  const title = document.createElement("h4");
  title.textContent = recipe.name;

  const labels = document.createElement("div");
  labels.className = "drawer-card-labels";
  labels.append(title);
  appendRecipeCategory(labels, recipe);
  card.append(labels);
  appendRecipeOrigin(card, recipe);

  card.addEventListener("click", () => {
    trackRecipeClick(recipe.slug);
  });

  const drawer = document.createElement("div");
  drawer.className = "recipe-drawer";
  drawer.append(card);
  return drawer;
}

function displayRecipes() {
  if (!recipeGrid) {
    return;
  }

  const searchTerm = normalizeText(
    searchInput?.value
  );

  const sortBy =
    sortSelect?.value || "alphabetical";

  const filteredRecipes = allRecipes.filter(
    recipe =>
      recipeMatchesSearch(recipe, searchTerm) &&
      recipeMatchesCategory(recipe) &&
      recipeMatchesSharing(recipe)
  );

  const sortedRecipes = sortRecipes(
    filteredRecipes,
    sortBy
  );

  recipeGrid.innerHTML = "";

  if (!sortedRecipes.length) {
    const emptyMessage =
      document.createElement("p");

    emptyMessage.className =
      "recipe-grid-empty-message";

    emptyMessage.textContent =
      selectedCategory || searchTerm
        ? "No recipes match the selected filters."
         : sharedOnly
          ? "No recipes have been shared with you yet."
          : "No recipes found.";

    recipeGrid.appendChild(emptyMessage);
    return;
  }

  const fragment =
    document.createDocumentFragment();

  sortedRecipes.forEach(recipe => {
    fragment.appendChild(
      createRecipeCard(recipe)
    );
  });

  recipeGrid.appendChild(fragment);
}

function setSelectedCategory(selectedButton, { render = true, syncUrl = true } = {}) {
  selectedCategory =
    selectedButton.dataset.category || "";

  categoryFilterButtons.forEach(button => {
    const isActive =
      button === selectedButton;

    button.classList.toggle(
      "active",
      isActive
    );

    button.setAttribute(
      "aria-pressed",
      String(isActive)
    );
  });

  if (syncUrl) syncCategoryUrl(selectedCategory);
  if (render) displayRecipes();
}

async function loadRecipes() {
  if (!recipeGrid) {
    return;
  }

  try {
    allRecipes =
      await fetchAllRecipesFromSupabase();

    if (!Array.isArray(allRecipes)) {
      allRecipes = [];
    }

    displayRecipes();
  } catch (error) {
    console.error(
      "Error loading recipes from Supabase:",
      error
    );

    recipeGrid.innerHTML =
      "<p>Failed to load recipes.</p>";
  }
}

if (searchInput) {
  searchInput.addEventListener(
    "input",
    displayRecipes
  );
}

if (sharedFilterBtn) {
  sharedFilterBtn.addEventListener("click", () => {
    sharedOnly = !sharedOnly;
    sharedFilterBtn.setAttribute("aria-pressed", String(sharedOnly));
    sharedFilterBtn.classList.toggle("active", sharedOnly);
    displayRecipes();
  });
}

if (sortSelect) {
  sortSelect.addEventListener(
    "change",
    displayRecipes
  );
}

categoryFilterButtons.forEach(button => {
  button.addEventListener("click", () => {
    setSelectedCategory(button);
  });
});

const requestedCategory = getRequestedCategory();
const initialCategoryButton = Array.from(categoryFilterButtons).find(
  button => button.dataset.category === requestedCategory
) || Array.from(categoryFilterButtons).find(button => !button.dataset.category);
if (initialCategoryButton) {
  setSelectedCategory(initialCategoryButton, { render: false, syncUrl: false });
}
loadRecipes();