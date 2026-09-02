import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ModItem {
  item_id: string;
  display_name: string;
  max_stack_size: number;
  is_food: boolean;
  food_healing: number;
  food_saturation: number;
  texture_name: string;
  custom_texture?: string | null;
}

interface ModBlock {
  block_id: string;
  display_name: string;
  hardness: number;
  resistance: number;
  material: string;
  harvest_tool: string;
  harvest_level: number;
  is_transparent: boolean;
  light_level: number;
  texture_name: string;
  custom_texture?: string | null;
}

interface ModRecipe {
  recipe_id: string;
  recipe_type: string;
  output_item: string;
  output_count: number;
  pattern: string[];
  ingredients: Record<string, string>;
  experience: number;
  cook_time: number;
}

interface ProjectConfig {
  mod_id: string;
  display_name: string;
  version: string;
  author: string;
  package_group: string;
  description: string;
  mc_version: string;
}

// ---------------------------------------------------------------------------
// String helpers
// ---------------------------------------------------------------------------

function pascalCase(s: string): string {
  return s.replace(/[^a-zA-Z0-9]+(.)|^(.)/g, (_, c1, c2) =>
    (c1 || c2 || "").toUpperCase()
  ).replace(/[^a-zA-Z0-9]/g, "");
}

function toClass(name: string): string {
  return pascalCase(name).replace(/^[0-9]+/, "") || "ModItem";
}

// ---------------------------------------------------------------------------
// 1.12.2 generators
// ---------------------------------------------------------------------------

function resolveItemJavaRef(id: string, modId: string, items: ModItem[], blocks: ModBlock[]): string {
  if (id.startsWith("minecraft:")) {
    const vanilla = id.substring("minecraft:".length);
    const blockItems: Record<string, string> = {
      cobblestone: "Blocks.COBBLESTONE",
      stone: "Blocks.STONE",
      iron_ore: "Blocks.IRON_ORE",
      gold_ore: "Blocks.GOLD_ORE",
      diamond_ore: "Blocks.DIAMOND_ORE",
      coal_ore: "Blocks.COAL_ORE",
      sand: "Blocks.SAND",
      gravel: "Blocks.GRAVEL",
      netherrack: "Blocks.NETHERRACK",
      quartz_ore: "Blocks.QUARTZ_ORE",
      cactus: "Blocks.CACTUS",
      clay: "Blocks.CLAY",
      wool: "Blocks.WOOL",
    };
    if (blockItems[vanilla]) return blockItems[vanilla];
    return `Item.getByNameOrId("${id}")`;
  }
  const modItem = items.find(i => `${modId}:${i.item_id}` === id || i.item_id === id);
  if (modItem) {
    return `ModRegistry.${modItem.item_id}`;
  }
  const modBlock = blocks.find(b => `${modId}:${b.block_id}` === id || b.block_id === id);
  if (modBlock) {
    return `Item.getItemFromBlock(ModRegistry.${modBlock.block_id})`;
  }
  return `Item.getByNameOrId("${id}")`;
}

function resolveItemStackJavaRef(id: string, modId: string, items: ModItem[], blocks: ModBlock[]): string {
  if (id.startsWith("minecraft:")) {
    return `new ItemStack(Item.getByNameOrId("${id}"))`;
  }
  const modItem = items.find(i => `${modId}:${i.item_id}` === id || i.item_id === id);
  if (modItem) {
    return `new ItemStack(ModRegistry.${modItem.item_id})`;
  }
  const modBlock = blocks.find(b => `${modId}:${b.block_id}` === id || b.block_id === id);
  if (modBlock) {
    return `new ItemStack(Item.getItemFromBlock(ModRegistry.${modBlock.block_id}))`;
  }
  return `new ItemStack(Item.getByNameOrId("${id}"))`;
}

function gen1122Main(p: ProjectConfig, items: ModItem[], blocks: ModBlock[], recipes: ModRecipe[]): string {
  const cls = toClass(p.display_name);
  const pkg = `${p.package_group}.${p.mod_id}`;
  const smeltingRecipes = recipes.filter(r => r.recipe_type === "smelting");
  const hasSmelting = smeltingRecipes.length > 0;

  const smeltingImports = hasSmelting
    ? `import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.init.Blocks;
import net.minecraftforge.fml.common.registry.GameRegistry;
import ${pkg}.ModRegistry;
`
    : "";

  const smeltingCode = hasSmelting
    ? smeltingRecipes.map(r => {
        const input = r.ingredients["0"] || r.ingredients["a"] || "minecraft:iron_ingot";
        const inputRef = resolveItemJavaRef(input, p.mod_id, items, blocks);
        const outputStack = resolveItemStackJavaRef(r.output_item, p.mod_id, items, blocks);
        const xp = normalizeNum(r.experience, 0.1);
        return `        GameRegistry.addSmelting(${inputRef}, ${outputStack}, ${xp}f);`;
      }).join("\n")
    : "";

  return `package ${pkg};

import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.common.Mod.EventHandler;
import net.minecraftforge.fml.common.event.FMLInitializationEvent;
import net.minecraftforge.fml.common.event.FMLPreInitializationEvent;
import net.minecraftforge.fml.common.event.FMLPostInitializationEvent;
${smeltingImports}import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

@Mod(modid = ${cls}.MODID, name = ${cls}.NAME, version = ${cls}.VERSION, acceptedMinecraftVersions = "[1.12.2]")
public class ${cls} {
    public static final String MODID = "${p.mod_id}";
    public static final String NAME = "${p.display_name}";
    public static final String VERSION = "${p.version}";

    public static Logger logger;

    @EventHandler
    public void preInit(FMLPreInitializationEvent event) {
        logger = LogManager.getLogger(MODID);
        logger.info("{} preInit", NAME);
    }

    @EventHandler
    public void init(FMLInitializationEvent event) {
        logger.info("{} init", NAME);
${smeltingCode}
    }

    @EventHandler
    public void postInit(FMLPostInitializationEvent event) {
        logger.info("{} postInit", NAME);
    }
}
`;
}

function gen1122Item(p: ProjectConfig, item: ModItem): string {
  const cls = toClass(item.item_id) + (item.item_id.endsWith("Item") ? "" : "Item");
  const pkg = `${p.package_group}.${p.mod_id}.items`;
  if (item.is_food) {
    return `package ${pkg};

import net.minecraft.creativetab.CreativeTabs;
import net.minecraft.item.ItemFood;

public class ${cls} extends ItemFood {
    public ${cls}() {
        super(${item.food_healing}, ${normalizeNum(item.food_saturation, 0)}F, false);
        setTranslationKey("${p.mod_id}.${item.item_id}");
        setRegistryName("${item.item_id}");
        setCreativeTab(CreativeTabs.FOOD);
        setMaxStackSize(${item.max_stack_size});
    }
}
`;
  }
  return `package ${pkg};

import net.minecraft.creativetab.CreativeTabs;
import net.minecraft.item.Item;

public class ${cls} extends Item {
    public ${cls}() {
        setTranslationKey("${p.mod_id}.${item.item_id}");
        setRegistryName("${item.item_id}");
        setCreativeTab(CreativeTabs.MISC);
        setMaxStackSize(${item.max_stack_size});
    }
}
`;
}

function gen1122Block(p: ProjectConfig, block: ModBlock): string {
  const cls = toClass(block.block_id) + (block.block_id.endsWith("Block") ? "" : "Block");
  const pkg = `${p.package_group}.${p.mod_id}.blocks`;
  const matMap: Record<string, string> = {
    ROCK: "net.minecraft.block.material.Material.ROCK",
    WOOD: "net.minecraft.block.material.Material.WOOD",
    IRON: "net.minecraft.block.material.Material.IRON",
    GROUND: "net.minecraft.block.material.Material.GROUND",
    GLASS: "net.minecraft.block.material.Material.GLASS",
    CLOTH: "net.minecraft.block.material.Material.CLOTH",
    SAND: "net.minecraft.block.material.Material.SAND",
  };
  const mat = matMap[block.material] || "net.minecraft.block.material.Material.ROCK";
  return `package ${pkg};

import net.minecraft.block.Block;
import net.minecraft.block.material.Material;
import net.minecraft.block.state.IBlockState;
import net.minecraft.creativetab.CreativeTabs;
import net.minecraft.util.BlockRenderLayer;

public class ${cls} extends Block {
    public ${cls}() {
        super(${mat});
        setTranslationKey("${p.mod_id}.${block.block_id}");
        setRegistryName("${block.block_id}");
        setCreativeTab(CreativeTabs.BUILDING_BLOCKS);
        setHardness(${block.hardness}f);
        setResistance(${block.resistance}f);
        setHarvestLevel("${block.harvest_tool}", ${block.harvest_level});
        setLightLevel(${(block.light_level / 15).toFixed(2)}f);
        ${block.is_transparent ? "setLightOpacity(0);" : ""}
    }

    @Override
    public boolean isOpaqueCube(IBlockState state) {
        return ${!block.is_transparent};
    }

    @Override
    public boolean isFullCube(IBlockState state) {
        return ${!block.is_transparent};
    }

    @Override
    public BlockRenderLayer getBlockLayer() {
        return ${block.is_transparent ? "BlockRenderLayer.TRANSLUCENT" : "BlockRenderLayer.SOLID"};
    }
}
`;
}

