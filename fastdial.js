'use strict';var parentFolder={},wasMovingThumb=!1,getTranslate=chrome.i18n.getMessage,BASE_URL=chrome.runtime.getURL("/"),INITIAL_WIDTH=document.documentElement.clientWidth,ROOT_FOLDER_ID=null,CUR_FOLDER_ID=null;

// Значения по умолчанию для настроек
var defaultSettings = {
  "quantityX": "6",
  "maxPageWidth": "90",
  "showThumbShadow": "true",
  "st.thumbIndent": "15",
  "st.pageBgGradient": "false",
  "showPageBgImage": "false",
  "st.pageColor": "#ffffff",
  "pageBgImageUrl": "",
  "st.pageBgImageSize": "cover",
  "st.pageBgImageAttach": "false",
  "st.pageBgImageRepeat": "no-repeat",
  "st.pageBgImagePosition": "center center",
  "st.thumbColor": "#ffffff",
  "st.thumbBorderWidth": "1",
  "st.thumbBorderStyle": "solid",
  "st.thumbBorderColor": "#e0e0e0",
  "st.thumbBorderRadius": "4",
  "st.thumbTitleFontStyle": "normal",
  "st.thumbTitleSize": "14",
  "st.thumbTitleColor": "#333333",
  "st.thumbColorHover": "#f5f5f5",
  "st.thumbBorderWidthHover": "1",
  "st.thumbBorderStyleHover": "solid",
  "st.thumbBorderColorHover": "#2196f3",
  "st.thumbBorderRadiusHover": "4",
  "st.thumbTitleFontStyleHover": "normal",
  "st.thumbTitleSizeHover": "14",
  "st.thumbTitleColorHover": "#333333",
  "st.thumbOpacity": "1",
  "st.thumbOpacityHover": "1",
  "st.thumbScreenshotIndent": "4",
  "showBackLink": "true",
  "subFolderId": "",
  "showPlusButton": "true",
  "showAppsBar": "false",
  "hideFastDial": "false",
  "hideAppsBarScroll": "false"
};

// Кэш настроек для избежания множественных вызовов
var settingsCache = {};
var settingsCacheLoaded = false;

// Создаем совместимую версию fdSettings для fastdial.js
var fdSettingsCompat = {
  get: function(key, defaultValue) {
    return new Promise(function(resolve) {
      // Если кэш загружен, используем его
      if (settingsCacheLoaded && settingsCache.hasOwnProperty(key)) {
        resolve(settingsCache[key]);
        return;
      }
      
      var value = fdSettings.get(key, defaultValue);
      // Если значение undefined или null, используем значение по умолчанию
      if (value === undefined || value === null || value === "") {
        value = defaultSettings[key] || defaultValue || "";
      }
      
      // Сохраняем в кэш
      settingsCache[key] = value;
      resolve(value);
    });
  },
  set: function(key, value) {
    // Обновляем кэш
    settingsCache[key] = value;
    settingsCacheLoaded = false; // Сбрасываем флаг загрузки
    return fdSettings.set(key, value);
  },
  
  // Предзагрузка всех необходимых настроек
  preloadSettings: function(keys) {
    return Promise.all(keys.map(function(key) {
      return fdSettingsCompat.get(key);
    })).then(function() {
      settingsCacheLoaded = true;
      console.log("Settings cache preloaded");
    });
  }
};

function moveUpThumbnails(a){
  try {
    // Проверяем, что параметр a существует и является числом
    if (typeof a === 'undefined' || a === null) {
      console.warn("moveUpThumbnails: invalid parameter");
      return;
    }
    
    var b = parseInt(a, 10);
    if (isNaN(b)) {
      console.warn("moveUpThumbnails: parameter is not a number");
      return;
    }
    
    // Получаем все элементы .box, исключая элемент с id="back"
    var boxes = document.querySelectorAll(".box:not([id=\"back\"])");
    var c = boxes.length;
    
    // Если нет элементов для перемещения, выходим
    if (c === 0) {
      console.warn("moveUpThumbnails: no boxes found");
      return;
    }
    
    // Перемещаем элементы
    for (var d = b; d < c; d++) {
      var h = document.querySelector(".box[id=\"" + d + "\"]");
      if (!h) {
        console.warn("moveUpThumbnails: box " + d + " not found");
        continue;
      }
      
      var j = h.parentNode;
      if (!j) {
        console.warn("moveUpThumbnails: parent of box " + d + " not found");
        continue;
      }
      
      if (1 == c - b) {
        h.remove();
      } else {
        var e = document.querySelector(".box[id=\"" + (d + 1) + "\"]");
        if (!e) {
          console.warn("moveUpThumbnails: next box " + (d + 1) + " not found");
          continue;
        }
        
        var f = e.parentNode;
        if (!f) {
          console.warn("moveUpThumbnails: parent of next box " + (d + 1) + " not found");
          continue;
        }
        
        var g = e.cloneNode(true);
        e.id = h.id;
        j.replaceChild(e, h);
        
        if (c === d + 2) {
          break;
        } else {
          f.appendChild(g);
        }
      }
    }
    
    // Перемещаем кнопку "new"
    var k = document.getElementById("new");
    if (k && k.parentNode) {
      var l = parseInt(k.parentNode.id, 10);
      if (!isNaN(l) && l > 0) {
        var m = document.querySelector("td[id=\"" + (l - 1) + "\"]");
        if (m) {
          m.appendChild(k);
        }
      }
    }
  } catch (error) {
    console.error("moveUpThumbnails error:", error);
  }
}

function appendStyle(a){try{var b="";if(!isObject(a))throw new Error("Bad parameter, it must be object.");if(isEmptyObject(a))throw new Error("Bad parameter, it must be non empty object.");for(var c in a)if(b+=c+" {\n",isObject(a[c])&&!isEmptyObject(a[c])){for(var d in a[c])b+="\t"+d+": "+a[c][d]+";\n";b+="}\n"}else throw new Error("Bad parameter, the value of selector must be non empty object.");var e=document.getElementsByTagName("style");if(e.length===0){var styleElement=document.createElement("style");document.head.appendChild(styleElement);e=document.getElementsByTagName("style");}var f=document.createTextNode(b);e[0].appendChild(f)}catch(a){console.error(a.stack)}}

var BaseThumbnail=function(){
  this.shadow="shadow"; // Будет обновлено асинхронно
  this.style="custom-style";
  this.ratio=1.7777777777777777;
  this.indent=15; // Значение по умолчанию
  this.width=0;
  this.height=0;
  
  // Инициализируем асинхронно
  this.initAsync();
};

BaseThumbnail.prototype.initAsync = function() {
  var self = this;
  Promise.all([
    fdSettingsCompat.get("showThumbShadow"),
    fdSettingsCompat.get("st.thumbIndent"),
    fdSettingsCompat.get("quantityX"),
    fdSettingsCompat.get("maxPageWidth")
  ]).then(function(settings) {
    self.shadow = "true" === settings[0] ? "shadow" : "no-shadow";
    self.indent = parseInt(settings[1], 10) || 15;
    self.calcGeometry(parseInt(settings[2], 10), parseInt(settings[3], 10));
  });
};

