import { parseInitiative } from '@/features/lan/initiative'
import { useEffect, useRef, useState } from 'react'
import { Dices, Users } from 'lucide-react'
import { message, t } from '@/lib/i18n'
import type { Room } from '@/features/lan/types'

const DICE_SIDES = [4, 6, 8, 10, 12, 20, 100]

export function TrpgLiveControls({
  projectId,
  onOpenRoom,
  navigationDisabled,
}: {
  projectId: string
  onOpenRoom?: () => void
  navigationDisabled: boolean
}) {
  const [room, setRoom] = useState<Room | null>(null)
  const [initiative, setInitiative] = useState('')
  const [expression, setExpression] = useState('1d20')
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)
  const actionPending = useRef(false)
  const stateVersion = useRef(0)
  const api = window.lanRoom

  useEffect(() => {
    if (!api) return
    let alive = true
    let polling = false
    const refresh = async () => {
      if (polling || actionPending.current) return
      const version = stateVersion.current
      polling = true
      try {
        const result = await api.state()
        if (!alive || version !== stateVersion.current) return
        if (!result.ok) throw new Error(result.error || t('操作失败'))
        const state = result.state
        setRoom(state?.projectId === projectId && state.mode === 'trpg' ? state : null)
      } catch (error) {
        if (alive && version === stateVersion.current) {
          setRoom(null)
          setError(error instanceof Error ? message(error.message) : t('操作失败'))
        }
      } finally {
        polling = false
      }
    }
    void refresh()
    const timer = setInterval(refresh, 1500)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [api, projectId])

  const act = async (
    input:
      | { action: 'roll'; expression: string }
      | { action: 'kick'; id: string }
      | { action: 'initiative'; text: string },
  ) => {
    if (!room || !api || actionPending.current) return
    actionPending.current = true
    // 已发出的轮询可能晚于操作返回，用版本号防止旧快照覆盖操作结果。
    stateVersion.current++
    setWorking(true)
    setError('')
    try {
      const action =
        input.action === 'initiative' ? { action: input.action, items: parseInitiative(input.text) } : input
      const result = await api.action({ ...action, expectedRoomId: room.id })
      if (!result.ok) throw new Error(result.error || t('操作失败'))
      setRoom(result.state?.id === room.id ? result.state : null)
    } catch (error) {
      setError(error instanceof Error ? message(error.message) : t('操作失败'))
    } finally {
      actionPending.current = false
      setWorking(false)
    }
  }

  const lastRoll = room?.messages
    .slice()
    .reverse()
    .find((item) => item.roll)
  return (
    <div className="trpg-live-controls">
      <h2>
        <Users size={17} />
        {t('玩家角色')}
      </h2>
      {room ? (
        <div className="trpg-host-roster">
          {!room.players.length && <p>{t('等待玩家加入')}</p>}
          {room.players.map((player) => (
            <div key={player.id}>
              <strong>{player.character.name || player.name}</strong>
              {player.character.name && <small>{player.name}</small>}
              {player.character.maxHp > 0 && (
                <small>
                  HP {player.character.hp}/{player.character.maxHp}
                </small>
              )}
              <button
                type="button"
                disabled={working}
                onClick={() => {
                  if (window.confirm(t('确定移出玩家 {0}？', { 0: player.name })))
                    void act({ action: 'kick', id: player.id })
                }}
              >
                {t('移出房间')}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p>{api ? t('未开启跑团房间') : t('局域网房主功能需要桌面版')}</p>
      )}

      <h2>
        <Dices size={17} />
        {t('掷骰工具')}
      </h2>
      <div className="trpg-dice-presets">
        {DICE_SIDES.map((sides) => (
          <button
            type="button"
            key={sides}
            disabled={!room || working}
            aria-pressed={expression === `1d${sides}`}
            onClick={() => setExpression(`1d${sides}`)}
          >
            d{sides}
          </button>
        ))}
      </div>
      <form
        className="trpg-dice-form"
        onSubmit={(event) => {
          event.preventDefault()
          void act({ action: 'roll', expression: expression.trim() })
        }}
      >
        <input
          aria-label={t('掷骰表达式')}
          disabled={!room || working}
          value={expression}
          onChange={(event) => setExpression(event.target.value)}
        />
        <button type="submit" className="studio-primary" disabled={!room || working || !expression.trim()}>
          {t('掷骰')}
        </button>
      </form>
      {lastRoll?.roll && (
        <p role="status">
          {lastRoll.speaker} · {lastRoll.roll.expression} = <strong>{lastRoll.roll.total}</strong>
        </p>
      )}
      {room && (
        <details className="trpg-live-initiative">
          <summary>
            {t('先攻顺序')} · {room.initiative.length}
          </summary>
          <ol className="trpg-initiative">
            {room.initiative.map((item, index) => (
              <li key={index}>
                {item.name} · {item.value}
              </li>
            ))}
          </ol>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void act({ action: 'initiative', text: initiative })
            }}
          >
            <label>
              {t('每行填写：名称 = 数值。按数值从高到低排列。')}
              <textarea
                aria-label={t('先攻顺序')}
                rows={3}
                value={initiative}
                onChange={(event) => setInitiative(event.target.value)}
              />
            </label>
            <button type="submit" disabled={working}>
              {t('发布先攻顺序')}
            </button>
          </form>
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      {onOpenRoom && (
        <button type="button" disabled={working || navigationDisabled} onClick={onOpenRoom}>
          {t('进入跑团房间')}
        </button>
      )}
    </div>
  )
}
