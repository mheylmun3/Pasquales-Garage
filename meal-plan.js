const recipeSearchInput = document.getElementById("recipeSearchInput");
const recipeSuggestions = document.getElementById("recipeSuggestions");
const addRecipeToPlanBtn = document.getElementById("addRecipeToPlanBtn");
const mealPlanList = document.getElementById("mealPlanList");
const mealPlanStatus = document.getElementById("mealPlanStatus");
const madeRecipeDialog = document.getElementById("madeRecipeDialog");
const madeRecipeCount = document.getElementById("madeRecipeCount");
const madeRecipeDescription = document.getElementById("madeRecipeDescription");
document.getElementById("closeMadeRecipeDialog").addEventListener("click", () => {
  madeRecipeDialog.close("cancel");
});

let allRecipes = [];
let currentMealPlan = [];
let selectedRecipe = null;
let planBusy = false;
let canEditMealPlan = false;

function setPlanBusy(busy) {
  planBusy = busy;
  addRecipeToPlanBtn.disabled = busy;
  recipeSearchInput.disabled = busy;
  mealPlanList.setAttribute("aria-busy", String(busy));
  mealPlanList.querySelectorAll("button, input").forEach(control => {
    control.disabled = busy;
  });
}

function showPlanStatus(message) {
  mealPlanStatus.hidden = !message;
  mealPlanStatus.textContent = message || "";
}

function chooseMadeCount(item, plannedCount) {
  if (plannedCount === 1) return Promise.resolve(1);
  madeRecipeDescription.textContent = `${item.recipe.name}: ${plannedCount} batches planned. Choose how many you made.`;
  madeRecipeCount.max = String(plannedCount);
  madeRecipeCount.value = "1";
  madeRecipeDialog.returnValue = "";
  return new Promise(resolve => {
    madeRecipeDialog.addEventListener("close", () => {
      const amount = Number(madeRecipeCount.value);
      resolve(madeRecipeDialog.returnValue === "confirm" &&
        Number.isSafeInteger(amount) && amount >= 1 && amount <= plannedCount ? amount : 0);
    }, {once:true});
    madeRecipeDialog.showModal();
  });
}

async function markMade(item) {
  if (!canEditMealPlan || planBusy || !item.recipe) return;
  setPlanBusy(true);
  showPlanStatus("");
  try {
    const plannedCount = Math.max(1, Number(item.count) || 1);
    const madeCount = await chooseMadeCount(item, plannedCount);
    if (!madeCount) return;
    const result = await completeMealPlanItemInSupabase(item.id, plannedCount, madeCount);
    // Immediately reflect the committed operation before attempting a
    // fresh read; a failed read must not leave the old button clickable.
    if (result.remaining_count === 0) {
      currentMealPlan = currentMealPlan.filter(row => row.id !== item.id);
    } else {
      item.count = result.remaining_count;
    }
    renderMealPlan();
    let message = `${item.recipe.name} marked made. Inventory updated.`;
    if (result.remaining_count > 0) message += ` ${result.remaining_count} batch${result.remaining_count === 1 ? "" : "es"} remaining.`;
    if (result.unmeasured_count > 0) message += " Ingredients without measurable amounts were left unchanged.";
    if (!result.grocerySynced) message += " The grocery list will refresh when opened.";
    showPlanStatus(message);
    try {
      await loadMealPlan();
    } catch (refreshError) {
      console.error("Meal completed but the plan could not reload:", refreshError);
      renderMealPlan();
      showPlanStatus(message + " Refresh the page to check the latest plan.");
    }
  } catch (error) {
    console.error("Failed to mark recipe made:", error);
    // Reload before allowing another attempt, especially if the original
    // response was lost after the backend transaction committed.
    try { await loadMealPlan(); } catch (_) {}
    await showShopNotice(error.message || "Failed to mark recipe made.");
  } finally {
    setPlanBusy(false);
  }
}

async function loadAllRecipes() {
  try {
    allRecipes = await fetchAllRecipesFromSupabase();
    allRecipes.sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    console.error("Failed to load recipes from Supabase:", error);
    allRecipes = [];
    throw error;
  }
}

async function loadMealPlan() {
  try {
    currentMealPlan = await fetchMealPlanFromSupabase();
    renderMealPlan();
  } catch (error) {
    console.error("Failed to load meal plan from Supabase:", error);
    mealPlanList.innerHTML = "<p>Failed to load meal plan.</p>";
    throw error;
  }
}

function renderRecipeSuggestions(searchTerm) {
  recipeSuggestions.innerHTML = "";
  selectedRecipe = null;

  const trimmed = searchTerm.trim().toLowerCase();

  let matches;
  if (!trimmed) {
    matches = allRecipes.slice(0, 8);
  } else {
    matches = allRecipes
      .filter(recipe => recipe.name.toLowerCase().includes(trimmed))
      .slice(0, 8);
  }

  if (!matches.length) {
    recipeSuggestions.style.display = "none";
    return;
  }

  matches.forEach(recipe => {
    const option = document.createElement("div");
    option.className = "suggestion-item";
    option.textContent = recipe.name;

    option.addEventListener("click", () => {
      selectedRecipe = recipe;
      recipeSearchInput.value = recipe.name;
      recipeSuggestions.innerHTML = "";
      recipeSuggestions.style.display = "none";
    });

    recipeSuggestions.appendChild(option);
  });

  recipeSuggestions.style.display = "block";
}