BaseThumbnail.prototype.calcGeometry=function(quantityX, maxPageWidth){
  quantityX = parseInt(quantityX, 10) || 6;
  maxPageWidth = parseInt(maxPageWidth, 10) || 90;
  
  // Проверяем корректность значений
  if (isNaN(quantityX) || quantityX <= 0) quantityX = 6;
  if (isNaN(maxPageWidth) || maxPageWidth <= 0) maxPageWidth = 90;
  
  var c=document.documentElement.clientWidth/100*maxPageWidth;
  this.width=Math.floor(c/quantityX-2*this.indent);
  this.height=Math.floor(this.width/this.ratio+22);
  
  console.log("BaseThumbnail calcGeometry:", "quantityX:", quantityX, "maxPageWidth:", maxPageWidth, "width:", this.width, "height:", this.height);
};BaseThumbnail.prototype.getRatio=function(){return this.ratio},BaseThumbnail.prototype.getWidth=function(){return this.width},BaseThumbnail.prototype.getHeight=function(){return this.height},BaseThumbnail.prototype.getIndent=function(){return this.indent},BaseThumbnail.prototype.getShadow=function(){return this.shadow},BaseThumbnail.prototype.getStyle=function(){return this.style},BaseThumbnail.prototype.resize=function(){
  var a=document.querySelectorAll(".box, .new-box");
  // Получаем настройки асинхронно для пересчета геометрии
  Promise.all([
    fdSettingsCompat.get("quantityX"),
    fdSettingsCompat.get("maxPageWidth")
  ]).then(function(settings) {
    this.calcGeometry(parseInt(settings[0], 10), parseInt(settings[1], 10));
    for(var b=0,c=a.length;b<c;b++) {
      a[b].style.width=this.width+"px";
      a[b].style.height=this.height+"px";
    }
  }.bind(this));
};

var BookmarkThumbnail=function(a){
  var b=this;
  BaseThumbnail.call(this);
  
  this.divBox=document.createElement("div");
  this.aLink=document.createElement("a");
  this.divThumbnail=document.createElement("div");
  this.divScreenshot=document.createElement("div");
  this.divTitle=document.createElement("div");
  this.spanFavicon=document.createElement("span");
  this.spanTitle=document.createElement("span");
  
  this.divBox.setAttribute("id",a.index);
  this.divBox.classList.add("box","animated","fadeIn");
  this.divBox.style.setProperty("width",this.width+"px");
  this.divBox.style.setProperty("height",this.height+"px");
  this.aLink.setAttribute("href",a.url);
  this.divThumbnail.setAttribute("id",a.id);
  this.divThumbnail.setAttribute("data-index",a.index);
  this.divThumbnail.setAttribute("data-url",a.url);
  this.divThumbnail.classList.add("thumbnail",this.style,this.shadow);
  this.divScreenshot.classList.add("screenshot");
  this.divTitle.classList.add("title");
  this.spanFavicon.classList.add("icon");
  this.spanTitle.classList.add("text");
  this.spanTitle.insertAdjacentText("afterBegin",a.title);
  
  switch(a.type){
    case"folder":
      this.divThumbnail.setAttribute("role","folder");
      this.spanFavicon.classList.add("folder_icon","mdl-color-text--yellow-A700");
      if("true"===fdSettings.get("showFolderScreenshot")) {
        fdStorage.DB.getThumbnail(a.url,function(a){
          if(void 0===a) {
            this.divScreenshot.classList.add("folder_big_icon","mdl-color-text--yellow-A700");
            this.divScreenshot.classList.add("animated","fadeIn");
            this.divThumbnail.setAttribute("has-screenshot",!1);
          } else {
            this.divScreenshot.style.setProperty("background-image","url("+a+")");
            this.divScreenshot.classList.add("animated","fadeIn");
            this.divThumbnail.setAttribute("has-screenshot",!0);
          }
        }.bind(this));
      } else {
        this.divScreenshot.classList.add("folder_big_icon","mdl-color-text--yellow-A700");
        this.divScreenshot.classList.add("animated","fadeIn");
        this.divThumbnail.setAttribute("has-screenshot",!1);
      }
      break;
    case"bookmark":
      this.divThumbnail.setAttribute("role","bookmark");
      this.spanFavicon.style.setProperty("background-image","url(chrome://favicon/"+a.url+")");
      fdStorage.DB.getThumbnail(a.url,function(a){
        if(void 0===a) {
          this.divScreenshot.classList.add("empty");
          this.divScreenshot.classList.add("animated","fadeIn");
          this.divThumbnail.setAttribute("has-screenshot",!1);
        } else {
          this.divScreenshot.style.setProperty("background-image","url("+a+")");
          this.divScreenshot.classList.add("animated","fadeIn");
          this.divThumbnail.setAttribute("has-screenshot",!0);
        }
      }.bind(this));
      break;
    case"back":
      this.divThumbnail.setAttribute("role","back");
      this.spanFavicon.classList.add("folder_icon","mdl-color-text--yellow-A700");
      this.divScreenshot.classList.add("back_icon","mdl-color-text--primary");
      this.divScreenshot.classList.add("animated","fadeIn");
      break;
  }
  
  if("true"===fdSettings.get("showVisits")) {
    this.spanVisits=document.createElement("span");
    this.spanVisits.classList.add("visits");
    fdStorage.DB.getVisits(a.url,function(a){
      this.spanVisits.innerText=a;
    }.bind(this));
    this.divTitle.appendChild(this.spanVisits);
  }
  
  if("true"===fdSettings.get("showSiteIcon")) {
    this.divTitle.appendChild(this.spanFavicon);
  }
  
  this.divTitle.appendChild(this.spanTitle);
  
  if("back"!==a.type) {
    fdStorage.DB.getThumbSrc(a.url,function(a){
      this.divThumbnail.setAttribute("screenshot-src",a);
    }.bind(this));
  }
  
  this.divThumbnail.appendChild(this.divScreenshot);
  this.divThumbnail.appendChild(this.divTitle);
  this.aLink.appendChild(this.divThumbnail);
  this.divBox.appendChild(this.aLink);
  
  this.divThumbnail.addEventListener("captureBegin",function(){
    if(!("folder"===this.getRole()&&"false"===fdSettings.get("showFolderScreenshot"))) {
      this.removeImage();
      this.startSpinner();
      this.setHasScreenshot("false");
      this.setThumbSrc("unknown");
    }
  }.bind(this));
  
  this.divThumbnail.addEventListener("captureEnd",function(){
    if(!("folder"===this.getRole()&&"false"===fdSettings.get("showFolderScreenshot"))) {
      this.setHasScreenshot("true");
      this.setThumbSrc("screen");
      fdStorage.DB.getThumbnail(this.getUrl(),function(a){
        this.stopSpinner();
        if(void 0===a) {
          this.setEmptyImage();
        } else {
          this.setImage(a);
        }
      }.bind(this));
    }
  }.bind(this));
  
  this.divBox.addEventListener("animationend",function(){
    this.classList.remove("animated","fadeIn");
  });
  
  this.divScreenshot.addEventListener("animationend",function(){
    this.classList.remove("animated","fadeIn");
  });
  
  this.aLink.addEventListener("click",function(a){
    if(a.preventDefault(),a.stopPropagation(),!wasMovingThumb) {
      var b=this.href;
      var c=this.firstChild.getAttribute("role");
      var d=this.firstChild.getAttribute("has-screenshot");
      var e=this.firstChild.getAttribute("screenshot-src");
      var f={url:b,active:!0};
      
      console.log("Click detected on:", b, "Role:", c);
      fdStorage.DB.increaseVisits(b);
      
      if(0===a.button) {
        if("true"===fdSettings.get("openLinksInNewTab")) {
          console.log("Creating new tab for:", b);
          chrome.tabs.create(f, function(tab) {
            if(chrome.runtime.lastError) {
              console.error("Error creating tab:", chrome.runtime.lastError);
            } else {
              console.log("Tab created successfully:", tab.id);
            }
          });
          if(("screen"===e&&"folder"===c&&"true"===fdSettings.get("refreshFolderScreenshot")||"false"===d)) {
            chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
              if(tabs[0]) {
                chrome.runtime.sendMessage({action:"makeScreenshot",windowId:tabs[0].windowId,url:b});
              }
            });
          }
        } else {
          console.log("Updating current tab to:", b);
          chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
            if(tabs[0]) {
              chrome.tabs.update(tabs[0].id,f, function(tab) {
                if(chrome.runtime.lastError) {
                  console.error("Error updating tab:", chrome.runtime.lastError);
                } else {
                  console.log("Tab updated successfully:", tab.id);
                }
              });
              if(("screen"===e&&"folder"===c&&"true"===fdSettings.get("refreshFolderScreenshot")||"false"===d)) {
                chrome.runtime.sendMessage({action:"makeScreenshot",windowId:tabs[0].windowId,url:b});
              }
            } else {
              console.error("No active tab found");
            }
          });
        }
      } else if(1===a.button) {
        if(a.shiftKey) {
          chrome.tabs.create(f);
          if(("screen"===e&&"folder"===c&&"true"===fdSettings.get("refreshFolderScreenshot")||"false"===d)) {
            chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
              if(tabs[0]) {
                chrome.runtime.sendMessage({action:"makeScreenshot",windowId:tabs[0].windowId,url:b});
              }
            });
          }
        } else {
          f.active=!1;
          chrome.tabs.create(f);
        }
      }
    } else {
      wasMovingThumb=!1;
    }
  });
  
  $(this.divThumbnail).contextMenu("thumbnailMenu",{
    bindings:{
      remove:function(){
        event.preventDefault();
        event.stopPropagation();
        removeThumbnail(b);
      },
      refresh:function(){
        event.preventDefault();
        event.stopPropagation();
        refreshThumbnail(b.getUrl());
      },
      properties:function(){
        event.preventDefault();
        event.stopPropagation();
        thumbnailProperties(b);
      },
      move:function(a){
        moveThumbnail(a);
      },
      "open-new-tab":function(a){
        var b=a.getAttribute("data-url");
        chrome.tabs.create({url:b,active:!1});
        fdStorage.DB.increaseVisits(b);
      },
      "open-new-window":function(a){
        var b=a.getAttribute("data-url");
        chrome.windows.create({url:b,type:"normal"});
        fdStorage.DB.increaseVisits(b);
      },
      "open-new-incognito":function(a){
        var b=a.getAttribute("data-url");
        chrome.windows.create({url:b,incognito:!0,type:"normal"});
      }
    },
    onContextMenu:function(a){
      return"back"!==a.delegateTarget.getAttribute("role");
    }
  });
};

