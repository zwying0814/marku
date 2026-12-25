export interface ParsedUserAgent {
  browser: string
  browserVersion: string
  os: string
  osVersion: string
  device: string
}

type MatchRule = readonly [name: string, pattern: RegExp]

const browserRules: readonly MatchRule[] = [
  ['微信', /MicroMessenger\/([\d.]+)/i],
  ['QQ 浏览器', /QQBrowser\/([\d.]+)/i],
  ['UC 浏览器', /UCBrowser\/([\d.]+)/i],
  ['Edge', /(?:Edg[A-Z]?|Edge)\/([\d.]+)/i],
  ['Opera', /(?:OPR|Opera)\/([\d.]+)/i],
  ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/i],
  ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/i],
  ['Safari', /Version\/([\d.]+).*Safari\//i],
  ['curl', /^curl\/([\d.]+)/i],
  ['Wget', /^Wget\/([\d.]+)/i],
]

const windowsVersions: Record<string, string> = {
  '10.0': '10',
  '6.3': '8.1',
  '6.2': '8',
  '6.1': '7',
  '6.0': 'Vista',
  '5.2': 'XP',
  '5.1': 'XP',
  '5.0': '2000',
}

function matchVersion(userAgent: string, pattern: RegExp): string {
  return userAgent.match(pattern)?.[1] ?? ''
}

function parseBrowser(userAgent: string): Pick<
  ParsedUserAgent,
  'browser' | 'browserVersion'
> {
  for (const [name, pattern] of browserRules) {
    const version = matchVersion(userAgent, pattern)
    if (version) {
      return { browser: name, browserVersion: version }
    }
  }
  return { browser: '', browserVersion: '' }
}

function parseOS(userAgent: string): Pick<ParsedUserAgent, 'os' | 'osVersion'> {
  const windows = userAgent.match(/Windows NT ([\d.]+)/i)
  if (windows) {
    return {
      os: 'Windows',
      osVersion: windowsVersions[windows[1]] ?? windows[1],
    }
  }
  if (/Windows Phone/i.test(userAgent)) {
    return {
      os: 'Windows Phone',
      osVersion: matchVersion(userAgent, /Windows Phone(?: OS)? ([\d.]+)/i),
    }
  }
  if (/Android/i.test(userAgent)) {
    return {
      os: 'Android',
      osVersion: matchVersion(userAgent, /Android ([\d.]+)/i),
    }
  }
  if (/(?:iPhone|iPad|iPod)/i.test(userAgent)) {
    return {
      os: /iPad/i.test(userAgent) ? 'iPadOS' : 'iOS',
      osVersion: matchVersion(userAgent, /OS ([\d_]+)/i).replace(/_/g, '.'),
    }
  }
  if (/Mac OS X/i.test(userAgent)) {
    return {
      os: 'macOS',
      osVersion: matchVersion(userAgent, /Mac OS X ([\d_]+)/i).replace(/_/g, '.'),
    }
  }
  if (/CrOS/i.test(userAgent)) {
    return { os: 'ChromeOS', osVersion: '' }
  }
  if (/Linux/i.test(userAgent)) {
    return { os: 'Linux', osVersion: '' }
  }
  return { os: '', osVersion: '' }
}

function parseDevice(userAgent: string): string {
  if (!userAgent.trim()) return ''
  if (/iPad|Tablet|PlayBook|Silk/i.test(userAgent)) return '平板'
  if (
    /Mobi|iPhone|iPod|Android|Windows Phone/i.test(userAgent) &&
    !/iPad/i.test(userAgent)
  ) {
    return '手机'
  }
  return '桌面'
}

export function parseUserAgent(userAgent: string): ParsedUserAgent {
  const value = userAgent.trim()
  return {
    ...parseBrowser(value),
    ...parseOS(value),
    device: parseDevice(value),
  }
}
