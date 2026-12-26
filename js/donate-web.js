'use strict';
const A={
BTC:{label:'Bitcoin (BTC)',network:'Bitcoin',address:'bc1qwff0w255pr4qy5lunl6hjfdqew2r40c53c0vhg',qr:'bitcoin.png'},
ETH:{label:'Ethereum (ETH)',network:'Ethereum',address:'0x849196dAD45384a9980dCdFd3b9FD140E3340B6f',qr:'evm.png'},
USDT:{label:'Tether (USDT)',networks:[{id:'ethereum',label:'Ethereum',standard:'ERC-20',address:'0x849196dAD45384a9980dCdFd3b9FD140E3340B6f',qr:'evm.png'},{id:'tron',label:'Tron',standard:'TRC-20',address:'TDtuZcbPjNQhdgbhDRxZAnnLaQhmbU5DQA',qr:'tron.png'},{id:'bsc',label:'BNB Smart Chain',standard:'BEP-20',address:'0x849196dAD45384a9980dCdFd3b9FD140E3340B6f',qr:'evm.png'}]},
USDC:{label:'USD Coin (USDC)',networks:[{id:'ethereum',label:'Ethereum',standard:'ERC-20',address:'0x849196dAD45384a9980dCdFd3b9FD140E3340B6f',qr:'evm.png'},{id:'solana',label:'Solana',standard:'SPL',address:'4iXjSrbTowG9urmkbUJJAtbqHVtThpaJ58ZftFNr3PPC',qr:'solana.png'}]},
BNB:{label:'BNB',network:'BNB Smart Chain',address:'0x849196dAD45384a9980dCdFd3b9FD140E3340B6f',qr:'evm.png'},
TRX:{label:'TRON (TRX)',network:'Tron',address:'TDtuZcbPjNQhdgbhDRxZAnnLaQhmbU5DQA',qr:'tron.png'},
SOL:{label:'Solana (SOL)',network:'Solana',address:'4iXjSrbTowG9urmkbUJJAtbqHVtThpaJ58ZftFNr3PPC',qr:'solana.png'},
TON:{label:'Toncoin (TON)',network:'TON',address:'UQCzz5tWOxaOMhYyImcrHgpvGFuuOmhAORXU0X6CcXHtL5f5',qr:'ton.png'},
LTC:{label:'Litecoin (LTC)',network:'Litecoin',address:'ltc1qh7jfzm6jnvnpss865mwftn3n2m4e2kdjadkd7l',qr:'litecoin.png'},
DOGE:{label:'Dogecoin (DOGE)',network:'Dogecoin',address:'DJWfLTJ2SpTDFdEajX1m4K3uvv4pTw8jFK',qr:'dogecoin.png'},
POL:{label:'Polygon (POL)',network:'Polygon PoS',address:'0x849196dAD45384a9980dCdFd3b9FD140E3340B6f',qr:'evm.png'}
};
const $=id=>document.getElementById(id);
let messages={};
const msg=key=>messages[key]?.message||(typeof chrome!=='undefined'&&chrome.i18n?chrome.i18n.getMessage(key):'')||key;
async function loadLanguage(){
 const extensionApi=typeof chrome!=='undefined'&&!!chrome.storage?.local;
 let preferred;
 if(extensionApi){const stored=await chrome.storage.local.get('uiLanguage');preferred=stored.uiLanguage||(chrome.i18n.getUILanguage().toLowerCase().startsWith('ru')?'ru':'en');}else preferred=navigator.language||'en';
 const lang=String(preferred).toLowerCase().startsWith('ru')?'ru':'en';
 const response=await fetch(extensionApi?chrome.runtime.getURL('_locales/'+lang+'/messages.json'):'_locales/'+lang+'/messages.json');
 if(!response.ok)throw new Error('Unable to load locale: '+lang);
 messages=await response.json();
 document.documentElement.lang=lang;
 document.title=msg('donatePageTitle');
 document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=msg(el.dataset.i18n);});
 document.querySelectorAll('[data-i18n-attr]').forEach(el=>el.dataset.i18nAttr.split(';').forEach(pair=>{const [attr,key]=pair.split(':');if(attr&&key)el.setAttribute(attr,msg(key));}));
}
function networkMessage(n){
 if(n.standard==='ERC-20')return msg('donateNetworkEthereumErc20');
 if(n.standard==='TRC-20')return msg('donateNetworkTronTrc20');
 if(n.standard==='BEP-20')return msg('donateNetworkBscBep20');
 if(n.standard==='SPL')return msg('donateNetworkSolanaSpl');
 const keys={Bitcoin:'donateNetworkBitcoin',Ethereum:'donateNetworkEthereum',Tron:'donateNetworkTron','BNB Smart Chain':'donateNetworkBsc',Solana:'donateNetworkSolana',TON:'donateNetworkTon',Litecoin:'donateNetworkLitecoin',Dogecoin:'donateNetworkDogecoin','Polygon PoS':'donateNetworkPolygon'};
 return keys[n.label]?msg(keys[n.label]):n.label;
}
function selected(){const a=A[$('assetSelect').value];if(!a)return null;if(a.networks)return a.networks.find(n=>n.id===$('networkSelect').value)||a.networks[0];return {label:a.network,address:a.address,qr:a.qr};}
function render(){
 const a=A[$('assetSelect').value];if(!a)return;const field=$('networkField');
 if(a.networks){field.hidden=false;const old=$('networkSelect').value;$('networkSelect').replaceChildren(...a.networks.map(n=>{const o=document.createElement('option');o.value=n.id;o.textContent=networkMessage(n);return o;}));if(a.networks.some(n=>n.id===old))$('networkSelect').value=old;}else field.hidden=true;
 const n=selected();if(!n)return;$('networkName').textContent=networkMessage(n);$('walletAddress').textContent=n.address;$('qrImage').src='images/donations/'+n.qr;$('copyStatus').textContent='';
}
async function init(){
 const backButton=document.getElementById('backToFastDial');
 backButton.addEventListener('click',()=>{window.location.href='newtab.html';});
 await loadLanguage();const select=$('assetSelect');
 Object.entries(A).forEach(([key,asset])=>{const option=document.createElement('option');option.value=key;option.textContent=asset.label;select.append(option);});
 const xrp=document.createElement('option');xrp.value='XRP';xrp.disabled=true;xrp.textContent=msg('donateXrpOption');select.append(xrp);
 select.addEventListener('change',render);$('networkSelect').addEventListener('change',render);
 $('copyAddress').addEventListener('click',async()=>{const n=selected();if(!n)return;try{await navigator.clipboard.writeText(n.address);$('copyStatus').textContent=msg('donateCopied');}catch(error){$('copyStatus').textContent=msg('donateCopyFailed');}});
 render();
 if(typeof chrome!=="undefined"&&chrome.storage?.onChanged)chrome.storage.onChanged.addListener(async(changes,areaName)=>{if(areaName==="local"&&changes.uiLanguage){const asset=document.getElementById("assetSelect").value;const network=document.getElementById("networkSelect").value;await loadLanguage();document.getElementById("assetSelect").value=asset;const xrpOption=document.querySelector("#assetSelect option[value=XRP]");if(xrpOption)xrpOption.textContent=msg("donateXrpOption");render();document.getElementById("networkSelect").value=network;render();}});
}
document.addEventListener('DOMContentLoaded',()=>{init().catch(error=>console.error('Donation page initialization failed:',error));});