// Настройка наследования для BookmarkThumbnail
BookmarkThumbnail.prototype = Object.create(BaseThumbnail.prototype);
BookmarkThumbnail.prototype.constructor = BookmarkThumbnail;

BookmarkThumbnail.prototype.getTitle=function(){return this.spanTitle.innerText};
BookmarkThumbnail.prototype.setTitle=function(a){this.spanTitle.innerText=a};
BookmarkThumbnail.prototype.getImage=function(){return window.getComputedStyle(this.divScreenshot).backgroundImage.slice(5,-2)};
BookmarkThumbnail.prototype.setImage=function(a){this.divScreenshot.style.backgroundImage="url("+a+")",this.divScreenshot.classList.remove("empty","folder")};
BookmarkThumbnail.prototype.removeImage=function(){this.divScreenshot.style.backgroundImage="",this.divScreenshot.classList.remove("empty","folder")};
BookmarkThumbnail.prototype.startSpinner=function(){var a=new MDLSpinner({color:!0,active:!0});this.divScreenshot.appendChild(a.getNode()),componentHandler.upgradeDom()};
BookmarkThumbnail.prototype.stopSpinner=function(){this.divScreenshot.firstElementChild.remove(),componentHandler.upgradeDom()};
BookmarkThumbnail.prototype.setHasScreenshot=function(a){this.divThumbnail.setAttribute("has-screenshot",a)};
BookmarkThumbnail.prototype.setThumbSrc=function(a){this.divThumbnail.setAttribute("screenshot-src",a)};
BookmarkThumbnail.prototype.setEmptyImage=function(){this.divScreenshot.style.backgroundImage="url(/images/empty.png)",this.divScreenshot.classList.add("empty")};
BookmarkThumbnail.prototype.setUrl=function(a){this.aLink.href=a,this.divThumbnail.setAttribute("data-url",a)};
BookmarkThumbnail.prototype.getIndex=function(){return this.divBox.id};
BookmarkThumbnail.prototype.getId=function(){return this.divThumbnail.id};
BookmarkThumbnail.prototype.getUrl=function(){return this.divThumbnail.getAttribute("data-url")};
BookmarkThumbnail.prototype.getRole=function(){return this.divThumbnail.getAttribute("role")};
BookmarkThumbnail.prototype.getNode=function(){return this.divBox};

var ButtonAddThumbnail=function(){
  var a=document.createElement("button");
  var b=document.createElement("i");
  var c={
    MAIN:"mdl-button mdl-js-button mdl-button--fab mdl-js-ripple-effect mdl-button--colored mdl-button--primary",
    ICON:"material-icons",
    ICON_NAME:"add"
  };
  
  BaseThumbnail.call(this);
  this.divNewBox=document.createElement("div");
  this.divNewBox.id="new";
  this.divNewBox.className="new-box";
  this.divNewBox.style.width=this.width+"px";
  this.divNewBox.style.height=this.height+"px";
  a.className=c.MAIN;
  b.className=c.ICON;
  b.insertAdjacentText("afterbegin",c.ICON_NAME);
  a.appendChild(b);
  a.addEventListener("click",function(){
    addThumbnail();
  });
  this.divNewBox.appendChild(a);
};

// Настройка наследования для ButtonAddThumbnail
ButtonAddThumbnail.prototype = Object.create(BaseThumbnail.prototype);
ButtonAddThumbnail.prototype.constructor = ButtonAddThumbnail;

ButtonAddThumbnail.prototype.getNode=function(){
  return this.divNewBox;
};

