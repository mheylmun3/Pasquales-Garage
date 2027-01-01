const recipeTitle = document.getElementById("recipeTitle");
const recipeServings = document.getElementById("recipeServings");
const recipeImageDisplay = document.getElementById("recipeImageDisplay");
const ingredientsList = document.getElementById("ingredientsList");
const instructionsText = document.getElementById("instructionsText");
const editRecipeLink = document.getElementById("editRecipeLink");
const recipePlanActions = document.getElementById("recipePlanActions");
const addRecipeToMealPlanBtn = document.getElementById("addRecipeToMealPlanBtn");
const recipeMealPlanStatus = document.getElementById("recipeMealPlanStatus");

let recipeForMealPlan = null;
let recipePlanBusy = false;

function showRecipePlanStatus(message, added = false) {
  recipeMealPlanStatus.hidden = !message;
  recipeMealPlanStatus.textContent = message;
  if (added) {
    const link = document.createElement("a");
    link.href = "meal-plan.html";
    link.textContent = "View Meal Plan";
    recipeMealPlanStatus.append(" ", link);
  }
}

async function addRecipeToMealPlan() {
  if (!recipeForMealPlan || recipePlanBusy || addRecipeToMealPlanBtn.hidden) return;
  const recipe = recipeForMealPlan;

  recipePlanBusy = true;
  addRecipeToMealPlanBtn.disabled = true;
  addRecipeToMealPlanBtn.textContent = "Adding...";
  showRecipePlanStatus("");
  let added = false;
  try {
    // Same kitchen-scoped operation as the Meal Plan page: add one batch,
    // or increment the existing planned quantity. Shared recipes work too.
    await upsertMealPlanItemInSupabase(recipe.slug, 1);
    added = true;
    await rebuildMealPlanGroceryListInSupabase();
    showRecipePlanStatus("One batch added to your meal plan. Grocery list updated.", true);
  } catch (error) {
    console.error("Failed to add recipe or refresh grocery list:", error);
    if (added) {
      // The plan write already committed. Do not ask the user to add again.
      showRecipePlanStatus("One batch added to your meal plan. The grocery list could not refresh now; it will try again when opened.", true);
    } else {
      const editor = await getKitchenEditorUser();
      if (!editor) {
        recipeForMealPlan = null;
        recipePlanActions.hidden = true;
        addRecipeToMealPlanBtn.hidden = true;
        editRecipeLink.hidden = true;
        showRecipePlanStatus("Sign in to this kitchen to add recipes to your meal plan.");
      } else {
        showRecipePlanStatus("Could not confirm that the recipe was added. Check your meal plan before trying again.");
      }
    }
  } finally {
    recipePlanBusy = false;
    addRecipeToMealPlanBtn.disabled = !recipeForMealPlan;
    addRecipeToMealPlanBtn.textContent = "Add to Meal Plan";
  }
}

addRecipeToMealPlanBtn.addEventListener("click", addRecipeToMealPlan);

function getSlugFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("slug");
}

async function displayRecipe(recipe) {
  recipeTitle.textContent = recipe.name;
  editRecipeLink.href = `edit-recipe.html?slug=${encodeURIComponent(recipe.slug)}`;
  // Wait until both the recipe and kitchen membership are known. Unlike
  // Edit Recipe, adding to a meal plan is allowed for visible shared recipes.
  const editor = await getKitchenEditorUser();
  recipeForMealPlan = editor ? recipe : null;
  recipePlanActions.hidden = !editor;
  addRecipeToMealPlanBtn.hidden = !editor;
  addRecipeToMealPlanBtn.disabled = !editor;
  editRecipeLink.hidden = !editor || recipe.kitchenId !== KITCHEN_ID;
  const label = recipeOriginLabel(recipe);
  if (label) { const origin = document.createElement("span"); origin.className = "recipe-origin"; origin.textContent = label; recipeServings.before(origin); }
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
  recipeForMealPlan = null;
  recipePlanActions.hidden = true;
  addRecipeToMealPlanBtn.hidden = true;
  addRecipeToMealPlanBtn.disabled = true;
  editRecipeLink.hidden = true;
  showRecipePlanStatus("");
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