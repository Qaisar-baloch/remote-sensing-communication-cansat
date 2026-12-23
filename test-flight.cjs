const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const source = fs.readFileSync('flight.js','utf8').split("$('play').onclick")[0]
const elements = {}
function element(id) {
  return elements[id] ||= {add(){},replaceChildren(){},append(){}}
}
const {parse,load} = vm.runInNewContext(source + '\n;({parse,load})', {
  document:{getElementById:element,createElement:()=>element('card')},
  Option:class {},clearInterval,chart(){}
})
const row = '12:00:01,3,24.123,67.1,1,25,101325,22.5,4,-3,2.1'
assert.equal(parse(row)[7],22.5)
for (const bad of ['bad',row+',0',row.replace('22.5','NaN'),row.replace('24.123','91')])
  assert.equal(parse(bad),null)
load([row,'bad',row.replace(',3,',',5,')],'test')
assert.match(elements.status.textContent,/1 skipped IDs.*1 invalid/)
assert.throws(()=>load(['bad'],'test'))
