import {test} from 'node:test';
import assert from 'node:assert/strict';
import {flowerSVG,cardFaceSVG,cardBackSVG,suits,ranks,zodiac,icons,spriteSVG,glyphSVG} from './game-graphics.mjs';

test('flower: every progress value for every length in the current dictionary',()=>{
 let count=0;
 for(let n=3;n<=19;n++) for(let open=0;open<=n;open++){
  const svg=flowerSVG(n,open);
  assert.equal((svg.match(/data-petal=/g)||[]).length,n);
  assert.equal((svg.match(/fill="#A071A5"/g)||[]).length,open);
  assert.equal((svg.match(/fill="#E4D1E5"/g)||[]).length,n-open);
  assert.ok(svg.includes(`data-long="${n>=12}"`));
  count++;
 }
 assert.equal(count,204);
 assert.throws(()=>flowerSVG(7,8),RangeError);
 assert.throws(()=>flowerSVG(0,0),RangeError);
});
test('36 unique cards, two visible rank labels, no information on closed back',()=>{
 let values=[];
 for(const suit of Object.keys(suits))for(const rank of ranks){
  const svg=cardFaceSVG(rank,suit);
  assert.equal((svg.match(/<text /g)||[]).length,2);
  assert.ok(svg.includes(`aria-label="${rank}, ${suits[suit].name}"`));
  values.push(svg);
 }
 assert.equal(new Set(values).size,36);
 assert.ok(cardBackSVG().includes('Закрытая карта'));
 assert.throws(()=>cardFaceSVG('1','spades'),RangeError);
 assert.throws(()=>cardFaceSVG('6','unknown'),RangeError);
});
test('all glyphs are unique, 42 symbols in sprite',()=>{
 let ids=[...Object.keys(suits).map(x=>'suit-'+x),...Object.keys(zodiac).map(x=>'zodiac-'+x),...Object.keys(icons).map(x=>'icon-'+x)];
 const sprite=spriteSVG();
 assert.equal(ids.length,42);
 assert.equal(new Set(ids).size,42);
 for(const id of ids){
  assert.ok(sprite.includes(`id="${id}"`));
  assert.ok(glyphSVG(id).includes('viewBox="0 0 24 24"'));
 }
 assert.equal((sprite.match(/<symbol /g)||[]).length,42);
});
