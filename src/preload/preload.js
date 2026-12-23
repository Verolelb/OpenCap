const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('opencap', {
  getLang: () => ipcRenderer.sendSync('lang:get'),
  isMaximized: () => ipcRenderer.sendSync('win:isMax'),
  invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
  send: (channel, ...args) => ipcRenderer.send(channel, ...args),
  on: (channel, cb) => {
    const listener = (_event, ...args) => cb(...args);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  }
});
