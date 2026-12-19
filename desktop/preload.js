// Runs before the game's own scripts. It tells the game it is inside the PC app and hands it the save files,
// the same way the iPhone (Scriptable) version does (see src/08_save.js).
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

let saves = {};
try { saves = ipcRenderer.sendSync('xb:read-saves') || {}; } catch (e) { saves = {}; }

contextBridge.exposeInMainWorld('__XB_NATIVE', true);
contextBridge.exposeInMainWorld('__XB_HOST', 'pc');
contextBridge.exposeInMainWorld('__XB_SAVES', saves);

// Multiplayer: the game calls these, and main.js does the networking (net.js). Only the PC app has them, so the browser
// and iPhone versions never show the MULTIPLAYER button.
let listener = null;
ipcRenderer.on('xb:net-event', (e, type, data) => { if (listener) listener(type, data); });
const net = (op, arg) => ipcRenderer.invoke('xb:net', op, arg);
contextBridge.exposeInMainWorld('__XB_NET', {
  version: ipcRenderer.sendSync('xb:game-version'), // two games play together only when this is the same
  status: () => net('status'),
  hostCode: () => net('hostCode'),
  hostLan: info => net('hostLan', info),
  joinCode: code => net('joinCode', code),
  joinAddr: addr => net('joinAddr', addr),
  findLan: on => net('findLan', !!on),
  send: text => ipcRenderer.send('xb:net-send', text),
  close: () => net('close'),
  on: fn => { listener = fn; }, // one listener: a new one takes over, null removes it
});
