import {photoAnchors} from './recipe-photo-anchors.js';
import {tiles,shortName} from './ingredient-tiles.js';
const posterNames = new Map([
  ['alcohol-free distilled white vinegar', 'White vinegar'],
  ['boneless smoked herring, chilled', 'Smoked herring'],
  ['dried wheat noodles without egg', 'Wheat noodles'],
  ['ready-baked plain flatbread base', 'Flatbread'],
  ['salted white fish for desalting', 'Salted white fish'],
]);
export function posterIngredients(items) {
  const food = items.filter(item => item.amount > 0 && !/^(tap )?water$/i.test(item.name));
  const pictured = food.map(item => {
    const label = shortName(item.name);
    const key = label.toLowerCase();
    return {item, label: posterNames.get(key) || label, tile: tiles.get(key)};
  });
  const main = entry => !['g', 'ml'].includes(entry.item.unit) || entry.item.amount >= 12;
  const photos = pictured.filter(entry => entry.tile);
  // A future recipe can still show its real ingredients before photographs are added.
  const pool = photos.length ? photos : pictured;
  return [...pool.filter(main), ...pool.filter(entry => !main(entry))].slice(0, 5);
}

const slots = ['upper-left', 'upper-right', 'lower-left', 'lower-right', 'upper-middle'];
export function ingredientPoster({recipe, title, image, caption, entries, servings}, esc, quantity) {
  const dal = recipe.id === 'draft-dal-tadka';
  const thumb = tile => {
    if (!tile) return '';
    const sheet = tile.group ? 'recipe-textures-' + tile.group : 'recipe-ingredient-photos';
    const x = tile.position % 4 * 100 / 3;
    const y = Math.floor(tile.position / 4) * 100 / 3;
    return '<span class="poster-frame" aria-hidden="true"><i style="background-image:url(/ingredients/'+sheet+'.webp);background-position:'+x+'% '+y+'%"></i></span>';
  };
  const src = dal && image === '/recipes/draft-dal-tadka.webp' ? '/recipes/poster-dal-tadka.webp' : image;
  const anchors = photoAnchors.get(src);
  const points = entries.map(({item}) => anchors?.[item.id]);
  const defaultSlots = entries.length === 2 ? [0,3,1,2,4] : [0,1,2,3,4];
  const available = defaultSlots.filter(slot => !points.some(point => point?.[0] === slot));
  const notes = Array(5).fill('');
  entries.forEach(({item, label, tile}, index) => {
    const point = points[index];
    const slotIndex = point ? point[0] : available.shift();
    const anchor = point ? ' data-anchor-x="'+point[1]+'" data-anchor-y="'+point[2]+'"' : '';
    notes[slotIndex] = '<div class="poster-note '+slots[slotIndex]+'" data-slot="'+slotIndex+'"'+anchor+'>'+thumb(tile)+
      '<strong data-ingredient-name="'+esc(item.name)+'">'+esc(label)+'</strong><small>'+quantity(item.amount*servings)+' '+esc(item.unit)+'</small></div>';
  });
  const plate = '<div class="visual-dish'+(src==='/recipes/poster-dal-tadka.webp'?' dish-cutout':' dish-crop')+'"><img src="'+esc(src)+'" alt="'+esc(title)+'"></div>';
  return '<recipe-ingredient-poster class="recipe-ingredient-board" data-recipe="'+esc(recipe.id)+'">'+
    '<div class="poster-scene" role="group" aria-label="Featured ingredients">'+
      '<svg class="poster-wires" aria-hidden="true" focusable="false"></svg>'+
      '<div class="poster-column poster-left">'+notes[0]+notes[2]+'</div>'+
      '<div class="poster-column poster-center">'+notes[4]+plate+'</div>'+
      '<div class="poster-column poster-right">'+notes[1]+notes[3]+'</div></div>'+
    '<footer><span class="poster-brand">Mealday</span>'+esc(caption)+'</footer></recipe-ingredient-poster>';
}

// Read the rendered frame edges so the leaders meet the meal even when names wrap or text is enlarged.
export function registerIngredientPoster() {
  if (typeof customElements === 'undefined' || typeof ResizeObserver === 'undefined') return;
  customElements.define('recipe-ingredient-poster', class extends HTMLElement {
    connectedCallback() {
      this.observer = new ResizeObserver(() => this.draw());
      this.observer.observe(this);
      for (const note of this.querySelectorAll('.poster-note')) this.observer.observe(note);
    }
    disconnectedCallback() { this.observer.disconnect(); }
    draw() {
      const scene = this.querySelector('.poster-scene');
      if (!scene) return;
      const bounds = scene.getBoundingClientRect();
      const plate = scene.querySelector('.visual-dish').getBoundingClientRect();
      const svg = scene.querySelector('.poster-wires');
      const paths = [];
      for (const note of scene.querySelectorAll('.poster-note[data-anchor-x]')) {
        const i = Number(note.dataset.slot);
        const middle = i === 4, left = i === 0 || i === 2;
        const frame = (note.querySelector('.poster-frame') || note).getBoundingClientRect();
        const x = (middle ? frame.left + frame.width/2 : left ? frame.right : frame.left) - bounds.left;
        const y = (middle ? note.getBoundingClientRect().bottom : frame.top + frame.height/2) - bounds.top;
        const px = Number(note.dataset.anchorX), py = Number(note.dataset.anchorY);
        const endX = plate.left - bounds.left + px * plate.width;
        const endY = plate.top - bounds.top + py * plate.height;
        // Route the upper side leaders around the label above the compact plate.
        const inset = i < 2 ? -4 : plate.width * .08;
        const elbowX = middle ? x : (left ? plate.left + inset : plate.right - inset) - bounds.left;
        paths.push('<path d="M '+x+' '+y+' H '+elbowX+' V '+endY+' H '+endX+'"/><rect x="'+(endX-2)+'" y="'+(endY-2)+'" width="4" height="4"/>');
      }
      svg.innerHTML = paths.join('');
    }
  });
}
