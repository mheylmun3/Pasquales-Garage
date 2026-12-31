const recipeTitle = document.getElementById("recipeTitle");
const recipeServings = document.getElementById("recipeServings");
const recipeImageDisplay = document.getElementById("recipeImageDisplay");
const ingredientsList = document.getElementById("ingredientsList");
const instructionsText = document.getElementById("instructionsText");
const editRecipeLink = document.getElementById("editRecipeLink");

function getSlugFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("slug");
}

async function displayRecipe(recipe) {
  recipeTitle.textContent = recipe.name;
  editRecipeLink.href = `edit-recipe.html?slug=${encodeURIComponent(recipe.slug)}`;
  if (recipe.kitchenId !== KITCHEN_ID) {
    editRecipeLink.removeAttribute("data-requires-auth");
    editRecipeLink.hidden = true;
    editRecipeLink.style.display = "none";
  } else {
    const editor = await getKitchenEditorUser();
    editRecipeLink.hidden = !editor;
    editRecipeLink.style.display = editor ? "" : "none";
  }
  const label = recipeOriginLabel(recipe);
  if (label) { const origin = document.createElement("span"); origin.className = "recipe-origin"; origin.textContent = label; (recipeTitle.closest(".airbrush-page-heading") || recipeTitle).after(origin); }
  recipeServings.textContent = recipe.servings
    ? `Servings: ${recipe.servings}`
    : "";
  
  ingredientsList.innerHTML = "";

  if (Array.isArray(recipe.ingredients)) {
    recipe.ingredients.forEach(ingredient => {
      const li = document.createElement("li");

      if (typeof ingredient === "string") {
      li.textContent = ingredient;
      } else if (ingredient.quantity != null && ingredient.unit) {
      li.textContent = `${ingredient.name} — ${ingredient.quantity} ${ingredient.unit}`;
      } else {
      li.textContent = ingredient.name || ingredient.text || "Unnamed ingredient";
      }

      ingredientsList.appendChild(li);
    });
  }

  if (recipe.image) {
    recipeImageDisplay.src = recipe.image;
    recipeImageDisplay.style.display = "block";
  } else {
    recipeImageDisplay.src = "";
    recipeImageDisplay.style.display = "none";
  }

  instructionsText.textContent = recipe.instructions || "";
}

function displayNotFound() {
  editRecipeLink.removeAttribute("data-requires-auth");
  editRecipeLink.hidden = true;
  editRecipeLink.style.display = "none";
  recipeTitle.textContent = "Recipe not found";
  recipeServings.textContent = "";
  recipeImageDisplay.src = "";
  recipeImageDisplay.style.display = "none";
  ingredientsList.innerHTML = "<li>We could not find the ingredients for this recipe.</li>";
  instructionsText.textContent = "We could not find the recipe you were looking for.";
}

async function loadRecipe() {
  const slug = getSlugFromUrl();

  if (!slug) {
    displayNotFound();
    return;
  }

  try {
    const recipe = await fetchRecipeBySlugFromSupabase(slug);
    await displayRecipe(recipe);
  } catch (error) {
    console.error("Error loading recipe:", error);
    displayNotFound();
  }
}

loadRecipe();