function generateThumbnails(a){
  console.log("generateThumbnails called with folder ID:", a);
  
  // Получаем настройки асинхронно
  fdSettingsCompat.get("quantityX").then(function(quantityX) {
    var b = parseInt(quantityX, 10);
    // Если значение некорректное, используем значение по умолчанию
    if (isNaN(b) || b <= 0) {
      b = 6; // значение по умолчанию
      console.warn("quantityX is invalid, using default value 6");
    }
    console.log("quantityX setting:", b);
    
    var c = new BaseThumbnail;
    var d = [];
    var e = 0;
    
    chrome.bookmarks.getChildren(a,function(f){
      console.log("chrome.bookmarks.getChildren result:", f);
      if(void 0===f) {
        console.error("No children found for folder:", a);
        return void(chrome.runtime.lastError&&console.error("Error: "+chrome.runtime.lastError.message));
      }
      
      console.log("Found", f.length, "bookmarks in folder", a);
      
      var h=Math.ceil(f.length/b)+1;
      console.log("Creating grid:", h, "rows for", f.length, "bookmarks,", b, "columns per row");
      
      for(var g,k=document.createDocumentFragment(),l=0;l<h;l++){
        g=document.createElement("tr");
        for(var m,n=0;n<b;n++) {
          m=document.createElement("td");
          m.id=e;
          d.push(m);
          g.appendChild(m);
          e++;
        }
        k.appendChild(g);
      }
      
      console.log("Created", d.length, "table cells");
      
      // Проверяем настройки асинхронно
      Promise.all([
        fdSettingsCompat.get("showBackLink"),
        fdSettingsCompat.get("subFolderId"),
        fdSettingsCompat.get("showPlusButton")
      ]).then(function(settings) {
        var showBackLink = settings[0];
        var subFolderId = settings[1];
        var showPlusButton = settings[2];
        
        if(showBackLink==="true"&&a!==ROOT_FOLDER_ID){
          var o,p,q={},r=d.shift();
          p=parentFolder.id===ROOT_FOLDER_ID?BASE_URL+"fastdial.html":BASE_URL+"fastdial.html?id="+parentFolder.id;
          q.id=parentFolder.id;
          q.url=p;
          q.index="back";
          q.type="back";
          q.title=parentFolder.title;
          o=new BookmarkThumbnail(q);
          r.appendChild(o.getNode());
        }
        
        console.log("Starting to create thumbnails for", f.length, "bookmarks");
        
        // Сначала создаем миниатюры для всех закладок
        for(var l=0;l<f.length;l++){
          var o,t=f[l],q={};
          if(t) {
            q.id=t.id;
            q.index=t.index;
            q.title=t.title;
            if(t.url) {
              q.url=t.url;
              q.type="bookmark";
            } else {
              q.url=BASE_URL+"fastdial.html?id="+t.id;
              q.type="folder";
            }
            console.log("Creating thumbnail for:", q.title, "URL:", q.url, "Type:", q.type);
            o=new BookmarkThumbnail(q);
            d[l].appendChild(o.getNode());
            console.log("Thumbnail created and appended for:", q.title);
          }
        }
        
        // Проверяем, есть ли закладки
        console.log("Checking bookmarks count:", f.length, "subFolderId:", subFolderId);
        if(f.length === 0 && !subFolderId){
          var u=document.getElementById("intro");
          var v=document.getElementById("btn-add-favorite-thumbnails");
          if(u && v) {
            u.style.setProperty("display","flex");
            v.addEventListener("click",function(a){
              a.stopPropagation();
              a.preventDefault();
              chrome.runtime.sendMessage({action: "createDefaultBookmarks"}, function(response) {
                if (response && response.success) {
                  console.log("Default bookmarks created successfully");
                  window.location.reload();
                } else {
                  console.error("Failed to create default bookmarks:", response ? response.error : "Unknown error");
                }
              });
            });
          }
        } else {
          console.log("Bookmarks found, showing grid instead of welcome message");
          // Добавляем кнопку "Добавить" в первую пустую ячейку
          if(showPlusButton==="true"){
            for(var i=0;i<d.length;i++){
              if(d[i].children.length===0){
                var w=new ButtonAddThumbnail;
                d[i].appendChild(w.getNode());
                break;
              }
            }
          }
        }
        
        console.log("Appending grid to DOM");
        var gridElement = document.getElementById("grid");
        if(gridElement) {
          gridElement.appendChild(k);
          console.log("Grid successfully appended");
        } else {
          console.error("Grid element not found!");
        }
        
        if(INITIAL_WIDTH!==document.documentElement.clientWidth) {
          c.resize();
        }
        runDragAndDrop();
        componentHandler.upgradeDom();
        
        console.log("generateThumbnails() completed");
      });
    });
  });
}

function generateAppsList(){
  function a(a){
    chrome.management.get(a,function(a){
      chrome.tabs.create({url:a.optionsUrl});
    });
  }
  
  function b(a){
    chrome.management.get(a,function(b){
      chrome.management.setEnabled(a,!b.enabled,function(){
        var b=document.querySelector("#"+a);
        if("true"===b.getAttribute("is-enabled")) {
          b.setAttribute("is-enabled","false");
        } else if("false"===b.getAttribute("is-enabled")) {
          b.setAttribute("is-enabled","true");
        }
        b.querySelector("img").classList.toggle("gray-filter");
      });
    });
  }
  
  function c(a){
    chrome.management.uninstall(a,{showConfirmDialog:!0},function(){
      chrome.management.get(a,function(){
        if(chrome.runtime.lastError) {
          document.getElementById(a).remove();
        }
      });
    });
  }
  
  var d=function(d){
    var e=document.createElement("div");
    var f=document.createElement("img");
    var g=document.createElement("span");
    
    e.id=d.id;
    e.className="app";
    
    if(d.optionsUrl) {
      e.setAttribute("has-options","true");
    } else {
      e.setAttribute("has-options","false");
    }
    
    e.addEventListener("click",function(a){
      if("true"===a.currentTarget.getAttribute("is-enabled")) {
        chrome.management.launchApp(a.currentTarget.id);
      }
      a.preventDefault();
      a.stopPropagation();
      return !1;
    });
    
    if(d.enabled) {
      e.setAttribute("is-enabled","true");
    } else {
      e.setAttribute("is-enabled","false");
      f.className="gray-filter";
    }
    
    f.src=d.icons.pop().url;
    g.innerText=d.shortName;
    e.appendChild(f);
    e.appendChild(g);
    
    $(e).contextMenu("appMenu",{
      bindings:{
        remove:function(a){
          c(a.id);
        },
        switch:function(a){
          b(a.id);
        },
        properties:function(b){
          a(b.id);
        },
        "run-app":function(a){
          chrome.management.launchApp(a.id);
        }
      },
      onContextMenu:function(a){
        return"ahfgeienlihckogmohjhadlkjgocpleb"!==a.delegateTarget.id;
      },
      onShowMenu:function(a,b){
        if("false"===a.currentTarget.getAttribute("has-options")) {
          b[0].querySelector("#properties").remove();
        }
        return b;
      }
    });
    
    return {getNode:function(){return e}};
  };
  
  var e=document.getElementById("apps-bar");
  var f=document.getElementById("apps-list");
  
  (function(){
    var a=document.getElementById("apps-bar");
    if(a.classList.contains("apps-bar-close")) {
      a.classList.remove("apps-bar-close");
      a.classList.add("apps-bar-open");
    } else if(a.classList.contains("apps-bar-open")) {
      a.classList.remove("apps-bar-open","animated","slideInDown");
      a.classList.add("apps-bar-close");
    }
  })();
  
  if(e.classList.contains("apps-bar-open")) {
    chrome.management.get("ahfgeienlihckogmohjhadlkjgocpleb",function(a){
      var b=new d(a);
      f.appendChild(b.getNode());
    });
    
    chrome.management.getAll(function(a){
      for(var b=0,c=a.length;b<c;b++) {
        if("app"===a[b].type.slice(-3)) {
          var e=new d(a[b]);
          f.appendChild(e.getNode());
        }
      }
    });
    
    e.classList.add("animated","slideInDown");
  } else {
    f.innerHTML="";
  }
}

