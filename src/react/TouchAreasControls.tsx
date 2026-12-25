import { CSSProperties, PointerEvent, useEffect, useRef, useState } from 'react'
import { css } from '@emotion/css'
import { proxy, ref, useSnapshot } from 'valtio'
import activatableItemsMobile from 'mineflayer-mouse/dist/activatableItemsMobile'
import { contro } from '../controls'
import { options } from '../optionsStorage'
import PixelartIcon from './PixelartIcon'
import Button from './Button'
import Slider from './Slider'
// @ts-ignore
import joystickFrame from '/assets/touch/joystick_frame.png'
// @ts-ignore
import joystickKnob from '/assets/touch/joystick_knob.png'
// @ts-ignore
import jumpImg from '/assets/touch/jump.png'
// @ts-ignore
import jumpPressedImg from '/assets/touch/jump_pressed.png'
// @ts-ignore
import sneakImg from '/assets/touch/sneak.png'
// @ts-ignore
import sneakPressedImg from '/assets/touch/sneak_pressed.png'
// @ts-ignore
import sprintImg from '/assets/touch/sprint.png'
// @ts-ignore
import sprintPressedImg from '/assets/touch/sprint_pressed.png'
import {getGameViewportSize} from "./utils";


export type ButtonName = 'action' | 'sneak' | 'break' | 'jump'

type ButtonsPositions = Record<ButtonName, [number, number]>

const getCurrentAppScaling = () => {
  // body has css property --guiScale
  const guiScale = getComputedStyle(document.body).getPropertyValue('--guiScale')
  return parseFloat(guiScale)
}

export const joystickPointer = proxy({
  pointer: null as { x: number, y: number, pointerId: number } | null,
  joystickInner: null as HTMLDivElement | null,
})

export const handleMovementStickDelta = (e?: { clientX, clientY }) => {
  if (!joystickPointer.joystickInner) return
  const max = 32
  let x = 0
  let y = 0
  if (e) {
    const scale = getCurrentAppScaling()
    x = e.clientX - joystickPointer.pointer!.x
    y = e.clientY - joystickPointer.pointer!.y
    x = Math.min(Math.max(x, -max), max) / scale
    y = Math.min(Math.max(y, -max), max) / scale
  }

  joystickPointer.joystickInner!.style.transform = `translate(${x}px, ${y}px)`
  const vector = {
    x: x / max,
    y: 0,
    z: y / max,
  }
  void contro.emit('movementUpdate', {
    vector,
    soleVector: vector
  })
}

type Props = {
  setupActive: boolean
  closeButtonsSetup: (newPositions?: ButtonsPositions) => void
  foregroundGameActive: boolean
}

const Z_INDEX_INTERACTIBLE = 8

