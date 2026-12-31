/* Browser-only demonstration of the existing data API. No network calls.
   The preview is enabled only on localhost/file by supabase-config.js. */
function createLocalPreviewClient() {
  const STORE = "pbk-shared-kitchens-preview-v1";
  const stamp = () => new Date().toISOString();
  const id = () => (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : "local-" + Date.now() + Math.random());
  function seed() {
    const categories = [["Produce","produce"],["Meat & Seafood","meat-seafood"],["Dairy & Eggs","dairy-eggs"],["Pantry","pantry"],["Frozen","frozen"],["Household & Other","household-other"]].map(([name,slug],i)=>({id:"cat-"+slug,name,slug,sort_order:i}));
    const ingredients = [["Potatoes","count","produce"],["Eggs","count","dairy-eggs"],["Olive oil","tbsp","pantry"],["Ground beef","lb","meat-seafood"],["Pasta","oz","pantry"],["Tomato sauce","cup","pantry"],["Bell peppers","count","produce"],["Onion","count","produce"],["Chicken breast","lb","meat-seafood"],["Rice","cup","pantry"]].map(([name,default_unit,cat])=>({id:"ing-"+name.toLowerCase().replace(/ /g,"-"),name,normalized_name:name.toLowerCase(),slug:name.toLowerCase().replace(/ /g,"-"),default_unit,category_id:"cat-"+cat,is_active:true}));
    const recipes = [], recipe_ingredients = [];
    function sample(kitchen,name,category,instructions,items,is_shared=false) {
      const slug=kitchen+"-"+name.toLowerCase().replace(/[^a-z0-9]+/g,"-");
      const recipe={id:"recipe-"+slug,slug,name,category,kitchen_id:kitchen,is_shared,is_deleted:false,servings:4,instructions,image_path:"",calories:null,protein:null,fiber:null};
      recipes.push(recipe);
      items.forEach(([name,quantity],sort_order)=>{
        const ing=ingredients.find(i=>i.name===name);
        recipe_ingredients.push({id:id(),recipe_id:recipe.id,ingredient_id:ing.id,quantity,unit:ing.default_unit,sort_order,display_text:quantity+" "+ing.default_unit+" "+name});
      });
    }
    sample("pasquale","Garage Breakfast Skillet","breakfast","Dice the potatoes and cook in olive oil until golden. Add the eggs and cook to your liking.",[["Potatoes",3],["Eggs",4],["Olive oil",2]]);
    sample("pasquale","Sunday Beef & Peppers","stove","Brown the beef, add sliced bell peppers and onions, and simmer until the vegetables are tender.",[["Ground beef",1],["Bell peppers",2],["Onion",1]]);
    sample("pasquale","Roadhouse Roast Potatoes","side-dishes","Cut potatoes into wedges, toss with olive oil and roast at 425°F until crisp.",[["Potatoes",4],["Olive oil",2]]);
    sample("gab","Tomato Pasta","stove","Cook the pasta and toss with warm tomato sauce and olive oil.",[["Pasta",12],["Tomato sauce",2],["Olive oil",1]],true);
    sample("gab","Simple Rice Bowl","side-dishes","Cook the rice according to the package directions. Serve warm.",[["Rice",2]]);
    return {ingredient_categories:categories,ingredients,recipes,recipe_ingredients,inventory_items:[],meal_plan_items:[],grocery_list_items:[]};
  }
  function read() {
    const raw=localStorage.getItem(STORE);
    if (raw) {
      const value=JSON.parse(raw);
      // Upgrade existing preview data, removing only Pasquale's depleted stock.
      const active=value.inventory_items.filter(row=>!(row.kitchen_id==="pasquale" && row.quantity!=null && Number(row.quantity)===0));
      if (active.length!==value.inventory_items.length) {
        value.inventory_items=active;
        write(value);
      }
      return value;
    }
    const value=seed();localStorage.setItem(STORE,JSON.stringify(value));return value;
  }
  function write(value){localStorage.setItem(STORE,JSON.stringify(value));}
  function hydrate(table,row,db){
    if (!row) return null;
    const out={...row};
    if(table==="ingredients") out.ingredient_categories=db.ingredient_categories.find(x=>x.id===row.category_id)||null;
    if(["recipe_ingredients","inventory_items","grocery_list_items"].includes(table))out.ingredients=hydrate("ingredients",db.ingredients.find(x=>x.id===row.ingredient_id),db);
    if(table==="recipes")out.recipe_ingredients=db.recipe_ingredients.filter(x=>x.recipe_id===row.id).map(x=>hydrate("recipe_ingredients",x,db));
    if(table==="meal_plan_items")out.recipes=hydrate("recipes",db.recipes.find(x=>x.id===row.recipe_id && !x.is_deleted && (x.kitchen_id===KITCHEN_ID||x.is_shared)),db);
    return out;
  }
  class Query {
    constructor(table){this.table=table;this.action="read";this.filters=[];this.sort=null;this.one=null;this.returnRows=false;}
    select(){this.returnRows=true;return this;}
    eq(k,v){this.filters.push(r=>r[k]===v);return this;}
    or(s){const clauses=s.split(",").map(x=>x.split("."));this.filters.push(r=>clauses.some(([k,op,...val])=>op==="eq"&&String(r[k])===val.join(".")));return this;}
    ilike(k,v){const term=v.replace(/^%|%$/g,"").toLowerCase();this.filters.push(r=>String(r[k]||"").toLowerCase().includes(term));return this;}
    order(k,opts={}){this.sort=[k,opts.ascending!==false];return this;}
    insert(values){this.action="insert";this.values=Array.isArray(values)?values:[values];return this;}
    update(values){this.action="update";this.values=values;return this;}
    delete(){this.action="delete";return this;}
    single(){this.one="single";return this;}
    maybeSingle(){this.one="maybe";return this;}
    then(resolve,reject){return Promise.resolve().then(()=>this.run()).then(resolve,reject);}
    run(){
      try{
        const db=read(), table=db[this.table];
        if(!table) throw Error("Unknown table "+this.table);
        let result=[];
        const matches = r=>this.filters.every(fn=>fn(r));
        if(this.action==="read") result=table.filter(matches);
        if(this.action==="insert"){
          for(const values of this.values){
            const row={id:id(),created_at:stamp(),updated_at:stamp(),...values};
            if(this.table==="recipes"){row.is_deleted??=false;row.is_shared??=false;}
            if(this.table==="ingredients")row.is_active??=true;
            if(["ingredients","recipes"].includes(this.table)&&table.some(x=>x.slug===row.slug))return {data:null,error:{code:"23505",message:"Duplicate name"}};
            table.push(row);result.push(row);
          }
          write(db);
        }
        if(this.action==="update"){
          table.forEach(r=>{if(matches(r)){Object.assign(r,this.values);result.push(r);}});write(db);
        }
        if(this.action==="delete"){result=table.filter(matches);db[this.table]=table.filter(r=>!matches(r));write(db);}
        if(this.sort){const [k,asc]=this.sort;result.sort((a,b)=>(typeof a[k]==="number"&&typeof b[k]==="number"?a[k]-b[k]:String(a[k]??"").localeCompare(String(b[k]??"")))*(asc?1:-1));}
        result=result.map(r=>hydrate(this.table,r,db));
        if(this.one==="single"&&result.length!==1)return {data:null,error:{message:"Expected exactly one row."}};
        if(this.one==="maybe"&&result.length>1)return {data:null,error:{message:"Expected zero or one row."}};
        return {data:this.one?result[0]||null:((this.action==="read"||this.returnRows)?result:null),error:null};
      }catch(error){return {data:null,error};}
    }
  }
  // Mirror the transactional completion RPC without contacting Supabase.
  async function rpc(name, args) {
    try {
      if (name !== "pbk_complete_meal_plan_item") throw Error("Unknown RPC " + name);
      const {p_kitchen_id:kitchen, p_plan_item_id:itemId, p_expected_count:expected, p_made_count:made} = args;
      if (kitchen !== KITCHEN_ID) throw Error("You must be signed in to this kitchen.");
      if (!Number.isSafeInteger(expected) || !Number.isSafeInteger(made) ||
          expected < 1 || made < 1 || made > expected) throw Error("Enter a valid number of planned batches.");
      const db=read();
      const plan=db.meal_plan_items.find(x=>String(x.id)===itemId && x.kitchen_id===kitchen);
      if (!plan || Number(plan.count)!==expected) throw Error("This meal plan has changed. Refresh the plan before trying again.");
      const recipe=db.recipes.find(x=>x.id===plan.recipe_id && !x.is_deleted &&
        (x.kitchen_id===kitchen || x.is_shared));
      if (!recipe) throw Error("This recipe is no longer available.");
      const requirements=new Map();
      let unmeasured=0, updated=0;
      for (const row of db.recipe_ingredients.filter(x=>x.recipe_id===recipe.id)) {
        const ingredient=db.ingredients.find(x=>x.id===row.ingredient_id);
        const unit=row.unit || ingredient?.default_unit;
        const quantity=Number(row.quantity);
        if (!ingredient || !unit || row.quantity==null || !Number.isFinite(quantity) || quantity<=0) {
          unmeasured++; continue;
        }
        const key=JSON.stringify([ingredient.id,unit]);
        requirements.set(key,(requirements.get(key)||0)+quantity*made);
      }
      const depleted=new Set();
      for (const row of db.inventory_items) {
        if (row.kitchen_id!==kitchen) continue;
        const ingredient=db.ingredients.find(x=>x.id===row.ingredient_id);
        const key=JSON.stringify([row.ingredient_id,row.unit || ingredient?.default_unit]);
        if (!requirements.has(key)) continue;
        row.quantity=Math.max(0,Number((Number(row.quantity)-requirements.get(key)).toFixed(12)));
        if (row.quantity===0) depleted.add(row.id);
        else row.updated_at=stamp();
        updated++;
      }
      db.inventory_items=db.inventory_items.filter(row=>row.kitchen_id!==kitchen || !depleted.has(row.id));
      const remaining=expected-made;
      if (remaining===0) db.meal_plan_items=db.meal_plan_items.filter(x=>x.id!==plan.id || x.kitchen_id!==kitchen);
      else plan.count=remaining;
      write(db);
      return {data:{made_count:made,remaining_count:remaining,inventory_updates:updated,unmeasured_count:unmeasured},error:null};
    } catch (error) { return {data:null,error}; }
  }
  return {from:table=>new Query(table),rpc,auth:{
    getUser:async()=>({data:{user:{id:"local-preview",email:"local-preview"}},error:null}),
    signInWithPassword:async()=>({data:null,error:{message:"Local preview does not use login."}}),
    signOut:async()=>({error:null})
  }};
}