function gen1122Registry(p: ProjectConfig, items: ModItem[], blocks: ModBlock[]): string {
  const pkg = `${p.package_group}.${p.mod_id}`;
  const itemFields = items.map(i => `    public static ${toClass(i.item_id)}${i.item_id.endsWith("Item") ? "" : "Item"} ${i.item_id} = new ${toClass(i.item_id)}${i.item_id.endsWith("Item") ? "" : "Item"}();`).join("\n");
  const blockFields = blocks.map(b => `    public static ${toClass(b.block_id)}${b.block_id.endsWith("Block") ? "" : "Block"} ${b.block_id} = new ${toClass(b.block_id)}${b.block_id.endsWith("Block") ? "" : "Block"}();`).join("\n");
  const itemRegs = items.map(i => `            ${i.item_id}`).join(",\n");
  const blockItemRegs = blocks.map(b => `            new ItemBlock(${b.block_id}).setRegistryName("${b.block_id}")`).join(",\n");
  const allItemRegs = [itemRegs, blockItemRegs].filter(s => s.length > 0).join(",\n");
  const blockRegs = blocks.map(b => `            ${b.block_id}`).join(",\n");
  const itemModels = items.map(i => `        registerModel(${i.item_id}, 0, "inventory");`).join("\n");
  const blockModels = blocks.map(b => `        registerModel(Item.getItemFromBlock(${b.block_id}), 0, "inventory");`).join("\n");
  const itemImport = items.length > 0 ? `import ${pkg}.items.*;\n` : "";
  const blockImport = blocks.length > 0 ? `import ${pkg}.blocks.*;\n` : "";
  return `package ${pkg};

${itemImport}${blockImport}import net.minecraft.block.Block;
import net.minecraft.item.Item;
import net.minecraft.item.ItemBlock;
import net.minecraftforge.client.event.ModelRegistryEvent;
import net.minecraftforge.event.RegistryEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.common.eventhandler.SubscribeEvent;
import net.minecraftforge.fml.relauncher.Side;
import net.minecraftforge.fml.relauncher.SideOnly;

@Mod.EventBusSubscriber
public class ModRegistry {

${itemFields}
${blockFields}

    @SubscribeEvent
    public static void registerItems(RegistryEvent.Register<Item> event) {
${allItemRegs.length > 0 ? `        event.getRegistry().registerAll(\n${allItemRegs}\n        );` : "        // no items"}
    }

    @SubscribeEvent
    public static void registerBlocks(RegistryEvent.Register<Block> event) {
${blocks.length > 0 ? `        event.getRegistry().registerAll(\n${blockRegs}\n        );` : "        // no blocks"}
    }

    @SubscribeEvent
    @SideOnly(Side.CLIENT)
    public static void registerModels(ModelRegistryEvent event) {
${itemModels}
${blockModels}
    }

    private static void registerModel(Item item, int meta, String variant) {
        net.minecraftforge.client.model.ModelLoader.setCustomModelResourceLocation(item, meta,
            new net.minecraft.client.renderer.block.model.ModelResourceLocation(item.getRegistryName(), variant));
    }
}
`;
}

function gen1122ItemModel(p: ProjectConfig, item: ModItem): string {
  return JSON.stringify({
    parent: "item/generated",
    textures: { layer0: `${p.mod_id}:items/${item.texture_name}` }
  }, null, 2);
}

function gen1122BlockModel(p: ProjectConfig, block: ModBlock): string {
  return JSON.stringify({
    parent: "block/cube_all",
    textures: { all: `${p.mod_id}:blocks/${block.texture_name}` }
  }, null, 2);
}

function gen1122Blockstate(p: ProjectConfig, block: ModBlock): string {
  return JSON.stringify({
    variants: { "normal": { model: `${p.mod_id}:${block.block_id}` } }
  }, null, 2);
}

function gen1122BlockItemModel(p: ProjectConfig, block: ModBlock): string {
  return JSON.stringify({
    parent: `${p.mod_id}:block/${block.block_id}`,
    display: { gui: { rotation: [30, 45, 0], translation: [0, 0, 0], scale: [0.625, 0.625, 0.625] } }
  }, null, 2);
}

function gen1122Recipe(p: ProjectConfig, r: ModRecipe): string {
  if (r.recipe_type === "smelting") {
    const input = r.ingredients["0"] || r.ingredients["a"] || "minecraft:iron_ingot";
    return JSON.stringify({
      type: "minecraft:smelting",
      ingredient: { item: input },
      result: r.output_item,
      experience: normalizeNum(r.experience, 0.1),
      cookingtime: r.cook_time
    }, null, 2);
  }
  if (r.recipe_type === "shapeless") {
    const ings = Object.values(r.ingredients).map(v => ({ item: v }));
    return JSON.stringify({
      type: "minecraft:crafting_shapeless",
      ingredients: ings,
      result: { item: r.output_item, count: r.output_count }
    }, null, 2);
  }
  const keys: Record<string, { item: string }> = {};
  Object.entries(r.ingredients).forEach(([k, v]) => {
    if (k !== " " && v) keys[k] = { item: v };
  });
  return JSON.stringify({
    type: "minecraft:crafting_shaped",
    pattern: r.pattern,
    key: keys,
    result: { item: r.output_item, count: r.output_count }
  }, null, 2);
}

function gen1122Gradle(p: ProjectConfig): string {
  return `buildscript {
    repositories {
        maven { url = 'https://maven.minecraftforge.net' }
        mavenCentral()
    }
    dependencies {
        classpath 'net.minecraftforge.gradle:ForgeGradle:2.3-SNAPSHOT'
    }
}

apply plugin: 'net.minecraftforge.gradle.forge'

version = "${p.version}"
group = "${p.package_group}.${p.mod_id}"
archivesBaseName = "${p.display_name}"

sourceCompatibility = targetCompatibility = '1.8'

minecraft {
        version = "1.12.2-14.23.5.2847"
    runDir = "run"
    mappings = "stable_39"
}

dependencies {
}

processResources {
    inputs.property "version", project.version
    inputs.property "mcversion", project.minecraft.version
    from(sourceSets.main.resources.srcDirs) {
        include 'mcmod.info'
        expand 'version':project.version, 'mcversion':project.minecraft.version
    }
    from(sourceSets.main.resources.srcDirs) {
        exclude 'mcmod.info'
    }
}
`;
}

function gen1122McmodInfo(p: ProjectConfig): string {
  return JSON.stringify([
    {
      modid: p.mod_id,
      name: p.display_name,
      description: p.description,
      version: "${version}",
      mcversion: "${mcversion}",
      authorList: [p.author],
      url: "",
      logoFile: ""
    }
  ], null, 2);
}

function gen1122Lang(p: ProjectConfig, items: ModItem[], blocks: ModBlock[], lang: "en" | "pt"): string {
  const lines: string[] = [];
  if (lang === "pt") {
    items.forEach(i => lines.push(`item.${p.mod_id}.${i.item_id}.name=${translatePt(i.display_name)}`));
    blocks.forEach(b => lines.push(`tile.${p.mod_id}.${b.block_id}.name=${translatePt(b.display_name)}`));
  } else {
    items.forEach(i => lines.push(`item.${p.mod_id}.${i.item_id}.name=${i.display_name}`));
    blocks.forEach(b => lines.push(`tile.${p.mod_id}.${b.block_id}.name=${b.display_name}`));
  }
  return lines.join("\n") + (lines.length > 0 ? "\n" : "");
}

const PT_TRANSLATIONS: Record<string, string> = {
  "Fried Egg": "Ovo Frito",
  "Ovo frito": "Ovo Frito",
  "Ovo Frito": "Ovo Frito",
  "Cooked Egg": "Ovo Cozido",
  "Egg": "Ovo",
  "Golden Egg": "Ovo Dourado",
  "Ruby": "Rubi",
  "Sapphire": "Safira",
  "Copper Ingot": "Lingote de Cobre",
  "Tin Ingot": "Lingote de Estanho",
  "Silver Ingot": "Lingote de Prata",
  "My New Mod": "Meu Novo Mod",
};

function translatePt(name: string): string {
  const exact = PT_TRANSLATIONS[name];
  if (exact) return exact;
  const caseInsensitive = PT_TRANSLATIONS[Object.keys(PT_TRANSLATIONS).find(k => k.toLowerCase() === name.toLowerCase()) || ""];
  return caseInsensitive || name;
}

