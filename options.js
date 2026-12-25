'use strict';

var optionsHash = {
  "quantity-x": "quantityX",
  "quantity-y": "quantityY", 
  "max-page-width": "maxPageWidth",
  "delay-creating-screenshot": "delayCreatingScreenshot",
  "screenshot-quality": "screenshotQuality",
  "show-apps-bar": "showAppsBar",
  "hide-apps-bar-scroll": "hideAppsBarScroll",
  "show-back-link": "showBackLink",
  "show-plus-button": "showPlusButton",
  "refresh-folder-screenshot": "refreshFolderScreenshot",
  "open-links-in-new-tab": "openLinksInNewTab",
  "show-folder-screenshot": "showFolderScreenshot",
  "show-visits": "showVisits",
  "show-site-icon": "showSiteIcon",
  "show-thumbnail-shadow": "showThumbShadow",
  "thumbnail-indent": "st.thumbIndent",
  "page-color": "st.pageColor",
  "show-page-bg-image": "showPageBgImage",
  "page-bg-image-size": "st.pageBgImageSize",
  "page-bg-image-attach": "st.pageBgImageAttach",
  "page-bg-image-repeat": "st.pageBgImageRepeat",
  "page-bg-image-position": "st.pageBgImagePosition",
  "screenshot-indent": "st.thumbScreenshotIndent",
  "thumbnail-bg-color": "st.thumbColor",
  "thumbnail-bg-color-hover": "st.thumbColorHover",
  "thumbnail-border-width": "st.thumbBorderWidth",
  "thumbnail-border-width-hover": "st.thumbBorderWidthHover",
  "thumbnail-border-radius": "st.thumbBorderRadius",
  "thumbnail-border-radius-hover": "st.thumbBorderRadiusHover",
  "thumbnail-border-style": "st.thumbBorderStyle",
  "thumbnail-border-style-hover": "st.thumbBorderStyleHover",
  "thumbnail-border-color": "st.thumbBorderColor",
  "thumbnail-border-color-hover": "st.thumbBorderColorHover",
  "thumbnail-title-font-size": "st.thumbTitleSize",
  "thumbnail-title-font-size-hover": "st.thumbTitleSizeHover",
  "thumbnail-title-font-style": "st.thumbTitleFontStyle",
  "thumbnail-title-font-style-hover": "st.thumbTitleFontStyleHover",
  "thumbnail-title-font-color": "st.thumbTitleColor",
  "thumbnail-title-font-color-hover": "st.thumbTitleColorHover",
  "thumbnail-opacity": "st.thumbOpacity",
  "thumbnail-opacity-hover": "st.thumbOpacityHover"
};

var getTranslate = chrome.i18n.getMessage;

function initShareMenu() {
  var a = "https://chrome.google.com/webstore/detail/fast-dial/fdnbdgmkhikelgaohpgdpcecklddmpaj";
  var b = "FastDial Revanced for Google Chrome";
  var c = document.querySelectorAll(".header .header__share .mdl-menu__item");
  
  for (var d = 0; d < c.length; d++) {
    c[d].addEventListener("click", function(c) {
      switch (c.target.id) {
        case "share-vkontakte":
          var d = encodeURI("https://vk.com/share.php?url=" + a + "&title=" + b);
          window.open(d, "_blank");
          break;
        case "share-facebook":
          var d = encodeURI("https://www.facebook.com/sharer/sharer.php?u=" + a + "&t=" + b);
          window.open(d, "_blank");
          break;
        case "share-twitter":
          var d = encodeURI("https://www.twitter.com/intent/tweet?url=" + a + "&text=" + b);
          window.open(d, "_blank");
          break;
        default:
          break;
      }
    });
  }
}

function initSelectRootFolder() {
  var a = document.getElementById("btn-select-root-folder");
  
  chrome.bookmarks.get(fdSettings.get("rootFolderId"), function(b) {
    var c = " " + b[0].title;
    a.querySelector("i").insertAdjacentText("afterend", c);
  });
  
  a.addEventListener("click", function() {
    var b = BMChooser({
      onlyFolder: true,
      expandTree: false,
      multiSelect: false,
      openLink: false
    });
    
    var c = new MDLDialog({
      title: getTranslate("optDlgChooseRootFolderTitle"),
      content: b.getNode(),
      width: 400,
      height: 400,
      position: {of: ".main-container"},
      actions: [{
        text: getTranslate("cancelTitle"),
        click: function() {
          this.close();
        }
      }, {
        text: getTranslate("saveTitle"),
        click: function() {
          var c = b.getSelected();
          if (c && c.length === 1) {
            fdSettings.set("rootFolderId", c[0]);
            chrome.bookmarks.get(fdSettings.get("rootFolderId"), function(b) {
              var c = " " + b[0].title + "...";
              var d = a.querySelector("i");
              d.nextSibling.remove();
              d.insertAdjacentText("afterend", c);
            });
            this.close();
          }
        }
      }]
    });
    
    c.show();
  });
}