function BedrockRightButtons({
                               setupActive,
                               selectedButton,
                               savedPositions,
                               makeDraggable,
                             }: {
  setupActive: boolean
  selectedButton: any
  savedPositions: Record<string, [number, number] | undefined>
  makeDraggable: (name: string) => any
}) {

  const {touchControlsSize} = useSnapshot(options)
  const jumpSize = touchControlsSize.jump || 36
  const sneakSize = touchControlsSize.sneak || 36
  const sprintSize = (touchControlsSize as any).sprint || 36

  const baseSize = Math.max(jumpSize, sneakSize)
  const gap = Math.round(baseSize * 0.2)
  const rightBase = Math.round(baseSize * 0.45)
  const bottomBase = Math.round(baseSize * 1.15)

  const [jumpPressed, setJumpPressed] = useState(false)
  const [sneakActive, setSneakActive] = useState(false)
  const [sprintActive, setSprintActive] = useState(false)


  useEffect(() => {
    if (!sprintActive) return
    let wasMoving = false
    const timer = setInterval(() => {
      if (!bot) return
      if (bot.controlState.forward) {
        wasMoving = true
      } else if (wasMoving) {
        setSprintActive(false)
        contro.pressedKeyOrButtonChanged({ code: 'ControlLeft' }, false)
      }
    }, 100)
    return () => clearInterval(timer)
  }, [sprintActive])



  const handleJump = (pressed: boolean) => (e: React.PointerEvent) => {
    e.stopPropagation()
    setJumpPressed(pressed)
    if (!bot) return
    contro.pressedKeyOrButtonChanged({code: 'Space'}, pressed)
  }

  const toggleSneak = (e: React.PointerEvent) => {
    e.stopPropagation()
    const next = !sneakActive
    setSneakActive(next)
    if (!bot) return
    contro.pressedKeyOrButtonChanged({code: 'ShiftLeft'}, next)
  }

  const toggleSprint = (e: React.PointerEvent) => {
    e.stopPropagation()
    const next = !sprintActive
    setSprintActive(next)
    if (!bot) return
    contro.pressedKeyOrButtonChanged({code: 'ControlLeft'}, next)
  }

  const btnStyle = (img: string, btnW: number, right: number, bottom: number, name: string, isActive: boolean) => {
    const custom = savedPositions.sprint ? savedPositions[name] : undefined
    return css`
      position: fixed;
      left: ${custom ? `${custom[0]}%` : 'auto'};
      top: ${custom ? `${custom[1]}%` : 'auto'};
      right: ${custom ? 'auto' : `calc(${right}px + env(safe-area-inset-right, 0px))`};
      bottom: ${custom ? 'auto' : `calc(${bottom}px + env(safe-area-inset-bottom, 0px))`};
      width: ${btnW}px;
      height: ${btnW}px;
      background-image: url('${img}');
      background-size: 100% 100%;
      image-rendering: pixelated;
      touch-action: none;
      user-select: none;
      pointer-events: auto;
      z-index: ${Z_INDEX_INTERACTIBLE};
      outline: ${setupActive && selectedButton === name ? '2px solid white' : 'none'};
      opacity: ${setupActive || isActive ? 0.95 : 0.6};
      transition: opacity 0.08s ease;
    `
  }

  return (
      <>
        {/* Прыжок */}
        <div
            {...(setupActive ? makeDraggable('jump') : {
              onPointerDown: handleJump(true),
              onPointerUp: handleJump(false),
              onPointerLeave: handleJump(false),
              onPointerCancel: handleJump(false),
            })}
            className={btnStyle(jumpPressed ? jumpPressedImg : jumpImg, jumpSize, rightBase, bottomBase + sneakSize + gap, 'jump', jumpPressed)}
        />

        {/* Приседание */}
        <div
            {...(setupActive ? makeDraggable('sneak') : {
              onPointerDown: toggleSneak,
            })}
            className={btnStyle(sneakActive ? sneakPressedImg : sneakImg, sneakSize, rightBase, bottomBase, 'sneak', sneakActive)}
        />

        {/* Ускорение / Спринт */}
        <div
            {...(setupActive ? makeDraggable('sprint') : {
              onPointerDown: toggleSprint,
            })}
            className={btnStyle(
                sprintActive ? sprintPressedImg : sprintImg,
                sprintSize,
                rightBase + baseSize + gap,
                bottomBase + Math.round((sneakSize + gap) * 0.5),
                'sprint',
                sprintActive
            )}
        />
      </>
  )
}