function build1122(p: ProjectConfig, items: ModItem[], blocks: ModBlock[], recipes: ModRecipe[]): Record<string, string> {
  const files: Record<string, string> = {};
  const base = `${p.package_group.replace(/\./g, "/")}/${p.mod_id}`;
  const resBase = `src/main/resources/assets/${p.mod_id}`;

  files[`src/main/java/${base}/${toClass(p.display_name)}.java`] = gen1122Main(p, items, blocks, recipes);
  files[`src/main/java/${base}/ModRegistry.java`] = gen1122Registry(p, items, blocks);

  items.forEach(i => {
    files[`src/main/java/${base}/items/${toClass(i.item_id)}${i.item_id.endsWith("Item") ? "" : "Item"}.java`] = gen1122Item(p, i);
    files[`${resBase}/models/item/${i.item_id}.json`] = gen1122ItemModel(p, i);
    if (i.custom_texture) {
      files[`${resBase}/textures/items/${i.texture_name || i.item_id}.png`] = i.custom_texture;
    }
  });

  blocks.forEach(b => {
    files[`src/main/java/${base}/blocks/${toClass(b.block_id)}${b.block_id.endsWith("Block") ? "" : "Block"}.java`] = gen1122Block(p, b);
    files[`${resBase}/blockstates/${b.block_id}.json`] = gen1122Blockstate(p, b);
    files[`${resBase}/models/block/${b.block_id}.json`] = gen1122BlockModel(p, b);
    files[`${resBase}/models/item/${b.block_id}.json`] = gen1122BlockItemModel(p, b);
  });

  recipes.forEach(r => {
    if (r.recipe_type === "smelting") return;
    files[`${resBase}/recipes/${r.recipe_id}.json`] = gen1122Recipe(p, r);
  });

  const enLang = gen1122Lang(p, items, blocks, "en");
  const ptLang = gen1122Lang(p, items, blocks, "pt");
  files[`${resBase}/lang/en_us.lang`] = enLang;
  files[`${resBase}/lang/pt_br.lang`] = ptLang;
  files[`${resBase}/lang/en_US.lang`] = enLang;
  files[`${resBase}/lang/pt_BR.lang`] = ptLang;
  files["build.gradle"] = gen1122Gradle(p);
  files["src/main/resources/mcmod.info"] = gen1122McmodInfo(p);
  files["gradle.properties"] = `org.gradle.jvmargs=-Xmx1G -Dfile.encoding=UTF-8\nmod_id=${p.mod_id}\nmod_version=${p.version}\nmc_version=1.12.2\n`;
  files["README.md"] = genReadme(p, "1.12.2");
  return files;
}

// ---------------------------------------------------------------------------
// 1.16.5 generators
// ---------------------------------------------------------------------------

function gen1165Main(p: ProjectConfig): string {
  const cls = toClass(p.display_name);
  const pkg = `${p.package_group}.${p.mod_id}`;
  return `package ${pkg};

import ${pkg}.init.ModItems;
import ${pkg}.init.ModBlocks;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.eventbus.api.IEventBus;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.event.lifecycle.FMLCommonSetupEvent;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

@Mod("${p.mod_id}")
public class ${cls} {
    public static final String MOD_ID = "${p.mod_id}";
    public static final Logger LOGGER = LogManager.getLogger(MOD_ID);

    public ${cls}() {
        IEventBus bus = FMLJavaModLoadingContext.get().getModEventBus();
        bus.addListener(this::setup);

        ModItems.ITEMS.register(bus);
        ModBlocks.BLOCKS.register(bus);
        ModBlocks.ITEMS.register(bus);

        MinecraftForge.EVENT_BUS.register(this);
    }

    private void setup(final FMLCommonSetupEvent event) {
        LOGGER.info("{} setup", MOD_ID);
    }
}
`;
}

function gen1165Items(p: ProjectConfig, items: ModItem[]): string {
  const pkg = `${p.package_group}.${p.mod_id}.init`;
  const hasFood = items.some(i => i.is_food);
  const entries = items.map(i => {
    const group = i.is_food ? "ItemGroup.TAB_FOOD" : "ItemGroup.TAB_MISC";
    let props = `new Item.Properties().tab(${group}).stacksTo(${i.max_stack_size})`;
    if (i.is_food) {
      const nutrition = i.food_healing || 0;
      const sat = normalizeNum(i.food_saturation, 0);
      props += `.food(new Food.Builder().nutrition(${nutrition}).saturationMod(${sat}f).build())`;
    }
    return `    public static final RegistryObject<Item> ${i.item_id.toUpperCase()} = ITEMS.register("${i.item_id}",
        () -> new Item(${props}));`;
  }).join("\n\n");
  const foodImport = hasFood ? "import net.minecraft.item.Food;\n" : "";
  return `package ${pkg};

import ${pkg.replace(".init", "")}.${toClass(p.display_name)};
import net.minecraft.item.Item;
import net.minecraft.item.ItemGroup;
${foodImport}import net.minecraftforge.fml.RegistryObject;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;

public class ModItems {
    public static final DeferredRegister<Item> ITEMS = DeferredRegister.create(ForgeRegistries.ITEMS, ${toClass(p.display_name)}.MOD_ID);

${entries}
}
`;
}

function gen1165Blocks(p: ProjectConfig, blocks: ModBlock[]): string {
  const pkg = `${p.package_group}.${p.mod_id}.init`;
  const matMap: Record<string, string> = {
    ROCK: "net.minecraft.block.material.Material.ROCK",
    WOOD: "net.minecraft.block.material.Material.WOOD",
    IRON: "net.minecraft.block.material.Material.IRON",
    GLASS: "net.minecraft.block.material.Material.GLASS",
    SAND: "net.minecraft.block.material.Material.SAND",
    CLOTH: "net.minecraft.block.material.Material.WOOL",
  };
  const blockEntries = blocks.map(b => {
    const mat = matMap[b.material] || "net.minecraft.block.material.Material.ROCK";
    return `    public static final RegistryObject<Block> ${b.block_id.toUpperCase()} = BLOCKS.register("${b.block_id}",
        () -> new Block(AbstractBlock.Properties.create(${mat})
            .hardnessAndResistance(${b.hardness}f, ${b.resistance}f)
            .harvestLevel(${b.harvest_level})
            .harvestTool(net.minecraftforge.common.ToolType.${b.harvest_tool.toUpperCase()})
            .lightValue(${b.light_level})
            .${b.is_transparent ? "notSolid()" : "solid()"}));`;
  }).join("\n\n");
  const itemEntries = blocks.map(b =>
    `    public static final RegistryObject<Item> ${b.block_id.toUpperCase()}_ITEM = ITEMS.register("${b.block_id}",
        () -> new BlockItem(${b.block_id.toUpperCase()}.get(), new Item.Properties().tab(ItemGroup.TAB_BUILDING_BLOCKS)));`
  ).join("\n\n");
  return `package ${pkg};

import ${pkg.replace(".init", "")}.${toClass(p.display_name)};
import net.minecraft.block.AbstractBlock;
import net.minecraft.block.Block;
import net.minecraft.block.material.Material;
import net.minecraft.item.BlockItem;
import net.minecraft.item.Item;
import net.minecraft.item.ItemGroup;
import net.minecraftforge.fml.RegistryObject;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;

public class ModBlocks {
    public static final DeferredRegister<Block> BLOCKS = DeferredRegister.create(ForgeRegistries.BLOCKS, ${toClass(p.display_name)}.MOD_ID);
    public static final DeferredRegister<Item> ITEMS = DeferredRegister.create(ForgeRegistries.ITEMS, ${toClass(p.display_name)}.MOD_ID);

${blockEntries}

${itemEntries}
}
`;
}

function gen1165ItemModel(p: ProjectConfig, item: ModItem): string {
  return JSON.stringify({
    parent: "item/generated",
    textures: { layer0: `${p.mod_id}:item/${item.texture_name}` }
  }, null, 2);
}

function gen1165BlockModel(p: ProjectConfig, block: ModBlock): string {
  return JSON.stringify({
    parent: "block/cube_all",
    textures: { all: `${p.mod_id}:block/${block.texture_name}` }
  }, null, 2);
}

function gen1165Blockstate(p: ProjectConfig, block: ModBlock): string {
  return JSON.stringify({
    variants: { "": { model: `${p.mod_id}:block/${block.block_id}` } }
  }, null, 2);
}

function gen1165BlockItemModel(p: ProjectConfig, block: ModBlock): string {
  return JSON.stringify({ parent: `${p.mod_id}:block/${block.block_id}` }, null, 2);
}