function runDragAndDrop(){
  function a(a,b){
    try{
      var c=$(".box[id=\""+a+"\"]").parent();
      var d=c.children().attr("id",b).detach();
      var e=$(".box[id=\""+b+"\"]").parent();
      var f=e.children().attr("id",a).detach();
      c.append(function(){
        return e.append(d),f;
      });
    }catch(a){
      console.error(a.stack);
    }
  }
  
  function b(a,b,c){
    try{
      for(var d,e=document.querySelectorAll(".box:not([id=\"back\"])"),f={},g=b;g<c;g++) {
        d=e[g].querySelector("div.thumbnail").id;
        f.parentId=a;
        f.index=parseInt(e[g].id,10);
        chrome.bookmarks.move(d,f,function(a){
          try{
            if(void 0===a&&chrome.runtime.lastError) {
              throw new Error(chrome.runtime.lastError.message);
            }
          }catch(a){
            console.error(a.stack);
          }
        });
      }
    }catch(a){
      console.error(a.stack);
    }
  }
  
  try{
    $(".box").draggable({
      scroll:!0,
      scrollSpeed:50,
      scrollSensitivity:100,
      snap:!0,
      snapMode:"inner",
      snapTolerance:30,
      stack:"#grid",
      containment:"#grid",
      revert:"invalid",
      revertDuration:200,
      start:function(){
        wasMovingThumb=!0;
      },
      stop:function(){
        $(this).css({"z-index":"",left:"",top:""});
      }
    }).droppable({
      accept:".box",
      drop:function(c,d){
        if(c.ctrlKey){
          var e=c.target.querySelector("div.thumbnail").id;
          var f=d.draggable.find("div.thumbnail").attr("id");
          chrome.bookmarks.getSubTree(e,function(a){
            if(!a[0].url){
              chrome.bookmarks.move(f,{parentId:e},function(a){
                try{
                  if(!(a===void 0)) {
                    moveUpThumbnails(d.draggable.attr("id"));
                  } else if(chrome.runtime.lastError) {
                    throw new Error(chrome.runtime.lastError.message);
                  }
                }catch(a){
                  console.error(a.stack);
                }
              });
            }
          });
        } else {
          var g=parseInt(d.draggable.attr("id"),10);
          var h=parseInt(c.target.id,10);
          if(isNaN(g)||isNaN(h)) return;
          if(g<h){
            for(var j=g;j<h;j++) {
              a(j,j+1);
            }
            b(CUR_FOLDER_ID,g,h);
          } else {
            for(var j=g;j>h;j--) {
              a(j,j-1);
            }
            b(CUR_FOLDER_ID,h,g);
          }
        }
      }
    });
  }catch(a){
    console.error(a.stack);
  }
}

function moveThumbnail(a){
  var b=BMChooser({
    onlyFolder:!0,
    expandTree:!0,
    multiSelect:!1,
    openLink:!1
  });
  
  var c=new MDLDialog({
    title:getTranslate("fdDlgMoveThumblTitle"),
    content:b.getNode(),
    width:400,
    height:400,
    position:{of:null},
    actions:[
      {
        text:getTranslate("cancelTitle"),
        click:function(){
          this.close();
        }
      },
      {
        text:getTranslate("moveTitle"),
        click:function(){
          var c=b.getSelected()[0];
          if("undefined"==typeof c) {
            return;
          }
          if(c===CUR_FOLDER_ID||c===a.id) {
            this.close();
            return;
          }
          
          isChildRootFolder(c,a.id,{
            success:function(){
              displayMessage(this,"okDialog","fdDlgMoveThumbnailErrorTitle","fdDlgMoveThumbnailErrorMsg");
            }.bind(this),
            unsuccess:function(){
              chrome.bookmarks.move(a.id,{parentId:c},function(b){
                try{
                  if(!("undefined"==typeof b)){
                    var c=a.getAttribute("data-url");
                    moveUpThumbnails(a.parentNode.parentNode.id);
                    isChildRootFolder(a.id,ROOT_FOLDER_ID,{
                      unsuccess:function(){
                        fdStorage.DB.deleteBookmark(c,function(a){
                          console.log("Thumbnail \""+a+"\" moved out of root folder.");
                        });
                      }
                    });
                    this.close();
                  } else if(chrome.runtime.lastError) {
                    throw new Error(chrome.runtime.lastError.message);
                  }
                }catch(a){
                  console.error(a.stack);
                }
              }.bind(this));
            }.bind(this)
          });
        }
      }
    ]
  });
  
  c.show();
}

function thumbnailProperties(a){
  var b=a.getId();
  var c=a.getUrl();
  var d=a.getImage();
  var e=new ThumbPropDialog(a);
  var f=new MDLDialog({
    title:getTranslate("fdDlgThumbPropTitle"),
    content:e.getNode(),
    width:498,
    position:{of:null},
    actions:[
      {
        text:getTranslate("cancelTitle"),
        click:function(){
          this.close();
        }
      },
      {
        text:getTranslate("saveTitle"),
        click:function(){
          var d="noticeTitle";
          if(e.titleEmpty()){
            var g="fdDlgThumbPropInvalidTitleMsg";
            displayMessage(this,"okDialog",d,g);
          } else if(!e.urlDisabled()&&e.urlEmpty()){
            var g="fdDlgThumbPropInvalidUrlMsg";
            displayMessage(this,"okDialog",d,g);
          } else {
            var h={url:e.getUrl(),title:e.getTitle()};
            chrome.bookmarks.update(b,h,function(b){
              try{
                if(!("undefined"==typeof b)){
                  if(e.imageChanged()){
                    var g=e.getImage().slice(5,-2);
                    fdStorage.DB.setThumbnail(c,g,function(b){
                      fdStorage.DB.getThumbnail(b,function(b){
                        if(b!==void 0) {
                          a.setImage(b);
                          a.setHasScreenshot("true");
                          a.setThumbSrc("file");
                          fdStorage.DB.setThumbSrc(c,"file");
                        }
                      });
                    });
                  }
                  if(h.url&&(h.url!==c)) {
                    fdStorage.DB.deleteBookmark(c,function(){
                      a.setEmptyImage();
                    });
                  }
                  a.setUrl(h.url);
                  a.setTitle(h.title);
                  f.close();
                } else if(chrome.runtime.lastError){
                  if("Invalid URL."===chrome.runtime.lastError.message){
                    displayMessage(this,"okDialog",d,"fdDlgThumbPropInvalidUrlMsg");
                  }
                  throw new Error(chrome.runtime.lastError.message);
                }
              }catch(a){
                console.error(a.stack);
              }
            });
          }
        }
      }
    ]
  });
  
  e.setImage(d);
  chrome.bookmarks.get(b,function(a){
    e.setTitle(a[0].title);
    if(a[0].url) {
      e.setUrl(a[0].url);
    } else {
      e.urlDisable();
    }
    componentHandler.upgradeDom();
    f.show();
  });
}

function refreshThumbnail(a){chrome.runtime.sendMessage({action:"captureQueueAdd",url:a})}

