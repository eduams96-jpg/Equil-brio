'use strict';
const kit=require('./ui/kit.cjs');
function priceLabel({per,label},hidden){const text=kit.money(Math.round(per*100),hidden);return (per>0&&per<.01&&!hidden?'&lt; '+kit.money(1):text)+'/'+kit.escape(label);}
module.exports={priceLabel};