function gen1165Recipe(p: ProjectConfig, r: ModRecipe): string {
  if (r.recipe_type === "smelting") {
    const input = r.ingredients["0"] || r.ingredients["a"] || "minecraft:iron_ingot";
    return JSON.stringify({
      type: "minecraft:smelting",
      ingredient: { item: input },
      result: r.output_item,
      experience: normalizeNum(r.experience, 0.1),
      cookingtime: r.cook_time
    }, null, 2);
  }
  if (r.recipe_type === "shapeless") {
    const ings = Object.values(r.ingredients).map(v => ({ item: v }));
    return JSON.stringify({
      type: "minecraft:crafting_shapeless",
      ingredients: ings,
      result: { item: r.output_item, count: r.output_count }
    }, null, 2);
  }
  const keys: Record<string, { item: string }> = {};
  Object.entries(r.ingredients).forEach(([k, v]) => {
    if (k !== " " && v) keys[k] = { item: v };
  });
  return JSON.stringify({
    type: "minecraft:crafting_shaped",
    pattern: r.pattern,
    key: keys,
    result: { item: r.output_item, count: r.output_count }
  }, null, 2);
}

function gen1165Gradle(p: ProjectConfig): string {
  return `buildscript {
    repositories {
        maven { url = 'https://maven.minecraftforge.net/' }
        mavenCentral()
    }
    dependencies {
        classpath group: 'net.minecraftforge.gradle', name: 'ForgeGradle', version: '4.1.+', changing: true
    }
}
apply plugin: 'net.minecraftforge.gradle'
apply plugin: 'eclipse'
apply plugin: 'maven-publish'

version = '${p.version}'
group = '${p.package_group}.${p.mod_id}'
archivesBaseName = '${p.display_name}'

sourceCompatibility = targetCompatibility = compileJava.sourceCompatibility = compileJava.targetCompatibility = '1.8'

minecraft {
    mappings channel: 'official', version: '1.16.5'
    runs {
        client {
            workingDirectory project.file('run')
            property 'forge.logging.markers', 'SCAN,REGISTRIES,REGISTRYDUMP'
            property 'forge.logging.console.level', 'debug'
            mods {
                ${p.mod_id} {
                    source sourceSets.main
                }
            }
        }
        server {
            workingDirectory project.file('run')
            property 'forge.logging.markers', 'SCAN,REGISTRIES,REGISTRYDUMP'
            property 'forge.logging.console.level', 'debug'
            mods {
                ${p.mod_id} {
                    source sourceSets.main
                }
            }
        }
    }
}

dependencies {
    minecraft 'net.minecraftforge:forge:1.16.5-36.2.39'
}

jar {
    manifest {
        attributes([
            "Specification-Title": "${p.mod_id}",
            "Specification-Vendor": "${p.author}",
            "Specification-Version": "1",
            "Implementation-Title": project.name,
            "Implementation-Version": "${p.version}",
            "Implementation-Vendor" :"${p.author}",
            "Implementation-Timestamp": new Date().format("yyyy-MM-dd'T'HH:mm:ssZ")
        ])
    }
}
`;
}

function gen1165Lang(p: ProjectConfig, items: ModItem[], blocks: ModBlock[]): string {
  const obj: Record<string, string> = {};
  items.forEach(i => { obj[`item.${p.mod_id}.${i.item_id}`] = i.display_name; });
  blocks.forEach(b => { obj[`block.${p.mod_id}.${b.block_id}`] = b.display_name; });
  obj[`itemGroup.${p.mod_id}`] = p.display_name;
  return JSON.stringify(obj, null, 2);
}

function build1165(p: ProjectConfig, items: ModItem[], blocks: ModBlock[], recipes: ModRecipe[]): Record<string, string> {
  const files: Record<string, string> = {};
  const base = `${p.package_group.replace(/\./g, "/")}/${p.mod_id}`;
  const resBase = `src/main/resources/assets/${p.mod_id}`;
  const dataBase = `src/main/resources/data/${p.mod_id}`;

  files[`src/main/java/${base}/${toClass(p.display_name)}.java`] = gen1165Main(p);
  files[`src/main/java/${base}/init/ModItems.java`] = gen1165Items(p, items);
  files[`src/main/java/${base}/init/ModBlocks.java`] = gen1165Blocks(p, blocks);

  items.forEach(i => {
    files[`${resBase}/models/item/${i.item_id}.json`] = gen1165ItemModel(p, i);
    if (i.custom_texture) {
      files[`${resBase}/textures/item/${i.texture_name || i.item_id}.png`] = i.custom_texture;
    }
  });

  blocks.forEach(b => {
    files[`${resBase}/blockstates/${b.block_id}.json`] = gen1165Blockstate(p, b);
    files[`${resBase}/models/block/${b.block_id}.json`] = gen1165BlockModel(p, b);
    files[`${resBase}/models/item/${b.block_id}.json`] = gen1165BlockItemModel(p, b);
  });

  recipes.forEach(r => {
    files[`${dataBase}/recipes/${r.recipe_id}.json`] = gen1165Recipe(p, r);
  });

  files[`${resBase}/lang/en_us.json`] = gen1165Lang(p, items, blocks);
  files["src/main/resources/pack.mcmeta"] = gen1165PackMcmeta();
  files["build.gradle"] = gen1165Gradle(p);
  files["gradle.properties"] = `org.gradle.jvmargs=-Xmx2G\nmod_id=${p.mod_id}\nmod_version=${p.version}\nmc_version=1.16.5\n`;
  files["README.md"] = genReadme(p, "1.16.5");
  return files;
}

// ---------------------------------------------------------------------------
// 1.20.1 generators
// ---------------------------------------------------------------------------

function gen1201Main(p: ProjectConfig, items: ModItem[], blocks: ModBlock[]): string {
  const cls = toClass(p.display_name);
  const pkg = `${p.package_group}.${p.mod_id}`;
  const foodAccepts = items.filter(i => i.is_food)
    .map(i => `            event.accept(ModItems.${i.item_id.toUpperCase()});`).join("\n");
  const ingredientAccepts = items.filter(i => !i.is_food)
    .map(i => `            event.accept(ModItems.${i.item_id.toUpperCase()});`).join("\n");
  const blockAccepts = blocks.map(b => `            event.accept(ModBlocks.${b.block_id.toUpperCase()}_ITEM);`).join("\n");
  return `package ${pkg};

import ${pkg}.init.ModItems;
import ${pkg}.init.ModBlocks;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.BuildCreativeModeTabContentsEvent;
import net.minecraftforge.eventbus.api.IEventBus;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.event.lifecycle.FMLCommonSetupEvent;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

@Mod("${p.mod_id}")
public class ${cls} {
    public static final String MOD_ID = "${p.mod_id}";
    public static final Logger LOGGER = LogManager.getLogger(MOD_ID);

    public ${cls}() {
        IEventBus modEventBus = FMLJavaModLoadingContext.get().getModEventBus();
        modEventBus.addListener(this::commonSetup);
        modEventBus.addListener(this::addCreative);

        ModItems.ITEMS.register(modEventBus);
        ModBlocks.BLOCKS.register(modEventBus);
        ModBlocks.ITEMS.register(modEventBus);

        MinecraftForge.EVENT_BUS.register(this);
    }

    private void commonSetup(final FMLCommonSetupEvent event) {
        LOGGER.info("{} common setup", MOD_ID);
    }

    private void addCreative(BuildCreativeModeTabContentsEvent event) {
        if (event.getTabKey() == CreativeModeTabs.FOOD_AND_DRINKS) {
${foodAccepts || "            // no food items"}
        }
        if (event.getTabKey() == CreativeModeTabs.INGREDIENTS) {
${ingredientAccepts || "            // no ingredient items"}
        }
        if (event.getTabKey() == CreativeModeTabs.BUILDING_BLOCKS) {
${blockAccepts || "            // no block items"}
        }
    }
}
`;
}

function normalizeNum(v: string | number | undefined | null, fallback = 0): number {
  if (v == null) return fallback;
  const s = String(v).replace(',', '.').trim();
  const n = parseFloat(s);
  return isNaN(n) ? fallback : n;
}

function gen1201Items(p: ProjectConfig, items: ModItem[]): string {
  const pkg = `${p.package_group}.${p.mod_id}.init`;
  const hasFood = items.some(i => i.is_food);
  const entries = items.map(i => {
    let props = `new Item.Properties().stacksTo(${i.max_stack_size})`;
    if (i.is_food) {
      const nutrition = i.food_healing || 0;
      const sat = normalizeNum(i.food_saturation, 0);
      props += `.food(new FoodProperties.Builder().nutrition(${nutrition}).saturationMod(${sat}f).build())`;
    }
    return `    public static final RegistryObject<Item> ${i.item_id.toUpperCase()} = ITEMS.register("${i.item_id}",
        () -> new Item(${props}));`;
  }).join("\n\n");
  const foodImport = hasFood ? "import net.minecraft.world.food.FoodProperties;\n" : "";
  return `package ${pkg};

import ${pkg.replace(".init", "")}.${toClass(p.display_name)};
import net.minecraft.world.item.Item;
${foodImport}import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;

public class ModItems {
    public static final DeferredRegister<Item> ITEMS = DeferredRegister.create(ForgeRegistries.ITEMS, ${toClass(p.display_name)}.MOD_ID);

${entries}
}
`;
}

