const featuredContainer = document.querySelector(".recipe-card-container");

function trackRecipeClick(slug) {
  const key = `${KITCHEN_ID}:clicks-${slug}`;
  const count = localStorage.getItem(key);
  localStorage.setItem(key, count ? parseInt(count, 10) + 1 : 1);
}

function getRecipeClicks(slug) {
  return parseInt(localStorage.getItem(`${KITCHEN_ID}:clicks-${slug}`), 10) || 0;
}

function truncateText(text, maxLength = 110) {
  if (!text) return "";
  return text.length > maxLength ? `${text.slice(0, maxLength).trim()}...` : text;
}

function buildFeaturedCard(recipe) {
  const card = document.createElement("a");
  card.href = `recipe.html?slug=${encodeURIComponent(recipe.slug)}`;
  card.className = "recipe-card featured-recipe-card";

  card.addEventListener("click", () => {
    trackRecipeClick(recipe.slug);
  });

  if (recipe.image) {
    const wrap = document.createElement("div"); wrap.className = "featured-image-wrap";
    const img = document.createElement("img"); img.src = recipe.image; img.alt = recipe.name; img.className = "featured-recipe-image"; wrap.append(img); card.append(wrap);
  }
  const content = document.createElement("div"); content.className = "featured-card-content";
  const title = document.createElement("h4"); title.textContent = recipe.name; content.append(title);
  const desc = document.createElement("p"); desc.textContent = truncateText(recipe.instructions, 95) || "A recipe from the kitchen."; content.append(desc);
  appendRecipeOrigin(content, recipe);
  card.append(content);
  const drawer = document.createElement("div");
  drawer.className = "recipe-drawer";
  drawer.append(card);
  return drawer;
}

async function loadFeaturedRecipes() {
  if (!featuredContainer) return;

  try {
    let recipes = await fetchAllRecipesFromSupabase();

    recipes = recipes.map(recipe => ({
      ...recipe,
      clicks: getRecipeClicks(recipe.slug)
    }));

    const sorted = [...recipes]
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, 4);

    // fallback if no one has clicked anything yet
    const featuredRecipes =
      sorted.some(recipe => recipe.clicks > 0)
        ? sorted
        : recipes.slice(0, 4);

    featuredContainer.innerHTML = "";
    if (!featuredRecipes.length) { featuredContainer.innerHTML = '<p class="recipe-empty">No recipes yet. <a href="add-recipe.html">Add your first recipe.</a></p>'; return; }

    featuredRecipes.forEach(recipe => {
      const card = buildFeaturedCard(recipe);
      featuredContainer.appendChild(card);
    });
  } catch (error) {
    console.error("Error loading featured recipes:", error);
    featuredContainer.innerHTML = '<p class="recipe-empty">Sign in to view your recipes, or check your database connection.</p>';
  }
}

loadFeaturedRecipes();