function BedrockJoystick({
                           setupActive,
                           selectedButton,
                           savedPos,
                           dragProps,
                         }: {
  setupActive: boolean
  selectedButton: any
  savedPos?: [number, number]
  dragProps: any
}) {

    const { touchControlsSize } = useSnapshot(options)
    const size = Math.round((touchControlsSize.joystick || 65) * 1.45) // при дефолте 65 будет ~94px
    const knobSize = Math.round(size * 0.42)


    const maxOffset = Math.round(size * 0.44)              // ползунок слегка выходит за рамку как в Bedrock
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
    if (dy < -maxOffset * 0.72) {
      setKey('ControlLeft', true)
    }
  }



  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (setupActive || pointerId.current !== null) return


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

  const isTouched = pos.x !== 0 || pos.y !== 0

  return (
      <div
          {...(setupActive ? dragProps : {
            onPointerDown,
            onPointerMove,
            onPointerUp,
            onPointerCancel: onPointerUp,
          })}
          className={css`
            position: fixed;
            left: ${savedPos ? `${savedPos[0]}%` : `calc(${leftOffset}px + env(safe-area-inset-left, 0px))`};
            top: ${savedPos ? `${savedPos[1]}%` : 'auto'};
            bottom: ${savedPos ? 'auto' : `calc(${bottomOffset}px + env(safe-area-inset-bottom, 0px))`};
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
            pointer-events: auto;
            z-index: ${Z_INDEX_INTERACTIBLE};
            outline: ${setupActive && selectedButton === 'joystick' ? '2px solid white' : 'none'};
            opacity: ${setupActive || isTouched ? 0.9 : 0.6};
            transition: opacity 0.1s ease;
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

export default ({ setupActive, closeButtonsSetup, foregroundGameActive }: Props) => {
  const bot = window.bot as typeof __type_bot | undefined
  const { touchControlsPositions, touchMovementType, touchInteractionType, touchControlsSize } = useSnapshot(options)
  const buttonsPositions = touchControlsPositions as ButtonsPositions
  const [selectedButton, setSelectedButton] = useState<ButtonName | 'joystick' | null>(null)

  const joystickOuter = useRef<HTMLDivElement>(null)
  const joystickInner = useRef<HTMLDivElement>(null)

  const { pointer } = useSnapshot(joystickPointer)
  const newButtonPositions = useRef<Record<string, [number, number]>>({ ...buttonsPositions }).current

  const makeDraggable = (name: string) => {
    let dragging = false
    return {
      onPointerDown (e: React.PointerEvent<HTMLDivElement>) {
        if (!setupActive) return
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        setSelectedButton(name as any)
        dragging = true
      },
      onPointerMove (e: React.PointerEvent<HTMLDivElement>) {
        if (!setupActive || !dragging) return
        e.stopPropagation()
        const elem = e.currentTarget
        const { width, height } = getGameViewportSize()
        const xPerc = Math.max(0, Math.min(95, ((e.clientX - elem.offsetWidth / 2) / width) * 100))
        const yPerc = Math.max(0, Math.min(95, ((e.clientY - elem.offsetHeight / 2) / height) * 100))
        elem.style.right = 'auto'
        elem.style.bottom = 'auto'
        elem.style.left = `${xPerc}%`
        elem.style.top = `${yPerc}%`
        newButtonPositions[name] = [xPerc, yPerc]
      },
      onPointerUp (e: React.PointerEvent<HTMLDivElement>) {
        if (!setupActive) return
        dragging = false
        e.currentTarget.releasePointerCapture(e.pointerId)
      },
    }
  }


  const buttonProps = (name: ButtonName) => {
    let active = {
      action: false,
      sneak: bot?.getControlState('sneak'),
      break: false,
      jump: bot?.getControlState('jump'),
    }[name]
    const RIGHT_MOUSE_BUTTON = 2
    const LEFT_MOUSE_BUTTON = 0
    const holdDown = {
      action () {
        if (!bot) return
        document.dispatchEvent(new MouseEvent('mousedown', { button: RIGHT_MOUSE_BUTTON }))
        bot.mouse.update()
      },
      sneak () {
        void contro.emit('trigger', {
          command: 'movement.toggleSneakOrDown',
        })
        active = bot?.getControlState('sneak')
      },
      break () {
        if (!bot) return
        document.dispatchEvent(new MouseEvent('mousedown', { button: LEFT_MOUSE_BUTTON }))
        bot.mouse.update()
        active = true
      },
      jump () {
        void contro.emit('trigger', {
          command: 'movement.jump',
        })
        active = bot?.controlState.jump
      }
    }
    const holdUp = {
      action () {
        document.dispatchEvent(new MouseEvent('mouseup', { button: RIGHT_MOUSE_BUTTON }))
      },
      sneak () {
        void contro.emit('release', {
          command: 'movement.toggleSneakOrDown',
        })
        active = bot?.getControlState('sneak')
      },
      break () {
        if (!bot) return
        document.dispatchEvent(new MouseEvent('mouseup', { button: LEFT_MOUSE_BUTTON }))
        bot.mouse.update()
        active = false
      },
      jump () {
        void contro.emit('release', {
          command: 'movement.jump',
        })
        active = bot?.controlState.jump
      }
    }

    type PType = PointerEvent<HTMLDivElement>
    const pointerup = (e: PType) => {
      const elem = e.currentTarget as HTMLElement
      console.log(e.type, elem.hasPointerCapture(e.pointerId))
      elem.releasePointerCapture(e.pointerId)
      if (!setupActive) {
        holdUp[name]()
        pointerToggledUpdate(e)
      }
    }
    const pointerToggledUpdate = (e) => {
      e.currentTarget.style.background = active ? 'rgba(0, 0, 0, 0.8)' : 'rgba(0, 0, 0, 0.5)'
    }
    let setupPointer = null as { x, y } | null
    return {
      style: {
        position: 'fixed',
        left: `${buttonsPositions[name][0]}%`,
        top: `${buttonsPositions[name][1]}%`,
        borderRadius: '50%',
        width: `${touchControlsSize[name]}px`,
        height: `${touchControlsSize[name]}px`,
        background: active ? 'rgba(0, 0, 0, 0.8)' : 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        transition: 'background 0.1s',
        zIndex: Z_INDEX_INTERACTIBLE,
        ...(setupActive && selectedButton === name ? {
          border: '2px solid white',
        } : {}),
      } satisfies CSSProperties,
      onPointerDown (e: PType) {
        const elem = e.currentTarget as HTMLElement
        elem.setPointerCapture(e.pointerId)
        if (setupActive) {
          setSelectedButton(name)
          setupPointer = { x: e.clientX, y: e.clientY }
        } else {
          holdDown[name]()
          pointerToggledUpdate(e)
        }
      },
      onPointerMove (e: PType) {
        if (setupPointer) {
          const elem = e.currentTarget as HTMLElement
          const size = 32
          const scale = getCurrentAppScaling()
          const { width, height } = getGameViewportSize()
          const xPerc = (e.clientX - (size * scale) / 2) / width * 100
          const yPerc = (e.clientY - (size * scale) / 2) / height * 100
          elem.style.left = `${xPerc}%`
          elem.style.top = `${yPerc}%`
          newButtonPositions[name] = [xPerc, yPerc]
        }
      },
      onPointerUp: pointerup,
      // onPointerCancel: pointerup,
      onLostPointerCapture: pointerup,
    }
  }

  // useEffect(() => {
  //   joystickPointer.joystickInner = joystickInner.current && ref(joystickInner.current)
  //   // todo antipattern
  // }, [foregroundGameActive])

  if (!foregroundGameActive && !setupActive) return null

  return <div>
    {setupActive && (
        <div style={{
          position: 'fixed',
          top: '0',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: Z_INDEX_INTERACTIBLE + 1,
        }}>
          <Slider
              label={selectedButton ? `Size: ${selectedButton}` : 'Change button size'}
              value={selectedButton ? (touchControlsSize[selectedButton] ?? 36) : 32}
              min={15}
              max={100}
              disabledReason={selectedButton ? undefined : 'Select a button first'}
              updateValue={(value) => {
                if (selectedButton) {
                  options.touchControlsSize[selectedButton] = value
                }
              }}
          />

        </div>
    )}
    {touchMovementType === 'modern' && (
        <>
          <BedrockJoystick
              setupActive={setupActive}
              selectedButton={selectedButton}
              savedPos={(buttonsPositions as any).joystick}
              dragProps={makeDraggable('joystick')}
          />
          <BedrockRightButtons
              setupActive={setupActive}
              selectedButton={selectedButton}
              savedPositions={buttonsPositions as any}
              makeDraggable={makeDraggable}
          />
        </>
    )}



    {touchInteractionType === 'buttons' && (
        <>
          <div {...buttonProps('action')}>
            <PixelartIcon iconName='circle' />
          </div>
          <div {...buttonProps('break')}>
            <MineIcon />
          </div>
        </>
    )}
    {setupActive && <div style={{
      position: 'fixed',
      bottom: 0,
      display: 'flex',
      justifyContent: 'center',
      gap: 3
    }}
    >
      <Button onClick={() => {
        closeButtonsSetup()
      }}
      >Cancel
      </Button>
      <Button onClick={() => {
        closeButtonsSetup(newButtonPositions as any)
      }}
      >Apply
      </Button>
    </div>}
  </div>
}

const MineIcon = () => {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 26" width={22} height={22}>
    <path d="M 8 0 L 8 2 L 18 2 L 18 0 L 8 0 z M 18 2 L 18 4 L 20 4 L 20 6 L 22 6 L 22 8 L 24 8 L 24 2 L 22 2 L 18 2 z M 24 8 L 24 18 L 26 18 L 26 8 L 24 8 z M 24 18 L 22 18 L 22 20 L 24 20 L 24 18 z M 22 18 L 22 10 L 20 10 L 20 18 L 22 18 z M 20 10 L 20 8 L 18 8 L 18 10 L 20 10 z M 18 10 L 16 10 L 16 12 L 18 12 L 18 10 z M 16 12 L 14 12 L 14 14 L 16 14 L 16 12 z M 14 14 L 12 14 L 12 16 L 14 16 L 14 14 z M 12 16 L 10 16 L 10 18 L 12 18 L 12 16 z M 10 18 L 8 18 L 8 20 L 10 20 L 10 18 z M 8 20 L 6 20 L 6 22 L 8 22 L 8 20 z M 6 22 L 4 22 L 4 24 L 6 24 L 6 22 z M 4 24 L 2 24 L 2 22 L 0 22 L 0 24 L 0 26 L 2 26 L 4 26 L 4 24 z M 2 22 L 4 22 L 4 20 L 2 20 L 2 22 z M 4 20 L 6 20 L 6 18 L 4 18 L 4 20 z M 6 18 L 8 18 L 8 16 L 6 16 L 6 18 z M 8 16 L 10 16 L 10 14 L 8 14 L 8 16 z M 10 14 L 12 14 L 12 12 L 10 12 L 10 14 z M 12 12 L 14 12 L 14 10 L 12 10 L 12 12 z M 14 10 L 16 10 L 16 8 L 14 8 L 14 10 z M 16 8 L 18 8 L 18 6 L 16 6 L 16 8 z M 16 6 L 16 4 L 8 4 L 8 6 L 16 6 z M 8 4 L 8 2 L 6 2 L 6 4 L 8 4 z" stroke='white' />
  </svg>
}