function gen1201Blocks(p: ProjectConfig, blocks: ModBlock[]): string {
  const pkg = `${p.package_group}.${p.mod_id}.init`;
  const blockEntries = blocks.map(b => {
    return `    public static final RegistryObject<Block> ${b.block_id.toUpperCase()} = BLOCKS.register("${b.block_id}",
        () -> new Block(BlockBehaviour.Properties.of()
            .strength(${b.hardness}f, ${b.resistance}f)
            .requiresCorrectToolForDrops()
            .lightLevel(s -> ${b.light_level})
            ${b.is_transparent ? ".noOcclusion()" : ""}));`;
  }).join("\n\n");
  const itemEntries = blocks.map(b =>
    `    public static final RegistryObject<Item> ${b.block_id.toUpperCase()}_ITEM = ITEMS.register("${b.block_id}",
        () -> new BlockItem(${b.block_id.toUpperCase()}.get(), new Item.Properties()));`
  ).join("\n\n");
  return `package ${pkg};

import ${pkg.replace(".init", "")}.${toClass(p.display_name)};
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;

public class ModBlocks {
    public static final DeferredRegister<Block> BLOCKS = DeferredRegister.create(ForgeRegistries.BLOCKS, ${toClass(p.display_name)}.MOD_ID);
    public static final DeferredRegister<Item> ITEMS = DeferredRegister.create(ForgeRegistries.ITEMS, ${toClass(p.display_name)}.MOD_ID);

${blockEntries}

${itemEntries}
}
`;
}

function gen1201ItemModel(p: ProjectConfig, item: ModItem): string {
  return JSON.stringify({
    parent: "item/generated",
    textures: { layer0: `${p.mod_id}:item/${item.texture_name}` }
  }, null, 2);
}

function gen1201BlockModel(p: ProjectConfig, block: ModBlock): string {
  return JSON.stringify({
    parent: "block/cube_all",
    textures: { all: `${p.mod_id}:block/${block.texture_name}` }
  }, null, 2);
}

function gen1201Blockstate(p: ProjectConfig, block: ModBlock): string {
  return JSON.stringify({
    variants: { "": { model: `${p.mod_id}:block/${block.block_id}` } }
  }, null, 2);
}

function gen1201BlockItemModel(p: ProjectConfig, block: ModBlock): string {
  return JSON.stringify({ parent: `${p.mod_id}:block/${block.block_id}` }, null, 2);
}

function gen1201Recipe(p: ProjectConfig, r: ModRecipe): string {
  if (r.recipe_type === "smelting") {
    const input = r.ingredients["0"] || r.ingredients["a"] || "minecraft:iron_ingot";
    return JSON.stringify({
      type: "minecraft:smelting",
      ingredient: { item: input },
      result: r.output_item,
      experience: normalizeNum(r.experience, 0.1),
      cookingtime: r.cook_time
    }, null, 2);
  }
  if (r.recipe_type === "shapeless") {
    const ings = Object.values(r.ingredients).map(v => ({ item: v }));
    return JSON.stringify({
      type: "minecraft:crafting_shapeless",
      ingredients: ings,
      result: { item: r.output_item, count: r.output_count }
    }, null, 2);
  }
  const keys: Record<string, { item: string }> = {};
  Object.entries(r.ingredients).forEach(([k, v]) => {
    if (k !== " " && v) keys[k] = { item: v };
  });
  return JSON.stringify({
    type: "minecraft:crafting_shaped",
    pattern: r.pattern,
    key: keys,
    result: { item: r.output_item, count: r.output_count }
  }, null, 2);
}

function gen1201MiningTag(p: ProjectConfig, b: ModBlock): string {
  return JSON.stringify({
    replace: false,
    values: [`${p.mod_id}:${b.block_id}`]
  }, null, 2);
}

function gen1201Gradle(p: ProjectConfig): string {
  return `plugins {
    id 'eclipse'
    id 'idea'
    id 'net.minecraftforge.gradle' version '6.0.+'
}

version = '${p.version}'
group = '${p.package_group}.${p.mod_id}'
archivesBaseName = '${p.display_name}'

java.toolchain.languageVersion = JavaLanguageVersion.of(17)

minecraft {
    mappings channel: 'official', version: '1.20.1'
    runs {
        configureEach {
            workingDirectory project.file('run')
            property 'forge.logging.markers', 'REGISTRIES'
            property 'forge.logging.console.level', 'debug'
            mods {
                "${p.mod_id}" {
                    source sourceSets.main
                }
            }
        }
        client {
            property 'forge.enabledGameTestNamespaces', '${p.mod_id}'
        }
        server {
            args '--nogui'
        }
    }
}

sourceSets.main.resources { srcDir 'src/generated/resources' }

dependencies {
    minecraft 'net.minecraftforge:forge:1.20.1-47.2.0'
}

tasks.named('jar', Jar) {
    manifest {
        attributes([
            "Specification-Title": "${p.mod_id}",
            "Specification-Vendor": "${p.author}",
            "Specification-Version": "1",
            "Implementation-Title": project.name,
            "Implementation-Version": "${p.version}",
            "Implementation-Vendor": "${p.author}",
            "Implementation-Timestamp": new Date().format("yyyy-MM-dd'T'HH:mm:ssZ")
        ])
    }
}
`;
}

function gen1201Lang(p: ProjectConfig, items: ModItem[], blocks: ModBlock[]): string {
  const obj: Record<string, string> = {};
  items.forEach(i => { obj[`item.${p.mod_id}.${i.item_id}`] = i.display_name; });
  blocks.forEach(b => { obj[`block.${p.mod_id}.${b.block_id}`] = b.display_name; });
  obj[`itemGroup.${p.mod_id}`] = p.display_name;
  return JSON.stringify(obj, null, 2);
}

function gen1165PackMcmeta(): string {
  return JSON.stringify({
    pack: { description: "Mod resources", pack_format: 6 }
  }, null, 2);
}

function gen1201PackMcmeta(): string {
  return JSON.stringify({
    pack: { description: "Mod resources", pack_format: 15 }
  }, null, 2);
}

function build1201(p: ProjectConfig, items: ModItem[], blocks: ModBlock[], recipes: ModRecipe[]): Record<string, string> {
  const files: Record<string, string> = {};
  const base = `${p.package_group.replace(/\./g, "/")}/${p.mod_id}`;
  const resBase = `src/main/resources/assets/${p.mod_id}`;
  const dataBase = `src/main/resources/data/${p.mod_id}`;

  files[`src/main/java/${base}/${toClass(p.display_name)}.java`] = gen1201Main(p, items, blocks);
  files[`src/main/java/${base}/init/ModItems.java`] = gen1201Items(p, items);
  files[`src/main/java/${base}/init/ModBlocks.java`] = gen1201Blocks(p, blocks);

  items.forEach(i => {
    files[`${resBase}/models/item/${i.item_id}.json`] = gen1201ItemModel(p, i);
    if (i.custom_texture) {
      files[`${resBase}/textures/item/${i.texture_name || i.item_id}.png`] = i.custom_texture;
    }
  });

  blocks.forEach(b => {
    files[`${resBase}/blockstates/${b.block_id}.json`] = gen1201Blockstate(p, b);
    files[`${resBase}/models/block/${b.block_id}.json`] = gen1201BlockModel(p, b);
    files[`${resBase}/models/item/${b.block_id}.json`] = gen1201BlockItemModel(p, b);
    if (b.custom_texture) {
      files[`${resBase}/textures/block/${b.texture_name || b.block_id}.png`] = b.custom_texture;
    }

    if (b.harvest_tool && b.harvest_tool.trim() !== "") {
      files[`${dataBase}/tags/blocks/mineable/${b.harvest_tool}.json`] = gen1201MiningTag(p, b);
      if (b.harvest_level >= 1 && b.harvest_level <= 3) {
        const levelFile = b.harvest_level === 1 ? "needs_stone_tool" : b.harvest_level === 2 ? "needs_iron_tool" : "needs_diamond_tool";
        files[`${dataBase}/tags/blocks/${levelFile}.json`] = gen1201MiningTag(p, b);
      }
    }
  });

  recipes.forEach(r => {
    files[`${dataBase}/recipes/${r.recipe_id}.json`] = gen1201Recipe(p, r);
  });

  files[`${resBase}/lang/en_us.json`] = gen1201Lang(p, items, blocks);
  files["src/main/resources/pack.mcmeta"] = gen1201PackMcmeta();
  files["build.gradle"] = gen1201Gradle(p);
  files["gradle.properties"] = `org.gradle.jvmargs=-Xmx2G\nmod_id=${p.mod_id}\nmod_version=${p.version}\nmc_version=1.20.1\n`;
  files["settings.gradle"] = `pluginManagement {\n    repositories {\n        gradlePluginPortal()\n        maven { url = 'https://maven.minecraftforge.net/' }\n    }\n}\n\nrootProject.name = '${p.display_name}'\n`;
  files["README.md"] = genReadme(p, "1.20.1");
  return files;
}

