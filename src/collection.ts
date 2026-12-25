import { icon, circle, button } from './icons'
import { maps } from './core/maps'
import { skills } from './core/skills'
import { levels } from './adventure/levels'
import { weapons } from './adventure/catalog'
import { outfits, prices, unlocked, type Profile } from './progress'

export const names = ['Lumi', 'Mộc', 'Tia', 'Bắp']
export const tabs = ['Cửa hàng', 'Tủ đồ', 'Sổ kỹ năng', 'Sổ vũ khí']
export function time(seconds: number) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60)
}
export function sheet(hero: number, skin: number) {
  return `./art/hero${hero}${skin ? '-' + skin : ''}.webp`
}
export function grid(art: string, index: number, cols = 4, rows = 2) {
  return `background-image:url(./art/${art}.webp);background-size:${100 * cols}% ${100 * rows}%;background-position:${((index % cols) * 100) / (cols - 1)}% ${(Math.floor(index / cols) * 100) / (rows - 1)}%`
}
export const sprite = (a: string, i: number, c = 4, r = 2) =>
  `<i class="art" style="${grid(a, i, c, r)}"></i>`
export const portrait = (hero: number, skin: number) =>
  `<span class="portrait c${hero}"><i style="${skin ? grid('costumes', hero + 4 * (skin - 1)) : ''}"></i></span>`
