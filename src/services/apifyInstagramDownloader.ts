// @ts-nocheck
// import { ApifyClient } from 'apify-client'
import { logger } from '@/utils/logger'
import fs from 'fs'
import path from 'path'
import axios from 'axios'

console.log('🔧 Initializing Official Apify Instagram Scraper...')

// Временно отключаем ApifyClient для устранения ошибок типизации
/*
const client = new ApifyClient({
  token: process.env.APIFY_TOKEN,
})
*/

interface InstagramPostResult {
  id?: string
  type?: string
  shortCode?: string
  caption?: string
  url?: string
  displayUrl?: string
  videoUrl?: string
  images?: string[]
  videos?: Array<{
    videoUrl: string
    width?: number
    height?: number
  }>
  videoDuration?: number
  timestamp?: string
}

interface DownloadResult {
  success: boolean
  videoUrl?: string
  error?: string
  metadata?: {
    duration?: number
    quality?: string
    format?: string
  }
}

export async function downloadInstagramVideoViaApify(
  instagramUrl: string
): Promise<DownloadResult> {
  // Временная заглушка
  return {
    success: false,
    error: 'ApifyClient temporarily disabled due to missing dependencies',
  }
}

// Alternative method using Instagram Reel Scraper
export async function downloadInstagramVideoViaApifyFallback(
  instagramUrl: string
): Promise<DownloadResult> {
  // Временная заглушка
  return {
    success: false,
    error: 'ApifyClient temporarily disabled due to missing dependencies',
  }
}
