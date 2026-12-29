/**
 * Agent roles: which /mcp groups a key or session may list and call.
 *
 * The tool groups themselves are tool-groups.t27: one address /mcp/<group> per
 * group. This file is the authorization layer above that table. A group narrows
 * what an address lists and calls; it is not a grant by itself. These roles
 * decide who may use which groups at all.
 *
 * owner: all groups. ops: all groups, including the admin group. builder: the
 * build/execute groups only -- no payments, no passport/account, no user
 * records, no Telegram writes, no admin operations.
 */

export const AGENT_ROLES = ['owner', 'ops', 'builder'] as const
export type AgentRole = (typeof AGENT_ROLES)[number]

const ALL_GROUPS = [
  'content',
  'publish',
  'clients',
  'sales',
  'telegram',
  'browser',
  'mail',
  'plan',
  'hive',
  'agents',
  't27',
  'money',
  'files',
  'account',
  'ops',
] as const

const BUILDER_GROUPS = [
  'content',
  'publish',
  'plan',
  'hive',
  'agents',
  't27',
  'files',
  'browser',
] as const

export const ROLE_GROUPS: Record<AgentRole, readonly string[]> = {
  owner: ALL_GROUPS,
  ops: ALL_GROUPS,
  builder: BUILDER_GROUPS,
}

/** Unknown or missing role is the least privilege, never a silent owner. */
export function isAgentRole(value: unknown): value is AgentRole {
  return (
    typeof value === 'string' &&
    (AGENT_ROLES as readonly string[]).includes(value)
  )
}

export function groupsForRole(role: string): readonly string[] {
  return isAgentRole(role) ? ROLE_GROUPS[role] : ROLE_GROUPS.builder
}

export function groupAllowed(role: string, group: string): boolean {
  return groupsForRole(role).includes(group)
}

/** The admin-only tools (ops group, crew ask, onboarding map) need this. */
export function isAdminRole(role: string): boolean {
  return role === 'owner' || role === 'ops'
}
