import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { CacheService } from '@/lib/cache-service'

const cache = new CacheService()

// Rotas que devem ser cacheadas
const CACHED_ROUTES = [
  '/api/analyze',
  '/api/generate',
  '/api/market-research'
]

// Tempo de cache por rota
const CACHE_TIMES = {
  '/api/analyze': 3600,        // 1 hora
  '/api/generate': 7200,       // 2 horas
  '/api/market-research': 86400 // 24 horas
}

export async function middleware(request: NextRequest) {
  // Apenas cache GET requests em rotas específicas
  if (
    request.method !== 'GET' ||
    !CACHED_ROUTES.some(route => request.nextUrl.pathname.startsWith(route))
  ) {
    return NextResponse.next()
  }

  const cacheKey = `${request.nextUrl.pathname}:${request.nextUrl.search}`
  
  try {
    // Tentar pegar do cache
    const cachedResponse = await cache.get<any>(cacheKey)
    
    if (cachedResponse) {
      // Retornar resposta do cache
      return new NextResponse(JSON.stringify(cachedResponse), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'X-Cache': 'HIT'
        }
      })
    }

    // Se não está no cache, prosseguir com a request
    const response = await NextResponse.next()
    
    // Cache apenas respostas bem sucedidas
    if (response.status === 200) {
      const data = await response.json()
      
      // Determinar TTL baseado na rota
      const ttl = CACHE_TIMES[request.nextUrl.pathname as keyof typeof CACHE_TIMES] || 3600
      
      // Salvar no cache
      await cache.set(cacheKey, data, ttl)
    }

    return response

  } catch (error) {
    console.error('Cache middleware error:', error)
    return NextResponse.next()
  }
}