function removeThumbnail(a){
  try{
    var b=a.getId();
    var c=a.getUrl();
    var d=a.getIndex();
    
    displayMessage(null,"yesnoDialog","fdDlgRemoveThumbTitle","fdDlgRemoveThumbMsg",function(){
      chrome.bookmarks.removeTree(b,function(){
        try{
          if(chrome.runtime.lastError) {
            throw new Error(chrome.runtime.lastError.message);
          } else {
            chrome.bookmarks.get(b,function(a){
              if(void 0===a&&chrome.runtime.lastError) {
                fdStorage.DB.deleteBookmark(c);
                moveUpThumbnails(d);
              }
            });
          }
        }catch(a){
          console.error(a.stack);
        }
      });
    });
  }catch(a){
    console.error(a.stack);
  }
}

function addThumbnail(){
  try {
    var a = new ThumbPropDialog;
    var b = new MDLDialog({
      title: getTranslate("fdDlgNewThumbPropTitle"),
      content: a.getNode(),
      width: 498,
      position: {of: null},
      actions: [{
        text: getTranslate("cancelTitle"),
        click: function() {
          this.close();
        }
      }, {
        text: getTranslate("createTitle"),
        click: function() {
          var c = "noticeTitle";
          if (a.titleEmpty()) {
            displayMessage(this, "okDialog", c, "fdDlgThumbPropInvalidTitleMsg");
          } else {
            var d = {
              url: a.getUrl(),
              title: a.getTitle(),
              parentId: CUR_FOLDER_ID
            };
            
            chrome.bookmarks.create(d, function(d) {
              try {
                if (!(d === void 0)) {
                  // Находим подходящее место для нового элемента
                  var targetTd = null;
                  var newElement = document.querySelector("div#new");
                  
                  if (newElement && newElement.parentNode) {
                    // Если элемент #new существует, используем его позицию
                    var currentIndex = parseInt(newElement.parentNode.id, 10);
                    if (!isNaN(currentIndex)) {
                      targetTd = document.querySelector("td[id=\"" + (currentIndex + 1) + "\"]");
                    }
                  }
                  
                  // Если не нашли подходящую ячейку, ищем первую пустую
                  if (!targetTd) {
                    var allTds = document.querySelectorAll("td");
                    for (var i = 0; i < allTds.length; i++) {
                      if (allTds[i].children.length === 0) {
                        targetTd = allTds[i];
                        break;
                      }
                    }
                  }
                  
                  // Если все еще не нашли, создаем новую строку
                  if (!targetTd) {
                    var grid = document.getElementById("grid");
                    if (grid) {
                      var newRow = document.createElement("tr");
                      var newTd = document.createElement("td");
                      newTd.id = "new-td";
                      newRow.appendChild(newTd);
                      grid.appendChild(newRow);
                      targetTd = newTd;
                    }
                  }
                  
                  if (targetTd) {
                    function createThumbnail() {
                      var f = {
                        id: d.id,
                        index: d.index,
                        title: d.title,
                        type: function() {
                          return d.url ? "bookmark" : "folder";
                        }(),
                        url: function() {
                          return d.url ? d.url : BASE_URL + "fastdial.html?id=" + d.id;
                        }()
                      };
                      
                      var newThumbnail = new BookmarkThumbnail(f);
                      targetTd.appendChild(newThumbnail.getNode());
                      
                      // Обновляем drag and drop
                      runDragAndDrop();
                      
                      // Перезагружаем страницу для корректного отображения
                      setTimeout(function() {
                        window.location.reload();
                      }, 100);
                    }
                    
                    if (a.imageChanged()) {
                      var h = a.getImage().slice(5, -2);
                      fdStorage.DB.setThumbnail(d.url, h, function() {
                        fdStorage.DB.setThumbSrc(d.url, "file", function() {
                          createThumbnail();
                        });
                      });
                    } else {
                      createThumbnail();
                    }
                  } else {
                    console.error("addThumbnail: no suitable target found");
                  }
                } else if (chrome.runtime.lastError && "Invalid URL." === chrome.runtime.lastError.message) {
                  displayMessage(this, "okDialog", c, "fdDlgThumbPropInvalidUrlMsg");
                  throw new Error(chrome.runtime.lastError.message);
                }
                b.close();
              } catch (a) {
                console.error(a.stack);
              }
            });
          }
        }
      }]
    });
    b.show();
  } catch (a) {
    console.error(a.stack);
  }
}

function getDataUrlFromFile(a,b){
  try{
    var c=new FileReader;
    c.addEventListener("error",function(a){
      throw new Error(a);
    });
    c.addEventListener("loadend",function(){
      b(c.result);
    });
    c.readAsDataURL(a);
  }catch(a){
    console.error(a);
  }
}

function getCurrentFolderId(){
  console.log("getCurrentFolderId() called");
  return new Promise(function(resolve) {
    var a=window.location.search.substring(4);
    console.log("URL parameter:", a, "ROOT_FOLDER_ID:", ROOT_FOLDER_ID);
    
    if(a&&a!==ROOT_FOLDER_ID) {
      fdSettingsCompat.set("subFolderId",a);
    } else {
      fdSettingsCompat.set("subFolderId","");
    }
    
    fdSettingsCompat.get("subFolderId").then(function(b) {
      console.log("subFolderId from settings:", b);
      
      if(ROOT_FOLDER_ID&&!b) {
        console.log("Using ROOT_FOLDER_ID:", ROOT_FOLDER_ID);
        resolve(ROOT_FOLDER_ID);
      } else if(ROOT_FOLDER_ID&&b) {
        console.log("Using subFolderId:", b);
        resolve(b);
      } else {
        // Если ROOT_FOLDER_ID не найден, попробуем создать папку "Fast Dial"
        console.log("ROOT_FOLDER_ID not found, searching for Fast Dial folder");
        chrome.bookmarks.getTree(function(bookmarkTreeNodes) {
          var found = false;
          
          // Ищем существующую папку "Fast Dial"
          for (var i = 0, len = bookmarkTreeNodes[0].children[0].children.length; i < len; i++) {
            var bookmarkNode = bookmarkTreeNodes[0].children[0].children[i];
            if (bookmarkNode.children && bookmarkNode.children.length >= 0 && bookmarkNode.title === "Fast Dial") {
              console.log("Found existing Fast Dial folder with ID:", bookmarkNode.id);
              fdSettingsCompat.set("rootFolderId", bookmarkNode.id);
              resolve(bookmarkNode.id);
              found = true;
              break;
            }
          }
          
          // Если папка не найдена, создаем её
          if (!found) {
            console.log("Fast Dial folder not found, creating new one");
            chrome.bookmarks.create({
              title: "Fast Dial",
              parentId: "1"
            }, function(bookmarkNode) {
              if (bookmarkNode) {
                console.log("Created new Fast Dial folder with ID:", bookmarkNode.id);
                fdSettingsCompat.set("rootFolderId", bookmarkNode.id);
                resolve(bookmarkNode.id);
              } else {
                console.error("Failed to create Fast Dial folder");
                resolve(null);
              }
            });
          }
        });
      }
    });
  });
}

function createDefaultBookmarks(){
  if(ROOT_FOLDER_ID) {
    chrome.topSites.get(function(a){
      for(var b={},c=0,d=a.length;c<d;c++) {
        b.parentId=ROOT_FOLDER_ID;
        b.title=a[c].title;
        b.url=a[c].url;
        chrome.bookmarks.create(b);
      }
      openTabsReload();
    });
  } else {
    console.error("ROOT_FOLDER_ID not available");
  }
}

