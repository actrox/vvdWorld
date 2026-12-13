import { t } from '@/lib/i18n'

/** 房间页与主持台采用同一份先攻输入格式。 */
export function parseInitiative(text: string) {
  return text
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => {
      const match = /^(.*?)\s*=\s*(-?\d+)$/.exec(line)
      if (!match || !match[1].trim()) throw new Error(t('请按 名称 = 数值 填写'))
      return { name: match[1].trim(), value: Number(match[2]) }
    })
}