// ---------------------------------------------------------------------------
// Shared generators
// ---------------------------------------------------------------------------

function genModsToml(p: ProjectConfig): string {
  const loaderVersion = p.mc_version === "1.20.1" ? "[47,)" : "[36,)";
  return `modLoader="javafml"
loaderVersion="${loaderVersion}"
license="MIT"

[[mods]]
modId="${p.mod_id}"
version="${p.version}"
displayName="${p.display_name}"
author="${p.author}"
description='''
${p.description}
'''
`;
}

function genReadme(p: ProjectConfig, version: string): string {
  const javaVersion = version === "1.20.1" ? "17" : "8";
  const gradleVersion = version === "1.12.2" ? "4.9" : version === "1.16.5" ? "6.8.3" : "8.1.1";
  const jdkDetail = version === "1.20.1"
    ? "Forge 1.20.1 requires JDK 17 (64-bit). Forge 1.12.2 and 1.16.5 require JDK 8 (64-bit)."
    : "Forge 1.12.2 and 1.16.5 require JDK 8 (64-bit). Forge 1.20.1 requires JDK 17.";
  const memNote = version === "1.12.2"
    ? "> **Memory note:** gradle.properties is set to `-Xmx1G`. If your computer has limited RAM and the build fails with \"Could not reserve enough space for object heap\", edit gradle.properties and reduce it to `-Xmx768M` or `-Xmx512M`.\n>\n"
    : "";
  return `# ${p.display_name}

A Minecraft Forge mod for Minecraft ${version}.

## Prerequisites

- **Java JDK ${javaVersion} (64-bit)** — a JDK, not a JRE. The compiler (javac) is required.
  - ${jdkDetail}
  - Set the \`JAVA_HOME\` environment variable to your JDK installation directory
    (e.g. \`C:\\Program Files\\Eclipse Adoptium\\jdk-8.0.412.8-hotspot\` on Windows or
    \`/usr/lib/jvm/java-8-openjdk\` on Linux).
  - Add \`%JAVA_HOME%\\bin\` (Windows) or \`$JAVA_HOME/bin\` (Linux/Mac) to your \`PATH\`.
${memNote}
## Build Instructions

1. Install Java JDK ${javaVersion} (64-bit) and set JAVA_HOME
2. Run the setup script to download the Gradle wrapper:
   - **Linux/Mac:** \`sh setup_gradle.sh\`
   - **Windows:** \`setup_gradle.bat\`
   The script will verify that JAVA_HOME is set, that it points to a JDK (not a JRE),
   and that javac is available.
3. Build the mod:
   - **Linux/Mac:** \`./gradlew build\`
   - **Windows:** \`gradlew build\`
4. The compiled JAR will be in \`build/libs/\`

> Note: The first build will download Gradle ${gradleVersion} and the Forge MDK
> (this may take several minutes). Subsequent builds will be much faster.

## Install in Minecraft

1. Install Minecraft Forge for ${version}
2. Copy the JAR from \`build/libs/\` into your Minecraft \`mods/\` folder
3. Launch Minecraft with the Forge profile

## Mod Info

- **Mod ID:** ${p.mod_id}
- **Version:** ${p.version}
- **Author:** ${p.author}
- **Description:** ${p.description}

Generated by ModForge Studio.
`;
}

// ---------------------------------------------------------------------------
// Gradle Wrapper generators
// ---------------------------------------------------------------------------

const GRADLE_VERSIONS: Record<string, string> = {
  "1.12.2": "4.9",
  "1.16.5": "6.8.3",
  "1.20.1": "8.1.1",
};

const GRADLE_TAGS: Record<string, string> = {
  "1.12.2": "v4.9.0",
  "1.16.5": "v6.8.3",
  "1.20.1": "v8.1.1",
};

function getWrapperJarUrl(mcVersion: string): string {
  const tag = GRADLE_TAGS[mcVersion] || "v8.1.1";
  return `https://raw.githubusercontent.com/gradle/gradle/${tag}/gradle/wrapper/gradle-wrapper.jar`;
}

async function fetchWrapperJar(mcVersion: string): Promise<Uint8Array> {
  const gv = GRADLE_VERSIONS[mcVersion] || "8.1.1";
  const url = getWrapperJarUrl(mcVersion);
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Failed to download gradle-wrapper.jar for Gradle ${gv}: HTTP ${resp.status}`);
  }
  const bytes = new Uint8Array(await resp.arrayBuffer());
  if (bytes.length < 1000) {
    throw new Error(`gradle-wrapper.jar for Gradle ${gv} is too small (${bytes.length} bytes), likely invalid`);
  }
  return bytes;
}

function genGradleWrapperProps(mcVersion: string): string {
  const gv = GRADLE_VERSIONS[mcVersion] || "8.1.1";
  return `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-${gv}-bin.zip
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`;
}

function genGradlew(): string {
  return `#!/bin/sh
#
# Gradle start up script for POSIX
#

PRG="$0"
while [ -h "$PRG" ] ; do
    ls=$(ls -ld "$PRG")
    link=$(expr "$ls" : '.*-> \\(.*\\)$')
    if expr "$link" : '/.*' > /dev/null; then
        PRG="$link"
    else
        PRG=$(dirname "$PRG")"/$link"
    fi
done
SAVED="$(pwd)"
cd "$(dirname "$PRG")/" >/dev/null
APP_HOME="$(pwd -P)"
cd "$SAVED" >/dev/null

APP_NAME="Gradle"
APP_BASE_NAME=$(basename "$0")

DEFAULT_JVM_OPTS='"-Xmx64m" "-Xms64m"'

warn () { echo "$*"; }
die () { echo; echo "$*"; echo; exit 1; }

cygwin=false; msys=false; darwin=false; nonstop=false
case "$(uname)" in
  CYGWIN* )   cygwin=true ;;
  Darwin* )   darwin=true ;;
  MSYS* | MINGW* ) msys=true ;;
  NONSTOP* )  nonstop=true ;;
esac

CLASSPATH=$APP_HOME/gradle/wrapper/gradle-wrapper.jar

if [ -n "$JAVA_HOME" ] ; then
    if [ -x "$JAVA_HOME/jre/sh/java" ] ; then
        JAVACMD="$JAVA_HOME/jre/sh/java"
    else
        JAVACMD="$JAVA_HOME/bin/java"
    fi
    if [ ! -x "$JAVACMD" ] ; then
        die "ERROR: JAVA_HOME is set to an invalid directory: $JAVA_HOME"
    fi
else
    JAVACMD="java"
    which java >/dev/null 2>&1 || die "ERROR: JAVA_HOME is not set and no 'java' command could be found in your PATH."
fi

if [ "$cygwin" = "false" ] && [ "$darwin" = "false" ] && [ "$nonstop" = "false" ] ; then
    MAX_FD_LIMIT=$(ulimit -H -n)
    if [ $? -eq 0 ] ; then
        if [ "$MAX_FD" = "maximum" ] || [ "$MAX_FD" = "max" ] ; then
            MAX_FD="$MAX_FD_LIMIT"
        fi
        ulimit -n $MAX_FD
    fi
fi

eval set -- $DEFAULT_JVM_OPTS $JAVA_OPTS $GRADLE_OPTS "-Dorg.gradle.appname=$APP_BASE_NAME" -classpath "$CLASSPATH" org.gradle.wrapper.GradleWrapperMain "$APP_ARGS"

exec "$JAVACMD" "$@"
`;
}

function genGradlewBat(): string {
  return `@rem
@rem Gradle startup script for Windows
@rem

@if "%DEBUG%"=="" @echo off
@rem ##########################################################################
@rem
@rem  Gradle startup script for Windows
@rem
@rem ##########################################################################

@rem Set local scope for the variables with windows NT shell
if "%OS%"=="Windows_NT" setlocal

set DIRNAME=%~dp0
if "%DIRNAME%"=="" set DIRNAME=.
set APP_BASE_NAME=%~n0
set APP_HOME=%DIRNAME%

@rem Resolve any "." and ".." in APP_HOME to make it shorter.
for %%i in ("%APP_HOME%") do set APP_HOME=%%~fi

@rem Add default JVM options here.
set DEFAULT_JVM_OPTS="-Xmx64m" "-Xms64m"

@rem Find java.exe
if defined JAVA_HOME goto findJavaFromJavaHome

set JAVA_EXE=java.exe
%JAVA_EXE% -version >NUL 2>&1
if %ERRORLEVEL% equ 0 goto execute

echo. 1>&2
echo ERROR: JAVA_HOME is not set and no 'java' command could be found in your PATH. 1>&2
exit /b 1

:findJavaFromJavaHome
set JAVA_HOME=%JAVA_HOME:"=%
set JAVA_EXE=%JAVA_HOME%/bin/java.exe

