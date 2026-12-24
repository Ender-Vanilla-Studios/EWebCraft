import { useInterfaceState } from '@dimaka/interface'
import { css } from '@emotion/css'
import { useSnapshot } from 'valtio'
import { contro } from '../controls'
import { miscUiState, activeModalStack } from '../globalState'
import { watchValue, options } from '../optionsStorage'
import { useUsingTouch } from './utilsApp'
import { useRef, useState } from 'react'
// @ts-ignore
import joystickFrame from '/assets/touch/joystick_frame.png'
// @ts-ignore
import joystickKnob from '/assets/touch/joystick_knob.png'
// @ts-ignore
import jumpImg from '../../assets/touch/jump.png'
// @ts-ignore
import jumpPressedImg from '../../assets/touch/jump_pressed.png'
// @ts-ignore
import sneakImg from '../../assets/touch/sneak.png'
// @ts-ignore
import sneakPressedImg from '../../assets/touch/sneak_pressed.png'
// @ts-ignore
import sprintImg from '../../assets/touch/sprint.png'
// @ts-ignore
import sprintPressedImg from '../../assets/touch/sprint_pressed.png'



// todo
useInterfaceState.setState({
  isFlying: false,
  uiCustomization: {
    touchButtonSize: 40,
  },
  updateCoord ([coord, state]) {
    const coordToAction = [
      ['z', -1, 'KeyW'],
      ['z', 1, 'KeyS'],
      ['x', -1, 'KeyA'],
      ['x', 1, 'KeyD'],
      ['y', 1, 'Space'], // todo jump
      ['y', -1, 'ShiftLeft'], // todo jump
    ]
    // todo refactor
    const actionAndState = state === 0 ? coordToAction.filter(([axis]) => axis === coord) : coordToAction.find(([axis, value]) => axis === coord && value === state)
    if (!bot) return
    if (state === 0) {
      // @ts-expect-error
      for (const action of actionAndState) {
        contro.pressedKeyOrButtonChanged({ code: action[2] }, false)
      }
    } else {
      //@ts-expect-error
      contro.pressedKeyOrButtonChanged({ code: actionAndState[2] }, true)
    }
  }
})

watchValue(options, (o) => {
  useInterfaceState.setState({
    uiCustomization: {
      touchButtonSize: o.touchButtonsSize,
    },
  })
})

function BedrockRightButtons() {
  const { touchButtonsSize } = useSnapshot(options)
  const btnSize = Math.round((touchButtonsSize || 40) * 1.15) // ~46px вместо 58px
  const gap = Math.round(btnSize * 0.22)
  const rightBase = Math.round(btnSize * 0.5)   // отступ от правого края (~23px при дефолте)
  const bottomBase = Math.round(btnSize * 1.1)  // отступ снизу, чтобы не лезло на хотбар (~50px)

  const [jumpPressed, setJumpPressed] = useState(false)
  const [sneakActive, setSneakActive] = useState(false)
  const [sprintActive, setSprintActive] = useState(false)

  const handleJump = (pressed: boolean) => (e: React.PointerEvent) => {
    e.stopPropagation()
    setJumpPressed(pressed)
    if (!bot) return
    contro.pressedKeyOrButtonChanged({ code: 'Space' }, pressed)
  }

  const toggleSneak = (e: React.PointerEvent) => {
    e.stopPropagation()
    const next = !sneakActive
    setSneakActive(next)
    if (!bot) return
    contro.pressedKeyOrButtonChanged({ code: 'ShiftLeft' }, next)
  }

  const toggleSprint = (e: React.PointerEvent) => {
    e.stopPropagation()
    const next = !sprintActive
    setSprintActive(next)
    if (!bot) return
    contro.pressedKeyOrButtonChanged({ code: 'ControlLeft' }, next)
  }

  const btnStyle = (img: string, right: number, bottom: number) => css`
    position: fixed;
    right: calc(${right}px + env(safe-area-inset-right, 0px));
    bottom: calc(${bottom}px + env(safe-area-inset-bottom, 0px));
    width: ${btnSize}px;
    height: ${btnSize}px;
    background-image: url('${img}');
    background-size: 100% 100%;
    image-rendering: pixelated;
    touch-action: none;
    user-select: none;
    pointer-events: auto;
  `

  return (
      <>
        {/* Прыжок (сверху справа, удержание) */}
        <div
            onPointerDown={handleJump(true)}
            onPointerUp={handleJump(false)}
            onPointerLeave={handleJump(false)}
            onPointerCancel={handleJump(false)}
            className={btnStyle(jumpPressed ? jumpPressedImg : jumpImg, rightBase, bottomBase + btnSize + gap)}
        />

        {/* Приседание (снизу справа, переключатель как в Bedrock) */}
        <div
            onPointerDown={toggleSneak}
            className={btnStyle(sneakActive ? sneakPressedImg : sneakImg, rightBase, bottomBase)}
        />

        {/* Ускорение / Спринт (слева между ними, переключатель) */}
        <div
            onPointerDown={toggleSprint}
            className={btnStyle(sprintActive ? sprintPressedImg : sprintImg, rightBase + btnSize + gap, bottomBase + Math.round((btnSize + gap) * 0.5))}
        />
      </>
  )
}


