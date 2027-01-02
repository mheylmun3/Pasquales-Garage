const featuredContainer = document.querySelector(".recipe-card-container");

function trackRecipeClick(slug) {
  const key = `${KITCHEN_ID}:clicks-${slug}`;
  const count = localStorage.getItem(key);
  localStorage.setItem(key, count ? parseInt(count, 10) + 1 : 1);
}

function getRecipeClicks(slug) {
  return parseInt(localStorage.getItem(`${KITCHEN_ID}:clicks-${slug}`), 10) || 0;
}

function buildFeaturedCard(recipe) {
  return buildRecipeDrawer(recipe, () => trackRecipeClick(recipe.slug), { featured: true });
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