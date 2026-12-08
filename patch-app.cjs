const fs = require('fs');
let a = fs.readFileSync('src/App.jsx', 'utf8');
if (a.includes('Extras.jsx')) { console.log('App.jsx already patched'); }
else {
  const n = a.length;
  a = a.replace("import { Snackbar", "import { FindSlot, ShortcutBtn } from './components/Extras.jsx';\nimport { Snackbar");
  a = a.replace('<div className="content" ref={ref}>', '<FindSlot />\n      <div className="content" ref={ref}>');
  a = a.replace('onToggle={toggleAddressBar} />', 'onToggle={toggleAddressBar} />\n      {!!tab.url && <ShortcutBtn tab={tab} />}');
  fs.writeFileSync('src/App.jsx', a);
  console.log('App.jsx patched (' + (a.length - n) + ' chars added)');
}
