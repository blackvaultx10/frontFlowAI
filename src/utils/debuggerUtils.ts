import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

export type BrowserDebugResult = {
  success: boolean
  message: string
  url: string
  screenshotPath?: string
  logs: string[]
  errors: string[]
}

type PlaywrightModule = {
  chromium: {
    launch(options: Record<string, unknown>): Promise<BrowserLike>
  }
}

type BrowserLike = {
  newPage(options?: Record<string, unknown>): Promise<PageLike>
  close(): Promise<void>
}

type ConsoleMessageLike = {
  type(): string
  text(): string
}

type PageLike = {
  goto(url: string, options?: Record<string, unknown>): Promise<unknown>
  on(event: 'console', handler: (message: ConsoleMessageLike) => void): void
  on(event: 'pageerror', handler: (error: Error) => void): void
  screenshot(options: Record<string, unknown>): Promise<unknown>
  waitForTimeout(timeout: number): Promise<void>
}

async function loadPlaywright(): Promise<PlaywrightModule> {
  try {
    const dynamicImport = new Function('specifier', 'return import(specifier)') as (
      specifier: string,
    ) => Promise<PlaywrightModule>
    return await dynamicImport('playwright')
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown error'
    throw new Error(`Playwright 未安装或不可用，请先执行 npm install playwright。原始错误：${message}`)
  }
}

function createScreenshotPath(screenshotDir: string): string {
  const absoluteDir = resolve(process.cwd(), screenshotDir)

  if (!existsSync(absoluteDir)) {
    mkdirSync(absoluteDir, { recursive: true })
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  return resolve(absoluteDir, `screenshot-${timestamp}.png`)
}

export async function debugPage({
  url,
  headless = true,
  waitMs = 3000,
  screenshotDir = '.front/screenshot',
  fullPage = true,
}: {
  url: string
  headless?: boolean
  waitMs?: number
  screenshotDir?: string
  fullPage?: boolean
}): Promise<BrowserDebugResult> {
  const { chromium } = await loadPlaywright()
  const logs: string[] = []
  const errors: string[] = []
  let browser: BrowserLike | undefined

  try {
    browser = await chromium.launch({
      headless,
    })

    const page = await browser.newPage({
      viewport: {
        width: 1440,
        height: 900,
      },
    })

    page.on('console', (message) => {
      const type = message.type()
      const text = `[${type}] ${message.text()}`
      logs.push(text)

      if (type === 'error') {
        errors.push(message.text())
      }
    })

    page.on('pageerror', (error) => {
      errors.push(error.message)
    })

    await page.goto(url, {
      waitUntil: 'networkidle',
      timeout: 30_000,
    })
    await page.waitForTimeout(waitMs)

    const screenshotPath = createScreenshotPath(screenshotDir)
    await page.screenshot({
      path: screenshotPath,
      fullPage,
    })

    return {
      success: errors.length === 0,
      message:
        errors.length === 0
          ? `页面检查通过，截图已保存：${screenshotPath}`
          : `页面存在 ${errors.length} 个错误，截图已保存：${screenshotPath}`,
      url,
      screenshotPath,
      logs,
      errors,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '未知浏览器调试错误'
    return {
      success: false,
      message,
      url,
      logs,
      errors: [message],
    }
  } finally {
    await browser?.close().catch(() => undefined)
  }
}