if exist "%JAVA_EXE%" goto execute

echo. 1>&2
echo ERROR: JAVA_HOME is set to an invalid directory: %JAVA_HOME% 1>&2
exit /b 1

:execute
@rem Setup the command line
set CLASSPATH=%APP_HOME%\\gradle\\wrapper\\gradle-wrapper.jar

@rem Execute Gradle
"%JAVA_EXE%" %DEFAULT_JVM_OPTS% %JAVA_OPTS% %GRADLE_OPTS% "-Dorg.gradle.appname=%APP_BASE_NAME%" -classpath "%CLASSPATH%" org.gradle.wrapper.GradleWrapperMain %*

:end
@rem End local scope for the variables with windows NT shell
if %ERRORLEVEL% equ 0 goto mainEnd

:fail
rem Set variable GRADLE_EXIT_CONSOLE if you need the _script_ return code instead of
rem the _cmd.exe /c_ return code!
set EXIT_CODE=%ERRORLEVEL%
if %EXIT_CODE% equ 0 set EXIT_CODE=1
if not ""=="%GRADLE_EXIT_CONSOLE%" exit %EXIT_CODE%
exit /b %EXIT_CODE%

:mainEnd
if "%OS%"=="Windows_NT" endlocal

:omega
`;
}

function genSetupGradleSh(mcVersion: string): string {
  const gv = GRADLE_VERSIONS[mcVersion] || "8.1.1";
  const javaReq = mcVersion === "1.20.1" ? "JDK 17" : "JDK 8";
  const javaReqDetail = mcVersion === "1.20.1"
    ? "Forge 1.20.1 requires JDK 17 (64-bit). Forge 1.12.2 and 1.16.5 require JDK 8 (64-bit)."
    : "Forge 1.12.2 and 1.16.5 require JDK 8 (64-bit). Forge 1.20.1 requires JDK 17.";
  return `#!/bin/bash
# ModForge Studio - Gradle Wrapper Setup
# Minecraft Forge ${mcVersion} / Gradle ${gv}
set -e

WRAPPER_JAR_URL="${getWrapperJarUrl(mcVersion)}"
SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
cd "$SCRIPT_DIR"

echo "=========================================="
echo " ModForge Studio - Gradle Wrapper Setup"
echo " Minecraft Forge ${mcVersion} / Gradle ${gv}"
echo "=========================================="
echo ""

# --- Java / JDK verification ---
echo "Checking Java environment..."
echo ""

# 1. Verify JAVA_HOME is set
if [ -z "$JAVA_HOME" ]; then
    echo "ERROR: JAVA_HOME is not set."
    echo "Please set JAVA_HOME to point to your ${javaReq} installation directory."
    echo ""
    echo "${javaReqDetail}"
    echo ""
    echo "Example (add to ~/.bashrc or ~/.zshrc):"
    echo '  export JAVA_HOME=/path/to/jdk-8'
    echo '  export PATH="$JAVA_HOME/bin:$PATH"'
    exit 1
fi

echo "JAVA_HOME = $JAVA_HOME"

# 2. Reject JRE paths (must be a JDK, not a JRE)
if echo "$JAVA_HOME" | grep -qi '\\bjre\\b'; then
    echo "ERROR: JAVA_HOME points to a JRE, not a JDK:"
    echo "  $JAVA_HOME"
    echo ""
    echo "A JDK is required because it includes javac (the compiler)."
    echo "Please install ${javaReq} and set JAVA_HOME to the JDK directory"
    echo "(the folder that contains bin/javac), not the JRE."
    exit 1
fi

# 3. Verify javac exists inside JAVA_HOME/bin
JAVAC_CMD="$JAVA_HOME/bin/javac"
if [ ! -x "$JAVAC_CMD" ]; then
    echo "ERROR: javac not found at: $JAVAC_CMD"
    echo "JAVA_HOME does not appear to be a valid JDK installation."
    echo ""
    echo "${javaReqDetail}"
    echo ""
    echo "Please set JAVA_HOME to your ${javaReq} directory."
    exit 1
fi

echo "javac found: $JAVAC_CMD"

# 4. Show Java version for confirmation
JAVA_VERSION=$("$JAVA_HOME/bin/java" -version 2>&1 | head -1)
echo "Java version: $JAVA_VERSION"
echo ""
echo "JDK verification passed."
echo ""

# Create wrapper directory
mkdir -p gradle/wrapper

# Download wrapper jar if not present
if [ ! -f "gradle/wrapper/gradle-wrapper.jar" ]; then
    echo "Downloading gradle-wrapper.jar..."
    if command -v curl &> /dev/null; then
        curl -sL -o gradle/wrapper/gradle-wrapper.jar "$WRAPPER_JAR_URL"
    elif command -v wget &> /dev/null; then
        wget -q -O gradle/wrapper/gradle-wrapper.jar "$WRAPPER_JAR_URL"
    else
        echo "ERROR: Neither curl nor wget is available."
        echo "Please download the file manually from:"
        echo "  $WRAPPER_JAR_URL"
        echo "and place it at gradle/wrapper/gradle-wrapper.jar"
        exit 1
    fi
    echo "Download complete."
else
    echo "gradle-wrapper.jar already exists. Skipping download."
fi

# Make gradlew executable
if [ -f "gradlew" ]; then
    chmod +x gradlew
    echo "Made gradlew executable."
fi

echo ""
echo "=========================================="
echo " Setup complete!"
echo "=========================================="
echo ""
echo "You can now build your mod:"
echo "  ./gradlew build"
echo ""
echo "The compiled JAR will be in build/libs/"
echo ""
echo "Note: The first run will download the full Gradle ${gv}"
echo "distribution (this may take a few minutes)."
echo ""
echo "If you get a memory error, edit gradle.properties and reduce"
echo "-Xmx1G to -Xmx768M or -Xmx512M."
`;
}

function genSetupGradleBat(mcVersion: string): string {
  const gv = GRADLE_VERSIONS[mcVersion] || "8.1.1";
  const javaReq = mcVersion === "1.20.1" ? "JDK 17" : "JDK 8";
  const javaReqDetail = mcVersion === "1.20.1"
    ? "Forge 1.20.1 requires JDK 17 (64-bit). Forge 1.12.2 and 1.16.5 require JDK 8 (64-bit)."
    : "Forge 1.12.2 and 1.16.5 require JDK 8 (64-bit). Forge 1.20.1 requires JDK 17.";
  return `@echo off
REM ModForge Studio - Gradle Wrapper Setup
REM Minecraft Forge ${mcVersion} / Gradle ${gv}
setlocal

set SCRIPT_DIR=%~dp0
cd /d "%SCRIPT_DIR%"

set WRAPPER_JAR_URL=${getWrapperJarUrl(mcVersion)}

echo ==========================================
echo  ModForge Studio - Gradle Wrapper Setup
echo  Minecraft Forge ${mcVersion} / Gradle ${gv}
echo ==========================================
echo.

REM --- Java / JDK verification ---
echo Checking Java environment...
echo.

REM 1. Verify JAVA_HOME is set
if "%JAVA_HOME%"=="" (
    echo ERROR: JAVA_HOME is not set.
    echo Please set JAVA_HOME to point to your ${javaReq} installation directory.
    echo.
    echo ${javaReqDetail}
    echo.
    echo Example:
    echo   set JAVA_HOME=C:\\Program Files\\Eclipse Adoptium\\jdk-8.0.412.8-hotspot
    echo   set PATH=%%JAVA_HOME%%\\bin;%%PATH%%
    goto fail
)

echo JAVA_HOME = %JAVA_HOME%

REM 2. Reject JRE paths (must be a JDK, not a JRE)
echo "%JAVA_HOME%" | findstr /I "\\\\jre" >nul
if not errorlevel 1 (
    echo ERROR: JAVA_HOME appears to point to a JRE, not a JDK:
    echo   %JAVA_HOME%
    echo.
    echo A JDK is required because it includes javac ^(the compiler^).
    echo Please install ${javaReq} and set JAVA_HOME to the JDK directory
    echo ^(the folder that contains bin\\javac^), not the JRE.
    goto fail
)

REM 3. Verify javac exists inside %JAVA_HOME%\\bin
set JAVAC_EXE=%JAVA_HOME%\\bin\\javac.exe
if not exist "%JAVAC_EXE%" (
    echo ERROR: javac.exe not found at: %JAVAC_EXE%
    echo JAVA_HOME does not appear to be a valid JDK installation.
    echo.
    echo ${javaReqDetail}
    echo.
    echo Please set JAVA_HOME to your ${javaReq} directory.
    goto fail
)

echo javac found: %JAVAC_EXE%

REM 4. Show Java version for confirmation
echo Found Java:
"%JAVA_HOME%\\bin\\java" -version
echo.
echo JDK verification passed.
echo.

REM Create wrapper directory
if not exist "gradle\\wrapper" mkdir "gradle\\wrapper"

