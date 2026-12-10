// Simple logger utility

export const logger = {
  info: (message: string, data?: Record<string, any>) => {
    console.log(`[INFO] ${message}`, data ? JSON.stringify(data) : '');
  },

  warn: (message: string, data?: Record<string, any>) => {
    console.warn(`[WARN] ${message}`, data ? JSON.stringify(data) : '');
  },

  error: (message: string, error?: Error | string, data?: Record<string, any>) => {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[ERROR] ${message}: ${errorMsg}`, data ? JSON.stringify(data) : '');
  },

  debug: (message: string, data?: Record<string, any>) => {
    if (process.env.DEBUG === 'true') {
      console.log(`[DEBUG] ${message}`, data ? JSON.stringify(data) : '');
    }
  }
};
