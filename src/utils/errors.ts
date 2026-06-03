export class UserInterruptError extends Error {
  constructor(message = '用户中断了当前请求。') {
    super(message)
    this.name = 'UserInterruptError'
  }
}

export function isUserInterruptError(error: unknown): error is UserInterruptError {
  return error instanceof UserInterruptError || (error instanceof Error && error.name === 'UserInterruptError')
}