REM Download wrapper jar if not present
if not exist "gradle\\wrapper\\gradle-wrapper.jar" (
    echo Downloading gradle-wrapper.jar...
    powershell -Command "Invoke-WebRequest -Uri '%WRAPPER_JAR_URL%' -OutFile 'gradle\\wrapper\\gradle-wrapper.jar'"
    if errorlevel 1 (
        echo ERROR: Failed to download gradle-wrapper.jar.
        echo Please download it manually from:
        echo   %WRAPPER_JAR_URL%
        echo and place it at gradle\\wrapper\\gradle-wrapper.jar
        goto fail
    )
    echo Download complete.
) else (
    echo gradle-wrapper.jar already exists. Skipping download.
)

echo.
echo ==========================================
echo  Setup complete!
echo ==========================================
echo.
echo You can now build your mod:
echo   gradlew build
echo.
echo The compiled JAR will be in build\\libs\\
echo.
echo Note: The first run will download the full Gradle ${gv}
echo distribution (this may take a few minutes).
echo.
echo If you get a memory error, edit gradle.properties and reduce
echo -Xmx1G to -Xmx768M or -Xmx512M.
goto end

:fail
exit /b 1

:end
endlocal
`;
}

// ---------------------------------------------------------------------------
// Build dispatcher
// ---------------------------------------------------------------------------

function validateProjectData(project: ProjectConfig, items: ModItem[], blocks: ModBlock[], recipes: ModRecipe[]): void {
  const idPattern = /^[a-z0-9_]+$/;
  const packagePattern = /^[a-zA-Z_$][a-zA-Z0-9_$]*(\.[a-zA-Z_$][a-zA-Z0-9_$]*)*$/;
  if (!idPattern.test(project.mod_id)) {
    throw new Error("Invalid mod ID: use only lowercase letters, numbers, and underscores.");
  }
  if (!packagePattern.test(project.package_group)) {
    throw new Error("Invalid Java package: use dot-separated Java identifiers.");
  }
  const contentIds = [...items.map(i => i.item_id), ...blocks.map(b => b.block_id)];
  const duplicates = contentIds.filter((id, index) => contentIds.indexOf(id) !== index);
  if (duplicates.length > 0) {
    throw new Error(`Duplicate item/block IDs: ${[...new Set(duplicates)].join(", ")}`);
  }
  for (const id of [...contentIds, ...recipes.map(r => r.recipe_id)]) {
    if (!idPattern.test(id)) {
      throw new Error(`Invalid content ID "${id}": use only lowercase letters, numbers, and underscores.`);
    }
  }
  for (const item of items) {
    if (!Number.isInteger(item.max_stack_size) || item.max_stack_size < 1 || item.max_stack_size > 64) {
      throw new Error(`Invalid stack size for item "${item.item_id}".`);
    }
  }
}

function buildFiles(project: ProjectConfig, items: ModItem[], blocks: ModBlock[], recipes: ModRecipe[]): Record<string, string> {
  switch (project.mc_version) {
    case "1.12.2": return build1122(project, items, blocks, recipes);
    case "1.16.5": return build1165(project, items, blocks, recipes);
    case "1.20.1": return build1201(project, items, blocks, recipes);
    default: return build1201(project, items, blocks, recipes);
  }
}

// ---------------------------------------------------------------------------
// ZIP builder (stored, no compression for reliability)
// ---------------------------------------------------------------------------

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function concat(arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const result = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) { result.set(a, off); off += a.length; }
  return result;
}

function decodeBase64DataUrl(dataUrl: string): Uint8Array {
  const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function buildZip(files: Record<string, string | Uint8Array>): Uint8Array {
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const [filename, content] of Object.entries(files)) {
    const nameBytes = new TextEncoder().encode(filename);
    let dataBytes: Uint8Array;
    if (content instanceof Uint8Array) {
      dataBytes = content;
    } else if (filename.endsWith(".png") && content.startsWith("data:")) {
      dataBytes = decodeBase64DataUrl(content);
    } else {
      dataBytes = new TextEncoder().encode(content);
    }
    const crc = crc32(dataBytes);

    const local = new Uint8Array(30 + nameBytes.length + dataBytes.length);
    const dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 0, true);
    dv.setUint16(8, 0, true);
    dv.setUint16(10, 0, true);
    dv.setUint16(12, 0, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, dataBytes.length, true);
    dv.setUint32(22, dataBytes.length, true);
    dv.setUint16(26, nameBytes.length, true);
    dv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    local.set(dataBytes, 30 + nameBytes.length);
    chunks.push(local);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cdv = new DataView(cd.buffer);
    cdv.setUint32(0, 0x02014b50, true);
    cdv.setUint16(4, 20, true);
    cdv.setUint16(6, 20, true);
    cdv.setUint16(8, 0, true);
    cdv.setUint16(10, 0, true);
    cdv.setUint16(12, 0, true);
    cdv.setUint16(14, 0, true);
    cdv.setUint32(16, crc, true);
    cdv.setUint32(20, dataBytes.length, true);
    cdv.setUint32(24, dataBytes.length, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint16(30, 0, true);
    cdv.setUint16(32, 0, true);
    cdv.setUint16(34, 0, true);
    cdv.setUint16(36, 0, true);
    cdv.setUint32(38, 0, true);
    cdv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);
    central.push(cd);

    offset += local.length;
  }

  const centralData = concat(central);
  const end = new Uint8Array(22);
  const edv = new DataView(end.buffer);
  edv.setUint32(0, 0x06054b50, true);
  edv.setUint16(4, 0, true);
  edv.setUint16(6, 0, true);
  edv.setUint16(8, Object.keys(files).length, true);
  edv.setUint16(10, Object.keys(files).length, true);
  edv.setUint32(12, centralData.length, true);
  edv.setUint32(16, offset, true);
  edv.setUint16(20, 0, true);

  return concat([...chunks, centralData, end]);
}

function base64Encode(bytes: Uint8Array): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let result = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    result += chars[b1 >> 2];
    result += chars[((b1 & 0x03) << 4) | (b2 >> 4)];
    result += i + 1 < bytes.length ? chars[((b2 & 0x0f) << 2) | (b3 >> 6)] : "=";
    result += i + 2 < bytes.length ? chars[b3 & 0x3f] : "=";
  }
  return result;
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const projectId = url.searchParams.get("projectId");

    if (!projectId) {
      return new Response(JSON.stringify({ error: "projectId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: project, error: pErr } = await supabase
      .from("projects").select("*").eq("id", projectId).maybeSingle();
    if (pErr || !project) {
      return new Response(JSON.stringify({ error: "Project not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: items } = await supabase
      .from("items").select("*").eq("project_id", projectId);
    const { data: blocks } = await supabase
      .from("blocks").select("*").eq("project_id", projectId);
    const { data: recipes } = await supabase
      .from("recipes").select("*").eq("project_id", projectId);

    const projectConfig: ProjectConfig = {
      mod_id: project.mod_id,
      display_name: project.display_name,
      version: project.version,
      author: project.author,
      package_group: project.package_group,
      description: project.description,
      mc_version: project.mc_version,
    };

    validateProjectData(
      projectConfig,
      (items || []) as ModItem[],
      (blocks || []) as ModBlock[],
      (recipes || []) as ModRecipe[],
    );

    const files = buildFiles(
      projectConfig,
      (items || []) as ModItem[],
      (blocks || []) as ModBlock[],
      (recipes || []) as ModRecipe[],
    );

    // Add mods.toml for 1.16.5/1.20.1
    if (projectConfig.mc_version !== "1.12.2") {
      files["src/main/resources/META-INF/mods.toml"] = genModsToml(projectConfig);
    }

    // Add Gradle wrapper files and setup scripts
    files["gradle/wrapper/gradle-wrapper.properties"] = genGradleWrapperProps(projectConfig.mc_version);
    files["gradlew"] = genGradlew();
    files["gradlew.bat"] = genGradlewBat();
    files["setup_gradle.sh"] = genSetupGradleSh(projectConfig.mc_version);
    files["setup_gradle.bat"] = genSetupGradleBat(projectConfig.mc_version);

    // Fetch the real gradle-wrapper.jar binary for the target Gradle version
    const wrapperJar = await fetchWrapperJar(projectConfig.mc_version);
    const allFiles: Record<string, string | Uint8Array> = { ...files };
    allFiles["gradle/wrapper/gradle-wrapper.jar"] = wrapperJar;

    const zipBytes = buildZip(allFiles);
    const base64 = base64Encode(zipBytes);

    return new Response(JSON.stringify({
      projectId,
      mcVersion: projectConfig.mc_version,
      fileCount: Object.keys(allFiles).length,
      files: Object.keys(allFiles),
      zip: base64,
      filename: `${projectConfig.mod_id}-${projectConfig.version}-mc${projectConfig.mc_version}.zip`,
    }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
