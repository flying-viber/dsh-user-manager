/**
 * dsh 0.2.2-rc.3+ 会话隔离适配层（基于 typertGateway + remoteAccess + sessionController）。
 */

import { AsyncLocalStorage } from 'node:async_hooks'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { Duplex } from 'node:stream'
import { principalFromRequest } from './http.js'
import type { StateStore } from './store.js'
import type { ResolvedAuthConfig, SessionPrincipal } from './types.js'

type AuthView = Parameters<typeof principalFromRequest>[1]

interface RequestContext {
  principal: SessionPrincipal | undefined
}

const requestAls = new AsyncLocalStorage<RequestContext>()

function canAccessSession(
  store: StateStore,
  auth: ResolvedAuthConfig,
  principal: SessionPrincipal | undefined,
  sessionId: string,
): boolean {
  if (!principal) return false
  if (principal.role === 'admin') return true
  const verdict = store.verdict(sessionId, principal.userId)
  if (verdict === 'owner') return true
  if (verdict === 'unowned' && auth.unownedSessions === 'everyone') return true
  return false
}

function extractSessionId(payload: unknown): string | undefined {
  if (payload === null || typeof payload !== 'object') return undefined
  const obj = payload as Record<string, unknown>
  if (typeof obj.sessionId === 'string' && obj.sessionId.length > 0) return obj.sessionId
  if (typeof obj.parentSessionId === 'string' && obj.parentSessionId.length > 0) return obj.parentSessionId
  if (obj.args !== null && typeof obj.args === 'object') {
    const a = obj.args as Record<string, unknown>
    if (typeof a.sessionId === 'string' && a.sessionId.length > 0) return a.sessionId
    if (a.request !== null && typeof a.request === 'object') {
      const r = a.request as Record<string, unknown>
      if (typeof r.sessionId === 'string' && r.sessionId.length > 0) return r.sessionId
    }
  }
  return undefined
}

function extractCreatedSessionId(result: unknown): string | undefined {
  if (result === null || typeof result !== 'object') return undefined
  const r = result as Record<string, unknown>
  const nestedRes = r.result as Record<string, unknown> | undefined
  const nestedVal = r.value as Record<string, unknown> | undefined
  const nestedResVal = nestedRes?.value as Record<string, unknown> | undefined
  const candidates = [
    r,
    nestedVal,
    nestedRes,
    nestedResVal,
    r.session,
    nestedVal?.session,
    nestedResVal?.session,
  ]
  for (const cand of candidates) {
    if (cand === null || cand === undefined || typeof cand !== 'object') continue
    const obj = cand as Record<string, unknown>
    if (typeof obj.sessionId === 'string' && obj.sessionId.length > 0) return obj.sessionId
    if (typeof obj.id === 'string' && obj.id.length > 0) return obj.id
  }
  return undefined
}

const UNSCOPED_SESSION_ENDPOINTS = new Set([
  'session/list',
  'session/search',
  'session/create',
  'session/control',
  'session/modelCatalog',
  'session/initializeDefaultModel',
  'session/canOpenWorkspacePath',
  'session/workspaceDesktop',
  'session/openWorkspacePath',
  'session/workspacePathApplications',
])

export interface GatewayGateOptions {
  store: StateStore
  auth: ResolvedAuthConfig
  authView: AuthView
  webServer: { server?: Server }
  typertGateway?: {
    dispatchRpc?: (...args: unknown[]) => Promise<unknown>
    openWireStream?: (...args: unknown[]) => Promise<unknown>
  }
  remoteAccess?: {
    allows?: (resource: { kind?: string; id?: string }) => boolean
  }
  sessionController?: {
    control?: (signal: AbortSignal) => AsyncIterable<unknown>
  }
  log: (msg: string) => void
}

