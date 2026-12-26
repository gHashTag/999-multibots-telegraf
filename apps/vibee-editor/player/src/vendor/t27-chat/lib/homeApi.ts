/** The site's course helper is not a door of the app: the gate or nothing. */
export const ask: (
  message: string,
  title: string,
  turn: number
) => Promise<string | null> = async () => null
