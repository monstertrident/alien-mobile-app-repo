// Runs before the game's own scripts. It tells the game it is inside the PC app and hands it the save files,
// the same way the iPhone (Scriptable) version does (see src/08_save.js).
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

let saves = {};
try { saves = ipcRenderer.sendSync('xb:read-saves') || {}; } catch (e) { saves = {}; }

contextBridge.exposeInMainWorld('__XB_NATIVE', true);
contextBridge.exposeInMainWorld('__XB_HOST', 'pc');
contextBridge.exposeInMainWorld('__XB_SAVES', saves);
