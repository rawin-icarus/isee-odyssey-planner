export interface Plan {
  v: 1
  periodId: string
  difficulty: string
  roster: string[]
  friend: string | null
  slots: Record<string, (string | null)[]>
  route: Record<string, string>
  notes: Record<string, string>
}