function initSaveSettings() {
  function a() {
    for (var a, b = document.querySelectorAll(".mdl-slider"), c = 0; c < b.length; c++) {
      a = b[c];
      if (a.id === "thumbnail-opacity") {
        var d = parseInt(a.value, 10) / 100;
        fdSettings.set(optionsHash[a.id], d);
      } else if (a.id === "thumbnail-opacity-hover") {
        var d = parseInt(a.value, 10) / 100;
        fdSettings.set(optionsHash[a.id], d);
      } else {
        fdSettings.set(optionsHash[a.id], a.value);
      }
    }
  }
  
  function b() {
    for (var a = document.querySelectorAll(".mdl-switch"), b = 0; b < a.length; b++) {
      var c = a[b];
      var d = c.querySelector("input").getAttribute("id");
      var e = c.classList.contains("is-checked");
      fdSettings.set(optionsHash[d], e);
    }
  }
  
  function c() {
    for (var a = document.querySelectorAll(".color-field"), b = 0; b < a.length; b++) {
      var c = a[b];
      var d = c.querySelector(".color-field__value").innerText;
      fdSettings.set(optionsHash[c.id], d);
    }
  }
  
  function d() {
    for (var a = document.querySelectorAll(".mdl-radio"), b = 0; b < a.length; b++) {
      var c = a[b];
      var d = c.classList.contains("is-checked");
      if (d) {
        var e = c.querySelector("input");
        var f = e.getAttribute("name");
        var g = e.getAttribute("value");
        
        if (f === "page-bg-image-position-hr") {
          fdSettings.set(optionsHash["page-bg-image-position"], g);
        } else if (f === "page-bg-image-position-vr") {
          var h = fdSettings.get(optionsHash["page-bg-image-position"]);
          fdSettings.set(optionsHash["page-bg-image-position"], h + " " + g);
        } else {
          fdSettings.set(optionsHash[f], g);
        }
      }
    }
  }
  
  function e() {
    for (var a = document.querySelectorAll(".border-style-widget"), b = 0; b < a.length; b++) {
      var c = a[b];
      var d = c.querySelector("[checked]");
      var e = d.getAttribute("data-value");
      fdSettings.set(optionsHash[c.id], e);
    }
  }
  
  function f() {
    for (var a = document.querySelectorAll(".font-style-widget"), b = 0; b < a.length; b++) {
      var c = a[b];
      var d = c.querySelectorAll("[checked]");
      if (!d.length) {
        fdSettings.set(optionsHash[c.id], "normal");
      } else {
        for (var e = [], f = 0; f < d.length; f++) {
          e.push(d[f].getAttribute("data-value"));
        }
        fdSettings.set(optionsHash[c.id], e.join(" "));
      }
    }
  }
  
  var g = document.getElementById("btn-save-settings");
  g.insertAdjacentText("afterbegin", getTranslate("optBtnSaveSettings"));
  g.addEventListener("click", function() {
    a();
    b();
    c();
    d();
    e();
    f();
    openTabsReload();
  });
}

function initServiceExport() {
  var a = document.querySelector("#btn-export-settings");
  a.addEventListener("click", function() {
    var a = document.createElement("a");
    var b = "data:text/plain," + encodeURIComponent(JSON.stringify(localStorage));
    a.setAttribute("download", "fastdial_settings.json");
    a.setAttribute("href", b);
    a.click();
  });
}

