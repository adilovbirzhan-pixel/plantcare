declare namespace Cloudflare {
  interface Env {
    DB?: D1Database
    BUCKET?: R2Bucket
    DEEPSEEK_API_KEY?: string
    SECRET_DEEPSEEK_API_KEY?: { get(): Promise<string> }
    DEEPSEEK_MODEL?: string
  }
}
