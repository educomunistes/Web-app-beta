import { useEffect, useState, useCallback, useRef } from "react";
import type { Project, ModItem } from "@/lib/supabase";
import { supabase } from "@/lib/supabase";
import { PageHeader } from "@/components/PageHeader";
import { Field, TextInput, NumberInput, Toggle } from "@/components/FormControls";
import { Package, Plus, Trash2, Edit3, X, Search, Upload } from "lucide-react";

interface ItemsManagerProps {
  project: Project;
}

const emptyItem = (projectId: string): Omit<ModItem, "id" | "created_at"> => ({
  project_id: projectId,
  item_id: "new_item",
  display_name: "New Item",
  max_stack_size: 64,
  is_food: false,
  food_healing: 0,
  food_saturation: 0,
  texture_name: "new_item",
  custom_texture: null,
});

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function ItemsManager({ project }: ItemsManagerProps) {
  const [items, setItems] = useState<ModItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ModItem | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("items")
      .select("*")
      .eq("project_id", project.id)
      .order("created_at", { ascending: true });
    setItems(data || []);
    setLoading(false);
  }, [project.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (draft: Omit<ModItem, "id" | "created_at">) => {
    const { data, error } = await supabase.from("items").insert(draft).select().single();
    if (!error && data) {
      setItems((prev) => [...prev, data]);
      setIsCreating(false);
    }
  };

  const handleUpdate = async (draft: Omit<ModItem, "id" | "created_at">) => {
    if (!editing) return;
    const { data, error } = await supabase
      .from("items")
      .update({
        item_id: draft.item_id,
        display_name: draft.display_name,
        max_stack_size: draft.max_stack_size,
        is_food: draft.is_food,
        food_healing: draft.food_healing,
        food_saturation: draft.food_saturation,
        texture_name: draft.texture_name,
        custom_texture: draft.custom_texture,
      })
      .eq("id", editing.id)
      .select()
      .single();
    if (!error && data) {
      setItems((prev) => prev.map((i) => (i.id === data.id ? data : i)));
      setEditing(null);
    }
  };

  const handleDelete = async (id: string) => {
    await supabase.from("items").delete().eq("id", id);
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const filtered = items.filter(
    (i) =>
      i.display_name.toLowerCase().includes(search.toLowerCase()) ||
      i.item_id.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <PageHeader
        title="Items"
        subtitle={`${items.length} item${items.length !== 1 ? "s" : ""} in ${project.display_name}`}
        icon={<Package className="w-6 h-6" />}
        actions={
          <button
            onClick={() => setIsCreating(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            New item
          </button>
        }
      />

      {items.length > 0 && (
        <div className="relative mb-6 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items..."
            className="w-full bg-[#0d1117] border border-gray-700 rounded-lg pl-10 pr-3 py-2.5 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-emerald-500"
          />
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-[#161b22] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-700 p-12 text-center">
          <Package className="w-10 h-10 text-gray-600 mx-auto mb-3" />
          <p className="text-gray-400 mb-1">
            {items.length === 0 ? "No items yet" : "No items match your search"}
          </p>
          {items.length === 0 && (
            <p className="text-sm text-gray-500 mb-4">
              Create your first custom item to add to your mod.
            </p>
          )}
          {items.length === 0 && (
            <button
              onClick={() => setIsCreating(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              New item
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="group rounded-xl bg-[#161b22] border border-gray-800 p-5 hover:border-gray-700 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <div className="w-12 h-12 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0 overflow-hidden">
                    {item.custom_texture ? (
                      <img
                        src={item.custom_texture}
                        alt={item.display_name}
                        className="w-full h-full object-contain"
                        style={{ imageRendering: "pixelated" }}
                      />
                    ) : (
                      <Package className="w-5 h-5 text-emerald-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-white truncate">{item.display_name}</h3>
                    <p className="text-xs text-gray-500 font-mono truncate">{item.item_id}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400">
                        Stack: {item.max_stack_size}
                      </span>
                      {item.is_food && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-400">
                          Food · {item.food_healing}❤
                        </span>
                      )}
                      {item.custom_texture && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                          Custom texture
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => setEditing(item)}
                    className="p-2 rounded-lg text-gray-400 hover:text-emerald-400 hover:bg-gray-800 transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(item.id)}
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
        <ItemEditor
          item={editing}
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

type ItemDraft = Omit<ModItem, "id" | "created_at">;

interface ItemEditorProps {
  item: ModItem | null;
  projectId: string;
  modId: string;
  onSave: (item: ItemDraft) => void;
  onClose: () => void;
}

function ItemEditor({ item, projectId, modId, onSave, onClose }: ItemEditorProps) {
  const [form, setForm] = useState<ItemDraft>(item || emptyItem(projectId));
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const update = (field: keyof ItemDraft, value: string | number | boolean | null) => {
    setForm((f) => ({ ...f, [field]: value }));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);

    if (file.type !== "image/png") {
      setUploadError("Only PNG files are supported.");
      return;
    }

    if (file.size > 512 * 1024) {
      setUploadError("Image must be 512 KB or smaller.");
      return;
    }

    try {
      const dataUrl = await readFileAsDataURL(file);
      update("custom_texture", dataUrl);
      const baseName = file.name.replace(/\.png$/i, "").toLowerCase().replace(/[^a-z0-9_]/g, "");
      if (baseName && (!form.texture_name || form.texture_name === form.item_id)) {
        update("texture_name", baseName);
      }
    } catch {
      setUploadError("Failed to read the file. Please try again.");
    }
  };

  const handleRemoveTexture = () => {
    update("custom_texture", null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const fakeEvent = {
        target: { files: [file] },
      } as unknown as React.ChangeEvent<HTMLInputElement>;
      await handleFileChange(fakeEvent);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#161b22] border border-gray-700 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 sticky top-0 bg-[#161b22]">
          <h3 className="font-semibold text-white">
            {item ? "Edit item" : "New item"}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-5">
          <Field label="Display name" hint="Shown to players in-game">
            <TextInput
              value={form.display_name}
              onChange={(e) => update("display_name", e.target.value)}
            />
          </Field>
          <Field label="Item ID" hint={`Internal ID. Will be referenced as ${modId}:<id>`}>
            <TextInput
              value={form.item_id}
              onChange={(e) =>
                update("item_id", e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
              }
            />
          </Field>

          {/* Texture upload */}
          <Field
            label="Texture (PNG)"
            hint="Upload a 16×16 PNG. It will be bundled into the mod automatically."
          >
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              className="rounded-lg border-2 border-dashed border-gray-700 p-4 transition-colors hover:border-gray-600"
            >
              {form.custom_texture ? (
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-lg bg-[#0d1117] border border-gray-700 flex items-center justify-center shrink-0 overflow-hidden">
                    <img
                      src={form.custom_texture}
                      alt="Texture preview"
                      className="w-full h-full object-contain"
                      style={{ imageRendering: "pixelated" }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-300">Texture uploaded</p>
                    <p className="text-xs text-gray-500 truncate">
                      Will be saved as textures/item/{form.texture_name || form.item_id}.png
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveTexture}
                    className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-gray-800 transition-colors shrink-0"
                    title="Remove texture"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex flex-col items-center gap-2 py-4 text-gray-500 hover:text-gray-400 transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <span className="text-sm">Click or drag a PNG file here</span>
                  <span className="text-xs text-gray-600">16×16 recommended · 512 KB max</span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            {uploadError && (
              <p className="text-xs text-red-400 mt-1.5">{uploadError}</p>
            )}
          </Field>

          <Field label="Texture name" hint="Name of the texture file (without extension). Auto-filled from upload, but you can change it.">
            <TextInput
              value={form.texture_name}
              onChange={(e) =>
                update("texture_name", e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
              }
            />
          </Field>
          <Field label="Max stack size" hint="1-64">
            <NumberInput
              type="number"
              min={1}
              max={64}
              value={form.max_stack_size}
              onChange={(e) => update("max_stack_size", parseInt(e.target.value) || 1)}
            />
          </Field>

          <div className="rounded-lg bg-[#0d1117] border border-gray-800 p-4">
            <Toggle
              checked={form.is_food}
              onChange={(v) => update("is_food", v)}
              label="Is this item food?"
              hint="Edible items restore hunger when consumed"
            />
            {form.is_food && (
              <div className="grid grid-cols-2 gap-4 mt-4">
                <Field label="Hunger restored">
                  <NumberInput
                    min={0}
                    max={20}
                    value={form.food_healing}
                    onChange={(e) => update("food_healing", parseInt(e.target.value) || 0)}
                  />
                </Field>
                <Field label="Saturation">
                  <TextInput
                    type="number"
                    step="0.1"
                    min={0}
                    value={form.food_saturation}
                    onChange={(e) => update("food_saturation", parseFloat(e.target.value) || 0)}
                  />
                </Field>
              </div>
            )}
          </div>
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
            {item ? "Save changes" : "Create item"}
          </button>
        </div>
      </div>
    </div>
  );
}