function initServiceImport() {
  var a = document.querySelector("#btn-import-settings");
  a.addEventListener("click", function() {
    var a = ".main-container";
    displayMessage(a, "yesnoDialog", "optDlgConfirmImpTitle", "optDlgConfirmImpMsg", function() {
      var b = document.querySelector("#input-import-file");
      b.addEventListener("change", function b() {
        var c = new FileReader();
        c.addEventListener("loadend", function b() {
          try {
            var c = JSON.parse(this.result);
            for (var d in c) {
              fdSettings.set(d, c[d]);
            }
            var e = "okDialog";
            var f = "optDlgImpSuccessTitle";
            var g = "optDlgImpSuccessMsg";
            displayMessage(a, e, f, g, function() {
              window.location.reload(true);
              openTabsReload();
            });
          } catch (b) {
            console.error(b.stack);
            var e = "okDialog";
            var f = "optDlgImpErrorTitle";
            var g = "optDlgImpErrorMsg";
            displayMessage(a, e, f, g);
          }
          this.removeEventListener("loadend", b);
        });
        c.readAsText(this.files[0]);
        this.value = null;
        this.removeEventListener("change", b);
      });
      b.click();
    });
  });
}

function initServiceReset() {
  var a = document.querySelector("#btn-reset-settings");
  a.addEventListener("click", function() {
    displayMessage(".main-container", "yesnoDialog", "optDlgResetSettingsTitle", "optDlgResetSettingsMsg", function() {
      fdSettings.reset();
      chrome.runtime.sendMessage({action: "init"});
      window.location.reload(true);
      openTabsReload();
    });
  });
}

function initServiceClear() {
  var a = document.querySelector("#btn-clear-thumbnails");
  a.addEventListener("click", function() {
    displayMessage(".main-container", "yesnoDialog", "optDlgClearThumbnailTitle", "optDlgClearThumbnailMsg", function() {
      fdStorage.DB.dbConn.getAllData("bookmarks", function(a) {
        if (a !== void 0) {
          for (var b = 0; b < a.length; b++) {
            if (a[b].hasOwnProperty("thumbnail") && a[b].thumbnail !== "") {
              var c = "/thummbnails/" + a[b].thumbnail;
              var d = {
                key: a[b].url,
                value: {
                  thumb_src: "",
                  thumbnail: ""
                }
              };
              fdStorage.DB.dbConn.updateData("bookmarks", d, function(a) {
                fdStorage.FS.removeFileByPath(c, function() {
                  console.log("Deleting thumbnail for \"" + a + "\" was successfully deleted.");
                  openTabsReload();
                });
              });
            }
          }
        }
      });
    });
  });
}

function initBackgroundManager() {
  var a = document.querySelector("#btn-manage-bg-image");
  a.addEventListener("click", function() {
    var a = new BGImageManager("/backgrounds");
    var b = new MDLDialog({
      title: getTranslate("optDlgManageBgImageTitle"),
      content: a.getNode(),
      width: 600,
      height: 400,
      position: {of: ".main-container"},
      actions: [{
        text: getTranslate("cancelTitle"),
        click: function() {
          this.close();
        }
      }, {
        text: getTranslate("installTitle"),
        click: function() {
          if (a.setBackground()) {
            var b = document.getElementById("show-page-bg-image");
            if (!b.checked) {
              b.parentElement.MaterialSwitch.on();
            }
            openTabsReload();
            this.close();
          }
        }
      }, {
        text: getTranslate("removeTitle"),
        click: function() {
          a.removeSelected();
        }
      }, {
        text: getTranslate("addTitle"),
        click: function() {
          a.runSelectBgImage();
        }
      }]
    });
    b.show();
  });
}

function initSliders() {
  function a(a) {
    var b = fdSettings.get(optionsHash[a.id]);
    if ({"thumbnail-opacity": true, "thumbnail-opacity-hover": true}[a.id]) {
      b = 100 * parseFloat(b, 10);
    }
    a.value = b;
    a.setAttribute("value", b);
    a.closest("td").querySelector(".slider-value").value = b;
  }
  
  for (var b = document.getElementsByClassName("mdl-slider"), c = 0; c < b.length; c++) {
    a(b[c]);
    b[c].addEventListener("input", function(a) {
      var b = a.target;
      b.setAttribute("value", b.value);
      b.closest("td").querySelector(".slider-value").value = b.value;
    });
  }
}

