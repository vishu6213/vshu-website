import { useEffect, useState } from 'react'

const FALLBACK_INSTALLER_URL =
  'https://github.com/vishu6213/vshu-releases/releases/latest/download/Vshu-1.0.7-windows-setup.exe'

export const LINKS = {
  download: FALLBACK_INSTALLER_URL,
  releases: 'https://github.com/vishu6213/vshu-releases/releases',
  latestRelease: 'https://github.com/vishu6213/vshu-releases/releases/latest',
} as const

let cachedUrl: string | null = null

/** Resolves the newest Windows .exe direct download URL from vshu-releases so clicks never open a GitHub page. */
export function useLatestInstallerUrl(): string {
  const [url, setUrl] = useState(cachedUrl ?? FALLBACK_INSTALLER_URL)

  useEffect(() => {
    if (cachedUrl) return
    let active = true
    fetch('https://api.github.com/repos/vishu6213/vshu-releases/releases/latest')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { assets?: Array<{ name?: string; browser_download_url?: string }> } | null) => {
        const exe = data?.assets?.find((a) => a.name?.endsWith('.exe') && a.browser_download_url)
        if (exe?.browser_download_url) {
          cachedUrl = exe.browser_download_url
          if (active) setUrl(exe.browser_download_url)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  return url
}
