import { BookOpen, Users, MapPin, ArrowUpRight, Plus } from 'lucide-react'
import { useStore } from '@/store'
import { t } from '@/lib/i18n'
import { resolveAssetSource, getEntryPlaceholderSource } from '@/lib/assetSources'

/** 总览只展示项目已有资料，不向用户项目注入演示数据。 */
export function CreationOverview({ onOpen }: { onOpen: (view: 'oc' | 'world', id?: string) => void }) {
  const { currentProject, entries, projectAssets } = useStore()
  const visibleEntries = entries.filter((entry) => entry.status !== 'archived')
  const characters = visibleEntries.filter((entry) => entry.type === 'character')
  const cover = (id: string | null) =>
    resolveAssetSource(
      projectAssets.find((asset) => asset.id === id),
      getEntryPlaceholderSource('character'),
    )
  return (
    <main className="creation-overview">
      <header>
        <span className="notebook-eyebrow">YOUR CREATIVE WORLD</span>
        <h1>{t('让灵感，继续生长')}</h1>
        <p>{t('从一个角色出发，慢慢建立自己的世界。')}</p>
      </header>
      <div className="overview-columns">
        <div>
          <section className="project-banner">
            <BookOpen size={34} />
            <h2>{currentProject?.name}</h2>
            <p>{currentProject?.description || t('故事从这里开始。')}</p>
            <button onClick={() => onOpen('oc')}>
              {t('继续创作')} <ArrowUpRight size={17} />
            </button>
          </section>
          <section>
            <h2>{t('最近编辑')}</h2>
            <div className="recent-grid">
              {[...visibleEntries]
                .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                .slice(0, 3)
                .map((entry) => (
                  <button key={entry.id} onClick={() => onOpen('world', entry.id)}>
                    <BookOpen size={18} />
                    <span>
                      {entry.title}
                      <small>{new Date(entry.updatedAt).toLocaleDateString()}</small>
                    </span>
                    <ArrowUpRight size={16} />
                  </button>
                ))}
            </div>
            {!visibleEntries.length && (
              <p className="notebook-empty">{t('还没有内容，先创建你的第一个角色。')}</p>
            )}
          </section>
          <section>
            <div className="section-title">
              <h2>{t('我的角色')}</h2>
              <button onClick={() => onOpen('oc')}>{t('管理角色')} →</button>
            </div>
            <div className="overview-characters">
              {!characters.length && visibleEntries.length > 0 && (
                <p className="notebook-empty">{t('暂无角色')}</p>
              )}
              {characters.slice(0, 4).map((entry) => (
                <button key={entry.id} onClick={() => onOpen('oc', entry.id)}>
                  <img src={cover(entry.coverAssetId)} alt="" />
                  <strong>{entry.title}</strong>
                  <p>{entry.summary || t('等待补充角色故事')}</p>
                </button>
              ))}
            </div>
          </section>
        </div>
        <aside>
          <section className="notebook-panel">
            <h2>{t('世界概览')}</h2>
            {[
              [Users, '人物', characters.length],
              [MapPin, '地点', visibleEntries.filter((e) => e.type === 'location').length],
              [BookOpen, '设定', visibleEntries.filter((e) => e.type === 'lore').length],
            ].map(([Icon, label, count]) => {
              const Symbol = Icon as typeof Users
              return (
                <div className="overview-stat" key={String(label)}>
                  <Symbol size={19} />
                  <span>{t(String(label))}</span>
                  <strong>{String(count)}</strong>
                </div>
              )
            })}
          </section>
          <section className="notebook-panel">
            <h2>{t('快速开始')}</h2>
            <button onClick={() => onOpen('oc')}>
              <Plus size={18} />
              {t('新建角色')}
            </button>
            <button onClick={() => onOpen('world')}>
              <BookOpen size={18} />
              {t('世界设定')}
            </button>
          </section>
          <section className="notebook-note">
            <h2>{t('创作提示')}</h2>
            <p>{t('为角色写下一个愿望，再写下阻止他实现愿望的事情。')}</p>
          </section>
        </aside>
      </div>
    </main>
  )
}
