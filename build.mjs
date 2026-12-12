import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {parse} from './worker.mjs'
const page=fs.readFileSync('page.html','utf8')
assert(!page.includes('Fantasy')&&!page.includes('模拟数据'))
const el={},doc={querySelector:s=>el[s]??={value:'',close(){},showModal(){}},addEventListener:(k,f)=>el[k]=f}
vm.runInNewContext(page.split('<script>')[1].split('</script>')[0],{document:doc,location:{protocol:'file:'},setInterval(){},scrollTo(){}})
assert(el['.list'].innerHTML.includes('Google'))
el.click({target:{closest:()=>({id:'night',dataset:{}})}})
assert.equal(el['#app'].className,'B')
assert.equal(parse('<item><title>Test</title><link>https://example.com</link><pubDate>'+new Date().toUTCString()+'</pubDate></item>',[2,'test']).length,1)
fs.mkdirSync('dist/server',{recursive:true})
fs.writeFileSync('dist/server/index.js','const INITIAL='+JSON.stringify(JSON.parse(fs.readFileSync('data/latest.json','utf8')))+';const PAGE='+JSON.stringify(page)+';\n'+fs.readFileSync('worker.mjs','utf8').replace('export function parse','function parse').replace('export async function collect','async function collect'))
console.log('checks passed')
