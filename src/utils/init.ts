import logger from './logger.js'

export function welcomeLog(): void {
  logger.log('', 'white')
  logger.log('┌──────────────────────────────────────────────────────────┐', 'magenta')
  logger.log('│                                                          │', 'magenta')
  logger.log('│           littlexu 的前端开发终端助手 已启动             │', 'magenta')
  logger.log('│                                                          │', 'magenta')
  logger.log('│        输入前端问题开始工作，输入 /help 查看命令         │', 'magenta')
  logger.log('│                                                          │', 'magenta')
  logger.log('└──────────────────────────────────────────────────────────┘', 'magenta')
  logger.log('', 'white')
}
