/* PinWraith iOS wrapper stub.
 * Not part of the web root and not injected into index.html in this scaffold.
 * A later PR, after owner OK, can load this file from the bundled copy and call:
 *   window.PinWraithNative.hapticCommit()
 *   window.PinWraithNative.consumeOpenedFile()
 * The Swift plugin of the same name already exists in the iOS target.
 */
(function (global) {
  'use strict';
  var Native = global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.PinWraithNative;
  global.PinWraithNative = {
    hapticCommit: function () {
      if (!Native || !Native.hapticCommit) return Promise.resolve({ ok: false, reason: 'plugin-missing' });
      return Native.hapticCommit();
    },
    consumeOpenedFile: function () {
      if (!Native || !Native.consumeOpenedFile) return Promise.resolve({ ok: false, reason: 'plugin-missing' });
      return Native.consumeOpenedFile();
    }
  };
})(typeof window !== 'undefined' ? window : this);
