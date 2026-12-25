/*
 * ContextMenu - jQuery plugin for right-click context menus
 *
 * Author: Chris Domigan
 * Contributors: Dan G. Switzer, II
 * Parts of this plugin are inspired by Joern Zaefferer's Tooltip plugin
 *
 * Dual licensed under the MIT and GPL licenses:
 *   http://www.opensource.org/licenses/mit-license.php
 *   http://www.gnu.org/licenses/gpl.html
 *
 * Version: r2
 * Date: 16 July 2007
 *
 * For documentation visit http://www.trendskitchens.co.nz/jquery/contextmenu/
 *
 */

;(function($) {
  var menu, trigger, content, hash, currentTarget
  var defaults = {
    eventPagePosX: 'pageX',
    eventPagePosY: 'pageY',
    eventClientPosX: 'clientX',
    eventClientPosY: 'clientY',
    onContextMenu: null,
    onShowMenu: null,
  }

  $.fn.contextMenu = function(id, options) {
    if (!menu) {
      // Create singleton menu
      menu = $('<div id="jqContextMenu" class="animated fadeIn"></div>')
        .hide()
        .css({ position: 'absolute', zIndex: '500' })
        .appendTo('body')
        .bind('click', function(e) {
          e.stopPropagation()
        })
    }

    hash = hash || []
    hash.push({
      id: id,
      bindings: options.bindings || {},
      onContextMenu: options.onContextMenu || defaults.onContextMenu,
      onShowMenu: options.onShowMenu || defaults.onShowMenu,
      eventPagePosX: options.eventPagePosX || defaults.eventPagePosX,
      eventPagePosY: options.eventPagePosY || defaults.eventPagePosY,
      eventClientPosX: options.eventClientPosX || defaults.eventClientPosX,
      eventClientPosY: options.eventClientPosY || defaults.eventClientPosY,
    })

    var index = hash.length - 1
    $(this).bind('contextmenu', function(e) {
      // Check if onContextMenu() defined
      var bShowContext = !!hash[index].onContextMenu ? hash[index].onContextMenu(e) : true
      if (bShowContext) display(index, this, e, options)
      return false
    })
    return this
  }

  function display(index, trigger, e, options) {
    var cur = hash[index]
    content = $('#' + cur.id)
      .find('ul:first')
      .clone(true)

    // Send the content to the menu
    menu.html(content)

    // if there's an onShowMenu, run it now -- must run after content has been added
    // if you try to alter the content variable before the menu.html(), IE6 has issues
    // updating the content
    if (!!cur.onShowMenu) menu = cur.onShowMenu(e, menu)

    $.each(cur.bindings, function(id, func) {
      $('#' + id, menu).bind('click', function(e) {
        hide()
        func(trigger, currentTarget)
      })
    })

    menu.css({ left: e[cur.eventPagePosX], top: e[cur.eventPagePosY] }).show()

    if (e[cur.eventClientPosX] + menu.width() > window.innerWidth) {
      menu.css({ left: e[cur.eventPagePosX] - menu.width() }).show()
    }
    if (e[cur.eventClientPosY] + menu.height() > window.innerHeight) {
      menu.css({ top: e[cur.eventPagePosY] - menu.height() }).show()
    }

    $(document).one('click', hide)
  }

  function hide() {
    menu.hide()
  }

  // Apply defaults
  $.contextMenu = {
    defaults: function(userDefaults) {
      $.each(userDefaults, function(i, val) {
        if (typeof val == 'object' && defaults[i]) {
          $.extend(defaults[i], val)
        } else defaults[i] = val
      })
    },
  }
})(jQuery)

$(function() {
  $('div.contextMenu').hide()
})