export function installGatewayGate(opts: GatewayGateOptions): () => void {
  const { store, auth, authView, webServer, typertGateway, remoteAccess, sessionController, log } = opts
  const disposers: Array<() => void> = []

  const server = webServer.server
  if (server !== undefined) {
    const origReqListeners = server.listeners('request') as Array<(req: IncomingMessage, res: ServerResponse) => void>
    server.removeAllListeners('request')
    const wrappedReq = (req: IncomingMessage, res: ServerResponse): void => {
      const url = req.url ?? ''
      if (url === '/api' || url.startsWith('/api/')) {
        const principal = principalFromRequest(req, authView)
        requestAls.run({ principal }, () => {
          for (const fn of origReqListeners) fn.call(server, req, res)
        })
        return
      }
      for (const fn of origReqListeners) fn.call(server, req, res)
    }
    server.on('request', wrappedReq)
    disposers.push(() => {
      server.removeListener('request', wrappedReq)
      for (const fn of origReqListeners) server.on('request', fn)
    })

    const origUpgListeners = server.listeners('upgrade') as Array<
      (req: IncomingMessage, socket: Duplex, head: Buffer) => void
    >
    server.removeAllListeners('upgrade')
    const wrappedUpg = (req: IncomingMessage, socket: Duplex, head: Buffer): void => {
      const pathname = (req.url ?? '').split('?')[0]
      if (pathname === '/api/remote.mux') {
        const principal = principalFromRequest(req, authView)
        const ctx: RequestContext = { principal }
        const origEmit = socket.emit.bind(socket)
        ;(socket as unknown as { emit: (...a: unknown[]) => boolean }).emit = (...a: unknown[]) =>
          requestAls.run(ctx, () => (origEmit as (...x: unknown[]) => boolean)(...a))
        requestAls.run(ctx, () => {
          for (const fn of origUpgListeners) fn.call(server, req, socket, head)
        })
        return
      }
      for (const fn of origUpgListeners) fn.call(server, req, socket, head)
    }
    server.on('upgrade', wrappedUpg)
    disposers.push(() => {
      server.removeListener('upgrade', wrappedUpg)
      for (const fn of origUpgListeners) server.on('upgrade', fn)
    })
  }

  if (remoteAccess !== undefined && typeof remoteAccess.allows === 'function') {
    const origAllows = remoteAccess.allows.bind(remoteAccess)
    remoteAccess.allows = (resource: { kind?: string; id?: string }): boolean => {
      if (!origAllows(resource)) return false
      const ctx = requestAls.getStore()
      if (ctx !== undefined && resource?.kind === 'session' && typeof resource.id === 'string') {
        return canAccessSession(store, auth, ctx.principal, resource.id)
      }
      return true
    }
    disposers.push(() => {
      remoteAccess.allows = origAllows
    })
  }

  if (sessionController !== undefined && typeof sessionController.control === 'function') {
    const origControl = sessionController.control.bind(sessionController)
    sessionController.control = (signal: AbortSignal): AsyncIterable<unknown> => {
      const captured = requestAls.getStore()
      const inner = origControl(signal)
      if (captured === undefined) return inner
      return {
        [Symbol.asyncIterator]() {
          const it = inner[Symbol.asyncIterator]()
          return {
            next: () => requestAls.run(captured, () => it.next()),
            ...(it.return ? { return: (v?: unknown) => requestAls.run(captured, () => it.return!(v)) } : {}),
            ...(it.throw ? { throw: (e?: unknown) => requestAls.run(captured, () => it.throw!(e)) } : {}),
          }
        },
      }
    }
    disposers.push(() => {
      sessionController.control = origControl
    })
  }

  if (typertGateway !== undefined) {
    if (typeof typertGateway.dispatchRpc === 'function') {
      const origDispatch = typertGateway.dispatchRpc.bind(typertGateway)
      typertGateway.dispatchRpc = async (...args: unknown[]): Promise<unknown> => {
        const endpoint = typeof args[0] === 'string' ? args[0] : ''
        const payload = args[1]
        const ctx = requestAls.getStore()
        if (ctx !== undefined && endpoint.startsWith('session/')) {
          if (!ctx.principal) {
            throw Object.assign(new Error('未登录，无法访问会话'), { status: 401 })
          }
          if (!UNSCOPED_SESSION_ENDPOINTS.has(endpoint)) {
            const sid = extractSessionId(payload)
            if (sid !== undefined && !canAccessSession(store, auth, ctx.principal, sid)) {
              throw Object.assign(new Error('无权访问该会话'), { status: 403 })
            }
          }
        }
        const result = await origDispatch(...args)
        if (ctx?.principal) {
          if (endpoint === 'session/create' || endpoint === 'session/fork') {
            const createdId = extractCreatedSessionId(result)
            if (createdId !== undefined && store.ownerOfSession(createdId) === undefined) {
              store.claim(createdId, ctx.principal.userId)
              store.save()
            }
          }
        }
        return result
      }
      disposers.push(() => {
        typertGateway.dispatchRpc = origDispatch
      })
    }

    if (typeof typertGateway.openWireStream === 'function') {
      const origOpen = typertGateway.openWireStream.bind(typertGateway)
      typertGateway.openWireStream = async (...args: unknown[]): Promise<unknown> => {
        const endpoint = typeof args[0] === 'string' ? args[0] : ''
        const payload = args[1]
        const ctx = requestAls.getStore()
        if (ctx !== undefined && endpoint.startsWith('session/')) {
          if (!ctx.principal) {
            throw Object.assign(new Error('未登录，无法打开会话流'), { status: 401 })
          }
          if (!UNSCOPED_SESSION_ENDPOINTS.has(endpoint)) {
            const sid = extractSessionId(payload)
            if (sid !== undefined && !canAccessSession(store, auth, ctx.principal, sid)) {
              throw Object.assign(new Error('无权访问该会话流'), { status: 403 })
            }
          }
        }
        return origOpen(...args)
      }
      disposers.push(() => {
        typertGateway.openWireStream = origOpen
      })
    }
  }

  log('已启用 dsh-api-gateway 会话隔离适配层（remoteAccess + typertGateway + sessionController）')

  return () => {
    for (let i = disposers.length - 1; i >= 0; i--) {
      try {
        disposers[i]?.()
      } catch {
        // ignore cleanup error
      }
    }
  }
}
