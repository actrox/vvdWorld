import { encodeSceneImage } from '@/features/lan/encodeSceneImage'
import { useRef, useState } from 'react'
import { message, t } from '@/lib/i18n'

/** 公开文案单独填写，预览时绑定房间，确认时由房间服务核对目标。 */
export function TrpgScenePublication({
  projectId,
  disabled,
  cover,
}: {
  projectId: string
  disabled: boolean
  cover?: string
}) {
  const [text, setText] = useState('')
  const [includeCover, setIncludeCover] = useState(false)
  const [preview, setPreview] = useState<{
    roomId: string
    roomTitle: string
    text: string
    image: string
    cover?: string
  } | null>(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)
  const pending = useRef(false)
  const api = window.lanRoom

  const run = async (task: () => Promise<void>) => {
    if (pending.current || disabled) return
    pending.current = true
    setWorking(true)
    setError('')
    setStatus('')
    try {
      await task()
    } catch (err) {
      setError(err instanceof Error ? message(err.message) : t('操作失败'))
    } finally {
      pending.current = false
      setWorking(false)
    }
  }

  const review = () =>
    run(async () => {
      const result = await api?.state()
      if (!result?.ok) throw new Error(result?.error || t('操作失败'))
      const room = result.state
      if (room?.projectId !== projectId || room.mode !== 'trpg') throw new Error(t('未开启跑团房间'))
      const image = includeCover && cover ? await encodeSceneImage(cover) : ''
      setPreview({ roomId: room.id, roomTitle: room.title, text: text.trim(), image, cover })
    })

  const publish = () =>
    run(async () => {
      if (!preview || preview.cover !== cover) return
      const result = await api?.action({
        action: 'scene',
        text: preview.text,
        image: preview.image,
        expectedRoomId: preview.roomId,
      })
      if (!result?.ok) {
        setPreview(null)
        throw new Error(result?.error || t('操作失败'))
      }
      setPreview(null)
      setStatus(t('已发布公开场景'))
    })

  return (
    <details className="trpg-scene-publication">
      <summary>{t('公开场景')}</summary>
      <label>
        {t('玩家可见文案')}
        <textarea
          rows={4}
          disabled={working}
          maxLength={12000}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setPreview(null)
            setStatus('')
          }}
        />
      </label>
      {cover && (
        <label className="trpg-include-cover">
          <input
            type="checkbox"
            checked={includeCover}
            disabled={working}
            onChange={(event) => {
              setIncludeCover(event.target.checked)
              setPreview(null)
            }}
          />
          {t('同时公开场景封面')}
        </label>
      )}
      {(!preview || preview.cover !== cover) && (
        <button
          type="button"
          disabled={!api || !text.trim() || working || disabled}
          onClick={() => void review()}
        >
          {t('预览公开场景')}
        </button>
      )}
      {preview && preview.cover === cover && (
        <div className="trpg-public-preview">
          <strong>{preview.roomTitle}</strong>
          {preview.image && <img className="trpg-scene-cover" src={preview.image} alt="" />}
          <p>{preview.text}</p>
          <button
            type="button"
            className="studio-primary"
            disabled={working || disabled}
            onClick={() => void publish()}
          >
            {t('确认发布场景')}
          </button>
          <button type="button" disabled={working} onClick={() => setPreview(null)}>
            {t('取消')}
          </button>
        </div>
      )}
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
