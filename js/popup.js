'use strict';
class FastDialPopup {
  constructor(){this.settings={quantityX:6,maxPageWidth:90,showAppsBar:true,openLinksInNewTab:false};this.i18n=FD_I18N.en;this.init();}
  async init(){const data=await chrome.storage.local.get(['uiLanguage']);const lang=data.uiLanguage||(chrome.i18n.getUILanguage().toLowerCase().startsWith('ru')?'ru':'en');this.i18n=FD_I18N[lang]||FD_I18N.en;document.documentElement.lang=lang;document.querySelectorAll('[data-i18n]').forEach(el=>{const k=el.dataset.i18n;if(this.i18n[k])el.textContent=this.i18n[k];});await this.loadSettings();this.bind();}
  t(k){return this.i18n[k]||k;}
  async loadSettings(){const d=await chrome.storage.local.get(null);this.settings.quantityX=d.quantityX||6;this.settings.maxPageWidth=d.maxPageWidth||90;this.settings.showAppsBar=d.showAppsBar!==undefined?d.showAppsBar:true;this.settings.openLinksInNewTab=!!d.openLinksInNewTab;this.updateUI();}
  updateUI(){document.getElementById('columns').value=this.settings.quantityX;document.getElementById('columnsValue').textContent=this.settings.quantityX;document.getElementById('pageWidth').value=this.settings.maxPageWidth;document.getElementById('pageWidthValue').textContent=this.settings.maxPageWidth;document.getElementById('showAppsBar').checked=this.settings.showAppsBar;document.getElementById('openLinksInNewTab').checked=this.settings.openLinksInNewTab;}
  bind(){
    document.getElementById('columns').addEventListener('input',e=>{this.settings.quantityX=Number(e.target.value);document.getElementById('columnsValue').textContent=e.target.value;this.saveSettings();});
    document.getElementById('pageWidth').addEventListener('input',e=>{this.settings.maxPageWidth=Number(e.target.value);document.getElementById('pageWidthValue').textContent=e.target.value;this.saveSettings();});
    document.getElementById('showAppsBar').addEventListener('change',e=>{this.settings.showAppsBar=e.target.checked;this.saveSettings();});
    document.getElementById('openLinksInNewTab').addEventListener('change',e=>{this.settings.openLinksInNewTab=e.target.checked;this.saveSettings();});
    document.getElementById('openNewTab').addEventListener('click',()=>{chrome.tabs.create({url:'chrome://newtab/'});window.close();});
    document.getElementById('openOptions').addEventListener('click',async()=>{try{await chrome.runtime.sendMessage({action:'openOptions'});}catch(_){chrome.tabs.create({url:'options-simple.html'});}window.close();});
    document.getElementById('refreshAll').addEventListener('click',()=>this.refreshAllScreenshots());
  }
  async saveSettings(){const v={...this.settings};await chrome.storage.local.set(v);try{await chrome.runtime.sendMessage({action:'updateSettings',settings:v});this.showStatus(this.t('saved'),'success');}catch(_){this.showStatus(this.t('saveError'),'error');}}
  async refreshAllScreenshots(){this.showStatus(this.t('refreshing'),'success');try{const r=await chrome.runtime.sendMessage({action:'createAllScreenshots'});if(r&&r.success){this.showStatus(this.t('refreshDone'),'success');return;}}catch(_){}try{const r=await chrome.runtime.sendMessage({action:'getBookmarks'});const list=(r&&r.success&&r.data||[]).filter(b=>b.url&&!b.url.includes('newtab.html?id='));if(!list.length){this.showStatus(this.t('noBookmarks'),'error');return;}let ok=0;for(const b of list){try{await chrome.runtime.sendMessage({action:'createScreenshot',url:b.url});ok++;}catch(_){}}this.showStatus(this.t('refreshProgress')+' '+ok+'/'+list.length,'success');}catch(_){this.showStatus(this.t('refreshError'),'error');}}
  showStatus(msg,type){const el=document.getElementById('status');el.textContent=msg;el.className='status '+type;el.style.display='block';setTimeout(()=>{el.style.display='none';},2500);}
}
document.addEventListener('DOMContentLoaded',()=>new FastDialPopup());