function loadI18nMessages(){
  function a(a,b,c){
    var d=getTranslate(c);
    if(""!==d) {
      document.querySelector(a)[b]=d;
    }
  }
  
  a("title","innerText","fdPageTitle");
  a("[data-i18n=\"fd-intro-header\"]","innerHTML","fdIntroHeader");
  a("[data-i18n=\"fd-intro-text-1\"]","innerHTML","fdIntroText1");
  a("[data-i18n=\"fd-intro-text-2\"]","innerHTML","fdIntroText2");
  a("[data-i18n=\"fd-thumb-cmenu-remove\"]","innerText","removeTitle");
  a("[data-i18n=\"fd-thumb-cmenu-refresh\"]","innerText","refreshTitle");
  a("[data-i18n=\"fd-thumb-cmenu-properties\"]","innerText","propertiesTitle");
  a("[data-i18n=\"fd-thumb-cmenu-move\"]","innerText","moveTitle");
  a("[data-i18n=\"fd-thumb-cmenu-open-in\"]","innerText","fdCmenuOpenIn");
  a("[data-i18n=\"fd-thumb-cmenu-open-new-tab\"]","innerText","fdCmenuNewTab");
  a("[data-i18n=\"fd-thumb-cmenu-open-new-window\"]","innerText","fdCmenuNewWindow");
  a("[data-i18n=\"fd-thumb-cmenu-open-new-incognito\"]","innerText","fdCmenuNewIncWindow");
  a("[data-i18n=\"fd-page-cmenu-add-new\"]","innerText","fdCmenuAddNew");
  a("[data-i18n=\"fd-page-cmenu-refresh-all\"]","innerText","fdCmenuRefreshAll");
  a("[data-i18n=\"fd-page-cmenu-refresh-all-empty\"]","innerText","fdCmenuRefreshAllEmpty");
  a("[data-i18n=\"fd-page-cmenu-options\"]","innerText","fdCmenuOptions");
  a("[data-i18n=\"fd-app-cmenu-remove\"]","innerText","removeTitle");
  a("[data-i18n=\"fd-app-cmenu-onoff\"]","innerText","switchTitle");
  a("[data-i18n=\"fd-app-cmenu-properties\"]","innerText","propertiesTitle");
  a("[data-i18n=\"fd-app-cmenu-run-app\"]","innerText","fdCmenuRunApp");
}

function generateFDPage(){
  console.log("generateFDPage() called");
  
  // Предзагружаем все необходимые настройки
  var allSettings = [
    "st.pageBgGradient", "showPageBgImage", "st.pageColor", "pageBgImageUrl",
    "st.pageBgImageSize", "st.pageBgImageAttach", "st.pageBgImageRepeat", "st.pageBgImagePosition",
    "st.thumbColor", "st.thumbBorderWidth", "st.thumbBorderStyle", "st.thumbBorderColor",
    "st.thumbBorderRadius", "st.thumbTitleFontStyle", "st.thumbTitleSize", "st.thumbTitleColor",
    "st.thumbColorHover", "st.thumbBorderWidthHover", "st.thumbBorderStyleHover", "st.thumbBorderColorHover",
    "st.thumbBorderRadiusHover", "st.thumbTitleFontStyleHover", "st.thumbTitleSizeHover", "st.thumbTitleColorHover",
    "st.thumbIndent", "st.thumbOpacity", "st.thumbOpacityHover", "st.thumbScreenshotIndent",
    "showThumbShadow", "quantityX", "maxPageWidth", "showAppsBar", "hideFastDial", "hideAppsBarScroll",
    "showBackLink", "subFolderId", "showPlusButton"
  ];
  
  fdSettingsCompat.preloadSettings(allSettings).then(function() {
    console.log("All settings preloaded, starting page generation");
    var a=new BaseThumbnail;
    
    // Получаем все настройки асинхронно
    Promise.all([
      fdSettingsCompat.get("st.pageBgGradient"),
    fdSettingsCompat.get("showPageBgImage"),
    fdSettingsCompat.get("st.pageColor"),
    fdSettingsCompat.get("pageBgImageUrl"),
    fdSettingsCompat.get("st.pageBgImageSize"),
    fdSettingsCompat.get("st.pageBgImageAttach"),
    fdSettingsCompat.get("st.pageBgImageRepeat"),
    fdSettingsCompat.get("st.pageBgImagePosition"),
    fdSettingsCompat.get("st.thumbColor"),
    fdSettingsCompat.get("st.thumbBorderWidth"),
    fdSettingsCompat.get("st.thumbBorderStyle"),
    fdSettingsCompat.get("st.thumbBorderColor"),
    fdSettingsCompat.get("st.thumbBorderRadius"),
    fdSettingsCompat.get("st.thumbTitleFontStyle"),
    fdSettingsCompat.get("st.thumbTitleSize"),
    fdSettingsCompat.get("st.thumbTitleColor"),
    fdSettingsCompat.get("st.thumbColorHover"),
    fdSettingsCompat.get("st.thumbBorderWidthHover"),
    fdSettingsCompat.get("st.thumbBorderStyleHover"),
    fdSettingsCompat.get("st.thumbBorderColorHover"),
    fdSettingsCompat.get("st.thumbBorderRadiusHover"),
    fdSettingsCompat.get("st.thumbTitleFontStyleHover"),
    fdSettingsCompat.get("st.thumbTitleSizeHover"),
    fdSettingsCompat.get("st.thumbTitleColorHover"),
    fdSettingsCompat.get("st.thumbIndent"),
    fdSettingsCompat.get("st.thumbOpacity"),
    fdSettingsCompat.get("st.thumbOpacityHover"),
    fdSettingsCompat.get("st.thumbScreenshotIndent")
  ]).then(function(settings) {
    var b = settings[0]; // st.pageBgGradient
    var c = settings[1]; // showPageBgImage
    
    appendStyle({
      body: {
        "background-color": settings[2],
        "background-image": "url(" + settings[3] + ")",
        "background-size": settings[4],
        "background-attachment": "true" === settings[5] ? "fixed" : "scroll",
        "background-repeat": settings[6],
        "background-position": settings[7]
      },
      ".custom-style": {
        "background-color": settings[8],
        border: settings[9] + "px " + settings[10] + " " + settings[11],
        "border-radius": settings[12] + "px",
        font: settings[13] + " " + settings[14] + "px \"Roboto\", \"Helvetica\", \"Arial\", sans-serif",
        color: settings[15]
      },
      ".custom-style:hover": {
        "background-color": settings[16],
        border: settings[17] + "px " + settings[18] + " " + settings[19],
        "border-radius": settings[20] + "px",
        font: settings[21] + " " + settings[22] + "px \"Roboto\", \"Helvetica\", \"Arial\", sans-serif",
        color: settings[23]
      },
      ".box": {
        margin: settings[24] + "px",
        opacity: settings[25]
      },
      ".box:hover": {
        opacity: settings[26]
      },
      ".new-box": {
        margin: settings[24] + "px"
      },
      ".screenshot": {
        margin: settings[27] + "px",
        "border-radius": settings[12] + "px " + settings[12] + "px 0 0"
      },
      ".screenshot:hover": {
        "border-radius": settings[20] + "px " + settings[20] + "px 0 0"
      }
    });
    
    if (b && "false" === c) {
      document.body.classList.add(gradients[b]);
    }
    
    console.log("Calling generateThumbnails with CUR_FOLDER_ID:", CUR_FOLDER_ID);
    generateThumbnails(CUR_FOLDER_ID);
    
    // Получаем остальные настройки асинхронно
    Promise.all([
      fdSettingsCompat.get("showAppsBar"),
      fdSettingsCompat.get("hideFastDial"),
      fdSettingsCompat.get("hideAppsBarScroll")
    ]).then(function(appSettings) {
      var showAppsBar = appSettings[0];
      var hideFastDial = appSettings[1];
      var hideAppsBarScroll = appSettings[2];
      
      if ("true" === showAppsBar) {
        var d = document.getElementById("layout"), e = document.getElementById("apps-bar");
        d.style.setProperty("margin-top", "25px");
        if ("true" !== hideFastDial) {
          e.style.setProperty("display", "block");
        }
        e.addEventListener("click", function(a) {
          a.preventDefault();
          a.stopPropagation();
          generateAppsList();
        });
      }
      
      if("true"===hideAppsBarScroll) {
        document.addEventListener("scroll",function(){
          var b=window.pageYOffset,c=document.getElementById("apps-bar"),d=c.classList.contains("apps-bar-close"),e=showAppsBar;
          "true"===e&&(b>a.getHeight()&&d?c.style.setProperty("display","none"):c.style.setProperty("display","block"));
        });
      }
      
      loadI18nMessages();
      $(document).contextMenu("pageMenu", {
        bindings: {
          "add-new": function() {
            addThumbnail();
          },
          "refresh-all": function() {
            for (var a = document.querySelectorAll("div.thumbnail:not([role=\"back\"]):not([screenshot-src=\"file\"])"), b = 0, c = a.length; b < c; b++) {
              refreshThumbnail(a[b].getAttribute("data-url"));
            }
          },
          "refresh-all-empty": function() {
            for (var a = document.querySelectorAll("[has-screenshot=\"false\"]"), b = 0, c = a.length; b < c; b++) {
              refreshThumbnail(a[b].getAttribute("data-url"));
            }
          },
          "options": function() {
            chrome.tabs.create({url: "/options.html", active: !0});
          }
        }
      });
    });
  });
  }); // Закрываем блок fdSettingsCompat.preloadSettings
}

