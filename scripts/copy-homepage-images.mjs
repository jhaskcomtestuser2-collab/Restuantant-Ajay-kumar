import fs from 'node:fs';
import path from 'node:path';

const srcDir = 'C:/Users/prasa/.gemini/antigravity/brain/eb3aa3f5-c718-4438-ab8c-f4702a0b27a1';
const destDir = path.resolve('public/food');

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

const files = fs.readdirSync(srcDir);
console.log('Brain files:', files);

for (const file of files) {
  if (file.endsWith('.jpg') || file.endsWith('.png')) {
    const src = path.join(srcDir, file);
    if (file.startsWith('tandoori_starters')) {
      fs.copyFileSync(src, path.join(destDir, 'tandoor-starters.jpg'));
      fs.copyFileSync(src, path.join(destDir, 'sizzler.jpg'));
      console.log('Copied tandoor-starters.jpg and sizzler.jpg');
    } else if (file.startsWith('chinese_favourites')) {
      fs.copyFileSync(src, path.join(destDir, 'chinese-favourites.jpg'));
      fs.copyFileSync(src, path.join(destDir, 'menu-chinese.png'));
      console.log('Copied chinese-favourites.jpg and menu-chinese.png');
    } else if (file.startsWith('coffee_hot_drinks')) {
      fs.copyFileSync(src, path.join(destDir, 'coffee-hot-drinks.jpg'));
      fs.copyFileSync(src, path.join(destDir, 'coffee.jpg'));
      console.log('Copied coffee-hot-drinks.jpg and coffee.jpg');
    } else if (file.startsWith('shakes_mocktails')) {
      fs.copyFileSync(src, path.join(destDir, 'shakes-mocktails.jpg'));
      fs.copyFileSync(src, path.join(destDir, 'drinks.jpg'));
      console.log('Copied shakes-mocktails.jpg and drinks.jpg');
    }
  }
}
console.log('Done copying images!');