function initRadioButton() {
  function a(a, b) {
    if (a.value === b) {
      a.setAttribute("checked", "checked");
    }
  }
  
  for (var b = document.getElementsByClassName("mdl-radio"), c = 0; c < b.length; c++) {
    var d = b[c].querySelector("input");
    var e = fdSettings.get(optionsHash[d.name]);
    
    if (d.name === "page-bg-image-position-hr") {
      var positionValue = fdSettings.get(optionsHash["page-bg-image-position"]);
      if (positionValue && typeof positionValue === 'string') {
        var e = positionValue.split(" ")[0];
        a(d, e);
      }
    } else if (d.name === "page-bg-image-position-vr") {
      var positionValue = fdSettings.get(optionsHash["page-bg-image-position"]);
      if (positionValue && typeof positionValue === 'string') {
        var e = positionValue.split(" ")[1];
        a(d, e);
      }
    } else {
      a(d, e);
    }
  }
}

function initFontStyleWidget() {
  for (var a = document.getElementsByClassName("font-style-widget"), b = 0; b < a.length; b++) {
    var c = a[b];
    var d = fdSettings.get(optionsHash[c.id]);
    
    switch (d) {
      case "bold":
        var e = c.querySelector("[data-value=bold]");
        e.setAttribute("checked", "checked");
        break;
      case "italic":
        var f = c.querySelector("[data-value=italic]");
        f.setAttribute("checked", "checked");
        break;
      case "bold italic":
        var e = c.querySelector("[data-value=bold]");
        var f = c.querySelector("[data-value=italic]");
        e.setAttribute("checked", "checked");
        f.setAttribute("checked", "checked");
        break;
      default:
        break;
    }
  }
}

function initBorderStyleWidget() {
  for (var a = document.getElementsByClassName("border-style-widget"), b = 0; b < a.length; b++) {
    var c = a[b];
    var d = fdSettings.get(optionsHash[c.id]);
    var e = c.querySelector("[data-value=" + d + "]");
    e.setAttribute("checked", "checked");
  }
}

function initSwitches() {
  for (var a = document.getElementsByClassName("mdl-switch"), b = 0; b < a.length; b++) {
    var c = a[b].querySelector("input");
    var d = fdSettings.get(optionsHash[c.id]);
    if (d === "true" || d === "fixed") {
      c.setAttribute("checked", "checked");
    }
  }
}

function initColorPicker() {
  for (var a = document.getElementsByClassName("color-field"), b = 0; b < a.length; b++) {
    var c = a[b];
    var d = fdSettings.get(optionsHash[c.id]);
    c.firstElementChild.innerText = d;
    c.lastElementChild.style.backgroundColor = d;
    
    c.addEventListener("click", function(a) {
      var b = this;
      var c = {
        top: b.offsetTop + b.offsetHeight,
        left: b.offsetLeft + b.offsetWidth
      };
      a.preventDefault();
      a.stopPropagation();
      
      var d = document.querySelector(".colorpicker");
      var e = document.querySelector(".colorpicker__input");
      var f = document.querySelector(".colorpicker__color");
      var g = document.getElementById("colorpicker__farbtastic");
      var h = $.farbtastic(g);
      
      h.linkTo(function(a) {
        b.firstElementChild.innerText = a;
        b.lastElementChild.style.backgroundColor = a;
        e.value = a;
        f.style.backgroundColor = a;
      });
      
      h.setColor(b.firstElementChild.innerText);
      
      e.addEventListener("input", function() {
        h.setColor(this.value);
      });
      
      document.addEventListener("click", function a(b) {
        for (var c = 0; c < b.path.length; c++) {
          if (b.path[c] === d) {
            return;
          }
        }
        d.removeAttribute("style");
        document.removeEventListener("click", a);
      });
      
      d.style.display = "block";
      d.style.top = c.top + "px";
      d.style.left = c.left + "px";
    });
  }
}

function initInformationTab() {
  var a = document.querySelector(".info-about__name");
  var b = document.querySelector(".info-about__desc");
  var c = document.querySelector(".info-about__version");
  
  a.insertAdjacentText("afterbegin", getTranslate("appName"));
  b.insertAdjacentText("afterbegin", getTranslate("appDesc"));
  c.insertAdjacentText("afterbegin", getTranslate("optLblVersion") + " " + chrome.runtime.getManifest().version);
}