function initManageButton(){
  var a=document.getElementById("btn-add-new-thumbnail");
  var b=document.getElementById("btn-manage-page-image");
  var c=document.getElementById("btn-manage-page-gradient");
  var d=document.getElementById("btn-open-settings");
  
  if(a) {
    a.addEventListener("click",function(){
      addThumbnail();
    });
  }
  
  if(b) {
    b.addEventListener("click",function(){
      var a=new BGImageManager("/backgrounds");
      var b=new MDLDialog({
        title:getTranslate("optDlgManageBgImageTitle"),
        content:a.getNode(),
        width:600,
        height:400,
        position:{of:"document"},
        actions:[
          {
            text:getTranslate("cancelTitle"),
            click:function(){
              this.close();
            }
          },
          {
            text:getTranslate("installTitle"),
            click:function(){
              a.setBackground()&&(openTabsReload(),this.close());
            }
          },
          {
            text:getTranslate("removeTitle"),
            click:function(){
              a.removeSelected();
            }
          },
          {
            text:getTranslate("addTitle"),
            click:function(){
              a.runSelectBgImage();
            }
          }
        ]
      });
      b.show();
    });
  }
  
  if(c) {
    c.addEventListener("click",function(){
      var a=new BGGradientManager;
      var b=new MDLDialog({
        title:getTranslate("optDlgManageThemesTitle"),
        content:a.getNode(),
        width:600,
        height:400,
        position:{of:"document"},
        actions:[
          {
            text:getTranslate("cancelTitle"),
            click:function(){
              this.close();
            }
          },
          {
            text:getTranslate("installTitle"),
            click:function(){
              a.setBackground()&&(fdSettings.set("showPageBgImage","false"),openTabsReload(),this.close());
            }
          }
        ]
      });
      b.show();
    });
  }
  
  if(d) {
    d.addEventListener("click",function(){
      window.open("/options.html","_blank");
    });
  }
}

function showFastDial(a){for(var b=["#layout","#apps-bar","#manage-button-toggle"],c=0,d=b.length;c<d;c++){var e=b[c],f=document.querySelector(e);a?"#apps-bar"===e?f.style.setProperty("display","block"):f.style.removeProperty("display"):f.style.setProperty("display","none")}}

function init(){
  console.log("Fast Dial init() started");
  // Инициализируем переменные асинхронно
  Promise.all([
    fdSettingsCompat.get("rootFolderId"),
    getCurrentFolderId()
  ]).then(function(results) {
    ROOT_FOLDER_ID = results[0] || results[1]; // Используем результат из getCurrentFolderId если rootFolderId пустой
    CUR_FOLDER_ID = results[1];
    
    console.log("Init completed - ROOT_FOLDER_ID:", ROOT_FOLDER_ID, "CUR_FOLDER_ID:", CUR_FOLDER_ID);
    
    if("true"===fdSettings.get("hideFastDial")) {
      showFastDial(!1);
    }
    
    if(CUR_FOLDER_ID) {
      console.log("Getting bookmark info for CUR_FOLDER_ID:", CUR_FOLDER_ID);
      chrome.bookmarks.get(CUR_FOLDER_ID,function(a){
        console.log("chrome.bookmarks.get result for CUR_FOLDER_ID:", a);
        if(a && a[0]) {
          chrome.bookmarks.get(a[0].parentId,function(a){
            console.log("chrome.bookmarks.get result for parent:", a);
            if(a && a[0]) {
              parentFolder.id=a[0].id;
              parentFolder.title=a[0].title;
              console.log("Calling generateFDPage()");
              generateFDPage();
              chrome.runtime.sendMessage({action:"contextMenuReload"});
            } else {
              console.error("Parent folder not found");
            }
          });
        } else {
          console.error("Current folder not found");
        }
      });
    } else {
      console.error("Failed to initialize Fast Dial - no folder ID available");
    }
  }).catch(function(error) {
    console.error("Error in init():", error);
  });
  
  chrome.runtime.onMessage.addListener(function(a){
    switch(a.action){
      case"captureBegin":
        var b=new CustomEvent("captureBegin",{detail:{captureUrl:a.url}});
        var c=".thumbnail[data-url=\""+a.url+"\"]";
        var d=document.querySelector(c);
        if(d) d.dispatchEvent(b);
        break;
      case"captureEnd":
        var b=new CustomEvent("captureEnd",{detail:{captureUrl:a.url}});
        var c=".thumbnail[data-url=\""+a.url+"\"]";
        var d=document.querySelector(c);
        if(d) d.dispatchEvent(b);
        break;
      case"hideFastDial":
        if(a.hide) {
          showFastDial(!1);
        } else {
          var e=new BaseThumbnail;
          showFastDial(!0);
          e.resize();
        }
        break;
    }
  });
  
  window.addEventListener("resize",function(){
    var a=new BaseThumbnail;
    a.resize();
  },!1);
  
  initManageButton();
}

window.addEventListener("DOMContentLoaded",init,!0);