import { actions, keyName, labels, prefs, type Action } from './controls'
import { button, circle, icon } from './icons'
import { HZ, ROUND_TICKS, type Match } from './core'

import { sprite, portrait, names, tabs, time, sheet } from './collection'
import type { Profile } from './progress'
import type { Run } from './adventure'
import { levels } from './adventure/levels'
const titles = ['Nhà thám hiểm ánh sao', 'Người bạn của khu vườn', 'Kỹ sư năng lượng', 'Vệ sĩ ngọt ngào']
const home = button('home', 'home', 'Về menu')
const again = button('start', 'again', 'Chơi lại')
const close = circle('close', 'close', 'Đóng')
const stats = ['Bom', 'Tầm nổ', 'Tốc độ']
const token = (index: number) => `<i class="token t${index}"></i>`

export function fullscreen() {
  return document.fullscreenElement
    ? circle('full', 'exit', 'Thoát toàn màn hình')
    : circle('full', 'full', 'Toàn màn hình')
}

export function menu() {
  return `<div class="tools">${circle('help', 'help', 'Cách chơi')}${circle('keys', 'keys', 'Đổi phím')}<span id="full">${document.fullscreenEnabled ? fullscreen() : ''}</span></div>
 <div id="pocket"></div>
 <div class="title">
 <h1><img src="./art/logo.webp" alt="Vườn Bùm!" draggable="false"></h1>
 ${button('select', 'bomb', 'Đấu Bom', 'primary')}
 ${button('adventure', 'compass', 'Phiêu Lưu', 'ocean')}
 <button class="how" data-do="help">${icon('help')}Cách chơi</button>
 </div><div class="dock">${tabs.map((name, i) => `<button data-tab="${i}">${sprite('dock', i, 2, 2)}<span>${name}</span></button>`).join('')}</div>
 <div id="offline" hidden>${icon('cloud')}<span></span></div>`
}
export function selection(adventure: boolean, p: Profile) {
  return `<div class="back">${circle('home', 'back', 'Về menu')}</div><h2>Chọn nhân vật</h2>
 <div class="cards">${names
   .map(
     (name, i) => `<button class="card c${i}" data-hero="${i}" aria-pressed="${i === prefs.hero}">
 ${portrait(i, p.equipped[i])}<strong>${name}</strong><small>${titles[i]}</small><span class="chosen">${icon('check')}</span></button>`,
   )
   .join('')}</div>
 <div class="row selection-actions">${button('closet', 'coat', 'Tủ đồ')}${button('stages', 'play', adventure ? 'Chọn màn' : 'Chọn bản đồ', 'primary')}${button('guide', 'help', 'Kỹ năng')}</div>`
}
export function help() {
  const move = actions
    .slice(0, 4)
    .map((a) => `<kbd>${keyName(prefs.keys[a])}</kbd>`)
    .join('')
  return `${close}<h2>Cách chơi</h2>
    <p><b>Đấu Bom</b> · Hạ cả hai bot và sống sót để giành chiến thắng. Bạn có <b>3 phút</b>. Khi hết giờ, những ai còn sống sẽ hòa.</p>
    <div class="bindings"><div>${move}<span>hoặc phím mũi tên</span></div><b>Di chuyển</b>
    <div><kbd>${keyName(prefs.keys.bomb)}</kbd></div><b>Đặt bom</b><div><kbd>Esc</kbd></div><b>Tạm dừng</b></div>
    <p>Bom nổ sau <b>2 giây</b> theo bốn hướng. Nhanh chân rẽ vào ngõ an toàn trước khi các ô cảnh báo bốc lửa. Chạm lửa là bị loại!</p>
    <p>Tường chặn lửa. Thùng vỡ cũng chặn lửa và có thể rơi vật phẩm. Lửa chạm bom khác sẽ kích nổ dây chuyền.</p>
    <div class="items">${stats.map((s, i) => `<div>${token(i)}+1 ${s.toLowerCase()}</div>`).join('')}</div>
    
 <p><b>Phiêu Lưu</b> · Ngắm bằng chuột, giữ chuột trái để tấn công, chuột phải dùng đòn phụ. Nhấn G để nhặt đồ, bật công tắc hoặc qua cửa. R thay đạn. Phím 1 và 2 đổi vũ khí.</p>
 <p><b>Kỹ năng</b> · Q và E dùng chiêu, F dùng tuyệt kỹ khi đủ 100 năng lượng. Với Bẫy Từ và Mưa Sao, chọn ô bằng chuột trái, chuột phải để hủy.</p>
 <div class="row">${button('keys', 'keys', 'Đổi phím')}<button class="danger-text" data-do="erase">Xóa tiến trình</button></div>`
}
export function bindings(listening?: Action) {
  return `${close}<h2>Đổi phím</h2><p id="hint">${listening ? 'Nhấn phím chữ, số hoặc Space. Nhấn Esc để hủy.' : 'Chọn thao tác rồi nhấn phím mới. Dành riêng Q, E, F, G, R, 1, 2.'}</p>
    <div class="bindings keys">${actions
      .map(
        (a) => `<b>${labels[a]}</b>
      <button data-key="${a}" aria-pressed="${listening === a}">${listening === a ? '…' : keyName(prefs.keys[a])}</button>`,
      )
      .join('')}</div>
    <div class="row">${button('reset', 'again', 'Mặc định')}${button('close', 'check', 'Xong', 'primary')}</div>`
}
export function pause() {
  return `<h2>Tạm dừng</h2>${button('close', 'play', 'Tiếp tục', 'primary')}${again}${button('stages', 'back', 'Đổi bản đồ')}${home}`
}
export function hud() {
  return `<div class="status"><span>${icon('clock')}<b id="time">03:00</b></span><div class="meter"><i></i></div>
    <span>${icon('foes')}<small>Đối thủ</small><b id="foes">2</b></span></div>
    <div class="stats">${stats.map((s, i) => `<span title="${s}" aria-label="${s}">${token(i)}<small>${s}</small><b></b></span>`).join('')}</div>
    ${circle('pause', 'pause', 'Tạm dừng')}`
}
export const spectate = `<span>Bạn đã bị loại · Đang xem bot đấu</span>${button('start', 'again', 'Chơi lại', 'primary')}`
export function result(match: Match, roster: number[], skin: number) {
  const { winner, reason } = match.result!
  const lost = !match.actors[0].alive
  const title =
    reason === 'draw' ? 'Hòa!' : lost ? 'Bạn đã thua!' : winner === 0 ? 'Chiến thắng!' : 'Hòa!'
  const outcome =
    winner !== null
      ? `<b>${names[roster[winner]]}</b> thắng sau ${time(Math.ceil(match.tick / HZ))}`
      : reason === 'timeout'
        ? `Hết ${ROUND_TICKS / HZ / 60} phút. ${match.actors
            .filter((a) => a.alive)
            .map((a) => names[roster[a.id]])
            .join(', ')} cùng hòa.`
        : 'Tất cả cùng bị loại. Không có người thắng.'
  const hero = roster[winner ?? 0]
  return `<div class="winner c${hero} ${winner === null ? 'draw' : ''}"><i style="background-image:url(${sheet(hero, winner ? 0 : skin)})"></i></div>
    <h2>${title}</h2><p>${outcome}</p>
    ${button('start', 'again', 'Chơi lại', 'primary')}${button('select', 'back', 'Chọn nhân vật')}${home}`
}

export function runResult(run: Run, reward: number, p: Profile) {
  const win = run.result === 'win'
  const l = levels[run.level]
  return `<div class="winner c${run.hero} ${win ? '' : 'defeat'}"><i style="background-image:url(${sheet(run.hero, p.equipped[run.hero])})"></i></div>
 <h2>${win ? (run.level === 8 ? 'Phá đảo!' : 'Qua màn!') : 'Thử lại nhé!'}</h2>
 <p>${l.name} · ${time(Math.ceil(run.tick / HZ))}${win ? `<br><b>+${reward} xu</b> · Kỷ lục ${time(Math.ceil(p.best[run.level] / HZ))}` : '<br>Hết máu. Hãy tìm bình hồi máu trong màn.'}</p>
 ${win && l.next !== null ? button('next', 'play', 'Màn tiếp theo', 'primary') : ''}
 ${button('start', 'again', 'Chơi lại', win && l.next !== null ? '' : 'primary')}
 ${button('stages', 'back', 'Chọn màn')}${home}`
}
