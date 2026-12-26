// Lightweight CrazyGames HTML5 SDK v3 wrapper.
// Fails gracefully when running outside CrazyGames (localhost, GitHub Pages, APK).
(function () {
  'use strict';
  const CG = (window.CG = window.CG || {});
  let inited = false;
  let lastMute = null;

  function sdk() {
    return window.CrazyGames && window.CrazyGames.SDK ? window.CrazyGames.SDK : null;
  }

  CG.init = async function () {
    if (inited) return;
    try {
      const s = sdk();
      if (!s || typeof s.init !== 'function') return;
      await s.init();
      inited = true;
      // Try to subscribe to platform mute/audio changes.
      try {
        const settings = s.game && s.game.settings;
        if (settings && typeof settings.addEventListener === 'function') {
          settings.addEventListener('change', function () {
            applyMute();
          });
        }
      } catch (e) { /* ignore */ }
      applyMute();
      startMutePoll();
    } catch (e) {
      console.warn('CrazyGames SDK init failed or unavailable:', e);
    }
  };

  function applyMute() {
    try {
      const s = sdk();
      const muted = !!(s && s.game && s.game.settings && s.game.settings.muteAudio);
      if (muted === lastMute) return;
      lastMute = muted;
      window.CG.muted = muted;
      window.dispatchEvent(new CustomEvent('cg-mute', { detail: { muted: muted } }));
    } catch (e) { /* ignore */ }
  }

  function startMutePoll() {
    // Fallback for SDKs that do not emit change events.
    setInterval(applyMute, 1000);
  }

  function safe(fnName) {
    return function () {
      try {
        const s = sdk();
        const game = s && s.game;
        if (game && typeof game[fnName] === 'function') game[fnName]();
      } catch (e) { /* ignore */ }
    };
  }

  CG.loadingStart = safe('loadingStart');
  CG.loadingStop = safe('loadingStop');
  CG.gameplayStart = safe('gameplayStart');
  CG.gameplayStop = safe('gameplayStop');

  // CrazyGames SDK v3 multiplayer ("Online with Friends") helpers.
  CG.isInstantMultiplayer = function () {
    try {
      const s = sdk();
      return Boolean(s && s.game && s.game.isInstantMultiplayer);
    } catch (e) {
      return false;
    }
  };

  CG.getInviteRoomId = function () {
    try {
      const s = sdk();
      const game = s && s.game;
      if (game && typeof game.getInviteParam === 'function') {
        return game.getInviteParam('roomId') || null;
      }
      return null;
    } catch (e) {
      return null;
    }
  };

  CG.getInviteLink = function (roomId) {
    try {
      const s = sdk();
      const game = s && s.game;
      if (game && typeof game.inviteLink === 'function') {
        return game.inviteLink({ roomId: roomId }) || null;
      }
      return null;
    } catch (e) {
      return null;
    }
  };

  CG.showInviteButton = function (roomId) {
    try {
      const s = sdk();
      const game = s && s.game;
      if (game && typeof game.showInviteButton === 'function') {
        game.showInviteButton({ roomId: roomId });
      }
    } catch (e) { /* ignore */ }
  };

  CG.hideInviteButton = function () {
    try {
      const s = sdk();
      const game = s && s.game;
      if (game && typeof game.hideInviteButton === 'function') {
        game.hideInviteButton();
      }
    } catch (e) { /* ignore */ }
  };
})();