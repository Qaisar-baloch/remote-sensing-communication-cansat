const $ = id => document.getElementById(id)
const channels = {7:'Relative altitude · m', 5:'Temperature · °C', 6:'Pressure · Pa',
                  8:'Roll · °', 9:'Pitch · °', 10:'ADC · V'}
let rows, timer
for (const [i, name] of Object.entries(channels)) $('channel').add(new Option(name, i))
$('channel').value = '7'

function parse(line) {
  const fields = line.split(',').map(s => s.trim())
  if (fields.length !== 11 || !/^([01]?\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(fields[0])) return null
  const values = fields.slice(1).map(Number)
  if (fields.slice(1).some(s => !/^-?\d+(\.\d+)?$/.test(s)) ||
      values.some(n => !Number.isFinite(n) || Math.abs(n) > 1e10)) return null
  const [id, lat, lon, flag] = values
  if (!Number.isSafeInteger(id) || id < 0 || Math.abs(lat)>90 || Math.abs(lon)>180 ||
      ![0,1].includes(flag)) return null
  return [fields[0], ...values]
}

function stop() {
  clearInterval(timer)
  timer = null
  $('play').textContent = 'Play'
}
function load(lines, title) {
  stop()
  const valid = lines.map(parse).filter(Boolean)
  if (!valid.length || valid.length > 30000) throw Error('Expected 1–30,000 valid GCS rows.')
  rows = valid
  let gaps = 0, resets = 0
  for (let i=1; i<rows.length; i++) {
    const delta = rows[i][1] - rows[i-1][1]
    if (delta <= 0) resets++
    else gaps += delta - 1
  }
  $('error').textContent = ''
  $('status').textContent = title + ' · ' + rows.length + ' packets · ' + gaps +
    ' skipped IDs · ' + resets + ' repeats/reversals · ' + (lines.length-rows.length) + ' invalid rows'
  $('step').max = rows.length-1
  $('step').value = 0
  render()
}
function render() {
  const i = Number($('step').value), row = rows[i]
  $('tiles').replaceChildren(...[7,5,6,10].map(k => {
    const card = document.createElement('article'), value = document.createElement('strong')
    card.textContent = channels[k]
    value.textContent = row[k].toFixed(2)
    card.append(value)
    return card
  }))
  $('stamp').textContent = '#' + row[1] + ' · ' + row[0]
  $('detail').textContent = 'GPS ' + row[2] + ', ' + row[3] + ' · Update flag ' + row[4] +
    ' · Roll ' + row[8] + '° · Pitch ' + row[9] + '° · ' + channels[$('channel').value] + ' ' + row[$('channel').value]
  chart(rows.map(r => r[$('channel').value]), rows.map(r => '#' + r[1]), i)
}
$('play').onclick = () => {
  if (timer) return stop()
  if (+$('step').value === rows.length-1) $('step').value = 0
  $('play').textContent = 'Pause'
  timer = setInterval(() => {
    $('step').stepUp()
    render()
    if (+$('step').value >= rows.length-1) stop()
  }, 250)
}
$('file').onchange = async e => {
  const file = e.target.files[0]
  if (!file) return
  try {
    if (file.size > 5000000) throw Error('Maximum log size is 5 MB.')
    load((await file.text()).split(/\r?\n/).filter(s=>s.trim()), file.name)
  } catch (err) { $('error').textContent = err.message + ' Previous trace retained.' }
  e.target.value = ''
}
$('save').onclick = () => {
  const link = document.createElement('a')
  link.download = 'packets.csv'
  link.href = URL.createObjectURL(new Blob([rows.map(r=>r.join(',')).join('\n')], {type:'text/csv'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
$('step').oninput = $('channel').onchange = window.onresize = render
$('reset').onclick = () => load(Array.from({length:120}, (_,i) => {
  const t = new Date(i*1000).toISOString().slice(11,19)
  const h = Math.max(0, 560 - 5*i)
  return [t,i,0,0,0,(22+i/40).toFixed(2),101325-h*11,h,
          Math.round(Math.sin(i)*8),Math.round(Math.cos(i)*6),2.7].join(',')
}), 'Synthetic descent')
$('reset').click()
