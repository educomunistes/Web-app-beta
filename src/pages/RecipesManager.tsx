import { useEffect, useState, useCallback } from "react";
import type { Project, ModRecipe } from "@/lib/supabase";
import { supabase, RECIPE_TYPES } from "@/lib/supabase";
import { PageHeader } from "@/components/PageHeader";
import { Field, TextInput, NumberInput, Select } from "@/components/FormControls";
import { FlaskConical, Plus, Trash2, Edit3, X, Search, Grid3x3 } from "lucide-react";

interface RecipesManagerProps {
  project: Project;
}

const emptyRecipe = (projectId: string, modId: string): Omit<ModRecipe, "id" | "created_at"> => ({
  project_id: projectId,
  recipe_id: "new_recipe",
  recipe_type: "shaped",
  output_item: `${modId}:my_item`,
  output_count: 1,
  pattern: ["   ", "   ", "   "],
  ingredients: {},
  experience: 0.1,
  cook_time: 200,
});


export function RecipesManager({ project }: RecipesManagerProps) {
  const [recipes, setRecipes] = useState<ModRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ModRecipe | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("recipes")
      .select("*")
      .eq("project_id", project.id)
      .order("created_at", { ascending: true });
    setRecipes(data || []);
    setLoading(false);
  }, [project.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (draft: Omit<ModRecipe, "id" | "created_at">) => {
    const { data, error } = await supabase.from("recipes").insert(draft).select().single();
    if (!error && data) {
      setRecipes((prev) => [...prev, data]);
      setIsCreating(false);
    }
  };

  const handleUpdate = async (draft: Omit<ModRecipe, "id" | "created_at">) => {
    if (!editing) return;
    const { data, error } = await supabase
      .from("recipes")
      .update({
        recipe_id: draft.recipe_id,
        recipe_type: draft.recipe_type,
        output_item: draft.output_item,
        output_count: draft.output_count,
        pattern: draft.pattern,
        ingredients: draft.ingredients,
        experience: draft.experience,
        cook_time: draft.cook_time,
      })
      .eq("id", editing.id)
      .select()
      .single();
    if (!error && data) {
      setRecipes((prev) => prev.map((r) => (r.id === data.id ? data : r)));
      setEditing(null);
    }
  };

  const handleDelete = async (id: string) => {
    await supabase.from("recipes").delete().eq("id", id);
    setRecipes((prev) => prev.filter((r) => r.id !== id));
  };

  const filtered = recipes.filter(
    (r) =>
      r.recipe_id.toLowerCase().includes(search.toLowerCase()) ||
      r.output_item.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <PageHeader
        title="Recipes"
        subtitle={`${recipes.length} recipe${recipes.length !== 1 ? "s" : ""} in ${project.display_name}`}
        icon={<FlaskConical className="w-6 h-6" />}
        actions={
          <button
            onClick={() => setIsCreating(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            New recipe
          </button>
        }
      />

      {recipes.length > 0 && (
        <div className="relative mb-6 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recipes..."
            className="w-full bg-[#0d1117] border border-gray-700 rounded-lg pl-10 pr-3 py-2.5 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-emerald-500"
          />
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-[#161b22] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-700 p-12 text-center">
          <FlaskConical className="w-10 h-10 text-gray-600 mx-auto mb-3" />
          <p className="text-gray-400 mb-1">
            {recipes.length === 0 ? "No recipes yet" : "No recipes match your search"}
          </p>
          {recipes.length === 0 && (
            <>
              <p className="text-sm text-gray-500 mb-4">
                Create crafting or smelting recipes for your items and blocks.
              </p>
              <button
                onClick={() => setIsCreating(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold transition-colors"
              >
                <Plus className="w-4 h-4" />
                New recipe
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((recipe) => (
            <div
              key={recipe.id}
              className="group rounded-xl bg-[#161b22] border border-gray-800 p-5 hover:border-gray-700 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <RecipePreview recipe={recipe} />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-white truncate">{recipe.recipe_id}</h3>
                    <p className="text-xs text-gray-500 font-mono truncate mt-0.5">
                      {recipe.output_item} ×{recipe.output_count}
                    </p>
                    <span className="inline-block mt-2 text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 capitalize">
                      {recipe.recipe_type}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => setEditing(recipe)}
                    className="p-2 rounded-lg text-gray-400 hover:text-emerald-400 hover:bg-gray-800 transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(recipe.id)}
                    className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-gray-800 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {(editing || isCreating) && (
        <RecipeEditor
          recipe={editing}
          projectId={project.id}
          modId={project.mod_id}
          onSave={editing ? handleUpdate : handleCreate}
          onClose={() => {
            setEditing(null);
            setIsCreating(false);
          }}
        />
      )}
    </div>
  );
}

function RecipePreview({ recipe }: { recipe: ModRecipe }) {
  if (recipe.recipe_type === "smelting") {
    const input = recipe.ingredients["0"] || recipe.ingredients["a"] || "minecraft:iron_ingot";
    return (
      <div className="flex items-center gap-2 shrink-0">
        <div className="w-10 h-10 rounded bg-[#0d1117] border border-gray-700 flex items-center justify-center text-[8px] text-gray-500 font-mono overflow-hidden px-1 text-center">
          {input.split(":").pop()}
        </div>
        <div className="text-gray-500 text-xs">→</div>
        <div className="w-10 h-10 rounded bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-[8px] text-emerald-400 font-mono overflow-hidden px-1 text-center">
          {recipe.output_item.split(":").pop()}
        </div>
      </div>
    );
  }
  if (recipe.recipe_type === "shapeless") {
    const ings = Object.values(recipe.ingredients);
    return (
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex gap-1">
          {ings.slice(0, 3).map((ing, i) => (
            <div key={i} className="w-8 h-8 rounded bg-[#0d1117] border border-gray-700 flex items-center justify-center text-[7px] text-gray-500 font-mono overflow-hidden px-0.5 text-center">
              {ing.split(":").pop()}
            </div>
          ))}
        </div>
        <div className="text-gray-500 text-xs">→</div>
        <div className="w-10 h-10 rounded bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-[8px] text-emerald-400 font-mono overflow-hidden px-1 text-center">
          {recipe.output_item.split(":").pop()}
        </div>
      </div>
    );
  }
  // shaped
  return (
    <div className="shrink-0">
      <div className="grid grid-cols-3 gap-0.5">
        {Array.from({ length: 9 }).map((_, i) => {
          const row = Math.floor(i / 3);
          const col = i % 3;
          const char = recipe.pattern[row]?.[col] || " ";
          const ing = recipe.ingredients[char];
          return (
            <div
              key={i}
              className={`w-6 h-6 rounded-sm border flex items-center justify-center text-[6px] font-mono overflow-hidden ${
                ing
                  ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                  : "bg-[#0d1117] border-gray-700 text-gray-600"
              }`}
            >
              {ing ? (ing.split(":").pop() || "").slice(0, 4) : char !== " " ? char : ""}
            </div>
          );
        })}
      </div>
    </div>
  );
}

type RecipeDraft = Omit<ModRecipe, "id" | "created_at">;

interface RecipeEditorProps {
  recipe: ModRecipe | null;
  projectId: string;
  modId: string;
  onSave: (recipe: RecipeDraft) => void;
  onClose: () => void;
}

function RecipeEditor({ recipe, projectId, modId, onSave, onClose }: RecipeEditorProps) {
  const [form, setForm] = useState<RecipeDraft>(recipe || emptyRecipe(projectId, modId));

  const update = (field: keyof RecipeDraft, value: string | number | string[] | Record<string, string>) => {
    setForm((f) => ({ ...f, [field]: value }));
  };

  const updatePatternSlot = (row: number, col: number, char: string) => {
    const newPattern = [...form.pattern];
    const chars = newPattern[row].split("");
    chars[col] = char || " ";
    newPattern[row] = chars.join("");
    update("pattern", newPattern);
  };

  const updateIngredient = (key: string, value: string) => {
    const newIng = { ...form.ingredients };
    if (value.trim() === "") {
      delete newIng[key];
    } else {
      newIng[key] = value;
    }
    update("ingredients", newIng);
  };

  const usedKeys: string[] = Array.from(new Set(
    form.pattern.join("").split("").filter((c: string) => c !== " ")
  ));

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#161b22] border border-gray-700 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 sticky top-0 bg-[#161b22] z-10">
          <h3 className="font-semibold text-white">{recipe ? "Edit recipe" : "New recipe"}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Recipe ID">
              <TextInput
                value={form.recipe_id}
                onChange={(e) =>
                  update("recipe_id", e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                }
              />
            </Field>
            <Field label="Recipe type">
              <Select
                value={form.recipe_type}
                onChange={(e) => update("recipe_type", e.target.value)}
              >
                {RECIPE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Output item" hint="e.g. minecraft:stick or mymod:my_item">
              <TextInput
                value={form.output_item}
                onChange={(e) => update("output_item", e.target.value)}
              />
            </Field>
            <Field label="Output count">
              <NumberInput
                min={1}
                max={64}
                value={form.output_count}
                onChange={(e) => update("output_count", parseInt(e.target.value) || 1)}
              />
            </Field>
          </div>

          {/* Crafting grid */}
          {form.recipe_type === "shaped" && (
            <div className="rounded-lg bg-[#0d1117] border border-gray-800 p-5">
              <div className="flex items-center gap-2 mb-4">
                <Grid3x3 className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-medium text-gray-300">Crafting pattern</span>
              </div>
              <div className="flex justify-center mb-5">
                <div className="grid grid-cols-3 gap-1.5 p-3 rounded-lg bg-[#161b22] border border-gray-700">
                  {Array.from({ length: 9 }).map((_, i) => {
                    const row = Math.floor(i / 3);
                    const col = i % 3;
                    const char = form.pattern[row]?.[col] || " ";
                    return (
                      <input
                        key={i}
                        type="text"
                        maxLength={1}
                        value={char === " " ? "" : char}
                        onChange={(e) => updatePatternSlot(row, col, e.target.value.toUpperCase())}
                        className="w-14 h-14 text-center text-lg font-bold uppercase bg-[#0d1117] border border-gray-700 rounded text-gray-200 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30"
                      />
                    );
                  })}
                </div>
              </div>
              <p className="text-xs text-gray-500 mb-3">
                Enter a single character in each slot to define the pattern. Leave empty for blank slots.
              </p>
              <div className="space-y-2">
                <span className="text-sm font-medium text-gray-300">Ingredient mappings</span>
                {usedKeys.length === 0 ? (
                  <p className="text-xs text-gray-500">
                    Add characters to the grid above, then map them to items here.
                  </p>
                ) : (
                  Array.from(usedKeys).map((key) => (
                    <div key={key} className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold text-sm shrink-0">
                        {key}
                      </div>
                      <input
                        type="text"
                        value={form.ingredients[key] || ""}
                        onChange={(e) => updateIngredient(key, e.target.value)}
                        placeholder="minecraft:iron_ingot"
                        className="flex-1 bg-[#0d1117] border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {form.recipe_type === "shapeless" && (
            <div className="rounded-lg bg-[#0d1117] border border-gray-800 p-5">
              <span className="text-sm font-medium text-gray-300 block mb-3">Ingredients</span>
              {Array.from({ length: Math.max(9, Object.keys(form.ingredients).length) }).map((_, i) => {
                const key = String(i);
                return (
                  <div key={i} className="mb-2 flex items-center gap-3">
                    <span className="text-xs text-gray-500 w-6 shrink-0">#{i + 1}</span>
                    <input
                      type="text"
                      value={form.ingredients[key] || ""}
                      onChange={(e) => updateIngredient(key, e.target.value)}
                      placeholder="minecraft:iron_ingot (leave empty for unused)"
                      className="flex-1 bg-[#0d1117] border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {form.recipe_type === "smelting" && (
            <div className="rounded-lg bg-[#0d1117] border border-gray-800 p-5 space-y-4">
              <Field label="Input ingredient" hint="The item to smelt">
                <TextInput
                  value={form.ingredients["0"] || form.ingredients["a"] || ""}
                  onChange={(e) => {
                    const newIng = { "0": e.target.value };
                    update("ingredients", newIng);
                  }}
                  placeholder="minecraft:iron_ore"
                />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Experience" hint="XP per smelt">
                  <TextInput
                    type="number"
                    step="0.1"
                    min={0}
                    value={form.experience}
                    onChange={(e) => update("experience", parseFloat(e.target.value) || 0)}
                  />
                </Field>
                <Field label="Cook time (ticks)" hint="200 = 10 seconds">
                  <NumberInput
                    min={1}
                    value={form.cook_time}
                    onChange={(e) => update("cook_time", parseInt(e.target.value) || 200)}
                  />
                </Field>
              </div>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-800 sticky bottom-0 bg-[#161b22]">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm text-gray-300 hover:bg-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(form)}
            className="px-4 py-2 rounded-lg text-sm bg-emerald-500 hover:bg-emerald-400 text-white font-semibold transition-colors"
          >
            {recipe ? "Save changes" : "Create recipe"}
          </button>
        </div>
      </div>
    </div>
  );
}