function BedrockJoystick() {
  const { touchButtonsSize } = useSnapshot(options)
  const size = Math.round((touchButtonsSize || 40) * 2.65)
  const knobSize = Math.round(size * 0.42)               // размер ползунка (42% от рамки)
  const maxOffset = (size - knobSize) / 2                // максимальный ход ползунка
  const deadzone = Math.round(size * 0.1)                // мёртвая зона (10% от размера)

  const leftOffset = Math.round(size * 0.22)
  const bottomOffset = Math.round(size * 0.35)


  const [pos, setPos] = useState({ x: 0, y: 0 })
  const pointerId = useRef<number | null>(null)
  const center = useRef({ x: 0, y: 0 })
  const keys = useRef({ KeyW: false, KeyS: false, KeyA: false, KeyD: false, ControlLeft: false })

  const setKey = (code: keyof typeof keys.current, active: boolean) => {
    if (keys.current[code] !== active) {
      keys.current[code] = active
      contro.pressedKeyOrButtonChanged({ code }, active)
    }
  }

  const updateMovement = (dx: number, dy: number) => {
    if (!bot) return
    setKey('KeyW', dy < -deadzone)
    setKey('KeyS', dy > deadzone)
    setKey('KeyA', dx < -deadzone)
    setKey('KeyD', dx > deadzone)
    setKey('ControlLeft', dy < -maxOffset * 0.85)
  }


  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== null) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    pointerId.current = e.pointerId
    const rect = e.currentTarget.getBoundingClientRect()
    center.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    onPointerMove(e)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== e.pointerId) return
    e.stopPropagation()
    const x = Math.max(-maxOffset, Math.min(maxOffset, e.clientX - center.current.x))
    const y = Math.max(-maxOffset, Math.min(maxOffset, e.clientY - center.current.y))
    setPos({ x, y })
    updateMovement(x, y)
  }

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== e.pointerId) return
    pointerId.current = null
    setPos({ x: 0, y: 0 })
    if (!bot) return
        ;(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ControlLeft'] as const).forEach((k) => setKey(k, false))
  }

  return (
      <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={css`
        position: fixed;
        left: calc(${leftOffset}px + env(safe-area-inset-left, 0px));
        bottom: calc(${bottomOffset}px + env(safe-area-inset-bottom, 0px));
        width: ${size}px;
        height: ${size}px;

        display: flex;
        align-items: center;
        justify-content: center;
        background-image: url('${joystickFrame}');
        background-size: 100% 100%;
        image-rendering: pixelated;
        touch-action: none;
        user-select: none;
      `}
      >
        <div
            style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
            className={css`
              width: ${knobSize}px;
              height: ${knobSize}px;

              background-image: url('${joystickKnob}');
          background-size: 100% 100%;
          image-rendering: pixelated;
          pointer-events: none;
        `}
        />
      </div>
  )
}

export default () => {
  // todo setting
  const usingTouch = useUsingTouch()
  const { usingGamepadInput } = useSnapshot(miscUiState)
  const modals = useSnapshot(activeModalStack)
  const { touchMovementType } = useSnapshot(options)

  if (!usingTouch || usingGamepadInput || touchMovementType !== 'modern') return null
  return (
    <div
      style={{ zIndex: modals.length ? 7 : 8 }}
      className={css`
        position: fixed;
        bottom: 0;
        /* height: 100%; */
        display: flex;
        width: 100%;
        justify-content: space-between;
        align-items: flex-end;
        pointer-events: none;
        touch-action: none;
        & > div {
            pointer-events: auto;
        }
    `}
    >
      <BedrockJoystick />
      <div />
      <BedrockRightButtons />
    </div>
  )
}
