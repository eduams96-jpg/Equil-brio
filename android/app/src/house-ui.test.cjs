'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),UI=require('./house-ui.cjs');
const {Casa}=require('../../shared/house.cjs');
test('Preços em gramas, mililitros e centilitros comparam em kg/L sem arredondar para zero',()=>{
  for(const [unit,price,packageQty,expected] of [['g',2.5,500,/5,00\s*€\/kg/],['ml',3,750,/4,00\s*€\/L/],['cl',2,50,/4,00\s*€\/L/],['un',2,4,/0,50\s*€\/un/]]){
    assert.match(UI.priceLabel(Casa.offerComparison({price,packageQty},unit),false),expected);
  }
  assert.match(UI.priceLabel({per:.001,label:'un'},false),/^&lt; 0,01\s*€\/un$/);
});
