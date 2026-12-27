// Stable ingredient identifiers only. Approved results and filters still come from Mealday.
import {writeFile} from 'node:fs/promises';
import {recipeCatalogue,recipeIngredients} from '../dist/api.js';
import {legacyRecipes} from '../server/legacy-recipes.mjs';
import {dinnerCoverageDocuments} from '../server/dinner-coverage.mjs';
const all=[...recipeCatalogue.values(),...legacyRecipes,...dinnerCoverageDocuments(recipeIngredients).map(d=>d.data)];
const names=Object.fromEntries(Object.entries(recipeIngredients).map(([id,item])=>[id,item.name]));
const ids=Object.fromEntries(all.map(r=>[r.id,r.items.map(i=>i[0])]));
await writeFile(new URL('../dist/food-index.js',import.meta.url),'export default '+JSON.stringify({names,ids})+';\n');