const landscape = (i: number) => `<span class="landscape">${sprite('scenes', i, 3, 2)}</span>`
export function balance(p: Profile) {
  return `<span class="balance">${icon('coin')}<b>${p.coins}</b> xu</span>`
}
const back = `<div class="back">${circle('back', 'back', 'Trở lại')}</div>`
const tactics = [
  'WASD di chuyển · G nhặt súng · Giữ chuột trái để bắn · Q và E dùng kỹ năng',
  'Áp sát để bắn trúng nhiều viên. Dùng chuột phải đẩy lùi bầy bọ.',
  'Giữ chuột trái 0,6 giây để bắn xuyên hai mục tiêu thẳng hàng.',
  'Nhấn G ở công tắc. Bắn bọt vào giữa nhóm quái để gây sát thương vùng.',
  'Giữ chuột phải tích điện. Tránh bị đánh trúng khi đang lấy đà.',
  'Nhặt lõi để nạp trượng. Dùng chuột phải tạo vùng băng làm chậm.',
  'Di chuyển để lái đường về của phi tiêu qua bầy bọ.',
  'Ghim tên bằng chuột phải để giữ khoảng cách. Tìm rương ở nhánh phụ.',
  'Đặt bọt dính trên đường quái đi. Tránh vùng cảnh báo trước khi phản công.',
]
export function stages(adventure: boolean, id: number, p: Profile) {
  const l = levels[id],
    m = maps[id]
  const card = (k: number) =>
    `<button data-stage="${k}" class="place" aria-pressed="${id === k}">${landscape(k)}<strong>${maps[k].name}</strong></button>`
  const stage = (
    k: number,
  ) => `<button data-stage="${k}" class="level" aria-pressed="${id === k}" ${k > unlocked(p) ? 'disabled' : ''}>
 <span>${k + 1}</span><b>${levels[k].name}</b>${p.best[k] ? icon('check') : k > unlocked(p) ? icon('lock') : icon('play')}</button>`
  const region = (j: number) =>
    `<article>${landscape(j)}<h3>${levels[3 * j].region}</h3>${[0, 1, 2].map((i) => stage(3 * j + i)).join('')}</article>`
  return `${back}<h2>${adventure ? 'Chọn màn' : 'Chọn bản đồ'}</h2>
 <div class="zones ${adventure ? 'campaign' : 'versus'}">${adventure ? [0, 1, 2].map(region).join('') : maps.map((_, i) => card(i)).join('')}</div>
 <div class="summary">${
   adventure
     ? `${sprite('weapons', l.weapon)}<div><b>${l.objective}</b><small>${weapons[l.weapon].name} · +${p.best[id] ? l.replay : l.reward} xu ${p.best[id] ? '· Kỷ lục ' + time(Math.ceil(p.best[id] / 60)) : ''}<br>${tactics[id]}</small></div>`
     : `<div><b>${m.name} · ${p.wins[id]} trận thắng</b><small>${m.description}</small></div>`
 }
 ${button('start', 'play', adventure ? 'Bắt đầu' : 'Vào trận', 'primary')}</div>`
}
function store(tab: number, h: number, s: number, p: Profile) {
  const selected = p.equipped[h] === s,
    owned = p.owned[h].includes(s)
  const afford = p.coins >= prices[s]
  const list = outfits
    .map(
      (
        name,
        i,
      ) => `<button class="outfit" data-skin="${i}" aria-pressed="${s === i}">${portrait(h, i)}<b>${name}</b>
 <small>${p.equipped[h] === i ? 'Đang mặc' : p.owned[h].includes(i) ? 'Đã sở hữu' : tab === 1 ? 'Chưa sở hữu' : prices[i] + ' xu'}</small></button>`,
    )
    .join('')
  const action = selected
    ? `<span class="worn">${icon('check')} Đang mặc</span>`
    : owned
      ? button('wear', 'coat', 'Trang bị', 'primary')
      : tab === 1
        ? button('shop', 'coat', 'Đến cửa hàng', 'primary')
        : afford
          ? button('buy', 'coin', 'Mua · ' + prices[s] + ' xu', 'primary')
          : `<span class="short">Cần thêm ${prices[s] - p.coins} xu</span>`
  return `<div class="fitting"><div class="mannequin"><div class="model"><i style="background-image:url(${sheet(h, s)})"></i></div>
 <h3>${names[h]}</h3>${action}</div>
 <div class="outfits"><div>${list}</div><p>Nhận xu khi hoàn thành màn Phiêu Lưu. Trang phục chỉ thay đổi ngoại hình.</p></div></div>`
}
function skillBook(hero: number) {
  return `<div class="skill-list">${(['passive', 'q', 'e', 'f'] as const)
    .map((key, i) => {
      const data = skills[hero][key]
      const info = [
        key === 'passive'
          ? 'Nội tại'
          : key === 'f'
            ? '100 năng lượng'
            : 'Hồi ' + data.cooldown + ' giây',
        data.range ? 'Tầm ' + data.range + ' ô' : '',
        data.radius ? 'Bán kính ' + data.radius + ' ô' : '',
      ].filter(Boolean)
      return `<article>${sprite('talents', hero * 4 + i, 4, 4)}<div><h3>${i ? `<kbd>${key.toUpperCase()}</kbd> ` : ''}${data.name}</h3><small>${info.join(' · ')}</small>
 <p><b>Đấu Bom</b> ${data.bomb}</p><p><b>Phiêu Lưu</b> ${data.adventure}</p></div></article>`
    })
    .join('')}</div>`
}
function arsenal(k: number) {
  const w = weapons[k]
  return `<div class="arsenal"><div class="rack">${weapons.map((item, i) => `<button data-gun="${i}" aria-pressed="${i === k}">${sprite('weapons', i)}${item.name}</button>`).join('')}</div>
 <article><h3>${w.name}</h3>
 <div class="power"><b>${w.pellets > 1 ? w.pellets + ' × ' : ''}${w.damage} sát thương</b><b>${w.range} ô</b><b>${w.ammo < 0 ? 'Vô hạn' : w.ammo + (w.reserve ? ' + ' + w.reserve : '') + (k === 6 ? ' năng lượng' : ' đạn')}</b></div>
 <p><b>Chuột trái</b> · ${w.description} ${k === 7 ? '' : w.rate.toLocaleString('vi-VN') + ' đòn/giây.'} ${w.reload ? 'Nạp trong ' + w.reload.toLocaleString('vi-VN') + ' giây.' : ''}</p>
 <p><b>Chuột phải</b> · ${w.secondary} Hồi ${w.cooldown} giây.</p>
 <p class="good">+ ${w.strength}</p><p class="weak">− ${w.weakness}</p></article></div>`
}
export function library(tab: number, h: number, s: number, k: number, p: Profile) {
  return `${back}<h2>${tabs[tab]}</h2><div class="purse">${balance(p)}</div><div class="book">
 <nav>${tabs.map((t, i) => `<button data-tab="${i}" aria-pressed="${i === tab}">${sprite('dock', i, 2, 2)}${t}</button>`).join('')}</nav>
 ${tab !== 3 ? `<div class="hero-tabs">${names.map((n, i) => `<button data-person="${i}" aria-pressed="${i === h}">${n}</button>`).join('')}</div>` : ''}
 ${tab === 3 ? arsenal(k) : tab === 2 ? skillBook(h) : store(tab, h, s, p)}
 </div>`
}