function renderMealPlan() {
  mealPlanList.innerHTML = "";

  if (!currentMealPlan.length) {
    mealPlanList.innerHTML = "<p>No recipes in the meal plan yet.</p>";
    return;
  }

  currentMealPlan.forEach(item => {
    const recipe = item.recipe;

    const row = document.createElement("div");
    row.className = "inventory-item meal-plan-row";

    const left = document.createElement("div");
    left.className = "meal-plan-item-info";

    const title = document.createElement("span");
    title.textContent = recipe ? recipe.name : "Recipe no longer available";

    if (!canEditMealPlan) {
      left.appendChild(title);
      if (recipe) {
        const count = document.createElement("span");
        count.className = "meal-plan-readonly-count";
        const quantity = Number(item.count) || 1;
        count.textContent = quantity + (quantity === 1 ? " batch" : " batches");
        left.appendChild(count);
      }
      row.append(left);
      mealPlanList.appendChild(row);
      return;
    }

    const countInput = document.createElement("input");
    countInput.type = "number";
    countInput.min = "1";
    countInput.step = "1";
    countInput.value = item.count || 1;
    countInput.className = "meal-plan-count-input";
    countInput.setAttribute("aria-label", `Planned batches for ${title.textContent}`);

    countInput.addEventListener("change", async () => {
      if (planBusy) return;
      setPlanBusy(true);
      showPlanStatus("");
      try {
        await updateMealPlanItemCountInSupabase(
          item.id,
          Math.max(1, parseInt(countInput.value, 10) || 1)
        );
        await rebuildMealPlanGroceryListInSupabase();
        await loadMealPlan();
      } catch (error) {
        console.error("Failed to update meal plan count:", error);
        showShopNotice(error.message || "Failed to update meal plan.");
      } finally {
        setPlanBusy(false);
      }
    });

    left.appendChild(title);
    if (recipe) left.appendChild(countInput);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.textContent = "Remove";
    removeBtn.className = "remove-btn";

    removeBtn.addEventListener("click", async () => {
      if (planBusy) return;
      setPlanBusy(true);
      showPlanStatus("");
      try {
        await deleteMealPlanItemFromSupabase(item.id);
        await rebuildMealPlanGroceryListInSupabase();
        await loadMealPlan();
      } catch (error) {
        console.error("Failed to remove meal plan item:", error);
        showShopNotice(error.message || "Failed to remove recipe.");
      } finally {
        setPlanBusy(false);
      }
    });

    const actions = document.createElement("div");
    actions.className = "meal-plan-row-actions";
    if (recipe) {
      const madeBtn = document.createElement("button");
      madeBtn.type = "button";
      madeBtn.textContent = "Made Recipe";
      madeBtn.className = "made-recipe-btn";
      madeBtn.addEventListener("click", () => markMade(item));
      actions.appendChild(madeBtn);
    }
    actions.appendChild(removeBtn);
    row.append(left, actions);
    mealPlanList.appendChild(row);
    if (planBusy) row.querySelectorAll("button,input").forEach(control => control.disabled = true);
  });
}

async function addSelectedRecipeToMealPlan() {
  if (!canEditMealPlan || planBusy) return;
  if (!selectedRecipe) {
    showShopNotice("Select a recipe first.");
    return;
  }

  setPlanBusy(true);
  showPlanStatus("");
  try {
    await upsertMealPlanItemInSupabase(selectedRecipe.slug, 1);
    await rebuildMealPlanGroceryListInSupabase();
    await loadMealPlan();

    recipeSearchInput.value = "";
    recipeSuggestions.innerHTML = "";
    recipeSuggestions.style.display = "none";
    selectedRecipe = null;
  } catch (error) {
    console.error("Failed to add recipe to meal plan:", error);
    showShopNotice(error.message || "Failed to add recipe to meal plan.");
  } finally {
    setPlanBusy(false);
  }
}

recipeSearchInput.addEventListener("input", () => {
  renderRecipeSuggestions(recipeSearchInput.value);
});

recipeSearchInput.addEventListener("focus", () => {
  renderRecipeSuggestions(recipeSearchInput.value);
});

addRecipeToPlanBtn.addEventListener("click", () => {
  addSelectedRecipeToMealPlan();
});

document.addEventListener("click", event => {
  if (
    !recipeSearchInput.contains(event.target) &&
    !recipeSuggestions.contains(event.target)
  ) {
    recipeSuggestions.style.display = "none";
  }
});

getKitchenEditorUser().then(editor => {
    canEditMealPlan = !!editor;
    return Promise.all([canEditMealPlan ? loadAllRecipes() : Promise.resolve(), loadMealPlan()]);
  })
  .catch(error => {
    console.error("Failed to initialize meal plan page:", error);
    mealPlanList.innerHTML = "<p>Failed to load meal plan recipes.</p>";
  });