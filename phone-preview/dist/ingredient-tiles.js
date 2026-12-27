// Each row follows the photograph positions in its 4-by-4 ingredient sheet.
const sheets = [
  [
    'Paneer', 'Bell pepper', 'Tomatoes|Tomato', 'Cucumber',
    'Whole-wheat roti', 'Onion|Onions|Red onion', 'Garlic|Fresh garlic', 'Basmati rice',
    'Yellow split lentils|Split moong dal|Yellow Moong Dal', 'Chickpeas', 'Chicken breast', 'Eggs|Whole eggs',
    'Carrots|Carrot', 'Green peas|Frozen green peas', 'Potatoes|Potato', 'Plain yogurt|Curd',
  ],
  [
    'Red lentils', 'Lemon', 'Arabic pita bread', 'Dried lime',
    'Regag bread', 'Cooked fava beans', 'White fish fillet', 'Spinach|Spinach leaves',
    'Tahini', 'Bread', 'Pitted dates', 'Wheat flour|Whole wheat flour',
    'Chickpea flour|Gram flour', 'Courgette', 'Lean minced beef', 'Rice flour',
  ],
  [
    'Bulgur wheat', 'Brown lentils|Canned brown lentils', 'Canned white beans', 'Button mushrooms',
    'Fresh milk', 'Cabbage', 'Lean beef strips', 'Aubergine|Brinjal|Eggplant',
    'Oats|Instant oats', 'Red bell pepper', 'Fresh coconut|Coconut', 'Boneless lamb shoulder',
    'Tortilla wraps', 'Green bell pepper', 'Coconut milk', 'Tuna',
  ],
  [
    'Cauliflower', 'Boneless chicken thighs', 'Peeled pumpkin', 'Cheddar cheese',
    'Plain labneh', 'Wheat semolina|Sooji', 'Parsley', 'Wheat couscous',
    'Tofu', 'Flattened rice|Poha', 'Methi leaves', 'Wheat vermicelli|Semiya',
    'Radishes|Mooli/ Mullangi', 'Okra|Bhindi', 'Raw peeled shrimp', 'Yellow bell pepper',
  ],
  [
    'Ground cumin|Cumin powder', 'Ground turmeric|Turmeric powder', 'Olive oil|Extra virgin olive oil', 'Cumin seeds',
    'Fresh ginger|Ginger', 'Coriander leaves|Coriander (Dhania) Leaves', 'Green chillies|Green chilli|Green chili|Green chilies', 'Red chilli powder|Red chili powder',
    'Canned kidney beans', 'Canned black-eyed beans', 'Canned sweetcorn', 'Sweet potatoes',
    'Garam masala|Garam masala powder', 'Mustard seeds', 'Ground black pepper|Black pepper powder', 'Jowar flour',
  ],
  [
    'Green beans', 'Wheat filo pastry sheets', 'Cooked rice', 'Cooked rice string hoppers',
    'Black urad dal', 'Cooked rice and coconut puttu', 'Cooked rice appam', 'Boneless mackerel fillets',
    'Lamb chops', 'Fresh live mussels in shells', 'Beef liver', 'Dried wheat noodles without egg',
    'Mint leaves', 'Dessicated coconut', 'Arhar dal', 'Walnut kernels',
  ],
  [
    'Whole-wheat bread|Whole Wheat Brown Bread', 'Plain qishta cream', 'Honey', 'Raw almonds',
    'Unsweetened oat drink', 'Hulled whole wheat for harees', 'Khameer bread', 'Salt|Fine salt',
    'Zaatar with sesame', 'Pitted green olives', 'White Urad Dal', 'Rice',
    'Coconut oil', 'Dry red chillies|Dry red chilli', 'Ghee', 'Ground cardamom',
  ],
  [
    'Stewing beef', 'Minced lamb', 'Ridge Gourd', 'Pasta',
    'Pure date syrup', 'Green moong dal', 'Bottle gourd', 'Mooli Ke Patte|Radish leaves',
    'Coarse cracked wheat', 'Cracked freekeh wheat', 'Boneless goat meat', 'Raw beef sausages',
    'Ready-baked plain flatbread base', 'Quick-cooking barley flakes', 'Quick-cooking millet flakes', 'Chia seeds',
  ],
  [
    'Dill leaves', 'Masoor dal', 'Parwal', 'Ragi flour',
    'Quinoa', 'Homemade tomato puree', 'Green Moong Sprouts', 'Shallots',
    'All Purpose Flour', 'Methi Seeds', 'Camel stewing meat', 'Salted white fish for desalting',
    'Jameed', 'Sea bream fillets', 'Beef steak', 'Dried soy mince',
  ],
  [
    'Leeks', 'Boneless smoked herring, chilled', 'Dry elbow macaroni', 'Cooked chicken breast, chilled',
    'Fresh boneless sardine fillets', 'Quick-cooking small sago pearls', 'Orange', 'Lean lamb leg strips',
    'Jarred grape leaves in brine', 'Saffron threads', 'Ajwain', 'Sunflower Oil',
    'Sugar', 'Basmati rice', 'Tomatoes|Tomato', 'Onion|Onions|Red onion',
  ],
  [
    'Buttermilk', 'Fenugreek|Methi Seeds', 'Butter', 'Fresh cooking cream',
    'Spring onions', 'Rocket leaves', 'Pine nuts', 'Soy sauce with wheat',
    'Ground cinnamon', 'Coriander powder', 'Sweet paprika', 'Dried thyme',
    'Ground sumac', 'Pure pomegranate molasses', 'Vegan harissa chilli paste', 'Alcohol-free distilled white vinegar',
  ],
];

function shortName(name) {
  return name.replace(/^(?:(?:ready-made|ready-to-eat|halal-labelled|egg- and dairy-free) )+/i, '')
    .replace(/ \([^()]+\)$/g, '').trim();
}
const tiles = new Map();
sheets.forEach((sheet, group) => sheet.forEach((aliases, position) => {
  for (const name of aliases.split('|')) tiles.set(name.toLowerCase(), {group, position});
}));
export {tiles,shortName};

export function photoTile(name){
  const tile=tiles.get(shortName(name).toLowerCase());
  if(!tile)return '';
  const file=tile.group?'recipe-textures-'+tile.group:'recipe-ingredient-photos';
  const x=tile.position%4*100/3,y=Math.floor(tile.position/4)*100/3;
  return '<span class="ingredient-image grocery-tile" aria-hidden="true" style="background-image:url(/ingredients/'+file+'.webp);background-position:'+x+'% '+y+'%"></span>';
}
