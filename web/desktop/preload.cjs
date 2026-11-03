const { contextBridge, ipcRenderer } = require('electron')
const material = process.argv.find(arg => arg.startsWith('--erp-material='))?.split('=')[1] || 'transparent'
contextBridge.exposeInMainWorld('desktop', Object.freeze({
  material,
  minimize: () => ipcRenderer.send('desktop:control', 'minimize'),
  close: () => ipcRenderer.send('desktop:control', 'close'),
}))