function loadI18nMessages() {
  function a(a, b, c) {
    var d = getTranslate(c);
    if (d !== "") {
      document.querySelector(a)[b] = d;
    }
  }
  
  a("title", "innerText", "optPageTitle");
  a("[data-i18n=\"opt-header-title\"]", "innerText", "optPageHeader");
  a("[data-i18n=\"opt-tab-general-title\"]", "innerText", "optTabGeneralTitle");
  a("[data-i18n=\"opt-tab-page-appearance-title\"]", "innerText", "optTabPageAppearanceTitle");
  a("[data-i18n=\"opt-tab-thumbnail-appearance-title\"]", "innerText", "optTabThumbnailAppearanceTitle");
  a("[data-i18n=\"opt-tab-service-title\"]", "innerText", "optTabServiceTitle");
  a("[data-i18n=\"opt-tab-info-title\"]", "innerText", "optTabInfoTitle");
  a("[data-i18n=\"opt-root-folder-title\"]", "innerText", "optRootFolderTitle");
  a("[data-i18n=\"opt-root-folder-descr\"]", "innerText", "optRootFolderDescr");
  a("[data-i18n=\"opt-num-columns-title\"]", "innerText", "optNumColumnsTitle");
  a("[data-i18n=\"opt-num-columns-descr\"]", "innerText", "optNumColumnsDescr");
  a("[data-i18n=\"opt-max-page-width-title\"]", "innerText", "optMaxPageWidthTitle");
  a("[data-i18n=\"opt-max-page-width-descr\"]", "innerText", "optMaxPageWidthDescr");
  a("[data-i18n=\"opt-delay-creating-screenshot-title\"]", "innerText", "optDelayCreatingScreenshotTitle");
  a("[data-i18n=\"opt-delay-creating-screenshot-descr\"]", "innerText", "optDelayCreatingScreenshotDescr");
  a("[data-i18n=\"opt-screenshot-quality-title\"]", "innerText", "optScreenshotQualityTitle");
  a("[data-i18n=\"opt-screenshot-quality-descr\"]", "innerText", "optScreenshotQualityDescr");
  a("[data-i18n=\"opt-screenshot-quality-low\"]", "innerText", "optScreenshotQualityLow");
  a("[data-i18n=\"opt-screenshot-quality-medium\"]", "innerText", "optScreenshotQualityMedium");
  a("[data-i18n=\"opt-screenshot-quality-high\"]", "innerText", "optScreenshotQualityHigh");
  a("[data-i18n=\"opt-show-apps-bar-title\"]", "innerText", "optShowAppsBarTitle");
  a("[data-i18n=\"opt-show-apps-bar-descr\"]", "innerText", "optShowAppsBarDescr");
  a("[data-i18n=\"opt-hide-apps-bar-scroll-title\"]", "innerText", "optHideAppsBarScrollTitle");
  a("[data-i18n=\"opt-hide-apps-bar-scroll-descr\"]", "innerText", "optHideAppsBarScrollDescr");
  a("[data-i18n=\"opt-show-back-link-title\"]", "innerText", "optShowBackLinkTitle");
  a("[data-i18n=\"opt-show-back-link-descr\"]", "innerText", "optShowBackLinkDescr");
  a("[data-i18n=\"opt-show-plus-button-title\"]", "innerText", "optShowPlusButtonTitle");
  a("[data-i18n=\"opt-show-plus-button-descr\"]", "innerText", "optShowPlusButtonDescr");
  a("[data-i18n=\"opt-refresh-folder-screenshot-title\"]", "innerText", "optRefreshFolderScreenshotTitle");
  a("[data-i18n=\"opt-refresh-folder-screenshot-descr\"]", "innerText", "optRefreshFolderScreenshotDescr");
  a("[data-i18n=\"opt-open-links-in-new-tab-title\"]", "innerText", "optOpenLinksInNewTabTitle");
  a("[data-i18n=\"opt-open-links-in-new-tab-descr\"]", "innerText", "optOpenLinksInNewTabDescr");
  a("[data-i18n=\"opt-show-page-bg-image-title\"]", "innerText", "optShowPageBgImageTitle");
  a("[data-i18n=\"opt-show-page-bg-image-descr\"]", "innerText", "optShowPageBgImageDescr");
  a("[data-i18n=\"opt-page-bg-image-size-title\"]", "innerText", "optPageBgImageSizeTitle");
  a("[data-i18n=\"opt-page-bg-image-size-descr\"]", "innerText", "optPageBgImageSizeDescr");
  a("[data-i18n=\"opt-page-bg-image-size-auto\"]", "innerText", "optPageBgImageSizeAuto");
  a("[data-i18n=\"opt-page-bg-image-size-cover\"]", "innerText", "optPageBgImageSizeCover");
  a("[data-i18n=\"opt-page-bg-image-size-contain\"]", "innerText", "optPageBgImageSizeContain");
  a("[data-i18n=\"opt-page-bg-image-attach-title\"]", "innerText", "optPageBgImageAttachTitle");
  a("[data-i18n=\"opt-page-bg-image-attach-descr\"]", "innerText", "optPageBgImageAttachDescr");
  a("[data-i18n=\"opt-page-bg-image-repeat-title\"]", "innerText", "optPageBgImageRepeatTitle");
  a("[data-i18n=\"opt-page-bg-image-repeat-descr\"]", "innerText", "optPageBgImageRepeatDescr");
  a("[data-i18n=\"opt-page-bg-image-repeat-no-repeat\"]", "innerText", "optPageBgImageRepeatNoRepeat");
  a("[data-i18n=\"opt-page-bg-image-repeat-repeat\"]", "innerText", "optPageBgImageRepeatRepeat");
  a("[data-i18n=\"opt-page-bg-image-repeat-repeat-x\"]", "innerText", "optPageBgImageRepeatRepeatHR");
  a("[data-i18n=\"opt-page-bg-image-repeat-repeat-y\"]", "innerText", "optPageBgImageRepeatRepeatVR");
  a("[data-i18n=\"opt-page-bg-image-position-title\"]", "innerText", "optPageBgImagePositionTitle");
  a("[data-i18n=\"opt-page-bg-image-position-descr\"]", "innerText", "optPageBgImagePositionDescr");
  a("[data-i18n=\"opt-page-bg-image-position-by-hr\"]", "innerText", "optPageBgImagePositionByHR");
  a("[data-i18n=\"opt-page-bg-image-position-by-vr\"]", "innerText", "optPageBgImagePositionByVR");
  a("[data-i18n=\"page-bg-image-position-hr-left\"]", "innerText", "optPageBgImagePositionLeft");
  a("[data-i18n=\"page-bg-image-position-hr-center\"]", "innerText", "optPageBgImagePositionCenter");
  a("[data-i18n=\"page-bg-image-position-hr-right\"]", "innerText", "optPageBgImagePositionRight");
  a("[data-i18n=\"page-bg-image-position-vr-top\"]", "innerText", "optPageBgImagePositionTop");
  a("[data-i18n=\"page-bg-image-position-vr-center\"]", "innerText", "optPageBgImagePositionCenter");
  a("[data-i18n=\"page-bg-image-position-vr-bottom\"]", "innerText", "optPageBgImagePositionBottom");
  a("[data-i18n=\"opt-page-color-title\"]", "innerText", "optPageColorTitle");
  a("[data-i18n=\"opt-page-color-descr\"]", "innerText", "optPageColorDescr");
  a("[data-i18n=\"opt-thumbnail-indent-title\"]", "innerText", "optThumbIndentTitle");
  a("[data-i18n=\"opt-thumbnail-indent-descr\"]", "innerText", "optThumbIndentDescr");
  a("[data-i18n=\"opt-show-folder-screenshot-title\"]", "innerText", "optShowFolderScreenshotTitle");
  a("[data-i18n=\"opt-show-folder-screenshot-descr\"]", "innerText", "optShowFolderScreenshotDescr");
  a("[data-i18n=\"opt-show-visits-title\"]", "innerText", "optShowVisitsTitle");
  a("[data-i18n=\"opt-show-visits-descr\"]", "innerText", "optShowVisitsDescr");
  a("[data-i18n=\"opt-show-site-icon-title\"]", "innerText", "optShowSiteIconTitle");
  a("[data-i18n=\"opt-show-site-icon-descr\"]", "innerText", "optShowSiteIconDescr");
  a("[data-i18n=\"opt-show-thumbnail-shadow-title\"]", "innerText", "optShowThumbnailShadowTitle");
  a("[data-i18n=\"opt-show-thumbnail-shadow-descr\"]", "innerText", "optShowThumbnailShadowDescr");
  a("[data-i18n=\"opt-screenshot-indent-title\"]", "innerText", "optScreenshotIndentTitle");
  a("[data-i18n=\"opt-screenshot-indent-descr\"]", "innerText", "optScreenshotIndentDescr");
  a("[data-i18n=\"opt-thumbnail-style-header-style\"]", "innerText", "optThumbnailStyleHeaderStyle");
  a("[data-i18n=\"opt-thumbnail-style-header-mouse-out\"]", "innerText", "optThumbnailStyleHeaderMouseOut");
  a("[data-i18n=\"opt-thumbnail-style-header-mouse-over\"]", "innerText", "optThumbnailStyleHeaderMouseOver");
  a("[data-i18n=\"opt-thumbnail-bg-color-title\"]", "innerText", "optThumbnailBgColorTitle");
  a("[data-i18n=\"opt-thumbnail-bg-color-descr\"]", "innerText", "optThumbnailBgColorDescr");
  a("[data-i18n=\"opt-thumbnail-title-font-style-title\"]", "innerText", "optThumbnailTitleFontStyleTitle");
  a("[data-i18n=\"opt-thumbnail-title-font-style-descr\"]", "innerText", "optThumbnailTitleFontStyleDescr");
  a("[data-i18n=\"opt-thumbnail-title-font-color-title\"]", "innerText", "optThumbnailTitleFontColorTitle");
  a("[data-i18n=\"opt-thumbnail-title-font-color-descr\"]", "innerText", "optThumbnailTitleFontColorDescr");
  a("[data-i18n=\"opt-thumbnail-title-font-size-title\"]", "innerText", "optThumbnailTitleFontSizeTitle");
  a("[data-i18n=\"opt-thumbnail-title-font-size-descr\"]", "innerText", "optThumbnailTitleFontSizeDescr");
  a("[data-i18n=\"opt-thumbnail-border-style-title\"]", "innerText", "optThumbnailBorderStyleTitle");
  a("[data-i18n=\"opt-thumbnail-border-style-descr\"]", "innerText", "optThumbnailBorderStyleDescr");
  a("[data-i18n=\"opt-thumbnail-border-color-title\"]", "innerText", "optThumbnailBorderColorTitle");
  a("[data-i18n=\"opt-thumbnail-border-color-descr\"]", "innerText", "optThumbnailBorderColorDescr");
  a("[data-i18n=\"opt-humbnail-border-width-title\"]", "innerText", "optThumbnailBorderWidthTitle");
  a("[data-i18n=\"opt-humbnail-border-width-descr\"]", "innerText", "optThumbnailBorderWidthDescr");
  a("[data-i18n=\"opt-thumbnail-border-radius-title\"]", "innerText", "optThumbnailBorderRadiusTitle");
  a("[data-i18n=\"opt-thumbnail-border-radius-descr\"]", "innerText", "optThumbnailBorderRadiusDescr");
  a("[data-i18n=\"opt-thumbnail-opacity-title\"]", "innerText", "optThumbnailOpacityTitle");
  a("[data-i18n=\"opt-thumbnail-opacity-descr\"]", "innerText", "optThumbnailOpacityDescr");
  a("[data-i18n=\"opt-export-settings-title\"]", "innerText", "optExportSettingsTitle");
  a("[data-i18n=\"opt-export-settings-descr\"]", "innerText", "optExportSettingsDescr");
  a("[id=\"btn-export-settings\"]", "innerText", "exportTitle");
  a("[data-i18n=\"opt-import-settings-title\"]", "innerText", "optImportSettingsTitle");
  a("[data-i18n=\"opt-import-settings-descr\"]", "innerText", "optImportSettingsDescr");
  a("[id=\"btn-import-settings\"]", "innerText", "importTitle");
  a("[data-i18n=\"opt-reset-settings-title\"]", "innerText", "optResetSettingsTitle");
  a("[data-i18n=\"opt-reset-settings-descr\"]", "innerText", "optResetSettingsDescr");
  a("[id=\"btn-reset-settings\"]", "innerText", "resetTitle");
  a("[data-i18n=\"opt-clear-thumbnails-title\"]", "innerText", "optClearThumbnailsTitle");
  a("[data-i18n=\"opt-clear-thumbnails-descr\"]", "innerText", "optClearThumbnailsDescr");
  a("[id=\"btn-clear-thumbnails\"]", "innerText", "clearTitle");
}

function init() {
  initShareMenu();
  initSelectRootFolder();
  initSliders();
  initRadioButton();
  initSwitches();
  initBorderStyleWidget();
  initFontStyleWidget();
  initColorPicker();
  initBackgroundManager();
  initSaveSettings();
  initServiceExport();
  initServiceImport();
  initServiceReset();
  initServiceClear();
  initInformationTab();
  loadI18nMessages();
}

window.addEventListener("DOMContentLoaded", init, true);