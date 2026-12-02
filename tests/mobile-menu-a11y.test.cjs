'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');

test('mobile menu exposes its real expanded state to assistive technology',()=>{
  assert.match(app,/function toggleMenu\(\)[\s\S]*?setAttribute\('aria-expanded',String\(opened\)\)/);
  assert.match(app,/function closeMenu\(\)[\s\S]*?setAttribute\('aria-expanded','false'\)/);
  assert.match(app,/\$\('#bottom-more'\)\?\.setAttribute\('aria-expanded'/);
});
