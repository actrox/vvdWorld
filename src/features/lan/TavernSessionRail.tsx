import { saveAs } from 'file-saver'
import { History, MessageSquare, RefreshCw } from 'lucide-react'
import { t } from '@/lib/i18n'
import type { Room } from './types'

export function TavernSessionRail({
  room,
  records,
  selectedId,
  loading,
  onRefresh,
  onSelect,
}: {
  room?: Room
  records: Room[]
  selectedId: string | null
  loading: boolean
  onRefresh: () => void
  onSelect: (id: string | null) => void
}) {
  return (
    <section className="tavern-session-rail">
      <div className="tavern-session-heading">
        <h2>{t('酒馆会话')}</h2>
        <button
          type="button"
          aria-label={t('读取历史记录')}
          title={t('读取历史记录')}
          onClick={onRefresh}
          disabled={loading}
        >
          <RefreshCw size={16} />
        </button>
      </div>
      {room && (
        <button type="button" aria-pressed={selectedId === null} onClick={() => onSelect(null)}>
          <MessageSquare size={16} />
          <span>
            <strong>{room.title}</strong>
            <small>{t('当前对话')}</small>
          </span>
        </button>
      )}
      <h3>{t('房间历史记录')}</h3>
      <div className="tavern-session-records">
        {records.map((record) => (
          <button
            type="button"
            key={record.id}
            aria-pressed={record.id === selectedId}
            onClick={() => onSelect(record.id)}
          >
            <History size={16} />
            <span>
              <strong>{record.title}</strong>
              <small>
                {record.messages[record.messages.length - 1]?.at
                  ? new Date(record.messages[record.messages.length - 1]!.at).toLocaleString()
                  : t('房间记录')}
              </small>
            </span>
          </button>
        ))}
        {!records.length && <p>{loading ? t('正在加载…') : t('暂无会话记录')}</p>}
      </div>
    </section>
  )
}

export function TavernSessionTranscript({
  record,
  onReturn,
  returnToSetup = false,
}: {
  record: Room
  onReturn: () => void
  returnToSetup?: boolean
}) {
  return (
    <section className="conversation-sheet tavern-session-transcript">
      <div className="conversation-scene">
        <span>{t('房间历史记录')}</span>
        <h2>{record.title}</h2>
        {record.scene && <p>{record.scene}</p>}
      </div>
      <div className="lan-messages" aria-label={t('房间历史记录')}>
        {record.messages.map((message) => (
          <p key={message.id} className="conversation-message" data-kind={message.kind}>
            <span className="conversation-avatar" aria-hidden="true">
              {message.speaker.slice(0, 1)}
            </span>
            <strong>{message.speaker}</strong> <small>{new Date(message.at).toLocaleTimeString()}</small>
            <br />
            {message.text}
            {message.roll && ` → ${message.roll.total}`}
          </p>
        ))}
        {!record.messages.length && <p>{t('暂无对话消息')}</p>}
      </div>
      <button type="button" onClick={onReturn}>
        {returnToSetup ? t('返回开房设置') : t('返回当前对话')}
      </button>
      <button
        type="button"
        onClick={() =>
          saveAs(
            new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }),
            `room-${record.id}.json`,
          )
        }
      >
        {t('导出房间记录')}
      </button>
    </section>
  )
}
