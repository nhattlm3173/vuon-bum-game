import Phaser from 'phaser'
import { Garden } from './garden'
import { HZ, createMatch, step, type Match, type Skill, skillReason } from './core'
import { createRun, stepRun, skillReason as adventureReason, type Run } from './adventure'
import { clearInput, preview, sample } from './controls'

export type Session = Match | Run
export type Start = { roster: number[]; skin: number; adventure: boolean; stage: number }
export function createEngine(report: (state: Session, message?: string) => void) {
  return new Promise<{ start: (options: Start) => void; freeze: (paused: boolean) => void }>(
    (resolve, reject) => {
      const scene = new Garden()
      const game = new Phaser.Game({
        type: Phaser.CANVAS,
        parent: 'board',
        width: 1248,
        height: 1056,
        audio: { noAudio: true },
        input: { keyboard: false, mouse: false, touch: false },
        transparent: true,
        banner: false,
        scene,
        fps: { smoothStep: false },
      })
      game.events.once('garden-error', () => {
        game.destroy(true)
        reject(new Error('Không tải được tài nguyên của vườn'))
      })
      game.events.once('garden-ready', () => {
        let settings: Start
        let state: Session
        let playing = false
        let elapsed = 0
        let ending = 0
        let last = 0
        function freeze(paused: boolean) {
          clearInput()
          playing = !paused
          last = performance.now()
          if (paused) game.loop.sleep()
          else if (!game.loop.running) game.loop.wake()
        }
        function start(options: Start) {
          settings = options
          elapsed = ending = 0
          const { roster, stage, skin, adventure } = settings
          state = adventure ? createRun(stage, roster[0]) : createMatch(undefined, stage, roster)
          if ('player' in state) scene.drawRun(state, skin)
          else scene.draw(state, roster, skin)
          report(state)
          freeze(false)
        }
        function advance() {
          const { roster, skin } = settings
          if (state.result) {
            if (!('player' in state)) {
              const tick = state.tick + ++ending
              scene.draw(
                { ...state, events: [], tick, flames: state.flames.filter((f) => f.until > tick) },
                roster,
                skin,
              )
              if (ending < 38) return
            }
            freeze(true)
            report(state)
            return
          }
          const input = sample()
          const s: Skill | undefined = input.skill
          let message = ''
          if ('player' in state) {
            if (input.aim) state.aim = input.aim
            if (s) message = adventureReason(state, s)
            stepRun(state, input)
            scene.drawRun(state, skin, preview(), input.aim)
          } else {
            if (s) message = skillReason(state, state.actors[0], s, input.aim)
            step(state, input)
            scene.draw(state, roster, skin, preview(), input.aim)
          }
          if (!state.result) report(state, message)
        }
        game.events.on('step', () => {
          if (!playing) return
          const now = performance.now()
          elapsed += Math.min(250, now - last) * HZ
          last = now
          while (elapsed >= 1000 && playing) {
            elapsed -= 1000
            advance()
          }
        })
        resolve({ start, freeze })
      })
    },
  )
}
