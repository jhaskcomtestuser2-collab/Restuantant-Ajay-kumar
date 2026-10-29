import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CATEGORY_CONFIG = [
  ["VEG CHINESE STARTERS", true, "/food/sizzler.jpg", 18],
  ["NON-VEG CHINESE STARTERS", false, "/food/sizzler.jpg", 20],
  ["INDIAN STARTERS", true, "/food/sizzler.jpg", 18],
  ["SOUPS", true, "/food/sizzler.jpg", 12],
  ["VEG TANDOOR STARTERS", true, "/food/sizzler.jpg", 22],
  ["NON-VEG TANDOOR STARTERS", false, "/food/sizzler.jpg", 25],
  ["SIGNATURE COMBOS", true, "/food/sizzler.jpg", 22],
  ["VEG MAIN COURSE", true, "/food/sizzler.jpg", 22],
  ["DAL", true, "/food/sizzler.jpg", 18],
  ["EGG SPECIALITIES", false, "/food/sizzler.jpg", 20],
  ["CHICKEN SPECIALITIES", false, "/food/sizzler.jpg", 25],
  ["MUTTON SPECIALITIES", false, "/food/sizzler.jpg", 30],
  ["BREAD BASKET", true, "/food/sizzler.jpg", 10],
  ["BIRYANI", true, "/food/sizzler.jpg", 25],
  ["NOODLES", true, "/food/sizzler.jpg", 18],
  ["RICE & PULAO", true, "/food/sizzler.jpg", 18],
  ["ROLLS", true, "/food/burger.jpg", 15],
  ["MAGGI", true, "/food/sizzler.jpg", 12],
  ["PASTA", true, "/food/sizzler.jpg", 20],
  ["LIGHT BITES", true, "/food/sizzler.jpg", 8],
  ["SHAKES", true, "/food/drinks.jpg", 8],
  ["COFFEE & HOT DRINKS", true, "/food/coffee.jpg", 8],
  ["MOCKTAILS", true, "/food/drinks.jpg", 8],
  ["DESSERTS & ICE CREAM", true, "/food/coffee.jpg", 8],
];

const slugify = (value) => String(value)
  .normalize("NFKD")
  .toLowerCase()
  .replace(/&/g, " and ")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");

const titleCase = (value) => value.toLowerCase().replace(/\b\w/g, (character) => character.toUpperCase());

export const DEFAULT_MENU_CATEGORIES = CATEGORY_CONFIG.map(([name], index) => ({
  id: `official-category-${slugify(name)}`,
  name: titleCase(name),
  source_heading: name,
  aliases: [],
  display_order: index + 1,
  is_active: true,
}));

const configByHeading = new Map(CATEGORY_CONFIG.map((config, index) => [config[0], {
  category: DEFAULT_MENU_CATEGORIES[index],
  defaultVegetarian: config[1],
  imageUrl: config[2],
  prepTimeMinutes: config[3],
}]));

const sourcePath = path.join(path.dirname(fileURLToPath(import.meta.url)), "z-cafe-official-menu.txt");
const sourceLines = fs.readFileSync(sourcePath, "utf8").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
const itemPattern = /^(.*?)\s+(Ask our team|■\d+(?:\s*\/\s*■\d+)?)$/;
const nonVegetarianPattern = /\b(chicken|fish|egg|mutton|meat|murgh|non-veg)\b/i;

let currentPage = 1;
let currentConfig = null;
const categoryOrder = new Map();

export const DEFAULT_MENU_ITEMS = [];

for (const line of sourceLines) {
  const pageMatch = line.match(/^PAGE\s+(\d+)$/);
  if (pageMatch) {
    currentPage = Number(pageMatch[1]);
    continue;
  }
  if (configByHeading.has(line)) {
    currentConfig = configByHeading.get(line);
    continue;
  }

  const itemMatch = line.match(itemPattern);
  if (!itemMatch || !currentConfig) throw new Error(`Unparsed official menu line: ${line}`);

  const sourceName = itemMatch[1].trim();
  const priceText = itemMatch[2];
  const priceValues = [...priceText.matchAll(/\d+/g)].map((match) => Number(match[0]));
  const asksTeam = priceText === "Ask our team";
  const subjectToAvailability = /\(subject to availability\)/i.test(sourceName);
  const hasDryGravyOptions = /\(Dry \/ Gravy\)/i.test(sourceName);
  const displayName = sourceName
    .replace(/\s*\(subject to availability\)/i, "")
    .replace(/\s*\(Dry \/ Gravy\)/i, "")
    .trim();
  const containsVegAndNonVeg = /Veg \/ Non-Veg/i.test(sourceName);
  const isVegetarian = containsVegAndNonVeg
    ? false
    : (nonVegetarianPattern.test(sourceName) ? false : currentConfig.defaultVegetarian);
  const displayOrder = (categoryOrder.get(currentConfig.category.id) || 0) + 1;
  categoryOrder.set(currentConfig.category.id, displayOrder);

  let variants = [];
  if (hasDryGravyOptions && priceValues[0]) {
    variants = [
      { id: "style-dry", name: "Dry", price: priceValues[0] },
      { id: "style-gravy", name: "Gravy", price: priceValues[0] },
    ];
  } else if (priceValues.length === 2) {
    variants = [
      { id: "option-regular", name: "Regular", price: priceValues[0] },
      { id: "option-special", name: "Special", price: priceValues[1] },
    ];
  }

  const availabilityNote = subjectToAvailability ? " Subject to availability." : "";
  const pricingNote = asksTeam ? " Price and availability must be confirmed with our team." : "";
  DEFAULT_MENU_ITEMS.push({
    id: `official-item-${slugify(currentConfig.category.name)}-${slugify(sourceName)}`,
    category_id: currentConfig.category.id,
    name: displayName,
    source_name: sourceName,
    description: `${displayName} from our ${currentConfig.category.name} selection.${availabilityNote}${pricingNote}`.trim(),
    price: priceValues[0] || 0,
    price_label: asksTeam ? "Ask our team" : priceValues.map((price) => `₹${price}`).join(" / "),
    price_status: asksTeam ? "ask_team" : "fixed",
    dietary_type: containsVegAndNonVeg ? "veg_and_non_veg" : (isVegetarian ? "vegetarian" : "non_vegetarian"),
    image_url: currentConfig.imageUrl,
    is_vegetarian: isVegetarian,
    is_available: !asksTeam,
    display_order: displayOrder,
    prep_time_minutes: currentConfig.prepTimeMinutes,
    variants,
    addons: [],
    is_chef_special: currentConfig.category.source_heading === "SIGNATURE COMBOS",
    source_page: currentPage,
  });
}

export const DEFAULT_MENU_METADATA = {
  source: "official-z-cafe-menu-transcription-v1",
  pricing_note: "Prices are transcribed from the supplied Z CAFE & RESTRO menu. Items marked Ask our team are stored but disabled for ordering until a price is confirmed.",
};
